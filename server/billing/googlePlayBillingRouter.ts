import { Router, Request, Response, NextFunction } from 'express';
import { verifyAuthToken } from '../authService';
import {
  buildGooglePlaySubscriptionManageUrl,
  findConsumableProductSpec,
  getPublicCatalogPayload,
  isWebManagedOnlyProduct,
} from './googlePlayCatalog';
import {
  createLiveGooglePlayApiTransport,
  GooglePlayApiTransport,
  PubSubOidcVerifyOptions,
} from './googlePlayApiClient';
import {
  GooglePlayEngineCallbacks,
  GooglePlayEntitlementEngine,
} from './googlePlayEntitlementEngine';

export interface GooglePlayBillingRouterOptions {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => any;
  callbacks: GooglePlayEngineCallbacks;
  transport?: GooglePlayApiTransport;
  storeFilePath?: string;
  subscriptionsStoreFilePath?: string;
  packageName?: string;
  tokenEncryptionKey?: string | Buffer;
  rtdnVerifyOptions?: PubSubOidcVerifyOptions;
  registerAsGlobalResolver?: boolean;
  nowProvider?: () => number;
  extractOptionalUserId?: (req: Request) => string | null;
}

function defaultExtractOptionalUserId(req: Request): string | null {
  try {
    // Trust upstream authenticateToken (supports both HMAC session tokens & Firebase ID tokens)
    const preAuthUid = resolveAuthenticatedUserId(req);
    if (preAuthUid) return preAuthUid;

    const authHeader = String(req.headers.authorization || '').trim();
    if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
    const token = authHeader.slice(7).trim();
    const payload = verifyAuthToken(token);
    return payload?.userId ? String(payload.userId) : null;
  } catch {
    return null;
  }
}

function resolveAuthenticatedUserId(req: Request): string {
  const userObj = (req as any).user;
  return String(userObj?.userId || userObj?.id || '').trim();
}

export function createGooglePlayBillingHub(options: GooglePlayBillingRouterOptions) {
  const transport = options.transport || createLiveGooglePlayApiTransport();
  const engine = new GooglePlayEntitlementEngine({
    transport,
    callbacks: options.callbacks,
    storeFilePath: options.storeFilePath,
    subscriptionsStoreFilePath: options.subscriptionsStoreFilePath,
    packageName: options.packageName,
    tokenEncryptionKey: options.tokenEncryptionKey,
    rtdnVerifyOptions: options.rtdnVerifyOptions,
    registerAsGlobalResolver: options.registerAsGlobalResolver,
    nowProvider: options.nowProvider,
  });

  const router = Router();
  const getOptionalUid = options.extractOptionalUserId || defaultExtractOptionalUserId;

  router.get('/api/billing/google-play/catalog', (req: Request, res: Response) => {
    try {
      const uid = getOptionalUid(req);
      return res.json({
        success: true,
        ...getPublicCatalogPayload(uid),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to load catalog' });
    }
  });

  router.post('/api/billing/google-play/prepare-intent', options.requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = resolveAuthenticatedUserId(req);
      const { productId, basePlanId } = req.body || {};
      const result = await engine.preparePurchaseIntent({
        userId,
        productId: String(productId || ''),
        basePlanId: basePlanId ? String(basePlanId) : undefined,
      });
      return res.status(result.httpStatus).json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to prepare purchase intent' });
    }
  });

  router.post('/api/billing/google-play/verify-product', options.requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = resolveAuthenticatedUserId(req);
      const { productId, purchaseToken, packageName } = req.body || {};
      const result = await engine.verifyOneTimeProductPurchase({
        userId,
        productId: String(productId || ''),
        purchaseToken: String(purchaseToken || ''),
        packageName: packageName ? String(packageName) : undefined,
      });
      return res.status(result.httpStatus).json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to verify one-time purchase' });
    }
  });

  router.post(
    '/api/billing/google-play/verify-subscription',
    options.requireAuth,
    async (req: Request, res: Response) => {
      try {
        const userId = resolveAuthenticatedUserId(req);
        const { productId, basePlanId, purchaseToken, packageName } = req.body || {};
        const result = await engine.verifySubscriptionPurchase({
          userId,
          productId: productId ? String(productId) : undefined,
          basePlanId: basePlanId ? String(basePlanId) : undefined,
          purchaseToken: String(purchaseToken || ''),
          packageName: packageName ? String(packageName) : undefined,
        });
        return res.status(result.httpStatus).json(result);
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Failed to verify subscription' });
      }
    }
  );

  router.post('/api/billing/google-play/verify-purchase', options.requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = resolveAuthenticatedUserId(req);
      const { productId, productType, basePlanId, purchaseToken, packageName } = req.body || {};
      const cleanProductId = String(productId || '').trim();
      const cleanType = String(productType || '').trim().toLowerCase();

      if (isWebManagedOnlyProduct(cleanProductId)) {
        return res.status(400).json({
          success: false,
          code: 'SAGHA_STORE_WEB_MANAGED_ONLY',
          error: 'Sagha Store subscriptions remain website-managed.',
        });
      }

      if (cleanType === 'inapp' || (!cleanType && findConsumableProductSpec(cleanProductId))) {
        const result = await engine.verifyOneTimeProductPurchase({
          userId,
          productId: cleanProductId,
          purchaseToken: String(purchaseToken || ''),
          packageName: packageName ? String(packageName) : undefined,
        });
        return res.status(result.httpStatus).json(result);
      }

      const result = await engine.verifySubscriptionPurchase({
        userId,
        productId: cleanProductId || undefined,
        basePlanId: basePlanId ? String(basePlanId) : undefined,
        purchaseToken: String(purchaseToken || ''),
        packageName: packageName ? String(packageName) : undefined,
      });
      return res.status(result.httpStatus).json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to verify purchase' });
    }
  });

  router.post(
    '/api/billing/google-play/restore-purchases',
    options.requireAuth,
    async (req: Request, res: Response) => {
      try {
        const userId = resolveAuthenticatedUserId(req);
        const { purchases } = req.body || {};
        const result = await engine.restoreUserPurchases({
          userId,
          purchases: Array.isArray(purchases) ? purchases : [],
        });
        return res.status(result.httpStatus).json(result);
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Failed to restore purchases' });
      }
    }
  );

  const sendEntitlementsResponse = (req: Request, res: Response) => {
    try {
      const userId = resolveAuthenticatedUserId(req);
      const entitlements = engine.resolveEffectiveUserEntitlements(userId);
      const tokenBalance = options.callbacks.getUserTokenBalance(userId);
      res.setHeader('Cache-Control', 'no-store');
      return res.json({
        success: true,
        entitlements,
        isPremium: entitlements.isPremium,
        no_ads: entitlements.no_ads,
        tier: entitlements.tier,
        planId: entitlements.planId,
        subscriptionStatus: entitlements.subscriptionStatus,
        currentPeriodEnd: entitlements.currentPeriodEnd,
        productId: entitlements.productId,
        basePlanId: entitlements.basePlanId,
        playStoreManageUrl: entitlements.playStoreManageUrl,
        hasVipSignalsAccess: entitlements.hasVipSignalsAccess,
        hasAiAccess: entitlements.hasAiAccess,
        hasGoldDirectionAccess: entitlements.hasGoldDirectionAccess,
        hasTechnicalAnalysisAccess: entitlements.hasTechnicalAnalysisAccess,
        adFreeStandaloneActive: entitlements.adFreeStandaloneActive,
        adFreeSources: entitlements.adFreeSources,
        saghaStore: entitlements.saghaStore,
        tokenBalance,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to resolve entitlements' });
    }
  };

  router.get('/api/billing/google-play/entitlements', options.requireAuth, sendEntitlementsResponse);
  router.get('/api/entitlements/me', options.requireAuth, sendEntitlementsResponse);

  router.get('/api/billing/google-play/status', options.requireAuth, (req: Request, res: Response) => {
    try {
      const userId = resolveAuthenticatedUserId(req);
      const summary = engine.getUserPurchaseHistorySummary(userId);
      return res.json({
        success: true,
        ...summary,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to load billing status' });
    }
  });

  router.get('/api/billing/google-play/manage-subscription', options.requireAuth, (req: Request, res: Response) => {
    try {
      const userId = resolveAuthenticatedUserId(req);
      const entitlements = engine.resolveEffectiveUserEntitlements(userId);
      const activePlaySubs = entitlements.googlePlaySubscriptions.filter((s) => s.isEntitled);
      const managementUrl = entitlements.playStoreManageUrl || buildGooglePlaySubscriptionManageUrl();
      return res.json({
        success: true,
        managedOn: 'google_play',
        hasActivePlaySubscription: activePlaySubs.length > 0,
        managementUrl,
        subscriptions: activePlaySubs,
        messageAr: 'تتم إدارة اشتراكات Google Play أو إلغاؤها أو تعديلها مباشرة من خلال اشتراكاتك في متجر Google Play.',
        messageEn: 'Google Play subscriptions are managed directly through your Google Play Store account.',
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to resolve subscription management link' });
    }
  });

  router.post('/api/billing/google-play/rtdn', async (req: Request, res: Response) => {
    try {
      const result = await engine.processRtdnPushNotification({
        authHeader: req.headers.authorization,
        body: req.body,
      });
      return res.status(result.httpStatus).json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'RTDN processing error' });
    }
  });

  router.get('/api/billing/google-play/admin/diagnostics', options.requireAdmin, (_req: Request, res: Response) => {
    try {
      return res.json({
        success: true,
        ...engine.getDiagnosticsSnapshot(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to load diagnostics' });
    }
  });

  router.post('/api/billing/google-play/admin/reconcile', options.requireAdmin, async (req: Request, res: Response) => {
    try {
      const summary = await engine.reconcileGooglePlayState({
        queryUpstream: req.body?.queryUpstream !== false,
      });
      return res.json({
        success: true,
        summary,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Reconciliation failed' });
    }
  });

  return {
    router,
    engine,
    purgeUser: (userId: string) => engine.anonymizeUserRecords(userId),
  };
}
