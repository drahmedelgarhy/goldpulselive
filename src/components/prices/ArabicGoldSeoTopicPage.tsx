import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Clock,
  ShieldCheck,
  Calculator,
  Coins,
  Scale,
  BookOpen,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  ArrowUpLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { updateHeadMetaData } from '../../utils/seo';
import { GOLD_SEO_TOPICS, GOLD_SEO_TOPIC_LIST, GoldTopicSlug } from '../../data/arabicGoldTopicsData';
import { InteractiveGoldChart } from '../home/InteractiveGoldChart';
import { DecimalInput } from '../common/DecimalInput';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface ArabicGoldSeoTopicPageProps {
  topicSlug: GoldTopicSlug;
  onNavigatePath: (path: string) => void;
}

const TROY_OZ = 31.1034768;

export const ArabicGoldSeoTopicPage: React.FC<ArabicGoldSeoTopicPageProps> = ({
  topicSlug,
  onNavigatePath,
}) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const { getAsset, getExchangeRate, lastUpdated } = useMarketData();

  const meta = GOLD_SEO_TOPICS[topicSlug];
  const xauAsset = getAsset('XAU/USD');
  const xauUsd = Number(xauAsset?.price || 0);
  const changePct = Number(xauAsset?.changePercent || 0);

  const fxEgp = Number(getAsset('USD/EGP')?.price || getExchangeRate('EGP') || 0);
  const fxSar = Number(getAsset('USD/SAR')?.price || getExchangeRate('SAR') || 3.75);
  const fxAed = Number(getAsset('USD/AED')?.price || getExchangeRate('AED') || 3.6725);
  const fxKwd = Number(getExchangeRate('KWD') || 0.307);
  const fxEur = Number(getExchangeRate('EUR') || 0.92);
  const fxGbp = Number(getExchangeRate('GBP') || 0.79);

  const hasLive = xauUsd > 500 && fxEgp > 5;
  const lastUpdatedLabel = useMemo(() => {
    if (!lastUpdated) return isAr ? 'مباشر' : 'Live';
    const d = lastUpdated instanceof Date ? lastUpdated : new Date(lastUpdated);
    return Number.isFinite(d.getTime())
      ? d.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : String(lastUpdated);
  }, [lastUpdated, isAr]);
  const g24Usd = hasLive ? xauUsd / TROY_OZ : 0;
  const g24Egp = hasLive ? g24Usd * fxEgp : 0;
  const g21Egp = g24Egp * (21 / 24);
  const g18Egp = g24Egp * (18 / 24);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [gramInput, setGramInput] = useState<string>('10');
  const [selectedKarat, setSelectedKarat] = useState<number>(21);
  const [poundQty, setPoundQty] = useState<string>('1');
  const [poundType, setPoundType] = useState<'raw' | 'wrapped'>('wrapped');

  useEffect(() => {
    const baseUrl = 'https://goldpulselive.com';
    const canonicalPath = buildLocalizedPath(meta.path, language);
    const canonicalUrl = `${baseUrl}${canonicalPath}`;
    const title = isAr ? meta.titleAr : meta.titleEn;
    const description = isAr ? meta.descriptionAr : meta.descriptionEn;

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: isAr ? 'سعر الذهب اليوم' : 'Gold Price Today',
          item: `${baseUrl}${buildLocalizedPath('/', language)}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: isAr ? meta.h1Ar : meta.h1En,
          item: canonicalUrl,
        },
      ],
    };

    const faqSchema = {
      '@type': 'FAQPage',
      mainEntity: meta.faqs.map((fq) => ({
        '@type': 'Question',
        name: isAr ? fq.qAr : fq.qEn,
        acceptedAnswer: {
          '@type': 'Answer',
          text: isAr ? fq.aAr : fq.aEn,
        },
      })),
    };

    const mainSchema =
      meta.schemaType === 'Article'
        ? {
            '@type': 'Article',
            headline: isAr ? meta.h1Ar : meta.h1En,
            description,
            inLanguage: language,
            url: canonicalUrl,
            author: { '@type': 'Organization', name: 'نبض الذهب مباشر | GoldPulse Live (GoldPulse Live)' },
            publisher: { '@type': 'Organization', name: 'نبض الذهب مباشر | GoldPulse Live (GoldPulse Live)' },
            dateModified: new Date().toISOString().slice(0, 10),
          }
        : {
            '@type': 'WebPage',
            name: title,
            description,
            inLanguage: language,
            url: canonicalUrl,
          };

    updateHeadMetaData({
      title,
      description,
      canonicalUrl,
      ogType: meta.schemaType === 'Article' ? 'article' : 'website',
      lang: language,
      keywords: isAr ? meta.keywordsAr : meta.keywordsEn,
      schemas: [mainSchema, breadcrumbSchema, faqSchema],
    });
  }, [meta, language, isAr]);

  const fmt = (val: number, suffix: string, decimals = 0) =>
    hasLive && val > 0
      ? `${val.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} ${suffix}`
      : isAr
        ? 'جارٍ التحديث...'
        : 'Updating...';

  const handleLink = (e: React.MouseEvent, target: string) => {
    e.preventDefault();
    onNavigatePath(target);
  };

  const CrumbSep = isAr ? ChevronLeft : ChevronRight;
  const ArrowIcon = isAr ? ArrowUpLeft : ArrowUpRight;

  const karats = useMemo(
    () => [
      { k: 24, purity: '999.9', pct: '99.99%', stamp: '999', slug: '/gold-prices/24k', spread: 25, ar: 'عيار 24', en: '24K', alloyAr: 'ذهب خالص تقريباً (0.01% شوائب دقيقة)', alloyEn: '99.99% pure gold', useAr: 'السبائك والاستثمار وحفظ القيمة', useEn: 'Investment bars & bullion' },
      { k: 22, purity: '916.7', pct: '91.67%', stamp: '916', slug: '/gold-prices/22k', spread: 22, ar: 'عيار 22', en: '22K', alloyAr: '91.7% ذهب + 8.3% نحاس/فضة', alloyEn: '91.7% gold + 8.3% copper/silver', useAr: 'مشغولات الخليج والعملات الثقيلة', useEn: 'Gulf jewelry & sovereign coins' },
      { k: 21, purity: '875.0', pct: '87.50%', stamp: '875', slug: '/gold-prices/21k', spread: 20, ar: 'عيار 21', en: '21K', alloyAr: '87.5% ذهب + 12.5% نحاس وفضة', alloyEn: '87.5% gold + 12.5% copper/silver', useAr: 'العيار الشعبي الأول في مصر والجنيه الذهب', useEn: 'Egypt benchmark jewelry & Gold Pound' },
      { k: 18, purity: '750.0', pct: '75.00%', stamp: '750', slug: '/gold-prices/18k', spread: 18, ar: 'عيار 18', en: '18K', alloyAr: '75% ذهب + 25% نحاس/فضة/بلاديوم', alloyEn: '75% gold + 25% alloys', useAr: 'التصاميم الإيطالية والمجوهرات المرصعة', useEn: 'Modern fine & gemstone jewelry' },
      { k: 14, purity: '583.3', pct: '58.33%', stamp: '585', slug: '/gold-prices/14k', spread: 15, ar: 'عيار 14', en: '14K', alloyAr: '58.3% ذهب + 41.7% معادن تقوية', alloyEn: '58.3% gold + 41.7% alloys', useAr: 'مشغولات يومية عالية الصلابة وسعر اقتصادي', useEn: 'Durable everyday budget jewelry' },
      { k: 12, purity: '500.0', pct: '50.00%', stamp: '500', slug: '/gold-gram-price', spread: 12, ar: 'عيار 12', en: '12K', alloyAr: '50% ذهب + 50% معادن تقوية', alloyEn: '50% gold + 50% alloys', useAr: 'مشغولات خفيفة واقتصادية', useEn: 'Value alloy jewelry' },
      { k: 9, purity: '375.0', pct: '37.50%', stamp: '375', slug: '/gold-gram-price', spread: 10, ar: 'عيار 9', en: '9K', alloyAr: '37.5% ذهب + 62.5% معادن تقوية', alloyEn: '37.5% gold + 62.5% alloys', useAr: 'استخدام يومي شائع في بريطانيا وأوروبا', useEn: 'Common UK/Europe everyday jewelry' },
    ],
    []
  );

  // Live 10g comparison for raw-gold-vs-jewelry
  const live10gComparison = useMemo(() => {
    const bullionBuy = g24Egp * 10 + 65 * 10; // ~65 EGP/g sealed 10g bullion fee
    const bullionResale = g24Egp * 10 - 25 * 10 + 25 * 10; // cashback offsets spread
    const jewelry21Buy = g21Egp * 10 + 130 * 10 * 1.14; // ~130 EGP/g fee + 14% VAT on fee
    const jewelry21Resale = Math.max(0, (g21Egp - 20) * 10);
    const jewelry18Buy = g18Egp * 10 + 220 * 10 * 1.14; // ~220 EGP/g fee + 14% VAT on fee
    const jewelry18Resale = Math.max(0, (g18Egp - 18) * 10);
    return {
      bullionBuy,
      bullionResale,
      bullionDiff: Math.max(0, bullionBuy - bullionResale),
      jewelry21Buy,
      jewelry21Resale,
      jewelry21Diff: Math.max(0, jewelry21Buy - jewelry21Resale),
      jewelry18Buy,
      jewelry18Resale,
      jewelry18Diff: Math.max(0, jewelry18Buy - jewelry18Resale),
    };
  }, [g24Egp, g21Egp, g18Egp]);

  return (
    <div dir={dir} className="w-full max-w-6xl mx-auto min-w-0 overflow-x-hidden px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#9CA3AF]">
        <a
          href={buildLocalizedPath('/', language)}
          onClick={(e) => handleLink(e, '/')}
          className="hover:text-[#DFBE6F] transition font-bold"
        >
          {isAr ? 'سعر الذهب اليوم' : 'Home'}
        </a>
        <CrumbSep className="w-3.5 h-3.5 opacity-60" />
        <a
          href={buildLocalizedPath('/gold-prices', language)}
          onClick={(e) => handleLink(e, '/gold-prices')}
          className="hover:text-[#DFBE6F] transition"
        >
          {isAr ? 'أسعار الذهب' : 'Gold Prices'}
        </a>
        <CrumbSep className="w-3.5 h-3.5 opacity-60" />
        <span className="text-[#F5F6F8] font-bold">{isAr ? meta.h1Ar : meta.h1En}</span>
      </nav>

      {/* Hero Header */}
      <header className="goldprice-panel rounded-3xl p-5 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/12 border border-[#C9A24B]/35 text-[11px] font-bold text-[#DFBE6F]">
            <Coins className="w-3.5 h-3.5" />
            <span>{isAr ? 'بيانات حية وموثّقة — نبض الذهب مباشر' : 'Verified Live Market Data — نبض الذهب مباشر'}</span>
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#111115] border border-white/10 text-[#C8CBD2]">
              <Clock className="w-3.5 h-3.5 text-[#DFBE6F]" />
              <span>{isAr ? 'آخر تحديث:' : 'Updated:'}</span>
              <strong className="font-mono text-[#F5F6F8]">{lastUpdatedLabel}</strong>
            </span>
            {hasLive && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border font-mono font-bold ${
                  changePct >= 0
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                }`}
              >
                {changePct >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {`${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`}
              </span>
            )}
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#F5F6F8] leading-tight">
          {isAr ? meta.h1Ar : meta.h1En}
        </h1>
        <p className="text-sm sm:text-base text-[#C8CBD2] leading-relaxed max-w-3xl">
          {isAr ? meta.subtitleAr : meta.subtitleEn}
        </p>
      </header>

      {/* SEO Gold Topic In-Content Ad Slot #1 (After Opening Hero & Before Tables) */}
      <InContentNativeAd
        slotKey={`page:gold-topic:${topicSlug}:slot-1`}
        placement="content-slot-1"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={8}
      />

      {/* ==================== TOPIC 1: GOLD GRAM PRICE ==================== */}
      {topicSlug === 'gold-gram-price' && (
        <div className="space-y-6">
          {/* Interactive Instant Gram Converter */}
          <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <div className="flex items-center gap-2.5">
              <Calculator className="w-5 h-5 text-[#DFBE6F]" />
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                {isAr ? 'حساب سريع لقيمة جرامات الذهب اليوم' : 'Instant Multi-Currency Gold Gram Calculator'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-bold text-[#B8BCC6]">{isAr ? 'عدد الجرامات' : 'Weight (Grams)'}</span>
                <DecimalInput
                  min={0}
                  value={gramInput}
                  onValueChange={(val) => setGramInput(val)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] gp-num font-mono font-medium text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-bold text-[#B8BCC6]">{isAr ? 'اختر العيار' : 'Select Karat'}</span>
                <select
                  value={selectedKarat}
                  onChange={(e) => setSelectedKarat(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] gp-mixed-num font-semibold text-sm"
                >
                  {karats.map((item) => (
                    <option key={item.k} value={item.k}>
                      {isAr ? `${item.ar} (نقاء ${item.purity})` : `${item.en} (${item.purity})`}
                    </option>
                  ))}
                </select>
              </label>
              <div className="p-3 rounded-xl bg-[#C9A24B]/12 border border-[#C9A24B]/35 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-[#DFBE6F]">
                  {isAr ? 'القيمة الخام الحية في مصر' : 'Live Raw Value (EGP)'}
                </span>
                <span className="text-lg font-semibold gp-num gp-num-primary font-mono text-[#F5F6F8]">
                  {fmt(g24Egp * (selectedKarat / 24) * Math.max(0, Number(gramInput) || 0), isAr ? 'ج.م' : 'EGP')}
                </span>
                <span className="text-[11px] font-mono text-[#C8CBD2]">
                  {fmt(g24Usd * (selectedKarat / 24) * Math.max(0, Number(gramInput) || 0), 'USD', 2)} ·{' '}
                  {isAr ? 'ذهب خالص:' : 'Pure 24K:'}{' '}
                  {((Math.max(0, Number(gramInput) || 0) * selectedKarat) / 24).toFixed(2)}g
                </span>
              </div>
            </div>
          </section>

          {/* All Karats Across 5 Currencies */}
          <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'سعر جرام الذهب اليوم بجميع العيارات والعملات' : 'Live Gold Gram Price Across All Karats & Currencies'}
            </h2>
            <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[560px] text-xs sm:text-sm whitespace-nowrap">
                <thead>
                  <tr className="bg-[#111115] text-[#9CA3AF] border-b border-white/10">
                    <th className="py-3 px-4 text-start">{isAr ? 'العيار' : 'Karat'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'النقاء' : 'Fineness'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'مصر (ج.م)' : 'Egypt (EGP)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'السعودية (ر.س)' : 'Saudi (SAR)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'الإمارات (د.إ)' : 'UAE (AED)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'الكويت (د.ك)' : 'Kuwait (KWD)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'الدولار ($)' : 'USD ($)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {karats.map((item) => {
                    const ratio = item.k / 24;
                    return (
                      <tr key={item.k} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4 font-semibold gp-mixed-num text-[#F5F6F8]">
                          <a href={buildLocalizedPath(item.slug, language)} onClick={(e) => handleLink(e, item.slug)} className="hover:text-[#DFBE6F]">
                            {isAr ? item.ar : item.en}
                          </a>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#9CA3AF]">{item.purity}</td>
                        <td className="py-3 px-4 font-mono font-bold text-[#DFBE6F]">{fmt(g24Egp * ratio, isAr ? 'ج.م' : 'EGP')}</td>
                        <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(g24Usd * fxSar * ratio, isAr ? 'ر.س' : 'SAR', 2)}</td>
                        <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(g24Usd * fxAed * ratio, isAr ? 'د.إ' : 'AED', 2)}</td>
                        <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(g24Usd * fxKwd * ratio, isAr ? 'د.ك' : 'KWD', 2)}</td>
                        <td className="py-3 px-4 font-mono text-[#9CA3AF]">{fmt(g24Usd * ratio, '$', 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Multi-weight table */}
          <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'جدول أسعار أوزان الذهب في مصر اليوم (1 جرام حتى 100 جرام)' : 'Live Gold Weight Pricing Table in Egypt (1g to 100g)'}
            </h2>
            <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[560px] text-xs sm:text-sm whitespace-nowrap">
                <thead>
                  <tr className="bg-[#111115] text-[#9CA3AF] border-b border-white/10">
                    <th className="py-3 px-4 text-start">{isAr ? 'الوزن' : 'Weight'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'عيار 24 (ج.م)' : '24K (EGP)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'عيار 21 (ج.م)' : '21K (EGP)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'عيار 18 (ج.م)' : '18K (EGP)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'عيار 14 (ج.م)' : '14K (EGP)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {[1, 2, 5, 10, 20, 50, 100].map((w) => (
                    <tr key={w} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-4 font-semibold gp-mixed-num text-[#F5F6F8]">{isAr ? `${w} جرام` : `${w} g`}</td>
                      <td className="py-3 px-4 font-mono text-[#DFBE6F] font-bold">{fmt(g24Egp * w, isAr ? 'ج.م' : 'EGP')}</td>
                      <td className="py-3 px-4 font-mono text-[#E5E7EB] font-bold">{fmt(g21Egp * w, isAr ? 'ج.م' : 'EGP')}</td>
                      <td className="py-3 px-4 font-mono text-[#D4D7DE]">{fmt(g18Egp * w, isAr ? 'ج.م' : 'EGP')}</td>
                      <td className="py-3 px-4 font-mono text-[#9CA3AF]">{fmt(g24Egp * (14 / 24) * w, isAr ? 'ج.م' : 'EGP')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TOPIC 2: GOLD POUND PRICE ==================== */}
      {topicSlug === 'gold-pound-price' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { grams: 8, ar: 'الجنيه الذهب (8 جرام عيار 21)', en: 'Full Gold Pound (8g 21K)', fee: 450, cb: 190 },
              { grams: 4, ar: 'نصف الجنيه الذهب (4 جرام عيار 21)', en: 'Half Gold Pound (4g 21K)', fee: 260, cb: 100 },
              { grams: 2, ar: 'ربع الجنيه الذهب (2 جرام عيار 21)', en: 'Quarter Gold Pound (2g 21K)', fee: 165, cb: 60 },
            ].map((coin) => {
              const rawVal = g21Egp * coin.grams;
              return (
                <div key={coin.grams} className="goldprice-panel rounded-2xl p-5 space-y-2.5">
                  <div className="text-xs font-bold text-[#9CA3AF]">{isAr ? coin.ar : coin.en}</div>
                  <div className="text-2xl font-semibold gp-num gp-num-primary font-mono text-[#DFBE6F]">{fmt(rawVal, isAr ? 'ج.م' : 'EGP')}</div>
                  <div className="text-xs text-[#C8CBD2] space-y-1 pt-2 border-t border-white/10">
                    <div className="flex justify-between">
                      <span>{isAr ? 'مغلف معتمد (تقريبي بالمصنعية):' : 'Sealed Minted (Est. w/ fee):'}</span>
                      <strong className="font-mono text-[#F5F6F8]">{fmt(rawVal + coin.fee, isAr ? 'ج.م' : 'EGP')}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>{isAr ? 'كاش باك استرشادي بالغلاف:' : 'Est. Sealed Cashback:'}</span>
                      <strong className="font-mono text-emerald-400">+{coin.cb} {isAr ? 'ج.م' : 'EGP'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>{isAr ? 'وزن الذهب الخالص (24K):' : 'Pure 24K Gold Content:'}</span>
                      <strong className="font-mono">{((coin.grams * 21) / 24).toFixed(2)}g</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Gold Pound Quantity Calculator */}
          <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'حاسبة الجنيه الذهب (خام مقابل مغلف معتمد)' : 'Live Gold Pound Calculator (Raw vs. Sealed Minted)'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-bold text-[#B8BCC6]">{isAr ? 'عدد الجنيهات الذهبية' : 'Quantity (Gold Pounds)'}</span>
                <DecimalInput
                  min={0}
                  value={poundQty}
                  onValueChange={(val) => setPoundQty(val)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] gp-num font-mono font-medium text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-bold text-[#B8BCC6]">{isAr ? 'نوع الجنيه' : 'Coin Type'}</span>
                <select
                  value={poundType}
                  onChange={(e) => setPoundType(e.target.value as 'raw' | 'wrapped')}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] font-bold text-sm"
                >
                  <option value="wrapped">{isAr ? 'جنيه مغلف معتمد (BTC / سويس جولد)' : 'Sealed Minted Coin (BTC / Swiss)'}</option>
                  <option value="raw">{isAr ? 'جنيه خام / بلدي بدون غلاف' : 'Raw / Unsealed Local Coin'}</option>
                </select>
              </label>
              <div className="p-3 rounded-xl bg-[#C9A24B]/12 border border-[#C9A24B]/35 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-[#DFBE6F]">{isAr ? 'التكلفة التقديرية الآن' : 'Estimated Live Value'}</span>
                <span className="text-lg font-semibold gp-num gp-num-primary font-mono text-[#F5F6F8]">
                  {fmt(
                    Math.max(0, Number(poundQty) || 0) * (g21Egp * 8 + (poundType === 'wrapped' ? 450 : 0)),
                    isAr ? 'ج.م' : 'EGP'
                  )}
                </span>
                <span className="text-[11px] text-[#C8CBD2]">
                  {isAr
                    ? `إجمالي الوزن: ${(Math.max(0, Number(poundQty) || 0) * 8).toFixed(2)} جم عيار 21`
                    : `Total weight: ${(Math.max(0, Number(poundQty) || 0) * 8).toFixed(2)}g of 21K`}
                </span>
              </div>
            </div>
          </section>

          {/* Multi-currency & multiple pounds table */}
          <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'مضاعفات الجنيه الذهب والأسعار بالعملات العربية والدولار' : 'Gold Pound Multiples & Regional Currency Equivalents'}
            </h2>
            <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[560px] text-xs sm:text-sm whitespace-nowrap">
                <thead>
                  <tr className="bg-[#111115] text-[#9CA3AF] border-b border-white/10">
                    <th className="py-3 px-4 text-start">{isAr ? 'الفئة' : 'Unit'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'الوزن (21K)' : 'Weight (21K)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'بالجنيه المصري' : 'EGP'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'بالريال السعودي' : 'SAR'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'بالدرهم الإماراتي' : 'AED'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'بالدولار ($)' : 'USD'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {[
                    { mult: 0.25, ar: 'ربع جنيه ذهب', en: 'Quarter Pound' },
                    { mult: 0.5, ar: 'نصف جنيه ذهب', en: 'Half Pound' },
                    { mult: 1, ar: '1 جنيه ذهب', en: '1 Gold Pound' },
                    { mult: 2, ar: '2 جنيه ذهب', en: '2 Gold Pounds' },
                    { mult: 5, ar: '5 جنيه ذهب', en: '5 Gold Pounds' },
                    { mult: 10, ar: '10 جنيه ذهب', en: '10 Gold Pounds' },
                  ].map((r) => {
                    const grams = 8 * r.mult;
                    const g21Usd = g24Usd * (21 / 24);
                    return (
                      <tr key={r.mult} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4 font-black text-[#F5F6F8]">{isAr ? r.ar : r.en}</td>
                        <td className="py-3 px-4 font-mono text-[#9CA3AF]">{grams}g</td>
                        <td className="py-3 px-4 font-mono font-bold text-[#DFBE6F]">{fmt(g21Egp * grams, isAr ? 'ج.م' : 'EGP')}</td>
                        <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(g21Usd * fxSar * grams, isAr ? 'ر.س' : 'SAR', 2)}</td>
                        <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(g21Usd * fxAed * grams, isAr ? 'د.إ' : 'AED', 2)}</td>
                        <td className="py-3 px-4 font-mono text-[#9CA3AF]">{fmt(g21Usd * grams, '$', 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TOPIC 3: GOLD OUNCE PRICE ==================== */}
      {topicSlug === 'gold-ounce-price' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[
              { code: 'USD', val: xauUsd, dec: 2, labelAr: 'أونصة الذهب بالدولار الأمريكي', labelEn: 'Troy Ounce in US Dollar (USD)' },
              { code: isAr ? 'ج.م' : 'EGP', val: xauUsd * fxEgp, dec: 0, labelAr: 'أونصة الذهب بالجنيه المصري', labelEn: 'Troy Ounce in Egyptian Pound (EGP)' },
              { code: isAr ? 'ر.س' : 'SAR', val: xauUsd * fxSar, dec: 2, labelAr: 'أونصة الذهب بالريال السعودي', labelEn: 'Troy Ounce in Saudi Riyal (SAR)' },
              { code: isAr ? 'د.إ' : 'AED', val: xauUsd * fxAed, dec: 2, labelAr: 'أونصة الذهب بالدرهم الإماراتي', labelEn: 'Troy Ounce in UAE Dirham (AED)' },
              { code: 'EUR', val: xauUsd * fxEur, dec: 2, labelAr: 'أونصة الذهب باليورو', labelEn: 'Troy Ounce in Euro (EUR)' },
              { code: 'GBP', val: xauUsd * fxGbp, dec: 2, labelAr: 'أونصة الذهب بالإسترليني', labelEn: 'Troy Ounce in British Pound (GBP)' },
            ].map((c) => (
              <div key={c.labelEn} className="goldprice-panel rounded-2xl p-4 sm:p-5 space-y-1.5">
                <div className="text-xs font-bold text-[#9CA3AF]">{isAr ? c.labelAr : c.labelEn}</div>
                <div className="text-xl sm:text-2xl font-black font-mono text-[#DFBE6F]">{fmt(c.val, c.code, c.dec)}</div>
                <div className="text-[11px] text-[#8A8F99] font-mono">31.1035g · 24K (999.9)</div>
              </div>
            ))}
          </div>

          {/* Live Historical Gold Chart */}
          <section className="goldprice-panel rounded-3xl p-4 sm:p-6 space-y-3">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'الرسم البياني الحي لسعر أونصة الذهب عالمياً (XAU/USD)' : 'Interactive Live Gold Ounce Chart (XAU/USD)'}
            </h2>
            <InteractiveGoldChart />
          </section>

          {/* Ounce / Gram / Kilogram Conversion & Macro Drivers */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="text-lg font-black text-[#F5F6F8]">
                {isAr ? 'تحويل أونصة الذهب إلى جرام وكيلو' : 'Gold Ounce to Gram & Kilogram Conversions'}
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm text-[#C8CBD2]">
                <li className="flex justify-between py-2 border-b border-white/10">
                  <span>{isAr ? '1 أونصة ترويسية (24K)' : '1 Troy Ounce (24K)'}</span>
                  <strong className="font-mono text-[#F5F6F8]">31.1035 g = {fmt(xauUsd, '$', 2)}</strong>
                </li>
                <li className="flex justify-between py-2 border-b border-white/10">
                  <span>{isAr ? '1 جرام عيار 24 عالمي' : '1 Gram 24K Spot'}</span>
                  <strong className="font-mono text-[#DFBE6F]">{fmt(g24Usd, '$', 2)}</strong>
                </li>
                <li className="flex justify-between py-2 border-b border-white/10">
                  <span>{isAr ? '1 جرام عيار 21 عالمي' : '1 Gram 21K Spot'}</span>
                  <strong className="font-mono text-[#F5F6F8]">{fmt(g24Usd * (21 / 24), '$', 2)}</strong>
                </li>
                <li className="flex justify-between py-2">
                  <span>{isAr ? '1 كيلوجرام ذهب (32.1507 أونصة)' : '1 Kilogram (32.1507 oz)'}</span>
                  <strong className="font-mono text-[#DFBE6F]">{fmt(g24Usd * 1000, '$', 2)}</strong>
                </li>
              </ul>
            </div>

            <div className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="text-lg font-black text-[#F5F6F8]">
                {isAr ? 'المحركات العالمية لسعر الأونصة' : 'Key Global Drivers of XAU/USD'}
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">
                <li>• {isAr ? 'مؤشر الدولار الأمريكي (DXY): علاقة عكسية تاريخياً؛ تراجع الدولار يدعم ارتفاع الأونصة.' : 'US Dollar Index (DXY): historically inversely correlated with spot gold.'}</li>
                <li>• {isAr ? 'أسعار الفائدة الفيدرالية وعوائد السندات الحقيقية: خفض الفائدة يقلل تكلفة الفرصة البديلة للاحتفاظ بالذهب.' : 'Federal Reserve interest rates & real yields: lower real yields reduce gold’s opportunity cost.'}</li>
                <li>• {isAr ? 'مشتريات البنوك المركزية والتضخم العالمي: طلب مؤسسي مستمر لتنويع الاحتياطيات الدولية.' : 'Central bank reserve accumulation and inflation hedging demand.'}</li>
                <li>• {isAr ? 'التوترات الجيوسياسية: ترفع الطلب على الذهب كملاذ آمن عالمي.' : 'Geopolitical uncertainty boosts safe-haven inflows into physical and spot gold.'}</li>
              </ul>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TOPIC 4: GOLD KARATS GUIDE ==================== */}
      {topicSlug === 'gold-karats-guide' && (
        <div className="space-y-6">
          <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'جدول مقارنة عيارات الذهب: النقاء، الدمغة، التركيبة، والسعر الحي اليوم' : 'Master Gold Karats Matrix: Purity, Hallmarks, Alloys & Live Pricing'}
            </h2>
            <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[560px] text-xs sm:text-sm whitespace-nowrap">
                <thead>
                  <tr className="bg-[#111115] text-[#9CA3AF] border-b border-white/10">
                    <th className="py-3 px-4 text-start">{isAr ? 'العيار' : 'Karat'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'ختم الدمغة' : 'Hallmark'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'نسبة الذهب' : 'Gold %'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'التركيبة المعدنية' : 'Alloy Composition'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'الاستخدام الأمثل' : 'Best Use'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'سعر الجرام اليوم (ج.م)' : 'Live Rate (EGP)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {karats.map((item) => (
                    <tr key={item.k} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-4 font-black text-[#F5F6F8]">
                        <a href={buildLocalizedPath(item.slug, language)} onClick={(e) => handleLink(e, item.slug)} className="hover:text-[#DFBE6F]">
                          {isAr ? item.ar : item.en}
                        </a>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#DFBE6F] font-bold">{item.stamp}</td>
                      <td className="py-3 px-4 font-mono text-[#E5E7EB]">{item.pct}</td>
                      <td className="py-3 px-4 text-[#C8CBD2]">{isAr ? item.alloyAr : item.alloyEn}</td>
                      <td className="py-3 px-4 text-[#9CA3AF]">{isAr ? item.useAr : item.useEn}</td>
                      <td className="py-3 px-4 font-mono font-bold text-[#DFBE6F]">{fmt(g24Egp * (item.k / 24), isAr ? 'ج.م' : 'EGP')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                titleAr: 'للادخار والاستثمار طويل الأجل',
                titleEn: 'Best for Long-Term Saving',
                badgeAr: 'عيار 24 و21 (سبائك وجنيهات)',
                badgeEn: '24K Bars & 21K Coins',
                bodyAr: 'السبائك عيار 24 (دمغة 999.9) تقدم أعلى نقاء وأقل تكلفة مصنعية لكل جرام، ويأتي الجنيه الذهب عيار 21 (8 جم) كخيار عملي لتقسيم المدخرات.',
                bodyEn: '24K certified bullion bars (999.9) deliver maximum purity and lowest making fees per gram; 21K Gold Pounds offer convenient smaller denominations.',
              },
              {
                titleAr: 'للشبكة والمناسبات في مصر والعالم العربي',
                titleEn: 'Best for Classic Regional Jewelry',
                badgeAr: 'عيار 21 (دمغة 875)',
                badgeEn: '21K Gold (875)',
                bodyAr: 'يجمع بين اللون الذهبي الدافئ والسيولة العالية في الصاغة المصرية مع مصنعية متوسطة وقبول فوري عند إعادة البيع.',
                bodyEn: 'Balances rich golden hue, high resale liquidity across Egypt and Arab markets, and moderate retail making fees.',
              },
              {
                titleAr: 'للاستخدام اليومي والتصاميم الحديثة',
                titleEn: 'Best for Daily Wear & Modern Designs',
                badgeAr: 'عيار 18 و14 (دمغة 750 / 585)',
                badgeEn: '18K & 14K Gold',
                bodyAr: 'أكثر صلابة ومقاومة للخدش ومناسب لترصيع الألماس والأحجار والتصاميم العصرية، مع مراعاة أن مصنعيته أعلى من عيار 21.',
                bodyEn: 'Stronger, scratch-resistant alloys ideal for intricate modern craftsmanship and gemstone settings, though carrying higher making fees.',
              },
            ].map((card) => (
              <div key={card.titleEn} className="goldprice-panel rounded-2xl p-5 space-y-2.5">
                <span className="inline-block px-2.5 py-1 rounded-lg bg-[#C9A24B]/15 text-[#DFBE6F] text-[11px] font-bold">
                  {isAr ? card.badgeAr : card.badgeEn}
                </span>
                <h3 className="text-base font-black text-[#F5F6F8]">{isAr ? card.titleAr : card.titleEn}</h3>
                <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">{isAr ? card.bodyAr : card.bodyEn}</p>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* ==================== TOPIC 5: HOW GOLD PRICE IS CALCULATED ==================== */}
      {topicSlug === 'how-gold-price-is-calculated' && (
        <div className="space-y-6">
          <section className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-5">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'المعادلات الأربع لحساب سعر الذهب (مطبّقة على أسعار اليوم الحية)' : 'The 4 Exact Gold Pricing Formulas (Live Worked Example Today)'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#DFBE6F]">{isAr ? 'الخطوة 1: تحويل الأونصة إلى جرام عيار 24 بالدولار' : 'Step 1: Global Ounce to 24K USD Gram'}</div>
                <code className="block text-xs font-mono text-[#F5F6F8] bg-black/40 p-2.5 rounded-xl">
                  24K_USD = XAU/USD ÷ 31.1034768
                </code>
                <p className="text-xs text-[#C8CBD2] font-mono">
                  {hasLive ? `${xauUsd.toFixed(2)} ÷ 31.1034768 = $${g24Usd.toFixed(2)} / g` : isAr ? 'جارٍ تحميل السعر الحي...' : 'Loading live rate...'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#DFBE6F]">{isAr ? 'الخطوة 2: التحويل إلى العملة المحلية (مصر EGP)' : 'Step 2: Convert to Local Currency (EGP)'}</div>
                <code className="block text-xs font-mono text-[#F5F6F8] bg-black/40 p-2.5 rounded-xl">
                  24K_EGP = 24K_USD × USD/EGP
                </code>
                <p className="text-xs text-[#C8CBD2] font-mono">
                  {hasLive ? `$${g24Usd.toFixed(2)} × ${fxEgp.toFixed(2)} = ${Math.round(g24Egp).toLocaleString('en-US')} EGP / g` : '—'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#DFBE6F]">{isAr ? 'الخطوة 3: حساب أي عيار (مثال عيار 21 وعيار 18)' : 'Step 3: Apply Karat Purity Ratio'}</div>
                <code className="block text-xs font-mono text-[#F5F6F8] bg-black/40 p-2.5 rounded-xl">
                  Karat_Price = 24K_EGP × (Karat ÷ 24)
                </code>
                <p className="text-xs text-[#C8CBD2] font-mono">
                  {hasLive
                    ? `21K = ${Math.round(g21Egp).toLocaleString('en-US')} EGP | 18K = ${Math.round(g18Egp).toLocaleString('en-US')} EGP`
                    : '—'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#DFBE6F]">{isAr ? 'الخطوة 4: فاتورة الشراء شاملة المصنعية وضريبة 14%' : 'Step 4: Final Retail Invoice (w/ Making Fee & 14% VAT)'}</div>
                <code className="block text-xs font-mono text-[#F5F6F8] bg-black/40 p-2.5 rounded-xl">
                  Total = (Weight × Raw) + (Weight × Fee) × 1.14
                </code>
                <p className="text-xs text-[#C8CBD2] font-mono">
                  {hasLive
                    ? `10g 21K (+120 fee) = ${Math.round(g21Egp * 10 + 1200 * 1.14).toLocaleString('en-US')} EGP`
                    : '—'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <a
                href={buildLocalizedPath('/tools/gold-price-calculator', language)}
                onClick={(e) => handleLink(e, '/tools/gold-price-calculator')}
                className="px-4 py-2 rounded-xl bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-xs font-black text-[#DFBE6F] hover:bg-[#C9A24B]/25 transition"
              >
                {isAr ? 'جرّب حاسبة سعر الذهب الحية' : 'Try Live Gold Price Calculator'}
              </a>
              <a
                href={buildLocalizedPath('/tools/gold-making-fee', language)}
                onClick={(e) => handleLink(e, '/tools/gold-making-fee')}
                className="px-4 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#E5E7EB] hover:border-[#C9A24B]/40 transition"
              >
                {isAr ? 'افتح حاسبة المصنعية والضريبة' : 'Open Making Fee & VAT Calculator'}
              </a>
              <a
                href={buildLocalizedPath('/methodology', language)}
                onClick={(e) => handleLink(e, '/methodology')}
                className="px-4 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#E5E7EB] hover:border-[#C9A24B]/40 transition"
              >
                {isAr ? 'منهجية GoldPulse Live ومصادر البيانات' : 'GoldPulse Live Data Methodology'}
              </a>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TOPIC 6: RAW GOLD VS JEWELRY ==================== */}
      {topicSlug === 'raw-gold-vs-jewelry' && (
        <div className="space-y-6">
          {/* Live 10g Cost & Resale Simulation */}
          <section className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-4">
            <div className="flex items-center gap-2.5">
              <Scale className="w-5 h-5 text-[#DFBE6F]" />
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                {isAr ? 'مقارنة عملية حية لوزن 10 جرام اليوم: سبيكة عيار 24 مقابل مشغولات 21 و18' : 'Live 10-Gram Cost & Resale Comparison Today: 24K Bullion vs. 21K & 18K Jewelry'}
              </h2>
            </div>
            <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[560px] text-xs sm:text-sm whitespace-nowrap">
                <thead>
                  <tr className="bg-[#111115] text-[#9CA3AF] border-b border-white/10">
                    <th className="py-3 px-4 text-start">{isAr ? 'الخيار (وزن 10 جرام)' : 'Option (10 Grams)'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'تكلفة الشراء التقديرية' : 'Est. Purchase Cost'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'قيمة إعادة البيع الفورية' : 'Est. Immediate Resale'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'فارق التكلفة (المصنعية/الفارق)' : 'Upfront Spread / Fee Gap'}</th>
                    <th className="py-3 px-4 text-start">{isAr ? 'الأنسب لـ' : 'Best For'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <tr>
                    <td className="py-3 px-4 font-black text-[#DFBE6F]">{isAr ? 'سبيكة ذهب عيار 24 مغلفة (10 جم)' : 'Sealed 24K Gold Bar (10g)'}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#F5F6F8]">{fmt(live10gComparison.bullionBuy, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 font-mono text-emerald-400">{fmt(live10gComparison.bullionResale, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 font-mono text-[#C8CBD2]">{fmt(live10gComparison.bullionDiff, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 text-[#C8CBD2]">{isAr ? 'الادخار وحفظ القيمة' : 'Saving & wealth preservation'}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-black text-[#F5F6F8]">{isAr ? 'مشغولات ذهب عيار 21 (10 جم)' : '21K Gold Jewelry (10g)'}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#F5F6F8]">{fmt(live10gComparison.jewelry21Buy, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(live10gComparison.jewelry21Resale, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 font-mono text-amber-300">{fmt(live10gComparison.jewelry21Diff, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 text-[#C8CBD2]">{isAr ? 'الزينة مع احتفاظ متوسط بالقيمة' : 'Wear + balanced value'}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-black text-[#F5F6F8]">{isAr ? 'مشغولات ذهب عيار 18 (10 جم)' : '18K Gold Jewelry (10g)'}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#F5F6F8]">{fmt(live10gComparison.jewelry18Buy, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 font-mono text-[#E5E7EB]">{fmt(live10gComparison.jewelry18Resale, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 font-mono text-rose-300">{fmt(live10gComparison.jewelry18Diff, isAr ? 'ج.م' : 'EGP')}</td>
                    <td className="py-3 px-4 text-[#C8CBD2]">{isAr ? 'الزينة العصرية والهدايا' : 'Modern fashion & gifts'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#9CA3AF]">
              {isAr
                ? '* القيم محسوبة لحظياً من السعر الخام الحي مع متوسط مصنعية استرشادي (65 ج.م/جم للسبيكة 10 جم، 130 ج.م/جم لعيار 21، 220 ج.م/جم لعيار 18) وتختلف فعلياً حسب الشركة الصانعة والتصميم.'
                : '* Computed live from current spot parity using indicative making fee benchmarks (65 EGP/g 10g bullion, 130 EGP/g 21K, 220 EGP/g 18K); actual retail charges vary by manufacturer and design.'}
            </p>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="goldprice-panel rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-400 font-black text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isAr ? 'متى تختار الذهب الخام (سبائك أو جنيهات)؟' : 'When to Choose Raw Gold (Bullion & Coins)'}</span>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#C8CBD2]">
                <li>• {isAr ? 'هدفك الأساسي هو التحوط ضد التضخم وحفظ القوة الشرائية.' : 'Your primary goal is inflation hedging and capital preservation.'}</li>
                <li>• {isAr ? 'تريد أقل فارق ممكن بين سعر الشراء وسعر البيع.' : 'You want minimal spread between purchase cost and resale value.'}</li>
                <li>• {isAr ? 'تخطط للاحتفاظ بالذهب لفترة متوسطة أو طويلة مع الاستفادة من الكاش باك.' : 'You plan medium-to-long holding periods with sealed cashback protection.'}</li>
              </ul>
            </div>
            <div className="goldprice-panel rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#DFBE6F] font-black text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{isAr ? 'متى تختار المشغولات الذهبية (21K / 18K)؟' : 'When to Choose Gold Jewelry (21K / 18K)'}</span>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#C8CBD2]">
                <li>• {isAr ? 'هدفك هو الزينة الشخصية أو الهدايا أو الشبكة.' : 'Your goal is personal wear, gifts, or wedding jewelry.'}</li>
                <li>• {isAr ? 'تدرك أن المصنعية مقابل التصميم ولا تُسترد عند إعادة البيع.' : 'You understand making fees pay for design craftsmanship and are not recovered upon resale.'}</li>
                <li>• {isAr ? 'تحرص على فاتورة ضريبية رسمية توضح العيار والوزن الصافي بدون فصوص.' : 'You verify an official invoice detailing net gold weight and hallmark purity.'}</li>
              </ul>
            </div>
          </section>
        </div>
      )}

      {/* Transparent Methodology & Trust Banner */}
      <aside className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#0D0E12] border border-white/10 text-xs text-[#B8BCC6]">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#DFBE6F] shrink-0 mt-0.5" />
          <p>
            {isAr
              ? 'إخلاء مسؤولية ومصدر البيانات: الأرقام المعروضة مرجعية ومحدثة آلياً من الأونصة العالمية (XAU/USD) وأسعار الصرف الحية لأغراض المعلومات والتحليل وليست توصية استثمارية.'
              : 'Disclaimer & Methodology: Figures reflect live XAU/USD spot parity and live FX benchmarks for informational purposes and do not constitute regulated investment advice.'}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <a href={buildLocalizedPath('/methodology', language)} onClick={(e) => handleLink(e, '/methodology')} className="text-[#DFBE6F] hover:underline font-bold">
            {isAr ? 'المنهجية' : 'Methodology'}
          </a>
          <a href={buildLocalizedPath('/corrections-policy', language)} onClick={(e) => handleLink(e, '/corrections-policy')} className="text-[#C8CBD2] hover:text-[#DFBE6F] hover:underline font-bold">
            {isAr ? 'تصحيح الأخطاء' : 'Corrections'}
          </a>
        </div>
      </aside>

      {/* SEO Gold Topic In-Content Ad Slot #2 (Before FAQs) */}
      <InContentNativeAd
        slotKey={`page:gold-topic:${topicSlug}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* Topic FAQs */}
      <section className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="w-5 h-5 text-[#DFBE6F]" />
          <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
            {isAr ? 'أسئلة شائعة' : 'Frequently Asked Questions'}
          </h2>
        </div>
        <div className="divide-y divide-white/10">
          {meta.faqs.map((fq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="py-3">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-3 text-start font-bold text-sm text-[#F5F6F8] hover:text-[#DFBE6F] transition cursor-pointer"
                >
                  <span>{isAr ? fq.qAr : fq.qEn}</span>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-[#DFBE6F] shrink-0" /> : <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" />}
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">{isAr ? fq.aAr : fq.aEn}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Related Internal Links */}
      <section className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#DFBE6F]" />
          <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
            {isAr ? 'صفحات وحاسبات ذهب ذات صلة' : 'Related Gold Pages & Calculators'}
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {[
            { path: '/', ar: 'سعر الذهب اليوم', en: 'Gold Price Today' },
            { path: '/gold-prices/24k', ar: 'سعر الذهب عيار 24', en: '24K Gold Price' },
            { path: '/gold-prices/21k', ar: 'سعر الذهب عيار 21', en: '21K Gold Price' },
            { path: '/gold-prices/18k', ar: 'سعر الذهب عيار 18', en: '18K Gold Price' },
            { path: '/gold-prices/14k', ar: 'سعر الذهب عيار 14', en: '14K Gold Price' },
            { path: '/bullion', ar: 'أسعار سبائك الذهب', en: 'Gold Bullion Bars' },
            { path: '/tools/gold-price-calculator', ar: 'حاسبة سعر الذهب', en: 'Gold Price Calculator' },
            { path: '/tools/gold-making-fee', ar: 'حاسبة مصنعية الذهب', en: 'Making Fee Calculator' },
            { path: '/tools/gold-selling', ar: 'حاسبة بيع وشراء الذهب', en: 'Buy & Sell Calculator' },
            { path: '/tools/gold-zakat', ar: 'حاسبة زكاة الذهب', en: 'Gold Zakat Calculator' },
            ...GOLD_SEO_TOPIC_LIST.filter((t) => t.slug !== topicSlug).map((t) => ({
              path: t.path,
              ar: t.h1Ar.split(':')[0].split(' مباشر')[0].trim(),
              en: t.h1En.split(':')[0].trim(),
            })),
          ].map((item) => (
            <a
              key={item.path}
              href={buildLocalizedPath(item.path, language)}
              onClick={(e) => handleLink(e, item.path)}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#111115] hover:bg-[#191922] border border-white/10 hover:border-[#C9A24B]/45 text-xs font-bold text-[#E5E7EB] hover:text-[#DFBE6F] transition"
            >
              <span className="truncate">{isAr ? item.ar : item.en}</span>
              <ArrowIcon className="w-3.5 h-3.5 text-[#DFBE6F] shrink-0" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ArabicGoldSeoTopicPage;
