import { Router, Request, Response, NextFunction } from 'express';
import {
  serverAuthService,
  generateAuthToken,
  AuthTokenPayload,
  isAuthorizedAdminUser,
  sanitizeUser,
} from './authService';
import {
  verifyFirebaseIdToken,
  type VerifiedFirebaseCustomClaims,
  type VerifiedFirebaseToken,
} from './firebaseTokenVerifier';
import { logAuthDiagnostic, type AuthDiagnosticSource } from './authDiagnosticsLogger';
import {
  ALL_ADMIN_MODULES,
  getRolePermissionsMatrix,
  resolveUserRole,
} from './masterAdmin/rbacMiddleware';

import { resolveGlobalEffectiveUserEntitlements } from './billing/googlePlayEntitlementEngine';

export const authRouter = Router();

// Express Request extension for authenticated user
declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload | null;
      authSource?: AuthDiagnosticSource;
      fbCustomClaims?: VerifiedFirebaseCustomClaims | null;
    }
  }
}

function getClientIpFromReq(req: Request): string {
  const trustForwarded = process.env.TRUST_PROXY === 'true';
  const forwarded = trustForwarded ? req.headers['x-forwarded-for'] : undefined;
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
    ? forwarded.split(',')[0]
    : req.ip || req.socket?.remoteAddress || 'unknown';
  return String(rawIp || 'unknown').trim();
}

// 1. Authentication Middleware (Non-blocking: populates req.user if valid HMAC or RS256 Firebase ID token present)
export async function authenticateToken(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
  let token: string | undefined;

  if (typeof authHeader === 'string') {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  if (!token) {
    req.user = null;
    req.authSource = 'none';
    req.fbCustomClaims = null;
    return next();
  }

  // 1. Check local HMAC session token first
  const payload = serverAuthService.verifyToken(token);
  if (payload) {
    req.user = payload;
    req.authSource = 'hmac_token';
    req.fbCustomClaims = null;
    return next();
  }

  // 2. Fallback: verify RS256 Firebase ID Token signed by Google
  if (token.includes('.')) {
    try {
      const fbVerified = await verifyFirebaseIdToken(token);
      if (fbVerified) {
        let user = serverAuthService.getUserByFirebaseUid(fbVerified.uid);
        // Require verified email before linking to existing user by email
        if (!user && fbVerified.email && fbVerified.emailVerified) {
          user = serverAuthService.getUserByEmailOrUsername(fbVerified.email);
        }
        if (user) {
          req.user = {
            userId: user.id,
            email: user.email.toLowerCase(),
            role: user.role,
            membershipPlan: user.membershipPlan || 'Free',
            exp: Math.floor(Date.now() / 1000) + 3600,
          };
          req.authSource = 'firebase_id_token';
          req.fbCustomClaims = fbVerified.customClaims || null;
          return next();
        }
      }
    } catch {
      // Ignored: token not a valid Firebase ID token
    }
  }

  req.user = null;
  req.authSource = 'none';
  req.fbCustomClaims = null;
  return next();
}

// 2. Strict Guard: Requires authenticated active user
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user || !req.user.userId) {
    return res.status(401).json({
      success: false,
      error: 'تسجيل الدخول مطلوب للوصول إلى هذا المورد (Authentication Required)',
    });
  }

  const liveUser = serverAuthService.getUserById(req.user.userId);
  if (!liveUser || liveUser.status === 'suspended' || liveUser.status === 'banned') {
    return res.status(403).json({
      success: false,
      error: 'هذا الحساب موقوف أو غير نشط حالياً.',
    });
  }

  req.user = {
    userId: liveUser.id,
    email: liveUser.email.toLowerCase(),
    role: liveUser.role,
    membershipPlan: liveUser.membershipPlan || 'Free',
    exp: req.user.exp,
  };
  next();
}

// 3. Strict Guard: Requires live active Admin, Super Admin, or verified Owner Allowlist
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const clientIp = getClientIpFromReq(req);
  if (!req.user || !req.user.userId) {
    logAuthDiagnostic({
      event: 'token_expired_or_invalid',
      method: req.method,
      path: req.originalUrl || req.path,
      statusCode: 401,
      authSource: req.authSource || 'none',
      ip: clientIp,
      reason: 'requireAdmin_unauthenticated',
    });
    return res.status(401).json({
      success: false,
      error: 'تسجيل الدخول كمسؤول مطلوب (Admin Authentication Required)',
    });
  }

  const liveUser = serverAuthService.getUserById(req.user.userId);
  if (!liveUser || liveUser.status !== 'active' || !isAuthorizedAdminUser(liveUser)) {
    logAuthDiagnostic({
      event: 'rbac_denied',
      method: req.method,
      path: req.originalUrl || req.path,
      statusCode: 403,
      authSource: req.authSource || 'hmac_token',
      userId: liveUser?.id || req.user.userId,
      firebaseUid: liveUser?.firebaseUid,
      role: liveUser?.role || req.user.role,
      ip: clientIp,
      reason: 'requireAdmin_forbidden',
    });
    return res.status(403).json({
      success: false,
      error: 'غير مصرح لك بتنفيذ هذه العملية الإدارية (Admin Privileges Required)',
    });
  }

  req.user = {
    userId: liveUser.id,
    email: liveUser.email.toLowerCase(),
    role: liveUser.role,
    membershipPlan: liveUser.membershipPlan || 'Free',
    exp: req.user.exp,
  };
  next();
}

// ==================== REST ROUTES ====================

// POST /api/auth/register
authRouter.post('/register', (req: Request, res: Response) => {
  try {
    const { username, fullName, email, password, language, languageExplicit } = req.body || {};
    if (!username || !fullName || !email || !password) {
      return res.status(400).json({ success: false, error: 'جميع الحقول مطلوبة لإتمام التسجيل' });
    }

    const result = serverAuthService.registerUser({
      username,
      fullName,
      email,
      password,
      language,
      languageExplicit,
    });
    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'فشل معالجة طلب التسجيل' });
  }
});

// Per-account failed password attempt tracker (defends against distributed IP-rotating credential stuffing)
const ACCOUNT_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_LOCKOUT_MAX_FAILURES = 8;
const failedLoginByAccount = new Map<string, number[]>();

function checkAccountBruteForceLockout(rawIdentifier: string): { locked: boolean; retryAfterSec: number } {
  const key = String(rawIdentifier || '').trim().toLowerCase().slice(0, 160);
  if (!key) return { locked: false, retryAfterSec: 0 };
  const now = Date.now();
  const recent = (failedLoginByAccount.get(key) || []).filter((ts) => ts > now - ACCOUNT_LOCKOUT_WINDOW_MS);
  if (recent.length === 0) {
    failedLoginByAccount.delete(key);
    return { locked: false, retryAfterSec: 0 };
  }
  failedLoginByAccount.set(key, recent);
  if (recent.length >= ACCOUNT_LOCKOUT_MAX_FAILURES) {
    const retryAfterSec = Math.max(1, Math.ceil((recent[0] + ACCOUNT_LOCKOUT_WINDOW_MS - now) / 1000));
    return { locked: true, retryAfterSec };
  }
  return { locked: false, retryAfterSec: 0 };
}

function recordAccountLoginFailure(rawIdentifier: string): void {
  const key = String(rawIdentifier || '').trim().toLowerCase().slice(0, 160);
  if (!key) return;
  const now = Date.now();
  const recent = (failedLoginByAccount.get(key) || []).filter((ts) => ts > now - ACCOUNT_LOCKOUT_WINDOW_MS);
  recent.push(now);
  failedLoginByAccount.set(key, recent);
  if (failedLoginByAccount.size > 4000) {
    for (const [k, list] of failedLoginByAccount.entries()) {
      if (list.every((ts) => ts <= now - ACCOUNT_LOCKOUT_WINDOW_MS)) {
        failedLoginByAccount.delete(k);
      }
    }
  }
}

function clearAccountLoginFailures(rawIdentifier: string): void {
  const key = String(rawIdentifier || '').trim().toLowerCase().slice(0, 160);
  if (key) failedLoginByAccount.delete(key);
}

// POST /api/auth/login
authRouter.post('/login', (req: Request, res: Response) => {
  const clientIp = getClientIpFromReq(req);
  try {
    const { emailOrUsername, password } = req.body || {};
    if (!emailOrUsername || !password) {
      return res.status(400).json({ success: false, error: 'الرجاء إدخال البريد الإلكتروني وكلمة المرور' });
    }

    const lockout = checkAccountBruteForceLockout(String(emailOrUsername));
    if (lockout.locked) {
      res.setHeader('Retry-After', String(lockout.retryAfterSec));
      logAuthDiagnostic({
        event: 'rate_limited_429',
        method: req.method,
        path: '/api/auth/login',
        statusCode: 429,
        authSource: 'credentials',
        ip: clientIp,
        reason: `account_lockout:${ACCOUNT_LOCKOUT_MAX_FAILURES}_failures_in_15m`,
      });
      return res.status(429).json({
        success: false,
        code: 'ACCOUNT_TEMPORARILY_LOCKED',
        error: 'تم إيقاف محاولات كلمة المرور مؤقتاً لحماية الحساب بعد عدة محاولات خاطئة. يرجى المحاولة بعد قليل.',
        retryAfterSec: lockout.retryAfterSec,
      });
    }

    const result = serverAuthService.loginUser(emailOrUsername, password);
    if (!result.success) {
      recordAccountLoginFailure(String(emailOrUsername));
      logAuthDiagnostic({
        event: 'login_attempt',
        method: req.method,
        path: '/api/auth/login',
        statusCode: 401,
        authSource: 'credentials',
        ip: clientIp,
        reason: 'invalid_credentials_or_firebase_only_account',
      });
      return res.status(401).json(result);
    }

    clearAccountLoginFailures(String(emailOrUsername));
    logAuthDiagnostic({
      event: 'login_attempt',
      method: req.method,
      path: '/api/auth/login',
      statusCode: 200,
      authSource: 'credentials',
      userId: result.user?.id,
      firebaseUid: result.user?.firebaseUid,
      role: result.user?.role,
      ip: clientIp,
      reason: 'credentials_login_ok',
    });
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'فشل معالجة تسجيل الدخول' });
  }
});

// POST /api/auth/admin-login
authRouter.post('/admin-login', (req: Request, res: Response) => {
  const clientIp = getClientIpFromReq(req);
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'الرجاء إدخال بريد المسؤول وكلمة المرور' });
    }

    const lockout = checkAccountBruteForceLockout(String(email));
    if (lockout.locked) {
      res.setHeader('Retry-After', String(lockout.retryAfterSec));
      logAuthDiagnostic({
        event: 'rate_limited_429',
        method: req.method,
        path: '/api/auth/admin-login',
        statusCode: 429,
        authSource: 'credentials',
        ip: clientIp,
        reason: `admin_account_lockout:${ACCOUNT_LOCKOUT_MAX_FAILURES}_failures_in_15m`,
      });
      return res.status(429).json({
        success: false,
        code: 'ACCOUNT_TEMPORARILY_LOCKED',
        error: 'تم إيقاف محاولات الدخول مؤقتاً لحماية الحساب الإداري بعد عدة محاولات خاطئة. يرجى المحاولة بعد قليل.',
        retryAfterSec: lockout.retryAfterSec,
      });
    }

    const result = serverAuthService.adminLogin(email, password);
    if (!result.success) {
      recordAccountLoginFailure(String(email));
      logAuthDiagnostic({
        event: 'admin_login_attempt',
        method: req.method,
        path: '/api/auth/admin-login',
        statusCode: 401,
        authSource: 'credentials',
        ip: clientIp,
        reason: 'admin_login_rejected',
      });
      return res.status(401).json(result);
    }

    clearAccountLoginFailures(String(email));
    logAuthDiagnostic({
      event: 'admin_login_attempt',
      method: req.method,
      path: '/api/auth/admin-login',
      statusCode: 200,
      authSource: 'credentials',
      userId: result.user?.id,
      firebaseUid: result.user?.firebaseUid,
      role: result.user?.role,
      ip: clientIp,
      reason: 'admin_credentials_login_ok',
    });
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'فشل مصادقة المسؤول' });
  }
});

// GET /api/auth/session — Single authoritative unified session + Admin RBAC verification endpoint
authRouter.get('/session', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');

  const clientIp = getClientIpFromReq(req);
  const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
  const hadAuthHeader = typeof authHeader === 'string' && authHeader.trim().length > 0;
  const incomingBearer =
    typeof authHeader === 'string'
      ? authHeader.startsWith('Bearer ')
        ? authHeader.substring(7).trim()
        : authHeader.trim()
      : '';

  if (!req.user || !req.user.userId) {
    logAuthDiagnostic({
      event: hadAuthHeader ? 'token_expired_or_invalid' : 'session_check',
      method: req.method,
      path: '/api/auth/session',
      statusCode: 401,
      authSource: 'none',
      ip: clientIp,
      reason: hadAuthHeader ? 'expired_or_invalid_session_token' : 'no_active_token',
    });
    return res.status(401).json({
      success: false,
      code: hadAuthHeader ? 'SESSION_EXPIRED' : 'UNAUTHENTICATED',
      error: hadAuthHeader
        ? 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.'
        : 'تسجيل الدخول مطلوب.',
    });
  }

  const liveUser = serverAuthService.getUserById(req.user.userId);
  if (!liveUser) {
    logAuthDiagnostic({
      event: 'token_expired_or_invalid',
      method: req.method,
      path: '/api/auth/session',
      statusCode: 401,
      authSource: req.authSource || 'none',
      userId: req.user.userId,
      ip: clientIp,
      reason: 'session_user_missing',
    });
    return res.status(401).json({
      success: false,
      code: 'SESSION_EXPIRED',
      error: 'الحساب غير موجود على الخادم.',
    });
  }

  if (liveUser.status === 'suspended' || liveUser.status === 'banned') {
    logAuthDiagnostic({
      event: 'rbac_denied',
      method: req.method,
      path: '/api/auth/session',
      statusCode: 403,
      authSource: req.authSource || 'hmac_token',
      userId: liveUser.id,
      firebaseUid: liveUser.firebaseUid,
      role: liveUser.role,
      ip: clientIp,
      reason: `account_${liveUser.status}`,
    });
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_DISABLED',
      error: 'هذا الحساب موقوف أو غير نشط حالياً.',
    });
  }

  const resolvedRole = resolveUserRole(liveUser, req.fbCustomClaims || null);
  const matrix = getRolePermissionsMatrix();
  const accessibleModules = resolvedRole
    ? ALL_ADMIN_MODULES.filter((mod) => (matrix[resolvedRole]?.[mod]?.length || 0) > 0)
    : [];
  const authorized = Boolean(resolvedRole && accessibleModules.length > 0);
  const sanitized = sanitizeUser(liveUser);

  // Reuse incoming valid HMAC token unless expiring within 24h or exchanged from Firebase ID token
  const remainingMs = (req.user.exp || 0) - Date.now();
  const unifiedToken =
    req.authSource === 'hmac_token' && incomingBearer && remainingMs > 24 * 60 * 60 * 1000
      ? incomingBearer
      : generateAuthToken(liveUser);

  logAuthDiagnostic({
    event: authorized ? 'admin_session_check' : 'session_check',
    method: req.method,
    path: '/api/auth/session',
    statusCode: 200,
    authSource: req.authSource || 'hmac_token',
    userId: liveUser.id,
    firebaseUid: liveUser.firebaseUid,
    role: resolvedRole || liveUser.role,
    ip: clientIp,
    reason: authorized ? 'unified_session_admin_authorized' : 'unified_session_member_ok',
  });

  return res.json({
    success: true,
    user: sanitized,
    token: unifiedToken,
    adminAccess: {
      authorized,
      role: resolvedRole,
      isOwner: Boolean(sanitized.isOwner),
      accessibleModules,
    },
  });
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  const clientIp = getClientIpFromReq(req);
  try {
    const user = serverAuthService.getUserById(req.user!.userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });
    }
    logAuthDiagnostic({
      event: 'session_check',
      method: req.method,
      path: '/api/auth/me',
      statusCode: 200,
      authSource: req.authSource || 'hmac_token',
      userId: user.id,
      firebaseUid: user.firebaseUid,
      role: user.role,
      ip: clientIp,
      reason: 'me_ok',
    });
    const isAdmin = isAuthorizedAdminUser(user);
    const entitlements = resolveGlobalEffectiveUserEntitlements(user.id, undefined, user, isAdmin);
    return res.json({
      success: true,
      user: {
        ...sanitizeUser(user),
        isPremium: entitlements.isPremium,
        no_ads: entitlements.no_ads,
        subscriptionStatus: entitlements.subscriptionStatus,
        currentPeriodEnd: entitlements.currentPeriodEnd,
        entitlements,
      },
      entitlements,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/auth/firebase-sync
authRouter.post('/firebase-sync', async (req: Request, res: Response) => {
  const clientIp = getClientIpFromReq(req);
  try {
    const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
    let idToken = '';
    if (typeof authHeader === 'string') {
      idToken = authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : authHeader.trim();
    }
    if (!idToken && req.body?.idToken) {
      idToken = String(req.body.idToken).trim();
    }

    if (!idToken) {
      logAuthDiagnostic({
        event: 'firebase_sync',
        method: req.method,
        path: '/api/auth/firebase-sync',
        statusCode: 401,
        authSource: 'none',
        ip: clientIp,
        reason: 'missing_firebase_id_token',
      });
      return res.status(401).json({
        success: false,
        error: 'رمز مصادقة Firebase مطلوب (Firebase ID Token Missing).',
      });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      logAuthDiagnostic({
        event: 'firebase_sync',
        method: req.method,
        path: '/api/auth/firebase-sync',
        statusCode: 401,
        authSource: 'firebase_id_token',
        ip: clientIp,
        reason: 'invalid_or_expired_firebase_id_token',
      });
      return res.status(401).json({
        success: false,
        error: 'تعذر التحقق من رمز Firebase (Invalid or Expired Firebase ID Token).',
      });
    }

    const { username, fullName } = req.body || {};
    const result = serverAuthService.syncFirebaseUser(verified, { username, fullName });
    if (!result.success) {
      logAuthDiagnostic({
        event: 'firebase_sync',
        method: req.method,
        path: '/api/auth/firebase-sync',
        statusCode: 403,
        authSource: 'firebase_id_token',
        firebaseUid: verified.uid,
        ip: clientIp,
        reason: 'sync_rejected_disabled_account',
      });
      return res.status(403).json(result);
    }

    logAuthDiagnostic({
      event: 'firebase_sync',
      method: req.method,
      path: '/api/auth/firebase-sync',
      statusCode: 200,
      authSource: 'firebase_id_token',
      userId: result.user?.id,
      firebaseUid: verified.uid,
      role: result.user?.role,
      ip: clientIp,
      reason: 'firebase_sync_ok',
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'فشل مزامنة حساب Firebase مع الخادم.',
    });
  }
});

const PASSWORD_CHANGE_FIREBASE_REAUTH_MAX_AGE_SEC = 5 * 60; // 5 minutes max since Firebase re-authentication

export interface FirebasePasswordSyncVerificationResult {
  allowed: boolean;
  httpStatus: number;
  code: string;
  error?: string;
  verifiedUid?: string;
}

/**
 * Cryptographically verifies a fresh Firebase ID Token before allowing a Firebase-linked user
 * to synchronize a password change without re-checking the legacy local hash.
 * NEVER trusts any client-supplied boolean (such as `syncedFromFirebase`).
 */
export async function verifyFreshFirebaseReauthForPasswordChange(
  userRecord: { id: string; email?: string; firebaseUid?: string } | null | undefined,
  firebaseIdToken: string,
  verifier: (token: string) => Promise<VerifiedFirebaseToken | null> = verifyFirebaseIdToken,
  nowSecProvider: () => number = () => Math.floor(Date.now() / 1000)
): Promise<FirebasePasswordSyncVerificationResult> {
  const cleanToken = typeof firebaseIdToken === 'string' ? firebaseIdToken.trim() : '';
  if (!cleanToken) {
    return {
      allowed: false,
      httpStatus: 401,
      code: 'FIREBASE_ID_TOKEN_REQUIRED',
      error: 'مطلوب رمز تحقق Firebase حديث وموقّع لإثبات إعادة المصادقة قبل تحديث كلمة المرور.',
    };
  }

  const verifiedFb = await verifier(cleanToken);
  if (!verifiedFb) {
    return {
      allowed: false,
      httpStatus: 401,
      code: 'INVALID_FIREBASE_TOKEN',
      error: 'رمز مصادقة Firebase غير صالح أو منتهي الصلاحية أو تم إبطاله.',
    };
  }

  if (!userRecord || !userRecord.firebaseUid || verifiedFb.uid !== userRecord.firebaseUid) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'FIREBASE_IDENTITY_MISMATCH',
      error: 'هوية رمز Firebase لا تطابق الحساب المصادق عليه حالياً.',
    };
  }

  if (
    verifiedFb.email &&
    userRecord.email &&
    verifiedFb.email.trim().toLowerCase() !== userRecord.email.trim().toLowerCase()
  ) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'FIREBASE_EMAIL_MISMATCH',
      error: 'البريد الإلكتروني في رمز Firebase لا يطابق بريد الحساب الحالي.',
    };
  }

  const nowSec = nowSecProvider();
  if (
    typeof verifiedFb.authTime !== 'number' ||
    !Number.isFinite(verifiedFb.authTime) ||
    verifiedFb.authTime > nowSec + 60 ||
    nowSec - verifiedFb.authTime > PASSWORD_CHANGE_FIREBASE_REAUTH_MAX_AGE_SEC
  ) {
    return {
      allowed: false,
      httpStatus: 401,
      code: 'FIREBASE_REAUTH_STALE',
      error: 'لأسباب أمنية، يرجى إعادة تأكيد كلمة المرور الحالية عبر Firebase ثم المحاولة مجدداً.',
    };
  }

  return {
    allowed: true,
    httpStatus: 200,
    code: 'VERIFIED_FRESH_FIREBASE_REAUTH',
    verifiedUid: verifiedFb.uid,
  };
}

// POST /api/auth/change-password
authRouter.post('/change-password', requireAuth, async (req: Request, res: Response) => {
  const clientIp = getClientIpFromReq(req);
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { currentPassword, newPassword } = body;
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'كلمة المرور الجديدة يجب ألا تقل عن 8 خانات.',
      });
    }

    const userRecord = serverAuthService.getUserById(req.user!.userId);
    if (!userRecord) {
      return res.status(404).json({ success: false, error: 'الحساب غير موجود.' });
    }

    const headerFbToken =
      typeof req.headers['x-firebase-id-token'] === 'string'
        ? req.headers['x-firebase-id-token'].trim()
        : '';
    const bodyFbToken =
      typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const candidateFirebaseToken = bodyFbToken || headerFbToken;
    const clientClaimedFirebaseSync = Boolean(body.syncedFromFirebase);

    // SEC-F02: NEVER trust client-supplied `syncedFromFirebase` boolean.
    // Skipping local currentPassword verification is permitted ONLY after server-side
    // cryptographic verification of a fresh Firebase ID Token matching this account's UID & email.
    let verifiedFreshFirebaseReauth = false;
    if (candidateFirebaseToken || clientClaimedFirebaseSync) {
      const fbCheck = await verifyFreshFirebaseReauthForPasswordChange(
        userRecord,
        candidateFirebaseToken
      );
      if (!fbCheck.allowed) {
        logAuthDiagnostic({
          event: 'rbac_denied',
          method: req.method,
          path: '/api/auth/change-password',
          statusCode: fbCheck.httpStatus,
          authSource: req.authSource || 'hmac_token',
          userId: userRecord.id,
          firebaseUid: userRecord.firebaseUid,
          role: userRecord.role,
          ip: clientIp,
          reason: `sec_f02_${fbCheck.code.toLowerCase()}`,
        });
        return res.status(fbCheck.httpStatus).json({
          success: false,
          code: fbCheck.code,
          error: fbCheck.error,
        });
      }
      verifiedFreshFirebaseReauth = true;
    }

    const result = serverAuthService.changeUserPassword(
      req.user!.userId,
      String(currentPassword || ''),
      newPassword,
      verifiedFreshFirebaseReauth
    );
    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json({ success: true, message: 'تم تحديث كلمة المرور بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'فشل تحديث كلمة المرور.',
    });
  }
});

// POST /api/auth/logout
authRouter.post('/logout', (_req: Request, res: Response) => {
  return res.json({ success: true, message: 'تم تسجيل الخروج بنجاح' });
});
