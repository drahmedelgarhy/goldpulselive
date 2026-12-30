import React, { useEffect, useState } from 'react';
import { Check, Crown, Loader2, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { getIosIdToken } from '../firebaseIos';
import {
  IOS_MONTHLY_PRODUCT_ID,
  IOS_YEARLY_PRODUCT_ID,
  openExternalUrl,
  purchaseIosAdFreePlan,
  refreshIosEntitlements,
  restoreIosAdFreePurchases,
  triggerHaptic,
  type StoreKitProductInfo,
} from '../native/bridges';
import type { IosLang } from '../types';

interface IosAdFreePaywallModalProps {
  isOpen: boolean;
  lang: IosLang;
  onClose: () => void;
}

export const IosAdFreePaywallModal: React.FC<IosAdFreePaywallModalProps> = ({
  isOpen,
  lang,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [cycle, setCycle] = useState<'yearly' | 'monthly'>('yearly');
  const [products, setProducts] = useState<StoreKitProductInfo[]>([]);
  const [isAdFree, setIsAdFree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    void (async () => {
      const token = await getIosIdToken().catch(() => undefined);
      const res = await refreshIosEntitlements(token);
      setIsAdFree(res.isAdFree);
      if (res.products?.length) {
        setProducts(res.products);
      }
    })();
  }, [isOpen]);

  if (!isOpen) return null;

  const monthlyProduct = products.find((p) => p.productId === IOS_MONTHLY_PRODUCT_ID);
  const yearlyProduct = products.find((p) => p.productId === IOS_YEARLY_PRODUCT_ID);
  const monthlyPriceLabel = monthlyProduct?.displayPrice || '$1.99';
  const yearlyPriceLabel = yearlyProduct?.displayPrice || '$16.99';

  const handlePurchase = async () => {
    void triggerHaptic('medium');
    setBusy(true);
    setStatusMsg(null);
    try {
      const token = await getIosIdToken().catch(() => undefined);
      const targetId = cycle === 'yearly' ? IOS_YEARLY_PRODUCT_ID : IOS_MONTHLY_PRODUCT_ID;
      const res = await purchaseIosAdFreePlan(targetId, token);
      if (res.ok && res.status === 'purchased') {
        setIsAdFree(true);
        setStatusMsg({
          ok: true,
          text: isAr
            ? 'تم تفعيل نبض الذهب بلس وإزالة جميع الإعلانات بنجاح!'
            : 'GoldPulse Plus activated! All ads have been removed.',
        });
      } else if (res.status !== 'cancelled') {
        setStatusMsg({
          ok: false,
          text:
            res.message ||
            (isAr
              ? 'تعذر إتمام عملية الاشتراك حالياً. يرجى المحاولة مرة أخرى.'
              : 'Unable to complete purchase right now. Please try again.'),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    void triggerHaptic('light');
    setRestoring(true);
    setStatusMsg(null);
    try {
      const token = await getIosIdToken().catch(() => undefined);
      const res = await restoreIosAdFreePurchases(token);
      setIsAdFree(res.isAdFree);
      setStatusMsg({
        ok: res.isAdFree,
        text: res.isAdFree
          ? isAr
            ? 'تمت استعادة اشتراكك وتفعيل وضع بدون إعلانات بنجاح!'
            : 'Your subscription has been restored and ads are disabled!'
          : isAr
          ? 'لم يتم العثور على اشتراك نشط مرتبط بحساب Apple الحالي.'
          : 'No active subscription found for this Apple Account.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const benefits = isAr
    ? [
        'إزالة جميع الإعلانات نهائياً في التطبيق والموقع',
        'فتح جميع المميزات والأدوات الاحترافية المستقبلية تلقائياً',
        'مزامنة الاشتراك عبر جميع أجهزتك عند تسجيل الدخول',
        'متابعة لحظية صافية للأسعار والودجت والمحفظة',
      ]
    : [
        'Remove all ads permanently across app and website',
        'Unlock all future premium tools and features automatically',
        'Sync your membership across devices when signed in',
        'Clean, distraction-free live gold prices & portfolio',
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#151921] text-[#131722] dark:text-[#F1F4F9] border border-[#E5E7EB] dark:border-white/12 shadow-2xl overflow-hidden max-h-[92dvh] overflow-y-auto"
      >
        <div className="px-5 pt-5 pb-3.5 border-b border-[#E5E7EB] dark:border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#F1CF66] via-[#D4AF37] to-[#9A6B0E] flex items-center justify-center text-[#110D03] shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-[#D4AF37]/15 text-[#9A6B0E] dark:text-[#F3D26B]">
                <Sparkles className="w-3 h-3" />
                <span>{isAr ? 'نبض الذهب بلس' : 'GoldPulse Plus'}</span>
              </div>
              <h2 className="text-base font-black mt-0.5">
                {isAr ? 'إزالة الإعلانات + المميزات المستقبلية' : 'Remove Ads + Future Features'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isAdFree && (
            <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'عضوية بلس مفعّلة حالياً — بدون إعلانات!' : 'Plus membership active — 100% Ad-Free!'}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`relative p-3.5 rounded-2xl border-2 text-start transition ${
                cycle === 'yearly'
                  ? 'border-[#D4AF37] bg-[#FFFDF5] dark:bg-[#1E2430]'
                  : 'border-[#E5E7EB] dark:border-white/10'
              }`}
            >
              <span className="absolute -top-2.5 end-2.5 px-2 py-0.5 rounded-full text-[9.5px] font-black bg-emerald-600 text-white">
                {isAr ? 'خصم 30%' : 'SAVE 30%'}
              </span>
              <div className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'سنوياً' : 'Yearly'}
              </div>
              <div dir="ltr" className="text-xl font-black tabular-nums mt-0.5">
                {yearlyPriceLabel}
              </div>
              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {isAr ? 'أفضل توفير سنوي' : 'Best annual value'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`relative p-3.5 rounded-2xl border-2 text-start transition ${
                cycle === 'monthly'
                  ? 'border-[#D4AF37] bg-[#FFFDF5] dark:bg-[#1E2430]'
                  : 'border-[#E5E7EB] dark:border-white/10'
              }`}
            >
              <div className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'شهرياً' : 'Monthly'}
              </div>
              <div dir="ltr" className="text-xl font-black tabular-nums mt-0.5">
                {monthlyPriceLabel}
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                {isAr ? 'إلغاء في أي وقت' : 'Cancel anytime'}
              </div>
            </button>
          </div>

          <ul className="space-y-2 list-none p-0 m-0">
            {benefits.map((b, i) => (
              <li key={i} className="flex items-start gap-2 text-xs font-bold">
                <span className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3" />
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-bold ${
                statusMsg.ok
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/30'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePurchase()}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#110D03] text-sm font-black flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
            <span>
              {cycle === 'yearly'
                ? isAr
                  ? `اشترك سنوياً بخصم 30% (${yearlyPriceLabel})`
                  : `Subscribe Yearly — Save 30% (${yearlyPriceLabel})`
                : isAr
                ? `اشترك شهرياً (${monthlyPriceLabel})`
                : `Subscribe Monthly (${monthlyPriceLabel})`}
            </span>
          </button>

          <button
            type="button"
            disabled={restoring}
            onClick={() => void handleRestore()}
            className="w-full py-1.5 text-xs font-bold text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'استعادة المشتريات' : 'Restore Purchases'}</span>
          </button>

          <div className="pt-2 border-t border-[#E5E7EB] dark:border-white/10 space-y-1.5 text-[10px] text-[#64748B] dark:text-[#94A3B8] text-center leading-relaxed">
            <p className="m-0">
              {isAr
                ? 'يُخصم المبلغ من حساب Apple عند تأكيد الشراء ويتجدد تلقائياً ما لم يتم إيقاف التجديد التلقائي من إعدادات حساب Apple قبل 24 ساعة على الأقل من انتهاء الفترة الحالية.'
                : 'Payment is charged to your Apple Account at confirmation of purchase and auto-renews unless turned off in Account Settings at least 24 hours before the end of the current period.'}
            </p>
            <div className="flex items-center justify-center gap-3 font-bold text-[#9A6B0E] dark:text-[#F3D26B]">
              <button type="button" onClick={() => void openExternalUrl('https://goldpulselive.com/privacy')}>
                {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
              </button>
              <span>·</span>
              <button type="button" onClick={() => void openExternalUrl('https://goldpulselive.com/terms')}>
                {isAr ? 'شروط الاستخدام (EULA)' : 'Terms of Use (EULA)'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
