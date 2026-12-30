import React, { useEffect, useState } from 'react';
import { Check, Crown, Loader2, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { authService } from '../../services/authService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';
import type { PaymentItem } from '../../types/payment';

interface AdFreeMembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenWebCheckout: (item: PaymentItem) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const ADFREE_MONTHLY_USD = 1.99;
export const ADFREE_YEARLY_USD = 16.72; // 30% off ($1.99 * 12 = $23.88 -> $16.72)
export const ADFREE_YEARLY_PER_MONTH_USD = 1.39;

export const AdFreeMembershipModal: React.FC<AdFreeMembershipModalProps> = ({
  isOpen,
  onClose,
  onOpenWebCheckout,
  onOpenAuth,
}) => {
  const { language, resolvedTheme } = useAppConfig();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const isAndroidPlay = googlePlayBillingService.isAndroidNativeApp();

  const [cycle, setCycle] = useState<'yearly' | 'monthly'>('yearly');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isAlreadyPro, setIsAlreadyPro] = useState<boolean>(() =>
    Boolean(googlePlayBillingService.getCachedEntitlements().no_ads)
  );

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    if (isAndroidPlay) {
      void googlePlayBillingService.fetchCatalogAndStorePrices().catch(() => {});
    }
    const token = authService.getAuthToken();
    if (token) {
      void fetch(resolveApiUrl('/api/entitlements/me'), {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.no_ads || data?.isPremium) {
            setIsAlreadyPro(true);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, isAndroidPlay]);

  if (!isOpen) return null;

  const currentUser = authService.getCurrentUser();

  const localizedMonthlyPrice = isAndroidPlay
    ? googlePlayBillingService.getFormattedPriceForSubscription('GoldPulse Plus', 'monthly') || '$1.99'
    : '$1.99';
  const localizedYearlyPrice = isAndroidPlay
    ? googlePlayBillingService.getFormattedPriceForSubscription('GoldPulse Plus', 'yearly') || '$16.72'
    : '$16.72';

  const handleSubscribe = async () => {
    setStatusMsg(null);

    if (isAndroidPlay) {
      if (!currentUser) {
        onClose();
        onOpenAuth('login');
        return;
      }
      setBusy(true);
      try {
        const res = await googlePlayBillingService.purchaseSubscription('GoldPulse Plus', cycle);
        if (res.ok && res.status === 'purchased') {
          setIsAlreadyPro(true);
          setStatusMsg({
            ok: true,
            text: isAr
              ? 'تم تفعيل عضوية نبض الذهب بلس وإزالة جميع الإعلانات بنجاح!'
              : 'GoldPulse Plus activated! All ads have been permanently removed.',
          });
        } else if (res.status !== 'cancelled') {
          setStatusMsg({
            ok: false,
            text: isAr ? res.messageAr : res.messageEn,
          });
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    // Website checkout flow (App.tsx handleSubscribeClick handles auth redirect if not logged in)
    const isYearly = cycle === 'yearly';
    const amountUsd = isYearly ? ADFREE_YEARLY_USD : ADFREE_MONTHLY_USD;
    const amountEgp = isYearly ? 835 : 99;
    onClose();
    onOpenWebCheckout({
      id: isYearly ? 'gpl_pro_yearly' : 'gpl_pro_monthly',
      type: 'membership',
      nameAr: isYearly
        ? 'عضوية نبض الذهب بلس (سنوياً — خصم 30%)'
        : 'عضوية نبض الذهب بلس (شهرياً)',
      nameEn: isYearly
        ? 'GoldPulse Plus Membership (Yearly — 30% OFF)'
        : 'GoldPulse Plus Membership (Monthly)',
      amountUsd,
      amountEgp,
      currency: 'USD',
      planId: 'GoldPulse Plus',
      billingPeriod: isYearly ? 'annual' : 'monthly',
    });
  };

  const handleRestorePlay = async () => {
    if (!isAndroidPlay) return;
    setRestoring(true);
    setStatusMsg(null);
    try {
      const res = await googlePlayBillingService.restorePurchases();
      if (res.entitlements?.no_ads) {
        setIsAlreadyPro(true);
      }
      setStatusMsg({
        ok: res.ok,
        text: isAr ? res.messageAr : res.messageEn,
      });
    } finally {
      setRestoring(false);
    }
  };

  const benefits = isAr
    ? [
        'إزالة جميع الإعلانات نهائياً (بدون إعلانات فتح أو بينية أو مدمجة)',
        'فتح جميع المميزات والأدوات الاحترافية المستقبلية في الموقع والتطبيق تلقائياً',
        'اشتراك واحد يعمل على الموقع وتطبيقي الآيفون والأندرويد بنفس الحساب',
        'تحديثات لحظية للأسعار، المحفظة الذهبية، وتنبيهات الأسعار بأقصى سرعة',
      ]
    : [
        '100% Ad-Free experience (removes all App Open, Interstitial & Native ads)',
        'Automatic access to all future premium features & tools on the platform',
        'Single unified membership synced across Web, iPhone/iPad & Android',
        'Distraction-free real-time gold prices, portfolio tracking & instant alerts',
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fadeIn"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden ${
          isLight
            ? 'bg-white border-[#E0E3EB] text-[#131722]'
            : 'bg-[#131722] border-[#2A2E39] text-[#F8FAFC]'
        }`}
      >
        {/* Top Gold Header Strip */}
        <div className="px-6 pt-6 pb-4 border-b border-[#E0E3EB] dark:border-[#2A2E39] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F1CF66] via-[#D4AF37] to-[#9A6B0E] flex items-center justify-center text-[#131722] shadow-md shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D4AF37]/15 text-[#9A6B0E] dark:text-[#F1CF66] border border-[#D4AF37]/35">
                <Sparkles className="w-3 h-3" />
                <span>{isAr ? 'نبض الذهب بلس • GoldPulse Plus' : 'GoldPulse Plus VIP'}</span>
              </div>
              <h2 className="text-lg font-black mt-0.5">
                {isAr ? 'إزالة الإعلانات + جميع المميزات المستقبلية' : 'Remove Ads + All Future Features'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-full flex items-center justify-center border border-[#E0E3EB] dark:border-[#2A2E39] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isAlreadyPro && (
            <div className="p-3.5 rounded-2xl bg-[#089981]/12 border border-[#089981]/30 text-[#089981] dark:text-[#26A69A] text-xs font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span>
                {isAr
                  ? 'عضوية نبض الذهب بلس نشطة على حسابك حالياً — تم إيقاف جميع الإعلانات!'
                  : 'GoldPulse Plus is active on your account — all ads are disabled!'}
              </span>
            </div>
          )}

          {/* Plan Selector Cards (Monthly $1.99 vs Yearly 30% OFF $16.72) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Yearly 30% OFF */}
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`relative p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                cycle === 'yearly'
                  ? 'border-[#D4AF37] bg-[#FFFDF5] dark:bg-[#1E222D] shadow-md'
                  : 'border-[#E0E3EB] dark:border-[#2A2E39] hover:border-[#94A3B8]'
              }`}
            >
              <span className="absolute -top-2.5 end-3 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#089981] text-white shadow-sm">
                {isAr ? 'خصم 30%' : 'SAVE 30%'}
              </span>
              <div className="text-xs font-extrabold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'الاشتراك السنوي' : 'Yearly Plan'}
              </div>
              <div className="mt-1 flex items-baseline gap-1.5" dir="ltr">
                <span className="text-2xl font-black text-[#131722] dark:text-[#F8FAFC] gp-num">
                  {localizedYearlyPrice}
                </span>
                <span className="text-xs text-[#64748B] line-through gp-num">$23.88</span>
              </div>
              <div className="mt-1 text-[11px] font-bold text-[#089981] dark:text-[#26A69A]">
                {isAr ? `يعادل $${ADFREE_YEARLY_PER_MONTH_USD} / شهرياً فقط` : `Only $${ADFREE_YEARLY_PER_MONTH_USD} / month`}
              </div>
            </button>

            {/* Monthly $1.99 */}
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`relative p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                cycle === 'monthly'
                  ? 'border-[#D4AF37] bg-[#FFFDF5] dark:bg-[#1E222D] shadow-md'
                  : 'border-[#E0E3EB] dark:border-[#2A2E39] hover:border-[#94A3B8]'
              }`}
            >
              <div className="text-xs font-extrabold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'الاشتراك الشهري' : 'Monthly Plan'}
              </div>
              <div className="mt-1 flex items-baseline gap-1" dir="ltr">
                <span className="text-2xl font-black text-[#131722] dark:text-[#F8FAFC] gp-num">
                  {localizedMonthlyPrice}
                </span>
                <span className="text-xs text-[#64748B]">/ {isAr ? 'شهر' : 'mo'}</span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'مرونة كاملة — إلغاء في أي وقت' : 'Cancel anytime'}
              </div>
            </button>
          </div>

          {/* Benefits List */}
          <ul className="space-y-2.5 list-none p-0 m-0">
            {benefits.map((b, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] font-semibold">
                <span className="w-5 h-5 rounded-full bg-[#089981]/15 text-[#089981] dark:text-[#26A69A] flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-bold ${
                statusMsg.ok
                  ? 'bg-[#089981]/12 text-[#089981] border border-[#089981]/30'
                  : 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/30'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubscribe()}
              className="tv-btn-gold w-full py-3.5 px-5 rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crown className="w-4 h-4" />
              )}
              <span>
                {cycle === 'yearly'
                  ? isAr
                    ? `اشترك سنوياً بخصم 30% (${localizedYearlyPrice}/سنة)`
                    : `Subscribe Yearly — Save 30% (${localizedYearlyPrice}/yr)`
                  : isAr
                  ? `اشترك شهرياً (${localizedMonthlyPrice}/شهر)`
                  : `Subscribe Monthly (${localizedMonthlyPrice}/mo)`}
              </span>
            </button>

            {isAndroidPlay && (
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleRestorePlay()}
                className="w-full py-2 text-xs font-bold text-[#64748B] dark:text-[#94A3B8] hover:underline inline-flex items-center justify-center gap-1.5 bg-transparent border-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'استعادة المشتريات السابقة' : 'Restore Purchases'}</span>
              </button>
            )}
          </div>

          <p className="text-[10.5px] text-center text-[#787B86] leading-relaxed m-0">
            {isAr
              ? 'يتجدد الاشتراك تلقائياً ما لم يتم الإلغاء قبل 24 ساعة من نهاية الفترة الحالية. يمكنك الإلغاء في أي وقت.'
              : 'Auto-renewable subscription. Cancel anytime at least 24 hours before the end of the current period.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdFreeMembershipModal;
