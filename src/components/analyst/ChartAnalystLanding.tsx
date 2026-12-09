import React, { useState, useEffect } from 'react';
import { chartAnalystService } from '../../services/chartAnalystService';
import { AIAnalysisResult } from '../../types/chartAnalyst';
import {
  ShieldCheck,
  Eye,
  Layers,
  BarChart2,
  ArrowUp,
  HelpCircle,
  Coins,
  Target,
  Activity,
  GitBranch,
  CheckCircle2,
} from 'lucide-react';

interface ChartAnalystLandingProps {
  onStartAnalysis: () => void;
  onOpenBuyCoins?: () => void;
}

const TOKEN_PACKAGES_SUMMARY = [
  { tokens: 20, price: '$4.99', unit: '$0.25' },
  { tokens: 60, price: '$9.99', unit: '$0.17' },
  { tokens: 150, price: '$19.99', unit: '$0.13', featured: true },
  { tokens: 500, price: '$49.99', unit: '$0.10' },
  { tokens: 4000, price: '$299.99', unit: '$0.075' },
];

export const ChartAnalystLanding: React.FC<ChartAnalystLandingProps> = ({
  onStartAnalysis,
  onOpenBuyCoins,
}) => {
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [showcaseItems, setShowcaseItems] = useState<AIAnalysisResult[]>(() =>
    (chartAnalystService.getAnalysisHistory() || []).filter((a) => !a.isAbortedResult).slice(0, 4)
  );
  const [activeSampleIndex, setActiveSampleIndex] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    chartAnalystService.fetchShowcaseAnalyses().then((items) => {
      if (mounted && items && items.length > 0) {
        setShowcaseItems(items.slice(0, 4));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const faqs = [
    {
      q: 'كيف يعمل محرك GoldPulse Live Quant Analyst بدون اشتراكات AI خارجية؟',
      a: 'يعتمد المحرك على خوارزميات كمية محلية 100% بتكلفة خارجية $0.00 عبر 9 مراحل هندسية: الوضع المزدوج (التحليل اللحظي المباشر لأي أصل وإطار زمني بدون صورة، أو مزامنة صورة الشارت بالرؤية المحلية مع بيانات السوق الفعلية)، وحساب المؤشرات الفنية وهياكل Smart Money (OB / FVG / BOS / CHoCH / Liquidity)، والتحقق الرياضي الصارم من نسبة العائد للمخاطرة >= 1.5 مع إخفاء احتمالية النجاح حتى تكتمل 30 صفقة موثقة.',
    },
    {
      q: 'كيف يتم احتساب التوكنز؟ وهل يُخصم رصيد عند فشل التحليل؟',
      a: 'القاعدة ثابتة وواضحة: 1 توكن = 1 تحليل شارت ناجح فقط. إذا تعذر قراءة الصورة أو كانت غير واضحة أو طلب النظام منك تأكيد الرمز والإطار الزمني أو حدث خطأ تقني، يتم إيقاف الخصم فوراً (0 توكن مخصوم).',
    },
    {
      q: 'ما الفرق بين ثقة القراءة وجودة الإعداد واحتمالية الفوز؟',
      a: 'ثقة قراءة البيانات (Analysis Confidence) تقيس وضوح الشموع والأرقام على الشارت؛ جودة الإعداد (Setup Quality) تقيس توافق الاتجاهات والعائد للمخاطرة؛ أما الاحتمالية الإحصائية (Estimated Win Probability) فتظل مقفلة ومعايرة على الصفقات الموثقة فقط ولا تُعرض كنسبة إحصائية قبل إغلاق 30 صفقة موثقة على الأقل.',
    },
    {
      q: 'هل يقوم المحرك برسم الشارت فوق الصورة الأصلية أم يحفظها منفصلة؟',
      a: 'يحتفظ النظام بنسخة الصورة الأصلية تماماً كما رفعتها بدون أي تعديل، وينشئ نسخة ثانية مرسومة ذكياً تحتوي على منطقة الدخول ووقف الخسارة والأهداف ومناطق السيولة والفجوات ومسار السعر المتوقع مع دليل الألوان.',
    },
    {
      q: 'ما هي باقات التوكنز المتوفرة وهل تنتهي صلاحيتها؟',
      a: 'توفر المنصة 5 باقات معتمدة تبدأ من 20 توكن مقابل $4.99 حتى 4000 توكن مقابل $299.99 بدون أي اشتراك إجباري أو رسوم مخفية، والتوكنز صالحة دائماً في رصيد حسابك.',
    },
  ];

  const pipelinePillars = [
    {
      step: '01 — 03',
      title: 'التعرف الذكي وفحص الجاهزية',
      desc: 'تحقق فعلي من ملف الصورة، استخراج الأداة المالية والإطار الزمني وسعر الإغلاق، مع طلب تأكيد المستخدم عند عدم الوضوح.',
      icon: Eye,
    },
    {
      step: '04 — 05',
      title: 'Price Action + SMC + MTF',
      desc: 'دمج كتل الأوامر وفجوات القيمة العادلة والسيولة مع تحليل الأطر الزمنية المتعددة ومؤشرات EMA/RSI/MACD/ATR الفعلية.',
      icon: GitBranch,
    },
    {
      step: '06 — 07',
      title: 'بناء الصفقة والتحقق الرياضي',
      desc: 'حساب مناطق الدخول المثالية والبديلة، SL و TP1–TP3، ومنع أي صفقة يتعارض فيها ترتيب الأسعار أو ينخفض فيها R:R.',
      icon: Target,
    },
    {
      step: '08 — 09',
      title: 'المعايرة المنفصلة والتقرير المؤسسي',
      desc: 'فصل ثقة القراءة عن جودة الإعداد والنتائج التاريخية، وإنتاج التقرير المكون من 10 أقسام مع الشارت المرسوم وتصدير PDF.',
      icon: Layers,
    },
  ];

  const activeShowcase = showcaseItems[activeSampleIndex] || showcaseItems[0] || null;

  return (
    <div dir="rtl" className="max-w-7xl mx-auto px-3 sm:px-6 space-y-10 pb-12 font-['Cairo',sans-serif] w-full min-w-0 overflow-x-clip">
      {/* Engine Pipeline Architecture */}
      <section className="bg-[#0B0B0F] border border-[#22222A] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#22222A] pb-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-bold">
              <Activity className="w-3.5 h-3.5" />
              <span>بنية محرك الذكاء المؤسسي — 9 مراحل معتمدة</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              منهجية التحليل ومصادر البيانات الموثوقة
            </h2>
            <p className="text-xs text-[#8A8F99] max-w-2xl leading-relaxed">
              لا يعتمد النظام على تخمين بصري عشوائي؛ بل يدمج الرؤية الحاسوبية مع بيانات السوق التاريخية واللحظية وقواعد التحقق الهندسي الصارم قبل عرض أي توصية.
            </p>
          </div>
          <button
            onClick={onStartAnalysis}
            className="px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
            <span>الصعود لمنصة التحليل</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pipelinePillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.step}
                className="bg-[#050506] border border-white/10 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#D4D7DE] font-mono">{pillar.step}</span>
                  <div className="p-2 rounded-lg bg-[#0B0B0F] border border-white/10 text-[#D4D7DE]">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="text-sm font-black text-white">{pillar.title}</h3>
                <p className="text-xs text-[#8A8F99] leading-relaxed">{pillar.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Transparent Token Economy */}
      <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#D4D7DE]" />
              <span>اقتصاد التوكنز الشفاف (1 توكن = 1 تحليل شارت ناجح)</span>
            </h2>
            <p className="text-xs text-[#8A8F99] mt-1">
              ادفع فقط مقابل التحليلات المكتملة بنجاح بدون اشتراكات قسرية. 0 توكن مخصوم عند فشل التحليل.
            </p>
          </div>
          {onOpenBuyCoins && (
            <button
              onClick={onOpenBuyCoins}
              className="px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>فتح باقات شراء التوكنز</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {TOKEN_PACKAGES_SUMMARY.map((pkg) => (
            <div
              key={pkg.tokens}
              onClick={onOpenBuyCoins}
              className={`rounded-xl p-3 sm:p-4 min-w-0 border text-center space-y-1.5 transition-all cursor-pointer ${
                pkg.featured
                  ? 'bg-[#050506] border-[#C9A24B] shadow-lg shadow-[#C9A24B]/10'
                  : 'bg-[#050506] border-white/10 hover:border-[#C9A24B]/50'
              }`}
            >
              <div className="text-base sm:text-xl font-black text-[#D4D7DE]">{pkg.tokens} توكن</div>
              <div className="text-sm sm:text-base font-black text-white">{pkg.price}</div>
              <div className="text-[11px] text-[#8A8F99]">{pkg.unit} / تحليل</div>
            </div>
          ))}
        </div>
      </section>

      {/* Genuine Showcase of System Outputs */}
      <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-[#D4D7DE]" />
              <span>نماذج فعلية صادرة عن النظام</span>
            </h3>
            <p className="text-xs text-[#8A8F99]">
              تُعرض هنا فقط السجلات الفعلية المحفوظة بدون أي عينات وهمية أو أرقام مصطنعة.
            </p>
          </div>
          {showcaseItems.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto">
              {showcaseItems.map((s, idx) => (
                <button
                  key={s.id || idx}
                  onClick={() => setActiveSampleIndex(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    activeSampleIndex === idx
                      ? 'bg-[#C9A24B] text-[#050506]'
                      : 'bg-[#050506] text-[#D4D7DE] border border-white/10'
                  }`}
                >
                  {s.pairSymbol} ({s.timeframe})
                </button>
              ))}
            </div>
          )}
        </div>

        {activeShowcase ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#050506] aspect-video min-w-0">
              <img
                src={activeShowcase.annotatedImageUrl || activeShowcase.rawImageUrl}
                alt={activeShowcase.pairSymbol}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="space-y-4 min-w-0">
              <div className="flex items-center justify-between text-xs">
                <span className="px-3 py-1 rounded-lg bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 font-black">
                  القرار: {activeShowcase.tradeType} • {activeShowcase.pairSymbol}
                </span>
                <span className="text-[#D4D7DE] font-bold">
                  ثقة القراءة:{' '}
                  {typeof (activeShowcase.evaluationMetrics?.analysisConfidence as any) === 'object'
                    ? ((activeShowcase.evaluationMetrics?.analysisConfidence as any)?.score ?? activeShowcase.confidenceScore)
                    : (activeShowcase.evaluationMetrics?.analysisConfidence ?? activeShowcase.confidenceScore)}
                  %
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#050506] border border-white/10">
                  <span className="text-[11px] text-[#8A8F99] block">الدخول</span>
                  <strong className="text-[#F5F6F8] font-black">{activeShowcase.optimalEntry ?? '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[#050506] border border-white/10">
                  <span className="text-[11px] text-[#8A8F99] block">وقف الخسارة</span>
                  <strong className="text-[#B0B5BF] font-black">{activeShowcase.stopLoss ?? '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[#050506] border border-white/10">
                  <span className="text-[11px] text-[#8A8F99] block">الهدف الأول</span>
                  <strong className="text-[#F5F6F8] font-black">{activeShowcase.takeProfit1 ?? '-'}</strong>
                </div>
              </div>

              <p className="text-xs text-[#D4D7DE] leading-relaxed bg-[#050506] p-4 rounded-xl border border-white/10">
                {activeShowcase.rationaleAr}
              </p>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center space-y-3 bg-[#050506] border border-white/10 rounded-xl p-6">
            <ShieldCheck className="w-8 h-8 text-[#D4D7DE] mx-auto" />
            <h4 className="text-sm font-bold text-white">لم يتم نشر تقارير حديثة بعد</h4>
            <p className="text-xs text-[#8A8F99] max-w-md mx-auto">
              ارفع شارت السوق الخاص بك من أعلى الصفحة لتوليد التقرير الفني الكامل والشارت المرسوم ذكياً.
            </p>
          </div>
        )}
      </section>

      {/* Institutional Verification Comparison & FAQ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 min-w-0">
          <h3 className="text-lg font-black text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#D4D7DE]" />
            <span>معايير الجودة والانضباط</span>
          </h3>
          <div className="space-y-3 text-xs text-[#D4D7DE]">
            <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10">
              <strong className="text-white block mb-1">عدم اختلاق مؤشرات غير مرئية</strong>
              <span>لا يذكر النظام أي قيمة لـ RSI أو MACD أو VWAP إلا إذا كانت ظاهرة على الشارت أو مقاسة من بيانات السوق المتصلة.</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10">
              <strong className="text-white block mb-1">فحص التوافق الرياضي (RR & Ordering Validation)</strong>
              <span>يمنع المحرك عرض أي توصية شراء أو بيع إذا كان وقف الخسارة أو الأهداف بترتيب سعري متعارض.</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10">
              <strong className="text-white block mb-1">الحياد الكامل واحترام عدم وضوح الصورة</strong>
              <span>عند عدم وضوح الرمز أو الفريم أو الشموع، يطلب المحرك تأكيدك دون استهلاك أي توكن.</span>
            </div>
          </div>
        </div>

        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 min-w-0">
          <h3 className="text-lg font-black text-white flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#D4D7DE]" />
            <span>الأسئلة الشائعة</span>
          </h3>
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                className="bg-[#050506] border border-white/10 rounded-xl p-4 cursor-pointer hover:border-[#C9A24B]/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-xs font-black text-white">{faq.q}</h4>
                  <span className="text-[#D4D7DE] font-black text-sm">{activeFaq === idx ? '−' : '+'}</span>
                </div>
                {activeFaq === idx && (
                  <p className="pt-2.5 mt-2.5 text-xs text-[#B0B5BF] leading-relaxed border-t border-white/10">
                    {faq.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
