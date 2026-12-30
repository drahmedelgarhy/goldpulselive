import crypto from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { getBillingDb } from './entitlementsDb';
import { verifyAuthToken } from '../authService';

export const APPLE_BUNDLE_ID = 'com.goldpulselive.live';
export const APPLE_ADFREE_PRODUCT_IDS = new Set([
  'com.goldpulselive.pro.monthly',
  'com.goldpulselive.pro.yearly',
]);

export interface AppleStoreKitRouterOptions {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
  getUserById: (userId: string) => any;
  grantUserAdFreeMembership: (params: {
    userId: string;
    planId: string;
    daysRemaining: number;
    source: 'apple_storekit' | 'web' | 'google_play';
    expiresAtIso: string;
    productId: string;
  }) => void;
  resolvePlayEntitlements?: (userId: string) => {
    isPremium?: boolean;
    no_ads?: boolean;
    planId?: string;
    currentPeriodEnd?: string | null;
  } | null;
}

interface VerifiedAppleTransaction {
  transactionId: string;
  originalTransactionId: string;
  bundleId: string;
  productId: string;
  purchaseDateMs: number;
  expiresDateMs: number;
  environment: string;
  isEntitled: boolean;
}

function base64UrlToBuffer(b64u: string): Buffer {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

/**
 * Verifies a StoreKit 2 JWS (`signedTransactionInfo`) signed by Apple (`ES256` with `x5c` certificate chain).
 */
export function verifyStoreKit2TransactionJws(jws: string): VerifiedAppleTransaction {
  const parts = String(jws || '').trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid StoreKit 2 JWS format');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8'));
  if (header.alg !== 'ES256' || !Array.isArray(header.x5c) || header.x5c.length < 2) {
    throw new Error('Unsupported JWS algorithm or missing Apple x5c chain');
  }

  const certs = header.x5c.map((derB64: string) => {
    const pem = `-----BEGIN CERTIFICATE-----\n${derB64.match(/.{1,64}/g)?.join('\n')}\n-----END CERTIFICATE-----`;
    return new crypto.X509Certificate(pem);
  });

  // Verify each certificate in the chain is signed by the next issuer certificate
  for (let i = 0; i < certs.length - 1; i++) {
    const child = certs[i];
    const parent = certs[i + 1];
    if (!child.verify(parent.publicKey)) {
      throw new Error(`Certificate chain verification failed at index ${i}`);
    }
  }

  // Verify root certificate belongs to Apple Inc.
  const rootCert = certs[certs.length - 1];
  if (!rootCert.subject.includes('Apple Inc.') || !rootCert.verify(rootCert.publicKey)) {
    throw new Error('Root certificate is not a valid self-signed Apple Root CA');
  }

  // Verify ES256 JWS signature (IEEE P1363 64-byte r||s signature) against leaf certificate
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'ascii');
  const rawSig = base64UrlToBuffer(sigB64);
  const signatureValid = crypto.verify(
    'sha256',
    signingInput,
    { key: certs[0].publicKey, dsaEncoding: 'ieee-p1363' },
    rawSig
  );
  if (!signatureValid) {
    throw new Error('StoreKit 2 JWS signature verification failed');
  }

  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8'));
  const bundleId = String(payload.bundleId || '');
  const productId = String(payload.productId || '');
  if (bundleId !== APPLE_BUNDLE_ID) {
    throw new Error(`Unexpected bundleId: ${bundleId}`);
  }
  if (!APPLE_ADFREE_PRODUCT_IDS.has(productId)) {
    throw new Error(`Unrecognized subscription productId: ${productId}`);
  }

  const nowMs = Date.now();
  const purchaseDateMs = Number(payload.purchaseDate || nowMs);
  const expiresDateMs = Number(payload.expiresDate || 0);
  const revocationDateMs = Number(payload.revocationDate || 0);
  // Allow 5-minute clock grace on active subscriptions
  const isEntitled = revocationDateMs === 0 && expiresDateMs > nowMs - 5 * 60 * 1000;

  return {
    transactionId: String(payload.transactionId || ''),
    originalTransactionId: String(payload.originalTransactionId || payload.transactionId || ''),
    bundleId,
    productId,
    purchaseDateMs,
    expiresDateMs,
    environment: String(payload.environment || 'Production'),
    isEntitled,
  };
}

function initAppleBillingTable(): void {
  const db = getBillingDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS apple_storekit_subscriptions (
      original_transaction_id TEXT PRIMARY KEY,
      latest_transaction_id TEXT NOT NULL,
      user_id TEXT,
      product_id TEXT NOT NULL,
      environment TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_apple_subs_user ON apple_storekit_subscriptions(user_id, is_active);
  `);
}

function extractOptionalUserId(req: Request): string | null {
  try {
    const preUser = (req as any).user;
    const preId = String(preUser?.userId || preUser?.id || '').trim();
    if (preId) return preId;
    const authHeader = String(req.headers.authorization || '').trim();
    if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
    const payload = verifyAuthToken(authHeader.slice(7).trim());
    return payload?.userId ? String(payload.userId) : null;
  } catch {
    return null;
  }
}

export function createAppleStoreKitRouter(options: AppleStoreKitRouterOptions) {
  initAppleBillingTable();
  const router = Router();

  router.post('/api/billing/apple/verify-jws', (req: Request, res: Response) => {
    try {
      const jws = String(req.body?.jwsRepresentation || req.body?.jws || '').trim();
      if (!jws) {
        return res.status(400).json({ ok: false, error: 'Missing StoreKit 2 jwsRepresentation' });
      }
      const verified = verifyStoreKit2TransactionJws(jws);
      const userId = extractOptionalUserId(req);
      const expiresAtIso = new Date(verified.expiresDateMs).toISOString();
      const nowIso = new Date().toISOString();

      const db = getBillingDb();
      db.prepare(`
        INSERT INTO apple_storekit_subscriptions (
          original_transaction_id, latest_transaction_id, user_id, product_id, environment, expires_at, is_active, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(original_transaction_id) DO UPDATE SET
          latest_transaction_id = excluded.latest_transaction_id,
          user_id = COALESCE(excluded.user_id, apple_storekit_subscriptions.user_id),
          product_id = excluded.product_id,
          environment = excluded.environment,
          expires_at = excluded.expires_at,
          is_active = excluded.is_active,
          updated_at = excluded.updated_at
      `).run(
        verified.originalTransactionId,
        verified.transactionId,
        userId,
        verified.productId,
        verified.environment,
        expiresAtIso,
        verified.isEntitled ? 1 : 0,
        nowIso
      );

      if (userId && verified.isEntitled) {
        const daysRemaining = Math.max(
          1,
          Math.ceil((verified.expiresDateMs - Date.now()) / (24 * 60 * 60 * 1000))
        );
        const basePlanId = verified.productId.endsWith('.yearly') ? 'yearly' : 'monthly';
        db.prepare(`
          INSERT OR REPLACE INTO user_entitlements_mirror (
            user_id, is_premium, no_ads, tier, plan_id, subscription_status, current_period_end, product_id, base_plan_id, summary_json, updated_at
          ) VALUES (?, 1, 1, 'PRO', 'GoldPulse Plus', 'ACTIVE', ?, ?, ?, ?, ?)
        `).run(
          userId,
          expiresAtIso,
          verified.productId,
          basePlanId,
          JSON.stringify({ source: 'apple_storekit', productId: verified.productId, expiresAtIso }),
          nowIso
        );

        options.grantUserAdFreeMembership({
          userId,
          planId: 'GoldPulse Plus',
          daysRemaining,
          source: 'apple_storekit',
          expiresAtIso,
          productId: verified.productId,
        });
      }

      return res.json({
        ok: true,
        success: true,
        isPremium: verified.isEntitled,
        no_ads: verified.isEntitled,
        productId: verified.productId,
        expiresAt: expiresAtIso,
        environment: verified.environment,
      });
    } catch (err: any) {
      return res.status(400).json({
        ok: false,
        success: false,
        error: err?.message || 'Apple StoreKit verification failed',
      });
    }
  });

  const handleEntitlementsMe = (req: Request, res: Response) => {
    try {
      const userId = extractOptionalUserId(req);
      if (!userId) {
        return res.json({
          success: true,
          authenticated: false,
          isPremium: false,
          no_ads: false,
          planId: 'Free',
          currentPeriodEnd: null,
        });
      }

      const db = getBillingDb();
      const nowMs = Date.now();

      // 1. Check Apple StoreKit active subscriptions for this user
      const appleRow = db
        .prepare(
          `SELECT product_id, expires_at FROM apple_storekit_subscriptions WHERE user_id = ? AND is_active = 1 ORDER BY expires_at DESC LIMIT 1`
        )
        .get(userId) as { product_id: string; expires_at: string } | undefined;
      if (appleRow && Date.parse(appleRow.expires_at) > nowMs) {
        return res.json({
          success: true,
          authenticated: true,
          isPremium: true,
          no_ads: true,
          planId: 'GoldPulse Plus',
          productId: appleRow.product_id,
          source: 'apple_storekit',
          currentPeriodEnd: appleRow.expires_at,
        });
      }

      // 2. Check Google Play entitlements engine
      if (options.resolvePlayEntitlements) {
        const playEnt = options.resolvePlayEntitlements(userId);
        if (playEnt?.no_ads || playEnt?.isPremium) {
          return res.json({
            success: true,
            authenticated: true,
            isPremium: true,
            no_ads: true,
            planId: playEnt.planId || 'GoldPulse Plus',
            source: 'google_play',
            currentPeriodEnd: playEnt.currentPeriodEnd || null,
          });
        }
      }

      // 3. Check user profile membershipPlan (Web / Admin granted)
      const user = options.getUserById(userId);
      const plan = String(user?.membershipPlan || 'Free').trim();
      const days = Number(user?.daysRemainingInSubscription ?? 0);
      const isPaidWebPlan =
        plan !== '' &&
        plan.toLowerCase() !== 'free' &&
        plan !== 'العضوية المجانية' &&
        days > 0;

      return res.json({
        success: true,
        authenticated: true,
        isPremium: isPaidWebPlan,
        no_ads: isPaidWebPlan,
        planId: isPaidWebPlan ? plan : 'Free',
        source: isPaidWebPlan ? 'web' : 'free',
        currentPeriodEnd: isPaidWebPlan
          ? new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString()
          : null,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to resolve user entitlements',
      });
    }
  };

  router.get('/api/billing/entitlements/me', handleEntitlementsMe);
  router.get('/api/entitlements/me', handleEntitlementsMe);

  return router;
}
