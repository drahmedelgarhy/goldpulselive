import { SubscriptionDetail } from '../types/dashboard';
import { authService } from './authService';

export interface PlanPackage {
  id: string;
  name: string;
  nameEn: string;
  descriptionAr?: string;
  price: number;
  priceYearly?: number;
  durationDays?: number;
  billingPeriod: string;
  badge?: string;
  isPopular?: boolean;
  isBestValue?: boolean;
  isActive?: boolean;
  sortOrder?: number;
  color: string;
  borderGlow: string;
  iconName?: string;
  features: string[];
  notIncluded?: string[];
  limits?: {
    tradingSignalsLimit?: number | 'unlimited';
    aiAnalysesLimit?: number | 'unlimited';
    aiTokensIncluded?: number;
    hasAiAccess?: boolean;
    hasCommunityAccess?: boolean;
    hasChatAccess?: boolean;
    hasAcademyAccess?: boolean;
    hasVipSignalsAccess?: boolean;
  };
}

export const DEFAULT_MEMBERSHIP_PLANS: PlanPackage[] = [
  {
    id: 'Free',
    name: 'العضوية المجانية',
    nameEn: 'Free Plan',
    descriptionAr: 'الباقة المجانية الافتراضية لجميع المسجلين دون أي تكلفة',
    price: 0,
    priceYearly: 0,
    durationDays: 365,
    billingPeriod: 'مجانية',
    isActive: true,
    sortOrder: 1,
    color: 'from-gray-700 to-gray-900',
    borderGlow: 'border-gray-800',
    features: [
      'وصول لأسعار الذهب والعملات المباشرة',
      'مقالات الأكاديمية التعليمية الأساسية',
      'أخبار وتقارير الأسواق الاقتصادية',
      'حاسبات التداول وإدارة المخاطر',
      'تصفح مجتمع التداول العادي',
    ],
    notIncluded: [
      'توصيات وإشارات التداول اللحظية',
      'تحليلات الذكاء الاصطناعي الفنية',
      'تنبيهات SMS وتليجرام الفورية',
      'دعم فني خاص أولوية VIP',
      'تقارير اتجاه الذهب اليومية الحصرية',
    ],
    limits: {
      tradingSignalsLimit: 0,
      aiAnalysesLimit: 1,
      aiTokensIncluded: 5,
      hasAiAccess: false,
      hasCommunityAccess: true,
      hasChatAccess: false,
      hasAcademyAccess: true,
      hasVipSignalsAccess: false,
    }
  },
  {
    id: 'GoldPulse Plus',
    name: 'عضوية نبض الذهب بلس — بدون إعلانات',
    nameEn: 'GoldPulse Plus — Ad-Free',
    descriptionAr: 'إزالة جميع الإعلانات نهائياً وفتح جميع المميزات المستقبلية في الموقع والتطبيق (خصم 30% سنوياً)',
    price: 1.99,
    priceYearly: 16.72,
    durationDays: 30,
    billingPeriod: 'شهرية',
    badge: 'خصم 30% سنوياً',
    isPopular: true,
    isBestValue: true,
    isActive: true,
    sortOrder: 2,
    color: 'from-[#F5C443]/20 via-[#0A1628] to-[#050A14]',
    borderGlow: 'border-[#F5C443]',
    features: [
      'إزالة جميع الإعلانات نهائياً في الموقع وتطبيقي الآيفون والأندرويد',
      'فتح جميع المميزات والأدوات الاحترافية المستقبلية في الموقع تلقائياً',
      'اشتراك سنوي بخصم 30% ($16.72/سنة — يعادل $1.39/شهر فقط)',
      'مزامنة فورية للاشتراك والمحفظة والتنبيهات عبر جميع أجهزتك بحساب واحد',
    ],
    limits: {
      tradingSignalsLimit: 'unlimited',
      aiAnalysesLimit: 'unlimited',
      aiTokensIncluded: 200,
      hasAiAccess: true,
      hasCommunityAccess: false,
      hasChatAccess: false,
      hasAcademyAccess: true,
      hasVipSignalsAccess: true,
    }
  },
  {
    id: 'Gold Membership',
    name: 'عضوية Gold الاحترافية',
    nameEn: 'Gold Membership',
    descriptionAr: 'للمتداولين الباحثين عن إشارات دقيقة وتحليلات يومية',
    price: 19.99,
    priceYearly: 199,
    durationDays: 30,
    billingPeriod: 'شهرية',
    badge: 'الأكثر شعبية',
    isPopular: false,
    isActive: false,
    sortOrder: 3,
    color: 'from-[#F5C443]/20 via-[#0A1628] to-[#050A14]',
    borderGlow: 'border-[#F5C443]',
    features: [
      'جميع مميزات العضوية المجانية',
      'إشارات وتوصيات الذهب والعملات اليومية',
      'نسبة نجاح عالية تصل إلى 92.5%',
      'تحديد أهداف الربح وقف الخسارة بدقة',
      'تنبيهات فورية على التليجرام والتطبيق',
      'وصول كامل لمقالات الأكاديمية المتقدمة',
      'دعم فني سريع عبر التذاكر',
    ],
    limits: {
      tradingSignalsLimit: 10,
      aiAnalysesLimit: 20,
      aiTokensIncluded: 200,
      hasAiAccess: true,
      hasCommunityAccess: true,
      hasChatAccess: true,
      hasAcademyAccess: true,
      hasVipSignalsAccess: true,
    }
  },
  {
    id: 'Royal Membership',
    name: 'عضوية Royal الملكية',
    nameEn: 'Royal Membership',
    descriptionAr: 'الباقة المتكاملة لكبار المستثمرين والمتداولين المحترفين',
    price: 49.99,
    priceYearly: 499,
    durationDays: 30,
    billingPeriod: 'شهرية',
    badge: 'القيمة الأفضل',
    isBestValue: true,
    isActive: true,
    sortOrder: 3,
    color: 'from-sky-500/20 via-[#0A1628] to-[#050A14]',
    borderGlow: 'border-sky-400',
    features: [
      'جميع مميزات العضوية الذهبية Gold',
      'توصيات صفقات السكالبينج اللحظية السريعة',
      'مؤشرات الذكاء الاصطناعي الفنية الخاصة',
      'جلسات تداول واستراتيجيات مباشرة مع الخبراء',
      'مدير حساب خاص + دعم فني تلفوني وواتساب',
      'تنبيهات SMS وإشعارات صوتية فورية',
      'تقرير اقتصادي أسبوعي مخصص للمحافظ الكبيرة',
      'مضاعفة عمولات التسويق بالعمولة إلى 25%',
    ],
    limits: {
      tradingSignalsLimit: 'unlimited',
      aiAnalysesLimit: 'unlimited',
      aiTokensIncluded: 1000,
      hasAiAccess: true,
      hasCommunityAccess: true,
      hasChatAccess: true,
      hasAcademyAccess: true,
      hasVipSignalsAccess: true,
    }
  }
];

export type NormalizedTier = 'FREE' | 'PRO' | 'VIP';

export interface TierEntitlements {
  tier: NormalizedTier;
  labelAr: string;
  labelEn: string;
  maxPriceAlerts: number;
  maxWatchlistItems: number;
  csvPortfolioExport: boolean;
  advancedHistoricalRanges: boolean;
  prioritySupport: boolean;
  adFreeExperience: boolean;
}

export function getNormalizedTier(planNameOrId?: string | null): NormalizedTier {
  const norm = (planNameOrId || '').trim().toLowerCase();
  if (!norm) return 'FREE';
  if (
    norm.includes('royal') ||
    norm.includes('vip') ||
    norm.includes('mlk') ||
    norm.includes('ملكية') ||
    norm === 'admin'
  ) {
    return 'VIP';
  }
  if (norm.includes('gold') || norm.includes('pro') || norm.includes('الذهبية') || norm.includes('الاحترافية')) {
    return 'PRO';
  }
  return 'FREE';
}

export function getTierEntitlements(planNameOrId?: string | null): TierEntitlements {
  const tier = getNormalizedTier(planNameOrId);
  if (tier === 'VIP') {
    return {
      tier: 'VIP',
      labelAr: 'VIP الملكية',
      labelEn: 'VIP Royal',
      maxPriceAlerts: 100,
      maxWatchlistItems: 100,
      csvPortfolioExport: true,
      advancedHistoricalRanges: true,
      prioritySupport: true,
      adFreeExperience: true,
    };
  }
  if (tier === 'PRO') {
    return {
      tier: 'PRO',
      labelAr: 'PRO الذهبية',
      labelEn: 'PRO Gold',
      maxPriceAlerts: 25,
      maxWatchlistItems: 40,
      csvPortfolioExport: true,
      advancedHistoricalRanges: true,
      prioritySupport: true,
      adFreeExperience: true,
    };
  }
  return {
    tier: 'FREE',
    labelAr: 'المجانية FREE',
    labelEn: 'FREE',
    maxPriceAlerts: 5,
    maxWatchlistItems: 12,
    csvPortfolioExport: true,
    advancedHistoricalRanges: true,
    prioritySupport: false,
    adFreeExperience: false,
  };
}

export const MEMBERSHIP_PLANS = DEFAULT_MEMBERSHIP_PLANS;

let listeners: Array<() => void> = [];

let isSyncingPlans = false;
function loadDynamicPlans(): PlanPackage[] {
  if (!isSyncingPlans) {
    isSyncingPlans = true;
    fetch('/api/subscriptions/plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.plans)) {
          localStorage.setItem('goldpulse_dynamic_membership_plans', JSON.stringify(data.plans));
          listeners.forEach((l) => l());
        }
      })
      .catch(() => {})
      .finally(() => {
        isSyncingPlans = false;
      });
  }

  const saved = localStorage.getItem('goldpulse_dynamic_membership_plans');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {}
  }
  return DEFAULT_MEMBERSHIP_PLANS;
}

function saveDynamicPlans(plans: PlanPackage[]) {
  localStorage.setItem('goldpulse_dynamic_membership_plans', JSON.stringify(plans));
  listeners.forEach((l) => l());

  fetch('/api/subscriptions/plans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
    body: JSON.stringify({ plans }),
  }).catch((e) => console.warn('Failed to sync plans to server', e));
}

function loadUserSubscriptions(): Record<string, SubscriptionDetail> {
  const saved = localStorage.getItem('goldpulse_user_subscriptions');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {}
  }
  return {};
}

function saveUserSubscriptions(map: Record<string, SubscriptionDetail>) {
  localStorage.setItem('goldpulse_user_subscriptions', JSON.stringify(map));
  listeners.forEach((l) => l());
}

export const subscriptionService = {
  subscribe(listener: () => void) {
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  },

  getPlans(): PlanPackage[] {
    const plans = loadDynamicPlans();
    return plans.filter((p) => p.isActive !== false).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  },

  getAllPlansAdmin(): PlanPackage[] {
    const plans = loadDynamicPlans();
    return plans.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  },

  savePlan(plan: PlanPackage): { success: boolean; message: string } {
    const plans = loadDynamicPlans();
    const existingIndex = plans.findIndex((p) => p.id === plan.id);
    if (existingIndex >= 0) {
      plans[existingIndex] = { ...plans[existingIndex], ...plan };
    } else {
      plans.push({ ...plan, isActive: true, sortOrder: plans.length + 1 });
    }
    saveDynamicPlans(plans);
    return { success: true, message: 'تم حفظ العضوية وتعميمها تلقائياً على النظام.' };
  },

  deletePlan(planId: string): { success: boolean; message: string } {
    if (planId === 'Free') {
      return { success: false, message: 'لا يمكن حذف العضوية المجانية الافتراضية.' };
    }
    let plans = loadDynamicPlans();
    plans = plans.filter((p) => p.id !== planId);
    saveDynamicPlans(plans);
    return { success: true, message: 'تم حذف العضوية بنجاح.' };
  },

  togglePlanStatus(planId: string): { success: boolean; message: string } {
    const plans = loadDynamicPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return { success: false, message: 'العضوية غير موجودة.' };
    plan.isActive = !plan.isActive;
    saveDynamicPlans(plans);
    return { success: true, message: `تم ${plan.isActive ? 'تفعيل' : 'إيقاف'} العضوية بنجاح.` };
  },

  getSubscriptions() {
    const subs = loadUserSubscriptions();
    return Object.values(subs).map((sub) => ({
      id: sub.subscriptionId,
      userId: sub.userId,
      userName: sub.userId,
      planName: sub.planName,
      pricePaidUsd: sub.price,
      status: sub.status,
      createdAt: sub.startDate,
    }));
  },

  getSubscriptionDetail(userId: string): SubscriptionDetail {
    const subs = loadUserSubscriptions();
    const userSub = subs[userId];

    if (userSub && new Date(userSub.expiryDate).getTime() > Date.now()) {
      return userSub;
    }

    // Default to Free Plan if no active paid subscription exists
    const plans = this.getPlans();
    const freePlan = plans.find((p) => p.id === 'Free') || DEFAULT_MEMBERSHIP_PLANS[0];
    return {
      subscriptionId: `sub_free_${userId}`,
      userId,
      planName: freePlan.name,
      price: 0,
      currency: 'USD',
      startDate: new Date().toISOString(),
      expiryDate: '2099-12-31T23:59:59Z',
      status: 'active',
      paymentStatus: 'paid',
      paymentMethod: 'Free Tier',
      autoRenew: false,
      autoRenewal: false,
      features: freePlan.features,
    };
  },

  getUserSubscription(userId: string): SubscriptionDetail {
    return this.getSubscriptionDetail(userId);
  },

  // MUST ONLY BE CALLED AFTER CONFIRMED VERIFIED PAYMENT
  async upgradePlan(userId: string, planId: string): Promise<{ success: boolean; subscription: SubscriptionDetail; message: string }> {
    const plans = loadDynamicPlans();
    const selectedPlan = plans.find(p => p.id === planId || p.name === planId) || DEFAULT_MEMBERSHIP_PLANS[1];
    const durationDays = selectedPlan.durationDays || 30;

    const detail: SubscriptionDetail = {
      subscriptionId: `sub_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
      userId,
      planName: selectedPlan.name,
      price: selectedPlan.price,
      currency: 'USD',
      startDate: new Date().toISOString(),
      expiryDate: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString(),
      status: 'active',
      paymentStatus: 'paid',
      paymentMethod: 'Verified Payment Gateway',
      autoRenew: true,
      autoRenewal: true,
      features: selectedPlan.features,
    };

    const subs = loadUserSubscriptions();
    subs[userId] = detail;
    saveUserSubscriptions(subs);

    // Sync to server subscriptions_store.json and update user profile
    fetch(`/api/subscriptions/user/${userId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
      body: JSON.stringify({
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        durationDays,
        price: selectedPlan.price,
        paymentMethod: 'Verified Payment Gateway',
      }),
    }).catch((e) => console.warn('Failed to sync subscription to server', e));

    return {
      success: true,
      subscription: detail,
      message: `تم ترقية عضويتك بنجاح إلى ${selectedPlan.name}`,
    };
  },

  clearLocalCacheOnLogout(): void {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('goldpulse_user_subscriptions');
      }
    } catch {
      // ignore
    }
  },

  async fetchLiveSubscriptionFromServer(userId: string): Promise<SubscriptionDetail> {
    const cleanUid = String(userId || '').trim();
    if (!cleanUid || cleanUid === 'usr_guest') {
      return this.getSubscriptionDetail(cleanUid);
    }
    try {
      const headers = { ...authService.getAuthHeaders() };
      const [entRes, subRes] = await Promise.allSettled([
        fetch('/api/entitlements/me', { headers }),
        fetch(`/api/subscriptions/user/${encodeURIComponent(cleanUid)}`, { headers }),
      ]);

      let entData: any = null;
      if (entRes.status === 'fulfilled' && entRes.value.ok) {
        entData = await entRes.value.json().catch(() => null);
      }
      let webSubData: any = null;
      if (subRes.status === 'fulfilled' && subRes.value.ok) {
        const parsed = await subRes.value.json().catch(() => null);
        webSubData = parsed?.subscription || null;
      }

      const ent = entData?.entitlements || entData || null;
      if (ent && (ent.isPremium || ent.no_ads || ent.tier !== 'FREE')) {
        const activePlaySub = Array.isArray(ent.googlePlaySubscriptions)
          ? ent.googlePlaySubscriptions.find((s: any) => s?.isEntitled) || ent.googlePlaySubscriptions[0]
          : null;
        const planTitle =
          ent.planId === 'GoldPulse Live Premium'
            ? 'GoldPulse Live Premium'
            : ent.planId && ent.planId !== 'Free'
              ? ent.planId
              : ent.adFreeStandaloneActive
                ? 'Ad-Free'
                : 'GoldPulse Live Premium';
        const isPlayManaged = Boolean(activePlaySub?.isEntitled || ent.activeSources?.includes?.('google_play'));
        const detail: SubscriptionDetail = {
          subscriptionId:
            activePlaySub?.latestOrderId ||
            webSubData?.subscriptionId ||
            `sub_live_${cleanUid}`,
          userId: cleanUid,
          planName: planTitle,
          price: Number(activePlaySub?.recurringPriceAmount ?? webSubData?.price ?? 2.99),
          currency: String(activePlaySub?.recurringCurrency || webSubData?.currency || 'USD'),
          startDate: activePlaySub?.startTime || webSubData?.startDate || new Date().toISOString(),
          expiryDate:
            ent.currentPeriodEnd ||
            ent.effectiveExpiryTime ||
            ent.noAdsExpiryTime ||
            webSubData?.endDate ||
            new Date(Date.now() + 30 * 86_400_000).toISOString(),
          status:
            ent.subscriptionStatus === 'CANCELED'
              ? 'canceled'
              : ent.subscriptionStatus === 'EXPIRED'
                ? 'expired'
                : 'active',
          paymentStatus: 'paid',
          paymentMethod: isPlayManaged ? 'Google Play Billing' : webSubData?.paymentMethod || 'Verified Payment',
          autoRenew: isPlayManaged
            ? Boolean(activePlaySub?.autoRenewEnabled)
            : Boolean(webSubData?.autoRenew ?? !webSubData?.cancelAtPeriodEnd),
          autoRenewal: isPlayManaged
            ? Boolean(activePlaySub?.autoRenewEnabled)
            : Boolean(webSubData?.autoRenew ?? !webSubData?.cancelAtPeriodEnd),
          features: [
            'تجربة خالية من الإعلانات على الموقع وتطبيق Android',
            'فتح تحليل اتجاه الذهب اللحظي',
            'فتح التحليل الفني المتكامل',
            'فتح محلل الشارت بالذكاء الاصطناعي AI Chart Analyst',
          ],
        };
        const subs = loadUserSubscriptions();
        subs[cleanUid] = detail;
        saveUserSubscriptions(subs);
        return detail;
      }

      if (webSubData && webSubData.planName && webSubData.planName !== 'Free') {
        const detail: SubscriptionDetail = {
          subscriptionId: webSubData.subscriptionId || `sub_web_${cleanUid}`,
          userId: cleanUid,
          planName: webSubData.planName || webSubData.planId,
          price: Number(webSubData.price || 0),
          currency: String(webSubData.currency || 'USD'),
          startDate: webSubData.startDate || new Date().toISOString(),
          expiryDate: webSubData.endDate || webSubData.expiryDate || new Date().toISOString(),
          status: webSubData.status || 'active',
          paymentStatus: 'paid',
          paymentMethod: webSubData.paymentMethod || 'Online Payment',
          autoRenew: Boolean(webSubData.autoRenew),
          autoRenewal: Boolean(webSubData.autoRenew),
          features: Array.isArray(webSubData.features) ? webSubData.features : [],
        };
        const subs = loadUserSubscriptions();
        subs[cleanUid] = detail;
        saveUserSubscriptions(subs);
        return detail;
      }
    } catch {
      // fall back to local cached view if offline
    }
    return this.getSubscriptionDetail(cleanUid);
  },

  async cancelAtPeriodEndDetailed(
    subscriptionId: string,
    userId?: string
  ): Promise<{ ok: boolean; managedInPlayStore?: boolean; playStoreManageUrl?: string; error?: string }> {
    try {
      const res = await fetch('/api/payments/subscription/cancel-at-period-end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ subscriptionId, userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && (data?.code === 'GOOGLE_PLAY_MANAGED_IN_PLAY_STORE' || data?.managementUrl)) {
        return {
          ok: false,
          managedInPlayStore: true,
          playStoreManageUrl:
            data?.managementUrl || 'https://play.google.com/store/account/subscriptions?package=com.goldpulselive.app',
          error:
            data?.error ||
            'تتم إدارة وإلغاء اشتراكات Google Play مباشرة من متجر Google Play.',
        };
      }
      if (res.ok && data?.success) {
        return { ok: true };
      }
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالخادم لإيقاف التجديد التلقائي.' };
    }
  },

  async cancelAtPeriodEnd(subscriptionId: string, userId?: string): Promise<boolean> {
    const res = await this.cancelAtPeriodEndDetailed(subscriptionId, userId);
    return res.ok;
  },

  async reactivateSubscriptionDetailed(
    subscriptionId: string,
    userId?: string
  ): Promise<{ ok: boolean; managedInPlayStore?: boolean; playStoreManageUrl?: string; error?: string }> {
    try {
      const res = await fetch('/api/payments/subscription/reactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ subscriptionId, userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && (data?.code === 'GOOGLE_PLAY_MANAGED_IN_PLAY_STORE' || data?.managementUrl)) {
        return {
          ok: false,
          managedInPlayStore: true,
          playStoreManageUrl:
            data?.managementUrl || 'https://play.google.com/store/account/subscriptions?package=com.goldpulselive.app',
          error:
            data?.error ||
            'تتم إدارة وإعادة تفعيل اشتراكات Google Play مباشرة من متجر Google Play.',
        };
      }
      if (res.ok && data?.success) {
        return { ok: true };
      }
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالخادم لإعادة تفعيل التجديد.' };
    }
  },

  async reactivateSubscription(subscriptionId: string, userId?: string): Promise<boolean> {
    const res = await this.reactivateSubscriptionDetailed(subscriptionId, userId);
    return res.ok;
  },

  async toggleAutoRenewal(subscriptionId: string, currentStatus: boolean, userId?: string): Promise<boolean> {
    if (currentStatus) {
      await this.cancelAtPeriodEnd(subscriptionId, userId);
      return false;
    }
    await this.reactivateSubscription(subscriptionId, userId);
    return true;
  },

  async fetchInvoice(orderId: string): Promise<any | null> {
    try {
      const res = await fetch(`/api/payments/invoice/${encodeURIComponent(orderId)}`, {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // ignore
    }
    return null;
  },

  saveCoupon(coupon: { code: string; discountPercent: number; expiresAt: string; active: boolean }) {
    let coupons = [];
    try {
      coupons = JSON.parse(localStorage.getItem('goldpulse_coupons') || '[]');
    } catch (e) {
      coupons = [];
    }
    coupons.unshift(coupon);
    localStorage.setItem('goldpulse_coupons', JSON.stringify(coupons));
    return { success: true, message: 'تم حفظ الكوبون وتفعيله' };
  },

  grantMembershipToUser(userId: string, planId: string, durationDays = 30) {
    return this.upgradePlan(userId, planId);
  }
};

