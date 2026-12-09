import React, { useState, useEffect } from 'react';
import {
  Award,
  Gem,
  Zap,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  RefreshCw,
  Clock,
  HelpCircle,
  Check,
  FileText,
  Printer,
  MessageSquare,
  AlertTriangle
} from 'lucide-react';
import { SubscriptionDetail, UserProfile } from '../../types/dashboard';
import { subscriptionService, MEMBERSHIP_PLANS } from '../../services/subscriptionService';
import { paymentService } from '../../services/paymentService';
import { PaymentItem, InvoiceRecord, TransactionRecord } from '../../types/payment';
import { CheckoutModal } from '../payments/CheckoutModal';
import { InvoiceModal } from '../payments/InvoiceModal';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { openExternalUrlInCustomTab } from '../../services/capacitorRuntimeBridge';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';

interface SubscriptionTabProps {
  user: UserProfile;
  subscription: SubscriptionDetail;
  onSubscriptionUpdated: (sub: SubscriptionDetail) => void;
}

export const SubscriptionTab: React.FC<SubscriptionTabProps> = ({
  user,
  subscription,
  onSubscriptionUpdated,
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const [selectedPlanItem, setSelectedPlanItem] = useState<PaymentItem | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [messageKind, setMessageKind] = useState<'success' | 'pending' | 'error'>('success');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [userInvoices, setUserInvoices] = useState<InvoiceRecord[]>(() =>
    paymentService.getUserInvoices(user.id)
  );

  const [userTransactions, setUserTransactions] = useState<TransactionRecord[]>(() =>
    paymentService.getUserTransactions(user.id)
  );
  const [isTogglingAutoRenew, setIsTogglingAutoRenew] = useState(false);
  const [autoRenewState, setAutoRenewState] = useState<boolean>(
    Boolean(subscription?.autoRenew ?? subscription?.autoRenewal ?? false)
  );
  const isAndroidPlayApp = googlePlayBillingService.isAndroidNativeApp();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [playSubBusyId, setPlaySubBusyId] = useState<string | null>(null);
  const [isRestoringPlay, setIsRestoringPlay] = useState(false);
  const [playEntitlements, setPlayEntitlements] = useState(() =>
    googlePlayBillingService.getCachedEntitlements()
  );
  const [, setPlayPriceTick] = useState(0);

  useEffect(() => {
    setAutoRenewState(Boolean(subscription?.autoRenew ?? subscription?.autoRenewal ?? false));
  }, [subscription]);

  useEffect(() => {
    const reload = () => {
      setUserInvoices(paymentService.getUserInvoices(user.id));
      setUserTransactions(paymentService.getUserTransactions(user.id));
    };
    reload();
    const unsub = paymentService.subscribe(reload);
    // Sync authoritative live entitlements & subscription state from server on BOTH Web & Android
    void subscriptionService.fetchLiveSubscriptionFromServer(user.id).then((liveSub) => {
      if (liveSub) {
        onSubscriptionUpdated(liveSub);
      }
    });
    void googlePlayBillingService.refreshEntitlements().then((ent) => setPlayEntitlements(ent));
    const unsubPlay = googlePlayBillingService.subscribe(() => {
      setPlayEntitlements(googlePlayBillingService.getCachedEntitlements());
      setPlayPriceTick((t) => t + 1);
    });
    if (isAndroidPlayApp) {
      void googlePlayBillingService.fetchCatalogAndStorePrices().then(() => setPlayPriceTick((t) => t + 1));
    }
    return () => {
      unsub();
      unsubPlay();
    };
  }, [user.id]);

  const isFreePlan =
    !playEntitlements?.isPremium &&
    (!subscription ||
      subscription.planName === 'Free' ||
      subscription.price === 0 ||
      user.membershipPlan === 'Free');

  const handleSubscribePremium = async () => {
    if (isAndroidPlayApp) {
      if (playSubBusyId) return;
      setPlaySubBusyId('GoldPulse Live Premium');
      const preferEn = typeof document !== 'undefined' && document.documentElement?.lang === 'en';
      try {
        const res = await googlePlayBillingService.purchaseSubscription('GoldPulse Live Premium', 'monthly');
        setMessageKind(res.ok ? 'success' : res.status === 'pending' ? 'pending' : 'error');
        setSuccessMessage(preferEn ? res.messageEn : res.messageAr);
        setTimeout(() => setSuccessMessage(null), 8500);
        if (res.ok) {
          const liveSub = await subscriptionService.fetchLiveSubscriptionFromServer(user.id);
          onSubscriptionUpdated(liveSub);
        }
      } finally {
        setPlaySubBusyId(null);
      }
      return;
    }

    const item: PaymentItem = {
      id: 'plan_goldprice_premium_monthly',
      type: 'membership',
      nameAr: 'اشتراك GoldPulse Live Premium الشهري',
      nameEn: 'GoldPulse Live Premium (Monthly)',
      amountUsd: 2.99,
      planId: 'GoldPulse Live Premium',
    };
    setSelectedPlanItem(item);
    setIsCheckoutOpen(true);
  };

  const handleOpenCheckout = (planId: 'Gold Membership' | 'Royal Membership') => {
    if (isAndroidPlayApp) {
      setPlaySubBusyId(planId);
      const preferEn = typeof document !== 'undefined' && document.documentElement?.lang === 'en';
      void googlePlayBillingService
        .purchaseSubscription(planId, billingCycle)
        .then((res) => {
          setMessageKind(res.ok ? 'success' : res.status === 'pending' ? 'pending' : 'error');
          setSuccessMessage(preferEn ? res.messageEn : res.messageAr);
          setTimeout(() => setSuccessMessage(null), 8500);
          if (res.ok) {
            onSubscriptionUpdated(subscriptionService.getSubscriptionDetail(user.id));
          }
        })
        .finally(() => setPlaySubBusyId(null));
      return;
    }

    const plan = MEMBERSHIP_PLANS.find((p) => p.id === planId);
    if (!plan) return;

    const item: PaymentItem = {
      id: `plan_${plan.id}`,
      type: 'membership',
      nameAr: plan.name,
      nameEn: plan.nameEn,
      amountUsd: plan.price,
      planId,
    };
    setSelectedPlanItem(item);
    setIsCheckoutOpen(true);
  };

  const handleBuyAdFreePlay = async () => {
    if (!isAndroidPlayApp || playSubBusyId) return;
    setPlaySubBusyId('Ad-Free');
    const preferEn = typeof document !== 'undefined' && document.documentElement?.lang === 'en';
    try {
      const res = await googlePlayBillingService.purchaseSubscription('Ad-Free', billingCycle);
      setMessageKind(res.ok ? 'success' : res.status === 'pending' ? 'pending' : 'error');
      setSuccessMessage(preferEn ? res.messageEn : res.messageAr);
      setTimeout(() => setSuccessMessage(null), 8500);
    } finally {
      setPlaySubBusyId(null);
    }
  };

  const handleRestorePlaySubscriptions = async () => {
    if (!isAndroidPlayApp || isRestoringPlay) return;
    setIsRestoringPlay(true);
    const preferEn = typeof document !== 'undefined' && document.documentElement?.lang === 'en';
    try {
      const res = await googlePlayBillingService.restorePurchases();
      setMessageKind(res.ok ? 'success' : 'error');
      setSuccessMessage(preferEn ? res.messageEn : res.messageAr);
      setTimeout(() => setSuccessMessage(null), 8500);
      onSubscriptionUpdated(subscriptionService.getSubscriptionDetail(user.id));
    } finally {
      setIsRestoringPlay(false);
    }
  };

  const handleManagePlaySubscription = async () => {
    const info = await googlePlayBillingService.getManageSubscriptionInfo();
    await openExternalUrlInCustomTab(info.managementUrl);
  };

  const handlePaymentSuccess = () => {
    const freshDetail = subscriptionService.getSubscriptionDetail(user.id);
    onSubscriptionUpdated(freshDetail);
    setSuccessMessage('تم إكمال العملية وتفعيل اشتراكك بنجاح.');
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  const handleToggleAutoRenew = async () => {
    if (isFreePlan || isTogglingAutoRenew) return;
    setIsTogglingAutoRenew(true);
    try {
      const subId = subscription?.subscriptionId || 'sub_active';
      if (autoRenewState) {
        const res = await subscriptionService.cancelAtPeriodEndDetailed(subId, user.id);
        if (res.managedInPlayStore && res.playStoreManageUrl) {
          setMessageKind('pending');
          setSuccessMessage(
            'اشتراكك مُدار عبر Google Play — سيتم فتح صفحة اشتراكات Google Play لإدارته أو إلغائه بأمان.'
          );
          void openExternalUrlInCustomTab(res.playStoreManageUrl);
          return;
        }
        if (res.ok) {
          setAutoRenewState(false);
          onSubscriptionUpdated({ ...subscription, autoRenew: false, autoRenewal: false });
          setMessageKind('success');
          setSuccessMessage('تم إيقاف التجديد التلقائي. سيستمر اشتراكك حتى نهاية الفترة الحالية.');
          setTimeout(() => setSuccessMessage(null), 5000);
        } else {
          setMessageKind('error');
          setSuccessMessage(res.error || 'تعذر إيقاف التجديد التلقائي حالياً.');
        }
      } else {
        const res = await subscriptionService.reactivateSubscriptionDetailed(subId, user.id);
        if (res.managedInPlayStore && res.playStoreManageUrl) {
          setMessageKind('pending');
          setSuccessMessage('لإعادة تفعيل اشتراك Google Play، قم بتفعيله مباشرة من صفحة اشتراكات Google Play.');
          void openExternalUrlInCustomTab(res.playStoreManageUrl);
          return;
        }
        if (res.ok) {
          setAutoRenewState(true);
          onSubscriptionUpdated({ ...subscription, autoRenew: true, autoRenewal: true });
          setMessageKind('success');
          setSuccessMessage('تم إعادة تفعيل التجديد التلقائي لاشتراكك بنجاح.');
          setTimeout(() => setSuccessMessage(null), 5000);
        } else {
          setMessageKind('error');
          setSuccessMessage(res.error || 'تعذر إعادة تفعيل التجديد التلقائي حالياً.');
        }
      }
    } finally {
      setIsTogglingAutoRenew(false);
    }
  };

  const comparisonFeatures = [
    { name: 'علامة التوثيق المميزة للحساب VIP', free: false, gold: true, royal: true },
    { name: 'إشارات الذهب اللحظية XAUUSD', free: true, gold: true, royal: true },
    { name: 'صفقات السكالبينج السريعة', free: false, gold: true, royal: true },
    { name: 'تنبيهات التوصيات الفورية المباشرة', free: false, gold: true, royal: true },
    { name: 'تحليلات AI التنبؤية المتقدمة', free: false, gold: true, royal: true },
    { name: 'توصيات سوق العملات الرقمية (Crypto)', free: false, gold: false, royal: true },
    { name: 'استراتيجيات التداول الاحترافية', free: false, gold: true, royal: true },
    { name: 'مدير حساب خاص VIP على مدار الساعة', free: false, gold: false, royal: true },
    { name: 'دعوات الجلسات المباشرة المغلقة', free: false, gold: false, royal: true },
  ];

  const isPlanMatch = (plan: typeof MEMBERSHIP_PLANS[number]) => {
    const candidates = [subscription?.planName, user?.membershipPlan]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    const targets = [plan.id, plan.name, plan.nameEn]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    if (plan.id === 'Gold Membership') {
      targets.push('عضوية gold الاحترافية', 'gold', 'pro membership');
    } else if (plan.id === 'Royal Membership') {
      targets.push('عضوية royal الملكية', 'royal', 'vip membership');
    }
    return candidates.some((c) => targets.includes(c));
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-10 animate-fadeIn">
      
      {/* Active Subscription Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl relative overflow-hidden shadow-2xl border ${
        isFreePlan
          ? 'bg-gradient-to-r from-[#0A0A0D] via-[#111115] to-[#050506] border-white/15'
          : 'bg-gradient-to-r from-[#111115] via-[#17171D] to-[#0A0A0D] border-[#C9A24B]/35'
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          
          <div className="space-y-2">
            <span className={`px-3.5 py-1 rounded-full text-xs font-black inline-flex items-center gap-1.5 border ${
              isFreePlan
                ? 'bg-[#111115] border-white/15 text-[#D4D7DE]'
                : 'bg-[#111115] border-[#C9A24B]/35 text-[#D4D7DE]'
            }`}>
              <Award className="w-4 h-4 text-[#D4D7DE]" />
              <span>
                {isFreePlan
                  ? isAr
                    ? 'العضوية الأساسية'
                    : 'Basic Membership'
                  : isAr
                    ? 'اشتراكك الفعال الحالي'
                    : 'Your Active Subscription'}
              </span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
              {isFreePlan
                ? isAr
                  ? 'الباقة المجانية'
                  : 'Free Plan'
                : subscription.planName}
            </h2>
            {isFreePlan ? (
              <p className="text-xs sm:text-sm text-[#B0B5BF]">
                {isAr
                  ? 'الباقة الأساسية المجانية — متاحة دائماً بدون رسوم أو تاريخ انتهاء'
                  : 'Free starter plan — always available with no fees or expiration date'}
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-[#B0B5BF]">
                {isAr ? 'تاريخ الانتهاء:' : 'Expires on:'}{' '}
                <strong className="text-[#F5F6F8] font-mono">
                  {subscription.expiryDate
                    ? new Date(subscription.expiryDate).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')
                    : isAr
                      ? 'غير محدد'
                      : 'Not set'}
                </strong>{' '}
                {typeof user.daysRemainingInSubscription === 'number' && user.daysRemainingInSubscription > 0
                  ? isAr
                    ? `(${user.daysRemainingInSubscription} يوم متبقي)`
                    : `(${user.daysRemainingInSubscription} days remaining)`
                  : ''}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            {!isFreePlan && (
              <>
                <div className="p-3 rounded-2xl bg-[#050506] border border-white/10 text-start w-full sm:w-auto">
                  <span className="text-[10px] text-[#8A8F99] block font-bold">
                    {isAr ? 'التجديد التلقائي:' : 'Auto-Renewal:'}
                  </span>
                  <span className={`text-xs font-black flex items-center gap-1 ${
                    autoRenewState ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                  }`}>
                    {autoRenewState ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> {isAr ? 'مفعل تلقائياً' : 'Enabled'}
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" />{' '}
                        {isAr ? 'متوقف (ينتهي بنهاية الفترة)' : 'Off (ends at period close)'}
                      </>
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleToggleAutoRenew}
                  disabled={isTogglingAutoRenew}
                  className="w-full sm:w-auto px-4 py-3.5 rounded-xl bg-[#050506] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${isTogglingAutoRenew ? 'animate-spin' : ''}`} />
                  <span>
                    {autoRenewState
                      ? isAr
                        ? 'إلغاء التجديد التلقائي'
                        : 'Disable Auto-Renew'
                      : isAr
                        ? 'إعادة تفعيل التجديد'
                        : 'Enable Auto-Renew'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleOpenCheckout(isFreePlan ? 'Gold Membership' : 'Royal Membership')}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gem className="w-4 h-4" />
              <span>
                {isFreePlan
                  ? isAr
                    ? 'ترقية العضوية الآن'
                    : 'Upgrade Membership'
                  : isAr
                    ? 'تجديد الاشتراك التنفيذي'
                    : 'Renew Membership'}
              </span>
            </button>
          </div>

        </div>
      </div>

      {/* Flagship GoldPulse Live Premium Monthly Card (goldprice_premium_monthly / monthly) */}
      {(() => {
        const playOffer = googlePlayBillingService.getSubscriptionOfferDetails('GoldPulse Live Premium', 'monthly');
        const statusCode = playEntitlements?.subscriptionStatus || 'FREE';
        const periodEndIso = playEntitlements?.currentPeriodEnd || subscription?.expiryDate || null;
        const formattedExpiry = periodEndIso
          ? new Date(periodEndIso).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })
          : null;
        const cardSurface = isLight
          ? 'bg-gradient-to-br from-[#FFFDF7] via-[#FBF4E4] to-[#F7EDD6] border-[#D8B970] text-[#171614]'
          : 'bg-gradient-to-br from-[#14120B] via-[#0F0E0B] to-[#08080A] border-[#C9A24B]/55 text-[#F5F6F8]';
        const priceBoxSurface = isLight
          ? 'bg-white/95 border-[#DFC994] text-[#171614]'
          : 'bg-[#09090C] border-[#C9A24B]/30 text-[#F5F6F8]';
        const subTextCls = isLight ? 'text-[#555046]' : 'text-[#B0B5BF]';
        const benefitTextCls = isLight ? 'text-[#24211B]' : 'text-[#E8EBF0]';
        const statusBadgeCls =
          statusCode === 'ACTIVE'
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
            : statusCode === 'IN_GRACE_PERIOD' || statusCode === 'CANCELED' || statusCode === 'PENDING'
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
              : statusCode === 'EXPIRED' || statusCode === 'REFUNDED' || statusCode === 'REVOKED'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                : 'bg-[#C9A24B]/15 border-[#C9A24B]/40 text-[#9A721E] dark:text-[#DFBE6F]';

        return (
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            data-testid="goldprice-premium-card"
            className={`rounded-3xl border p-6 sm:p-7 shadow-xl space-y-5 ${cardSurface}`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-[#9A721E] dark:text-[#DFBE6F] text-xs font-black">
                    <Gem className="w-3.5 h-3.5" />
                    <span>
                      {isAr ? 'GoldPulse Live Premium — اشتراك شهري موحّد' : 'GoldPulse Live Premium — Unified Monthly Plan'}
                    </span>
                  </span>
                  {statusCode !== 'FREE' && (
                    <span
                      data-testid="premium-subscription-status-badge"
                      data-status={statusCode}
                      className={`px-2.5 py-1 rounded-full border text-[10px] font-black ${isAr ? '' : 'font-mono'} ${statusBadgeCls}`}
                    >
                      {isAr
                        ? ({
                            ACTIVE: 'نشط',
                            IN_GRACE_PERIOD: 'فترة سماح',
                            ON_HOLD: 'معلّق مؤقتاً',
                            PAUSED: 'متوقف مؤقتاً',
                            CANCELED: 'ملغى (سارٍ حتى نهاية الفترة)',
                            PENDING: 'قيد التأكيد',
                            EXPIRED: 'منتهي',
                            REFUNDED: 'مسترد',
                            REVOKED: 'ملغى',
                          }[statusCode] || statusCode)
                        : statusCode}
                    </span>
                  )}
                </div>

                <h3 className="text-xl sm:text-2xl font-black leading-snug">
                  {isAr
                    ? 'العضوية المميزة GoldPulse Live Premium (الموقع + تطبيق Android)'
                    : 'GoldPulse Live Premium Membership (Web + Android App)'}
                </h3>
                <p className={`text-xs sm:text-sm max-w-2xl leading-relaxed ${subTextCls}`}>
                  {isAr
                    ? 'اشتراك واحد مرتبط بحسابك في GoldPulse Live يفتح المميزات تلقائياً على الموقع وتطبيق Android بدون أي إعلانات.'
                    : 'One membership linked to your GoldPulse Live account automatically unlocks all verified benefits across Web & Android with zero ads.'}
                </p>

                <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs font-semibold ${benefitTextCls}`}>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0" />
                    <span>
                      {isAr
                        ? 'إزالة جميع الإعلانات بالكامل طوال فترة الاشتراك'
                        : '100% Ad-Free across Web & Android while active'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0" />
                    <span>
                      {isAr
                        ? 'فتح تحليل اتجاه الذهب اللحظي (Gold Direction)'
                        : 'Instant Gold Direction Analysis (XAU/USD)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0" />
                    <span>
                      {isAr
                        ? 'فتح التحليل الفني المتكامل (Technical Analysis)'
                        : 'Full Technical Analysis & Market Indicators'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0" />
                    <span>
                      {isAr
                        ? 'فتح محلل الشارت بالذكاء الاصطناعي (AI Chart Analyst)'
                        : 'Full AI Chart Analyst Access'}
                    </span>
                  </div>
                </div>

                {formattedExpiry && playEntitlements?.isPremium && (
                  <div className={`text-xs pt-1 flex flex-wrap items-center gap-3 ${subTextCls}`}>
                    <span>
                      {statusCode === 'CANCELED'
                        ? isAr
                          ? 'ينتهي الاشتراك في:'
                          : 'Access valid until:'
                        : isAr
                          ? 'تاريخ التجديد / الانتهاء:'
                          : 'Renews / Valid through:'}{' '}
                      <strong className="font-mono">{formattedExpiry}</strong>
                    </span>
                  </div>
                )}
              </div>

              <div className={`shrink-0 rounded-2xl border p-4 sm:p-5 min-w-[265px] space-y-3 text-center ${priceBoxSurface}`}>
                {isAndroidPlayApp ? (
                  <>
                    <div className="text-2xl font-black font-mono" data-testid="premium-localized-price">
                      {playOffer?.formattedPrice || (isAr ? '67.26 ج.م / $2.99' : '$2.99 / 67.26 EGP')}
                    </div>
                    <div className={`text-[11px] leading-relaxed ${subTextCls}`}>
                      {playOffer?.isLivePlayPrice
                        ? isAr
                          ? 'السعر المحلي الشهري المعتمد مباشرة من Google Play (شامل الضريبة).'
                          : 'Localized monthly price loaded directly from Google Play (tax-inclusive where applicable).'
                        : isAr
                          ? 'السعر الشهري عبر Google Play (في مصر: 59 ج.م + 14% ضريبة = 67.26 ج.م | عالمياً: $2.99).'
                          : 'Monthly via Google Play (Egypt: 67.26 EGP incl. VAT | Global base: $2.99/mo).'}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-2xl font-black font-mono" data-testid="premium-localized-price">
                      {isAr ? '67.26 ج.م' : '$2.99 USD'}{' '}
                      <span className={`text-xs font-normal ${subTextCls}`}>
                        {isAr ? '/ شهرياً' : '/ month'}
                      </span>
                    </div>
                    <div className={`text-[11px] leading-relaxed ${subTextCls}`}>
                      {isAr
                        ? 'داخل مصر: 59 ج.م + 14% ضريبة = 67.26 ج.م شهرياً • باقي الدول: $2.99 USD شهرياً'
                        : 'Egypt: 59 EGP + 14% VAT = 67.26 EGP/mo • International: $2.99 USD/mo'}
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void handleSubscribePremium()}
                  disabled={playSubBusyId === 'GoldPulse Live Premium'}
                  data-testid="subscribe-goldprice-premium-btn"
                  className="w-full min-h-[44px] px-5 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60 shadow-md"
                >
                  <Gem className="w-4 h-4 shrink-0" />
                  <span>
                    {playSubBusyId === 'GoldPulse Live Premium'
                      ? isAr
                        ? 'جاري الاتصال بـ Google Play...'
                        : 'Connecting to Google Play...'
                      : playEntitlements?.isPremium
                        ? isAr
                          ? 'اشتراكك Premium مفعّل ✓'
                          : 'Premium Active ✓'
                        : isAndroidPlayApp
                          ? isAr
                            ? 'اشترك الآن عبر Google Play'
                            : 'Subscribe with Google Play'
                          : isAr
                            ? 'اشترك في GoldPulse Live Premium'
                            : 'Subscribe to GoldPulse Live Premium'}
                  </span>
                </button>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  {isAndroidPlayApp && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleRestorePlaySubscriptions()}
                        disabled={isRestoringPlay}
                        data-testid="restore-play-purchases-btn"
                        className="text-[11px] font-bold text-[#B0882C] dark:text-[#DFBE6F] hover:underline cursor-pointer"
                      >
                        {isRestoringPlay
                          ? isAr
                            ? 'جاري الاستعادة...'
                            : 'Restoring...'
                          : isAr
                            ? 'استعادة المشتريات'
                            : 'Restore Purchases'}
                      </button>
                      <span className="opacity-30">|</span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleManagePlaySubscription()}
                    data-testid="manage-play-subscription-btn"
                    className={`text-[11px] font-bold hover:underline cursor-pointer ${subTextCls}`}
                  >
                    {isAr ? 'إدارة أو إلغاء عبر Google Play' : 'Manage / Cancel on Google Play'}
                  </button>
                </div>

                {/* Mandatory Transparent Renewal, Cancellation & Legal Disclosures */}
                <p className={`text-[10.5px] leading-relaxed pt-2 border-t border-current/10 ${subTextCls}`}>
                  {isAr
                    ? 'يتجدد الاشتراك تلقائياً كل شهر ما لم يتم إلغاؤه قبل موعد التجديد عبر حسابك في Google Play Store > الدفعات والاشتراكات.'
                    : 'Auto-renews monthly unless cancelled before renewal via Google Play Store > Payments & subscriptions.'}
                </p>
                <div className={`flex items-center justify-center gap-3 text-[10.5px] font-bold ${subTextCls}`}>
                  <a href={isAr ? '/terms' : '/en/terms'} className="hover:underline">
                    {isAr ? 'شروط الاستخدام' : 'Terms of Service'}
                  </a>
                  <span className="opacity-30">•</span>
                  <a href={isAr ? '/privacy' : '/en/privacy'} className="hover:underline">
                    {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {successMessage && (
        <div
          role="alert"
          data-testid="subscription-billing-toast"
          className={`fixed bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:end-6 sm:max-w-md z-[85] p-4 rounded-2xl bg-[#111115]/98 backdrop-blur-xl text-[#F5F6F8] text-xs sm:text-sm font-bold flex items-start justify-between gap-3 shadow-[0_20px_50px_rgba(0,0,0,0.9)] border animate-fadeIn ${
            messageKind === 'success'
              ? 'border-emerald-500/60'
              : messageKind === 'pending'
                ? 'border-[#C9A24B]/70'
                : 'border-rose-500/60'
          }`}
        >
          <div className="flex items-start gap-2.5 leading-relaxed">
            {messageKind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${messageKind === 'pending' ? 'text-[#C9A24B]' : 'text-rose-400'}`} />
            )}
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-xs font-bold text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h3 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
          {isAr ? 'اختر الباقة المناسبة لأهدافك في التداول' : 'Choose the Plan That Fits Your Goals'}
        </h3>
        <p className="text-xs sm:text-sm text-[#8A8F99]">
          {isAndroidPlayApp
            ? isAr
              ? 'جميع الاشتراكات داخل التطبيق تتم بأمان عبر Google Play Billing وتمنحك تجربة خالية من الإعلانات.'
              : 'All in-app subscriptions are processed securely via Google Play Billing and unlock an ad-free experience.'
            : isAr
              ? 'إمكانيات متقدمة مع تحليلات دقيقة وتجربة احترافية موحدة على الموقع والتطبيق.'
              : 'Advanced features with accurate analytics and a unified ad-free experience across Web & App.'}
        </p>

        {isAndroidPlayApp && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <div className="inline-flex rounded-xl bg-[#050506] p-1 border border-white/15">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-[#C9A24B] text-[#050506]'
                    : 'text-[#B0B5BF] hover:text-[#F5F6F8]'
                }`}
              >
                {isAr ? 'اشتراك شهري' : 'Monthly'}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  billingCycle === 'yearly'
                    ? 'bg-[#C9A24B] text-[#050506]'
                    : 'text-[#B0B5BF] hover:text-[#F5F6F8]'
                }`}
              >
                {isAr ? 'اشتراك سنوي (وفر شهرين)' : 'Yearly (Save 2 Months)'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleRestorePlaySubscriptions}
              disabled={isRestoringPlay}
              className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/40 text-xs font-bold text-[#C9A24B] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRestoringPlay ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'استعادة المشتريات' : 'Restore Purchases'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleManagePlaySubscription()}
              className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{isAr ? 'إدارة الاشتراك في Google Play' : 'Manage on Google Play'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Plans Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {MEMBERSHIP_PLANS.map((plan) => {
          const isCurrentPlan = isPlanMatch(plan);

          return (
            <div
              key={plan.id}
              className={`rounded-3xl p-6 sm:p-8 border-2 transition-all duration-300 relative flex flex-col justify-between space-y-6 ${
                plan.isBestValue
                  ? 'bg-gradient-to-b from-[#17171D] via-[#111115] to-[#050506] border-white/30 shadow-2xl scale-105'
                  : plan.isPopular
                  ? 'bg-gradient-to-b from-[#17171D] via-[#111115] to-[#050506] border-[#C9A24B]/70 shadow-xl'
                  : 'bg-[#0A0A0D] border-white/10'
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-[#C9A24B] text-[#050506] font-black text-[11px] shadow-lg">
                  {plan.badge}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h4 className="text-xl font-black text-[#F5F6F8]">{plan.name}</h4>
                  <p className="text-xs text-[#8A8F99] mt-1">{plan.nameEn}</p>
                </div>

                <div className="flex items-baseline gap-1 font-mono">
                  {(() => {
                    const playFormatted =
                      isAndroidPlayApp && (plan.id === 'Gold Membership' || plan.id === 'Royal Membership')
                        ? googlePlayBillingService.getFormattedPriceForSubscription(plan.id, billingCycle)
                        : null;
                    if (playFormatted) {
                      return (
                        <>
                          <span className="text-3xl sm:text-4xl font-black text-[#F5F6F8]">{playFormatted}</span>
                          <span className="text-xs text-[#8A8F99] font-sans">
                            / {billingCycle === 'yearly' ? 'سنوياً' : 'شهرياً'}
                          </span>
                        </>
                      );
                    }
                    const fallbackUsd =
                      isAndroidPlayApp && plan.id === 'Gold Membership'
                        ? billingCycle === 'yearly'
                          ? 199
                          : 19.99
                        : isAndroidPlayApp && plan.id === 'Royal Membership'
                          ? billingCycle === 'yearly'
                            ? 499
                            : 49.99
                          : plan.price;
                    return (
                      <>
                        <span className="text-4xl font-black text-[#F5F6F8]">${fallbackUsd}</span>
                        <span className="text-xs text-[#8A8F99] font-sans">
                          / {isAndroidPlayApp ? (billingCycle === 'yearly' ? 'سنة' : 'شهر') : plan.billingPeriod}
                        </span>
                      </>
                    );
                  })()}
                </div>

                <div className="space-y-2.5 pt-4 border-t border-white/10">
                  {plan.features.map((feature, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-[#D4D7DE]">
                      <CheckCircle2 className="w-4 h-4 text-[#D4D7DE] shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </div>
                  ))}

                  {plan.notIncluded?.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-[#8A8F99]/70 line-through">
                      <XCircle className="w-4 h-4 text-[#8A8F99]/50 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                {isCurrentPlan ? (
                  <div className="w-full py-3 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold text-xs text-center flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
                    <span>باقتك المفعلة حالياً</span>
                  </div>
                ) : plan.id === 'Free' ? (
                  <button disabled className="w-full py-3 rounded-xl bg-[#050506] border border-white/10 text-[#8A8F99] font-bold text-xs cursor-not-allowed">
                    الباقة المبدئية
                  </button>
                ) : (
                  <button
                    onClick={() => handleOpenCheckout(plan.id as any)}
                    disabled={playSubBusyId === plan.id}
                    className={`w-full py-3.5 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 ${
                      plan.id === 'Royal Membership'
                        ? 'bg-[#E5E7EC] hover:bg-[#F5F6F8] text-[#050506] shadow-lg border border-white/20'
                        : 'bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] shadow-lg'
                    }`}
                  >
                    {playSubBusyId === plan.id ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Zap className="w-4 h-4" />
                    )}
                    <span>
                      {playSubBusyId === plan.id
                        ? 'جاري الفتح...'
                        : isAndroidPlayApp
                          ? `اشترك عبر Google Play (${plan.name})`
                          : `الترقية الآن إلى ${plan.name}`}
                    </span>
                  </button>
                )}
              </div>

            </div>
          );
        })}
      </div>

      {/* Android Google Play Ad-Free Standalone + Sagha Notice */}
      {isAndroidPlayApp && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-[#C9A24B]/35 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[11px] font-black text-[#C9A24B]">
                <span>باقة إزالة الإعلانات (Ad-Free)</span>
              </div>
              <h4 className="text-lg font-black text-[#F5F6F8]">تصفح GoldPulse Live بدون إعلانات نهائياً</h4>
              <p className="text-xs text-[#8A8F99]">
                تخفي جميع إعلانات AdMob وMeta داخل التطبيق فور التفعيل. مدمجة مجاناً مع Gold وRoyal.
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/10">
              <div className="font-mono text-xl font-black text-[#F5F6F8]">
                {googlePlayBillingService.getFormattedPriceForSubscription('Ad-Free', billingCycle) ||
                  (billingCycle === 'yearly' ? '$19.99 / سنة' : '$1.99 / شهر')}
              </div>
              {playEntitlements.no_ads ? (
                <span className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs font-black">
                  مفعّل على حسابك ✓
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleBuyAdFreePlay()}
                  disabled={playSubBusyId === 'Ad-Free'}
                  className="px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer disabled:opacity-60"
                >
                  {playSubBusyId === 'Ad-Free' ? 'جاري الفتح...' : 'إزالة الإعلانات عبر Google Play'}
                </button>
              )}
            </div>
          </div>

          <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/10 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <span className="text-xs font-black text-[#C9A24B]">ملاحظة اشتراكات الصاغة (Sagha Store)</span>
              <h4 className="text-base font-black text-[#F5F6F8]">إدارة اشتراكات المتاجر عبر الموقع الرسمي</h4>
              <p className="text-xs text-[#8A8F99] leading-relaxed">
                اشتراكات متاجر الصاغة (Sagha Store) تُدار وتُجدد حصرياً عبر الموقع الرسمي goldpulselive.com، بينما تتاح باقات الأعضاء وإزالة الإعلانات وAI Tokens مباشرة عبر Google Play داخل تطبيق الأندرويد.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Feature Comparison Table */}
      <div className="bg-[#0A0A0D] rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6 shadow-2xl">
        <div className="text-center space-y-1">
          <h4 className="text-lg font-black text-[#F5F6F8]">مقارنة شاملة للمميزات بين الباقات</h4>
          <p className="text-xs text-[#8A8F99]">جدول تفصيلي لجميع الأدوات المتاحة في منصة نبض الذهب مباشر</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8A8F99]">
                <th className="py-3 px-4 font-black text-[#F5F6F8]">الميزة / الأداة</th>
                <th className="py-3 px-4 text-center text-[#D4D7DE]">المجانية</th>
                <th className="py-3 px-4 text-center text-[#F5F6F8]">الذهبية (Gold)</th>
                <th className="py-3 px-4 text-center text-[#F5F6F8]">الملكية (Royal VIP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {comparisonFeatures.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#111115] transition">
                  <td className="py-3.5 px-4 font-bold text-[#D4D7DE]">{row.name}</td>
                  <td className="py-3.5 px-4 text-center">
                    {row.free ? <Check className="w-4 h-4 text-[#D4D7DE] mx-auto" /> : <XCircle className="w-4 h-4 text-[#8A8F99]/50 mx-auto" />}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {row.gold ? <Check className="w-4 h-4 text-[#F5F6F8] mx-auto" /> : <XCircle className="w-4 h-4 text-[#8A8F99]/50 mx-auto" />}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {row.royal ? <Check className="w-4 h-4 text-[#F5F6F8] mx-auto" /> : <XCircle className="w-4 h-4 text-[#8A8F99]/50 mx-auto" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Status Section */}
      <div className="bg-[#0A0A0D] rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#D4D7DE]" />
            <h4 className="text-lg font-black text-[#F5F6F8]">حالة طلبات الدفع والاشتراكات (Payment Status)</h4>
          </div>
          <span className="text-xs text-[#8A8F99] font-mono">{userTransactions.length} طلبات</span>
        </div>

        {userTransactions.length === 0 ? (
          <div className="p-8 text-center text-[#8A8F99] text-xs font-bold bg-[#050506] rounded-2xl border border-white/10">
            لا توجد طلبات دفع سابقة مسجلة لحسابك.
          </div>
        ) : (
          <div className="space-y-4">
            {userTransactions.map((tx) => (
              <div
                key={tx.id}
                className="p-4 sm:p-5 rounded-2xl bg-[#050506] border border-white/10 space-y-3"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#F5F6F8]">{tx.item?.nameAr || 'اشتراك متميز'}</span>
                      <span className="text-[10px] font-mono text-[#8A8F99]">({tx.id})</span>
                    </div>
                    <div className="text-[11px] text-[#8A8F99] mt-0.5">
                      المبلغ: <strong className="text-[#F5F6F8] font-mono">${tx.amountUsd}</strong> • طريقة الدفع: <strong className="text-[#D4D7DE] font-mono">{tx.gateway?.toUpperCase()}</strong> • التاريخ: {new Date(tx.createdAt).toLocaleString('ar-EG')}
                    </div>
                  </div>

                  <div>
                    {(tx.status === 'pending_verification' || tx.status === 'pending') && (
                      <span className="px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-dashed border-white/25 text-xs font-black flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 animate-spin text-[#D4D7DE]" />
                        <span>Pending Verification (قيد المراجعة والتحقق)</span>
                      </span>
                    )}

                    {tx.status === 'completed' && (
                      <span className="px-3 py-1 rounded-full bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/40 text-xs font-black flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE]" />
                        <span>Approved (تمت الموافقة والتفعيل ✓)</span>
                      </span>
                    )}

                    {tx.status === 'rejected' && (
                      <span className="px-3 py-1 rounded-full bg-[#141418] text-[#B0B5BF] border border-white/20 text-xs font-black flex items-center gap-1.5">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Rejected (تم رفض الطلب)</span>
                      </span>
                    )}

                    {tx.status === 'need_more_info' && (
                      <span className="px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-xs font-black flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Need More Info (مطلوب توضيح)</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Additional info / Notes if present */}
                {tx.status === 'rejected' && tx.rejectionReason && (
                  <div className="p-3 rounded-xl bg-[#111115] border border-white/20 text-[#D4D7DE] text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B0B5BF] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-black">سبب الرفض من الإدارة:</strong>
                      <p className="mt-0.5">{tx.rejectionReason}</p>
                    </div>
                  </div>
                )}

                {tx.status === 'need_more_info' && tx.adminNotes && (
                  <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <MessageSquare className="w-4 h-4 text-[#D4D7DE] shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-black">ملاحظات الإدارة لاستكمال البيانات:</strong>
                        <p className="mt-0.5 text-[#D4D7DE]">{tx.adminNotes}</p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenCheckout((tx.item?.planId as any) || 'Gold Membership')}
                      className="px-3 py-1.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition shrink-0 cursor-pointer"
                    >
                      إعادة رفع الإيصال
                    </button>
                  </div>
                )}

                {tx.txid && (
                  <div className="text-[10px] text-[#8A8F99] font-mono dir-ltr">
                    TXID: {tx.txid}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User Payment Invoices Section */}
      <div className="bg-[#0A0A0D] rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#D4D7DE]" />
            <h4 className="text-lg font-black text-[#F5F6F8]">سجل الفواتير والعمليات المالية</h4>
          </div>
          <span className="text-xs text-[#8A8F99] font-mono">{userInvoices.length} فاتورة</span>
        </div>

        {userInvoices.length === 0 ? (
          <div className="p-8 text-center text-[#8A8F99] text-xs font-bold">
            لا توجد فواتير سابقة مسجلة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8A8F99] font-bold">
                  <th className="py-3 px-4">رقم الفاتورة</th>
                  <th className="py-3 px-4">المنتج / الباقة</th>
                  <th className="py-3 px-4">وسيلة الدفع</th>
                  <th className="py-3 px-4">المبلغ</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4 text-center">الفاتورة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {userInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#111115] transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#D4D7DE]">{inv.invoiceNumber}</td>
                    <td className="py-3.5 px-4 font-bold text-[#F5F6F8]">{inv.itemName}</td>
                    <td className="py-3.5 px-4 text-[#D4D7DE] font-bold">{inv.paymentMethod}</td>
                    <td className="py-3.5 px-4 font-mono font-black text-[#F5F6F8]">${inv.amountUsd}</td>
                    <td className="py-3.5 px-4 font-mono text-[#8A8F99]">{new Date(inv.createdAt).toLocaleDateString('ar-EG')}</td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-3 py-1.5 rounded-xl bg-[#050506] text-[#F5F6F8] border border-[#C9A24B]/35 hover:bg-[#C9A24B] hover:text-[#050506] font-bold transition flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> طباعة
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Security & Guarantee Footer */}
      <div className="p-6 rounded-2xl bg-[#050506] border border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-right">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-[#D4D7DE] shrink-0" />
          <div>
            <span className="text-xs font-black text-[#F5F6F8] block">ضمان استرجاع الأموال 100% خلال 7 أيام</span>
            <span className="text-[11px] text-[#8A8F99]">دفع آمن ومُشفر بالكامل عبر Crypto USDT & Stripe Security</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono font-bold text-[#B0B5BF]">
          <span className="px-3 py-1 rounded-lg bg-[#111115] border border-white/10">USDT TRC20</span>
          <span className="px-3 py-1 rounded-lg bg-[#111115] border border-white/10">Visa / Mastercard</span>
          <span className="px-3 py-1 rounded-lg bg-[#111115] border border-white/10">Apple Pay</span>
        </div>
      </div>

      {/* Modals */}
      {selectedPlanItem && (
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => {
            setIsCheckoutOpen(false);
            setSelectedPlanItem(null);
          }}
          item={selectedPlanItem}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      <InvoiceModal
        isOpen={!!selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
      />

    </div>
  );
};
