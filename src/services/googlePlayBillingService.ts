import { Capacitor, registerPlugin } from '@capacitor/core';
import { authService } from './authService';
import { firebaseAuthService, syncFirebaseUserWithBackend } from './firebaseAuthService';
import { safeGetLocalStorage, safeRemoveLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';
import { resolveApiUrl } from './capacitorRuntimeBridge';
import { admobService } from './admobService';
import type { PaymentItem } from '../types/payment';

export interface PlayOfferSummary {
  offerToken: string;
  basePlanId: string;
  offerId?: string | null;
  formattedPrice?: string;
  priceCurrencyCode?: string;
  priceAmountMicros?: number;
  billingPeriod?: string;
}

export interface PlayProductDetails {
  productId: string;
  productType: 'inapp' | 'subs';
  title?: string;
  description?: string;
  formattedPrice?: string;
  priceCurrencyCode?: string;
  priceAmountMicros?: number;
  subscriptionOffers?: PlayOfferSummary[];
}

export interface PlayPurchaseRecord {
  productId: string;
  products: string[];
  productType?: 'inapp' | 'subs';
  purchaseToken: string;
  orderId?: string;
  packageName?: string;
  purchaseTime?: number;
  isAcknowledged?: boolean;
  isAutoRenewing?: boolean;
  quantity?: number;
  purchaseState?: 'purchased' | 'pending' | 'unspecified';
  obfuscatedAccountId?: string;
  obfuscatedProfileId?: string;
}

export interface PlayEntitlementsState {
  isPremium: boolean;
  no_ads: boolean;
  tier: 'Free' | 'GoldPulse Live Premium' | 'Gold Membership' | 'Royal Membership' | string;
  planId: string;
  subscriptionStatus?:
    | 'ACTIVE'
    | 'IN_GRACE_PERIOD'
    | 'CANCELED'
    | 'EXPIRED'
    | 'PENDING'
    | 'REFUNDED'
    | 'REVOKED'
    | 'FREE';
  currentPeriodEnd?: string | null;
  productId?: string | null;
  basePlanId?: string | null;
  playStoreManageUrl?: string | null;
  hasVipSignalsAccess: boolean;
  hasAiAccess: boolean;
  hasGoldDirectionAccess: boolean;
  hasTechnicalAnalysisAccess: boolean;
  adFreeStandaloneActive: boolean;
  adFreeSources: string[];
  saghaStore?: {
    androidMode: 'management_only';
    websiteManaged: boolean;
    messageAr?: string;
    messageEn?: string;
  };
  tokenBalance?: number;
  syncedAt?: number;
}

export interface PlayCatalogResponse {
  packageName: string;
  obfuscatedAccountId?: string | null;
  saghaStoreAndroidMode: 'management_only';
  consumables: Array<{
    productId: string;
    internalPackageId: 'starter' | 'basic' | 'gold' | 'vip' | 'royal';
    credits: number;
    referenceUsd: number;
    titleAr: string;
    titleEn: string;
  }>;
  subscriptions: Array<{
    productId: string;
    internalPlanId: 'Gold Membership' | 'Royal Membership' | 'Ad-Free';
    titleAr: string;
    titleEn: string;
    grantsNoAds: boolean;
    grantsBonusTokens: number;
    basePlans: Array<{
      basePlanId: string;
      billingPeriod: 'monthly' | 'yearly';
      referenceUsd: number;
      durationDays: number;
    }>;
  }>;
}

export interface PlayPurchaseOutcome {
  ok: boolean;
  status: 'purchased' | 'pending' | 'cancelled' | 'error';
  messageAr: string;
  messageEn: string;
  idempotent?: boolean;
  tokensGranted?: number;
  newBalance?: number;
  entitlements?: PlayEntitlementsState;
}

interface GoldPriceBillingPluginInterface {
  isBillingAvailable(): Promise<{
    available: boolean;
    subscriptionsSupported: boolean;
    billingLibraryVersion?: string;
    errorCode?: string;
    message?: string;
  }>;
  queryProducts(options: {
    inappIds: string[];
    subsIds: string[];
  }): Promise<{ products: PlayProductDetails[] }>;
  launchPurchase(options: {
    productId: string;
    productType: 'inapp' | 'subs';
    offerToken?: string;
    basePlanId?: string;
    obfuscatedAccountId: string;
    obfuscatedProfileId?: string;
  }): Promise<{
    status: string;
    responseCode: number;
    debugMessage?: string;
    purchase?: PlayPurchaseRecord;
  }>;
  queryPurchases(): Promise<{ purchases: PlayPurchaseRecord[] }>;
  consumePurchase(options: { purchaseToken: string }): Promise<{
    consumed: boolean;
    responseCode?: number;
    status?: string;
    debugMessage?: string;
  }>;
  addListener(
    eventName: string,
    listenerFunc: (data: any) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

interface QueuedPlayReceipt {
  productId: string;
  productType: 'inapp' | 'subs';
  basePlanId?: string;
  purchaseToken: string;
  packageName: string;
  queuedAt: number;
}

const PENDING_RECEIPTS_STORAGE_KEY = 'gp_play_pending_verifications_v1';

const GoldPriceBilling = registerPlugin<GoldPriceBillingPluginInterface>('GoldPriceBilling');

export const TOKEN_PACKAGE_TO_PLAY_SKU: Record<string, string> = {
  starter: 'gp_tokens_starter_20',
  basic: 'gp_tokens_basic_60',
  gold: 'gp_tokens_gold_150',
  vip: 'gp_tokens_vip_500',
  royal: 'gp_tokens_royal_4000',
};

export type PlaySubscriptionPlanId =
  | 'GoldPulse Plus'
  | 'GoldPulse Live Premium'
  | 'Gold Membership'
  | 'Royal Membership'
  | 'Ad-Free';

export const PRIMARY_PREMIUM_SKU = 'gpl_pro_adfree' as const;
export const PRIMARY_PREMIUM_BASE_PLAN = 'monthly' as const;

export const PLAN_TO_PLAY_SUBSCRIPTION: Record<
  PlaySubscriptionPlanId,
  {
    productId: string;
    monthlyBasePlanId: string;
    yearlyBasePlanId: string;
  }
> = {
  'GoldPulse Plus': {
    productId: PRIMARY_PREMIUM_SKU,
    monthlyBasePlanId: 'monthly',
    yearlyBasePlanId: 'yearly',
  },
  'GoldPulse Live Premium': {
    productId: PRIMARY_PREMIUM_SKU,
    monthlyBasePlanId: 'monthly',
    yearlyBasePlanId: 'yearly',
  },
  'Gold Membership': {
    productId: 'gp_sub_gold_membership',
    monthlyBasePlanId: 'gold-monthly',
    yearlyBasePlanId: 'gold-yearly',
  },
  'Royal Membership': {
    productId: 'gp_sub_royal_membership',
    monthlyBasePlanId: 'royal-monthly',
    yearlyBasePlanId: 'royal-yearly',
  },
  'Ad-Free': {
    productId: PRIMARY_PREMIUM_SKU,
    monthlyBasePlanId: 'monthly',
    yearlyBasePlanId: 'yearly',
  },
};

const KNOWN_SUBSCRIPTION_PRODUCT_IDS = new Set<string>(
  Object.values(PLAN_TO_PLAY_SUBSCRIPTION).map((s) => s.productId)
);

const DEFAULT_ENTITLEMENTS: PlayEntitlementsState = {
  isPremium: false,
  no_ads: false,
  tier: 'Free',
  planId: 'Free',
  subscriptionStatus: 'FREE',
  currentPeriodEnd: null,
  productId: null,
  basePlanId: null,
  playStoreManageUrl: null,
  hasVipSignalsAccess: false,
  hasAiAccess: false,
  hasGoldDirectionAccess: false,
  hasTechnicalAnalysisAccess: false,
  adFreeStandaloneActive: false,
  adFreeSources: [],
};

class GooglePlayBillingService {
  private productDetailsMap = new Map<string, PlayProductDetails>();
  private catalogCache: PlayCatalogResponse | null = null;
  private entitlements: PlayEntitlementsState = { ...DEFAULT_ENTITLEMENTS };
  private listeners = new Set<() => void>();
  private loadingProducts = false;
  private purchaseInFlight = false;
  private reconcileInFlight: Promise<PlayPurchaseOutcome> | null = null;
  private lastAutoReconcileAtMs = 0;
  private lifecycleBound = false;
  private initialSyncResolved = false;
  private initialSyncPromise: Promise<PlayEntitlementsState> | null = null;

  public isAndroidNativeApp(): boolean {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  }

  public isPurchaseBusy(): boolean {
    return this.purchaseInFlight;
  }

  private readPendingReceipts(): QueuedPlayReceipt[] {
    try {
      const raw = safeGetLocalStorage(PENDING_RECEIPTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const cutoff = Date.now() - 14 * 86_400_000;
      return parsed.filter(
        (r) =>
          r &&
          typeof r.purchaseToken === 'string' &&
          r.purchaseToken.length > 0 &&
          typeof r.productId === 'string' &&
          Number(r.queuedAt || 0) >= cutoff
      );
    } catch {
      return [];
    }
  }

  private savePendingReceipts(list: QueuedPlayReceipt[]): void {
    try {
      if (!list.length) {
        safeRemoveLocalStorage(PENDING_RECEIPTS_STORAGE_KEY);
        return;
      }
      safeSetLocalStorage(PENDING_RECEIPTS_STORAGE_KEY, JSON.stringify(list.slice(0, 25)));
    } catch {
      // ignore storage quota errors
    }
  }

  private enqueuePendingReceipt(entry: Omit<QueuedPlayReceipt, 'queuedAt'>): void {
    if (!entry.purchaseToken || !entry.productId) return;
    const list = this.readPendingReceipts().filter((r) => r.purchaseToken !== entry.purchaseToken);
    list.unshift({ ...entry, queuedAt: Date.now() });
    this.savePendingReceipts(list);
  }

  private dequeuePendingReceipt(purchaseToken: string): void {
    if (!purchaseToken) return;
    const prev = this.readPendingReceipts();
    const next = prev.filter((r) => r.purchaseToken !== purchaseToken);
    if (next.length !== prev.length) {
      this.savePendingReceipts(next);
    }
  }

  private emitSettlementEvent(outcome: PlayPurchaseOutcome): void {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new CustomEvent('gp-billing-settlement', { detail: outcome }));
    } catch {
      // ignore
    }
  }

  public initLifecycleListeners(): void {
    if (this.lifecycleBound || !this.isAndroidNativeApp()) return;
    this.lifecycleBound = true;

    // 1. Out-of-band / delayed PENDING -> PURCHASED updates & recreated-Activity 3DS completions
    void GoldPriceBilling.addListener('purchasesUpdated', (ev: any) => {
      const list: PlayPurchaseRecord[] = Array.isArray(ev?.purchases) ? ev.purchases : [];
      for (const p of list) {
        if (p?.purchaseToken && (p.productId || p.products?.[0])) {
          const pid = p.productId || p.products[0];
          const pType: 'inapp' | 'subs' =
            p.productType === 'subs' ||
            KNOWN_SUBSCRIPTION_PRODUCT_IDS.has(pid) ||
            pid.startsWith('gp_sub_') ||
            pid.includes('premium_monthly')
              ? 'subs'
              : 'inapp';
          this.enqueuePendingReceipt({
            productId: pid,
            productType: pType,
            purchaseToken: p.purchaseToken,
            packageName: p.packageName || 'com.goldpulselive.app',
          });
        }
      }
      void this.reconcileOwnedAndQueuedPurchases(true);
    }).catch(() => undefined);

    // 2. App resumed from background / 3DS browser / payment sheet
    void GoldPriceBilling.addListener('billingAppResumed', () => {
      const now = Date.now();
      if (now - this.lastAutoReconcileAtMs < 15_000) return;
      if (this.readPendingReceipts().length > 0 || authService.isLoggedIn()) {
        this.lastAutoReconcileAtMs = now;
        void this.reconcileOwnedAndQueuedPurchases(false);
      }
    }).catch(() => undefined);

    // 3. Network restored after offline drop during verification
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (this.readPendingReceipts().length > 0) {
          void this.reconcileOwnedAndQueuedPurchases(false);
        }
      });
    }
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private notify(): void {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener failure
      }
    });
  }

  public getCachedEntitlements(): PlayEntitlementsState {
    return this.entitlements;
  }

  public getProductDetails(productId: string): PlayProductDetails | undefined {
    return this.productDetailsMap.get(productId);
  }

  public getFormattedPriceForConsumable(internalPackageId: string): string | null {
    const sku = TOKEN_PACKAGE_TO_PLAY_SKU[internalPackageId];
    if (!sku) return null;
    return this.productDetailsMap.get(sku)?.formattedPrice || null;
  }

  public getSubscriptionOfferDetails(
    planId: PlaySubscriptionPlanId,
    cycle: 'monthly' | 'yearly'
  ): {
    formattedPrice: string | null;
    priceCurrencyCode: string | null;
    billingPeriod: string | null;
    offerToken: string | null;
    basePlanId: string;
    isLivePlayPrice: boolean;
  } | null {
    const spec = PLAN_TO_PLAY_SUBSCRIPTION[planId];
    if (!spec) return null;
    const basePlanId = cycle === 'yearly' ? spec.yearlyBasePlanId : spec.monthlyBasePlanId;
    const details = this.productDetailsMap.get(spec.productId);
    if (!details?.subscriptionOffers?.length) {
      return {
        formattedPrice: null,
        priceCurrencyCode: null,
        billingPeriod: cycle === 'yearly' ? 'P1Y' : 'P1M',
        offerToken: null,
        basePlanId,
        isLivePlayPrice: false,
      };
    }
    const matched =
      details.subscriptionOffers.find((o) => o.basePlanId === basePlanId && !o.offerId) ||
      details.subscriptionOffers.find((o) => o.basePlanId === basePlanId) ||
      details.subscriptionOffers[0];
    return {
      formattedPrice: matched?.formattedPrice || null,
      priceCurrencyCode: matched?.priceCurrencyCode || null,
      billingPeriod: matched?.billingPeriod || (cycle === 'yearly' ? 'P1Y' : 'P1M'),
      offerToken: matched?.offerToken || null,
      basePlanId: matched?.basePlanId || basePlanId,
      isLivePlayPrice: Boolean(matched?.formattedPrice),
    };
  }

  public getFormattedPriceForSubscription(
    planId: PlaySubscriptionPlanId,
    cycle: 'monthly' | 'yearly'
  ): string | null {
    return this.getSubscriptionOfferDetails(planId, cycle)?.formattedPrice || null;
  }

  private buildHeaders(withAuth = true): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (withAuth) {
      const token = authService.getAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  private withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackMessage: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(fallbackMessage));
      }, timeoutMs);
      promise
        .then((val) => {
          clearTimeout(timer);
          resolve(val);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }

  private async ensureBackendSessionToken(): Promise<string | null> {
    const existing = authService.getAuthToken();
    if (existing) return existing;

    try {
      const fbUser = firebaseAuthService.getCurrentFirebaseUser();
      if (fbUser) {
        const synced = await syncFirebaseUserWithBackend(fbUser);
        if (synced.success && synced.token) {
          safeSetLocalStorage('goldpulse_auth_token', synced.token);
          if (synced.user) {
            safeSetLocalStorage('goldpulse_user_session', JSON.stringify(synced.user));
          }
          authService.notify();
          return synced.token;
        }
      }
    } catch {
      // ignore fallback sync errors
    }
    return authService.getAuthToken();
  }

  private async prepareIntentWithRetry(bodyObj: Record<string, unknown>): Promise<{
    ok: boolean;
    obfuscatedAccountId?: string;
    obfuscatedProfileId?: string;
    errorAr?: string;
    errorEn?: string;
  }> {
    let token = await this.ensureBackendSessionToken();
    if (!token) {
      return {
        ok: false,
        errorAr: 'يرجى تسجيل الدخول بحسابك أولاً لإتمام الشراء عبر Google Play.',
        errorEn: 'Please sign in first to complete your Google Play purchase.',
      };
    }

    let res = await fetch(resolveApiUrl('/api/billing/google-play/prepare-intent'), {
      method: 'POST',
      headers: this.buildHeaders(true),
      body: JSON.stringify(bodyObj),
    });

    if (res.status === 401) {
      const fbUser = firebaseAuthService.getCurrentFirebaseUser();
      if (fbUser) {
        const synced = await syncFirebaseUserWithBackend(fbUser);
        if (synced.success && synced.token) {
          safeSetLocalStorage('goldpulse_auth_token', synced.token);
          if (synced.user) {
            safeSetLocalStorage('goldpulse_user_session', JSON.stringify(synced.user));
          }
          authService.notify();
          token = synced.token;
          res = await fetch(resolveApiUrl('/api/billing/google-play/prepare-intent'), {
            method: 'POST',
            headers: this.buildHeaders(true),
            body: JSON.stringify(bodyObj),
          });
        }
      }
    }

    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload?.intent?.obfuscatedAccountId) {
      return {
        ok: false,
        errorAr: payload?.error || 'تعذر تجهيز طلب الشراء من الخادم. يرجى إعادة تسجيل الدخول والمحاولة مجدداً.',
        errorEn: payload?.error || 'Failed to prepare purchase intent on server. Please sign in again and retry.',
      };
    }

    return {
      ok: true,
      obfuscatedAccountId: payload.intent.obfuscatedAccountId,
      obfuscatedProfileId: payload.intent.obfuscatedProfileId,
    };
  }

  private mapNativeLaunchFailure(
    status: string,
    productId: string,
    debugMessage?: string
  ): PlayPurchaseOutcome {
    if (status === 'product_not_found' || status === 'item_unavailable') {
      return {
        ok: false,
        status: 'error',
        messageAr: `المنتج (${productId}) غير متاح حالياً في متجر Google Play لهذا الإصدار. تأكد من تثبيت التطبيق عبر Google Play أو مسار الاختبار الداخلي وتفعيل المنتج في Play Console.`,
        messageEn: `Product (${productId}) is not currently available from Google Play for this build. Ensure the app was installed from Google Play (or Internal Testing) and the SKU is active in Play Console.`,
      };
    }
    if (status === 'billing_unavailable' || status === 'billing_client_unavailable' || status === 'billing_init_error') {
      return {
        ok: false,
        status: 'error',
        messageAr: 'خدمة Google Play Billing غير متوفرة على هذا الجهاز. يرجى التأكد من تسجيل الدخول إلى متجر Google Play وتحديث خدمات Google Play.',
        messageEn: 'Google Play Billing is unavailable on this device. Please sign in to the Google Play Store app and update Google Play Services.',
      };
    }
    if (status === 'developer_error') {
      return {
        ok: false,
        status: 'error',
        messageAr: `تعذر التحقق من إعداد حزمة التطبيق أو توقيع الإصدار لدى Google Play للمنتج (${productId}). تأكد من تثبيت النسخة الموقعة المعتمدة في Play Console.`,
        messageEn: `Google Play configuration check failed for (${productId}). Ensure this signed build matches Play Console.`,
      };
    }
    if (status === 'feature_not_supported') {
      return {
        ok: false,
        status: 'error',
        messageAr: 'إصدار متجر Google Play على هذا الجهاز لا يدعم هذه الميزة. يرجى تحديث متجر Google Play.',
        messageEn: 'The Google Play Store version on this device does not support this billing feature. Please update Google Play Store.',
      };
    }
    if (status === 'network_retryable') {
      return {
        ok: false,
        status: 'error',
        messageAr: 'تعذر الاتصال بخدمة Google Play مؤقتاً. تحقق من اتصال الإنترنت وحاول مرة أخرى.',
        messageEn: 'Temporary connection issue with Google Play Billing. Please check your internet connection and retry.',
      };
    }
    return {
      ok: false,
      status: 'error',
      messageAr: 'تعذر إتمام العملية عبر Google Play حالياً. يرجى المحاولة مرة أخرى.',
      messageEn: debugMessage || 'Google Play purchase flow could not be completed.',
    };
  }

  public async fetchCatalogAndStorePrices(force = false): Promise<PlayCatalogResponse | null> {
    if (!this.catalogCache || force) {
      try {
        const res = await fetch(resolveApiUrl('/api/billing/google-play/catalog'), {
          headers: this.buildHeaders(true),
        });
        if (res.ok) {
          this.catalogCache = (await res.json()) as PlayCatalogResponse;
        }
      } catch {
        // tolerate offline fallback
      }
    }

    if (this.isAndroidNativeApp()) {
      this.initLifecycleListeners();
    }
    if (this.isAndroidNativeApp() && (!this.loadingProducts || force)) {
      this.loadingProducts = true;
      try {
        const inappIds =
          this.catalogCache?.consumables?.map((c) => c.productId) ||
          Object.values(TOKEN_PACKAGE_TO_PLAY_SKU);
        const subsIds =
          this.catalogCache?.subscriptions?.map((s) => s.productId) ||
          Object.values(PLAN_TO_PLAY_SUBSCRIPTION).map((s) => s.productId);

        const avail = await GoldPriceBilling.isBillingAvailable();
        if (avail?.available) {
          const queried = await GoldPriceBilling.queryProducts({ inappIds, subsIds });
          for (const pd of queried?.products || []) {
            this.productDetailsMap.set(pd.productId, pd);
          }
          this.notify();
        }
      } catch {
        // non-fatal when running in non-Play emulator without Play Store account
      } finally {
        this.loadingProducts = false;
      }
    }

    return this.catalogCache;
  }

  public clearCachedEntitlementsOnLogout(): void {
    this.entitlements = { ...DEFAULT_ENTITLEMENTS };
    this.initialSyncResolved = true;
    this.initialSyncPromise = null;
    admobService.setAdFreeStatus(false);
    this.notify();
  }

  /**
   * Waits for the initial authoritative server entitlements check (/api/entitlements/me)
   * before requesting ads on cold start for signed-in users. Never trusts localStorage alone.
   */
  public async waitForInitialEntitlementsSync(timeoutMs = 2500): Promise<PlayEntitlementsState> {
    if (this.initialSyncResolved) {
      return this.entitlements;
    }
    const token = authService.getAuthToken();
    const user = authService.getCurrentUser();
    if (!token || !user || user.id === 'usr_guest') {
      this.initialSyncResolved = true;
      return this.entitlements;
    }
    if (!this.initialSyncPromise) {
      this.initialSyncPromise = this.refreshEntitlements();
    }
    try {
      await Promise.race([
        this.initialSyncPromise,
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    } catch {
      // ignore timeout/network error
    }
    return this.entitlements;
  }

  public async refreshEntitlements(): Promise<PlayEntitlementsState> {
    const run = this.refreshEntitlementsInternal();
    if (!this.initialSyncResolved && !this.initialSyncPromise) {
      this.initialSyncPromise = run;
    }
    return run;
  }

  private async refreshEntitlementsInternal(): Promise<PlayEntitlementsState> {
    if (this.isAndroidNativeApp()) {
      this.initLifecycleListeners();
    }
    const token = authService.getAuthToken();
    const user = authService.getCurrentUser();
    if (!token || !user || user.id === 'usr_guest') {
      this.entitlements = { ...DEFAULT_ENTITLEMENTS };
      this.initialSyncResolved = true;
      admobService.setAdFreeStatus(false);
      this.notify();
      return this.entitlements;
    }

    try {
      let res = await fetch(resolveApiUrl('/api/entitlements/me'), {
        headers: this.buildHeaders(true),
      });
      if (res.status === 404) {
        res = await fetch(resolveApiUrl('/api/billing/google-play/entitlements'), {
          headers: this.buildHeaders(true),
        });
      }
      if (res.ok) {
        const data = await res.json();
        const entObj = data?.entitlements || data || {};
        const next: PlayEntitlementsState = {
          isPremium: Boolean(data?.isPremium ?? entObj?.isPremium ?? (data?.tier && data.tier !== 'FREE')),
          no_ads: Boolean(data?.no_ads ?? entObj?.no_ads),
          tier: data?.tier || entObj?.tier || 'Free',
          planId: data?.planId || entObj?.planId || 'Free',
          subscriptionStatus: data?.subscriptionStatus || entObj?.subscriptionStatus || 'FREE',
          currentPeriodEnd: data?.currentPeriodEnd ?? entObj?.currentPeriodEnd ?? entObj?.effectiveExpiryTime ?? null,
          productId: data?.productId ?? entObj?.productId ?? null,
          basePlanId: data?.basePlanId ?? entObj?.basePlanId ?? null,
          playStoreManageUrl: data?.playStoreManageUrl ?? entObj?.playStoreManageUrl ?? null,
          hasVipSignalsAccess: Boolean(data?.hasVipSignalsAccess ?? entObj?.hasVipSignalsAccess),
          hasAiAccess: Boolean(data?.hasAiAccess ?? entObj?.hasAiAccess),
          hasGoldDirectionAccess: Boolean(
            data?.hasGoldDirectionAccess ?? entObj?.hasGoldDirectionAccess ?? data?.isPremium
          ),
          hasTechnicalAnalysisAccess: Boolean(
            data?.hasTechnicalAnalysisAccess ?? entObj?.hasTechnicalAnalysisAccess ?? data?.isPremium
          ),
          adFreeStandaloneActive: Boolean(data?.adFreeStandaloneActive ?? entObj?.adFreeStandaloneActive),
          adFreeSources: Array.isArray(data?.adFreeSources ?? entObj?.adFreeSources)
            ? (data?.adFreeSources ?? entObj?.adFreeSources)
            : [],
          saghaStore: data?.saghaStore ?? entObj?.saghaStore,
          tokenBalance: typeof data?.tokenBalance === 'number' ? data.tokenBalance : undefined,
          syncedAt: Date.now(),
        };
        this.entitlements = next;
        this.initialSyncResolved = true;
        admobService.setAdFreeStatus(next.no_ads || next.isPremium);
        this.notify();
        if (this.isAndroidNativeApp() && Date.now() - this.lastAutoReconcileAtMs > 45_000) {
          this.lastAutoReconcileAtMs = Date.now();
          void this.reconcileOwnedAndQueuedPurchases(false);
        }
        return next;
      }
    } catch {
      // keep existing state when offline
    }
    this.initialSyncResolved = true;
    return this.entitlements;
  }

  private async postVerifyProductWithRetry(body: {
    productId: string;
    purchaseToken: string;
    packageName: string;
  }): Promise<{ ok: boolean; status: number; payload: any; networkError?: boolean }> {
    const delays = [0, 1400, 3000];
    let lastStatus = 0;
    let lastPayload: any = {};
    for (let i = 0; i < delays.length; i += 1) {
      if (delays[i] > 0) {
        await new Promise((r) => setTimeout(r, delays[i]));
      }
      try {
        await this.ensureBackendSessionToken();
        const res = await fetch(resolveApiUrl('/api/billing/google-play/verify-product'), {
          method: 'POST',
          headers: this.buildHeaders(true),
          body: JSON.stringify(body),
        });
        lastStatus = res.status;
        lastPayload = await res.json().catch(() => ({}));
        if (res.ok) {
          return { ok: true, status: res.status, payload: lastPayload };
        }
        const retryable = Boolean(lastPayload?.retryable) || res.status === 408 || res.status === 429 || res.status >= 502;
        if (!retryable) {
          return { ok: false, status: res.status, payload: lastPayload };
        }
      } catch {
        if (i === delays.length - 1) {
          return { ok: false, status: 0, payload: {}, networkError: true };
        }
      }
    }
    return { ok: false, status: lastStatus, payload: lastPayload };
  }

  public async purchaseTokens(
    internalPackageId: string,
    allowAlreadyOwnedRetry = true
  ): Promise<PlayPurchaseOutcome> {
    if (!this.isAndroidNativeApp()) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'الشراء عبر Google Play متاح فقط داخل تطبيق Android.',
        messageEn: 'Google Play purchases are only available inside the Android app.',
      };
    }

    const productId = TOKEN_PACKAGE_TO_PLAY_SKU[internalPackageId];
    if (!productId) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'باقة التوكنز المطلوبة غير مدعومة في Google Play.',
        messageEn: 'Requested token package is not mapped in Google Play catalog.',
      };
    }

    if (this.purchaseInFlight && allowAlreadyOwnedRetry) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'توجد عملية شراء جارية حالياً، يرجى الانتظار حتى تكتمل.',
        messageEn: 'Another purchase is already in progress. Please wait.',
      };
    }

    this.initLifecycleListeners();
    this.purchaseInFlight = true;
    try {
      const avail = await this.withTimeout(
        GoldPriceBilling.isBillingAvailable(),
        10_000,
        'Google Play Billing connection timed out.'
      );
      if (!avail?.available) {
        return this.mapNativeLaunchFailure(
          avail?.errorCode || 'billing_unavailable',
          productId,
          avail?.message
        );
      }

      const intentPrep = await this.prepareIntentWithRetry({ productId });
      if (!intentPrep.ok || !intentPrep.obfuscatedAccountId) {
        return {
          ok: false,
          status: 'error',
          messageAr: intentPrep.errorAr || 'تعذر تجهيز طلب الشراء من الخادم.',
          messageEn: intentPrep.errorEn || 'Failed to prepare purchase intent on server.',
        };
      }

      const launchRes = await this.withTimeout(
        GoldPriceBilling.launchPurchase({
          productId,
          productType: 'inapp',
          obfuscatedAccountId: intentPrep.obfuscatedAccountId,
          obfuscatedProfileId: intentPrep.obfuscatedProfileId,
        }),
        180_000,
        'Google Play purchase dialog timed out.'
      );

      if (launchRes.status === 'cancelled') {
        return {
          ok: false,
          status: 'cancelled',
          messageAr: 'تم إلغاء عملية الشراء. لم يتم خصم أي مبلغ أو تعديل الرصيد.',
          messageEn: 'Purchase was cancelled. No charges or balance changes were made.',
        };
      }

      if (launchRes.status === 'pending' || launchRes.purchase?.purchaseState === 'pending') {
        if (launchRes.purchase?.purchaseToken) {
          const pkgName = launchRes.purchase.packageName || 'com.goldpulselive.app';
          this.enqueuePendingReceipt({
            productId,
            productType: 'inapp',
            purchaseToken: launchRes.purchase.purchaseToken,
            packageName: pkgName,
          });
          // Register PENDING state on server immediately so tokenHash->userId binding survives >30m settlement delays
          void fetch(resolveApiUrl('/api/billing/google-play/verify-product'), {
            method: 'POST',
            headers: this.buildHeaders(true),
            body: JSON.stringify({
              productId,
              purchaseToken: launchRes.purchase.purchaseToken,
              packageName: pkgName,
            }),
          }).catch(() => undefined);
        }
        return {
          ok: false,
          status: 'pending',
          tokensGranted: 0,
          messageAr: 'العملية قيد التأكيد لدى Google Play (Pending). لن يُمنح الرصيد قبل التأكيد النهائي وستُضاف التوكنز تلقائياً فور اكتمال الدفع.',
          messageEn: 'Purchase is pending on Google Play. Tokens will be credited automatically once payment settles.',
        };
      }

      if (launchRes.status === 'already_owned') {
        const restored = await this.restorePurchases();
        if (restored.ok && (restored.tokensGranted || 0) > 0) {
          return {
            ok: true,
            status: 'purchased',
            tokensGranted: restored.tokensGranted,
            newBalance: restored.newBalance,
            messageAr: `تمت استعادة عملية شراء سابقة معلقة وإضافة ${restored.tokensGranted} توكن إلى رصيدك بنجاح!`,
            messageEn: `Recovered an unconsumed purchase and credited ${restored.tokensGranted} AI Tokens!`,
          };
        }
        if (allowAlreadyOwnedRetry && restored.ok) {
          // Stale local Play Store cache cleared after consuming already-credited item -> retry launch once cleanly
          return await this.purchaseTokens(internalPackageId, false);
        }
        return {
          ok: restored.ok,
          status: restored.ok ? 'purchased' : 'error',
          messageAr: restored.messageAr,
          messageEn: restored.messageEn,
        };
      }

      if (launchRes.status !== 'purchased' || !launchRes.purchase?.purchaseToken) {
        return this.mapNativeLaunchFailure(launchRes.status, productId, launchRes.debugMessage);
      }

      const purchaseToken = launchRes.purchase.purchaseToken;
      const packageName = launchRes.purchase.packageName || 'com.goldpulselive.app';
      this.enqueuePendingReceipt({
        productId,
        productType: 'inapp',
        purchaseToken,
        packageName,
      });

      const verifyAttempt = await this.postVerifyProductWithRetry({
        productId,
        purchaseToken,
        packageName,
      });
      const verifyPayload = verifyAttempt.payload;

      if (!verifyAttempt.ok) {
        const terminalNonRetryable =
          verifyAttempt.status === 400 || verifyAttempt.status === 403 || verifyAttempt.status === 409;
        if (terminalNonRetryable) {
          this.dequeuePendingReceipt(purchaseToken);
        }
        const serverCode = String(verifyPayload?.code || '');
        if (serverCode === 'GOOGLE_PLAY_CREDENTIALS_NOT_CONFIGURED') {
          return {
            ok: false,
            status: 'error',
            messageAr:
              'تم حفظ إيصال Google Play بأمان على جهازك، ولكن التحقق من الخادم غير متاح مؤقتاً. لم يضع حقك — اضغط "استعادة المشتريات" لاحقاً لإضافة الرصيد.',
            messageEn:
              'Your Google Play receipt was safely saved on this device while server verification is temporarily unavailable. Use Restore Purchases later to credit your tokens.',
          };
        }
        if (verifyAttempt.networkError || verifyAttempt.status >= 500) {
          return {
            ok: false,
            status: 'pending',
            messageAr:
              'تم الدفع عبر Google Play وحُفظ الإيصال بأمان، وتعذر الاتصال بالخادم لحظياً. سيُعاد التحقق تلقائياً فور استقرار الشبكة أو عبر زر "استعادة المشتريات".',
            messageEn:
              'Google Play payment succeeded and your receipt is saved safely. Server verification will retry automatically when online or via Restore Purchases.',
          };
        }
        return {
          ok: false,
          status: 'error',
          messageAr: verifyPayload?.error || 'تعذر التحقق من إيصال Google Play على الخادم.',
          messageEn: verifyPayload?.error || 'Server verification of Google Play purchase failed.',
        };
      }

      if (verifyPayload.status === 'pending') {
        return {
          ok: false,
          status: 'pending',
          tokensGranted: 0,
          messageAr: 'العملية ما زالت قيد المراجعة في Google Play ولن يتم منح الرصيد قبل التأكيد النهائي.',
          messageEn: 'Payment is still pending confirmation on Google Play.',
        };
      }

      // STRICT ORDER: Consume locally ONLY AFTER backend confirms verification & wallet credit!
      await GoldPriceBilling.consumePurchase({ purchaseToken }).catch(() => undefined);
      this.dequeuePendingReceipt(purchaseToken);

      const activeUser = authService.getCurrentUser();
      if (activeUser?.id) {
        await import('./chartAnalystService')
          .then(({ chartAnalystService }) =>
            chartAnalystService.refreshUserTokenBalance(activeUser.id, activeUser.email)
          )
          .catch(() => undefined);
      }
      await this.refreshEntitlements();

      const outcome: PlayPurchaseOutcome = {
        ok: true,
        status: 'purchased',
        idempotent: Boolean(verifyPayload.idempotent),
        tokensGranted: Number(verifyPayload.tokensGranted || 0),
        newBalance: Number(verifyPayload.newBalance || 0),
        messageAr: verifyPayload.idempotent
          ? 'تم التحقق من العملية مسبقاً ومزامنة رصيدك الحالي بأمان (دون تكرار الشحن).'
          : `تم التحقق من الشراء وإضافة ${verifyPayload.tokensGranted || 0} AI Token إلى رصيدك فوراً!`,
        messageEn: verifyPayload.idempotent
          ? 'Purchase was already verified; wallet balance synced safely without duplicate credit.'
          : `Purchase verified! ${verifyPayload.tokensGranted || 0} AI Tokens added to your account immediately.`,
      };
      this.emitSettlementEvent(outcome);
      return outcome;
    } catch (err: any) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'حدث خطأ أثناء الاتصال بخدمة Google Play Billing. تحقق من الاتصال وحاول مجدداً.',
        messageEn: err?.message || 'Google Play Billing error.',
      };
    } finally {
      if (allowAlreadyOwnedRetry) {
        this.purchaseInFlight = false;
      }
    }
  }

  private async postVerifySubscriptionWithRetry(body: {
    productId: string;
    basePlanId: string;
    purchaseToken: string;
    packageName: string;
  }): Promise<{ ok: boolean; status: number; payload: any; networkError?: boolean }> {
    const delays = [0, 1400, 3000];
    let lastStatus = 0;
    let lastPayload: any = {};
    for (let i = 0; i < delays.length; i += 1) {
      if (delays[i] > 0) {
        await new Promise((r) => setTimeout(r, delays[i]));
      }
      try {
        await this.ensureBackendSessionToken();
        const res = await fetch(resolveApiUrl('/api/billing/google-play/verify-subscription'), {
          method: 'POST',
          headers: this.buildHeaders(true),
          body: JSON.stringify(body),
        });
        lastStatus = res.status;
        lastPayload = await res.json().catch(() => ({}));
        if (res.ok) {
          return { ok: true, status: res.status, payload: lastPayload };
        }
        const retryable =
          Boolean(lastPayload?.retryable) || res.status === 408 || res.status === 429 || res.status >= 502;
        if (!retryable) {
          return { ok: false, status: res.status, payload: lastPayload };
        }
      } catch {
        if (i === delays.length - 1) {
          return { ok: false, status: 0, payload: {}, networkError: true };
        }
      }
    }
    return { ok: false, status: lastStatus, payload: lastPayload };
  }

  public async purchaseSubscription(
    planId: PlaySubscriptionPlanId,
    cycle: 'monthly' | 'yearly' = 'monthly'
  ): Promise<PlayPurchaseOutcome> {
    if (!this.isAndroidNativeApp()) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'الاشتراك عبر Google Play متاح فقط داخل تطبيق Android.',
        messageEn: 'Google Play subscriptions are only available inside the Android app.',
      };
    }

    if (this.purchaseInFlight) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'توجد عملية شراء قيد التنفيذ بالفعل. يرجى الانتظار لحظة.',
        messageEn: 'Another purchase is already in progress. Please wait a moment.',
      };
    }

    const spec = PLAN_TO_PLAY_SUBSCRIPTION[planId];
    if (!spec) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'الباقة المطلوبة غير متاحة عبر Google Play.',
        messageEn: 'Requested subscription plan is not available.',
      };
    }
    const basePlanId = cycle === 'yearly' ? spec.yearlyBasePlanId : spec.monthlyBasePlanId;

    this.initLifecycleListeners();
    this.purchaseInFlight = true;
    try {
      const avail = await this.withTimeout(
        GoldPriceBilling.isBillingAvailable(),
        10_000,
        'Google Play Billing connection timed out.'
      );
      if (!avail?.available || avail.subscriptionsSupported === false) {
        return this.mapNativeLaunchFailure(
          avail?.errorCode || 'billing_unavailable',
          spec.productId,
          avail?.message || 'Subscriptions are not supported on this Google Play environment.'
        );
      }

      const intentPrep = await this.prepareIntentWithRetry({ productId: spec.productId, basePlanId });
      if (!intentPrep.ok || !intentPrep.obfuscatedAccountId) {
        return {
          ok: false,
          status: 'error',
          messageAr: intentPrep.errorAr || 'تعذر تجهيز اشتراك Google Play على الخادم.',
          messageEn: intentPrep.errorEn || 'Failed to prepare subscription intent.',
        };
      }

      const details = this.productDetailsMap.get(spec.productId);
      const matchedOffer =
        details?.subscriptionOffers?.find((o) => o.basePlanId === basePlanId && !o.offerId) ||
        details?.subscriptionOffers?.find((o) => o.basePlanId === basePlanId);

      const launchRes = await this.withTimeout(
        GoldPriceBilling.launchPurchase({
          productId: spec.productId,
          productType: 'subs',
          basePlanId,
          offerToken: matchedOffer?.offerToken,
          obfuscatedAccountId: intentPrep.obfuscatedAccountId,
          obfuscatedProfileId: intentPrep.obfuscatedProfileId,
        }),
        180_000,
        'Google Play subscription dialog timed out.'
      );

      if (launchRes.status === 'cancelled') {
        return {
          ok: false,
          status: 'cancelled',
          messageAr: 'تم إلغاء الاشتراك.',
          messageEn: 'Subscription cancelled.',
        };
      }

      if (launchRes.status === 'pending' || launchRes.purchase?.purchaseState === 'pending') {
        if (launchRes.purchase?.purchaseToken) {
          this.enqueuePendingReceipt({
            productId: spec.productId,
            productType: 'subs',
            basePlanId,
            purchaseToken: launchRes.purchase.purchaseToken,
            packageName: launchRes.purchase.packageName || 'com.goldpulselive.app',
          });
        }
        return {
          ok: false,
          status: 'pending',
          messageAr: 'الاشتراك قيد المعالجة لدى Google Play وسيُفعّل فور تأكيد الدفع.',
          messageEn: 'Subscription is pending confirmation from Google Play and will activate once confirmed.',
        };
      }

      if (launchRes.status === 'already_owned') {
        const restored = await this.restorePurchases();
        return {
          ok: restored.ok,
          status: restored.ok ? 'purchased' : 'error',
          entitlements: restored.entitlements,
          messageAr: restored.messageAr,
          messageEn: restored.messageEn,
        };
      }

      if (launchRes.status !== 'purchased' || !launchRes.purchase?.purchaseToken) {
        return this.mapNativeLaunchFailure(launchRes.status, spec.productId, launchRes.debugMessage);
      }

      const purchaseToken = launchRes.purchase.purchaseToken;
      const packageName = launchRes.purchase.packageName || 'com.goldpulselive.app';
      // Queue receipt immediately so a dropped connection never loses a paid subscription!
      this.enqueuePendingReceipt({
        productId: spec.productId,
        productType: 'subs',
        basePlanId,
        purchaseToken,
        packageName,
      });

      const verifyAttempt = await this.postVerifySubscriptionWithRetry({
        productId: spec.productId,
        basePlanId,
        purchaseToken,
        packageName,
      });
      const verifyPayload = verifyAttempt.payload;

      if (!verifyAttempt.ok) {
        const terminalNonRetryable =
          verifyAttempt.status === 400 || verifyAttempt.status === 403 || verifyAttempt.status === 409;
        if (terminalNonRetryable) {
          this.dequeuePendingReceipt(purchaseToken);
        }
        if (verifyAttempt.networkError || verifyAttempt.status >= 500 || verifyPayload?.code === 'GOOGLE_PLAY_CREDENTIALS_NOT_CONFIGURED') {
          return {
            ok: false,
            status: 'pending',
            messageAr:
              'تم استلام إيصال اشتراك Google Play وحفظه بأمان على جهازك، بانتظار إتمام التحقق من الخادم. يمكنك الضغط على "استعادة المشتريات" لاحقاً.',
            messageEn:
              'Your Google Play subscription receipt was saved safely and is awaiting server verification. Tap Restore Purchases to re-sync.',
          };
        }
        return {
          ok: false,
          status: 'error',
          messageAr: verifyPayload?.error || 'تعذر تفعيل الاشتراك من الخادم.',
          messageEn: verifyPayload?.error || 'Failed to verify subscription on server.',
        };
      }

      if (verifyPayload?.status === 'pending') {
        return {
          ok: false,
          status: 'pending',
          messageAr: 'الاشتراك ما زال قيد التأكيد لدى Google Play.',
          messageEn: 'Subscription is still pending confirmation on Google Play.',
        };
      }

      this.dequeuePendingReceipt(purchaseToken);

      if (!verifyPayload?.isEntitled) {
        return {
          ok: false,
          status: 'error',
          messageAr: verifyPayload?.error || 'الاشتراك غير نشط حالياً وفق سجل Google Play.',
          messageEn: verifyPayload?.error || 'Subscription is not currently entitled according to Google Play.',
        };
      }

      const ent = await this.refreshEntitlements();
      if (typeof (authService as any).refreshCurrentUserFromServer === 'function') {
        await (authService as any).refreshCurrentUserFromServer(true).catch(() => undefined);
      }

      const outcome: PlayPurchaseOutcome = {
        ok: true,
        status: 'purchased',
        entitlements: ent,
        messageAr: `تم تفعيل ${planId} عبر Google Play بنجاح${ent.no_ads ? ' مع إيقاف جميع الإعلانات فوراً' : ''}.`,
        messageEn: `${planId} activated via Google Play${ent.no_ads ? ' with ads disabled immediately' : ''}.`,
      };
      this.emitSettlementEvent(outcome);
      return outcome;
    } catch (err: any) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'حدث خطأ أثناء تفعيل الاشتراك.',
        messageEn: err?.message || 'Subscription error.',
      };
    } finally {
      this.purchaseInFlight = false;
    }
  }

  public async reconcileOwnedAndQueuedPurchases(emitIfCredited = false): Promise<PlayPurchaseOutcome> {
    if (this.reconcileInFlight) return this.reconcileInFlight;
    this.reconcileInFlight = this.restorePurchasesInternal(emitIfCredited).finally(() => {
      this.reconcileInFlight = null;
    });
    return this.reconcileInFlight;
  }

  public async restorePurchases(): Promise<PlayPurchaseOutcome> {
    return this.reconcileOwnedAndQueuedPurchases(true);
  }

  private async restorePurchasesInternal(emitIfCredited: boolean): Promise<PlayPurchaseOutcome> {
    if (!this.isAndroidNativeApp()) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'استعادة المشتريات متاحة فقط داخل تطبيق Android.',
        messageEn: 'Restore purchases is only available on Android.',
      };
    }

    const token = await this.ensureBackendSessionToken();
    if (!token) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'يرجى تسجيل الدخول أولاً لاستعادة مشتريات Google Play.',
        messageEn: 'Please sign in first to restore Google Play purchases.',
      };
    }

    try {
      const queried = await GoldPriceBilling.queryPurchases().catch(() => ({ purchases: [] as PlayPurchaseRecord[] }));
      const mergedByToken = new Map<
        string,
        { purchaseToken: string; productId?: string; productType?: 'inapp' | 'subs'; basePlanId?: string; packageName?: string }
      >();

      for (const p of queried?.purchases || []) {
        if (!p?.purchaseToken) continue;
        mergedByToken.set(p.purchaseToken, {
          purchaseToken: p.purchaseToken,
          productId: p.productId || p.products?.[0],
          productType: p.productType,
          packageName: p.packageName || 'com.goldpulselive.app',
        });
      }
      for (const q of this.readPendingReceipts()) {
        if (!mergedByToken.has(q.purchaseToken)) {
          mergedByToken.set(q.purchaseToken, {
            purchaseToken: q.purchaseToken,
            productId: q.productId,
            productType: q.productType,
            basePlanId: q.basePlanId,
            packageName: q.packageName,
          });
        }
      }

      const purchases = Array.from(mergedByToken.values());
      const res = await fetch(resolveApiUrl('/api/billing/google-play/restore-purchases'), {
        method: 'POST',
        headers: this.buildHeaders(true),
        body: JSON.stringify({ purchases }),
      });
      const data = await res.json().catch(() => ({}));

      let totalTokensGranted = 0;
      const itemResults: Array<any> = Array.isArray(data?.results) ? data.results : [];
      // Match returned results back to tokens so verified consumables get consumed on-device too
      for (let idx = 0; idx < itemResults.length; idx += 1) {
        const r = itemResults[idx];
        const added = Number(r?.tokensGranted || 0);
        if (added > 0) totalTokensGranted += added;
      }

      if (res.ok) {
        for (const item of purchases) {
          const matchedRes = itemResults.find((r) => r?.productId === item.productId);
          if (item.productType === 'inapp' && matchedRes?.success && matchedRes?.status === 'purchased') {
            await GoldPriceBilling.consumePurchase({ purchaseToken: item.purchaseToken }).catch(() => undefined);
            this.dequeuePendingReceipt(item.purchaseToken);
          } else if (item.productType === 'subs' && matchedRes?.success && matchedRes?.status !== 'pending') {
            this.dequeuePendingReceipt(item.purchaseToken);
          } else if (matchedRes && !matchedRes.success && matchedRes.code !== 'GOOGLE_PLAY_UPSTREAM_TIMEOUT' && matchedRes.code !== 'GOOGLE_PLAY_UPSTREAM_ERROR' && matchedRes.code !== 'GOOGLE_PLAY_CREDENTIALS_NOT_CONFIGURED') {
            this.dequeuePendingReceipt(item.purchaseToken);
          }
        }
      }

      const ent = await this.refreshEntitlements();
      const activeUser = authService.getCurrentUser();
      if (activeUser?.id) {
        await import('./chartAnalystService')
          .then(({ chartAnalystService }) =>
            chartAnalystService.refreshUserTokenBalance(activeUser.id, activeUser.email)
          )
          .catch(() => undefined);
      }

      const restoredCount = Number(data?.restoredCount || 0);
      const failedItems = itemResults.filter((r) => r && r.success === false);
      const hasBlockingFailure =
        !res.ok || (purchases.length > 0 && restoredCount === 0 && failedItems.length > 0 && !ent.isPremium);
      const firstFail = failedItems[0];

      const outcome: PlayPurchaseOutcome = hasBlockingFailure
        ? {
            ok: false,
            status: 'error',
            tokensGranted: totalTokensGranted,
            newBalance: typeof data?.tokenBalance === 'number' ? data.tokenBalance : ent.tokenBalance,
            entitlements: ent,
            messageAr:
              firstFail?.code === 'GOOGLE_PLAY_CREDENTIALS_NOT_CONFIGURED'
                ? 'تعذر التحقق من اشتراك Google Play على الخادم مؤقتاً (إعدادات التحقق غير مكتملة). يرجى المحاولة مرة أخرى بعد قليل.'
                : firstFail?.error || 'تعذر التحقق من مشتريات Google Play على الخادم. يرجى المحاولة مجدداً.',
            messageEn:
              firstFail?.error || 'Could not verify your Google Play purchase with the server. Please try again.',
          }
        : {
            ok: true,
            status: 'purchased',
            tokensGranted: totalTokensGranted,
            newBalance: typeof data?.tokenBalance === 'number' ? data.tokenBalance : ent.tokenBalance,
            entitlements: ent,
            messageAr:
              totalTokensGranted > 0
                ? `تمت استعادة مشترياتك وإضافة ${totalTokensGranted} AI Token إلى رصيدك فوراً!`
                : ent.isPremium || restoredCount > 0
                  ? `تمت استعادة الاشتراك بنجاح وتفعيل GoldPulse Live Premium بدون إعلانات.`
                  : 'تم فحص حساب Google Play ومزامنة الصلاحيات والرصيد الحالي.',
            messageEn:
              totalTokensGranted > 0
                ? `Restored purchases and credited ${totalTokensGranted} AI Tokens immediately!`
                : ent.isPremium || restoredCount > 0
                  ? 'Subscription restored and GoldPulse Live Premium (ad-free) is now active.'
                  : 'Checked Google Play purchases and synced current entitlements.',
          };
      if (emitIfCredited && totalTokensGranted > 0) {
        this.emitSettlementEvent(outcome);
      }
      return outcome;
    } catch (err: any) {
      return {
        ok: false,
        status: 'error',
        messageAr: 'تعذر استعادة المشتريات من Google Play. تحقق من اتصال الإنترنت وحاول مجدداً.',
        messageEn: err?.message || 'Restore failed.',
      };
    }
  }

  public async getManageSubscriptionInfo(): Promise<{
    managementUrl: string;
    hasActivePlaySubscription: boolean;
    messageAr?: string;
    messageEn?: string;
  }> {
    const fallbackUrl = 'https://play.google.com/store/account/subscriptions?package=com.goldpulselive.live';
    try {
      const res = await fetch(resolveApiUrl('/api/billing/google-play/manage-subscription'), {
        headers: this.buildHeaders(true),
      });
      if (res.ok) {
        const data = await res.json();
        return {
          managementUrl: data?.managementUrl || fallbackUrl,
          hasActivePlaySubscription: Boolean(data?.hasActivePlaySubscription),
          messageAr: data?.messageAr,
          messageEn: data?.messageEn,
        };
      }
    } catch {
      // use fallback URL
    }
      return { managementUrl: fallbackUrl, hasActivePlaySubscription: false };
  }

  public resolveSubscriptionPlanFromItem(
    item: PaymentItem
  ): PlaySubscriptionPlanId {
    const raw = `${item.planId || ''} ${item.id || ''} ${item.nameEn || ''} ${item.nameAr || ''}`.toLowerCase();
    if (raw.includes('plus') || raw.includes('بلس') || raw.includes('gpl_pro')) {
      return 'GoldPulse Plus';
    }
    if (raw.includes('premium') || raw.includes('goldprice_premium')) {
      return 'GoldPulse Live Premium';
    }
    if (raw.includes('royal') || raw.includes('vip') || raw.includes('ملكية')) {
      return 'Royal Membership';
    }
    if (raw.includes('ad-free') || raw.includes('adfree') || raw.includes('بدون إعلانات')) {
      return 'Ad-Free';
    }
    return 'Gold Membership';
  }

  public async purchaseFromPaymentItem(
    item: PaymentItem,
    cycle: 'monthly' | 'yearly' = 'monthly'
  ): Promise<PlayPurchaseOutcome> {
    if (item.type === 'ai_tokens') {
      const pkgKey = String(item.id || '')
        .replace(/^pkg_/i, '')
        .trim()
        .toLowerCase();
      return this.purchaseTokens(pkgKey);
    }
    const resolvedPlan = this.resolveSubscriptionPlanFromItem(item);
    return this.purchaseSubscription(resolvedPlan, cycle);
  }
}

export const googlePlayBillingService = new GooglePlayBillingService();
