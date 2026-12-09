import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Clock,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Scale,
  BookOpen,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  ArrowUpLeft,
  ArrowUpRight,
  Info,
  Coins,
  Layers,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { DecimalInput } from '../common/DecimalInput';

interface HomepageGoldAuthoritySectionProps {
  onNavigatePath: (path: string) => void;
}

const TROY_OZ_GRAMS = 31.1034768;

const KARAT_SPECS = [
  { key: '24', slug: '/gold-prices/24k', purity: '999.9', ratio: 24 / 24, labelAr: 'عيار 24', labelEn: '24K Gold', spreadEgp: 25, useAr: 'السبائك والاستثمار الصافي', useEn: 'Bullion & pure investment' },
  { key: '22', slug: '/gold-prices/22k', purity: '916.7', ratio: 22 / 24, labelAr: 'عيار 22', labelEn: '22K Gold', spreadEgp: 22, useAr: 'مشغولات الخليج والعملات الذهبية', useEn: 'Gulf jewelry & gold coins' },
  { key: '21', slug: '/gold-prices/21k', purity: '875.0', ratio: 21 / 24, labelAr: 'عيار 21', labelEn: '21K Gold', spreadEgp: 20, useAr: 'العيار الأكثر تداولاً في مصر والجنيه الذهب', useEn: 'Egypt benchmark & Gold Pound' },
  { key: '18', slug: '/gold-prices/18k', purity: '750.0', ratio: 18 / 24, labelAr: 'عيار 18', labelEn: '18K Gold', spreadEgp: 18, useAr: 'المشغولات العصرية والتصاميم الدقيقة', useEn: 'Modern fine jewelry designs' },
  { key: '14', slug: '/gold-prices/14k', purity: '583.3', ratio: 14 / 24, labelAr: 'عيار 14', labelEn: '14K Gold', spreadEgp: 15, useAr: 'مشغولات اقتصادية عالية الصلابة', useEn: 'Durable value jewelry' },
  { key: '12', slug: '/gold-gram-price', purity: '500.0', ratio: 12 / 24, labelAr: 'عيار 12', labelEn: '12K Gold', spreadEgp: 12, useAr: '50% ذهب خالص + معادن تقوية', useEn: '50% pure gold alloy' },
  { key: '9', slug: '/gold-gram-price', purity: '375.0', ratio: 9 / 24, labelAr: 'عيار 9', labelEn: '9K Gold', spreadEgp: 10, useAr: 'الاستخدام اليومي بتكلفة منخفضة', useEn: 'Entry-level everyday alloy' },
];

export const HomepageGoldAuthoritySection: React.FC<HomepageGoldAuthoritySectionProps> = ({
  onNavigatePath,
}) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const { getAsset, lastUpdated } = useMarketData();

  const xauAsset = getAsset('XAU/USD');
  const usdEgpAsset = getAsset('USD/EGP');
  const xauUsd = Number(xauAsset?.price || 0);
  const usdEgp = Number(usdEgpAsset?.price || 0);
  const changePct = Number(xauAsset?.changePercent || 0);
  const hasLiveSpot = xauUsd > 500 && usdEgp > 5;
  const lastUpdatedLabel = useMemo(() => {
    if (!lastUpdated) return isAr ? 'مباشر' : 'Live';
    const d = lastUpdated instanceof Date ? lastUpdated : new Date(lastUpdated);
    return Number.isFinite(d.getTime())
      ? d.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : String(lastUpdated);
  }, [lastUpdated, isAr]);

  const gram24Usd = hasLiveSpot ? xauUsd / TROY_OZ_GRAMS : 0;
  const gram24Egp = hasLiveSpot ? gram24Usd * usdEgp : 0;
  const gram21Egp = gram24Egp * (21 / 24);
  const poundEgp = gram21Egp * 8;
  const ounceEgp = hasLiveSpot ? xauUsd * usdEgp : 0;

  // Quick live homepage calculator state
  const [calcKarat, setCalcKarat] = useState<'24' | '22' | '21' | '18' | '14'>('21');
  const [calcGrams, setCalcGrams] = useState<string>('10');
  const [calcFeePerGram, setCalcFeePerGram] = useState<string>('120');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const calcResult = useMemo(() => {
    const grams = Math.max(0, Number(calcGrams) || 0);
    const fee = Math.max(0, Number(calcFeePerGram) || 0);
    const karatNum = Number(calcKarat) || 21;
    const rawGram = gram24Egp * (karatNum / 24);
    const rawTotal = rawGram * grams;
    const feeTotal = fee * grams;
    const vatTotal = feeTotal * 0.14;
    return {
      rawGram,
      rawTotal,
      feeTotal,
      vatTotal,
      grandTotal: rawTotal + feeTotal + vatTotal,
    };
  }, [calcKarat, calcGrams, calcFeePerGram, gram24Egp]);

  const fmtEgp = (val: number) =>
    hasLiveSpot && val > 0
      ? `${Math.round(val).toLocaleString('en-US')} ${isAr ? 'ج.م' : 'EGP'}`
      : isAr
        ? 'جارٍ التحديث...'
        : 'Updating...';

  const fmtUsd = (val: number) =>
    hasLiveSpot && val > 0 ? `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—';

  const handleLink = (e: React.MouseEvent, targetPath: string) => {
    e.preventDefault();
    onNavigatePath(targetPath);
  };

  const faqs = useMemo(
    () =>
      isAr
        ? [
            {
              q: 'كيف يتم احتساب سعر الذهب اليوم في مصر على منصة نبض الذهب مباشر؟',
              a: 'تُحسب أسعار جرام الذهب المرجعية تلقائياً من سعر الأونصة العالمية الفوري (XAU/USD) مقسوماً على 31.1034768 جرام ومضروباً في سعر صرف الدولار مقابل الجنيه المصري (USD/EGP) ثم في نسبة نقاء العيار (مثل 21/24 لعيار 21). وتعرض المنصة هذا السعر الخام المرجعي مع فارق بيع وشراء استرشادي وتوضح أنه غير شامل لمصنعية الصائغ أو الدمغة.',
            },
            {
              q: 'ما الفرق بين سعر الذهب الخام وسعر المشغولات في الصاغة؟',
              a: 'السعر الخام يمثل قيمة معدن الذهب الصافي فقط دون أي إضافات، وهو الأساس عند تقييم السبائك والذهب المستعمل. أما سعر المشغولات فيُضاف إليه مصنعية الصائغ لكل جرام ورسوم الدمغة وضريبة القيمة المضافة (14% على قيمة المصنعية فقط)، وغالباً لا تُسترد المصنعية عند إعادة البيع.',
            },
            {
              q: 'كم جراماً يزن الجنيه الذهب وكيف يُحسب سعره؟',
              a: 'يزن الجنيه الذهب القياسي 8 جرامات من الذهب عيار 21 (نقاء 875)، أي ما يعادل 7 جرامات من الذهب الخالص عيار 24. ويُحسب سعره الخام بضرب سعر جرام عيار 21 × 8، وتُضاف مصنعية منخفضة للجنيه المغلف المعتمد مع إمكانية استرداد جزء منها (كاش باك) عند إعادته بغلافه.',
            },
            {
              q: 'هل السبائك عيار 24 أفضل للادخار أم المشغولات عيار 21؟',
              a: 'للادخار وحفظ القيمة، تتفوق سبائك الذهب عيار 24 والجنيهات الذهبية بسبب انخفاض المصنعية وإمكانية الكاش باك عند البيع، بينما تناسب المشغولات عيار 21 و18 الزينة والاستخدام الشخصي لصلابتها وتنوع تصاميمها مع ارتفاع تكلفة المصنعية.',
            },
            {
              q: 'كم يبلغ نصاب زكاة الذهب اليوم؟',
              a: 'نصاب زكاة الذهب هو 85 جراماً من الذهب الخالص عيار 24، وهو ما يعادل 97.14 جراماً من عيار 21 أو 113.33 جراماً من عيار 18. وعند بلوغ النصاب وحولان الحول الهجري تُخرج الزكاة بنسبة 2.5% من القيمة السوقية الحالية للذهب.',
            },
          ]
        : [
            {
              q: 'How is the live gold price calculated on GoldPulse Live?',
              a: 'Reference gram rates are derived directly from live global spot gold (XAU/USD) divided by 31.1034768 grams, multiplied by live FX rates (such as USD/EGP) and karat purity (e.g., 21/24 for 21K). Displayed benchmark rates represent raw bullion parity before jeweler making fees and taxes.',
            },
            {
              q: 'What is the difference between raw bullion price and retail jewelry price?',
              a: 'Raw gold price reflects pure metal value only. Retail jewelry adds jeweler workmanship (making fee per gram), official assay hallmarking fees, and VAT applied on the making fee. Making fees are typically not recovered when reselling used jewelry.',
            },
            {
              q: 'How much does an Egyptian Gold Pound weigh?',
              a: 'A standard Gold Pound weighs 8 grams of 21K gold (875 fineness), equal to 7 grams of pure 24K gold. Its raw value equals 8 × live 21K gram rate.',
            },
            {
              q: 'What is the Gold Zakat nisab threshold?',
              a: 'The Zakat threshold is 85 grams of pure 24K gold (equivalent to 97.14g of 21K or 113.33g of 18K), with 2.5% payable once held for one lunar year.',
            },
          ],
    [isAr]
  );

  const specializedLinks = [
    { path: '/gold-gram-price', ar: 'سعر جرام الذهب', en: 'Gold Gram Price', cat: 'prices' },
    { path: '/gold-prices/24k', ar: 'سعر الذهب عيار 24', en: '24K Gold Price', cat: 'prices' },
    { path: '/gold-prices/21k', ar: 'سعر الذهب عيار 21', en: '21K Gold Price', cat: 'prices' },
    { path: '/gold-prices/18k', ar: 'سعر الذهب عيار 18', en: '18K Gold Price', cat: 'prices' },
    { path: '/gold-prices/14k', ar: 'سعر الذهب عيار 14', en: '14K Gold Price', cat: 'prices' },
    { path: '/gold-pound-price', ar: 'سعر الجنيه الذهب', en: 'Gold Pound Price', cat: 'prices' },
    { path: '/gold-ounce-price', ar: 'سعر أونصة الذهب', en: 'Gold Ounce Price', cat: 'prices' },
    { path: '/bullion', ar: 'أسعار سبائك الذهب', en: 'Gold Bullion Prices', cat: 'prices' },
    { path: '/tools/gold-price-calculator', ar: 'حاسبة سعر الذهب', en: 'Gold Price Calculator', cat: 'tools' },
    { path: '/tools/gold-making-fee', ar: 'حاسبة مصنعية الذهب', en: 'Making Fee Calculator', cat: 'tools' },
    { path: '/tools/gold-selling', ar: 'حاسبة بيع وشراء الذهب', en: 'Buy & Sell Gold Calculator', cat: 'tools' },
    { path: '/tools/gold-zakat', ar: 'حاسبة زكاة الذهب', en: 'Gold Zakat Calculator', cat: 'tools' },
    { path: '/gold-karats-guide', ar: 'دليل عيارات الذهب', en: 'Gold Karats Guide', cat: 'guides' },
    { path: '/how-gold-price-is-calculated', ar: 'طريقة حساب سعر الذهب', en: 'How Gold Price Is Calculated', cat: 'guides' },
    { path: '/raw-gold-vs-jewelry', ar: 'الفرق بين الذهب الخام والمشغولات', en: 'Raw Gold vs Jewelry', cat: 'guides' },
    { path: '/methodology', ar: 'منهجية التسعير ومصادر البيانات', en: 'Pricing Methodology & Sources', cat: 'trust' },
  ];

  const ArrowIcon = isAr ? ArrowUpLeft : ArrowUpRight;

  return (
    <section
      dir={dir}
      aria-label={isAr ? 'دليل وأسعار الذهب اليوم في مصر' : 'Live Gold Prices & Market Guide'}
      className="space-y-6"
    >
      {/* 1. Complete Live Karats, Buy/Sell Reference, Gold Pound & Bullion Matrix */}
      <div className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/12 border border-[#C9A24B]/30 text-[11px] font-bold text-[#DFBE6F]">
              <Coins className="w-3.5 h-3.5" />
              <span>{isAr ? 'أسعار الذهب اليوم مباشر — مرجع لحظي حي' : 'Live Reference Gold Rates — Real-Time Spot Parity'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
              {isAr
                ? 'جدول سعر جرام الذهب اليوم في مصر (جميع العيارات + الجنيه والأونصة)'
                : 'Live Gold Price Per Gram Across All Karats, Gold Pound & Troy Ounce'}
            </h2>
            <p className="text-xs sm:text-sm text-[#B8BCC6] leading-relaxed">
              {isAr
                ? 'أسعار مرجعية حية محسوبة آلياً من سعر الأونصة العالمية (XAU/USD) وسعر الصرف الحي مع توضيح السعر الاسترشادي للبيع والشراء والتغير اليومي.'
                : 'Live benchmark rates computed automatically from global spot XAU/USD and live FX parity, showing reference sell/buy spread and daily change.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-[#C8CBD2]">
              <Clock className="w-3.5 h-3.5 text-[#DFBE6F]" />
              <span>
                {isAr ? 'آخر تحديث:' : 'Last updated:'}{' '}
                <strong className="text-[#F5F6F8] font-mono">{lastUpdatedLabel}</strong>
              </span>
            </div>
            {hasLiveSpot && (
              <div
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border font-bold font-mono ${
                  changePct >= 0
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                }`}
              >
                {changePct >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                <span>{`${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`}</span>
              </div>
            )}
          </div>
        </div>

        {/* Summary KPI Cards: 21K, 24K, Gold Pound, Ounce */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <a
            href={buildLocalizedPath('/gold-prices/21k', language)}
            onClick={(e) => handleLink(e, '/gold-prices/21k')}
            className="goldprice-card p-4 rounded-2xl hover:border-[#C9A24B]/50 transition group block"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold gp-mixed-num text-[#9CA3AF]">
              <span>{isAr ? 'عيار 21 (الأكثر تداولاً)' : '21K Gold (Egypt Benchmark)'}</span>
              <ArrowIcon className="w-3.5 h-3.5 text-[#DFBE6F] opacity-70 group-hover:opacity-100" />
            </div>
            <div className="mt-2 text-lg sm:text-xl font-semibold text-[#DFBE6F] gp-num gp-num-primary font-mono">{fmtEgp(gram21Egp)}</div>
            <div className="mt-1 text-[11px] text-[#8A8F99] gp-num font-mono">{fmtUsd(gram24Usd * (21 / 24))} / g</div>
          </a>

          <a
            href={buildLocalizedPath('/gold-prices/24k', language)}
            onClick={(e) => handleLink(e, '/gold-prices/24k')}
            className="goldprice-card p-4 rounded-2xl hover:border-[#C9A24B]/50 transition group block"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold gp-mixed-num text-[#9CA3AF]">
              <span>{isAr ? 'عيار 24 (السبائك 999.9)' : '24K Gold (999.9 Bullion)'}</span>
              <ArrowIcon className="w-3.5 h-3.5 text-[#DFBE6F] opacity-70 group-hover:opacity-100" />
            </div>
            <div className="mt-2 text-lg sm:text-xl font-medium text-[#F5F6F8] gp-num font-mono">{fmtEgp(gram24Egp)}</div>
            <div className="mt-1 text-[11px] text-[#8A8F99] gp-num font-mono">{fmtUsd(gram24Usd)} / g</div>
          </a>

          <a
            href={buildLocalizedPath('/gold-pound-price', language)}
            onClick={(e) => handleLink(e, '/gold-pound-price')}
            className="goldprice-card p-4 rounded-2xl hover:border-[#C9A24B]/50 transition group block"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold gp-mixed-num text-[#9CA3AF]">
              <span>{isAr ? 'الجنيه الذهب (8 جم عيار 21)' : 'Gold Pound (8g 21K)'}</span>
              <ArrowIcon className="w-3.5 h-3.5 text-[#DFBE6F] opacity-70 group-hover:opacity-100" />
            </div>
            <div className="mt-2 text-lg sm:text-xl font-medium text-[#F5F6F8] gp-num font-mono">{fmtEgp(poundEgp)}</div>
            <div className="mt-1 text-[11px] text-[#8A8F99] gp-num font-mono">{fmtUsd(gram24Usd * 7)}</div>
          </a>

          <a
            href={buildLocalizedPath('/gold-ounce-price', language)}
            onClick={(e) => handleLink(e, '/gold-ounce-price')}
            className="goldprice-card p-4 rounded-2xl hover:border-[#C9A24B]/50 transition group block"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-[#9CA3AF]">
              <span>{isAr ? 'الأونصة العالمية (XAU/USD)' : 'Troy Ounce (XAU/USD)'}</span>
              <ArrowIcon className="w-3.5 h-3.5 text-[#DFBE6F] opacity-70 group-hover:opacity-100" />
            </div>
            <div className="mt-2 text-lg sm:text-xl font-black text-[#F5F6F8] font-mono">{fmtUsd(xauUsd)}</div>
            <div className="mt-1 text-[11px] text-[#8A8F99] font-mono">{fmtEgp(ounceEgp)}</div>
          </a>
        </div>

        {/* Full Karat Table */}
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#111115] text-[#9CA3AF] border-b border-white/10">
                <th className="py-3 px-4 font-bold text-start">{isAr ? 'العيار' : 'Karat'}</th>
                <th className="py-3 px-4 font-bold text-start">{isAr ? 'نسبة النقاء' : 'Purity'}</th>
                <th className="py-3 px-4 font-bold text-start">{isAr ? 'سعر البيع الاسترشادي' : 'Ref. Sell (EGP)'}</th>
                <th className="py-3 px-4 font-bold text-start">{isAr ? 'سعر الشراء الاسترشادي' : 'Ref. Buy (EGP)'}</th>
                <th className="py-3 px-4 font-bold text-start">{isAr ? 'السعر بالدولار' : 'USD / Gram'}</th>
                <th className="py-3 px-4 font-bold text-start hidden md:table-cell">{isAr ? 'الاستخدام الشائع' : 'Primary Use'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {KARAT_SPECS.map((k) => {
                const sellEgp = gram24Egp * k.ratio;
                const buyEgp = Math.max(0, sellEgp - k.spreadEgp);
                const usdPrice = gram24Usd * k.ratio;
                return (
                  <tr key={k.key} className="hover:bg-white/[0.03] transition">
                    <td className="py-3 px-4 font-black text-[#F5F6F8]">
                      <a
                        href={buildLocalizedPath(k.slug, language)}
                        onClick={(e) => handleLink(e, k.slug)}
                        className="hover:text-[#DFBE6F] transition inline-flex items-center gap-1"
                      >
                        <span>{isAr ? k.labelAr : k.labelEn}</span>
                      </a>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#C8CBD2]">{k.purity}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#DFBE6F]">{fmtEgp(sellEgp)}</td>
                    <td className="py-3 px-4 font-mono text-[#D4D7DE]">{fmtEgp(buyEgp)}</td>
                    <td className="py-3 px-4 font-mono text-[#9CA3AF]">{fmtUsd(usdPrice)}</td>
                    <td className="py-3 px-4 text-[#9CA3AF] hidden md:table-cell">{isAr ? k.useAr : k.useEn}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Transparent Data Source & Methodology Notice */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0D0E12] border border-white/10 text-xs text-[#B8BCC6]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#DFBE6F] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {isAr ? (
                <>
                  <strong className="text-[#F5F6F8]">مصدر الأسعار ومنهجية الحساب:</strong> تعتمد الأرقام الحية على سعر الأونصة العالمية الفوري (XAU/USD) × سعر صرف الدولار الحي ÷ 31.1035 جرام × نسبة نقاء العيار، مع فارق بيع/شراء استرشادي للخام غير شامل المصنعية أو الدمغة.
                </>
              ) : (
                <>
                  <strong className="text-[#F5F6F8]">Data Source &amp; Methodology:</strong> Live rates reflect global spot XAU/USD × live FX ÷ 31.1035g × karat fineness, with an indicative raw bid/ask spread excluding jeweler workmanship or taxes.
                </>
              )}
            </p>
          </div>
          <a
            href={buildLocalizedPath('/methodology', language)}
            onClick={(e) => handleLink(e, '/methodology')}
            className="text-[#DFBE6F] hover:underline font-bold whitespace-nowrap shrink-0"
          >
            {isAr ? 'اقرأ المنهجية الكاملة ←' : 'Full Methodology →'}
          </a>
        </div>
      </div>

      {/* 2. Quick Interactive Gold & Making Fee Calculator + Raw vs Jewelry Explainer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 flex items-center justify-center text-[#DFBE6F]">
                <Calculator className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                  {isAr ? 'حاسبة سعر الذهب والمصنعية السريعة' : 'Quick Live Gold & Making Fee Calculator'}
                </h2>
                <p className="text-[11px] text-[#9CA3AF]">
                  {isAr ? 'احسب قيمة الذهب الخام + المصنعية + ضريبة 14% على المصنعية فورًا' : 'Compute live raw metal value + making fee + 14% VAT on making fee'}
                </p>
              </div>
            </div>
            <a
              href={buildLocalizedPath('/tools/gold-price-calculator', language)}
              onClick={(e) => handleLink(e, '/tools/gold-price-calculator')}
              className="text-xs font-bold text-[#DFBE6F] hover:underline shrink-0"
            >
              {isAr ? 'الحاسبة الكاملة' : 'Full Calculator'}
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#B8BCC6]">{isAr ? 'العيار' : 'Karat'}</span>
              <select
                value={calcKarat}
                onChange={(e) => setCalcKarat(e.target.value as any)}
                className="w-full h-10 px-3 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] text-xs font-bold focus:outline-none focus:border-[#C9A24B]"
              >
                <option value="24">{isAr ? 'عيار 24 (999.9)' : '24K (999.9)'}</option>
                <option value="22">{isAr ? 'عيار 22 (916.7)' : '22K (916.7)'}</option>
                <option value="21">{isAr ? 'عيار 21 (875.0)' : '21K (875.0)'}</option>
                <option value="18">{isAr ? 'عيار 18 (750.0)' : '18K (750.0)'}</option>
                <option value="14">{isAr ? 'عيار 14 (583.3)' : '14K (583.3)'}</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#B8BCC6]">{isAr ? 'الوزن (جرام)' : 'Weight (grams)'}</span>
              <DecimalInput
                min={0}
                value={calcGrams}
                onValueChange={(val) => setCalcGrams(val)}
                className="w-full h-10 px-3 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] text-xs font-medium gp-num font-mono focus:outline-none focus:border-[#C9A24B]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#B8BCC6]">{isAr ? 'المصنعية / جرام (ج.م)' : 'Making Fee / g (EGP)'}</span>
              <DecimalInput
                min={0}
                value={calcFeePerGram}
                onValueChange={(val) => setCalcFeePerGram(val)}
                className="w-full h-10 px-3 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] text-xs font-medium gp-num font-mono focus:outline-none focus:border-[#C9A24B]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="p-3 rounded-xl bg-[#0D0E12] border border-white/8">
              <div className="text-[10px] text-[#9CA3AF]">{isAr ? 'قيمة الذهب الخام' : 'Raw Gold Value'}</div>
              <div className="text-sm font-black text-[#F5F6F8] font-mono mt-0.5">{fmtEgp(calcResult.rawTotal)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#0D0E12] border border-white/8">
              <div className="text-[10px] text-[#9CA3AF]">{isAr ? 'إجمالي المصنعية' : 'Making Fee'}</div>
              <div className="text-sm font-black text-[#D4D7DE] font-mono mt-0.5">{fmtEgp(calcResult.feeTotal)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#0D0E12] border border-white/8">
              <div className="text-[10px] text-[#9CA3AF]">{isAr ? 'ضريبة 14% (على المصنعية)' : '14% VAT (on Fee)'}</div>
              <div className="text-sm font-black text-[#D4D7DE] font-mono mt-0.5">{fmtEgp(calcResult.vatTotal)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#C9A24B]/12 border border-[#C9A24B]/35">
              <div className="text-[10px] text-[#DFBE6F] font-bold">{isAr ? 'الإجمالي التقديري' : 'Estimated Total'}</div>
              <div className="text-sm font-black text-[#DFBE6F] font-mono mt-0.5">{fmtEgp(calcResult.grandTotal)}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {[
              { path: '/tools/gold-making-fee', ar: 'حاسبة المصنعية', en: 'Making Fee Calc' },
              { path: '/tools/gold-selling', ar: 'حاسبة بيع وشراء الذهب', en: 'Buy/Sell Calc' },
              { path: '/tools/gold-zakat', ar: 'حاسبة زكاة الذهب', en: 'Zakat Calculator' },
              { path: '/bullion', ar: 'أسعار السبائك 1جم–1كجم', en: 'Bullion Bars' },
            ].map((btn) => (
              <a
                key={btn.path}
                href={buildLocalizedPath(btn.path, language)}
                onClick={(e) => handleLink(e, btn.path)}
                className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#191922] border border-white/10 hover:border-[#C9A24B]/40 text-xs font-bold text-[#D4D7DE] hover:text-[#DFBE6F] transition"
              >
                {isAr ? btn.ar : btn.en}
              </a>
            ))}
          </div>
        </div>

        {/* Raw Gold vs Jewelry Explanation Card */}
        <div className="lg:col-span-5 goldprice-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#17171D] border border-white/12 flex items-center justify-center text-[#DFBE6F]">
                <Scale className="w-4 h-4" />
              </div>
              <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                {isAr ? 'الفرق بين السعر الخام وسعر المشغولات' : 'Raw Gold Price vs. Retail Jewelry'}
              </h2>
            </div>

            <div className="space-y-2.5 text-xs sm:text-[13px] text-[#C8CBD2] leading-relaxed">
              <p>
                {isAr
                  ? 'السعر المعلن للجرام في البورصة وجداول الأسعار يمثل «الذهب الخام» الصافي بدون أي تكاليف تشغيل. عند شراء مشغولات من الصاغة تُضاف المصنعية والدمغة وضريبة القيمة المضافة على المصنعية فقط.'
                  : 'Published spot gram rates represent pure unworked metal value. Retail jewelry adds workmanship fees, hallmarking charges, and applicable VAT on making fees.'}
              </p>
              <ul className="space-y-1.5 text-xs">
                <li className="flex items-start gap-2">
                  <Layers className="w-3.5 h-3.5 text-[#DFBE6F] shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'السبائك عيار 24 والجنيه الذهب: أقل مصنعية وأعلى سيولة مع كاش باك عند البيع بالغلاف الأصلي.'
                      : '24K Bullion & Gold Pounds: lowest making fees, highest resale liquidity, and cashback on sealed packs.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-[#DFBE6F] shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'المشغولات عيار 21 و18: مصنعية أعلى مقابل التصميم والزينة ولا تُسترد المصنعية عند إعادة البيع.'
                      : '21K & 18K Jewelry: higher craftsmanship fees for design and wearability; making fees are not recovered on resale.'}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            <a
              href={buildLocalizedPath('/raw-gold-vs-jewelry', language)}
              onClick={(e) => handleLink(e, '/raw-gold-vs-jewelry')}
              className="px-3.5 py-2 rounded-xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-xs font-black text-[#DFBE6F] hover:bg-[#C9A24B]/25 transition"
            >
              {isAr ? 'مقارنة شاملة: الخام مقابل المشغولات' : 'Full Comparison: Raw vs Jewelry'}
            </a>
            <a
              href={buildLocalizedPath('/how-gold-price-is-calculated', language)}
              onClick={(e) => handleLink(e, '/how-gold-price-is-calculated')}
              className="px-3.5 py-2 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-[#D4D7DE] hover:border-[#C9A24B]/40 transition"
            >
              {isAr ? 'طريقة حساب سعر الذهب' : 'How Gold Price Is Calculated'}
            </a>
          </div>
        </div>
      </div>

      {/* 3. Real FAQs */}
      <div className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="w-5 h-5 text-[#DFBE6F]" />
          <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
            {isAr ? 'الأسئلة الشائعة حول سعر الذهب اليوم' : 'Frequently Asked Questions About Gold Prices Today'}
          </h2>
        </div>

        <div className="divide-y divide-white/10">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="py-3">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-3 text-start font-bold text-sm text-[#F5F6F8] hover:text-[#DFBE6F] transition cursor-pointer"
                >
                  <span>{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#DFBE6F] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Specialized Arabic & Bilingual Internal Links Hub */}
      <div className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#DFBE6F]" />
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'صفحات وأدلة وحاسبات الذهب المتخصصة' : 'Specialized Gold Price Pages, Guides & Calculators'}
            </h2>
          </div>
          <a
            href={buildLocalizedPath('/gold-karats-guide', language)}
            onClick={(e) => handleLink(e, '/gold-karats-guide')}
            className="text-xs font-bold text-[#DFBE6F] hover:underline hidden sm:inline"
          >
            {isAr ? 'دليل عيارات الذهب الشامل' : 'Complete Karats Guide'}
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {specializedLinks.map((item) => (
            <a
              key={item.path}
              href={buildLocalizedPath(item.path, language)}
              onClick={(e) => handleLink(e, item.path)}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171F] border border-white/10 hover:border-[#C9A24B]/45 text-xs font-bold text-[#E5E7EB] hover:text-[#DFBE6F] transition"
            >
              <span className="truncate">{isAr ? item.ar : item.en}</span>
              <ArrowIcon className="w-3.5 h-3.5 text-[#DFBE6F] shrink-0" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HomepageGoldAuthoritySection;
