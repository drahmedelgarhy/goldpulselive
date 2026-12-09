import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Globe,
  History,
  Info,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { ALL_COUNTRIES } from '../../data/countriesData';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';

export interface GoldHistoricalArchivePageProps {
  countrySlug?: string; // undefined or 'global' -> global USD archive; otherwise country archive
  onBackToHub: () => void;
  onNavigateToGold: (slug: string) => void;
  onNavigateToSilver: (slug: string) => void;
  onNavigateToHistory: (slug?: string) => void;
  onNavigatePair?: (pairSlug: string) => void;
}

interface AnnualGoldRow {
  year: number;
  monthsObserved: number;
  openUsd: number;
  closeUsd: number;
  highUsd: number;
  lowUsd: number;
  avgUsd: number;
  gram24AvgUsd: number;
  gram24CloseUsd: number;
  gram21CloseUsd: number;
  openLocal: number;
  closeLocal: number;
  highLocal: number;
  lowLocal: number;
  avgLocal: number;
  gram24AvgLocal: number;
  gram24CloseLocal: number;
  gram21AvgLocal: number;
  gram21CloseLocal: number;
  avgFxRate: number;
  closeFxRate: number;
  yoyUsdChangePct: number | null;
  yoyLocalChangePct: number | null;
}

interface AnnualHistoryApiPayload {
  ok: boolean;
  countrySlug: string;
  currencyCode: string;
  yahooFxSymbol: string | null;
  coverageStartYear: number | null;
  coverageEndYear: number | null;
  yearsCount: number;
  annualSeries: AnnualGoldRow[];
  source: string;
  methodologyAr: string;
  methodologyEn: string;
  updatedAt: string;
  country?: {
    slug: string;
    nameAr: string;
    nameEn: string;
    currencyCode: string;
    currencyNameAr: string;
    currencyNameEn: string;
  } | null;
}

const FEATURED_ARCHIVE_COUNTRIES = ['egypt', 'saudi-arabia', 'uae', 'kuwait', 'qatar', 'jordan', 'usa'];

export const GoldHistoricalArchivePage: React.FC<GoldHistoricalArchivePageProps> = ({
  countrySlug,
  onBackToHub,
  onNavigateToGold,
  onNavigateToSilver,
  onNavigateToHistory,
  onNavigatePair,
}) => {
  const { language } = useAppConfig();
  const isAr = language !== 'en';
  const normalizedSlug = countrySlug && countrySlug !== 'global' ? countrySlug.toLowerCase() : 'global';
  const isGlobal = normalizedSlug === 'global';
  const countryMeta = useMemo(
    () => (isGlobal ? null : ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === normalizedSlug) || null),
    [isGlobal, normalizedSlug]
  );

  const [payload, setPayload] = useState<AnnualHistoryApiPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [metricView, setMetricView] = useState<'localOunce' | 'localGram24' | 'usdOunce'>(
    isGlobal ? 'usdOunce' : 'localGram24'
  );

  useEffect(() => {
    setMetricView(isGlobal ? 'usdOunce' : 'localGram24');
  }, [isGlobal]);

  useEffect(() => {
    let cancelled = false;
    const loadArchive = async () => {
      try {
        setLoading(true);
        const endpoint = isGlobal
          ? '/api/markets/gold-annual-history'
          : `/api/markets/gold-annual-history/${encodeURIComponent(normalizedSlug)}`;
        const res = await fetch(endpoint);
        const json = await res.json();
        if (!cancelled) {
          if (res.ok && json?.ok && Array.isArray(json.annualSeries)) {
            setPayload(json);
            setError(null);
          } else {
            setError(json?.error || (isAr ? 'تعذر تحميل البيانات التاريخية السنوية' : 'Failed to load verified annual gold series'));
          }
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError(isAr ? 'تعذر الاتصال بخادم الأرشيف التاريخي حاليًا' : 'Unable to reach historical gold archive endpoint');
          setLoading(false);
        }
      }
    };
    loadArchive();
    return () => {
      cancelled = true;
    };
  }, [normalizedSlug, isGlobal]);

  const rows = payload?.annualSeries || [];
  const startYear = payload?.coverageStartYear ?? (rows.length ? rows[rows.length - 1].year : null);
  const endYear = payload?.coverageEndYear ?? (rows.length ? rows[0].year : null);
  const currencyCode = payload?.currencyCode || (isGlobal ? 'USD' : countryMeta?.currencyCode || 'USD');
  const countryName = isGlobal
    ? isAr
      ? 'العالمي بالدولار'
      : 'Global (USD)'
    : isAr
    ? countryMeta?.nameAr || payload?.country?.nameAr || normalizedSlug
    : countryMeta?.nameEn || payload?.country?.nameEn || normalizedSlug;

  const faqs = useMemo(() => {
    const rangeLabel = startYear && endYear ? `${startYear}–${endYear}` : isAr ? 'الفترة الموثقة' : 'verified period';
    if (isAr) {
      return [
        {
          question: `ما مصدر البيانات في جدول سعر الذهب التاريخي (${countryName})؟`,
          answer: `يعتمد الأرشيف حصريًا على الإغلاقات الشهرية التاريخية الموثقة لعقود الذهب العالمية (GC=F) عبر Yahoo Finance${payload?.yahooFxSymbol ? ` مقترنة بالسلسلة التاريخية الرسمية لزوج الصرف (${payload.yahooFxSymbol})` : ''} للفترة ${rangeLabel} دون أي تقديرات أو أرقام مختلقة.`,
        },
        {
          question: 'لماذا تبدأ بعض الدول من سنة مختلفة عن سنة 2000؟',
          answer: 'لأن GoldPulse Live تلتزم بعرض السنوات التي تتوفر فيها قراءات شهرية حقيقية متزامنة لكل من الذهب العالمي وسعر الصرف في تلك العملة دون اختلاق أو افتراض أي أسعار صرف سابقة لبداية السلسلة التاريخية.',
        },
        {
          question: 'هل تشمل هذه القيم التاريخية المصنعية والضرائب؟',
          answer: 'لا؛ القيم المعروضة تعكس متوسط وإغلاق السعر الخام للأوقية والجرام عيار 24 وعيار 21 بالاعتماد على البورصة وسعر الصرف فقط.',
        },
      ];
    }
    return [
      {
        question: `Where does GoldPulse Live source its annual gold history (${countryName})?`,
        answer: `Every annual row aggregates genuine observed monthly candles from Yahoo Finance (GC=F)${payload?.yahooFxSymbol ? ` paired strictly month-by-month with ${payload.yahooFxSymbol}` : ''} covering ${rangeLabel}, with zero fabricated or backfilled years.`,
      },
      {
        question: 'Why does local coverage start later for some currencies than global USD gold?',
        answer: 'We only publish annual calculations for years where actual overlapping monthly FX observations exist for the target currency, refusing to extrapolate missing historical FX series.',
      },
      {
        question: 'Do historical gram rows include craftsmanship or VAT charges?',
        answer: 'No. Historical figures represent pure spot parity per troy ounce and 24K/21K gram derived strictly from observed market closes.',
      },
    ];
  }, [isAr, countryName, startYear, endYear, payload?.yahooFxSymbol]);

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const canonicalPath = isGlobal ? '/gold-prices/history' : `/gold-prices/${normalizedSlug}/history`;
    const canonicalUrl = `${base}${buildLocalizedPath(canonicalPath, isAr ? 'ar' : 'en')}`;
    const spanText = startYear && endYear ? `${startYear}-${endYear}` : isAr ? 'التاريخي' : 'Historical';

    const title = isGlobal
      ? isAr
        ? `تاريخ أسعار الذهب عالميًا سنة بسنة (${spanText}) بالدولار | نبض الذهب مباشر`
        : `Historical Gold Prices by Year (${spanText}) — Global USD Archive | نبض الذهب مباشر`
      : isAr
      ? `تاريخ أسعار الذهب في ${countryName} سنة بسنة (${spanText}) بـ ${currencyCode} | نبض الذهب مباشر`
      : `Historical Gold Prices in ${countryName} by Year (${spanText}, ${currencyCode}) | نبض الذهب مباشر`;

    const description = isGlobal
      ? isAr
        ? `أرشيف أسعار الذهب العالمية سنويًا من ${startYear || 2000} إلى ${endYear || 2026}: الافتتاح والإغلاق وأعلى وأدنى سعر للأوقية والجرام عيار 24 ونسبة التغير السنوية.`
        : `Verified annual gold price archive in USD from ${startYear || 2000} to ${endYear || 2026}: annual open, high, low, close, 24K gram parity, and YoY return.`
      : isAr
      ? `البيانات التاريخية الموثقة لسعر الذهب في ${countryName} (${spanText}) بعملة ${currencyCode}: جرام عيار 24 وعيار 21 والأوقية ومتوسط الدولار لكل سنة.`
      : `Verified annual historical gold table for ${countryName} (${spanText}) in ${currencyCode}: 24K & 21K gram closes, FX rate average, and YoY performance.`;

    updateHeadMetaData({
      title,
      description,
      canonicalUrl,
      lang: isAr ? 'ar' : 'en',
      availableLangs: ['ar', 'en'],
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Dataset',
          name: title,
          description,
          url: canonicalUrl,
          temporalCoverage: startYear && endYear ? `${startYear}/${endYear}` : undefined,
          creator: {
            '@type': 'Organization',
            name: 'GoldPulse Live',
            url: base,
          },
          measurementTechnique: 'Aggregated monthly closing candles from Yahoo Finance GC=F and official FX pairs',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: `${base}${buildLocalizedPath('/', isAr ? 'ar' : 'en')}` },
            {
              '@type': 'ListItem',
              position: 2,
              name: isGlobal ? (isAr ? 'أسعار الذهب' : 'Gold Prices') : isAr ? `ذهب ${countryName}` : `${countryName} Gold`,
              item: `${base}${buildLocalizedPath(isGlobal ? '/gold-prices' : `/gold-prices/${normalizedSlug}`, isAr ? 'ar' : 'en')}`,
            },
            { '@type': 'ListItem', position: 3, name: isAr ? 'الأرشيف التاريخي' : 'Annual History', item: canonicalUrl },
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
  }, [isGlobal, normalizedSlug, isAr, countryName, currencyCode, startYear, endYear, faqs]);

  const highlights = useMemo(() => {
    if (!rows.length) return null;
    const isUsd = isGlobal;
    const peakClose = rows.reduce((best, r) => ((isUsd ? r.closeUsd : r.closeLocal) > (isUsd ? best.closeUsd : best.closeLocal) ? r : best), rows[0]);
    const lowClose = rows.reduce((best, r) => ((isUsd ? r.closeUsd : r.closeLocal) < (isUsd ? best.closeUsd : best.closeLocal) ? r : best), rows[0]);
    const yoyRows = rows.filter((r) => (isUsd ? r.yoyUsdChangePct : r.yoyLocalChangePct) !== null);
    const bestYoy = yoyRows.length
      ? yoyRows.reduce((best, r) => {
          const rv = isUsd ? (r.yoyUsdChangePct ?? -Infinity) : (r.yoyLocalChangePct ?? -Infinity);
          const bv = isUsd ? (best.yoyUsdChangePct ?? -Infinity) : (best.yoyLocalChangePct ?? -Infinity);
          return rv > bv ? r : best;
        }, yoyRows[0])
      : null;

    const oldest = rows[rows.length - 1];
    const newest = rows[0];
    const oldestVal = isUsd ? oldest.closeUsd : oldest.closeLocal;
    const newestVal = isUsd ? newest.closeUsd : newest.closeLocal;
    const totalReturnPct = oldestVal > 0 ? ((newestVal - oldestVal) / oldestVal) * 100 : null;

    return { peakClose, lowClose, bestYoy, totalReturnPct };
  }, [rows, isGlobal]);

  const chartSeriesAsc = useMemo(() => {
    if (!rows.length) return null;
    const asc = [...rows].sort((a, b) => a.year - b.year);
    const width = 760;
    const height = 220;
    const padX = 24;
    const padY = 20;
    const values = asc.map((r) =>
      metricView === 'usdOunce' ? r.closeUsd : metricView === 'localGram24' ? r.gram24CloseLocal : r.closeLocal
    );
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const points = asc.map((r, idx) => {
      const x = asc.length === 1 ? width / 2 : padX + (idx / (asc.length - 1)) * (width - padX * 2);
      const val = values[idx];
      const y = height - padY - ((val - min) / span) * (height - padY * 2);
      return { x, y, val, year: r.year };
    });
    const lineD = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`;
    return { width, height, points, lineD, areaD, min, max };
  }, [rows, metricView]);

  const fmt = (n: number | null | undefined, dec = 2) => {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    return n.toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  };

  const Chevron = isAr ? ChevronLeft : ChevronRight;
  const pairSlugForCountry =
    normalizedSlug === 'egypt' ? 'usd-egp' : normalizedSlug === 'saudi-arabia' ? 'usd-sar' : normalizedSlug === 'uae' ? 'usd-aed' : null;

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
          href={buildLocalizedPath(isGlobal ? '/gold-prices' : `/gold-prices/${normalizedSlug}`, isAr ? 'ar' : 'en')}
          onClick={(e) => {
            e.preventDefault();
            if (isGlobal) onBackToHub();
            else onNavigateToGold(normalizedSlug);
          }}
          className="hover:text-[#D4AF37] transition"
        >
          {isGlobal ? (isAr ? 'أسعار الذهب' : 'Gold Prices') : countryName}
        </a>
        <span>/</span>
        <span className="text-[#F5F7FA] font-bold">{isAr ? 'الأرشيف التاريخي السنوي' : 'Annual History'}</span>
      </nav>

      {/* Switcher Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={buildLocalizedPath('/gold-prices/history', isAr ? 'ar' : 'en')}
          onClick={(e) => {
            e.preventDefault();
            onNavigateToHistory(undefined);
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
            isGlobal
              ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
              : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40'
          }`}
        >
          {isAr ? 'الأرشيف العالمي (USD)' : 'Global (USD)'}
        </a>

        {FEATURED_ARCHIVE_COUNTRIES.map((slug) => {
          const c = ALL_COUNTRIES.find((item) => item.slug === slug);
          if (!c) return null;
          const active = normalizedSlug === slug;
          return (
            <a
              key={slug}
              href={buildLocalizedPath(`/gold-prices/${slug}/history`, isAr ? 'ar' : 'en')}
              onClick={(e) => {
                e.preventDefault();
                onNavigateToHistory(slug);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                active
                  ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40'
              }`}
            >
              {isAr ? `${c.nameAr} (${c.currencyCode})` : `${c.nameEn} (${c.currencyCode})`}
            </a>
          );
        })}

        <select
          aria-label={isAr ? 'اختر دولة للأرشيف' : 'Select country archive'}
          value={isGlobal ? '' : normalizedSlug}
          onChange={(e) => onNavigateToHistory(e.target.value || undefined)}
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#111115] text-[#D4D7DE] border border-white/15 outline-none"
        >
          <option value="">{isAr ? 'كل الدول (العالمي)...' : 'All Countries (Global)...'}</option>
          {ALL_COUNTRIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {isAr ? `${c.nameAr} (${c.currencyCode})` : `${c.nameEn} (${c.currencyCode})`}
            </option>
          ))}
        </select>
      </div>

      {/* Hero Banner */}
      <section className="rounded-3xl bg-[#0B0B0F] border border-[#C9A24B]/25 p-5 sm:p-7 space-y-4 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/30 text-[11px] font-bold text-[#D4AF37]">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {startYear && endYear
                  ? isAr
                    ? `نطاق التغطية الموثق: ${startYear} – ${endYear} (${rows.length} سنة)`
                    : `Verified Coverage: ${startYear} – ${endYear} (${rows.length} years)`
                  : isAr
                  ? 'بيانات تاريخية موثقة'
                  : 'Verified Annual Series'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {isGlobal
                ? isAr
                  ? 'تاريخ أسعار الذهب عالميًا سنة بسنة (بالدولار الأمريكي)'
                  : 'Historical Global Gold Prices by Year (USD)'
                : isAr
                ? `تاريخ أسعار الذهب في ${countryName} سنة بسنة (${currencyCode})`
                : `Historical Gold Prices in ${countryName} by Year (${currencyCode})`}
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A7B3] leading-relaxed">
              {isAr ? payload?.methodologyAr : payload?.methodologyEn}
            </p>
          </div>

          {!loading && highlights && (
            <div className="grid grid-cols-2 gap-2.5 sm:min-w-[320px]">
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[11px] text-[#8A8F99]">{isAr ? 'أعلى إغلاق سنوي' : 'Peak Annual Close'}</div>
                <div className="text-base font-black text-[#D4AF37] tabular-nums">
                  {fmt(isGlobal ? highlights.peakClose.closeUsd : highlights.peakClose.closeLocal, 0)} {currencyCode}
                </div>
                <div className="text-[10px] text-[#A1A7B3]">{highlights.peakClose.year}</div>
              </div>
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[11px] text-[#8A8F99]">{isAr ? 'أقوى ارتفاع سنوي' : 'Strongest YoY Gain'}</div>
                <div className="text-base font-black text-emerald-400 tabular-nums">
                  {highlights.bestYoy
                    ? `+${fmt(isGlobal ? highlights.bestYoy.yoyUsdChangePct : highlights.bestYoy.yoyLocalChangePct, 1)}%`
                    : '—'}
                </div>
                <div className="text-[10px] text-[#A1A7B3]">{highlights.bestYoy?.year || '—'}</div>
              </div>
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[11px] text-[#8A8F99]">{isAr ? 'أقل إغلاق سنوي' : 'Lowest Annual Close'}</div>
                <div className="text-base font-black text-white tabular-nums">
                  {fmt(isGlobal ? highlights.lowClose.closeUsd : highlights.lowClose.closeLocal, 0)} {currencyCode}
                </div>
                <div className="text-[10px] text-[#A1A7B3]">{highlights.lowClose.year}</div>
              </div>
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[11px] text-[#8A8F99]">{isAr ? 'التغير التراكمي بالسلسلة' : 'Cumulative Period'}</div>
                <div className="text-base font-black text-white tabular-nums">
                  {highlights.totalReturnPct !== null
                    ? `${highlights.totalReturnPct >= 0 ? '+' : ''}${fmt(highlights.totalReturnPct, 1)}%`
                    : '—'}
                </div>
                <div className="text-[10px] text-[#A1A7B3]">{startYear} → {endYear}</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-xs text-amber-200 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Annual Visual Trend Chart */}
      <section className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-base font-black text-white">
              {isAr ? 'المسار التاريخي السنوي للإغلاق' : 'Annual Closing Trajectory'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!isGlobal && (
              <>
                <button
                  onClick={() => setMetricView('localGram24')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    metricView === 'localGram24' ? 'bg-[#C9A24B] text-[#050506]' : 'bg-[#111115] text-[#A1A7B3]'
                  }`}
                >
                  {isAr ? `جرام 24 (${currencyCode})` : `24K Gram (${currencyCode})`}
                </button>
                <button
                  onClick={() => setMetricView('localOunce')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    metricView === 'localOunce' ? 'bg-[#C9A24B] text-[#050506]' : 'bg-[#111115] text-[#A1A7B3]'
                  }`}
                >
                  {isAr ? `أوقية (${currencyCode})` : `Ounce (${currencyCode})`}
                </button>
              </>
            )}
            <button
              onClick={() => setMetricView('usdOunce')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                metricView === 'usdOunce' ? 'bg-[#C9A24B] text-[#050506]' : 'bg-[#111115] text-[#A1A7B3]'
              }`}
            >
              {isAr ? 'أوقية عالمية (USD)' : 'Global Ounce (USD)'}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-52 flex items-center justify-center text-xs text-[#8A8F99] gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>{isAr ? 'جاري تحميل السلسلة التاريخية الموثقة...' : 'Loading verified annual candles...'}</span>
          </div>
        ) : chartSeriesAsc && chartSeriesAsc.points.length >= 2 ? (
          <div className="space-y-2">
            <svg viewBox={`0 0 ${chartSeriesAsc.width} ${chartSeriesAsc.height}`} className="w-full h-52 overflow-visible">
              <defs>
                <linearGradient id="goldAnnualGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C9A24B" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#C9A24B" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={chartSeriesAsc.areaD} fill="url(#goldAnnualGrad)" />
              <path d={chartSeriesAsc.lineD} fill="none" stroke="#C9A24B" strokeWidth="2.5" strokeLinecap="round" />
              {chartSeriesAsc.points.map((pt) => (
                <g key={pt.year}>
                  <circle cx={pt.x} cy={pt.y} r="3" fill="#D4AF37" />
                  <title>{`${pt.year}: ${fmt(pt.val, 2)}`}</title>
                </g>
              ))}
            </svg>
            <div className="flex items-center justify-between text-[11px] text-[#8A8F99]">
              <span>{chartSeriesAsc.points[0].year}: <strong className="text-white">{fmt(chartSeriesAsc.points[0].val, 2)}</strong></span>
              <span>{chartSeriesAsc.points[chartSeriesAsc.points.length - 1].year}: <strong className="text-[#D4AF37]">{fmt(chartSeriesAsc.points[chartSeriesAsc.points.length - 1].val, 2)}</strong></span>
            </div>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-xs text-[#8A8F99]">
            {isAr ? 'لا تتوفر نقاط كافية لرسم المنحنى.' : 'Not enough historical points to render chart.'}
          </div>
        )}
      </section>

      <InContentNativeAd
        slotKey={`page:gold-history:${normalizedSlug}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* Complete Verified Annual Table */}
      <section className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-base font-black text-white">
              {isAr ? `الجدول السنوي الكامل لأسعار الذهب (${currencyCode})` : `Complete Annual Gold Price Table (${currencyCode})`}
            </h2>
          </div>
          <span className="text-[11px] text-[#8A8F99] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{payload?.source || 'Yahoo Finance Historical Monthly Series'}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8A8F99]">
                <th className="py-2.5 px-2 text-start">{isAr ? 'السنة' : 'Year'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'الأشهر' : 'Mo.'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? `إغلاق الأوقية (${currencyCode})` : `Close Oz (${currencyCode})`}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? `متوسط الأوقية (${currencyCode})` : `Avg Oz (${currencyCode})`}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'أدنى / أعلى' : 'Low / High'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? `جرام 24 (${currencyCode})` : `24K/g Close`}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? `جرام 21 (${currencyCode})` : `21K/g Close`}</th>
                {!isGlobal && <th className="py-2.5 px-2 text-start">{isAr ? 'متوسط الصرف' : 'Avg FX'}</th>}
                <th className="py-2.5 px-2 text-start">{isAr ? 'التغير السنوي' : 'YoY %'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const yoy = isGlobal ? r.yoyUsdChangePct : r.yoyLocalChangePct;
                return (
                  <tr key={r.year} className="border-b border-white/5 hover:bg-[#111115] tabular-nums text-[#D4D7DE]">
                    <td className="py-2.5 px-2 font-black text-white">{r.year}</td>
                    <td className="py-2.5 px-2 text-[#8A8F99]">{r.monthsObserved}/12</td>
                    <td className="py-2.5 px-2 font-bold text-[#D4AF37]">
                      {fmt(isGlobal ? r.closeUsd : r.closeLocal, 2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {fmt(isGlobal ? r.avgUsd : r.avgLocal, 2)}
                    </td>
                    <td className="py-2.5 px-2 text-[11px] text-[#A1A7B3]">
                      {fmt(isGlobal ? r.lowUsd : r.lowLocal, 0)} – {fmt(isGlobal ? r.highUsd : r.highLocal, 0)}
                    </td>
                    <td className="py-2.5 px-2 font-bold text-white">
                      {fmt(isGlobal ? r.gram24CloseUsd : r.gram24CloseLocal, 2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {fmt(isGlobal ? r.gram21CloseUsd : r.gram21CloseLocal, 2)}
                    </td>
                    {!isGlobal && (
                      <td className="py-2.5 px-2 text-[#A1A7B3]">{fmt(r.avgFxRate, 4)}</td>
                    )}
                    <td className={`py-2.5 px-2 font-bold ${yoy === null ? 'text-[#8A8F99]' : yoy >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {yoy === null ? '—' : `${yoy >= 0 ? '+' : ''}${fmt(yoy, 2)}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <InContentNativeAd
        slotKey={`page:gold-history:${normalizedSlug}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* FAQs + Cross Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-3">
          <h2 className="text-base font-black text-white">
            {isAr ? 'منهجية الأرشيف والأسئلة الشائعة' : 'Archive Methodology & FAQs'}
          </h2>
          <div className="space-y-2.5">
            {faqs.map((f, idx) => (
              <div key={idx} className="rounded-xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
                <h3 className="text-xs font-bold text-[#D4AF37]">{f.question}</h3>
                <p className="text-xs text-[#A1A7B3] leading-relaxed">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-3">
          <h2 className="text-base font-black text-white">
            {isAr ? 'الانتقال إلى الأسعار اللحظية' : 'Explore Live Prices'}
          </h2>
          <div className="space-y-2.5">
            <a
              href={buildLocalizedPath(isGlobal ? '/gold-prices' : `/gold-prices/${normalizedSlug}`, isAr ? 'ar' : 'en')}
              onClick={(e) => {
                e.preventDefault();
                if (isGlobal) onBackToHub();
                else onNavigateToGold(normalizedSlug);
              }}
              className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
            >
              <span>{isGlobal ? (isAr ? 'أسعار الذهب اليوم عالميًا وعربيًا' : 'Live Gold Prices Worldwide') : isAr ? `أسعار الذهب اليوم في ${countryName}` : `Live Gold Prices in ${countryName}`}</span>
              <Chevron className="w-4 h-4 text-[#D4AF37]" />
            </a>

            <a
              href={buildLocalizedPath(isGlobal ? '/silver-prices' : `/silver-prices/${normalizedSlug}`, isAr ? 'ar' : 'en')}
              onClick={(e) => {
                e.preventDefault();
                onNavigateToSilver(isGlobal ? 'egypt' : normalizedSlug);
              }}
              className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
            >
              <span>{isGlobal ? (isAr ? 'أسعار الفضة اليوم' : 'Live Silver Prices Hub') : isAr ? `أسعار الفضة في ${countryName}` : `Silver Prices in ${countryName}`}</span>
              <Chevron className="w-4 h-4 text-[#D4AF37]" />
            </a>

            {pairSlugForCountry && onNavigatePair && (
              <a
                href={buildLocalizedPath(`/prices/${pairSlugForCountry}`, isAr ? 'ar' : 'en')}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePair(pairSlugForCountry);
                }}
                className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{isAr ? `سعر ${pairSlugForCountry.toUpperCase().replace('-', '/')} وأثره على الذهب` : `${pairSlugForCountry.toUpperCase().replace('-', '/')} & Gold Impact`}</span>
                </span>
                <Chevron className="w-4 h-4 text-[#D4AF37]" />
              </a>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
