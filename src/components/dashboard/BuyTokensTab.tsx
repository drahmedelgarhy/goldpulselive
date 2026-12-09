import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Coins,
  Zap,
  CheckCircle2,
  ShieldCheck,
  Cpu,
  CreditCard,
  History,
  Check,
  Award,
  Lock,
  Clock,
  Star,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Sparkles,
  HelpCircle,
  ArrowUpLeft,
  ArrowUpRight,
  Wallet,
  Layers,
  Shield,
  Crown,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { UserProfile } from '../../types/dashboard';
import { chartAnalystService } from '../../services/chartAnalystService';
import { paymentService } from '../../services/paymentService';
import { authService } from '../../services/authService';
import {
  AICreditPackage,
  UserAnalystUsage,
  CreditTransactionRecord,
} from '../../types/chartAnalyst';
import { PaymentItem } from '../../types/payment';
import { CheckoutModal } from '../payments/CheckoutModal';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';

interface BuyTokensTabProps {
  user?: UserProfile | null;
  onNavigateTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onSubscribePlan?: (item: PaymentItem) => void;
  isModal?: boolean;
}

interface PackageMeta extends AICreditPackage {
  tierBadgeAr: string;
  tierBadgeEn: string;
  savingsNoteAr?: string;
  savingsNoteEn?: string;
  featuresAr: string[];
  featuresEn: string[];
  highlight?: 'gold' | 'royal' | 'standard';
}

const OFFICIAL_PACKAGES: PackageMeta[] = [
  {
    id: 'starter',
    nameAr: 'Starter',
    nameEn: 'Starter',
    credits: 20,
    priceUsd: 4.99,
    isPopular: false,
    isEnabled: true,
    color: '#8A8F99',
    descriptionAr: 'للتجربة العملية وبداية تحليل الذهب والأسواق',
    descriptionEn: 'Ideal entry pack for live gold & FX chart checks',
    tierBadgeAr: 'البداية',
    tierBadgeEn: 'Entry',
    featuresAr: [
      '20 تحليل شارت كامل بالذكاء الاصطناعي',
      'رصيد لا تنتهي صلاحيته أبدًا',
      'إضافة فورية بعد تأكيد الدفع من الخادم',
      '0 خصم عند عدم وضوح الصورة',
    ],
    featuresEn: [
      '20 full AI technical chart reports',
      'Tokens never expire',
      'Instant server-verified delivery',
      '0 tokens deducted on unreadable charts',
    ],
    highlight: 'standard',
  },
  {
    id: 'basic',
    nameAr: 'Basic',
    nameEn: 'Basic',
    credits: 60,
    priceUsd: 9.99,
    isPopular: false,
    isEnabled: true,
    color: '#B0B5BF',
    descriptionAr: 'للمتداول اليومي ومتابعة فرص السوق باستمرار',
    descriptionEn: 'Built for active daily gold & currency traders',
    tierBadgeAr: 'توفير 32%',
    tierBadgeEn: 'Save 32%',
    savingsNoteAr: '$0.17 / تحليل',
    savingsNoteEn: '$0.17 / analysis',
    featuresAr: [
      '60 تحليل شارت احترافي بالذكاء الاصطناعي',
      'توفير 32% مقارنة بباقة البداية',
      'حفظ تلقائي لسجل التحليلات والتقارير',
      'يدعم XAU/USD والعملات والكريبتو',
    ],
    featuresEn: [
      '60 institutional AI chart analyses',
      '32% lower cost per analysis vs Starter',
      'Saved personal analysis history',
      'Gold XAU/USD, Silver, FX & Crypto',
    ],
    highlight: 'standard',
  },
  {
    id: 'gold',
    nameAr: 'Gold',
    nameEn: 'Gold',
    credits: 150,
    priceUsd: 19.99,
    isPopular: true,
    isEnabled: true,
    color: '#C9A24B',
    descriptionAr: 'أفضل توازن بين السعر وعدد التوكنز والأكثر اختيارًا',
    descriptionEn: 'Best value balance — most popular among traders',
    tierBadgeAr: 'الأكثر اختيارًا',
    tierBadgeEn: 'Most Popular',
    savingsNoteAr: '$0.13 / تحليل',
    savingsNoteEn: '$0.13 / analysis',
    featuresAr: [
      '150 تحليل شارت شامل بالذكاء الاصطناعي',
      'توفير 48% لكل تحليل مقارنة بالبداية',
      'تقارير SMC ومناطق السيولة والوقف والأهداف',
      'تصدير التقارير ومشاركة الشارت المرسوم',
    ],
    featuresEn: [
      '150 full AI chart & SMC analyses',
      '48% savings per analysis vs Starter',
      'Entries, targets, stop-loss & R:R checks',
      'Annotated chart export & history sync',
    ],
    highlight: 'gold',
  },
  {
    id: 'vip',
    nameAr: 'VIP',
    nameEn: 'VIP',
    credits: 500,
    priceUsd: 49.99,
    isPopular: false,
    isEnabled: true,
    color: '#D4D7DE',
    descriptionAr: 'للمحللين المحترفين ومكاتب التداول النشطة يوميًا',
    descriptionEn: 'Designed for full-time analysts & pro desks',
    tierBadgeAr: 'VIP محترف',
    tierBadgeEn: 'Pro Desk',
    savingsNoteAr: '$0.10 / تحليل',
    savingsNoteEn: '$0.10 / analysis',
    featuresAr: [
      '500 تحليل شارت متقدم بدون انتهاء صلاحية',
      'تكلفة $0.10 فقط لكل تحليل احترافي',
      'متابعة متعددة الأطر الزمنية (M15–D1)',
      'أولوية معالجة وسجل معاملات موثق',
    ],
    featuresEn: [
      '500 non-expiring institutional analyses',
      'Only $0.10 per full chart analysis',
      'Multi-timeframe workflow (M15–D1)',
      'Verified wallet ledger & priority queue',
    ],
    highlight: 'standard',
  },
  {
    id: 'royal',
    nameAr: 'Royal VIP',
    nameEn: 'Royal VIP',
    credits: 4000,
    priceUsd: 299.99,
    isPopular: false,
    isEnabled: true,
    color: '#C9A24B',
    descriptionAr: 'للمؤسسات والفرق والمحافظ ذات الحجم الكبير',
    descriptionEn: 'Executive allocation for institutions & teams',
    tierBadgeAr: 'أعلى قيمة · توفير 70%',
    tierBadgeEn: 'Best Value · 70% Off',
    savingsNoteAr: '$0.075 / تحليل',
    savingsNoteEn: '$0.075 / analysis',
      featuresAr: [
      '4,000 توكن تحليل ذكي بأقل سعر للوحدة',
      'تكلفة $0.075 فقط لكل تحليل كامل',
      'مناسب لشركات الصاغة والفرق والمحافظ',
      'شحن فوري موثق من الخادم بعد تأكيد الدفع',
    ],
    featuresEn: [
      '4,000 AI tokens at the lowest unit rate',
      'Only $0.075 per full chart analysis',
      'Built for teams, bullion desks & funds',
      'Instant server-verified wallet top-up',
    ],
    highlight: 'royal',
  },
];

export const BuyTokensTab: React.FC<BuyTokensTabProps> = ({
  user: propUser,
  onNavigateTab,
  onOpenAuth,
  onSubscribePlan,
  isModal,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const ArrowIcon = isAr ? ArrowUpLeft : ArrowUpRight;

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(
    () => propUser || authService.getCurrentUser()
  );
  const isLoggedIn = Boolean(
    currentUser &&
      currentUser.id &&
      currentUser.id !== 'usr_guest' &&
      currentUser.email !== 'guest@goldpulselive.com'
  );

  const [usage, setUsage] = useState<UserAnalystUsage>(() => chartAnalystService.getUserUsage());
  const [transactions, setTransactions] = useState<CreditTransactionRecord[]>(() =>
    chartAnalystService.getWalletTransactions()
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'topup' | 'usage'>('all');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [selectedPaymentItem, setSelectedPaymentItem] = useState<PaymentItem | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastKind, setToastKind] = useState<'success' | 'pending' | 'error'>('success');
  const isAndroidPlayApp = googlePlayBillingService.isAndroidNativeApp();
  const [playBusyPkgId, setPlayBusyPkgId] = useState<string | null>(null);
  const [isRestoringPlay, setIsRestoringPlay] = useState(false);
  const [showPaymentHelpPanel, setShowPaymentHelpPanel] = useState(false);
  const [, setPlayCatalogTick] = useState(0);

  const packagesRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  const syncFromServer = async () => {
    const activeUser = propUser || authService.getCurrentUser();
    setCurrentUser(activeUser);
    if (!activeUser?.id || activeUser.id === 'usr_guest') {
      setUsage(chartAnalystService.getUserUsage());
      setTransactions([]);
      return;
    }

    setIsRefreshing(true);
    try {
      await chartAnalystService.refreshUserTokenBalance(activeUser.id, activeUser.email);
      setUsage(chartAnalystService.getUserUsage());
      setTransactions(chartAnalystService.getWalletTransactions());
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void syncFromServer();

    const onLocalUpdate = () => {
      setCurrentUser(propUser || authService.getCurrentUser());
      setUsage(chartAnalystService.getUserUsage());
      setTransactions(chartAnalystService.getWalletTransactions());
    };
    const unsubChart = chartAnalystService.subscribe(onLocalUpdate);
    const unsubPay = paymentService.subscribe(onLocalUpdate);
    const unsubAuth = authService.subscribe(() => {
      void syncFromServer();
    });
    let unsubPlay: (() => void) | undefined;
    const onPlaySettlement = (ev: Event) => {
      const outcome = (ev as CustomEvent)?.detail;
      if (outcome?.messageAr || outcome?.messageEn) {
        setToastKind(outcome.ok ? 'success' : outcome.status === 'pending' ? 'pending' : 'error');
        setToastMessage(isAr ? outcome.messageAr : outcome.messageEn);
        setTimeout(() => setToastMessage(null), 8500);
      }
      void syncFromServer();
    };
    if (isAndroidPlayApp) {
      void googlePlayBillingService.fetchCatalogAndStorePrices().then(() => {
        setPlayCatalogTick((t) => t + 1);
      });
      unsubPlay = googlePlayBillingService.subscribe(() => setPlayCatalogTick((t) => t + 1));
      window.addEventListener('gp-billing-settlement', onPlaySettlement);
    }

    return () => {
      unsubChart();
      unsubPay();
      unsubAuth();
      unsubPlay?.();
      if (isAndroidPlayApp) {
        window.removeEventListener('gp-billing-settlement', onPlaySettlement);
      }
    };
  }, [propUser?.id, propUser?.email]);

  const scrollToPackages = () => {
    packagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToHistory = () => {
    historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBuyPackage = (pkg: PackageMeta) => {
    const item: PaymentItem = {
      id: pkg.id,
      type: 'ai_tokens',
      nameAr: `باقة توكنز الذكاء الاصطناعي (${pkg.nameAr}) - ${pkg.credits.toLocaleString('en-US')} توكن`,
      nameEn: `AI Tokens Package (${pkg.nameEn}) - ${pkg.credits.toLocaleString('en-US')} Tokens`,
      amountUsd: Number(pkg.priceUsd.toFixed(2)),
      tokensAmount: pkg.credits,
    };

    const activeUser = authService.getCurrentUser();
    if (!activeUser || activeUser.id === 'usr_guest' || activeUser.email === 'guest@goldpulselive.com') {
      if (onSubscribePlan) {
        onSubscribePlan(item);
      } else if (onOpenAuth) {
        onOpenAuth('login');
      } else if (onNavigateTab) {
        onNavigateTab('auth');
      }
      return;
    }

    if (isAndroidPlayApp) {
      setPlayBusyPkgId(pkg.id);
      void googlePlayBillingService
        .purchaseTokens(pkg.id)
        .then(async (outcome) => {
          setToastKind(outcome.ok ? 'success' : outcome.status === 'pending' ? 'pending' : 'error');
          setToastMessage(isAr ? outcome.messageAr : outcome.messageEn);
          setTimeout(() => setToastMessage(null), 8500);
          if (!outcome.ok && outcome.status !== 'cancelled') {
            setShowPaymentHelpPanel(true);
          }
          if (outcome.ok) {
            await syncFromServer();
          }
        })
        .finally(() => {
          setPlayBusyPkgId(null);
        });
      return;
    }

    setSelectedPaymentItem(item);
    setIsCheckoutOpen(true);
  };

  const handleRestorePlayPurchases = async () => {
    if (!isAndroidPlayApp || isRestoringPlay) return;
    setIsRestoringPlay(true);
    try {
      const res = await googlePlayBillingService.restorePurchases();
      setToastKind(res.ok ? 'success' : 'error');
      setToastMessage(isAr ? res.messageAr : res.messageEn);
      setTimeout(() => setToastMessage(null), 8500);
      await syncFromServer();
    } finally {
      setIsRestoringPlay(false);
    }
  };

  const handlePaymentSuccess = async () => {
    setIsCheckoutOpen(false);
    setSelectedPaymentItem(null);
    setToastKind('success');
    setToastMessage(
      isAr
        ? 'تم تأكيد الدفع من الخادم وتحديث رصيد AI Tokens بنجاح!'
        : 'Server payment verified and your AI Tokens balance has been updated!'
    );
    setTimeout(() => setToastMessage(null), 8500);
    await syncFromServer();
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const isCredit =
        tx.reason === 'PURCHASE' ||
        tx.reason === 'REFUND' ||
        tx.reason === 'WELCOME_GIFT' ||
        tx.reason === 'ADMIN_ACTION' ||
        tx.reason === 'MANUAL_ADJUSTMENT' ||
        (tx.creditsAdded || 0) > 0;
      if (historyFilter === 'topup') return isCredit;
      if (historyFilter === 'usage') return !isCredit;
      return true;
    });
  }, [transactions, historyFilter]);

  const howItWorks = isAr
    ? [
        {
          step: '01',
          icon: <Layers className="w-5 h-5 text-[#C9A24B]" />,
          title: 'اختر باقة التوكنز المناسبة',
          desc: '5 باقات رسمية واضحة تبدأ من $4.99 بدون اشتراك إلزامي أو تجديد تلقائي.',
        },
        {
          step: '02',
          icon: <CreditCard className="w-5 h-5 text-[#C9A24B]" />,
          title: isAndroidPlayApp ? 'ادفع بأمان عبر Google Play' : 'ادفع بأمان عبر Kashier أو PayPal',
          desc: isAndroidPlayApp
            ? 'يُعتمد الشحن حصريًا بعد مصادقة الخادم على إيصال Google Play الرسمي ومنع تكرار العمليات.'
            : 'يُعتمد الشحن حصريًا بعد تأكيد الخادم عبر توقيع Webhook موثق والتحقق من المبلغ.',
        },
        {
          step: '03',
          icon: <Cpu className="w-5 h-5 text-[#C9A24B]" />,
          title: 'استخدم رصيدك في تحليل الشارت فورًا',
          desc: '1 توكن = 1 تحليل كامل مع مناطق الدخول والأهداف ووقف الخسارة وتقييم R:R.',
        },
      ]
    : [
        {
          step: '01',
          icon: <Layers className="w-5 h-5 text-[#C9A24B]" />,
          title: 'Pick Your Token Package',
          desc: '5 transparent one-time packages starting at $4.99 — no recurring commitment.',
        },
        {
          step: '02',
          icon: <CreditCard className="w-5 h-5 text-[#C9A24B]" />,
          title: isAndroidPlayApp ? 'Pay Securely via Google Play' : 'Pay Securely via PayPal or Kashier',
          desc: isAndroidPlayApp
            ? 'Tokens are credited strictly after official server-side Google Play receipt verification.'
            : 'Tokens are credited strictly after verified server webhook/capture confirmation.',
        },
        {
          step: '03',
          icon: <Cpu className="w-5 h-5 text-[#C9A24B]" />,
          title: 'Analyze Charts Instantly',
          desc: '1 Token = 1 institutional report with entry zones, targets, stop-loss & risk ratio.',
        },
      ];

  const faqs = isAr
    ? [
        {
          q: 'ما هو الـ AI Token وكيف يُستخدم في GoldPulse Live؟',
          a: 'الـ AI Token هو رصيد تشغيل أداة تحليل الشارت بالذكاء الاصطناعي. كل تحليل ناجح لشارت واحد يخصم 1 توكن فقط، ويمنحك تقريرًا فنيًا مفصلًا يشمل الاتجاه، مناطق الدعم والمقاومة، نقاط الدخول المقترحة، الأهداف، ووقف الخسارة.',
        },
        {
          q: 'هل تنتهي صلاحية التوكنز بعد الشراء؟',
          a: 'لا، التوكنز المشحونة في محفظتك لا تنتهي صلاحيتها أبدًا ويمكنك استخدامها في أي وقت سواء من الموقع على الكمبيوتر أو من تطبيق الموبايل بنفس الحساب.',
        },
        {
          q: 'ماذا يحدث إذا رفعت صورة غير واضحة أو تعذر التحليل؟',
          a: 'لا يتم خصم أي توكنز (0 خصم). النظام يخصم التوكن فقط بعد اكتمال التحليل بنجاح وإصدار التقرير الفني.',
        },
        {
          q: 'كيف يتم تأمين عمليات الدفع وشحن التوكنز؟',
          a: 'يتم الدفع عبر بوابات PayPal وKashier المعتمدة، ولا يُضاف أي رصيد من واجهة المتصفح نهائيًا؛ بل يتحقق الخادم أولًا من توقيع Webhook أو تأكيد العملية الرسمي وقيمة الطلب والعملة وملكية الحساب مع حماية Idempotency ضد التكرار.',
        },
        {
          q: 'هل أحصل على توكنز مجانية لتجربة النظام قبل الشراء؟',
          a: 'نعم، يحصل كل حساب جديد على 5 توكنز ترحيبية مجانية (غير متجددة) لتجربة محلل الشارت بالذكاء الاصطناعي قبل شحن أي باقة.',
        },
        {
          q: 'هل يمكنني متابعة سجل الشحن والخصم بالتفصيل؟',
          a: 'نعم، في أسفل هذه الصفحة يظهر سجل المحفظة المباشر من الخادم لكل عملية شحن أو هدية أو استخدام مع الرصيد قبل وبعد كل عملية.',
        },
      ]
    : [
        {
          q: 'What is an AI Token and how does it work?',
          a: 'AI Tokens power GoldPulse Live’s AI Chart Analyzer. Each completed chart analysis consumes exactly 1 Token and generates a full technical report including market structure, key levels, entry zones, targets, and stop-loss.',
        },
        {
          q: 'Do purchased AI Tokens expire?',
          a: 'No. Your token balance never expires and syncs automatically across web desktop, mobile web, and the GoldPulse Live Android app on your account.',
        },
        {
          q: 'What happens if my chart screenshot is unclear or fails?',
          a: 'Zero tokens are deducted. Tokens are only charged by the server after a successful technical report is generated.',
        },
        {
          q: 'How are payments and token top-ups secured?',
          a: 'Payments process through official PayPal and Kashier gateways. The browser never credits tokens directly — only verified server-side webhook signatures and order captures matching amount, currency, ownership, and idempotency keys can credit your wallet.',
        },
        {
          q: 'Can I test the analyzer before purchasing a package?',
          a: 'Yes. Every newly registered account automatically receives 5 free welcome tokens to experience real AI chart reports first.',
        },
        {
          q: 'Where can I audit my top-ups and usage history?',
          a: 'Your live server-synced wallet ledger is displayed below with full timestamps, token deltas, and before/after balances.',
        },
      ];

  const getReasonBadge = (tx: CreditTransactionRecord) => {
    const isPurchase = tx.reason === 'PURCHASE';
    const isRefund = tx.reason === 'REFUND';
    const isGiftOrAdmin =
      tx.reason === 'WELCOME_GIFT' ||
      tx.reason === 'ADMIN_ACTION' ||
      tx.reason === 'MANUAL_ADJUSTMENT';

    if (isPurchase) {
      return {
        label: isAr ? 'شحن موثق' : 'Verified Top-Up',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      };
    }
    if (isRefund) {
      return {
        label: isAr ? 'استرداد' : 'Refund',
        cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      };
    }
    if (isGiftOrAdmin) {
      return {
        label: isAr ? 'هدية / إضافة' : 'Gift / Credit',
        cls: 'bg-[#C9A24B]/15 text-[#9A721C] dark:text-[#DFBE6F] border-[#C9A24B]/35',
      };
    }
    return {
      label: isAr ? 'تحليل شارت' : 'Chart Analysis',
      cls: 'bg-[#17171D] text-[#D4D7DE] border-white/15',
    };
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`${isModal ? 'space-y-6' : 'space-y-8 sm:space-y-10 pb-8'} max-w-[1400px] mx-auto`}
    >
      {/* Floating Viewport Purchase Outcome Toast (Always Visible on Mobile & Android) */}
      {toastMessage && (
        <div
          role="alert"
          data-testid="play-billing-toast"
          className={`fixed bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:end-6 sm:max-w-md z-[85] rounded-2xl bg-[#111115]/98 backdrop-blur-xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.9)] flex items-start justify-between gap-3 border ${
            toastKind === 'success'
              ? 'border-emerald-500/60'
              : toastKind === 'pending'
                ? 'border-[#C9A24B]/70'
                : 'border-rose-500/60'
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm font-black text-[#F5F6F8] leading-relaxed">
            {toastKind === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Clock className={`w-5 h-5 shrink-0 mt-0.5 ${toastKind === 'pending' ? 'text-[#C9A24B]' : 'text-rose-400'}`} />
            )}
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-xs font-bold text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer shrink-0"
          >
            {isAr ? 'إغلاق' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* ============================================================
          1. LANDING HERO + LIVE WALLET BALANCE CARD
         ============================================================ */}
      <section className="goldprice-panel rounded-3xl p-5 sm:p-7 lg:p-9 border border-[#C9A24B]/30 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full bg-[#C9A24B]/12 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Hero Value Copy */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-xs font-extrabold text-[#C9A24B]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'نظام توكنز الذكاء الاصطناعي · GoldPulse Live AI Tokens' : 'GoldPulse Live AI Tokens · Pay-As-You-Analyze'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#F5F6F8] leading-tight">
              {isAr
                ? 'اشحن رصيد AI Tokens وحلّل شارت الذهب والأسواق بدقة مؤسسية'
                : 'Power Your Trading with Verified AI Chart Analysis Tokens'}
            </h1>

            <p className="text-sm sm:text-base text-[#C8CBD2] leading-relaxed max-w-2xl">
              {isAr
                ? 'نظام شحن مرن بدون اشتراك شهري إجباري — اشترِ التوكنز مرة واحدة واستخدمها وقتما تشاء لتحليل شارت الذهب XAU/USD والعملات والكريبتو بنقرة واحدة، مع حماية كاملة للدفع وتأكيد فوري من الخادم.'
                : 'Flexible one-time credits with zero forced renewals. Buy once, analyze Gold (XAU/USD), FX, and Crypto charts anytime with server-verified PayPal & Kashier checkout.'}
            </p>

            {/* Key Value Pills (100% Light+Dark safe surfaces) */}
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                {
                  icon: <Zap className="w-3.5 h-3.5 text-[#C9A24B]" />,
                  label: isAr ? '1 توكن = 1 تحليل كامل' : '1 Token = 1 Full Analysis',
                },
                {
                  icon: <Clock className="w-3.5 h-3.5 text-[#C9A24B]" />,
                  label: isAr ? 'لا تنتهي الصلاحية أبدًا' : 'Never Expire',
                },
                {
                  icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />,
                  label: isAr ? 'شحن فوري بتأكيد الخادم' : 'Server-Verified Credit',
                },
                {
                  icon: <Lock className="w-3.5 h-3.5 text-[#C9A24B]" />,
                  label: isAndroidPlayApp ? 'Google Play Billing' : 'PayPal & Kashier',
                },
              ].map((pill, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#D4D7DE]"
                >
                  {pill.icon}
                  <span>{pill.label}</span>
                </span>
              ))}
            </div>

            {/* Hero CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={scrollToPackages}
                className="px-6 py-3 rounded-xl text-sm font-black text-[#070709] goldprice-btn-gold inline-flex items-center gap-2 cursor-pointer"
              >
                <Coins className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'اختر باقة الشحن الآن' : 'Explore 5 Token Packages'}</span>
              </button>

              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('chart-analyst')}
                  className="px-5 py-3 rounded-xl text-sm font-extrabold bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 hover:border-[#C9A24B]/50 inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <span>{isAr ? 'افتح محلل الشارت' : 'Open Chart Analyzer'}</span>
                  <ArrowIcon className="w-4 h-4 text-[#C9A24B]" />
                </button>
              )}
            </div>
          </div>

          {/* Live Wallet Summary Card (Crisp Light+Dark surface — NO unmapped dark opacity bg!) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#0B0B0E] border border-[#C9A24B]/40 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#111115] border border-[#C9A24B]/45 flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5 text-[#C9A24B]" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-[#F5F6F8]">
                      {isAr ? 'محفظة AI Tokens الخاصة بك' : 'Your AI Tokens Wallet'}
                    </h2>
                    <p className="text-[11px] text-[#8A8F99]">
                      {isLoggedIn
                        ? currentUser?.email
                        : isAr
                        ? 'سجّل الدخول لعرض رصيدك وسجل الشحن'
                        : 'Sign in to view live balance & ledger'}
                    </p>
                  </div>
                </div>

                {isLoggedIn && (
                  <button
                    type="button"
                    onClick={() => void syncFromServer()}
                    disabled={isRefreshing}
                    aria-label={isAr ? 'تحديث الرصيد من الخادم' : 'Refresh balance'}
                    className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/12 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#C9A24B]' : ''}`} />
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#8A8F99]">
                    {isAr ? 'الرصيد المتاح حاليًا' : 'Current Available Balance'}
                  </div>
                  <div className="text-3xl font-black font-mono text-[#F5F6F8] mt-1">
                    {isLoggedIn ? (
                      usage.hasUnlimitedCoins ? (
                        <span className="text-[#C9A24B]">∞</span>
                      ) : (
                        usage.creditsBalance.toLocaleString('en-US')
                      )
                    ) : (
                      '0'
                    )}
                    <span className="text-sm font-extrabold text-[#C9A24B] ms-1.5">
                      {isAr ? 'توكن' : 'Tokens'}
                    </span>
                  </div>
                </div>
                <div className="text-end">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#17171D] border border-[#C9A24B]/35 text-[#C9A24B]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {isAr ? 'متزامن مع الخادم' : 'Server Synced'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#111115] border border-white/10 p-3">
                  <div className="text-[11px] font-bold text-[#8A8F99]">
                    {isAr ? 'إجمالي التوكنز المشحونة' : 'Total Purchased'}
                  </div>
                  <div className="text-base font-black font-mono text-[#F5F6F8] mt-0.5">
                    {(isLoggedIn ? usage.totalCreditsPurchased || 0 : 0).toLocaleString('en-US')}
                  </div>
                </div>
                <div className="rounded-xl bg-[#111115] border border-white/10 p-3">
                  <div className="text-[11px] font-bold text-[#8A8F99]">
                    {isAr ? 'إجمالي التحليلات المستخدمة' : 'Total Used'}
                  </div>
                  <div className="text-base font-black font-mono text-[#F5F6F8] mt-0.5">
                    {(isLoggedIn ? usage.totalCreditsUsed || 0 : 0).toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              {!isLoggedIn ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-bold text-[#D4D7DE]">
                    {isAr ? 'جديد في GoldPulse Live؟ احصل على 5 توكنز مجانًا' : 'New? Get 5 welcome tokens free'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenAuth?.('register')}
                    className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#111115] hover:bg-[#17171D] text-[#C9A24B] border border-[#C9A24B]/50 cursor-pointer shrink-0"
                  >
                    {isAr ? 'إنشاء حساب' : 'Sign Up'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={scrollToHistory}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/10 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#C9A24B]" />
                  <span>
                    {isAr
                      ? `عرض سجل العمليات والشحن (${transactions.length})`
                      : `View Wallet & Top-Up History (${transactions.length})`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          2. HOW IT WORKS (3-STEP EXPLANATION)
         ============================================================ */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {howItWorks.map((item) => (
          <div
            key={item.step}
            className="goldprice-card rounded-2xl p-5 flex items-start gap-3.5"
          >
            <div className="w-11 h-11 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
              {item.icon}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-black font-mono text-[#C9A24B]">
                {isAr ? `الخطوة ${item.step}` : `STEP ${item.step}`}
              </div>
              <h3 className="text-sm font-black text-[#F5F6F8]">{item.title}</h3>
              <p className="text-xs text-[#8A8F99] leading-relaxed">{item.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* ============================================================
          3. THE 5 OFFICIAL AI TOKEN PACKAGES (BALANCED GRID)
         ============================================================ */}
      <section ref={packagesRef} id="ai-tokens-packages" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#C9A24B]">
              <Award className="w-4 h-4" />
              <span>{isAr ? 'باقات الشحن الرسمية المعتمدة' : 'Official Verified Token Packages'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
              {isAr ? 'اختر باقة AI Tokens المناسبة لاستخدامك' : 'Choose Your AI Tokens Package'}
            </h2>
            <p className="text-xs sm:text-sm text-[#8A8F99]">
              {isAr
                ? 'الأسعار الرسمية المعتمدة من الخادم مباشرة — كلما زادت الباقة انخفضت تكلفة التحليل الواحد حتى 70%.'
                : 'Canonical server-verified pricing — save up to 70% per analysis on larger allocations.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isAndroidPlayApp && isLoggedIn && (
              <button
                type="button"
                onClick={handleRestorePlayPurchases}
                disabled={isRestoringPlay}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/40 text-xs font-bold text-[#C9A24B] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRestoringPlay ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'استعادة المشتريات' : 'Restore Purchases'}</span>
              </button>
            )}
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#D4D7DE]">
              <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                {isAndroidPlayApp
                  ? isAr
                    ? 'دفع آمن عبر Google Play Billing'
                    : 'Secure Google Play In-App Billing'
                  : isAr
                    ? 'دفع آمن عبر PayPal أو Kashier (بالجنيه أو الدولار)'
                    : 'Secure PayPal (USD) & Kashier (EGP)'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-stretch">
          {OFFICIAL_PACKAGES.map((pkg) => {
            const isGold = pkg.highlight === 'gold';
            const isRoyal = pkg.highlight === 'royal';
            const perAnalysis = (pkg.priceUsd / pkg.credits).toFixed(pkg.credits >= 1000 ? 3 : 2);
            const features = isAr ? pkg.featuresAr : pkg.featuresEn;

            return (
              <div
                key={pkg.id}
                data-testid={`token-package-card-${pkg.id}`}
                className={`relative rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${
                  isGold
                    ? 'bg-[#0B0B0E] border-2 border-[#C9A24B] shadow-[0_12px_32px_rgba(201,162,75,0.16)]'
                    : isRoyal
                    ? 'bg-[#0B0B0E] border border-[#C9A24B]/60'
                    : 'bg-[#0B0B0E] border border-white/12 hover:border-[#C9A24B]/50'
                }`}
              >
                {/* Header & Badge */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${
                        isGold
                          ? 'goldprice-pill-active border-transparent'
                          : isRoyal
                          ? 'bg-[#17171D] text-[#C9A24B] border-[#C9A24B]/50'
                          : 'bg-[#111115] text-[#D4D7DE] border-white/12'
                      }`}
                    >
                      {isGold ? (
                        <Star className="w-3 h-3 shrink-0" />
                      ) : isRoyal ? (
                        <Crown className="w-3 h-3 shrink-0" />
                      ) : null}
                      <span>{isAr ? pkg.tierBadgeAr : pkg.tierBadgeEn}</span>
                    </span>

                    <span className="text-[11px] font-mono font-bold text-[#8A8F99]">
                      ${perAnalysis}/{isAr ? 'تحليل' : 'run'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-black text-[#F5F6F8]">
                      {isAr ? pkg.nameAr : pkg.nameEn}
                    </h3>
                    <p className="text-xs text-[#8A8F99] mt-1 leading-relaxed min-h-[34px]">
                      {isAr ? pkg.descriptionAr : pkg.descriptionEn}
                    </p>
                  </div>

                  {/* Token Allocation Box (100% Light+Dark mapped surface!) */}
                  <div className="rounded-xl bg-[#111115] border border-white/10 p-3.5 text-center space-y-1">
                    <div className="text-3xl font-black font-mono text-[#F5F6F8] leading-none">
                      {pkg.credits.toLocaleString('en-US')}
                    </div>
                    <div className="text-[11px] font-extrabold text-[#C9A24B] tracking-wide uppercase">
                      {isAr ? 'AI توكن تحليل' : 'AI TOKENS'}
                    </div>
                  </div>

                  {/* Price */}
                  {(() => {
                    const playFormatted = isAndroidPlayApp
                      ? googlePlayBillingService.getFormattedPriceForConsumable(pkg.id)
                      : null;
                    if (playFormatted) {
                      return (
                        <div className="flex items-baseline justify-center gap-1 pt-1">
                          <span className="text-2xl sm:text-3xl font-black font-mono text-[#F5F6F8]">
                            {playFormatted}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div className="flex items-baseline justify-center gap-1 pt-1">
                        <span className="text-sm font-extrabold text-[#8A8F99]">$</span>
                        <span className="text-3xl font-black font-mono text-[#F5F6F8]">
                          {pkg.priceUsd.toFixed(2)}
                        </span>
                        <span className="text-xs font-bold text-[#8A8F99]">USD</span>
                      </div>
                    );
                  })()}

                  {/* Features List */}
                  <ul className="space-y-2 pt-2 border-t border-white/10">
                    {features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#D4D7DE] leading-snug">
                        <Check className="w-3.5 h-3.5 text-[#C9A24B] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Buy CTA */}
                <button
                  type="button"
                  onClick={() => handleBuyPackage(pkg)}
                  disabled={playBusyPkgId === pkg.id}
                  data-testid={`buy-token-btn-${pkg.id}`}
                  className={`w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                    isGold || isRoyal
                      ? 'goldprice-btn-gold text-[#070709]'
                      : 'bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/45 hover:border-[#C9A24B]'
                  }`}
                >
                  {playBusyPkgId === pkg.id ? (
                    <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {playBusyPkgId === pkg.id
                      ? isAr
                        ? 'جاري الفتح...'
                        : 'Processing...'
                      : isAndroidPlayApp
                        ? isAr
                          ? 'شراء عبر Google Play'
                          : 'Buy via Google Play'
                        : isAr
                          ? 'شراء الباقة الآن'
                          : 'Buy Package Now'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Policy-Compliant Payment Troubleshooting & Support Bar (Google Play Policy Safe on Android; Web Help on Browser) */}
        <div
          data-testid="payment-help-section"
          className="rounded-2xl bg-[#0B0B0E] border border-[#C9A24B]/30 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <HelpCircle className="w-5 h-5 text-[#C9A24B] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs sm:text-sm font-black text-[#F5F6F8]">
                  {isAndroidPlayApp
                    ? isAr
                      ? 'واجهت مشكلة في الدفع أو لم يظهر رصيدك بعد الشراء؟'
                      : 'Having trouble with payment or missing purchased tokens?'
                    : isAr
                      ? 'واجهت مشكلة في الدفع؟ قم بزيارة مركز المساعدة على الموقع الإلكتروني'
                      : 'Having trouble paying? Visit our Website Help Center & Support'}
                </h3>
                <p className="text-[11px] sm:text-xs text-[#8A8F99] mt-0.5 leading-relaxed">
                  {isAndroidPlayApp
                    ? isAr
                      ? 'تتم معالجة جميع مشتريات التوكنز داخل تطبيق Android حصريًا عبر Google Play Billing. يمكنك استعادة المشتريات المعلقة فورًا أو مراجعة خطوات الحل.'
                      : 'All Android token purchases are processed securely via Google Play Billing. Restore pending purchases in one tap or view troubleshooting steps.'
                    : isAr
                      ? 'إذا تعذّر إتمام الدفع أو تأخر تأكيد البوابة، يمكنك فتح مركز المساعدة والدعم الفني على الموقع لمراجعة طلبك فورًا.'
                      : 'If your payment failed or is awaiting confirmation, visit our Help Center or contact support with your order ID.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAndroidPlayApp ? (
                <>
                  {isLoggedIn && (
                    <button
                      type="button"
                      onClick={handleRestorePlayPurchases}
                      disabled={isRestoringPlay}
                      data-testid="help-restore-play-btn"
                      className="px-3.5 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRestoringPlay ? 'animate-spin' : ''}`} />
                      <span>{isAr ? 'استعادة المشتريات الآن' : 'Restore Purchases'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPaymentHelpPanel((v) => !v)}
                    data-testid="toggle-payment-help-btn"
                    className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#F5F6F8] cursor-pointer"
                  >
                    {showPaymentHelpPanel
                      ? isAr
                        ? 'إخفاء خطوات الحل'
                        : 'Hide Steps'
                      : isAr
                        ? 'خطوات حل مشاكل الدفع'
                        : 'Troubleshooting Steps'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.('help-center')}
                    className="px-3.5 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black cursor-pointer"
                  >
                    {isAr ? 'مركز المساعدة على الموقع' : 'Website Help Center'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.('contact')}
                    className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#F5F6F8] cursor-pointer"
                  >
                    {isAr ? 'تواصل مع الدعم' : 'Contact Support'}
                  </button>
                </>
              )}
            </div>
          </div>

          {isAndroidPlayApp && showPaymentHelpPanel && (
            <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[#D4D7DE]">
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3 space-y-1">
                <div className="font-black text-[#C9A24B]">
                  {isAr ? '1. تحقق من حساب متجر Google Play' : '1. Check Google Play Account'}
                </div>
                <p className="text-[11px] text-[#8A8F99] leading-relaxed">
                  {isAr
                    ? 'تأكد من تسجيل الدخول في متجر Google Play وتفعيل وسيلة دفع صالحة في إعدادات المتجر.'
                    : 'Ensure you are signed into Google Play Store with an active payment method enabled.'}
                </p>
              </div>
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3 space-y-1">
                <div className="font-black text-[#C9A24B]">
                  {isAr ? '2. الدفعات المعلقة (Pending)' : '2. Pending Payments'}
                </div>
                <p className="text-[11px] text-[#8A8F99] leading-relaxed">
                  {isAr
                    ? 'في حال الدفع قيد المراجعة لدى Google Play، يُضاف الرصيد تلقائيًا فور تأكيد المتجر دون الحاجة لإعادة الشراء.'
                    : 'Pending Google Play payments credit automatically once Google confirms settlement.'}
                </p>
              </div>
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3 space-y-1 flex flex-col justify-between gap-2">
                <div>
                  <div className="font-black text-[#C9A24B]">
                    {isAr ? '3. الدعم الفني الرسمي' : '3. Technical Support'}
                  </div>
                  <p className="text-[11px] text-[#8A8F99] leading-relaxed">
                    {isAr
                      ? 'إذا استمرت المشكلة، أرسل رقم طلب Google Play (GPA.xxxx) لفريق الدعم الفني.'
                      : 'If the issue persists, share your Google Play Order ID (GPA.xxxx) with support.'}
                  </p>
                </div>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('support')}
                    className="self-start text-[11px] font-black text-[#C9A24B] hover:underline cursor-pointer"
                  >
                    {isAr ? 'فتح تذكرة دعم داخل التطبيق ←' : 'Open In-App Support Ticket →'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ============================================================
          4. WALLET TRANSACTIONS & TOP-UP LEDGER
         ============================================================ */}
      <section ref={historyRef} className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-[#C9A24B]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                {isAr ? 'سجل المحفظة وعمليات الشحن والاستخدام' : 'Wallet Top-Up & Usage Ledger'}
              </h2>
              <p className="text-xs text-[#8A8F99]">
                {isAr
                  ? 'سجل مباشر وموثق من الخادم لكل عملية شحن أو استخدام توكنز'
                  : 'Server-verified audit trail of every token credit and chart analysis'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                { id: 'topup', labelAr: 'الشحن والهدايا', labelEn: 'Top-Ups' },
                { id: 'usage', labelAr: 'الاستخدام', labelEn: 'Usage' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer border ${
                  historyFilter === tab.id
                    ? 'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]'
                    : 'bg-[#111115] text-[#8A8F99] border-white/10 hover:text-[#F5F6F8]'
                }`}
              >
                {isAr ? tab.labelAr : tab.labelEn}
              </button>
            ))}
          </div>
        </div>

        {!isLoggedIn ? (
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-6 text-center space-y-3">
            <Lock className="w-7 h-7 mx-auto text-[#C9A24B]" />
            <p className="text-sm font-bold text-[#F5F6F8]">
              {isAr
                ? 'سجّل الدخول لعرض سجل الشحن والعمليات الخاص بحسابك'
                : 'Sign in to inspect your personal top-up and analysis history'}
            </p>
            <button
              type="button"
              onClick={() => onOpenAuth?.('login')}
              className="px-5 py-2 rounded-xl text-xs font-black text-[#070709] goldprice-btn-gold cursor-pointer"
            >
              {isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-6 text-center space-y-2">
            <Coins className="w-7 h-7 mx-auto text-[#8A8F99]" />
            <p className="text-sm font-bold text-[#F5F6F8]">
              {isAr ? 'لا توجد عمليات في هذا التصنيف حتى الآن' : 'No wallet transactions in this filter yet'}
            </p>
            <p className="text-xs text-[#8A8F99]">
              {isAr
                ? 'ستظهر هنا فورًا كل عملية شحن توكنز أو تحليل شارت مكتمل.'
                : 'Every verified token top-up and completed chart analysis will appear here automatically.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-xs">
                <thead className="bg-[#111115] border-b border-white/10 text-[#8A8F99]">
                  <tr>
                    <th className="py-3 px-4 text-start font-extrabold">{isAr ? 'التاريخ' : 'Date'}</th>
                    <th className="py-3 px-4 text-start font-extrabold">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="py-3 px-4 text-start font-extrabold">{isAr ? 'الوصف' : 'Description'}</th>
                    <th className="py-3 px-4 text-start font-extrabold">{isAr ? 'التوكنز' : 'Tokens'}</th>
                    <th className="py-3 px-4 text-start font-extrabold">{isAr ? 'الرصيد (قبل → بعد)' : 'Balance'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 bg-[#0B0B0E]">
                  {filteredTransactions.slice(0, 25).map((tx) => {
                    const badge = getReasonBadge(tx);
                    const delta =
                      (tx.creditsAdded || 0) > 0
                        ? `+${tx.creditsAdded}`
                        : `-${tx.creditsUsed || 0}`;
                    const isPositive = (tx.creditsAdded || 0) > 0;
                    return (
                      <tr key={tx.id} className="hover:bg-white/[0.03] transition">
                        <td className="py-3 px-4 font-mono text-[#8A8F99] whitespace-nowrap">
                          {new Date(tx.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#F5F6F8] font-semibold max-w-sm">
                          {tx.descriptionAr}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono font-black whitespace-nowrap ${
                            isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#F5F6F8]'
                          }`}
                        >
                          {delta}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#D4D7DE] whitespace-nowrap">
                          {tx.creditsBefore} → <span className="font-black text-[#F5F6F8]">{tx.creditsRemaining}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-2.5">
              {filteredTransactions.slice(0, 20).map((tx) => {
                const badge = getReasonBadge(tx);
                const isPositive = (tx.creditsAdded || 0) > 0;
                const delta = isPositive ? `+${tx.creditsAdded}` : `-${tx.creditsUsed || 0}`;
                return (
                  <div
                    key={tx.id}
                    className="rounded-xl bg-[#111115] border border-white/10 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span
                        className={`font-mono text-sm font-black ${
                          isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#F5F6F8]'
                        }`}
                      >
                        {delta} {isAr ? 'توكن' : 'Tokens'}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#F5F6F8] leading-snug">{tx.descriptionAr}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-mono">
                      <span>
                        {new Date(tx.timestamp).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                      </span>
                      <span>
                        {tx.creditsBefore} → {tx.creditsRemaining}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* ============================================================
          5. FAQ ACCORDION SECTION
         ============================================================ */}
      {!isModal && (
        <section className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4 text-[#C9A24B]" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-[#F5F6F8]">
                {isAr ? 'الأسئلة الشائعة حول AI Tokens والشحن' : 'Frequently Asked Questions'}
              </h2>
              <p className="text-xs text-[#8A8F99]">
                {isAr
                  ? 'كل ما تحتاج معرفته حول الشحن الآمن، الصلاحية، وتكلفة تحليل الشارت'
                  : 'Clear answers about token pricing, payment verification, and usage'}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#0B0B0E] border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-start cursor-pointer hover:bg-white/[0.03] transition"
                  >
                    <span className="text-xs sm:text-sm font-black text-[#F5F6F8]">{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#C9A24B] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#8A8F99] shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-[#C8CBD2] leading-relaxed border-t border-white/8">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Checkout Modal */}
      {isCheckoutOpen && selectedPaymentItem && (
        <CheckoutModal
          isOpen={isCheckoutOpen}
          item={selectedPaymentItem}
          onClose={() => {
            setIsCheckoutOpen(false);
            setSelectedPaymentItem(null);
          }}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};
