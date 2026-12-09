import React, { useState, useMemo, useEffect } from 'react';
import {
  Zap,
  TrendingUp,
  DollarSign,
  Users,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  QrCode,
  ArrowRight,
  ShieldCheck,
  Globe,
  PieChart,
  ArrowUpRight,
  Wallet,
  Clock,
  Send,
  HelpCircle,
  Share2,
  Video,
  MessageSquare,
  Facebook,
  Instagram,
  FileText,
  MousePointerClick,
  RefreshCw,
  Gift,
  Coins
} from 'lucide-react';
import { affiliateService } from '../../services/affiliateService';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { authService } from '../../services/authService';
import { updateHeadMetaData } from '../../utils/seo';
import { AffiliateBreakdown } from '../../types/dashboard';

interface AffiliateProgramPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onNavigateTab?: (tabId: string, slug?: string) => void;
}

export const AffiliateProgramPage: React.FC<AffiliateProgramPageProps> = ({
  onOpenAuth,
  onNavigateTab,
}) => {
  // Current user & Real affiliate breakdown stats
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const [stats, setStats] = useState<AffiliateBreakdown>(() => 
    affiliateService.getAffiliateBreakdown(authService.getCurrentUser()?.id)
  );

  useEffect(() => {
    updateHeadMetaData({
      title: 'برنامج التسويق بالعمولة وشركاء النجاح | نبض الذهب مباشر',
      description: 'انضم لبرنامج شركاء GoldPulse Live واحصل على عمولة 20% عند التسجيل الأول و10% عمولة متكررة على التجديدات الشهرية.',
    });
  }, []);

  useEffect(() => {
    const update = () => {
      const curUser = authService.getCurrentUser();
      setUser(curUser);
      setStats(affiliateService.getAffiliateBreakdown(curUser?.id));
    };

    update();
    const unsubscribe = affiliateService.subscribe(update);
    return unsubscribe;
  }, []);
  // Calculator States
  const [clientCount, setClientCount] = useState<number>(25);
  const [selectedPlan, setSelectedPlan] = useState<'PRO' | 'VIP'>('PRO');
  const [renewalMonths, setRenewalMonths] = useState<number>(6);

  // Copied State
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);

  // FAQ Expanded State
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Active Dashboard Tab
  const [dashTab, setDashTab] = useState<'overview' | 'payouts' | 'links'>('overview');

  // Calculation Logic
  const planPrice = selectedPlan === 'PRO' ? 19.99 : 49.99;
  
  const firstMonthCommissionTotal = useMemo(() => {
    return clientCount * planPrice * 0.20;
  }, [clientCount, planPrice]);

  const recurringCommissionsTotal = useMemo(() => {
    return clientCount * planPrice * 0.10 * renewalMonths;
  }, [clientCount, planPrice, renewalMonths]);

  const grandTotalEarnings = useMemo(() => {
    return firstMonthCommissionTotal + recurringCommissionsTotal;
  }, [firstMonthCommissionTotal, recurringCommissionsTotal]);

  const isLoggedIn = Boolean(user && user.id && user.id !== 'usr_guest' && authService.isLoggedIn());
  const activeRefCode = (isLoggedIn && user?.referralCode) ? user.referralCode : 'GOLD88';
  const activeRefLink = `https://goldpulselive.com/?ref=${encodeURIComponent(activeRefCode)}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(activeRefLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(activeRefCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleWithdrawOrDashboard = () => {
    if (isLoggedIn && onNavigateTab) {
      onNavigateTab('dashboard', 'affiliate');
    } else {
      onOpenAuth('register');
    }
  };

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  // FAQs List
  const faqs = [
    {
      q: 'كيف أحصل على رابط الإحالة الخاص بي؟',
      a: 'بمجرد إنشاء حساب مجاني على منصة نبض الذهب مباشر والدخول إلى لوحة التحكم الخاصة بالمسوقين، ستجد رابط الإحالة الفريد الخاص بك بالإضافة إلى كود التخفيض ورمز QR جاهز للاستخدام الفوري.',
    },
    {
      q: 'متى وكيف أحصل على عمولاتي؟',
      a: 'تُحتسب العمولات بشكل لحظي في رصيدك المعلق، وتصبح متاحة للسحب بعد انتهاء فترة الضمان (7 أيام). يمكنك طلب السحب في أي وقت عن طريق USDT (TRC20/BEP20) أو الحوالات البنكية أو PayPal، ويتم معالجة الطلبات خلال 24 ساعة.',
    },
    {
      q: 'كيف يتم احتساب عمولات التجديد الشهري؟',
      a: 'عندما يقوم أي عميل سجل من خلال رابطك بتجديد اشتراكه الشهري في باقات PRO أو VIP، يضيف النظام تلقائياً نسبة 10% من قيمة التجديد إلى رصيدك. هذه الأرباح متكررة طالما ظل العميل مشتركاً في المنصة.',
    },
    {
      q: 'هل يوجد حد أدنى لسحب الأرباح؟',
      a: 'الحد الأدنى لسحب الأرباح هو 30$ فقط. لا توجد أي رسوم خفية على طلبات السحب.',
    },
    {
      q: 'هل يمكنني دعوة عدد غير محدود من المشتركين؟',
      a: 'نعم بالتأكيد! لا يوجد أي سقف أو حد أقصى لعدد العملاء الذين يمكنك دعوتهم، ولا لأعلى مبلغ يمكنك كسبه شهرياً. كلما زاد نشاطك زادت أرباحك المتكررة.',
    },
    {
      q: 'هل أحتاج لشراء اشتراك مدفوع للانضمام لبرنامج التسويق؟',
      a: 'لا! الانضمام لبرنامج التسويق بالعمولة مجاني بالكامل 100% ولا يتطلب أي اشتراك مدفوع أو دفع أي رسوم مسبقة.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#070709] text-white dir-rtl selection:bg-[#C9A24B]/30 selection:text-[#F5F6F8]">
      
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 overflow-hidden border-b border-white/10">
        {/* Background Gradients */}
        <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-[#C9A24B]/10 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/4 w-[400px] h-[400px] bg-[#C9A24B]/10 rounded-full blur-[140px] pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Text Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-right">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-xs font-black shadow-sm">
                <Award className="w-3.5 h-3.5 text-[#D4D7DE]" />
                <span>برنامج التسويق بالعمولة المتقدم من GoldPulse Live</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white leading-tight">
                اربح مع <span className="text-white">GoldPulse Live</span> بدون أي مخاطرة
              </h1>

              <p className="text-base sm:text-xl text-[#D4D7DE] font-medium max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                شارك رابطك الفريد واحصل على <strong className="text-white">20% عمولة فورية</strong> عند أول تسجيل، متبوعة بـ <strong className="text-white">10% عمولات متكررة</strong> مع كل تجديد عضوية شهري لعملائك.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-4">
                <button
                  onClick={handleWithdrawOrDashboard}
                  className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-[#C9A24B] via-[#DFBE6F] to-[#8C6A22] hover:brightness-110 active:scale-[0.98] text-[#050506] font-black text-base shadow-xl shadow-[#C9A24B]/20 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer group"
                >
                  <Zap className="w-5 h-5 fill-[#050506] text-[#050506] group-hover:scale-110 transition-transform" />
                  <span>ابدأ الآن مجاناً</span>
                </button>

                <a
                  href="#how-it-works"
                  className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#0B0B0F] hover:bg-[#17171D] active:scale-[0.98] text-white border border-white/10 hover:border-white/25 font-bold text-base transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="w-5 h-5 text-[#8A8F99]" />
                  <span>شاهد كيف يعمل</span>
                </a>
              </div>

              {/* Trust Metrics */}
              <div className="pt-6 grid grid-cols-3 gap-4 border-t border-white/10 max-w-lg mx-auto lg:mx-0">
                <div>
                  <div className="text-xl sm:text-2xl font-black text-white dir-ltr">20% + 10%</div>
                  <div className="text-xs text-[#8A8F99] font-bold">عمولات مضاعفة</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-white dir-ltr">$250K+</div>
                  <div className="text-xs text-[#8A8F99] font-bold">عمولات مدفوعة</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-white">24 ساعة</div>
                  <div className="text-xs text-[#8A8F99] font-bold">سرعة تحويل الأرباح</div>
                </div>
              </div>
            </div>

            {/* Illustration / Visual Interactive Card */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl p-6 bg-gradient-to-b from-[#0B0B0F] to-[#070709] border border-white/10 shadow-2xl overflow-hidden group hover:border-[#C9A24B]/50 transition duration-300">
                {/* Glow ring */}
                <div className="absolute -top-12 -left-12 w-40 h-40 bg-[#C9A24B]/20 rounded-full blur-3xl pointer-events-none" />
                
                {/* Card Top Header */}
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#C9A24B] to-[#8C6A22] flex items-center justify-center shadow-md">
                      <TrendingUp className="w-5 h-5 text-[#050506] font-black" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">إجمالي أرباح الإحالات</h4>
                      <p className="text-[11px] text-[#8A8F99]">نظام الدخل السلبي المستمر</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#111115] text-[#D4D7DE] text-xs font-bold border border-[#C9A24B]/40 flex items-center gap-1">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>تتبع تلقائي مباشر</span>
                  </span>
                </div>

                {/* Main Big Number */}
                <div className="my-6 p-5 rounded-2xl bg-[#070709] border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[#8A8F99] font-medium block mb-1">الرصيد الكلي المحقق</span>
                    <span className="text-3xl sm:text-4xl font-black text-white font-mono dir-ltr block">
                      ${stats.totalEarnedUsd.toFixed(2)}
                    </span>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 flex items-center justify-center text-[#D4D7DE]">
                    <Wallet className="w-6 h-6" />
                  </div>
                </div>

                {/* Floating Metric Badges */}
                <div className="space-y-3">
                  {/* 1. New PRO Subscribers */}
                  <div className="p-3.5 rounded-xl bg-[#0B0B0F] border border-white/10 flex items-center justify-between hover:bg-[#17171D] transition">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#111115] border border-white/10 text-[#D4D7DE] flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white block">مشتركون PRO الجدد</span>
                        <span className="text-[11px] font-bold text-[#B0B5BF]">
                          {stats.newProSubscribersCount} مشترك جديد
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-black text-[#F5F6F8] font-mono dir-ltr">
                      +${stats.firstPurchaseCommissionsUsd.toFixed(2)}
                    </span>
                  </div>

                  {/* 2. Recurring Renewals */}
                  <div className="p-3.5 rounded-xl bg-[#0B0B0F] border border-white/10 flex items-center justify-between hover:bg-[#17171D] transition">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#111115] border border-white/10 text-[#D4D7DE] flex items-center justify-center shrink-0">
                        <RefreshCw className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white block">التجديدات الشهرية المتكررة</span>
                        <span className="text-[11px] font-bold text-[#B0B5BF]">
                          {stats.recurringRenewalsCount} تجديدات
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-black text-[#F5F6F8] font-mono dir-ltr">
                      +${stats.recurringRenewalsCommissionsUsd.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Footer Tagline */}
                <div className="mt-5 pt-4 border-t border-white/10 text-center text-xs text-[#8A8F99] flex items-center justify-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#D4D7DE]" />
                  <span>تتبع تلقائي آمن ودقيق بنسبة 100% لكل زيارة واشتراك</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. WHY GOLDPULSE AFFILIATE? (6 CARDS) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">مميزات الاستثمار معنا</h2>
            <h3 className="text-3xl sm:text-4xl font-black text-white">لماذا تختار برنامج GoldPulse Live للتسويق بالعمولة؟</h3>
            <p className="text-[#8A8F99] text-sm sm:text-base">
              صممنا برنامج التسويق بالعمولة ليكون الأفضل في مجال التداول والخدمات المالية مع عوائد مستدامة وبدون أي عقبات.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            {/* Card 1 */}
            <div className="bg-[#0B0B0F] p-8 rounded-3xl border border-white/10 hover:border-[#C9A24B]/50 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center justify-center group-hover:scale-110 transition-transform">
                <DollarSign className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-white">عمولات مرتفعة</h4>
              <p className="text-xs sm:text-sm text-[#8A8F99] leading-relaxed">
                احصل على 20% فورية من قيمة الاشتراك الأول لأي مستخدم يسجل من خلال رابطك الفريد.
              </p>
            </div>

            {/* Card 2 */}
            <div className="bg-[#0B0B0F] p-8 rounded-3xl border border-white/10 hover:border-[#C9A24B]/50 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center justify-center group-hover:scale-110 transition-transform">
                <RefreshCw className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-white">أرباح شهرية متكررة</h4>
              <p className="text-xs sm:text-sm text-[#8A8F99] leading-relaxed">
                تكسب 10% تلقائياً مع كل تجديد شهري للعضوية، مما يخلق لك مصدر دخل سلبي حقيقي ومستمر.
              </p>
            </div>

            {/* Card 3 */}
            <div className="bg-[#0B0B0F] p-8 rounded-3xl border border-white/10 hover:border-[#C9A24B]/45 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Gift className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-white">بدون أي رسوم</h4>
              <p className="text-xs sm:text-sm text-[#8A8F99] leading-relaxed">
                البرنامج مجاني 100% مدى الحياة بدون أي رسوم تسجيل أو متطلبات خفية للاستمرار.
              </p>
            </div>

            {/* Card 4 */}
            <div className="bg-[#0B0B0F] p-8 rounded-3xl border border-white/10 hover:border-[#C9A24B]/45 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15 flex items-center justify-center group-hover:scale-110 transition-transform">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-white">لوحة تحكم كاملة</h4>
              <p className="text-xs sm:text-sm text-[#8A8F99] leading-relaxed">
                لوحة قيادة احترافية لمتابعة كافة النقرات والتحويلات والأرباح والأعضاء المجددين بدقة.
              </p>
            </div>

            {/* Card 5 */}
            <div className="bg-[#0B0B0F] p-8 rounded-3xl border border-white/10 hover:border-[#C9A24B]/45 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center justify-center group-hover:scale-110 transition-transform">
                <MousePointerClick className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-white">إحصائيات لحظية</h4>
              <p className="text-xs sm:text-sm text-[#8A8F99] leading-relaxed">
                تحديث فورى في أقل من ثوانٍ لمتابعة نقرات الروابط ونسب التحويل من كافة المصادر.
              </p>
            </div>

            {/* Card 6 */}
            <div className="bg-[#0B0B0F] p-8 rounded-3xl border border-white/10 hover:border-[#C9A24B]/45 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Wallet className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-white">سحب الأرباح بسهولة</h4>
              <p className="text-xs sm:text-sm text-[#8A8F99] leading-relaxed">
                وسائل دفع متفرقة (USDT TRC20, Bank Wire, PayPal) بحد أدنى 30$ وتحويل خلال 24 ساعة.
              </p>
            </div>

          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <InContentNativeAd
          slotKey="page:affiliate:slot-1"
          placement="content-slot-1"
          variant="native-card"
          nativeVariant="native"
          priority={7}
        />
      </div>

      {/* 3. COMMISSION SYSTEM (نظام العمولات) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">نظام توزيع الأرباح</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">كيف تحقق أرباحك على مرحلتين؟</h2>
            <p className="text-[#8A8F99] text-sm sm:text-base">
              هيكل العمولات المصمم لمنحك عائداً فورياً فور انضمام عميلك، مع دخل ثابت مستمر شهر بعد شهر.
            </p>
          </div>

          {/* Two Main Big Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
            
            {/* First Commission Card */}
            <div className="bg-gradient-to-b from-[#0B0B0F] to-[#070709] rounded-3xl p-8 border-2 border-[#C9A24B]/50 shadow-xl relative overflow-hidden space-y-6">
              <div className="flex items-center justify-between">
                <span className="px-3.5 py-1.5 rounded-full bg-[#111115] text-[#D4D7DE] font-black text-xs border border-[#C9A24B]/40">
                  المرحلة الأولى
                </span>
                <TrendingUp className="w-6 h-6 text-[#D4D7DE]" />
              </div>

              <div>
                <h3 className="text-2xl font-black text-white">العمولة الأولى</h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-5xl font-black text-white font-mono">20%</span>
                  <span className="text-xs text-[#8A8F99] font-bold">من قيمة الاشتراك الأول</span>
                </div>
              </div>

              <p className="text-sm text-[#D4D7DE] leading-relaxed">
                تحصل مباشرة على 20% من قيمة أي باقة يقوم العميل بشرائها عند تسجيله لأول مرة.
              </p>

              {/* Example Box */}
              <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#8A8F99]">مثال توضيحي:</div>
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-[#D4D7DE]">اشتراك عميل في باقة PRO ($19.99):</span>
                  <span className="font-black text-white dir-ltr">$4.00 ربح لك</span>
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm border-t border-white/10 pt-2">
                  <span className="text-[#D4D7DE]">اشتراك عميل في باقة VIP ($49.99):</span>
                  <span className="font-black text-white dir-ltr">$10.00 ربح لك</span>
                </div>
              </div>
            </div>

            {/* Recurring Commission Card */}
            <div className="bg-gradient-to-b from-[#0B0B0F] to-[#070709] rounded-3xl p-8 border-2 border-[#C9A24B]/50 shadow-xl relative overflow-hidden space-y-6">
              <div className="flex items-center justify-between">
                <span className="px-3.5 py-1.5 rounded-full bg-[#111115] text-[#D4D7DE] font-black text-xs border border-[#C9A24B]/40">
                  المرحلة الثانية والعملاء المستمرون
                </span>
                <RefreshCw className="w-6 h-6 text-[#D4D7DE]" />
              </div>

              <div>
                <h3 className="text-2xl font-black text-white">العمولات المتكررة</h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-5xl font-black text-white font-mono">10%</span>
                  <span className="text-xs text-[#8A8F99] font-bold">مع كل تجديد شهري</span>
                </div>
              </div>

              <p className="text-sm text-[#D4D7DE] leading-relaxed">
                كلما قام نفس العميل بتجديد اشتراكه الشهري، تحصل تلقائياً على 10% من قيمة الباقة طالما ظل العميل نَشِطاً.
              </p>

              {/* Example Box */}
              <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#8A8F99]">مثال التجديد الدائم:</div>
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-[#D4D7DE]">تجديد باقة PRO شهرياً ($19.99):</span>
                  <span className="font-black text-white dir-ltr">$2.00 / شهر</span>
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm border-t border-white/10 pt-2">
                  <span className="text-[#D4D7DE]">تجديد باقة VIP شهرياً ($49.99):</span>
                  <span className="font-black text-white dir-ltr">$5.00 / شهر</span>
                </div>
              </div>
            </div>

          </div>

          {/* Timeline Flow Diagram */}
          <div className="bg-[#0B0B0F] rounded-3xl p-8 border border-white/10 space-y-6">
            <h4 className="text-lg font-black text-white text-center sm:text-right">مسار رحلة أرباحك مع كل عميل (Timeline)</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 text-center items-center">
              
              {/* Step 1 */}
              <div className="p-3.5 rounded-2xl bg-[#070709] border border-white/10 space-y-1">
                <div className="text-[10px] text-[#8A8F99] font-bold">خطوة 1</div>
                <div className="text-xs font-black text-white">تسجيل العميل</div>
                <div className="text-[10px] text-[#8A8F99]">عبر رابطك</div>
              </div>

              <div className="hidden lg:flex justify-center text-[#8A8F99]">➔</div>

              {/* Step 2 */}
              <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 space-y-1">
                <div className="text-[10px] text-[#B0B5BF] font-bold">خطوة 2</div>
                <div className="text-xs font-black text-white">أول اشتراك</div>
                <div className="text-xs font-black text-[#D4D7DE]">عمولة 20%</div>
              </div>

              <div className="hidden lg:flex justify-center text-[#8A8F99]">➔</div>

              {/* Step 3 */}
              <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 space-y-1">
                <div className="text-[10px] text-[#B0B5BF] font-bold">شهر 2</div>
                <div className="text-xs font-black text-white">تجديد العضوية</div>
                <div className="text-xs font-black text-[#D4D7DE]">عمولة 10%</div>
              </div>

              <div className="hidden lg:flex justify-center text-[#8A8F99]">➔</div>

              {/* Step 4 */}
              <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 space-y-1">
                <div className="text-[10px] text-[#B0B5BF] font-bold">أشهر متكررة</div>
                <div className="text-xs font-black text-white">استمرار التجديد</div>
                <div className="text-xs font-black text-[#D4D7DE]">10% كل شهر...</div>
              </div>

            </div>
          </div>

        </div>
      </section>

      {/* 4. AFFILIATE EARNINGS CALCULATOR (آلة حاسبة الأرباح) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">احسب دخلك المتوقع</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">آلة حاسبة أرباح المسوق التفاعلية</h2>
            <p className="text-[#8A8F99] text-sm sm:text-base">
              حرك المؤشرات لتوقع أرباحك الإجمالية المباشرة والمتكررة بناءً على عدد إحالاتك المفترضة.
            </p>
          </div>

          <div className="bg-[#0B0B0F] rounded-3xl p-6 sm:p-10 border border-white/10 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Inputs Column */}
            <div className="lg:col-span-7 space-y-8">
              
              {/* 1. Number of Clients Slider */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm font-bold">
                  <label className="text-[#D4D7DE]">عدد العملاء المشاركين:</label>
                  <span className="text-xl font-black text-white font-mono">{clientCount} عميل</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="500"
                  value={clientCount}
                  onChange={(e) => setClientCount(Number(e.target.value))}
                  className="w-full h-2.5 bg-[#070709] rounded-lg appearance-none cursor-pointer accent-[#C9A24B]"
                />
                <div className="flex justify-between text-[11px] text-[#8A8F99] font-mono">
                  <span>1</span>
                  <span>100</span>
                  <span>250</span>
                  <span>500 عميل</span>
                </div>
              </div>

              {/* 2. Membership Plan Selector */}
              <div className="space-y-3">
                <label className="text-sm font-bold text-[#D4D7DE] block">نوع العضوية المشترك بها:</label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setSelectedPlan('PRO')}
                    className={`p-4 rounded-2xl border text-right transition cursor-pointer ${
                      selectedPlan === 'PRO'
                        ? 'border-[#C9A24B] bg-[#111115] text-white shadow-md'
                        : 'border-white/10 bg-[#070709] text-[#8A8F99] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-black text-white">باقة PRO</span>
                      <span className="text-xs font-black text-[#D4D7DE] font-mono">$19.99/mo</span>
                    </div>
                    <span className="text-[11px] text-[#8A8F99] block">العمولة: $4.00 أول شهر / $2.00 تجديد</span>
                  </button>

                  <button
                    onClick={() => setSelectedPlan('VIP')}
                    className={`p-4 rounded-2xl border text-right transition cursor-pointer ${
                      selectedPlan === 'VIP'
                        ? 'border-[#C9A24B] bg-[#111115] text-white shadow-md'
                        : 'border-white/10 bg-[#070709] text-[#8A8F99] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-black text-white">باقة VIP الملكية</span>
                      <span className="text-xs font-black text-[#D4D7DE] font-mono">$49.99/mo</span>
                    </div>
                    <span className="text-[11px] text-[#8A8F99] block">العمولة: $10.00 أول شهر / $5.00 تجديد</span>
                  </button>
                </div>
              </div>

              {/* 3. Renewal Months Slider */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm font-bold">
                  <label className="text-[#D4D7DE]">متوسط أشهر التجديد لكل عميل:</label>
                  <span className="text-xl font-black text-white font-mono">{renewalMonths} أشهر</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="12"
                  value={renewalMonths}
                  onChange={(e) => setRenewalMonths(Number(e.target.value))}
                  className="w-full h-2.5 bg-[#070709] rounded-lg appearance-none cursor-pointer accent-[#C9A24B]"
                />
                <div className="flex justify-between text-[11px] text-[#8A8F99] font-mono">
                  <span>1 شهر</span>
                  <span>6 أشهر</span>
                  <span>12 شهر</span>
                </div>
              </div>

            </div>

            {/* Calculations Output Box */}
            <div className="lg:col-span-5 bg-[#070709] rounded-2xl p-6 border border-white/10 space-y-6 relative">
              <div className="text-xs font-bold text-[#8A8F99] uppercase tracking-wider">نتيجة الحساب اللحظية</div>

              <div className="space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-xs sm:text-sm text-[#D4D7DE]">إجمالي العمولة الأولى (20%):</span>
                  <span className="text-lg font-black text-white font-mono dir-ltr">
                    ${firstMonthCommissionTotal.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-xs sm:text-sm text-[#D4D7DE]">إجمالي التجديدات ({renewalMonths} أشهر × 10%):</span>
                  <span className="text-lg font-black text-white font-mono dir-ltr">
                    ${recurringCommissionsTotal.toFixed(2)}
                  </span>
                </div>

                <div className="pt-2">
                  <span className="text-xs text-[#8A8F99] block mb-1">صافي الأرباح الإجمالية المتوقعة:</span>
                  <div className="text-4xl sm:text-5xl font-black text-white font-mono dir-ltr">
                    ${grandTotalEarnings.toFixed(2)}
                  </div>
                </div>
              </div>

              <button
                onClick={handleWithdrawOrDashboard}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#8C6A22] text-[#050506] font-black text-sm shadow-md hover:opacity-95 transition cursor-pointer"
              >
                ابدأ في جني هذه الأرباح الآن
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS (كيف يعمل - 4 خطوات) */}
      <section id="how-it-works" className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">خطوات بسيطة جداً</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">كيف تبدأ الأرباح في 4 خطوات؟</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Step 1 */}
            <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-[#22222A] relative space-y-4 hover:border-[#C9A24B]/50 transition">
              <div className="w-10 h-10 rounded-full bg-[#C9A24B] text-[#050506] font-black text-lg flex items-center justify-center shadow-lg">
                1
              </div>
              <h4 className="text-lg font-black text-white">أنشئ حساب مجاني</h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                سجل حسابك مجاناً في دقيقة واحدة بدون الحاجة لأي تفعيل معقد أو دفع رسوم.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-[#22222A] relative space-y-4 hover:border-[#C9A24B]/50 transition">
              <div className="w-10 h-10 rounded-full bg-[#C9A24B] text-[#050506] font-black text-lg flex items-center justify-center shadow-lg">
                2
              </div>
              <h4 className="text-lg font-black text-white">احصل على رابط الإحالة</h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                انسخ رابطك الخاص أو كود الخصم من لوحة التحكم المخصصة لك مباشرة.
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-[#22222A] relative space-y-4 hover:border-[#C9A24B]/50 transition">
              <div className="w-10 h-10 rounded-full bg-[#C9A24B] text-[#050506] font-black text-lg flex items-center justify-center shadow-lg">
                3
              </div>
              <h4 className="text-lg font-black text-white">شارك الرابط مع جمهورك</h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                انشر الرابط على تليجرام، يوتيوب، وسائل التواصل الاجتماعي أو موقعك الإلكتروني.
              </p>
            </div>

            {/* Step 4 */}
            <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-[#22222A] relative space-y-4 hover:border-[#C9A24B]/50 transition">
              <div className="w-10 h-10 rounded-full bg-[#C9A24B] text-[#050506] font-black text-lg flex items-center justify-center shadow-lg">
                4
              </div>
              <h4 className="text-lg font-black text-white">ابدأ استلام العمولات</h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                تلق أرباحك عن كل اشتراك وتجديد شهري واسحب رصيدك بسهولة لأي محفظة.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* 6. MOCKUP AFFILIATE DASHBOARD (لوحة التحكم للمسوق) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">نظرة على نظامك الداخلي</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">لوحة تحكم المسوق التفاعلية</h2>
            <p className="text-[#8A8F99] text-sm sm:text-base">
              صممت لوحة التحكم لتمنحك أقصى درجات الشفافية والتحكم في إحصائياتك وسحوباتك بكل سهولة.
            </p>
          </div>

          {/* Interactive Dashboard Frame Mockup */}
          <div className="bg-[#0B0B0F] rounded-3xl border border-white/10 shadow-2xl overflow-hidden">
            
            {/* Top Bar Navigation of Dashboard */}
            <div className="p-4 bg-[#070709] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#8A8F99]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#D4D7DE]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#C9A24B]" />
                <span className="text-xs font-extrabold text-[#D4D7DE] mr-2">
                  {isLoggedIn ? 'GoldPulse Live Affiliate Hub' : 'GoldPulse Live Affiliate Hub (معاينة حاسبة الأرباح التقديرية)'}
                </span>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-2 bg-[#0B0B0F] p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => setDashTab('overview')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    dashTab === 'overview' ? 'bg-[#C9A24B] text-[#050506]' : 'text-[#8A8F99] hover:text-white'
                  }`}
                >
                  نظرة عامة
                </button>
                <button
                  onClick={() => setDashTab('payouts')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    dashTab === 'payouts' ? 'bg-[#C9A24B] text-[#050506]' : 'text-[#8A8F99] hover:text-white'
                  }`}
                >
                  السحوبات والمعاملات
                </button>
                <button
                  onClick={() => setDashTab('links')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    dashTab === 'links' ? 'bg-[#C9A24B] text-[#050506]' : 'text-[#8A8F99] hover:text-white'
                  }`}
                >
                  الروابط والكود
                </button>
              </div>
            </div>

            {/* Dashboard Body Content */}
            <div className="p-6 sm:p-8 space-y-8">
              
              {/* Referral Link Quick Bar */}
              <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0 w-full sm:w-auto">
                  <Share2 className="w-5 h-5 text-[#D4D7DE] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] text-[#8A8F99] block font-bold">
                      {isLoggedIn ? 'رابط الإحالة المباشر:' : 'معاينة حاسبة الأرباح التقديرية — رابط نموذجي (سجّل للحصول على رابطك):'}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#F5F6F8] dir-ltr block truncate">
                      {activeRefLink}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/40 text-[#D4D7DE] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
                  </button>

                  <button
                    onClick={handleCopyCode}
                    className="px-3 py-2 rounded-xl bg-[#17171D] hover:bg-[#22222A] text-[#F5F6F8] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer border border-white/15"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> : <Copy className="w-3.5 h-3.5 text-[#8A8F99]" />}
                    <span>Code: {activeRefCode}</span>
                  </button>

                  <button
                    onClick={() => setShowQrModal(!showQrModal)}
                    className="p-2 rounded-xl bg-[#17171D] hover:bg-[#22222A] text-[#F5F6F8] border border-white/15 transition cursor-pointer"
                    title="عرض QR Code"
                  >
                    <QrCode className="w-4 h-4 text-[#D4D7DE]" />
                  </button>
                </div>
              </div>

              {/* Modal QR Code Popup if toggled */}
              {showQrModal && (
                <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 flex items-center justify-between gap-4 animate-fadeIn">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-white p-2 rounded-xl flex items-center justify-center">
                      <QrCode className="w-12 h-12 text-[#050506]" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-white block">كود QR الخاص بحسابك</span>
                      <span className="text-[11px] text-[#8A8F99]">يمكنك مشاركته في منشوراتك على إنستجرام وتليجرام</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowQrModal(false)}
                    className="px-3 py-1.5 text-xs bg-[#17171D] text-[#D4D7DE] rounded-lg hover:text-white border border-white/10"
                  >
                    إغلاق
                  </button>
                </div>
              )}

              {/* Tab 1: Overview */}
              {dashTab === 'overview' && (
                <div className="space-y-6">
                  {/* Metric Cards Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-1">
                      <span className="text-[11px] text-[#8A8F99] font-bold block">إجمالي النقرات</span>
                      <span className="text-2xl font-black text-[#F5F6F8] font-mono">
                        {isLoggedIn ? Number(stats?.totalClicks ?? 0).toLocaleString('en-US') : '1,420'}
                      </span>
                      <span className="text-[10px] text-[#B0B5BF] block font-bold">
                        {isLoggedIn ? 'إحصائيات حسابك المباشرة' : 'نموذج تقديري للمعاينة'}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-1">
                      <span className="text-[11px] text-[#8A8F99] font-bold block">إجمالي التسجيلات</span>
                      <span className="text-2xl font-black text-[#F5F6F8] font-mono">
                        {isLoggedIn ? Number(stats?.totalRegistrations ?? 0).toLocaleString('en-US') : '380'}
                      </span>
                      <span className="text-[10px] text-[#B0B5BF] block font-bold">
                        {isLoggedIn ? 'المسجلون عبر رابطك' : 'نسبة تحويل نموذجية 26.7%'}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-1">
                      <span className="text-[11px] text-[#8A8F99] font-bold block">الأعضاء النشطون المجددون</span>
                      <span className="text-2xl font-black text-[#F5F6F8] font-mono">
                        {isLoggedIn ? `${Number(stats?.recurringRenewalsCount ?? stats?.newProSubscribersCount ?? 0)} عميل` : '124 عميل'}
                      </span>
                      <span className="text-[10px] text-[#8A8F99] block">تجديد شهري دائم</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#070709] border border-[#C9A24B]/35 space-y-1">
                      <span className="text-[11px] text-[#8A8F99] font-bold block">الرصيد المتاح للسحب</span>
                      <span className="text-2xl font-black text-[#F5F6F8] font-mono dir-ltr">
                        ${isLoggedIn ? Number(stats?.availableBalanceUsd ?? 0).toFixed(2) : '640.00'}
                      </span>
                      <span className="text-[10px] text-[#B0B5BF] block font-bold">
                        {isLoggedIn ? 'متاح في لوحة الشركاء' : 'مثال معاينة السحب'}
                      </span>
                    </div>
                  </div>

                  {/* Activity Summary & Top Referrals */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="p-5 rounded-2xl bg-[#070709] border border-white/10 space-y-4">
                      <h5 className="text-sm font-black text-white flex items-center gap-2">
                        <PieChart className="w-4 h-4 text-[#D4D7DE]" />
                        <span>مصادر الزيارات والتحويلات</span>
                      </h5>
                      <div className="space-y-3 text-xs">
                        <div>
                          <div className="flex justify-between text-[#D4D7DE] mb-1">
                            <span>قناة تليجرام (Telegram Channel)</span>
                            <span className="font-bold text-white">54%</span>
                          </div>
                          <div className="w-full h-2 bg-[#0B0B0F] rounded-full overflow-hidden">
                            <div className="h-full bg-[#C9A24B] w-[54%]" />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[#D4D7DE] mb-1">
                            <span>قناة يوتيوب (YouTube Videos)</span>
                            <span className="font-bold text-white">28%</span>
                          </div>
                          <div className="w-full h-2 bg-[#0B0B0F] rounded-full overflow-hidden">
                            <div className="h-full bg-[#DFBE6F] w-[28%]" />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[#D4D7DE] mb-1">
                            <span>وسائل التواصل (X / Instagram)</span>
                            <span className="font-bold text-white">18%</span>
                          </div>
                          <div className="w-full h-2 bg-[#0B0B0F] rounded-full overflow-hidden">
                            <div className="h-full bg-[#D4D7DE] w-[18%]" />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Recent Commissions */}
                    <div className="p-5 rounded-2xl bg-[#070709] border border-white/10 space-y-4">
                      <h5 className="text-sm font-black text-white flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#D4D7DE]" />
                        <span>آخر العمولات المضافة مؤخراً</span>
                      </h5>
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0B0F]">
                          <div>
                            <span className="font-bold text-white block">عميل جديد - باقة PRO</span>
                            <span className="text-[10px] text-[#8A8F99]">منذ 15 دقيقة</span>
                          </div>
                          <span className="font-black text-[#F5F6F8] font-mono dir-ltr">+$4.00</span>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0B0F]">
                          <div>
                            <span className="font-bold text-white block">تجديد شهري - باقة VIP</span>
                            <span className="text-[10px] text-[#8A8F99]">منذ ساعتين</span>
                          </div>
                          <span className="font-black text-[#F5F6F8] font-mono dir-ltr">+$5.00</span>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0B0F]">
                          <div>
                            <span className="font-bold text-white block">تجديد شهري - باقة PRO</span>
                            <span className="text-[10px] text-[#8A8F99]">منذ 5 ساعات</span>
                          </div>
                          <span className="font-black text-[#F5F6F8] font-mono dir-ltr">+$2.00</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Payouts */}
              {dashTab === 'payouts' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#070709] border border-white/10">
                    <div>
                      <span className="text-xs text-[#8A8F99] block font-bold">
                        {isLoggedIn ? 'الرصيد المتاح للسحب:' : 'معاينة حاسبة الأرباح التقديرية:'}
                      </span>
                      <span className="text-3xl font-black text-white font-mono dir-ltr">
                        ${isLoggedIn ? Number(stats?.availableBalanceUsd ?? 0).toFixed(2) : '640.00'}
                      </span>
                    </div>
                    <button
                      onClick={handleWithdrawOrDashboard}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#C9A24B] via-[#DFBE6F] to-[#8C6A22] text-[#050506] font-black text-xs shadow-md hover:brightness-110 transition cursor-pointer"
                    >
                      {isLoggedIn ? 'طلب سحب الأرباح الآن' : 'سجّل لبدء الربح والسحب'}
                    </button>
                  </div>

                  {/* Payout History Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-right">
                      <thead>
                        <tr className="border-b border-white/10 text-[#8A8F99] font-extrabold">
                          <th className="py-3 px-4">المبلغ</th>
                          <th className="py-3 px-4">طريقة السحب</th>
                          <th className="py-3 px-4">التاريخ</th>
                          <th className="py-3 px-4">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 text-[#D4D7DE]">
                        <tr>
                          <td className="py-3 px-4 font-mono font-black text-white dir-ltr">$450.00</td>
                          <td className="py-3 px-4">USDT (TRC20)</td>
                          <td className="py-3 px-4">2026-07-20</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] font-bold border border-[#C9A24B]/40">
                              مكتمل
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-mono font-black text-white dir-ltr">$320.00</td>
                          <td className="py-3 px-4">Bank Wire Transfer</td>
                          <td className="py-3 px-4">2026-06-15</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] font-bold border border-[#C9A24B]/40">
                              مكتمل
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-mono font-black text-white dir-ltr">$180.00</td>
                          <td className="py-3 px-4">USDT (BEP20)</td>
                          <td className="py-3 px-4">2026-05-28</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] font-bold border border-[#C9A24B]/40">
                              مكتمل
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 3: Marketing Links */}
              {dashTab === 'links' && (
                <div className="space-y-4">
                  <h5 className="text-sm font-black text-white">الأدوات والتصاميم التسويقية المتاحة</h5>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-2">
                      <FileText className="w-5 h-5 text-[#D4D7DE]" />
                      <h6 className="text-xs font-bold text-white">بنرات إعلانية للمواقع</h6>
                      <p className="text-[11px] text-[#8A8F99]">بنرات بمقاسات مختلفة جاهزة للتركيب فوراً</p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-2">
                      <MessageSquare className="w-5 h-5 text-[#D4D7DE]" />
                      <h6 className="text-xs font-bold text-white">قوالب منشورات تليجرام</h6>
                      <p className="text-[11px] text-[#8A8F99]">نصوص تسويقية جاهزة ومُجربة لجذب المشتركين</p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#070709] border border-white/10 space-y-2">
                      <Video className="w-5 h-5 text-[#D4D7DE]" />
                      <h6 className="text-xs font-bold text-white">مقاطع شورتس / ريلز</h6>
                      <p className="text-[11px] text-[#8A8F99]">فيديوهات قصيرة توضيحية لنتائج إشارات GoldPulse Live</p>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>

        </div>
      </section>

      {/* 7. MARKETERS FEATURES GRID (مميزات للمسوقين) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">أدوات متكاملة للشركاء</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">مميزات برنامج شركاء GoldPulse Live</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <Share2 className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">رابط إحالة خاص</h4>
              <p className="text-xs text-[#8A8F99]">رابط فريد يتتبع الزيارات والاشتراكات لمدة 90 يوماً متواصلة.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <QrCode className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">رمز QR مخصص</h4>
              <p className="text-xs text-[#8A8F99]">توليد تلقائي لكود QR جاهز للطباعة والمشاركة على المحتوى المصور.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <BarChart3 className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">إحصائيات مباشرة</h4>
              <p className="text-xs text-[#8A8F99]">تتبع حي ودقيق لكل ضغطة زر وتسجيل جديد بدقة عالية.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <FileText className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">تقارير شاملة</h4>
              <p className="text-xs text-[#8A8F99]">تقارير شهرية مفصلة بالأداء والأرباح المحققة ومصادر الإحالات.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <Users className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">دعم فني مخصص</h4>
              <p className="text-xs text-[#8A8F99]">فريق دعم متفرغ لمساعدتك في استراتيجيات التسويق وزيادة التحويلات.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <Wallet className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">سحب سريع مرن</h4>
              <p className="text-xs text-[#8A8F99]">خيارات سحب متعددة تبدأ من 30$ فقط بدون رسوم معالجة.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <MousePointerClick className="w-6 h-6 text-[#D4D7DE]" />
              <h4 className="text-base font-black text-white">تتبع النقرات</h4>
              <p className="text-xs text-[#8A8F99]">معرفة أي القنوات والمنشورات تحقق أعلى أداء وتفاعل لجمهورك.</p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3">
              <Zap className="w-6 h-6 text-[#B0B5BF]" />
              <h4 className="text-base font-black text-white">تحويلات وتنبيهات</h4>
              <p className="text-xs text-[#8A8F99]">تنبيهات فورية عند قيام أي عميل باشتراك جديد أو تجديد باقة.</p>
            </div>

          </div>
        </div>
      </section>

      {/* 8. WHO CAN JOIN? (من يمكنه المشاركة؟) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">الفئات المستهدفة</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">من يمكنه الانضمام لبرنامجنا؟</h2>
            <p className="text-[#8A8F99] text-sm sm:text-base">
              البرنامج مصمم ليتناسب مع كافة صناع المحتوى والمحللين وأصحاب المجتمعات في عالم المال والأعمال.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#B0B5BF] flex items-center justify-center">
                <Video className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">صناع محتوى يوتيوب</h4>
              <p className="text-xs text-[#8A8F99]">قنوات التداول والتحليل المالي والشروحات التعليمية.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <Send className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">قنوات تيليجرام</h4>
              <p className="text-xs text-[#8A8F99]">مجموعات التوصيات والإشارات والأخبار الاقتصادية.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <Facebook className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">مجموعات فيسبوك</h4>
              <p className="text-xs text-[#8A8F99]">مجتمعات المتداولين في الذهب والفوركس والأسهم.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <Instagram className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">تيك توك وإنستجرام</h4>
              <p className="text-xs text-[#8A8F99]">صناع الفيديوهات القصيرة والنصائح الاقتصادية.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <Globe className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">مدونون ومواقع أخبار</h4>
              <p className="text-xs text-[#8A8F99]">أصحاب المواقع والمقالات المالية والاقتصادية.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">خبراء ومحللون</h4>
              <p className="text-xs text-[#8A8F99]">المحللون الفنيون والأساسيون ذوي المتابعين.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">مدربو التداول</h4>
              <p className="text-xs text-[#8A8F99]">المدربون وأصحاب الأكاديميات المالية المستقلة.</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 text-center space-y-3 hover:border-[#C9A24B]/50 transition">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center">
                <Coins className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-white">جميع المتداولين</h4>
              <p className="text-xs text-[#8A8F99]">أي شخص يرغب في ترشيح منصة نبض الذهب مباشر لأصدقائه.</p>
            </div>

          </div>
        </div>
      </section>

      {/* 9. FAQ ACCORDION (أسئلة شائعة) */}
      <section className="py-20 bg-[#070709] relative border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center space-y-4 mb-16">
            <span className="text-xs font-bold text-[#D4D7DE] uppercase tracking-wider">الإجابات المباشرة</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white">الأسئلة الشائعة عن البرنامج</h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={index}
                  className="rounded-2xl bg-[#0B0B0F] border border-white/10 overflow-hidden transition"
                >
                  <button
                    onClick={() => toggleFaq(index)}
                    className="w-full p-5 text-right font-black text-sm sm:text-base text-white flex items-center justify-between gap-4 cursor-pointer hover:text-[#D4D7DE]"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#D4D7DE] shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#8A8F99] shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-0 text-xs sm:text-sm text-[#D4D7DE] leading-relaxed border-t border-white/10">
                      <p className="pt-3">{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <InContentNativeAd
          slotKey="page:affiliate:slot-2"
          placement="content-slot-2"
          variant="native-card"
          nativeVariant="native_banner"
          priority={6}
        />
      </div>

      {/* 10. FINAL CTA SECTION */}
      <section className="py-20 bg-gradient-to-b from-[#070709] via-[#0B0B0F] to-[#070709] relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#C9A24B]/10 rounded-full blur-[160px] pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-8">
          
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-xs font-black">
            <Award className="w-3.5 h-3.5 text-[#D4D7DE]" />
            <span>ابدأ خطوتك الأولى اليوم</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-white leading-tight max-w-3xl mx-auto">
            ابدأ بناء دخل شهري مستمر مع منصة <span className="text-white">GoldPulse Live</span>
          </h2>

          <p className="text-[#D4D7DE] text-sm sm:text-lg max-w-2xl mx-auto">
            انضم إلى المئات من المسوقين الناجحين، واحصل على عمولات متكررة وسحب سريع بكل سهولة وبدون أي رسوم.
          </p>

          <div className="pt-4">
            <button
              onClick={handleWithdrawOrDashboard}
              className="px-10 py-5 rounded-2xl bg-gradient-to-r from-[#C9A24B] via-[#DFBE6F] to-[#8C6A22] hover:brightness-110 active:scale-[0.98] text-[#050506] font-black text-lg shadow-2xl shadow-[#C9A24B]/25 transition-all duration-200 inline-flex items-center gap-3 cursor-pointer group"
            >
              <Zap className="w-5 h-5 fill-[#050506] text-[#050506] group-hover:scale-110 transition-transform" />
              <span>انضم لبرنامج التسويق بالعمولة الآن</span>
            </button>
          </div>

          <p className="text-xs text-[#8A8F99]">لا يتطلب أي بطاقة إئتمان أو دفع مسبق • انضمام مجاني فورى</p>

        </div>
      </section>

    </div>
  );
};
