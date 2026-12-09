import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Upload,
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  Pin,
  Calculator,
  Coins,
  BarChart3,
  PhoneCall,
  MessageCircle,
  Share2,
  Building2,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  PackageCheck,
  PackageX,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { PaymentItem } from '../../../types/payment';
import {
  SaghaBootstrapData,
  SaghaProduct,
  SaghaProductAction,
  SaghaProductImageItem,
  SaghaShop,
  SaghaStorePlan,
  SaghaSubscription,
  saghaService,
  compressImageFileToDataUrl,
} from '../../../services/saghaService';
import {
  useSaghaLiveGold,
  formatSaghaPrice,
  formatSaghaWeight,
  formatSaghaKarat,
  renderProductStockBadge,
} from '../SaghaSharedComponents';

// ============================================================================
// 1. MERCHANT STORE & SUBSCRIPTION TAB (`store`)
// ============================================================================

interface StoreTabProps {
  myShop: SaghaShop | null;
  subscriptions: SaghaSubscription[];
  bootstrap: SaghaBootstrapData | null;
  onSwitchToShopSetup: () => void;
  onRefreshWorkspace: () => Promise<void>;
  onOpenCheckout: (item: PaymentItem, onPaid?: () => void) => void;
  onNavigatePath: (path: string) => void;
}

export const SaghaMerchantStoreSubscriptionPanel: React.FC<StoreTabProps> = ({
  myShop,
  subscriptions,
  bootstrap,
  onSwitchToShopSetup,
  onRefreshWorkspace,
  onOpenCheckout,
  onNavigatePath,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const [plans, setPlans] = useState<SaghaStorePlan[]>(() => bootstrap?.storePlans || []);
  const [preparingPeriod, setPreparingPeriod] = useState<'monthly' | 'annual' | null>(null);
  const [subError, setSubError] = useState<string | null>(null);

  // Storefront Settings Form State
  const [storeSlug, setStoreSlug] = useState('');
  const [storeNameAr, setStoreNameAr] = useState('');
  const [storeNameEn, setStoreNameEn] = useState('');
  const [storeDescriptionAr, setStoreDescriptionAr] = useState('');
  const [storeDescriptionEn, setStoreDescriptionEn] = useState('');
  const [storeBannerUrl, setStoreBannerUrl] = useState('');
  const [storeAnnouncement, setStoreAnnouncement] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savingStoreSettings, setSavingStoreSettings] = useState(false);
  const [storeSettingsMsg, setStoreSettingsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (bootstrap?.storePlans && bootstrap.storePlans.length > 0) {
      setPlans(bootstrap.storePlans);
    }
    saghaService
      .getSubscriptionPlans()
      .then((fetched) => {
        if (fetched.length > 0) setPlans(fetched);
      })
      .catch(() => {});
  }, [bootstrap]);

  useEffect(() => {
    if (!myShop) return;
    setStoreSlug(myShop.storeSlug || myShop.slug || '');
    setStoreNameAr(myShop.storeNameAr || myShop.nameAr || '');
    setStoreNameEn(myShop.storeNameEn || myShop.nameEn || '');
    setStoreDescriptionAr(myShop.storeDescriptionAr || myShop.descriptionAr || '');
    setStoreDescriptionEn(myShop.storeDescriptionEn || myShop.descriptionEn || '');
    setStoreBannerUrl(myShop.storeBannerUrl || myShop.coverUrl || '');
    setStoreAnnouncement(myShop.storeAnnouncement || '');
  }, [myShop]);

  const shopSubscriptions = useMemo(() => {
    if (!myShop) return [];
    const list = subscriptions.filter((s) => s.shopId === myShop.id);
    if (list.length > 0) return list;
    if (myShop.storeSubscription) return [myShop.storeSubscription as SaghaSubscription];
    return [];
  }, [myShop, subscriptions]);

  const primarySubscription: SaghaSubscription | null = useMemo(() => {
    if (shopSubscriptions.length === 0) return null;
    const active = shopSubscriptions.find(
      (s) => (s.status === 'active' || s.status === 'trial') && (s.daysRemaining === null || s.daysRemaining > 0)
    );
    return active || shopSubscriptions[0];
  }, [shopSubscriptions]);

  const resolvedStoreStatus: 'active' | 'pending' | 'expired' | 'suspended' | 'unsubscribed' = useMemo(() => {
    if (!myShop) return 'unsubscribed';
    if (myShop.storeStatus === 'suspended' || primarySubscription?.status === 'suspended') {
      return 'suspended';
    }
    if (
      myShop.hasActiveStore ||
      (primarySubscription &&
        (primarySubscription.status === 'active' || primarySubscription.status === 'trial') &&
        (primarySubscription.daysRemaining === null || primarySubscription.daysRemaining > 0))
    ) {
      return 'active';
    }
    if (primarySubscription?.status === 'pending_payment') {
      return 'pending';
    }
    if (
      primarySubscription?.status === 'expired' ||
      (primarySubscription?.expiresAt && Date.parse(primarySubscription.expiresAt) <= Date.now())
    ) {
      return 'expired';
    }
    return 'unsubscribed';
  }, [myShop, primarySubscription]);

  const daysRemaining = useMemo(() => {
    if (!primarySubscription) return null;
    if (primarySubscription.daysRemaining !== undefined && primarySubscription.daysRemaining !== null) {
      return Number(primarySubscription.daysRemaining);
    }
    if (primarySubscription.expiresAt) {
      const diff = Math.ceil((Date.parse(primarySubscription.expiresAt) - Date.now()) / 86_400_000);
      return Math.max(0, diff);
    }
    return null;
  }, [primarySubscription]);

  if (!myShop) {
    return (
      <div className="al-sagha-card p-8 sm:p-10 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] flex items-center justify-center text-[#B8860B] mx-auto">
          <Building2 className="w-7 h-7" />
        </div>
        <h2 className="text-lg sm:text-xl font-black text-[#111827]">
          {isAr ? 'أنشئ صفحة المحل المجانية أولاً لتفعيل المتجر الإلكتروني' : 'Create Your Free Shop Page First'}
        </h2>
        <p className="text-xs sm:text-sm text-[#4B5563] max-w-lg mx-auto leading-relaxed">
          {isAr
            ? 'يرتبط المتجر الإلكتروني بحساب المحل الخاص بك في دليل الصاغة. سجّل بيانات المحل الأساسية مجانًا ثم عد إلى هنا لتفعيل المتجر الإلكتروني.'
            : 'Your online store links to your shop directory profile. Complete your free shop details first, then activate your store subscription.'}
        </p>
        <button type="button" onClick={onSwitchToShopSetup} className="al-sagha-btn-primary text-sm px-6">
          <Building2 className="w-4 h-4" />
          <span>{isAr ? 'الانتقال إلى تسجيل بيانات المحل' : 'Go to Shop Setup'}</span>
        </button>
      </div>
    );
  }

  const activePlan: SaghaStorePlan = plans[0] || {
    id: 'plan_sagha_standard',
    nameAr: 'باقة المتجر الإلكتروني للصاغة',
    nameEn: 'Al-Sagha Online Store Plan',
    monthly_price_egp: 99,
    annual_price_egp: 990,
    max_products: 200,
    max_images_per_product: 8,
  };

  const monthlyPriceEgp = Number(
    activePlan.effectiveMonthlyPriceEgp ?? activePlan.monthlyPriceEgp ?? activePlan.monthly_price_egp ?? 99
  );
  const annualPriceEgp = Number(
    activePlan.effectiveAnnualPriceEgp ?? activePlan.annualPriceEgp ?? activePlan.annual_price_egp ?? 990
  );
  const maxProducts = Number(activePlan.maxProducts ?? activePlan.max_products ?? 200);
  const maxImagesPerProduct = Number(activePlan.maxImagesPerProduct ?? activePlan.max_images_per_product ?? 8);

  const handleSubscribeClick = async (billingPeriod: 'monthly' | 'annual') => {
    setSubError(null);
    setPreparingPeriod(billingPeriod);
    try {
      const res = await saghaService.prepareStoreSubscriptionOrder({
        shopId: myShop.id,
        planId: activePlan.id,
        billingPeriod,
      });

      const periodLabelAr = billingPeriod === 'annual' ? 'سنوي' : 'شهري';
      const periodLabelEn = billingPeriod === 'annual' ? 'Annual' : 'Monthly';

      const checkoutItem: PaymentItem = {
        id: activePlan.id,
        type: 'sagha_store',
        nameAr: `${activePlan.nameAr || 'باقة متجر الصاغة'} (${periodLabelAr})`,
        nameEn: `${activePlan.nameEn || 'Al-Sagha Store Plan'} (${periodLabelEn})`,
        amountEgp: res.amountEgp,
        amountUsd: res.amountUsdEquivalent,
        currency: 'EGP',
        shopId: myShop.id,
        billingPeriod,
        subscriptionId: res.subscriptionId,
        planId: activePlan.id,
      };

      onOpenCheckout(checkoutItem, () => {
        void onRefreshWorkspace();
      });
    } catch (err: any) {
      setSubError(err?.message || (isAr ? 'تعذر تجهيز طلب الاشتراك.' : 'Failed to prepare subscription order.'));
    } finally {
      setPreparingPeriod(null);
    }
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    setStoreSettingsMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1600, 0.85);
      const uploaded = await saghaService.uploadImage(dataUrl, 'shops');
      if (uploaded?.url) {
        setStoreBannerUrl(uploaded.url);
      }
    } catch (err: any) {
      setStoreSettingsMsg({ type: 'err', text: err?.message || 'تعذر رفع صورة بانر المتجر' });
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreSettingsMsg(null);
    const cleanedSlug = storeSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    setSavingStoreSettings(true);
    try {
      await saghaService.updateMyStoreSettings(myShop.id, {
        storeSlug: cleanedSlug || myShop.slug,
        store_slug: cleanedSlug || myShop.slug,
        storeNameAr: storeNameAr.trim() || myShop.nameAr,
        store_name_ar: storeNameAr.trim() || myShop.nameAr,
        storeNameEn: storeNameEn.trim() || null,
        store_name_en: storeNameEn.trim() || null,
        storeDescriptionAr: storeDescriptionAr.trim() || null,
        store_description_ar: storeDescriptionAr.trim() || null,
        storeDescriptionEn: storeDescriptionEn.trim() || null,
        store_description_en: storeDescriptionEn.trim() || null,
        storeBannerUrl: storeBannerUrl || null,
        store_banner_url: storeBannerUrl || null,
        storeAnnouncement: storeAnnouncement.trim() || null,
        store_announcement: storeAnnouncement.trim() || null,
      });
      await onRefreshWorkspace();
      setStoreSettingsMsg({
        type: 'ok',
        text: isAr
          ? 'تم حفظ إعدادات وهوية المتجر الإلكتروني بنجاح.'
          : 'Storefront settings saved successfully.',
      });
    } catch (err: any) {
      setStoreSettingsMsg({
        type: 'err',
        text: err?.message || (isAr ? 'تعذر حفظ إعدادات المتجر.' : 'Failed to save storefront settings.'),
      });
    } finally {
      setSavingStoreSettings(false);
    }
  };

  const renderStoreStatusBadge = () => {
    switch (resolvedStoreStatus) {
      case 'active':
        return (
          <span className="px-3 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-extrabold inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'نشط (Active)' : 'Active'}</span>
          </span>
        );
      case 'pending':
        return (
          <span className="px-3 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-extrabold">
            {isAr ? 'بانتظار الدفع (Pending)' : 'Pending Payment'}
          </span>
        );
      case 'expired':
        return (
          <span className="px-3 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
            {isAr ? 'منتهي (Expired)' : 'Expired'}
          </span>
        );
      case 'suspended':
        return (
          <span className="px-3 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
            {isAr ? 'موقوف إداريًا (Suspended)' : 'Suspended'}
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-lg bg-[#FAF8F4] border border-[#D8CEBA] text-[#6B7280] text-xs font-extrabold">
            {isAr ? 'غير مشترك (Unsubscribed)' : 'Unsubscribed'}
          </span>
        );
    }
  };

  const publicStorePath = `/al-sagha/stores/${(storeSlug || myShop.storeSlug || myShop.slug).trim()}`;

  return (
    <div className="space-y-6">
      {/* Pre-Expiry Warning Banner */}
      {resolvedStoreStatus === 'active' &&
        daysRemaining !== null &&
        daysRemaining <= 5 &&
        daysRemaining >= 0 && (
          <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#F59E0B] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm font-extrabold text-[#92400E] leading-relaxed">
                {isAr
                  ? `تنبيه: ينتهي اشتراك متجرك خلال ${daysRemaining} أيام — جدّد اشتراكك لضمان استمرار ظهور المتجر والمنتجات`
                  : `Notice: Your store subscription expires in ${daysRemaining} day(s) — renew manually to keep your storefront and products visible.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSubscribeClick('monthly')}
              className="al-sagha-btn-primary text-xs shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'تجديد الاشتراك الآن' : 'Renew Subscription'}</span>
            </button>
          </div>
        )}

      {/* Store Status & Subscription Lifecycle Card */}
      <div className="al-sagha-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D5] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FDF8EC] border border-[#E6D3A3] flex items-center justify-center text-[#B8860B]">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#111827]">
                {isAr ? 'المتجر الإلكتروني وحالة الاشتراك' : 'Online Store & Subscription Lifecycle'}
              </h2>
              <p className="text-xs text-[#6B7280]">
                {isAr
                  ? 'التجديد يدوي بالكامل بشفافية تامة — لا يوجد خصم تلقائي بدون موافقتك'
                  : 'Manual renewal only — never auto-charged without your explicit action'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {renderStoreStatusBadge()}
            {resolvedStoreStatus === 'active' && (
              <button
                type="button"
                onClick={() => onNavigatePath(publicStorePath)}
                className="al-sagha-btn-secondary text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#254E7A]" />
                <span>{isAr ? 'فتح المتجر العام' : 'Open Public Storefront'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Subscription Dates & Details Summary */}
        {primarySubscription && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] space-y-1">
              <span className="text-[11px] text-[#6B7280] font-bold block">
                {isAr ? 'الباقة الحالية' : 'Current Plan'}
              </span>
              <span className="text-xs sm:text-sm font-black text-[#111827]">
                {isAr
                  ? primarySubscription.planNameAr || activePlan.nameAr
                  : primarySubscription.planNameEn || activePlan.nameEn}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] space-y-1">
              <span className="text-[11px] text-[#6B7280] font-bold block">
                {isAr ? 'تاريخ التفعيل' : 'Starts At'}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#111827] al-sagha-num">
                {primarySubscription.startsAt
                  ? new Date(primarySubscription.startsAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')
                  : '—'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] space-y-1">
              <span className="text-[11px] text-[#6B7280] font-bold block">
                {isAr ? 'تاريخ الانتهاء' : 'Expires At'}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#111827] al-sagha-num">
                {primarySubscription.expiresAt
                  ? new Date(primarySubscription.expiresAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')
                  : '—'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FDF8EC] border border-[#E6D3A3] space-y-1">
              <span className="text-[11px] text-[#B45309] font-bold block">
                {isAr ? 'الأيام المتبقية' : 'Days Remaining'}
              </span>
              <span className="text-sm sm:text-base font-black text-[#B8860B] al-sagha-num">
                {daysRemaining !== null
                  ? isAr
                    ? `${daysRemaining} يوم`
                    : `${daysRemaining} days`
                  : '—'}
              </span>
            </div>
          </div>
        )}

        {subError && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-bold text-[#B91C1C]">
            {subError}
          </div>
        )}

        {/* Plan Cards (Monthly 99 EGP & Annual 990 EGP) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Monthly Plan Card */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#D8CEBA] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E8E2D5] text-[#111827] text-xs font-extrabold">
                  {isAr ? 'اشتراك شهري مرن' : 'Monthly Plan'}
                </span>
                <span className="text-xs font-bold text-[#6B7280] al-sagha-num">
                  {isAr ? '30 يومًا' : '30 Days'}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5 pt-1 al-sagha-num">
                <span className="text-3xl font-black text-[#111827]">{monthlyPriceEgp}</span>
                <span className="text-sm font-extrabold text-[#B8860B]">
                  {isAr ? 'ج.م / شهريًا' : 'EGP / month'}
                </span>
              </div>

              <ul className="space-y-1.5 text-xs text-[#4B5563] pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>
                    {isAr
                      ? `كتالوج متجر مستقل حتى ${maxProducts} منتج (${maxImagesPerProduct} صور لكل منتج)`
                      : `Independent catalog up to ${maxProducts} products (${maxImagesPerProduct} photos/item)`}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>
                    {isAr
                      ? 'دفع محلي مباشر بالجنيه المصري (Kashier 1:1) بدون مساس بعضوية المنصة'
                      : 'Direct EGP 1:1 checkout via Kashier isolated from platform membership'}
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={preparingPeriod !== null}
              onClick={() => handleSubscribeClick('monthly')}
              className="al-sagha-btn-primary w-full text-sm"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {preparingPeriod === 'monthly'
                  ? isAr
                    ? 'جارٍ تجهيز أمر الدفع...'
                    : 'Preparing order...'
                  : resolvedStoreStatus === 'active'
                  ? isAr
                    ? `تجديد يدوي شهري (${monthlyPriceEgp} ج.م)`
                    : `Manual Monthly Renewal (${monthlyPriceEgp} EGP)`
                  : isAr
                  ? `اشترك شهريًا (${monthlyPriceEgp} ج.م)`
                  : `Subscribe Monthly (${monthlyPriceEgp} EGP)`}
              </span>
            </button>
          </div>

          {/* Annual Plan Card */}
          <div className="rounded-2xl bg-[#FDF8EC] border-2 border-[#E6D3A3] p-5 flex flex-col justify-between gap-4 relative">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold">
                  {isAr ? 'اشتراك سنوي (وفر شهرين)' : 'Annual Plan (Save 2 Months)'}
                </span>
                <span className="text-xs font-bold text-[#B45309] al-sagha-num">
                  {isAr ? '365 يومًا' : '365 Days'}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5 pt-1 al-sagha-num">
                <span className="text-3xl font-black text-[#B8860B]">{annualPriceEgp}</span>
                <span className="text-sm font-extrabold text-[#111827]">
                  {isAr ? 'ج.م / سنويًا' : 'EGP / year'}
                </span>
              </div>

              <ul className="space-y-1.5 text-xs text-[#4B5563] pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>
                    {isAr
                      ? 'رابط SEO مخصص لمتجرك + تثبيت المنتجات المميزة في الواجهة'
                      : 'Custom SEO storefront URL + Featured pinned products showcase'}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>
                    {isAr
                      ? 'حاسبة تسعير استرشادية حية + لوحة إحصائيات الزيارات والاتصالات'
                      : 'Live merchant pricing calculator + store traffic & click analytics'}
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={preparingPeriod !== null}
              onClick={() => handleSubscribeClick('annual')}
              className="al-sagha-btn-primary w-full text-sm"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {preparingPeriod === 'annual'
                  ? isAr
                    ? 'جارٍ تجهيز أمر الدفع...'
                    : 'Preparing order...'
                  : resolvedStoreStatus === 'active'
                  ? isAr
                    ? `تجديد يدوي سنوي (${annualPriceEgp} ج.م)`
                    : `Manual Annual Renewal (${annualPriceEgp} EGP)`
                  : isAr
                  ? `اشترك سنويًا (${annualPriceEgp} ج.م)`
                  : `Subscribe Annually (${annualPriceEgp} EGP)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Independent Storefront Settings & SEO URL Form */}
      <form onSubmit={handleSaveStoreSettings} className="al-sagha-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D5] pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-[#111827]">
              {isAr ? 'إعدادات واجهة المتجر ورابط SEO المستقل' : 'Independent Storefront & SEO URL Settings'}
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {isAr
                ? 'خصّص اسم المتجر، البانر الترحيبي، شريط التنبيهات، والرابط المختصر الخاص بمتجرك'
                : 'Customize your storefront branding, hero banner, announcement bar, and SEO slug'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigatePath(publicStorePath)}
            className="al-sagha-btn-secondary text-xs"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#1E40AF]" />
            <span>{isAr ? 'معاينة المتجر العام' : 'Preview Storefront'}</span>
          </button>
        </div>

        {/* Store SEO Slug + Live URL Preview */}
        <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] space-y-2">
          <label className="block text-xs font-extrabold text-[#111827]">
            {isAr ? 'الرابط المخصص للمتجر (Store Slug)' : 'Independent Store Slug'}
          </label>
          <input
            type="text"
            dir="ltr"
            value={storeSlug}
            onChange={(e) => setStoreSlug(e.target.value)}
            placeholder="el-sagha-jewelry"
            className="al-sagha-input al-sagha-num text-left"
          />
          <div className="text-xs text-[#1E40AF] font-bold dir-ltr text-left al-sagha-num break-all">
            goldpulselive.com/al-sagha/stores/{storeSlug.trim() || myShop.slug}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {isAr ? 'اسم المتجر الإلكتروني (بالعربية)' : 'Store Name (Arabic)'}
            </label>
            <input
              type="text"
              value={storeNameAr}
              onChange={(e) => setStoreNameAr(e.target.value)}
              className="al-sagha-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {isAr ? 'اسم المتجر بالإنجليزية (اختياري)' : 'Store Name (English)'}
            </label>
            <input
              type="text"
              value={storeNameEn}
              onChange={(e) => setStoreNameEn(e.target.value)}
              className="al-sagha-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {isAr ? 'وصف المتجر الإلكتروني (بالعربية)' : 'Store Description (Arabic)'}
            </label>
            <textarea
              rows={3}
              value={storeDescriptionAr}
              onChange={(e) => setStoreDescriptionAr(e.target.value)}
              className="al-sagha-textarea"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {isAr ? 'وصف المتجر بالإنجليزية (اختياري)' : 'Store Description (English)'}
            </label>
            <textarea
              rows={3}
              value={storeDescriptionEn}
              onChange={(e) => setStoreDescriptionEn(e.target.value)}
              className="al-sagha-textarea"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#111827] mb-1.5">
            {isAr ? 'شريط تنبيه / إعلان المتجر (Store Announcement)' : 'Store Announcement Bar'}
          </label>
          <input
            type="text"
            value={storeAnnouncement}
            onChange={(e) => setStoreAnnouncement(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: متاح سبائك BTC مغلفة بجميع الأوزان — الاستلام داخل الفرع الرئيسي'
                : 'e.g. All sealed bullion weights in stock today at our main branch'
            }
            className="al-sagha-input"
          />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-[#111827] block">
            {isAr ? 'صورة بانر المتجر (Store Hero Banner)' : 'Store Hero Banner'}
          </span>
          {storeBannerUrl && (
            <img
              src={storeBannerUrl}
              alt="Store Banner"
              className="w-full max-h-44 object-cover rounded-xl border border-[#E8E2D5]"
            />
          )}
          <label className="al-sagha-btn-secondary text-xs cursor-pointer inline-flex">
            <Upload className="w-4 h-4 text-[#B8860B]" />
            <span>
              {uploadingBanner
                ? isAr
                  ? 'جارٍ الرفع...'
                  : 'Uploading...'
                : isAr
                ? 'رفع صورة بانر المتجر'
                : 'Upload Store Banner'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUploadBanner}
              className="hidden"
            />
          </label>
        </div>

        {storeSettingsMsg && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-bold ${
              storeSettingsMsg.type === 'ok'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {storeSettingsMsg.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingStoreSettings}
            className="al-sagha-btn-primary text-sm px-7"
          >
            <span>
              {savingStoreSettings
                ? isAr
                  ? 'جارٍ الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ إعدادات المتجر'
                : 'Save Store Settings'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};

// ============================================================================
// 2. PRODUCT & INVENTORY MANAGER + LIVE PRICING CALCULATOR (`products`)
// ============================================================================

interface ProductsTabProps {
  myShop: SaghaShop | null;
  bootstrap: SaghaBootstrapData | null;
  onSwitchToStoreTab: () => void;
  onNavigatePath: (path: string) => void;
}

const GOLD_TYPES = [
  { value: 'yellow_gold', labelAr: 'ذهب أصفر', labelEn: 'Yellow Gold' },
  { value: 'white_gold', labelAr: 'ذهب أبيض', labelEn: 'White Gold' },
  { value: 'rose_gold', labelAr: 'روز جولد', labelEn: 'Rose Gold' },
  { value: 'bullion_24k', labelAr: 'سبيكة 24', labelEn: '24K Bullion Bar' },
  { value: 'gold_coin', labelAr: 'جنيه ذهب', labelEn: 'Gold Sovereign Coin' },
];

const GOLD_TYPE_ALIAS_TO_CANONICAL: Record<string, string> = {
  'ذهب أصفر': 'yellow_gold',
  'ذهب أبيض': 'white_gold',
  'روز جولد': 'rose_gold',
  'سبيكة 24': 'bullion_24k',
  'جنيه ذهب': 'gold_coin',
};

export const SaghaMerchantProductsPanel: React.FC<ProductsTabProps> = ({
  myShop,
  bootstrap,
  onSwitchToStoreTab,
  onNavigatePath,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const liveGold = useSaghaLiveGold();

  const [products, setProducts] = useState<SaghaProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Product Form State
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [categoryId, setCategoryId] = useState(bootstrap?.categories?.[0]?.id || 'rings');
  const [pieceType, setPieceType] = useState('');
  const [goldType, setGoldType] = useState('yellow_gold');
  const [karat, setKarat] = useState<number>(21);
  const [weightGrams, setWeightGrams] = useState<string>('');
  const [brandOrMint, setBrandOrMint] = useState('');
  const [makingFeeEgp, setMakingFeeEgp] = useState<string>('0');
  const [additionalFeesEgp, setAdditionalFeesEgp] = useState<string>('0');
  const [finalPriceEgp, setFinalPriceEgp] = useState<string>('');
  const [stockStatus, setStockStatus] = useState<string>('in_stock');
  const [isFeatured, setIsFeatured] = useState<boolean>(false);
  const [sortOrder, setSortOrder] = useState<string>('0');
  const [imageItems, setImageItems] = useState<SaghaProductImageItem[]>([]);
  const [uploadingImgs, setUploadingImgs] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadProducts = async () => {
    if (!myShop?.id) return;
    setLoading(true);
    try {
      const list = await saghaService.getMyStoreProducts(myShop.id);
      setProducts(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myShop?.id]);

  // Live Merchant Pricing Calculator computations
  const liveGramRate = useMemo(() => {
    const k = Number(karat || 21);
    if (k === 24 && liveGold.sell24 > 0) return liveGold.sell24;
    if (k === 22 && liveGold.k22Sell > 0) return liveGold.k22Sell;
    if (k === 21 && liveGold.sell21 > 0) return liveGold.sell21;
    if (k === 18 && liveGold.sell18 > 0) return liveGold.sell18;
    if (k === 14 && liveGold.k14Sell > 0) return liveGold.k14Sell;
    return liveGold.getBuyRateForKarat(k);
  }, [karat, liveGold]);

  const numericWeight = Math.max(0, Number(weightGrams) || 0);
  const numericMakingFee = Math.max(0, Number(makingFeeEgp) || 0);
  const numericAdditionalFees = Math.max(0, Number(additionalFeesEgp) || 0);
  const rawGoldValueEgp = Math.round(liveGramRate * numericWeight);
  const estimatedIndicativePriceEgp = Math.round(
    rawGoldValueEgp + numericMakingFee + numericAdditionalFees
  );

  const resetForm = () => {
    setEditingProductId(null);
    setNameAr('');
    setNameEn('');
    setDescriptionAr('');
    setDescriptionEn('');
    setCategoryId(bootstrap?.categories?.[0]?.id || 'rings');
    setPieceType('');
    setGoldType('yellow_gold');
    setKarat(21);
    setWeightGrams('');
    setBrandOrMint('');
    setMakingFeeEgp('0');
    setAdditionalFeesEgp('0');
    setFinalPriceEgp('');
    setStockStatus('in_stock');
    setIsFeatured(false);
    setSortOrder('0');
    setImageItems([]);
    setFormMsg(null);
  };

  const openEditProduct = (prod: SaghaProduct) => {
    setEditingProductId(prod.id);
    setNameAr(prod.nameAr || prod.titleAr || '');
    setNameEn(prod.nameEn || prod.titleEn || '');
    setDescriptionAr(prod.descriptionAr || '');
    setDescriptionEn(prod.descriptionEn || '');
    setCategoryId(prod.categoryId || bootstrap?.categories?.[0]?.id || 'rings');
    setPieceType(prod.pieceType || '');
    const normalizedGoldType =
      GOLD_TYPE_ALIAS_TO_CANONICAL[String(prod.goldType || '').trim()] || prod.goldType || 'yellow_gold';
    setGoldType(normalizedGoldType);
    setKarat(prod.karat || 21);
    setWeightGrams(String(prod.weightGrams || ''));
    setBrandOrMint(prod.brandOrMint || prod.brand || '');
    setMakingFeeEgp(String(prod.makingFeeEgp ?? 0));
    setAdditionalFeesEgp(String(prod.additionalFeesEgp ?? 0));
    setFinalPriceEgp(String(prod.storedFinalPriceEgp || prod.finalPriceEgp || prod.priceEgp || ''));
    setStockStatus(prod.stockStatus || 'in_stock');
    setIsFeatured(Boolean(prod.isFeatured));
    setSortOrder(String(prod.sortOrder ?? 0));
    setImageItems(
      prod.imageItems && prod.imageItems.length > 0
        ? prod.imageItems
        : (prod.images || []).map((url, idx) => ({ url, isPrimary: idx === 0, sortOrder: idx }))
    );
    setFormMsg(null);
    setShowEditor(true);
  };

  const handleUploadProductImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImgs(true);
    setFormMsg(null);
    try {
      const slice = Array.from(files).slice(0, Math.max(0, 8 - imageItems.length));
      const added: SaghaProductImageItem[] = [];
      for (const f of slice) {
        const dataUrl = await compressImageFileToDataUrl(f, 1400, 0.85);
        const uploaded = await saghaService.uploadImage(dataUrl, 'products');
        if (uploaded?.url) {
          added.push({
            url: uploaded.url,
            isPrimary: imageItems.length === 0 && added.length === 0,
            sortOrder: imageItems.length + added.length,
          });
        }
      }
      setImageItems((prev) => [...prev, ...added]);
    } catch (err: any) {
      setFormMsg({ type: 'err', text: err?.message || 'تعذر رفع صور المنتج' });
    } finally {
      setUploadingImgs(false);
      e.target.value = '';
    }
  };

  const setPrimaryImage = (idx: number) => {
    setImageItems((prev) => prev.map((im, i) => ({ ...im, isPrimary: i === idx })));
  };

  const moveImageOrder = (idx: number, dir: -1 | 1) => {
    setImageItems((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((im, i) => ({ ...im, sortOrder: i }));
    });
  };

  const removeImage = (idx: number) => {
    setImageItems((prev) => {
      const filtered = prev.filter((_, i) => i !== idx);
      if (filtered.length > 0 && !filtered.some((x) => x.isPrimary)) {
        filtered[0] = { ...filtered[0], isPrimary: true };
      }
      return filtered.map((im, i) => ({ ...im, sortOrder: i }));
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myShop?.id) return;
    setFormMsg(null);

    if (nameAr.trim().length < 3) {
      setFormMsg({
        type: 'err',
        text: isAr ? 'اسم المنتج بالعربية مطلوب (3 أحرف على الأقل).' : 'Arabic product name is required.',
      });
      return;
    }
    if (numericWeight <= 0) {
      setFormMsg({
        type: 'err',
        text: isAr ? 'يرجى إدخال وزن صحيح بالجرام.' : 'Valid weight in grams is required.',
      });
      return;
    }
    const priceNum = Number(finalPriceEgp);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFormMsg({
        type: 'err',
        text: isAr ? 'يرجى تحديد السعر النهائي المعروض للعميل بالجنيه المصري.' : 'Final price in EGP is required.',
      });
      return;
    }
    if (imageItems.length === 0) {
      setFormMsg({
        type: 'err',
        text: isAr ? 'يرجى رفع صورة واحدة على الأقل للمنتج.' : 'Please upload at least one product photo.',
      });
      return;
    }

    const orderedImages = [...imageItems].sort(
      (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)) || (a.sortOrder || 0) - (b.sortOrder || 0)
    );

    const payload = {
      shopId: myShop.id,
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || null,
      descriptionAr: descriptionAr.trim() || null,
      descriptionEn: descriptionEn.trim() || null,
      categoryId,
      pieceType: pieceType.trim() || null,
      goldType,
      karat: Number(karat),
      weightGrams: numericWeight,
      brandOrMint: brandOrMint.trim() || null,
      pricingMode: 'merchant_fixed',
      referenceGoldPriceEgp: liveGramRate > 0 ? liveGramRate : null,
      makingFeeEgp: numericMakingFee,
      additionalFeesEgp: numericAdditionalFees,
      finalPriceEgp: Math.round(priceNum),
      stockStatus,
      isFeatured,
      sortOrder: Number(sortOrder) || 0,
      images: orderedImages.map((im) => ({
        url: im.url,
        imageUrl: im.url,
        isPrimary: Boolean(im.isPrimary),
      })),
    };

    setSavingProduct(true);
    try {
      if (editingProductId) {
        await saghaService.updateStoreProduct(editingProductId, payload);
      } else {
        await saghaService.createStoreProduct(payload);
      }
      resetForm();
      setShowEditor(false);
      await loadProducts();
    } catch (err: any) {
      setFormMsg({
        type: 'err',
        text: err?.message || (isAr ? 'تعذر حفظ المنتج.' : 'Failed to save product.'),
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickProductAction = async (prod: SaghaProduct, action: SaghaProductAction) => {
    setBusyId(prod.id);
    try {
      await saghaService.performProductAction(prod.id, action);
      await loadProducts();
    } catch (err: any) {
      // Fallback to updateStoreProduct if /action endpoint returns 404
      if (err?.status === 404) {
        try {
          const fallbackBody: Record<string, any> = {};
          if (action === 'mark_sold') fallbackBody.stockStatus = 'sold';
          else if (action === 'mark_in_stock') fallbackBody.stockStatus = 'in_stock';
          else if (action === 'mark_out_of_stock') fallbackBody.stockStatus = 'out_of_stock';
          else if (action === 'hide') fallbackBody.stockStatus = 'hidden';
          else if (action === 'toggle_featured') fallbackBody.isFeatured = !prod.isFeatured;
          await saghaService.updateStoreProduct(prod.id, fallbackBody);
          await loadProducts();
          return;
        } catch (innerErr: any) {
          alert(innerErr?.message || 'تعذر تحديث حالة المنتج');
          return;
        }
      }
      alert(err?.message || 'تعذر تنفيذ الإجراء');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm(isAr ? 'هل أنت متأكد من حذف هذا المنتج نهائيًا من المتجر؟' : 'Delete this product?')) {
      return;
    }
    setBusyId(id);
    try {
      await saghaService.deleteStoreProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      alert(err?.message || 'تعذر حذف المنتج');
    } finally {
      setBusyId(null);
    }
  };

  if (!myShop) {
    return (
      <div className="al-sagha-card p-8 text-center space-y-3">
        <Store className="w-10 h-10 text-[#1E40AF] mx-auto" />
        <p className="text-base font-extrabold text-[#111827]">
          {isAr ? 'يرجى تسجيل المحل وتفعيل المتجر الإلكتروني لإدارة المنتجات' : 'Set up your shop & store first'}
        </p>
        <button type="button" onClick={onSwitchToStoreTab} className="al-sagha-btn-primary text-xs sm:text-sm">
          <span>{isAr ? 'الانتقال إلى المتجر والاشتراك' : 'Go to Store & Subscription'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!myShop.hasActiveStore && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#4B5563]">
              <span className="font-extrabold text-[#B45309] block">
                {isAr ? 'اشتراك المتجر الإلكتروني غير نشط حاليًا' : 'Store Subscription Inactive'}
              </span>
              <span>
                {isAr
                  ? 'يتطلب إضافة منتجات جديدة وعرضها للجمهور تفعيل باقة المتجر الإلكتروني (99 ج.م شهريًا).'
                  : 'Adding and publishing catalog products requires an active store subscription (99 EGP/month).'}
              </span>
            </div>
          </div>
          <button type="button" onClick={onSwitchToStoreTab} className="al-sagha-btn-primary text-xs">
            <CreditCard className="w-4 h-4" />
            <span>{isAr ? 'تفعيل اشتراك المتجر' : 'Activate Store Plan'}</span>
          </button>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="al-sagha-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[#111827]">
            {isAr ? 'إدارة المنتجات والمخزون' : 'Products & Inventory Manager'} ({products.length})
          </h2>
          <p className="text-xs text-[#6B7280]">
            {isAr
              ? 'أضف المشغولات والسبائك مع حاسبة التسعير الاسترشادية اللحظية وتحكم بحالة التوفر والتمييز'
              : 'Manage jewelry & bullion catalog items, stock states, featured pins, and indicative pricing'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showEditor) {
              setShowEditor(false);
              resetForm();
            } else {
              resetForm();
              setShowEditor(true);
            }
          }}
          className="al-sagha-btn-primary text-xs sm:text-sm"
        >
          <Plus className="w-4 h-4" />
          <span>
            {showEditor
              ? isAr
                ? 'إغلاق نموذج المنتج'
                : 'Close Editor'
              : isAr
              ? '+ إضافة منتج جديد'
              : '+ Add New Product'}
          </span>
        </button>
      </div>

      {/* Add / Edit Product Form + Built-In Live Merchant Pricing Calculator */}
      {showEditor && (
        <form onSubmit={handleSaveProduct} className="al-sagha-card p-6 sm:p-7 space-y-6">
          <div className="border-b border-[#E8E2D5] pb-3 flex items-center justify-between">
            <h3 className="text-base sm:text-lg font-black text-[#111827]">
              {editingProductId
                ? isAr
                  ? 'تعديل بيانات المنتج'
                  : 'Edit Store Product'
                : isAr
                ? 'إضافة منتج جديد للمتجر'
                : 'Add New Store Product'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'اسم المنتج بالعربية *' : 'Product Name (Arabic) *'}
              </label>
              <input
                type="text"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder={isAr ? 'مثال: سبيكة ذهب عيار 24 مغلفة BTC وزن 10 جرام' : 'Product title in Arabic'}
                className="al-sagha-input"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'اسم المنتج بالإنجليزية (اختياري)' : 'Product Name (English)'}
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="al-sagha-input"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'التصنيف *' : 'Category *'}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="al-sagha-select"
              >
                {(bootstrap?.categories || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.nameAr : c.nameEn || c.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'نوع القطعة (Piece Type)' : 'Piece Type'}
              </label>
              <input
                type="text"
                value={pieceType}
                onChange={(e) => setPieceType(e.target.value)}
                placeholder={isAr ? 'خاتم، غويشة، سبيكة، جنيه...' : 'Ring, Bangle, Bar...'}
                className="al-sagha-input"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'نوع الذهب (Gold Type)' : 'Gold Type'}
              </label>
              <select
                value={goldType}
                onChange={(e) => setGoldType(e.target.value)}
                className="al-sagha-select"
              >
                {GOLD_TYPES.map((gt) => (
                  <option key={gt.value} value={gt.value}>
                    {isAr ? gt.labelAr : gt.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'العيار *' : 'Karat *'}
              </label>
              <select
                value={karat}
                onChange={(e) => setKarat(Number(e.target.value))}
                className="al-sagha-select al-sagha-num"
              >
                {[24, 22, 21, 18, 14].map((k) => (
                  <option key={k} value={k}>
                    {formatSaghaKarat(k, isAr)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'الوزن بالجرام (جم) *' : 'Weight (g) *'}
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="10.00"
                className="al-sagha-input al-sagha-num"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'الماركة / المصنع (Brand / Mint)' : 'Brand or Mint'}
              </label>
              <input
                type="text"
                value={brandOrMint}
                onChange={(e) => setBrandOrMint(e.target.value)}
                placeholder="BTC, SAM, Lazurde..."
                className="al-sagha-input"
              />
            </div>
          </div>

          {/* Built-In Optional Live Merchant Pricing Calculator */}
          <div className="rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black text-[#111827]">
                <Calculator className="w-5 h-5 text-[#B8860B]" />
                <span>
                  {isAr
                    ? 'حاسبة التسعير الاسترشادية اللحظية للتاجر (اختيارية)'
                    : 'Live Indicative Merchant Pricing Calculator (Optional)'}
                </span>
              </div>
              <span className="text-xs font-extrabold text-[#B8860B] al-sagha-num">
                {isAr ? 'سعر الجرام الخام الحي:' : 'Live Raw Gram:'}{' '}
                {liveGramRate > 0 ? formatSaghaPrice(liveGramRate, isAr) : '—'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4B5563] mb-1">
                  {isAr ? 'إجمالي المصنعية للقطعة (ج.م)' : 'Total Making Fee (EGP)'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={makingFeeEgp}
                  onChange={(e) => setMakingFeeEgp(e.target.value)}
                  className="al-sagha-input al-sagha-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4B5563] mb-1">
                  {isAr ? 'الرسوم الإضافية / الدمغة والضريبة (ج.م)' : 'Additional Fees / Stamp (EGP)'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={additionalFeesEgp}
                  onChange={(e) => setAdditionalFeesEgp(e.target.value)}
                  className="al-sagha-input al-sagha-num"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#111827] mb-1">
                  {isAr ? 'السعر النهائي المعروض للعميل (ج.م) *' : 'Final Customer Price (EGP) *'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={finalPriceEgp}
                  onChange={(e) => setFinalPriceEgp(e.target.value)}
                  placeholder={estimatedIndicativePriceEgp > 0 ? String(estimatedIndicativePriceEgp) : '0'}
                  className="al-sagha-input al-sagha-num font-black border-[#B8860B]"
                />
              </div>
            </div>

            {/* Real-time Formula Breakdown */}
            <div className="rounded-xl bg-[#FFFFFF] border border-[#E8E2D5] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1 text-xs text-[#4B5563] al-sagha-num">
                <div>
                  {isAr ? 'قيمة الذهب الخام:' : 'Raw Gold Value:'}{' '}
                  <strong>{formatSaghaPrice(liveGramRate, isAr)}</strong> ×{' '}
                  <strong>{formatSaghaWeight(numericWeight, isAr)}</strong> ={' '}
                  <strong className="text-[#111827]">{formatSaghaPrice(rawGoldValueEgp, isAr)}</strong>
                </div>
                <div>
                  + {isAr ? 'المصنعية:' : 'Making Fee:'}{' '}
                  <strong>{formatSaghaPrice(numericMakingFee, isAr)}</strong> +{' '}
                  {isAr ? 'الرسوم الإضافية:' : 'Extra Fees:'}{' '}
                  <strong>{formatSaghaPrice(numericAdditionalFees, isAr)}</strong> ={' '}
                  <span className="text-sm font-black text-[#B8860B]">
                    {isAr ? 'السعر التقديري الاسترشادي: ' : 'Indicative Total: '}
                    {formatSaghaPrice(estimatedIndicativePriceEgp, isAr)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={estimatedIndicativePriceEgp <= 0}
                onClick={() => setFinalPriceEgp(String(estimatedIndicativePriceEgp))}
                className="al-sagha-btn-secondary text-xs shrink-0"
              >
                <Calculator className="w-4 h-4" />
                <span>{isAr ? 'استخدام كسعر نهائي' : 'Use as Final Price'}</span>
              </button>
            </div>

            {/* Mandatory Clear Non-Binding Notice */}
            <p className="text-[11px] sm:text-xs font-bold text-[#92400E] leading-relaxed">
              هذا الحساب تقديري استرشادي غير ملزم بناءً على مؤشر GoldPulse Live اللحظي؛ السعر النهائي المعروض للعميل يحدده التاجر وتحت مسؤوليته.
            </p>
          </div>

          {/* Stock Status, Featured Pin & Display Order */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'حالة التوفر في المخزون' : 'Stock Status'}
              </label>
              <select
                value={stockStatus}
                onChange={(e) => setStockStatus(e.target.value)}
                className="al-sagha-select"
              >
                <option value="in_stock">{isAr ? 'متوفر (in_stock)' : 'In Stock'}</option>
                <option value="made_to_order">{isAr ? 'متاح بالطلب (made_to_order)' : 'Made to Order'}</option>
                <option value="out_of_stock">{isAr ? 'غير متوفر / نفد (out_of_stock)' : 'Out of Stock'}</option>
                <option value="sold">{isAr ? 'مباع (sold)' : 'Sold'}</option>
                <option value="hidden">{isAr ? 'مخفي من المتجر (hidden)' : 'Hidden'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'ترتيب العرض (Sort Order)' : 'Sort Order'}
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="al-sagha-input al-sagha-num"
              />
            </div>

            <div className="flex items-end">
              <label className="min-h-[44px] w-full px-4 rounded-xl bg-[#FDF8EC] border border-[#E6D3A3] flex items-center gap-2.5 text-xs font-extrabold text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#B8860B]"
                />
                <Pin className="w-4 h-4 text-[#B8860B]" />
                <span>{isAr ? 'إبراز وتثبيت كمميز في المتجر' : 'Pin as Featured in Store'}</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'وصف المنتج بالعربية' : 'Description (Arabic)'}
              </label>
              <textarea
                rows={3}
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="al-sagha-textarea"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1">
                {isAr ? 'وصف المنتج بالإنجليزية (اختياري)' : 'Description (English)'}
              </label>
              <textarea
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="al-sagha-textarea"
              />
            </div>
          </div>

          {/* Multi-Image Upload + Primary & Order Controls */}
          <div className="space-y-3 pt-2 border-t border-[#F2EDE2]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#111827]">
                {isAr
                  ? `صور المنتج (${imageItems.length}/8) — اختر الصورة الرئيسية ورتب العرض`
                  : `Product Photos (${imageItems.length}/8) — Select Primary & Order`}
              </span>
              <label className="al-sagha-btn-secondary text-xs cursor-pointer">
                <Upload className="w-4 h-4 text-[#B8860B]" />
                <span>
                  {uploadingImgs
                    ? isAr
                      ? 'جارٍ الرفع...'
                      : 'Uploading...'
                    : isAr
                    ? 'إضافة صور المنتج'
                    : 'Upload Product Photos'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleUploadProductImages}
                  className="hidden"
                />
              </label>
            </div>

            {imageItems.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {imageItems.map((im, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border-2 p-2 space-y-2 bg-[#FAF8F4] ${
                      im.isPrimary ? 'border-[#B8860B]' : 'border-[#E8E2D5]'
                    }`}
                  >
                    <img
                      src={im.url}
                      alt=""
                      className="w-full aspect-[4/3] object-cover rounded-lg bg-[#FFFFFF]"
                    />
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(idx)}
                        className={`px-2 py-1 rounded font-bold cursor-pointer ${
                          im.isPrimary
                            ? 'bg-[#B8860B] text-white'
                            : 'bg-[#FFFFFF] text-[#4B5563] border border-[#D8CEBA]'
                        }`}
                      >
                        {im.isPrimary ? (isAr ? 'رئيسية ★' : 'Primary ★') : isAr ? 'تعيين رئيسية' : 'Set Primary'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImageOrder(idx, -1)}
                          className="p-1 rounded bg-[#FFFFFF] border border-[#D8CEBA] disabled:opacity-40 cursor-pointer"
                          title={isAr ? 'تقديم' : 'Move up'}
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === imageItems.length - 1}
                          onClick={() => moveImageOrder(idx, 1)}
                          className="p-1 rounded bg-[#FFFFFF] border border-[#D8CEBA] disabled:opacity-40 cursor-pointer"
                          title={isAr ? 'تأخير' : 'Move down'}
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="p-1 rounded bg-[#FEF2F2] text-[#B91C1C] cursor-pointer"
                          title={isAr ? 'حذف' : 'Remove'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formMsg && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold ${
                formMsg.type === 'ok'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
              }`}
            >
              {formMsg.text}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="al-sagha-btn-secondary text-xs sm:text-sm"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={savingProduct}
              className="al-sagha-btn-primary text-xs sm:text-sm px-7"
            >
              <span>
                {savingProduct
                  ? isAr
                    ? 'جارٍ الحفظ...'
                    : 'Saving...'
                  : editingProductId
                  ? isAr
                    ? 'حفظ تعديلات المنتج'
                    : 'Save Changes'
                  : isAr
                  ? 'نشر المنتج في المتجر'
                  : 'Publish Product'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Store Products Inventory List */}
      {loading ? (
        <div className="al-sagha-card h-56 al-sagha-skeleton" />
      ) : products.length === 0 ? (
        <div className="al-sagha-card p-10 text-center space-y-3">
          <Coins className="w-10 h-10 text-[#B8860B] mx-auto" />
          <p className="text-base font-extrabold text-[#111827]">
            {isAr ? 'لم تضف أي منتجات في متجرك بعد' : 'No products in your store yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((prod) => {
            const busy = busyId === prod.id;
            return (
              <div key={prod.id} className="al-sagha-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-20 h-20 rounded-xl bg-[#F4F0E8] border border-[#E8E2D5] overflow-hidden shrink-0 flex items-center justify-center">
                      {prod.primaryImageUrl ? (
                        <img src={prod.primaryImageUrl} alt={prod.nameAr} className="w-full h-full object-cover" />
                      ) : (
                        <Coins className="w-6 h-6 text-[#B8860B]" />
                      )}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {renderProductStockBadge(prod.stockStatus, prod.inStock, isAr)}
                        {prod.isFeatured && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FDF8EC] border border-[#E6D3A3] text-[#B8860B] text-[11px] font-extrabold inline-flex items-center gap-1">
                            <Pin className="w-3 h-3" />
                            <span>{isAr ? 'مثبت كمميز' : 'Pinned Featured'}</span>
                          </span>
                        )}
                        <span className="text-xs font-bold text-[#B8860B] al-sagha-num">
                          {formatSaghaKarat(prod.karat, isAr)} • {formatSaghaWeight(prod.weightGrams, isAr)}
                        </span>
                      </div>

                      <h4
                        onClick={() => onNavigatePath(`/al-sagha/products/${prod.slug}`)}
                        className="text-sm sm:text-base font-extrabold text-[#111827] hover:text-[#1E40AF] cursor-pointer truncate"
                      >
                        {isAr ? prod.nameAr : prod.nameEn || prod.nameAr}
                      </h4>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B7280] al-sagha-num">
                        <span className="font-black text-[#111827]">
                          {formatSaghaPrice(prod.finalPriceEgp, isAr)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" />
                          <span>{prod.viewsCount || 0}</span>
                        </span>
                        {prod.moderationStatus && prod.moderationStatus !== 'approved' && (
                          <span className="text-[#B45309] font-bold">
                            ({prod.moderationStatus})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Inventory Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openEditProduct(prod)}
                      className="al-sagha-btn-secondary text-xs py-2"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل' : 'Edit'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickProductAction(prod, 'toggle_featured')}
                      className="al-sagha-btn-secondary text-xs py-2"
                    >
                      <Pin className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>{prod.isFeatured ? (isAr ? 'إلغاء التثبيت' : 'Unpin') : isAr ? 'تثبيت كمميز' : 'Pin Featured'}</span>
                    </button>

                    {prod.stockStatus !== 'in_stock' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickProductAction(prod, 'mark_in_stock')}
                        className="al-sagha-btn-secondary text-xs py-2 text-[#047857]"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        <span>{isAr ? 'متوفر' : 'In Stock'}</span>
                      </button>
                    )}

                    {prod.stockStatus !== 'sold' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickProductAction(prod, 'mark_sold')}
                        className="al-sagha-btn-blue text-xs py-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تحديد كمباع' : 'Mark Sold'}</span>
                      </button>
                    )}

                    {prod.stockStatus !== 'out_of_stock' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickProductAction(prod, 'mark_out_of_stock')}
                        className="al-sagha-btn-secondary text-xs py-2"
                      >
                        <PackageX className="w-3.5 h-3.5" />
                        <span>{isAr ? 'نفد' : 'Out of Stock'}</span>
                      </button>
                    )}

                    {prod.stockStatus !== 'hidden' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickProductAction(prod, 'hide')}
                        className="al-sagha-btn-secondary text-xs py-2"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إخفاء' : 'Hide'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteProduct(prod.id)}
                      className="al-sagha-btn-secondary text-xs py-2 text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {prod.rejectionReason && (
                  <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                    <strong>{isAr ? 'سبب الرفض الإداري: ' : 'Moderation Note: '}</strong>
                    <span>{prod.rejectionReason}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. MERCHANT ANALYTICS PANEL (`analytics`)
// ============================================================================

export const SaghaMerchantAnalyticsPanel: React.FC<{
  shopId?: string;
  onNavigatePath: (path: string) => void;
}> = ({ shopId, onNavigatePath }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const [analytics, setAnalytics] = useState<{
    shopViews: number;
    storeVisits: number;
    productViews: number;
    listingViews: number;
    phoneClicks: number;
    whatsappClicks: number;
    shareClicks: number;
    topProducts: SaghaProduct[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await saghaService.getMerchantAnalytics(shopId);
      setAnalytics(res);
    } catch (err: any) {
      setError(err?.message || (isAr ? 'تعذر تحميل الإحصائيات حاليًا.' : 'Could not load analytics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId]);

  if (loading) {
    return <div className="al-sagha-card h-64 al-sagha-skeleton" />;
  }

  if (error) {
    return (
      <div className="al-sagha-card p-8 text-center space-y-3">
        <p className="text-sm font-bold text-[#B91C1C]">{error}</p>
        <button type="button" onClick={loadAnalytics} className="al-sagha-btn-secondary text-xs">
          <RefreshCw className="w-4 h-4" />
          <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
        </button>
      </div>
    );
  }

  const kpiCards = [
    {
      label: isAr ? 'مشاهدات صفحة المحل' : 'Shop Profile Views',
      val: analytics?.shopViews ?? 0,
      icon: Building2,
      color: 'text-[#1E40AF]',
    },
    {
      label: isAr ? 'زيارات المتجر' : 'Storefront Visits',
      val: analytics?.storeVisits ?? 0,
      icon: Store,
      color: 'text-[#B8860B]',
    },
    {
      label: isAr ? 'مشاهدات المنتجات' : 'Product Views',
      val: analytics?.productViews ?? 0,
      icon: Coins,
      color: 'text-[#B8860B]',
    },
    {
      label: isAr ? 'مشاهدات الإعلانات' : 'Listing Views',
      val: analytics?.listingViews ?? 0,
      icon: Eye,
      color: 'text-[#4B5563]',
    },
    {
      label: isAr ? 'ضغطات الاتصال' : 'Phone Clicks',
      val: analytics?.phoneClicks ?? 0,
      icon: PhoneCall,
      color: 'text-[#1E40AF]',
    },
    {
      label: isAr ? 'ضغطات واتساب' : 'WhatsApp Clicks',
      val: analytics?.whatsappClicks ?? 0,
      icon: MessageCircle,
      color: 'text-[#047857]',
    },
    {
      label: isAr ? 'مشاركات الروابط' : 'Share Clicks',
      val: analytics?.shareClicks ?? 0,
      icon: Share2,
      color: 'text-[#6B7280]',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {kpiCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="al-sagha-card p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#6B7280]">
                <span>{card.label}</span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <div className="text-2xl font-black text-[#111827] al-sagha-num">
                {Number(card.val).toLocaleString('en-US')}
              </div>
            </div>
          );
        })}
      </div>

      {/* Top Viewed Products Table */}
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#B8860B]" />
          <h3 className="text-base font-black text-[#111827]">
            {isAr ? 'المنتجات الأكثر مشاهدة في متجرك' : 'Top Viewed Store Products'}
          </h3>
        </div>

        {analytics?.topProducts && analytics.topProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E8E2D5] text-[#6B7280]">
                  <th className="py-2.5 text-start font-bold">{isAr ? 'المنتج' : 'Product'}</th>
                  <th className="py-2.5 text-start font-bold">{isAr ? 'العيار والوزن' : 'Spec'}</th>
                  <th className="py-2.5 text-start font-bold">{isAr ? 'السعر' : 'Price'}</th>
                  <th className="py-2.5 text-start font-bold">{isAr ? 'المشاهدات' : 'Views'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE2]">
                {analytics.topProducts.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => onNavigatePath(`/al-sagha/products/${p.slug}`)}
                    className="hover:bg-[#FAF8F4] cursor-pointer"
                  >
                    <td className="py-3 font-extrabold text-[#111827]">
                      {isAr ? p.nameAr : p.nameEn || p.nameAr}
                    </td>
                    <td className="py-3 text-[#4B5563] al-sagha-num">
                      {formatSaghaKarat(p.karat, isAr)} • {formatSaghaWeight(p.weightGrams, isAr)}
                    </td>
                    <td className="py-3 font-bold text-[#B8860B] al-sagha-num">
                      {formatSaghaPrice(p.finalPriceEgp, isAr)}
                    </td>
                    <td className="py-3 font-black text-[#1E40AF] al-sagha-num">
                      {Number(p.viewsCount || 0).toLocaleString('en-US')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[#6B7280] py-4 text-center">
            {isAr
              ? 'ستظهر هنا أكثر منتجات متجرك مشاهدة فور تسجيل زيارات العملاء.'
              : 'Your top viewed store products will appear here once visitors browse your catalog.'}
          </p>
        )}
      </div>
    </div>
  );
};
