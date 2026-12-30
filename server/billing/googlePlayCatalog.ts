import crypto from 'crypto';

export const DEFAULT_GOOGLE_PLAY_PACKAGE_NAME = 'com.goldpulselive.live';

export function resolveGooglePlayPackageName(): string {
  const configured = process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_GOOGLE_PLAY_PACKAGE_NAME;
}

export const PRICING_DISPLAY_POLICY =
  'reference_prices_are_business_config_only__android_ui_must_display_billingclient_localized_prices' as const;

export type GooglePlayProductType = 'inapp' | 'subs';

export interface GooglePlayConsumableProductSpec {
  productId: string;
  productType: 'inapp';
  internalPackageId: 'starter' | 'basic' | 'gold' | 'vip' | 'royal';
  tokens: number;
  referencePrice: number;
  referenceCurrency: 'USD';
  consumable: true;
  titleEn: string;
  titleAr: string;
}

export interface GooglePlaySubscriptionBasePlanSpec {
  basePlanId: string;
  billingPeriodIso: 'P1M' | 'P1Y';
  durationDays: 30 | 365;
  referencePrice: number;
  referenceCurrency: 'USD' | 'EGP';
  discountPercent?: number;
  billingPeriodLabelEn: 'Monthly' | 'Yearly';
  billingPeriodLabelAr: 'شهري' | 'سنوي';
}

export const PRIMARY_PREMIUM_PRODUCT_ID = 'gpl_pro_adfree' as const;
export const PRIMARY_PREMIUM_BASE_PLAN_ID = 'monthly' as const;
export const LEGACY_PREMIUM_BASE_PLAN_ALIASES = new Set<string>(['premium-monthly', 'adfree-monthly']);

export const PREMIUM_COMMERCIAL_PRICING = {
  productId: PRIMARY_PREMIUM_PRODUCT_ID,
  basePlanId: PRIMARY_PREMIUM_BASE_PLAN_ID,
  billingPeriodIso: 'P1M' as const,
  egypt: {
    countryCode: 'EG',
    currency: 'EGP' as const,
    preVatPrice: 87.7,
    vatRatePercent: 14,
    vatAmount: 12.28,
    totalCustomerPrice: 99.98,
    playConsolePriceMode: 'tax_inclusive' as const,
  },
  globalBase: {
    currency: 'USD' as const,
    basePrice: 1.99,
    yearlyPrice: 16.72,
    yearlyDiscountPercent: 30,
    note: 'Regional prices & local taxes applied per Google Play Console regional pricing rules.',
  },
  benefits: [
    'no_ads',
    'all_future_features',
    'gold_direction_analysis',
    'technical_analysis',
    'ai_chart_analyst',
  ] as const,
} as const;

export interface GooglePlaySubscriptionProductSpec {
  productId: string;
  productType: 'subs';
  internalPlanId: 'GoldPulse Live Premium' | 'Gold Membership' | 'Royal Membership' | 'Ad-Free';
  tier: 'FREE' | 'PRO' | 'VIP';
  grantsVipSignals: boolean;
  grantsAiAccess: boolean;
  grantsNoAds: boolean;
  grantsGoldDirection?: boolean;
  grantsTechnicalAnalysis?: boolean;
  bonusAiTokens: 0;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  basePlans: Record<string, GooglePlaySubscriptionBasePlanSpec>;
}

export const GOOGLE_PLAY_CONSUMABLE_PRODUCTS: Record<string, GooglePlayConsumableProductSpec> = {
  gp_tokens_starter_20: {
    productId: 'gp_tokens_starter_20',
    productType: 'inapp',
    internalPackageId: 'starter',
    tokens: 20,
    referencePrice: 4.99,
    referenceCurrency: 'USD',
    consumable: true,
    titleEn: 'Starter AI Tokens (20)',
    titleAr: 'باقة البداية (20 توكنز)',
  },
  gp_tokens_basic_60: {
    productId: 'gp_tokens_basic_60',
    productType: 'inapp',
    internalPackageId: 'basic',
    tokens: 60,
    referencePrice: 9.99,
    referenceCurrency: 'USD',
    consumable: true,
    titleEn: 'Basic AI Tokens (60)',
    titleAr: 'الباقة الأساسية (60 توكنز)',
  },
  gp_tokens_gold_150: {
    productId: 'gp_tokens_gold_150',
    productType: 'inapp',
    internalPackageId: 'gold',
    tokens: 150,
    referencePrice: 19.99,
    referenceCurrency: 'USD',
    consumable: true,
    titleEn: 'Gold AI Tokens (150)',
    titleAr: 'الباقة الذهبية (150 توكنز)',
  },
  gp_tokens_vip_500: {
    productId: 'gp_tokens_vip_500',
    productType: 'inapp',
    internalPackageId: 'vip',
    tokens: 500,
    referencePrice: 49.99,
    referenceCurrency: 'USD',
    consumable: true,
    titleEn: 'VIP AI Tokens (500)',
    titleAr: 'باقة VIP (500 توكنز)',
  },
  gp_tokens_royal_4000: {
    productId: 'gp_tokens_royal_4000',
    productType: 'inapp',
    internalPackageId: 'royal',
    tokens: 4000,
    referencePrice: 299.99,
    referenceCurrency: 'USD',
    consumable: true,
    titleEn: 'Royal AI Tokens (4,000)',
    titleAr: 'الباقة الملكية (4,000 توكنز)',
  },
};

export const GOOGLE_PLAY_SUBSCRIPTION_PRODUCTS: Record<string, GooglePlaySubscriptionProductSpec> = {
  gpl_pro_adfree: {
    productId: 'gpl_pro_adfree',
    productType: 'subs',
    internalPlanId: 'GoldPulse Live Premium',
    tier: 'PRO',
    grantsVipSignals: true,
    grantsAiAccess: true,
    grantsNoAds: true,
    grantsGoldDirection: true,
    grantsTechnicalAnalysis: true,
    bonusAiTokens: 0,
    titleEn: 'GoldPulse Plus - Ad-Free',
    titleAr: 'نبض الذهب بلس - بدون إعلانات',
    descriptionEn:
      'Remove all ads permanently and unlock all future features across GoldPulse Live ($1.99/mo or 30% off yearly).',
    descriptionAr:
      'إزالة جميع الإعلانات نهائياً وفتح جميع المميزات المستقبلية في نبض الذهب مباشر (1.99$ شهرياً أو خصم 30% سنوياً).',
    basePlans: {
      monthly: {
        basePlanId: 'monthly',
        billingPeriodIso: 'P1M',
        durationDays: 30,
        referencePrice: 1.99,
        referenceCurrency: 'USD',
        billingPeriodLabelEn: 'Monthly',
        billingPeriodLabelAr: 'شهري',
      },
      yearly: {
        basePlanId: 'yearly',
        billingPeriodIso: 'P1Y',
        durationDays: 365,
        referencePrice: 16.72,
        referenceCurrency: 'USD',
        discountPercent: 30,
        billingPeriodLabelEn: 'Yearly',
        billingPeriodLabelAr: 'سنوي',
      },
    },
  },
  goldprice_premium_monthly: {
    productId: 'goldprice_premium_monthly',
    productType: 'subs',
    internalPlanId: 'GoldPulse Live Premium',
    tier: 'PRO',
    grantsVipSignals: true,
    grantsAiAccess: true,
    grantsNoAds: true,
    grantsGoldDirection: true,
    grantsTechnicalAnalysis: true,
    bonusAiTokens: 0,
    titleEn: 'GoldPulse Live Premium',
    titleAr: 'اشتراك GoldPulse Live Premium',
    descriptionEn:
      'Ad-free experience across website & Android, Gold Direction Analysis, Technical Analysis, and AI Chart Analyst.',
    descriptionAr:
      'تجربة بدون إعلانات على الموقع وتطبيق Android، مع فتح تحليل اتجاه الذهب والتحليل الفني ومحلل الشارت بالذكاء الاصطناعي.',
    basePlans: {
      monthly: {
        basePlanId: 'monthly',
        billingPeriodIso: 'P1M',
        durationDays: 30,
        referencePrice: 2.99,
        referenceCurrency: 'USD',
        billingPeriodLabelEn: 'Monthly',
        billingPeriodLabelAr: 'شهري',
      },
    },
  },
  gp_sub_gold_membership: {
    productId: 'gp_sub_gold_membership',
    productType: 'subs',
    internalPlanId: 'Gold Membership',
    tier: 'PRO',
    grantsVipSignals: true,
    grantsAiAccess: true,
    grantsNoAds: true,
    bonusAiTokens: 0,
    titleEn: 'Gold Membership',
    titleAr: 'العضوية الذهبية Gold',
    descriptionEn: 'Pro signals, AI analyst access, and an ad-free experience.',
    descriptionAr: 'توصيات احترافية وصلاحية محلل الشارت وتجربة خالية من الإعلانات.',
    basePlans: {
      'gold-monthly': {
        basePlanId: 'gold-monthly',
        billingPeriodIso: 'P1M',
        durationDays: 30,
        referencePrice: 19.99,
        referenceCurrency: 'USD',
        billingPeriodLabelEn: 'Monthly',
        billingPeriodLabelAr: 'شهري',
      },
      'gold-yearly': {
        basePlanId: 'gold-yearly',
        billingPeriodIso: 'P1Y',
        durationDays: 365,
        referencePrice: 199.0,
        referenceCurrency: 'USD',
        billingPeriodLabelEn: 'Yearly',
        billingPeriodLabelAr: 'سنوي',
      },
    },
  },
  gp_sub_royal_membership: {
    productId: 'gp_sub_royal_membership',
    productType: 'subs',
    internalPlanId: 'Royal Membership',
    tier: 'VIP',
    grantsVipSignals: true,
    grantsAiAccess: true,
    grantsNoAds: true,
    bonusAiTokens: 0,
    titleEn: 'Royal Membership',
    titleAr: 'العضوية الملكية Royal',
    descriptionEn: 'Full VIP signals, unlimited platform tools, and an ad-free experience.',
    descriptionAr: 'جميع التوصيات الملكية وأدوات المنصة وتجربة خالية من الإعلانات.',
    basePlans: {
      'royal-monthly': {
        basePlanId: 'royal-monthly',
        billingPeriodIso: 'P1M',
        durationDays: 30,
        referencePrice: 49.99,
        referenceCurrency: 'USD',
        billingPeriodLabelEn: 'Monthly',
        billingPeriodLabelAr: 'شهري',
      },
      'royal-yearly': {
        basePlanId: 'royal-yearly',
        billingPeriodIso: 'P1Y',
        durationDays: 365,
        referencePrice: 499.0,
        referenceCurrency: 'USD',
        billingPeriodLabelEn: 'Yearly',
        billingPeriodLabelAr: 'سنوي',
      },
    },
  },
  gp_sub_adfree: {
    productId: 'gp_sub_adfree',
    productType: 'subs',
    internalPlanId: 'Ad-Free',
    tier: 'FREE',
    grantsVipSignals: false,
    grantsAiAccess: false,
    grantsNoAds: true,
    bonusAiTokens: 0,
    titleEn: 'Ad-Free Experience',
    titleAr: 'إزالة الإعلانات (Ad-Free)',
    descriptionEn: 'Removes all advertisements across GoldPulse Live. Does not include Gold/Royal membership or AI tokens.',
    descriptionAr: 'إزالة جميع الإعلانات داخل GoldPulse Live فقط، ولا تشمل مزايا الباقات أو التوكنز.',
    basePlans: {
      'adfree-monthly': {
        basePlanId: 'adfree-monthly',
        billingPeriodIso: 'P1M',
        durationDays: 30,
        referencePrice: 39.0,
        referenceCurrency: 'EGP',
        billingPeriodLabelEn: 'Monthly',
        billingPeriodLabelAr: 'شهري',
      },
      'adfree-yearly': {
        basePlanId: 'adfree-yearly',
        billingPeriodIso: 'P1Y',
        durationDays: 365,
        referencePrice: 374.4,
        referenceCurrency: 'EGP',
        discountPercent: 20,
        billingPeriodLabelEn: 'Yearly',
        billingPeriodLabelAr: 'سنوي',
      },
    },
  },
};

export const WEB_MANAGED_ONLY_PLANS = new Set([
  'sagha_store',
  'sagha-store',
  'sagha store',
  'gp_sub_sagha_store',
  'متجر الصاغة',
]);

export function isWebManagedOnlyProduct(productOrPlanId: string | undefined | null): boolean {
  const normalized = String(productOrPlanId || '').trim().toLowerCase();
  if (!normalized) return false;
  return (
    WEB_MANAGED_ONLY_PLANS.has(normalized) ||
    normalized.includes('sagha_store') ||
    normalized.includes('sagha-store') ||
    normalized.includes('sagha store')
  );
}

export function findConsumableProductSpec(productId: string | undefined | null): GooglePlayConsumableProductSpec | null {
  const key = String(productId || '').trim();
  return GOOGLE_PLAY_CONSUMABLE_PRODUCTS[key] || null;
}

export function findSubscriptionProductSpec(productId: string | undefined | null): GooglePlaySubscriptionProductSpec | null {
  const key = String(productId || '').trim();
  return GOOGLE_PLAY_SUBSCRIPTION_PRODUCTS[key] || null;
}

export function findSubscriptionBasePlanSpec(
  productId: string | undefined | null,
  basePlanId: string | undefined | null
): GooglePlaySubscriptionBasePlanSpec | null {
  const sub = findSubscriptionProductSpec(productId);
  if (!sub) return null;
  const bp = String(basePlanId || '').trim();
  if (sub.basePlans[bp]) return sub.basePlans[bp];
  if (sub.productId === PRIMARY_PREMIUM_PRODUCT_ID && (!bp || LEGACY_PREMIUM_BASE_PLAN_ALIASES.has(bp))) {
    return sub.basePlans[PRIMARY_PREMIUM_BASE_PLAN_ID] || null;
  }
  return null;
}

/**
 * Deterministic 64-char hex obfuscated account ID for Google Play Billing
 * (`setObfuscatedAccountId`, max 64 chars). Never stores raw PII in Play receipts.
 */
export function computeObfuscatedAccountId(userId: string): string {
  const normalized = String(userId || '').trim();
  if (!normalized) {
    throw new Error('Cannot compute obfuscatedAccountId for empty userId');
  }
  return crypto.createHash('sha256').update(`goldprice_gplay_uid_v1:${normalized}`).digest('hex');
}

/**
 * Deterministic 64-char hex obfuscated profile ID derived from a single purchase intent nonce.
 */
export function computeObfuscatedProfileId(intentNonce: string): string {
  const normalized = String(intentNonce || '').trim();
  if (!normalized) {
    throw new Error('Cannot compute obfuscatedProfileId for empty intentNonce');
  }
  return crypto.createHash('sha256').update(`goldprice_gplay_intent_v1:${normalized}`).digest('hex');
}

export function hashPurchaseToken(purchaseToken: string): string {
  return crypto.createHash('sha256').update(String(purchaseToken || '').trim()).digest('hex');
}

export function buildGooglePlaySubscriptionManageUrl(
  productId?: string | null,
  packageName?: string | null
): string {
  const pkg = String(packageName || '').trim() || resolveGooglePlayPackageName();
  const sku = String(productId || '').trim();
  if (sku) {
    return `https://play.google.com/store/account/subscriptions?sku=${encodeURIComponent(sku)}&package=${encodeURIComponent(pkg)}`;
  }
  return `https://play.google.com/store/account/subscriptions?package=${encodeURIComponent(pkg)}`;
}

export function getPublicCatalogPayload(userId?: string | null) {
  return {
    packageName: resolveGooglePlayPackageName(),
    pricingDisplayPolicy: PRICING_DISPLAY_POLICY,
    localizedPriceSource: 'google_play_billing_client',
    primaryPremium: PREMIUM_COMMERCIAL_PRICING,
    saghaStoreAndroidMode: 'management_only',
    saghaStoreManagedOn: 'website',
    obfuscatedAccountId: userId ? computeObfuscatedAccountId(userId) : null,
    consumables: Object.values(GOOGLE_PLAY_CONSUMABLE_PRODUCTS),
    subscriptions: Object.values(GOOGLE_PLAY_SUBSCRIPTION_PRODUCTS).map((sub) => ({
      ...sub,
      basePlans: Object.values(sub.basePlans),
    })),
  };
}
