import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { CountryFlag } from '../common/CountryFlag';

interface HistoryPointDto {
  timestamp: number;
  dateLabel: string;
  isoDate: string;
  price: number;
  close?: number;
}

export interface HomepageMarketEditorialSuiteProps {
  xauUsd: number;
  xauPct: number;
  egpRate: number;
  sarRate: number;
  aedRate: number;
  egyptOfficial21: number;
  egyptSagha21: number;
  saghaDollar: number;
  gapPercent: number;
  techDirection: 'bullish' | 'bearish' | 'neutral';
  techVerdictShort: string;
  onNavigatePath: (path: string) => void;
  onNavigateToGold: (slug: string) => void;
}

function fmtMoney(v: number, decimals = 0): string {
  if (!Number.isFinite(v) || v <= 0) return '—';
  return v.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatArabicDate(iso: string, isAr: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const HomepageMarketEditorialSuite: React.FC<HomepageMarketEditorialSuiteProps> = ({
  xauUsd,
  xauPct,
  egpRate,
  sarRate,
  aedRate,
  egyptOfficial21,
  egyptSagha21,
  saghaDollar,
  gapPercent,
  techDirection,
  techVerdictShort,
  onNavigatePath,
  onNavigateToGold,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const [historyRange, setHistoryRange] = useState<'7D' | '30D'>('7D');
  const [historyMarket, setHistoryMarket] = useState<'egypt' | 'saudi-arabia' | 'uae'>('egypt');
  const [rawHistoryPoints, setRawHistoryPoints] = useState<HistoryPointDto[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      setHistoryLoading(true);
      try {
        const resp = await fetch('/api/market-history?symbol=XAU%2FUSD&range=1M&currency=USD&unit=ounce');
        if (!resp.ok) throw new Error('history_http_error');
        const json = await resp.json();
        if (active && Array.isArray(json?.points) && json.points.length > 0) {
          // Deduplicate by calendar day keeping latest close per day
          const byDay = new Map<string, HistoryPointDto>();
          for (const pt of json.points) {
            const dayKey = String(pt.isoDate || '').slice(0, 10);
            if (!dayKey || !(Number(pt.price || pt.close) > 0)) continue;
            byDay.set(dayKey, {
              timestamp: Number(pt.timestamp || Date.parse(dayKey)),
              dateLabel: pt.dateLabel || dayKey,
              isoDate: dayKey,
              price: Number(pt.close || pt.price),
            });
          }
          const ordered = Array.from(byDay.values()).sort((a, b) => b.timestamp - a.timestamp);
          setRawHistoryPoints(ordered);
        }
      } catch {
        // Keep graceful empty/live fallback
      } finally {
        if (active) setHistoryLoading(false);
      }
    };
    void loadHistory();
    return () => {
      active = false;
    };
  }, []);

  const marketMeta = useMemo(() => {
    if (historyMarket === 'saudi-arabia') {
      return {
        fx: sarRate > 0 ? sarRate : 3.75,
        unitAr: 'ر.س',
        unitEn: 'SAR',
        decimals: 2,
        nameAr: 'السعودية',
        nameEn: 'Saudi Arabia',
      };
    }
    if (historyMarket === 'uae') {
      return {
        fx: aedRate > 0 ? aedRate : 3.6725,
        unitAr: 'د.إ',
        unitEn: 'AED',
        decimals: 2,
        nameAr: 'الإمارات',
        nameEn: 'UAE',
      };
    }
    return {
      fx: egpRate > 0 ? egpRate : 50.15,
      unitAr: 'ج.م',
      unitEn: 'EGP',
      decimals: 0,
      nameAr: 'مصر',
      nameEn: 'Egypt',
    };
  }, [historyMarket, egpRate, sarRate, aedRate]);

  const historyRows = useMemo(() => {
    const limit = historyRange === '7D' ? 7 : 30;
    const basePoints = rawHistoryPoints.slice(0, limit + 1);
    return basePoints.slice(0, limit).map((pt, idx) => {
      const ounceUsd = pt.price;
      const g24 = (ounceUsd / TROY_OUNCE_GRAMS) * marketMeta.fx;
      const g21 = g24 * (21 / 24);
      const g18 = g24 * (18 / 24);
      const pound = g21 * 8;
      const prevPt = basePoints[idx + 1];
      const dayPct =
        prevPt && prevPt.price > 0 ? ((ounceUsd - prevPt.price) / prevPt.price) * 100 : 0;
      return {
        isoDate: pt.isoDate,
        ounceUsd,
        g24,
        g21,
        g18,
        pound,
        dayPct,
      };
    });
  }, [rawHistoryPoints, historyRange, marketMeta]);

  const gapStatusLabel = useMemo(() => {
    if (!Number.isFinite(gapPercent)) return isAr ? 'متوازن مع العالمي' : 'Near Fair Parity';
    if (gapPercent > 3.5) return isAr ? 'علاوة صاغة مرتفعة — يُنصح بالتأني' : 'Elevated Local Premium';
    if (gapPercent > 0.75) return isAr ? 'علاوة طلب محلي معتدلة' : 'Moderate Domestic Spread';
    if (gapPercent < -0.5) return isAr ? 'خصم محلي دون السعر العادل' : 'Trading Below Fair Parity';
    return isAr ? 'تسعير متوازن مع البورصة العالمية' : 'Balanced With Spot Parity';
  }, [gapPercent, isAr]);

  const faqs = useMemo(
    () =>
      isAr
        ? [
            {
              q: 'لماذا يختلف سعر الذهب في الصاغة المصرية أحياناً عن السعر الرسمي العالمي؟',
              a: 'يرجع الفارق إلى ما يُعرف بـ «دولار الصاغة» والفجوة السعرية؛ فالسعر الرسمي يُحسب بضرب جرام الذهب العالمي في سعر صرف الدولار بالبنوك، بينما يضيف سوق الصاغة أحياناً هامش طلب وتحوط محلي عند اشتداد الإقبال على شراء السبائك والجنيهات أو يتراجع دونه عند زيادة مبيعات الأفراد.',
            },
            {
              q: 'ما هو أفضل وقت خلال الأسبوع لمتابعة وشراء الذهب؟',
              a: 'تكون حركة التسعير أكثر شفافية وهدوءاً خلال ساعات عمل البورصة العالمية من الاثنين إلى الجمعة بعيداً عن دقائق صدور البيانات الأمريكية الكبرى، بينما يميل يومَا السبت والأحد إلى ثبات تحوطي بسبب إغلاق البورصات الدولية.',
            },
            {
              q: 'كيف أحسب سعر الجنيه الذهب وكم جراماً صافياً يحتوي عليه؟',
              a: 'يزن الجنيه الذهب القياسي 8 جرامات من الذهب عيار 21 (نقاء 87.5%)، وهو ما يعادل بالضبط 7 جرامات من الذهب الصافي عيار 24؛ لذلك يساوي سعره الخام دائماً 8 × سعر جرام عيار 21 اللحظي قبل إضافة مصنعية التغليف.',
            },
            {
              q: 'هل تشمل أسعار الجرام المعروضة في الجداول المصنعية والدمغة والضريبة؟',
              a: 'تعرض الجداول السعر المرجعي للذهب الخام بدون مصنعية أو دمغة، ويمكنك إدخال قيمة المصنعية والوزن في الحاسبة السريعة أعلاه أو في حاسبة المصنعية المتخصصة لحساب الفاتورة الشاملة وضريبة الـ 14% المطبقة على المصنعية فقط في مصر.',
            },
            {
              q: 'أيهما أفضل للادخار طويل الأمد: سبائك عيار 24 أم الجنيه الذهب أم المشغولات؟',
              a: 'لادخار المبالغ المتوسطة والكبيرة (أونصة 31.1 جم أو 50 جم أو 100 جم) تتفوق سبائك عيار 24 بأقل مصنعية للجرام مع كاش باك عند البيع مغلفة؛ وللمرونة في التسييل الجزئي يُعد الجنيه الذهب المغلف خياراً ممتازاً، بينما تناسب المشغولات الزينة أكثر من الادخار البحت.',
            },
            {
              q: 'ما هو نصاب زكاة الذهب لكل من عيار 24 وعيار 21 وعيار 18؟',
              a: 'النصاب الشرعي هو 85 جراماً من الذهب الصافي عيار 24 بعد مرور عام هجري كامل، وهو ما يعادل نحو 97.14 جراماً من عيار 21 أو 113.33 جراماً من عيار 18، وتُخرج الزكاة بنسبة 2.5% من القيمة الخام يوم الإخراج.',
            },
            {
              q: 'لماذا تختلف أسعار الذهب بين مصر والسعودية والإمارات؟',
              a: 'قيمة الجرام الخام بالدولار الأمريكي موحدة عالمياً، لكن الفارق المحلي ينشأ من سعر الصرف والضرائب (حيث تُعفى سبائك 999.9 المؤهلة من ضريبة القيمة المضافة في السعودية والإمارات) إضافة إلى الفجوة المحلية في السوق المصري.',
            },
            {
              q: 'كيف أتحقق من أصالة السبيكة أو المشغولات قبل الدفع؟',
              a: 'تأكد من وجود ختم مصلحة الدمغة والموازين الواضح (999.9 لعيار 24 و875 لعيار 21 و750 لعيار 18)، وسلامة الغلاف البلاستيكي المؤمّن للسبائك، واستلام فاتورة ضريبية رسمية تسجل الوزن الصافي والعيار منفصلاً عن المصنعية.',
            },
          ]
        : [
            {
              q: 'Why do Egypt Al-Sagha gold quotes sometimes differ from official bank parity?',
              a: 'Official parity multiplies global XAU/USD gram value by official bank USD/EGP, while local Al-Sagha pricing embeds an implied Sagha Dollar reflecting local bullion supply, retail demand surges, and dealer hedging spreads.',
            },
            {
              q: 'Do displayed gram rates include retail making fees and VAT?',
              a: 'Core tables show pure raw metal value excluding workmanship and tax. Enter your weight and dealer making charge in our calculator to compute the full invoice.',
            },
            {
              q: 'How much fine gold is inside an 8g 21K Egyptian Gold Pound?',
              a: 'An 8-gram 21K coin holds exactly 7.00 grams of pure 24K gold plus 1.00 gram of strengthening alloy, so its raw melt value always equals 8 × live 21K gram price.',
            },
            {
              q: 'What is the Gold Zakat nisab threshold for 24K, 21K, and 18K?',
              a: 'The classical threshold is 85g of pure 24K gold held for one lunar year—roughly 97.14g of 21K or 113.33g of 18K—with 2.5% payable on raw resale value.',
            },
          ],
    [isAr]
  );

  const deepLinks = useMemo(
    () => [
      { labelAr: 'سعر الذهب في مصر', labelEn: 'Egypt Gold', path: '/gold-prices/egypt' },
      { labelAr: 'سعر الذهب في السعودية', labelEn: 'Saudi Gold', path: '/gold-prices/saudi-arabia' },
      { labelAr: 'سعر الذهب في الإمارات', labelEn: 'UAE Gold', path: '/gold-prices/uae' },
      { labelAr: 'سعر الذهب في الكويت', labelEn: 'Kuwait Gold', path: '/gold-prices/kuwait' },
      { labelAr: 'سعر جرام عيار 24', labelEn: '24K Gold Price', path: '/gold-prices/24k' },
      { labelAr: 'سعر جرام عيار 21', labelEn: '21K Gold Price', path: '/gold-prices/21k' },
      { labelAr: 'سعر جرام عيار 18', labelEn: '18K Gold Price', path: '/gold-prices/18k' },
      { labelAr: 'سعر الجنيه الذهب', labelEn: 'Gold Pound', path: '/gold-pound-price' },
      { labelAr: 'سعر أونصة الذهب', labelEn: 'Gold Ounce', path: '/gold-ounce-price' },
      { labelAr: 'أسعار السبائك 1جم–1كجم', labelEn: 'Bullion Bars', path: '/bullion' },
      { labelAr: 'حاسبة مصنعية الذهب', labelEn: 'Making Fee Calc', path: '/tools/gold-making-fee' },
      { labelAr: 'حاسبة زكاة الذهب', labelEn: 'Zakat Calculator', path: '/tools/gold-zakat' },
      { labelAr: 'دليل عيارات الذهب', labelEn: 'Karats Guide', path: '/gold-karats-guide' },
      { labelAr: 'طريقة حساب سعر الذهب', labelEn: 'Pricing Formula', path: '/how-gold-price-is-calculated' },
      { labelAr: 'منهجية التسعير', labelEn: 'Methodology', path: '/methodology' },
      { labelAr: 'عن نبض الذهب مباشر', labelEn: 'About Us', path: '/about' },
    ],
    []
  );

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0 max-w-full">
      {/* ===================================================================
          BLOCK A: DAILY GOLD MARKET BRIEFING & OUTLOOK (expect-today + advice)
          =================================================================== */}
      <section className="tv-card p-4 sm:p-6 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#131722] dark:text-[#F1F4F9]">
                {isAr ? 'قراءة وتوقعات سوق الذهب اليوم (ملخص الجلسة)' : 'Today’s Gold Market Briefing & Outlook'}
              </h2>
              <p className="text-[11px] font-medium text-[#787B86]">
                {isAr
                  ? 'تقييم فوري لاتجاه الأونصة العالمية والفجوة السعرية في الصاغة المصرية'
                  : 'Real-time summary of global XAU/USD momentum and Egypt local pricing spread'}
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
              techDirection === 'bullish'
                ? 'tv-badge-up'
                : techDirection === 'bearish'
                  ? 'tv-badge-down'
                  : 'bg-[#F1F5F9] dark:bg-[#1E222D] text-[#434651] dark:text-[#CBD5E1] border border-[#CBD5E1] dark:border-[#363A45]'
            }`}
          >
            {techDirection === 'bullish' ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : techDirection === 'bearish' ? (
              <TrendingDown className="w-3.5 h-3.5" />
            ) : null}
            <span>{techVerdictShort}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Card 1: Global Spot Pulse */}
          <div className="tv-cell p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold text-[#787B86]">
              {isAr ? '1. اتجاه البورصة العالمية (XAU/USD)' : '1. Global Spot Trend (XAU/USD)'}
            </div>
            <div className="text-sm font-extrabold text-[#131722] dark:text-[#F8FAFC] gp-num" dir="ltr">
              ${fmtMoney(xauUsd, 2)}{' '}
              <span className={xauPct >= 0 ? 'text-[#089981]' : 'text-[#F23645]'}>
                ({xauPct >= 0 ? '+' : ''}
                {xauPct.toFixed(2)}%)
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#434651] dark:text-[#B2B5BE]">
              {isAr
                ? techDirection === 'bullish'
                  ? 'تُظهر المؤشرات الفنية على الأونصة العالمية ميلاً إيجابياً مدعوماً بزخم الشراء، ما يبقي أسعار العيارات في مصر والخليج في نطاق داعم للصعود.'
                  : techDirection === 'bearish'
                    ? 'يسجل الذهب العالمي ضغطاً تصحيحياً قصير الأجل مع ترقب بيانات الفائدة والدولار، ما قد يتيح هدوءاً نسبياً في وتيرة التسعير المحلي.'
                    : 'تتحرك الأونصة العالمية في نطاق عرضي متوازن بانتظار محفز اقتصادي جديد من بيانات التضخم أو تصريحات الفيدرالي الأمريكي.'
                : 'Live technical oscillators track international bullion momentum, guiding short-term gram repricing across Egypt, Saudi Arabia, and UAE markets.'}
            </p>
          </div>

          {/* Card 2: Egypt Sagha Gap Verdict */}
          <div className="tv-cell p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold text-[#787B86]">
              {isAr ? '2. قراءة دولار الصاغة والفجوة في مصر' : '2. Egypt Sagha Dollar & Fair Gap'}
            </div>
            <div className="text-sm font-extrabold text-[#131722] dark:text-[#F8FAFC]">
              {gapStatusLabel}
            </div>
            <p className="text-xs leading-relaxed text-[#434651] dark:text-[#B2B5BE]">
              {isAr
                ? `يُسجل عيار 21 الرسمي نحو ${fmtMoney(egyptOfficial21, 0)} ج.م مقابل ${fmtMoney(egyptSagha21, 0)} ج.م في الصاغة (بدولار صاغة ${fmtMoney(saghaDollar, 2)} ج.م مقابل دولار البنك ${fmtMoney(egpRate, 2)} ج.م).`
                : `Official 21K parity sits near ${fmtMoney(egyptOfficial21, 0)} EGP vs ${fmtMoney(egyptSagha21, 0)} EGP in local Al-Sagha (implied Sagha USD ${fmtMoney(saghaDollar, 2)} vs bank ${fmtMoney(egpRate, 2)}).`}
            </p>
          </div>

          {/* Card 3: Objective Saver Guidance */}
          <div className="tv-cell p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold text-[#787B86]">
              {isAr ? '3. نصيحة المتابعة اليومية للمدخر' : '3. Practical Daily Saver Discipline'}
            </div>
            <div className="text-sm font-extrabold text-[#131722] dark:text-[#F8FAFC] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#089981] shrink-0" />
              <span>{isAr ? 'الشراء المتدرج وضبط المصنعية' : 'Staged Tranches & Low Fees'}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#434651] dark:text-[#B2B5BE]">
              {isAr
                ? 'وزّع مدخراتك على دفعات بدلاً من صفقة واحدة، وركز على السبائك المغلفة عيار 24 أو الجنيهات الذهبية عيار 21 لتقليل الفاقد في المصنعية، وتجنب الشراء عند اتساع الفجوة المحلية بشكل مبالغ فيه.'
                : 'Spread long-term allocations across disciplined intervals, favor sealed 24K bullion or 21K sovereign coins to minimize fee drag, and verify local spreads before checkout.'}
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================
          BLOCK B: 7-DAY & 30-DAY HISTORICAL GOLD PRICE TABLE
          =================================================================== */}
      <section className="tv-card p-4 sm:p-6 space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#131722] dark:text-[#F1F4F9]">
                {isAr
                  ? `جدول أسعار الذهب في ${marketMeta.nameAr} خلال آخر ${historyRange === '7D' ? '7 أيام' : '30 يوماً'}`
                  : `${marketMeta.nameEn} Gold Price History (Last ${historyRange === '7D' ? '7 Days' : '30 Days'})`}
              </h2>
              <p className="text-[11px] font-medium text-[#787B86]">
                {isAr
                  ? 'إغلاقات السوق التاريخية الفعلية لعيارات 24 و21 و18 والجنيه الذهب ونسبة التغير اليومي'
                  : 'Verified daily closes for 24K, 21K, 18K, Gold Pound, and day-over-day change'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { slug: 'egypt', iso2: 'eg', ar: 'مصر', en: 'Egypt' },
              { slug: 'saudi-arabia', iso2: 'sa', ar: 'السعودية', en: 'KSA' },
              { slug: 'uae', iso2: 'ae', ar: 'الإمارات', en: 'UAE' },
            ] as const).map((m) => (
              <button
                key={m.slug}
                type="button"
                onClick={() => setHistoryMarket(m.slug)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  historyMarket === m.slug
                    ? 'tv-btn-gold'
                    : 'tv-cell text-[#434651] dark:text-[#CBD5E1]'
                }`}
              >
                <CountryFlag iso2={m.iso2} alt={isAr ? m.ar : m.en} className="w-3.5 h-2.5" />
                <span>{isAr ? m.ar : m.en}</span>
              </button>
            ))}

            <div className="inline-flex rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] p-0.5 bg-[#F8FAFC] dark:bg-[#0D1017]">
              {(['7D', '30D'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setHistoryRange(r)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                    historyRange === r
                      ? 'bg-[#131722] text-white dark:bg-[#E2E8F0] dark:text-[#0D1017]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {r === '7D' ? (isAr ? '7 أيام' : '7 Days') : isAr ? '30 يوماً' : '30 Days'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-xs sm:text-[13px] border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-[#E0E3EB] dark:border-[#2A2E39] text-[#787B86] text-[11px] font-bold">
                <th className="py-2.5 px-2 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'عيار 24' : '24K'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'عيار 21' : '21K'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'عيار 18' : '18K'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'الجنيه الذهب' : 'Gold Pound'}</th>
                <th className="py-2.5 px-2 text-start">{isAr ? 'التغير اليومي' : 'Daily %'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E3EB]/60 dark:divide-[#2A2E39]/70">
              {historyLoading && historyRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#787B86]">
                    {isAr ? 'جارٍ تحميل السجل التاريخي لأسعار الذهب...' : 'Loading verified gold price history...'}
                  </td>
                </tr>
              ) : historyRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#787B86]">
                    {isAr ? 'استعرض الأرشيف الكامل عبر صفحة تاريخ أسعار الذهب.' : 'Open the Historical Archive page for full daily closes.'}
                  </td>
                </tr>
              ) : (
                historyRows.map((row) => {
                  const up = row.dayPct >= 0;
                  return (
                    <tr
                      key={row.isoDate}
                      className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E222D]/60 transition-colors"
                    >
                      <td className="py-2.5 px-2 font-bold text-[#131722] dark:text-[#F1F4F9] whitespace-nowrap">
                        {formatArabicDate(row.isoDate, isAr)}
                      </td>
                      <td className="py-2.5 px-2 gp-num font-semibold text-[#131722] dark:text-[#E2E8F0] whitespace-nowrap" dir="ltr">
                        {fmtMoney(row.g24, marketMeta.decimals)} {isAr ? marketMeta.unitAr : marketMeta.unitEn}
                      </td>
                      <td className="py-2.5 px-2 gp-num font-bold text-[#131722] dark:text-[#F8FAFC] whitespace-nowrap" dir="ltr">
                        {fmtMoney(row.g21, marketMeta.decimals)} {isAr ? marketMeta.unitAr : marketMeta.unitEn}
                      </td>
                      <td className="py-2.5 px-2 gp-num font-semibold text-[#434651] dark:text-[#CBD5E1] whitespace-nowrap" dir="ltr">
                        {fmtMoney(row.g18, marketMeta.decimals)} {isAr ? marketMeta.unitAr : marketMeta.unitEn}
                      </td>
                      <td className="py-2.5 px-2 gp-num font-semibold text-[#434651] dark:text-[#CBD5E1] whitespace-nowrap" dir="ltr">
                        {fmtMoney(row.pound, marketMeta.decimals)} {isAr ? marketMeta.unitAr : marketMeta.unitEn}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          dir="ltr"
                          className={`gp-num inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                            up ? 'tv-badge-up' : 'tv-badge-down'
                          }`}
                        >
                          {up ? '+' : ''}
                          {row.dayPct.toFixed(2)}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#787B86]">
          <span>
            {isAr
              ? 'الأرقام التاريخية تمثل القيمة المرجعية الخام بالاعتماد على إغلاقات أونصة الذهب العالمية بدون مصنعية.'
              : 'Historical figures reflect raw spot parity derived from verified daily closes excluding retail fees.'}
          </span>
          <button
            type="button"
            onClick={() => onNavigatePath(`/gold-prices/${historyMarket}/history`)}
            className="inline-flex items-center gap-1 font-bold text-[#131722] dark:text-[#E2E8F0] hover:underline cursor-pointer"
          >
            <span>{isAr ? 'فتح الأرشيف التاريخي الكامل' : 'Open Full Historical Archive'}</span>
            <DirArrow className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* ===================================================================
          BLOCK C: COMPREHENSIVE ORIGINAL ARABIC EDITORIAL GUIDE + FAQS
          =================================================================== */}
      <section className="tv-card p-5 sm:p-7 space-y-6 min-w-0">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
          <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#131722] dark:text-[#F1F4F9]">
              {isAr
                ? 'دليل نبض الذهب مباشر: لماذا يتغير سعر الذهب وما العوامل التي تحكم السوق اليوم؟'
                : 'GoldPulse Live Guide: Understanding Live Gold Pricing, Karats & Market Drivers'}
            </h2>
            <p className="text-xs text-[#787B86]">
              {isAr
                ? 'مرجع تحريري شامل يشرح معادلات تسعير الذهب في مصر والسعودية والإمارات وأساسيات الادخار السليم'
                : 'Editorial guide explaining global spot conversion, Egypt Sagha spreads, Gulf VAT rules, and bullion strategy'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 text-xs sm:text-[13.5px] leading-7 text-[#334155] dark:text-[#CBD5E1]">
          <article className="tv-cell p-4 space-y-2.5">
            <h3 className="text-sm sm:text-[15px] font-extrabold text-[#131722] dark:text-[#F8FAFC] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
              <span>
                {isAr
                  ? 'كيف يُسعَّر جرام الذهب لحظياً في مصر والسعودية والإمارات؟'
                  : 'How Live Gold Gram Prices Form Across Egypt & GCC'}
              </span>
            </h3>
            <p>
              {isAr
                ? 'ينطلق تسعير الذهب في جميع العواصم العربية من نقطة مرجعية واحدة هي سعر أونصة الذهب الفوري في البورصات العالمية (XAU/USD)، حيث تزن الأونصة الترويسية القياسية 31.1034768 جراماً من الذهب الخالص عيار 24. بقسمة سعر الأونصة على هذا الوزن نحصل فوراً على قيمة جرام عيار 24 بالدولار الأمريكي، ثم نضرب الناتج في سعر صرف العملة المحلية للحصول على السعر العادل الخام.'
                : 'Local gram prices across Arab markets derive from international XAU/USD spot divided by 31.1034768 grams and multiplied by each country’s live USD exchange rate and karat fineness.'}
            </p>
            <p>
              {isAr
                ? 'في السعودية والإمارات يضمن ارتباط الريال والدرهم بالدولار انتقال حركة الأونصة مباشرة وبشفافية كاملة إلى جرام عيار 24 و22 و21، بينما يُضاف في مصر عاملان حاسمان نرصدهما لحظياً في شاشة نبض الذهب مباشر: سعر الدولار الرسمي في البنوك، و«دولار الصاغة» الذي يعكس توازن العرض والطلب الداخلي في محلات الصاغة.'
                : 'Pegged currencies in Saudi Arabia and the UAE transmit global moves directly, whereas Egypt also tracks the spread between official bank FX and local Al-Sagha demand.'}
            </p>
          </article>

          <article className="tv-cell p-4 space-y-2.5">
            <h3 className="text-sm sm:text-[15px] font-extrabold text-[#131722] dark:text-[#F8FAFC]">
              {isAr
                ? 'أهم 5 محركات اقتصادية تدفع أسعار الذهب للصعود أو الهبوط'
                : 'Five Macro Forces Steering International Gold Prices'}
            </h3>
            <p>
              {isAr
                ? 'لا تتحرك شاشة الذهب بعشوائية، بل تستجيب بالثانية لمنظومة اقتصادية عالمية مترابطة. في مقدمة هذه العوامل قرارات مجلس الاحتياطي الفيدرالي الأمريكي بشأن أسعار الفائدة وعوائد سندات الخزانة الحقيقية؛ إذ يؤدي تراجع العوائد إلى رفع جاذبية الذهب كمخزن قيمة لا يرتبط بمخاطر ائتمانية.'
                : 'Spot gold responds continuously to US Federal Reserve rate expectations, real Treasury yields, inflation prints (CPI & PCE), US Dollar Index (DXY) direction, and sustained central-bank gold reserve buying.'}
            </p>
            <p>
              {isAr
                ? 'كما تلعب تقارير التضخم الأمريكية (CPI وPCE)، وبيانات الوظائف الشهرية (NFP)، واتجاه مؤشر الدولار (DXY)، ومشتريات البنوك المركزية العالمية، وتقلبات أسعار النفط والتوترات الجيوسياسية دوراً رئيسياً في رسم الاتجاه اليومي والأسبوعي للأونصة العالمية.'
                : 'Tracking these releases inside our Newsroom helps savers distinguish brief intraday volatility from durable medium-term trends.'}
            </p>
          </article>

          <article className="tv-cell p-4 space-y-2.5">
            <h3 className="text-sm sm:text-[15px] font-extrabold text-[#131722] dark:text-[#F8FAFC]">
              {isAr
                ? 'الفرق العملي بين عيار 24 و21 و18 والسبائك والجنيه الذهب'
                : 'Practical Trade-Offs: 24K Bars, 21K Coins & 18K Jewelry'}
            </h3>
            <p>
              {isAr
                ? 'يمثل عيار 24 (نقاء 999.9 بالألف) المعيار العالمي للسبائك الاستثمارية من وزن 1 جرام حتى 1 كيلوجرام، وهو الخيار الأقل مصنعية والأكفأ للادخار طويل الأجل؛ خاصة في السعودية والإمارات حيث تُعفى السبائك الاستثمارية المؤهلة من ضريبة القيمة المضافة. أما عيار 21 (نقاء 87.5%) فهو عيار السوق الشعبي الأول في مصر والأساس الذي يُصك منه الجنيه الذهب (8 جرامات) ونصف وربع الجنيه.'
                : '24K (999.9) bars minimize per-gram markup for long-term saving, 21K (875) anchors Egypt’s Gold Pound and classic jewelry, and 18K (750) delivers added durability for daily contemporary pieces.'}
            </p>
            <p>
              {isAr
                ? 'في حين يتميز عيار 18 (نقاء 75%) بصلابة أعلى تجعله مناسباً للمشغولات اليومية والتصاميم الحديثة المرصعة، مع مراعاة أن مصنعيته أعلى ولا تُسترد عند إعادة البيع، بعكس السبائك والجنيهات المغلفة التي تمنح «كاش باك» عند بقاء الغلاف الأصلي سليماً.'
                : 'Always separate raw bullion melt value from non-recoverable making charges before deciding between saving instruments and wearable jewelry.'}
            </p>
          </article>

          <article className="tv-cell p-4 space-y-2.5">
            <h3 className="text-sm sm:text-[15px] font-extrabold text-[#131722] dark:text-[#F8FAFC]">
              {isAr
                ? 'فحص الفاتورة والمصنعية وزكاة الذهب قبل وبعد الشراء'
                : 'Invoice Verification, Workmanship VAT & Zakat Readiness'}
            </h3>
            <p>
              {isAr
                ? 'عند الشراء من محل الصاغة، تأكد دائماً من مطابقة سعر الجرام الخام للشاشة الحية، واطلب فصل المصنعية والدمغة في سطر مستقل داخل فاتورة ضريبية معتمدة توضح الوزن الصافي والعيار المختوم. وفي مصر تُطبق ضريبة القيمة المضافة (14%) على قيمة المصنعية والدمغة فقط وليس على إجمالي سعر المعدن.'
                : 'Confirm that your receipt lists live gram rate, net weight, stamped fineness, and workmanship separately. In Egypt, 14% VAT applies strictly to making fees—not raw metal value.'}
            </p>
            <p>
              {isAr
                ? 'ولمتابعة مدخراتك على مدار العام، تتيح لك «محفظة نبض الذهب مباشر» تسجيل سبائكك وجنيهاتك لمراقبة الربح والخسارة لحظياً، إلى جانب «حاسبة زكاة الذهب» التي تحول جميع العيارات المختلطة إلى مكافئ عيار 24 للتحقق من بلوغ نصاب 85 جراماً وحساب الـ 2.5% بدقة فورية.'
                : 'Log your holdings inside our free Gold Portfolio and use the Zakat calculator to test the 85g pure-gold nisab accurately across mixed karats.'}
            </p>
          </article>
        </div>

        {/* Interactive FAQ Accordion */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
            <h3 className="text-sm sm:text-base font-extrabold text-[#131722] dark:text-[#F1F4F9]">
              {isAr ? 'الأسئلة الشائعة حول أسعار الذهب اليوم في مصر والخليج' : 'Frequently Asked Questions About Live Gold Prices'}
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="tv-cell overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full p-3.5 text-start flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs sm:text-[13px] font-bold text-[#131722] dark:text-[#F8FAFC]">
                      {faq.q}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#787B86] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#787B86] shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-0 text-xs leading-relaxed text-[#434651] dark:text-[#B2B5BE] border-t border-[#E0E3EB]/60 dark:border-[#2A2E39]/70 pt-2.5">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Deep-Dive Internal Links Grid */}
        <div className="pt-3 border-t border-[#E0E3EB] dark:border-[#2A2E39] space-y-2.5">
          <div className="text-xs font-bold text-[#787B86]">
            {isAr ? 'روابط سريعة لصفحات العيارات والدول والحاسبات والأدلة الموثقة:' : 'Direct Shortcuts to Karats, Country Markets, Calculators & Guides:'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {deepLinks.map((lnk) => (
              <button
                key={lnk.path}
                type="button"
                onClick={() => {
                  if (lnk.path.startsWith('/gold-prices/') && !['24k', '21k', '18k'].includes(lnk.path.split('/')[2])) {
                    onNavigateToGold(lnk.path.split('/')[2]);
                  } else {
                    onNavigatePath(lnk.path);
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold tv-cell text-[#334155] dark:text-[#CBD5E1] hover:border-[#94A3B8] dark:hover:border-[#4A5266] hover:text-[#131722] dark:hover:text-white transition-colors cursor-pointer"
              >
                {isAr ? lnk.labelAr : lnk.labelEn}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomepageMarketEditorialSuite;
