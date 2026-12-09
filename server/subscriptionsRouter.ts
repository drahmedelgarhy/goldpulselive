import { Router, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { requireAdmin, requireAuth } from './authRouter';
import { serverAuthService, isAdminRole, isAuthorizedAdminUser } from './authService';
import { resolveGlobalEffectiveUserEntitlements } from './billing/googlePlayEntitlementEngine';

export const subscriptionsRouter = Router();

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

export interface SubscriptionDetail {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  status: 'active' | 'expired' | 'canceled' | 'refunded' | 'disputed';
  startDate: string;
  endDate: string;
  expiryDate?: string;
  daysRemaining: number;
  autoRenew: boolean;
  cancelAtPeriodEnd?: boolean;
  price: number;
  pricePaid?: number;
  currency: string;
  billingPeriod: string;
  paymentMethod: string;
  invoiceUrl?: string;
  disputedAt?: string;
  disputedOrderId?: string;
  disputeReason?: string;
  refundedAt?: string;
  refundedOrderId?: string;
  refundReason?: string;
  featuresUsed?: {
    signalsUsedToday?: number;
    signalsPerDayLimit?: number | 'unlimited';
    aiAnalysesUsedThisMonth?: number;
    aiAnalysesMonthLimit?: number | 'unlimited';
  };
}

interface SubscriptionsStore {
  plans: PlanPackage[];
  userSubscriptions: Record<string, SubscriptionDetail>;
}

const SUBSCRIPTIONS_DB_PATH = path.join(process.cwd(), 'src', 'data', 'subscriptions_store.json');

const DEFAULT_MEMBERSHIP_PLANS: PlanPackage[] = [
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
    },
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
    badge: 'الأكثر شعبية 🔥',
    isPopular: true,
    isActive: true,
    sortOrder: 2,
    color: 'from-[#D4AF37]/20 via-[#151B23] to-[#0D1117]',
    borderGlow: 'border-[#D4AF37]',
    features: [
      'جميع مميزات العضوية المجانية',
      'إشارات وتوصيات الذهب والعملات اليومية (10 يومياً)',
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
    },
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
    badge: 'القيمة الأفضل 👑',
    isBestValue: true,
    isActive: true,
    sortOrder: 3,
    color: 'from-[#7C3AED]/20 via-[#151B23] to-[#0D1117]',
    borderGlow: 'border-[#7C3AED]',
    features: [
      'جميع مميزات العضوية الذهبية Gold',
      'توصيات صفقات السكالبينج اللحظية غير محدودة',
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
    },
  },
];

export function loadSubscriptionsStoreFromDisk(): SubscriptionsStore {
  try {
    if (fs.existsSync(SUBSCRIPTIONS_DB_PATH)) {
      const raw = fs.readFileSync(SUBSCRIPTIONS_DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          plans: Array.isArray(parsed.plans) && parsed.plans.length > 0 ? parsed.plans : DEFAULT_MEMBERSHIP_PLANS,
          userSubscriptions: parsed.userSubscriptions || {},
        };
      }
    }
  } catch (err) {
    console.warn('⚠️ [Subscriptions DB]: Could not load subscriptions_store.json:', err);
  }
  return { plans: DEFAULT_MEMBERSHIP_PLANS, userSubscriptions: {} };
}

export function saveSubscriptionsStoreToDisk(store: SubscriptionsStore) {
  try {
    const dir = path.dirname(SUBSCRIPTIONS_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${SUBSCRIPTIONS_DB_PATH}.tmp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tempPath, SUBSCRIPTIONS_DB_PATH);
  } catch (err) {
    console.warn('⚠️ [Subscriptions DB]: Could not save subscriptions_store.json:', err);
  }
}

// Always read/write fresh from subscriptions_store.json so server.ts fulfillment/revocation and subscriptionsRouter never drift!
// GET /api/subscriptions/plans - Public plans
subscriptionsRouter.get('/plans', (_req: Request, res: Response) => {
  const store = loadSubscriptionsStoreFromDisk();
  res.json({ success: true, plans: store.plans });
});

// POST /api/subscriptions/plans - Update plans (Admin only)
subscriptionsRouter.post('/plans', requireAdmin, (req: Request, res: Response) => {
  try {
    const { plans } = req.body || {};
    if (!Array.isArray(plans)) {
      return res.status(400).json({ success: false, error: 'المخططات المطلوبة يجب أن تكون مصفوفة' });
    }
    const store = loadSubscriptionsStoreFromDisk();
    store.plans = plans;
    saveSubscriptionsStoreToDisk(store);
    res.json({ success: true, plans: store.plans });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/subscriptions/user/:userId - Get active subscription for user
subscriptionsRouter.get('/user/:userId', requireAuth, (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    if (actorId !== userId && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح بالوصول إلى بيانات اشتراك مستخدم آخر (Forbidden)',
      });
    }

    const store = loadSubscriptionsStoreFromDisk();
    let sub = store.userSubscriptions[userId];
    const user = serverAuthService.getUserById(userId);
    const effective = resolveGlobalEffectiveUserEntitlements(userId, Date.now(), user, Boolean(user && isAuthorizedAdminUser(user)));
    const webEndMs = sub ? Date.parse(String(sub.endDate || sub.expiryDate || '')) : 0;
    const isWebSubActive = Boolean(
      sub &&
        (sub.status === 'active' || (sub.status === 'canceled' && sub.cancelAtPeriodEnd)) &&
        (!Number.isFinite(webEndMs) || webEndMs > Date.now())
    );

    if ((!sub || !isWebSubActive) && (effective.tier === 'PRO' || effective.tier === 'VIP')) {
      const activePlayTierSub = effective.googlePlaySubscriptions.find(
        (s) => s.isEntitled && (s.tier === 'PRO' || s.tier === 'VIP')
      );
      const expiryIso = effective.effectiveExpiryTime || new Date(Date.now() + 30 * 86_400_000).toISOString();
      const resolvedPrice = activePlayTierSub?.recurringPriceAmount ?? 0;
      const resolvedCurrency = activePlayTierSub?.recurringCurrency || 'USD';
      sub = {
        id: `sub_gplay_${userId}`,
        userId,
        planId: effective.planId,
        planName: effective.planId,
        status: activePlayTierSub?.internalStatus === 'canceled_active_until_expiry' ? 'canceled' : 'active',
        startDate: activePlayTierSub?.startTime || new Date().toISOString(),
        endDate: expiryIso,
        expiryDate: expiryIso,
        daysRemaining: effective.daysRemaining,
        autoRenew: Boolean(activePlayTierSub?.autoRenewEnabled),
        cancelAtPeriodEnd: activePlayTierSub?.internalStatus === 'canceled_active_until_expiry',
        price: resolvedPrice,
        pricePaid: resolvedPrice,
        currency: resolvedCurrency,
        billingPeriod: activePlayTierSub?.basePlanId?.includes('yearly') ? 'سنوي' : 'شهري',
        paymentMethod: 'Google Play Billing',
        ...(activePlayTierSub?.managementUrl ? { managementUrl: activePlayTierSub.managementUrl, managedOn: 'google_play' } : {}),
        featuresUsed: {
          signalsUsedToday: 0,
          signalsPerDayLimit: effective.tier === 'VIP' ? 'unlimited' : 10,
        },
      } as any;
    } else if (!sub) {
      // Return default Free subscription (standalone gp_sub_adfree keeps tier FREE and planId Free)
      const planName =
        effective.tier === 'VIP' ? 'Royal Membership' : effective.tier === 'PRO' ? 'Gold Membership' : 'Free';
      const now = new Date();
      const end = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      sub = {
        id: `sub_init_${userId}`,
        userId,
        planId: planName,
        planName: planName,
        status: 'active',
        startDate: now.toISOString(),
        endDate: end.toISOString(),
        daysRemaining: planName === 'Free' ? 365 : effective.daysRemaining || 30,
        autoRenew: false,
        price: 0,
        currency: 'USD',
        billingPeriod: 'سنة',
        paymentMethod: 'Free Access',
        featuresUsed: {
          signalsUsedToday: 0,
          signalsPerDayLimit: planName.includes('Gold') ? 10 : planName.includes('Royal') ? 'unlimited' : 0,
        },
      };
    }
    res.json({
      success: true,
      subscription: sub,
      no_ads: effective.no_ads,
      entitlements: effective,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/subscriptions/user/:userId - Activate/Update user subscription (Admin only; paid checkout flows activate via server webhooks)
subscriptionsRouter.post('/user/:userId', requireAdmin, (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { planId, planName, durationDays = 30, price = 0, paymentMethod = 'Admin Assignment' } = req.body || {};

    if (!planId || isAdminRole(String(planId)) || isAdminRole(String(planName || ''))) {
      return res.status(400).json({
        success: false,
        error: 'معرف الباقة غير صالح — لا يمكن تعيين صلاحيات إدارية عبر نظام العضويات.',
      });
    }

    const now = new Date();
    const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    const subRecord: SubscriptionDetail = {
      id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId,
      planId: planId || 'Gold Membership',
      planName: planName || planId || 'Gold Membership',
      status: 'active',
      startDate: now.toISOString(),
      endDate: endDate.toISOString(),
      daysRemaining: durationDays,
      autoRenew: true,
      price,
      currency: 'USD',
      billingPeriod: 'شهرية',
      paymentMethod,
      featuresUsed: {
        signalsUsedToday: 0,
        signalsPerDayLimit: (planId || '').toLowerCase().includes('royal') ? 'unlimited' : 10,
      },
    };

    const store = loadSubscriptionsStoreFromDisk();
    store.userSubscriptions[userId] = subRecord;
    saveSubscriptionsStoreToDisk(store);

    // Keep user record in users_store.json in exact sync
    serverAuthService.updateUser(userId, {
      membershipPlan: planId,
      daysRemainingInSubscription: durationDays,
    });

    res.json({ success: true, subscription: subRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
