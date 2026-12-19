import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  serverAuthService,
  verifyPassword,
  isProtectedOwnerUser,
  type ServerUserRecord,
} from './authService';
import { requireAuth } from './authRouter';
import { verifyFirebaseIdToken } from './firebaseTokenVerifier';
import {
  deleteFirebaseIdentityAndFirestoreServerSide,
  verifyFirebaseIdTokenViaAdmin,
  isProtectedFirebaseTarget,
  type FirebaseAdminDeletionResult,
} from './firebaseAdminDeletionService';
import { purgeOrAnonymizeUserSaghaData } from './sagha';
import { revokeAppleTokens } from './appleSignInRevoke';

export const accountDeletionRouter = Router();

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const DELETION_AUDIT_PATH = path.join(DATA_DIR, 'account_deletion_requests_store.json');

const RECENT_AUTH_WINDOW_SEC = 15 * 60; // 15 minutes

export interface AnonymizedDeletionAuditRecord {
  requestId: string;
  anonymizedRef: string;
  method: 'in_app_authenticated' | 'web_authenticated';
  status: 'completed' | 'no_account_found';
  reason?: string;
  purgedStores: string[];
  anonymizedFinancialRecords: number;
  removedLocalFiles: number;
  createdAt: string;
  completedAt: string | null;
}

type AccountDeletedListener = (info: {
  userId: string;
  email: string;
  firebaseUid: string;
  anonymizedRef: string;
}) => void;

const accountDeletedListeners: AccountDeletedListener[] = [];

export function onAccountPermanentlyDeleted(listener: AccountDeletedListener): void {
  accountDeletedListeners.push(listener);
}

async function verifyFreshFirebaseIdentity(idToken: string): Promise<{
  uid: string;
  email?: string;
  emailVerified: boolean;
  authTime?: number;
  signInProvider?: string;
} | null> {
  const adminRes = await verifyFirebaseIdTokenViaAdmin(idToken);
  if (adminRes.configured) {
    return adminRes.verified;
  }
  const fallback = await verifyFirebaseIdToken(idToken);
  if (!fallback) return null;
  return {
    uid: fallback.uid,
    email: fallback.email,
    emailVerified: fallback.emailVerified,
    authTime: fallback.authTime,
    signInProvider: fallback.signInProvider,
  };
}

function isProtectedTarget(params: {
  user?: Partial<ServerUserRecord> | null;
  uid?: string | null;
  email?: string | null;
}): boolean {
  if (params.user && (isProtectedOwnerUser(params.user) || params.user.id === 'usr_superadmin_001')) {
    return true;
  }
  return (
    isProtectedFirebaseTarget({ uid: params.uid || params.user?.firebaseUid, email: params.email }) ||
    isProtectedFirebaseTarget({ uid: params.user?.firebaseUid, email: params.user?.email })
  );
}

function scrubEmailFromText(text: string, targetEmail: string): string {
  if (!text || !targetEmail) return text;
  const escaped = targetEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'gi'), '[redacted]');
}

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidConfirmationText(raw: unknown): boolean {
  const val = typeof raw === 'string' ? raw.trim() : '';
  return val.toLowerCase() === 'delete' || val === 'حذف';
}

function createAnonymizedRef(userId: string): string {
  const digest = crypto
    .createHash('sha256')
    .update(`goldprice_deleted_user:${userId}`)
    .digest('hex')
    .slice(0, 12);
  return `deleted_user_${digest}`;
}

function safeReadJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function appendDeletionAudit(record: AnonymizedDeletionAuditRecord): void {
  try {
    const existing = safeReadJson<AnonymizedDeletionAuditRecord[]>(DELETION_AUDIT_PATH, []);
    const next = Array.isArray(existing) ? existing : [];
    next.unshift(record);
    safeWriteJsonAtomic(DELETION_AUDIT_PATH, next.slice(0, 1000));
  } catch (err) {
    console.error('[AccountDeletion] Failed writing anonymized deletion audit record:', err);
  }
}

function removeLocalUserUploadedMedia(user: ServerUserRecord): number {
  let removed = 0;
  const candidateUrls = [user.avatarUrl, user.avatar_url, user.coverUrl, user.cover_url].filter(
    (u): u is string => typeof u === 'string' && u.trim().length > 0
  );
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  const allowedSubdirs = [
    path.resolve(uploadsRoot, 'avatars'),
    path.resolve(uploadsRoot, 'users'),
    path.resolve(uploadsRoot, 'covers'),
    path.resolve(uploadsRoot, 'community', 'avatars'),
    path.resolve(uploadsRoot, 'community', 'covers'),
  ];

  for (const rawUrl of candidateUrls) {
    try {
      let rel = rawUrl.trim();
      if (/^https?:\/\//i.test(rel)) {
        const parsed = new URL(rel);
        rel = parsed.pathname;
      }
      if (!rel.startsWith('/uploads/')) continue;
      const resolved = path.resolve(process.cwd(), rel.replace(/^\/+/, ''));
      const isInsideAllowed = allowedSubdirs.some((dir) => resolved.startsWith(dir + path.sep));
      if (isInsideAllowed && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        fs.unlinkSync(resolved);
        removed += 1;
      }
    } catch {
      // Ignore malformed/external URLs
    }
  }
  return removed;
}

/**
 * Purges all personal user data across backend stores while anonymizing & detaching
 * legally required financial / billing / invoice audit records (never deleting required accounting records).
 */
export function executePermanentAccountDeletion(
  user: ServerUserRecord,
  options: {
    method: 'in_app_authenticated' | 'web_authenticated';
    reason?: string;
  }
): {
  requestId: string;
  anonymizedRef: string;
  purgedStores: string[];
  anonymizedFinancialRecords: number;
  removedLocalFiles: number;
  completedAt: string;
} {
  if (isProtectedTarget({ user, uid: user.firebaseUid, email: user.email })) {
    throw new Error('لا يمكن حذف حساب المالك الرئيسي للنظام عبر الحذف الذاتي.');
  }

  const userId = user.id;
  const userEmail = normalizeEmail(user.email);
  const firebaseUid = user.firebaseUid || '';
  const anonymizedRef = createAnonymizedRef(userId);
  const purgedStores: string[] = [];
  let anonymizedFinancialRecords = 0;

  const matchesIdentity = (record: any): boolean => {
    if (!record || typeof record !== 'object') return false;
    const idCandidates = [record.userId, record.uid, record.firebaseUid, record.ownerId, record.id];
    if (idCandidates.some((v) => typeof v === 'string' && (v === userId || (firebaseUid && v === firebaseUid)))) {
      return true;
    }
    const emailCandidates = [record.email, record.userEmail, record.customerEmail, record.contactEmail];
    if (userEmail && emailCandidates.some((v) => normalizeEmail(v) === userEmail)) {
      return true;
    }
    return false;
  };

  // 1. Purge personal tokens wallet & anonymize billing/charge audit logs (tokens_store.json)
  const tokensPath = path.join(DATA_DIR, 'tokens_store.json');
  if (fs.existsSync(tokensPath)) {
    const store = safeReadJson<Record<string, any>>(tokensPath, {});
    let changed = false;
    if (store && typeof store === 'object') {
      if (store.users && typeof store.users === 'object' && !Array.isArray(store.users)) {
        for (const k of Object.keys(store.users)) {
          if (k === userId || (firebaseUid && k === firebaseUid) || matchesIdentity(store.users[k])) {
            delete store.users[k];
            changed = true;
          }
        }
      }
      if (store.wallets && typeof store.wallets === 'object' && store.wallets[userId]) {
        delete store.wallets[userId];
        changed = true;
      }
      if (store.userBalances && typeof store.userBalances === 'object' && store.userBalances[userId]) {
        delete store.userBalances[userId];
        changed = true;
      }
      if (userId !== 'users' && userId !== 'logs' && store[userId]) {
        delete store[userId];
        changed = true;
      }

      const anonymizeTokenLog = (logEntry: any) => {
        if (!matchesIdentity(logEntry)) return;
        logEntry.userId = anonymizedRef;
        logEntry.userEmail = 'redacted@deleted.local';
        if (logEntry.userName !== undefined) logEntry.userName = 'Deleted User';
        if (logEntry.fullName !== undefined) logEntry.fullName = 'Deleted User';
        if (userEmail && typeof logEntry.descriptionAr === 'string') {
          logEntry.descriptionAr = scrubEmailFromText(logEntry.descriptionAr, userEmail);
        }
        anonymizedFinancialRecords += 1;
        changed = true;
      };

      if (Array.isArray(store.logs)) {
        store.logs.forEach(anonymizeTokenLog);
      }
      if (Array.isArray(store.transactions)) {
        store.transactions.forEach(anonymizeTokenLog);
      }
      if (changed) {
        safeWriteJsonAtomic(tokensPath, store);
        purgedStores.push('tokens_store');
      }
    }
  }

  // 2. Purge personal notification preferences (both files), inbox, FCM tokens, newsletter & push subscriptions
  for (const prefFile of [
    { file: 'user_notification_preferences.json', label: 'user_notification_preferences' },
    { file: 'notification_preferences.json', label: 'notification_preferences' },
  ]) {
    const prefPath = path.join(DATA_DIR, prefFile.file);
    if (!fs.existsSync(prefPath)) continue;
    const prefs = safeReadJson<Record<string, any>>(prefPath, {});
    if (prefs && typeof prefs === 'object' && !Array.isArray(prefs)) {
      let changed = false;
      for (const k of Object.keys(prefs)) {
        if (
          k === userId ||
          (firebaseUid && k === firebaseUid) ||
          (userEmail && normalizeEmail(k) === userEmail) ||
          matchesIdentity(prefs[k])
        ) {
          delete prefs[k];
          changed = true;
        }
      }
      if (changed) {
        safeWriteJsonAtomic(prefPath, prefs);
        purgedStores.push(prefFile.label);
      }
    }
  }

  for (const listStore of [
    { file: 'notifications_store.json', label: 'notifications_store' },
    { file: 'notification_hub_inbox.json', label: 'notification_hub_inbox' },
    { file: 'push_subscribers.json', label: 'push_subscribers' },
    { file: 'push_subscriptions_store.json', label: 'push_subscriptions_store' },
    { file: 'fcm_device_tokens.json', label: 'fcm_device_tokens' },
    { file: 'newsletter_subscribers.json', label: 'newsletter_subscribers' },
  ]) {
    const full = path.join(DATA_DIR, listStore.file);
    if (!fs.existsSync(full)) continue;
    const raw = safeReadJson<any>(full, null);
    if (Array.isArray(raw)) {
      const filtered = raw.filter((item) => !matchesIdentity(item));
      if (filtered.length !== raw.length) {
        safeWriteJsonAtomic(full, filtered);
        purgedStores.push(listStore.label);
      }
    } else if (raw && typeof raw === 'object') {
      let changed = false;
      for (const k of Object.keys(raw)) {
        if (
          k === userId ||
          (firebaseUid && k === firebaseUid) ||
          (userEmail && normalizeEmail(k) === userEmail)
        ) {
          delete raw[k];
          changed = true;
        }
      }
      if (Array.isArray(raw.items)) {
        const nextItems = raw.items.filter((item: any) => !matchesIdentity(item));
        if (nextItems.length !== raw.items.length) {
          raw.items = nextItems;
          changed = true;
        }
      }
      if (Array.isArray(raw.subscribers)) {
        const nextSubs = raw.subscribers.filter((item: any) => !matchesIdentity(item));
        if (nextSubs.length !== raw.subscribers.length) {
          raw.subscribers = nextSubs;
          changed = true;
        }
      }
      if (changed) {
        safeWriteJsonAtomic(full, raw);
        purgedStores.push(listStore.label);
      }
    }
  }

  // Purge user-owned entries from chart_analyst_history.json ONLY if matching records exist
  const chartHistoryPath = path.join(DATA_DIR, 'chart_analyst_history.json');
  if (fs.existsSync(chartHistoryPath)) {
    const chartRaw = safeReadJson<any>(chartHistoryPath, null);
    if (Array.isArray(chartRaw) && chartRaw.some((item) => matchesIdentity(item))) {
      const filteredChart = chartRaw.filter((item) => !matchesIdentity(item));
      safeWriteJsonAtomic(chartHistoryPath, filteredChart);
      purgedStores.push('chart_analyst_history');
    }
  }

  // 3. Purge daily free signal quota keys for user
  const quotaPath = path.join(DATA_DIR, 'signals_daily_free_quota.json');
  if (fs.existsSync(quotaPath)) {
    const quota = safeReadJson<Record<string, any>>(quotaPath, {});
    if (quota && typeof quota === 'object') {
      let changed = false;
      for (const key of Object.keys(quota)) {
        if (key === userId || (firebaseUid && key === firebaseUid) || (userEmail && key.toLowerCase().includes(userEmail))) {
          delete quota[key];
          changed = true;
        }
      }
      if (changed) {
        safeWriteJsonAtomic(quotaPath, quota);
        purgedStores.push('signals_daily_free_quota');
      }
    }
  }

  // 4. Anonymize PII on support tickets (keep ticket archive detached from PII)
  const ticketsPath = path.join(DATA_DIR, 'support_tickets.json');
  if (fs.existsSync(ticketsPath)) {
    const tickets = safeReadJson<any>(ticketsPath, []);
    if (Array.isArray(tickets)) {
      let changed = false;
      for (const ticket of tickets) {
        if (matchesIdentity(ticket)) {
          ticket.userId = anonymizedRef;
          if (ticket.email) ticket.email = 'redacted@deleted.local';
          if (ticket.userEmail) ticket.userEmail = 'redacted@deleted.local';
          if (ticket.userName) ticket.userName = 'Deleted User';
          if (ticket.name) ticket.name = 'Deleted User';
          changed = true;
        }
      }
      if (changed) {
        safeWriteJsonAtomic(ticketsPath, tickets);
        purgedStores.push('support_tickets_anonymized');
      }
    }
  }

  // 5. ANONYMIZE (DO NOT DELETE) legally required financial records: payment_orders.json
  const ordersPath = path.join(DATA_DIR, 'payment_orders.json');
  if (fs.existsSync(ordersPath)) {
    const rawOrders = safeReadJson<any>(ordersPath, null);
    let changed = false;
    const anonymizeOrder = (order: any) => {
      if (!matchesIdentity(order)) return;
      order.userId = anonymizedRef;
      if (order.uid) order.uid = anonymizedRef;
      if (order.firebaseUid) order.firebaseUid = anonymizedRef;
      if (order.email !== undefined) order.email = 'redacted@deleted.local';
      if (order.userEmail !== undefined) order.userEmail = 'redacted@deleted.local';
      if (order.customerEmail !== undefined) order.customerEmail = 'redacted@deleted.local';
      if (order.userName !== undefined) order.userName = 'Deleted User';
      if (order.customerName !== undefined) order.customerName = 'Deleted User';
      order.piiAnonymizedAt = new Date().toISOString();
      anonymizedFinancialRecords += 1;
      changed = true;
    };
    if (Array.isArray(rawOrders)) {
      rawOrders.forEach(anonymizeOrder);
    } else if (rawOrders && typeof rawOrders === 'object') {
      if (Array.isArray(rawOrders.orders)) {
        rawOrders.orders.forEach(anonymizeOrder);
      } else {
        Object.values(rawOrders).forEach(anonymizeOrder);
      }
    }
    if (changed) {
      safeWriteJsonAtomic(ordersPath, rawOrders);
      purgedStores.push('payment_orders_anonymized');
    }
  }

  // 6. ANONYMIZE & CANCEL active subscriptions (subscriptions_store.json)
  const subsPath = path.join(DATA_DIR, 'subscriptions_store.json');
  if (fs.existsSync(subsPath)) {
    const subsStore = safeReadJson<any>(subsPath, null);
    if (subsStore && subsStore.userSubscriptions && typeof subsStore.userSubscriptions === 'object') {
      const subKeys = Object.keys(subsStore.userSubscriptions).filter(
        (k) => k === userId || (firebaseUid && k === firebaseUid) || matchesIdentity(subsStore.userSubscriptions[k])
      );
      if (subKeys.length > 0) {
        for (const k of subKeys) {
          const existingSub = subsStore.userSubscriptions[k];
          delete subsStore.userSubscriptions[k];
          subsStore.userSubscriptions[`${anonymizedRef}_${Date.now().toString(36)}`] = {
            ...existingSub,
            userId: anonymizedRef,
            status: 'canceled',
            autoRenew: false,
            piiAnonymizedAt: new Date().toISOString(),
          };
          anonymizedFinancialRecords += 1;
        }
        safeWriteJsonAtomic(subsPath, subsStore);
        purgedStores.push('subscriptions_canceled_and_anonymized');
      }
    }
  }

  // 7. ANONYMIZE affiliate payouts/referrals if any (affiliate_store.json)
  const affPath = path.join(DATA_DIR, 'affiliate_store.json');
  if (fs.existsSync(affPath)) {
    const affStore = safeReadJson<any>(affPath, null);
    let changed = false;
    if (affStore && typeof affStore === 'object') {
      if (affStore.affiliates && typeof affStore.affiliates === 'object' && affStore.affiliates[userId]) {
        const rec = affStore.affiliates[userId];
        delete affStore.affiliates[userId];
        affStore.affiliates[anonymizedRef] = {
          ...rec,
          userId: anonymizedRef,
          email: 'redacted@deleted.local',
          name: 'Deleted User',
          piiAnonymizedAt: new Date().toISOString(),
        };
        anonymizedFinancialRecords += 1;
        changed = true;
      }
      if (Array.isArray(affStore.payouts)) {
        for (const p of affStore.payouts) {
          if (matchesIdentity(p)) {
            p.userId = anonymizedRef;
            if (p.email) p.email = 'redacted@deleted.local';
            if (p.payoutDestination) p.payoutDestination = 'redacted';
            anonymizedFinancialRecords += 1;
            changed = true;
          }
        }
      }
      if (changed) {
        safeWriteJsonAtomic(affPath, affStore);
        purgedStores.push('affiliate_store_anonymized');
      }
    }
  }

  // 8. Remove local user-owned avatar/cover uploads if present
  let removedLocalFiles = removeLocalUserUploadedMedia(user);
  if (removedLocalFiles > 0) {
    purgedStores.push('user_uploaded_media');
  }

  // 8b. Purge personal Al-Sagha listings/favorites/KYC & anonymize paid Sagha store subscriptions
  try {
    const saghaCleanup = purgeOrAnonymizeUserSaghaData({ userId, anonymizedRef });
    if (saghaCleanup.hadSaghaData) {
      purgedStores.push('sagha_marketplace_sqlite');
    }
    anonymizedFinancialRecords += saghaCleanup.anonymizedFinancialRecords;
    removedLocalFiles += saghaCleanup.removedFilesCount;
  } catch (err) {
    console.error('[AccountDeletion] Sagha marketplace purge/anonymization error:', err);
  }

  // 9. Permanently delete core user record from users_store.json (also immediately invalidates all HMAC JWTs)
  const deletedCore = serverAuthService.deleteUser(userId);
  if (deletedCore) {
    purgedStores.push('users_store');
  }

  const completedAt = new Date().toISOString();
  const requestId = `DEL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  appendDeletionAudit({
    requestId,
    anonymizedRef,
    method: options.method,
    status: 'completed',
    reason: typeof options.reason === 'string' ? options.reason.trim().slice(0, 120) : undefined,
    purgedStores,
    anonymizedFinancialRecords,
    removedLocalFiles,
    createdAt: completedAt,
    completedAt,
  });

  for (const listener of accountDeletedListeners) {
    try {
      listener({
        userId,
        email: userEmail,
        firebaseUid,
        anonymizedRef,
      });
    } catch {
      // Never break account deletion on cache reload listener failure
    }
  }

  return {
    requestId,
    anonymizedRef,
    purgedStores,
    anonymizedFinancialRecords,
    removedLocalFiles,
    completedAt,
  };
}

/**
 * GET /api/account/deletion-policy
 * Public transparency metadata about account deletion scope and legal retention.
 */
accountDeletionRouter.get('/deletion-policy', (_req: Request, res: Response) => {
  res.json({
    success: true,
    verificationProvider: 'firebase_auth',
    serverDeletionProvider: 'firebase_admin_sdk',
    deleteAccountUrl: 'https://goldpulselive.com/delete-account',
    privacyPolicyUrl: 'https://goldpulselive.com/privacy',
    inAppPath: 'الملف الشخصي / الإعدادات > حذف الحساب (Profile / Settings > Delete Account)',
    deletedImmediately: [
      'Firebase Authentication credentials & active sessions (via Firebase Admin SDK)',
      'Cloud Firestore user documents and personal collections',
      'User profile (name, username, email, phone, bio, avatar, social links)',
      'Saved portfolios, watchlists, price alerts, notifications, and preferences',
      'AI token balances and daily usage quotas',
    ],
    anonymizedForLegalRetention: [
      'Financial invoices, payment orders, and subscription billing audit logs (detached from personal identity, retained up to 5 years as required by tax/accounting/anti-fraud law)',
    ],
    estimatedCompletionSla: 'فوري للبيانات النشطة، وبحد أقصى 48 ساعة للنسخ الاحتياطية والسجلات الموزعة',
  });
});

/**
 * Shared handler for authenticated self-account deletion:
 * POST /api/account/delete  and  DELETE /api/account/me
 */
async function handleAuthenticatedSelfDelete(req: Request, res: Response) {
  try {
    const authUserId = req.user?.userId;
    if (!authUserId) {
      return res.status(401).json({ success: false, error: 'تسجيل الدخول مطلوب لحذف الحساب.' });
    }

    // Strict ownership enforcement: reject any attempt specifying another userId or email
    const body = req.body || {};
    if (body.targetUserId && String(body.targetUserId) !== authUserId) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح بحذف حساب مستخدم آخر.',
      });
    }
    if (body.userId && String(body.userId) !== authUserId) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح بحذف حساب مستخدم آخر.',
      });
    }

    const liveUser = serverAuthService.getUserById(authUserId);
    if (!liveUser) {
      return res.status(404).json({ success: false, error: 'الحساب غير موجود أو تم حذفه مسبقاً.' });
    }

    if (body.email && normalizeEmail(body.email) !== normalizeEmail(liveUser.email)) {
      return res.status(403).json({
        success: false,
        error: 'البريد الإلكتروني المدخل لا يطابق حساب الجلسة الحالية.',
      });
    }

    if (isProtectedTarget({ user: liveUser, uid: liveUser.firebaseUid, email: liveUser.email })) {
      return res.status(403).json({
        success: false,
        error: 'لا يمكن حذف حساب المالك الرئيسي للنظام عبر بوابة الحذف الذاتي.',
      });
    }

    if (!isValidConfirmationText(body.confirmationText)) {
      return res.status(400).json({
        success: false,
        error: 'يرجى كتابة كلمة "حذف" أو "DELETE" لتأكيد عملية الحذف النهائي.',
      });
    }

    // Re-authentication verification (Password OR fresh Firebase ID token)
    let identityVerified = false;
    let verifiedFbUid: string | null = null;
    const providedPassword = typeof body.password === 'string' ? body.password : '';
    const providedFirebaseToken = typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';

    if (providedPassword) {
      if (verifyPassword(providedPassword, liveUser.passwordHash, liveUser.salt)) {
        identityVerified = true;
      } else {
        return res.status(401).json({
          success: false,
          error: 'كلمة المرور غير صحيحة. يرجى التحقق من هويتك قبل حذف الحساب.',
        });
      }
    }

    if (providedFirebaseToken) {
      const fbVerified = await verifyFreshFirebaseIdentity(providedFirebaseToken);
      if (!fbVerified) {
        return res.status(401).json({
          success: false,
          error: 'رمز مصادقة Firebase غير صالح أو منتهي الصلاحية. يرجى إعادة تسجيل الدخول والمحاولة مجدداً.',
        });
      }
      const uidMatches = Boolean(liveUser.firebaseUid && fbVerified.uid === liveUser.firebaseUid);
      const emailMatches = Boolean(
        fbVerified.email && fbVerified.emailVerified && normalizeEmail(fbVerified.email) === normalizeEmail(liveUser.email)
      );
      if (!uidMatches && !emailMatches) {
        return res.status(403).json({
          success: false,
          error: 'هوية Firebase لا تطابق الحساب الحالي.',
        });
      }
      const nowSec = Math.floor(Date.now() / 1000);
      if (!identityVerified && typeof fbVerified.authTime === 'number' && nowSec - fbVerified.authTime > RECENT_AUTH_WINDOW_SEC) {
        return res.status(401).json({
          success: false,
          error: 'لأسباب أمنية، يرجى إعادة تأكيد تسجيل الدخول أولاً قبل حذف الحساب.',
          code: 'requires_recent_login',
        });
      }
      verifiedFbUid = fbVerified.uid;
      identityVerified = true;
    }

    if (!identityVerified) {
      return res.status(401).json({
        success: false,
        error: 'مطلوب إعادة تأكيد الهوية (كلمة المرور أو إعادة تسجيل الدخول عبر Google/Firebase) قبل تنفيذ الحذف النهائي.',
        code: 'reauth_required',
      });
    }

    const isFirebaseLinked = Boolean(
      liveUser.firebaseUid ||
        verifiedFbUid ||
        liveUser.authProvider === 'google.com' ||
        liveUser.authProvider === 'firebase'
    );

    let firebaseAuthSummary: {
      status: string;
      mode?: string;
      resolvedUids?: string[];
      tokensRevoked?: boolean;
      firestoreDeletedDocs?: number;
    } = { status: 'not_applicable_local_only' };

    if (isFirebaseLinked) {
      const fbDel: FirebaseAdminDeletionResult = await deleteFirebaseIdentityAndFirestoreServerSide({
        uid: liveUser.firebaseUid || verifiedFbUid,
        email: liveUser.email,
      });

      if (fbDel.status === 'forbidden_owner') {
        return res.status(403).json({
          success: false,
          error: 'لا يمكن حذف حساب المالك الرئيسي للنظام عبر بوابة الحذف الذاتي.',
        });
      }

      if (fbDel.status === 'error') {
        return res.status(502).json({
          success: false,
          code: fbDel.errorCode || 'firebase_delete_failed',
          error:
            fbDel.errorMessage ||
            'تعذر حذف حساب المصادقة في Firebase حالياً. لم يتم حذف بياناتك المحلية للحفاظ على اتساق الحساب.',
        });
      }

      if (fbDel.status === 'unconfigured') {
        if (body.clientDeletedFirebaseAuth === true && Boolean(verifiedFbUid)) {
          firebaseAuthSummary = {
            status: 'deleted_by_verified_client',
            mode: 'client_verified',
            resolvedUids: verifiedFbUid ? [verifiedFbUid] : [],
            tokensRevoked: true,
            firestoreDeletedDocs: Number(body.clientFirestoreDeletedDocs || 0),
          };
        } else {
          return res.status(503).json({
            success: false,
            code: 'firebase_admin_credentials_required',
            requiresClientFirebaseDelete: Boolean(verifiedFbUid),
            error:
              'يتطلب حذف الحساب المرتبط بـ Firebase تفعيل صلاحيات الخادم (FIREBASE_SERVICE_ACCOUNT_JSON) أو حذف جلسة Firebase من العميل أولاً.',
          });
        }
      } else {
        firebaseAuthSummary = {
          status: fbDel.status,
          mode: fbDel.mode,
          resolvedUids: fbDel.resolvedUids,
          tokensRevoked: fbDel.tokensRevoked,
          firestoreDeletedDocs: fbDel.firestoreDeletedDocs,
        };
      }
    }

    const method = body.source === 'in_app' ? 'in_app_authenticated' : 'web_authenticated';
    const result = executePermanentAccountDeletion(liveUser, {
      method,
      reason: typeof body.reason === 'string' ? body.reason : undefined,
    });

    const purgedStores = [...result.purgedStores];
    if (
      (firebaseAuthSummary.status === 'deleted' || firebaseAuthSummary.status === 'deleted_by_verified_client') &&
      !purgedStores.includes('firebase_auth')
    ) {
      purgedStores.push('firebase_auth');
    }
    if ((firebaseAuthSummary.firestoreDeletedDocs || 0) > 0 && !purgedStores.includes('firestore')) {
      purgedStores.push('firestore');
    }

    return res.json({
      success: true,
      deleted: true,
      requestId: result.requestId,
      firebaseAuth: firebaseAuthSummary,
      message: 'تم حذف حسابك وبياناتك الشخصية نهائياً من خوادم GoldPulse Live بنجاح.',
      summary: {
        purgedStores,
        anonymizedFinancialRecords: result.anonymizedFinancialRecords,
        removedLocalFiles: result.removedLocalFiles,
        firestoreDeletedDocs: firebaseAuthSummary.firestoreDeletedDocs || 0,
        completedAt: result.completedAt,
      },
    });
  } catch (err: any) {
    const status = err?.message?.includes('المالك') ? 403 : 500;
    return res.status(status).json({
      success: false,
      error: err?.message || 'حدث خطأ أثناء تنفيذ حذف الحساب.',
    });
  }
}

accountDeletionRouter.post('/delete', requireAuth, handleAuthenticatedSelfDelete);
accountDeletionRouter.delete('/me', requireAuth, handleAuthenticatedSelfDelete);

/**
 * POST /api/account/delete-with-firebase
 * Firebase-only self-service deletion endpoint for https://goldpulselive.com/delete-account
 * Accepts a fresh Firebase ID Token obtained after Email Link sign-in, Google sign-in,
 * or verified Email/Password sign-in (works for both synced users and Firebase-only users).
 */
accountDeletionRouter.post('/delete-with-firebase', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
    const headerToken =
      typeof authHeader === 'string'
        ? authHeader.startsWith('Bearer ')
          ? authHeader.substring(7).trim()
          : authHeader.trim()
        : '';
    const firebaseIdToken =
      typeof body.firebaseIdToken === 'string' && body.firebaseIdToken.trim()
        ? body.firebaseIdToken.trim()
        : headerToken;
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 120) : undefined;

    if (!isValidConfirmationText(body.confirmationText)) {
      return res.status(400).json({
        success: false,
        error: 'يرجى كتابة كلمة "حذف" أو "DELETE" لتأكيد طلب الحذف النهائي.',
      });
    }

    if (!firebaseIdToken) {
      return res.status(401).json({
        success: false,
        code: 'firebase_auth_required',
        error: 'مطلوب رمز تحقق Firebase Authentication لإتمام حذف الحساب.',
      });
    }

    const verified = await verifyFreshFirebaseIdentity(firebaseIdToken);
    if (!verified) {
      return res.status(401).json({
        success: false,
        code: 'invalid_firebase_token',
        error: 'رمز مصادقة Firebase غير صالح أو منتهي الصلاحية أو تم إبطاله. يرجى إعادة التحقق عبر Firebase.',
      });
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof verified.authTime === 'number' && nowSec - verified.authTime > RECENT_AUTH_WINDOW_SEC) {
      return res.status(401).json({
        success: false,
        code: 'requires_recent_login',
        error: 'لأسباب أمنية، يرجى إعادة تأكيد هويتك عبر Firebase Authentication أولاً.',
      });
    }

    if (
      !verified.emailVerified &&
      verified.signInProvider !== 'google.com' &&
      verified.signInProvider !== 'emailLink' &&
      verified.signInProvider !== 'apple.com' &&
      verified.signInProvider !== 'password'
    ) {
      return res.status(403).json({
        success: false,
        code: 'email_verification_required',
        error:
          'يرجى تأكيد ملكية بريدك الإلكتروني أولاً عبر رابط التفعيل المرسل من Firebase Authentication ثم إعادة المحاولة.',
      });
    }

    const appleAuthCode =
      typeof body.appleAuthorizationCode === 'string' && body.appleAuthorizationCode.trim()
        ? body.appleAuthorizationCode.trim()
        : '';
    if (appleAuthCode) {
      try {
        const rev = await revokeAppleTokens(appleAuthCode);
        if (!rev.revoked) {
          console.warn('[accountDeletion] Apple token revoke skipped/failed:', rev.reason, rev.status ?? '');
        }
      } catch (revErr: any) {
        console.warn('[accountDeletion] Apple token revoke exception:', revErr?.message || revErr);
      }
    }

    const matchedUser =
      serverAuthService.getUserByFirebaseUid(verified.uid) ||
      (verified.email ? serverAuthService.getUserByEmailOrUsername(verified.email) : undefined);

    if (isProtectedTarget({ user: matchedUser, uid: verified.uid, email: verified.email })) {
      return res.status(403).json({
        success: false,
        error: 'لا يمكن حذف حساب المالك الرئيسي للنظام عبر البوابة العامة.',
      });
    }

    const fbDel: FirebaseAdminDeletionResult = await deleteFirebaseIdentityAndFirestoreServerSide({
      uid: verified.uid,
      email: verified.email,
    });

    if (fbDel.status === 'forbidden_owner') {
      return res.status(403).json({
        success: false,
        error: 'لا يمكن حذف حساب المالك الرئيسي للنظام عبر البوابة العامة.',
      });
    }

    if (fbDel.status === 'error') {
      return res.status(502).json({
        success: false,
        code: fbDel.errorCode || 'firebase_delete_failed',
        error:
          fbDel.errorMessage ||
          'تعذر حذف حساب المصادقة في Firebase حالياً. لم يتم حذف السجلات المحلية للحفاظ على اتساق الحساب.',
      });
    }

    let firebaseAuthSummary: {
      status: string;
      mode?: string;
      resolvedUids?: string[];
      tokensRevoked?: boolean;
      firestoreDeletedDocs?: number;
    };

    let requiresClientFirebaseDelete = false;
    if (fbDel.status === 'unconfigured') {
      if (body.clientDeletedFirebaseAuth === true) {
        firebaseAuthSummary = {
          status: 'deleted_by_verified_client',
          mode: 'client_verified',
          resolvedUids: [verified.uid],
          tokensRevoked: true,
          firestoreDeletedDocs: Number(body.clientFirestoreDeletedDocs || 0),
        };
      } else if (body.clientWillDeleteFirebaseAuth === true) {
        requiresClientFirebaseDelete = true;
        firebaseAuthSummary = {
          status: 'pending_client_delete',
          mode: 'client_verified',
          resolvedUids: [verified.uid],
          tokensRevoked: false,
          firestoreDeletedDocs: 0,
        };
      } else {
        return res.status(503).json({
          success: false,
          code: 'firebase_admin_credentials_required',
          requiresClientFirebaseDelete: true,
          error:
            'يتطلب حذف الحساب عبر الخادم تفعيل صلاحيات Firebase Admin SDK (FIREBASE_SERVICE_ACCOUNT_JSON) أو إتمام الحذف المباشر عبر جلسة Firebase على العميل.',
        });
      }
    } else {
      firebaseAuthSummary = {
        status: fbDel.status,
        mode: fbDel.mode,
        resolvedUids: fbDel.resolvedUids,
        tokensRevoked: fbDel.tokensRevoked,
        firestoreDeletedDocs: fbDel.firestoreDeletedDocs,
      };
    }

    const method = body.source === 'in_app' ? 'in_app_authenticated' : 'web_authenticated';
    const fbDeletedNow =
      firebaseAuthSummary.status === 'deleted' || firebaseAuthSummary.status === 'deleted_by_verified_client';
    const fsDeletedCount = firebaseAuthSummary.firestoreDeletedDocs || 0;

    if (matchedUser) {
      const result = executePermanentAccountDeletion(matchedUser, { method, reason });
      const purgedStores = [...result.purgedStores];
      if (fbDeletedNow && !purgedStores.includes('firebase_auth')) {
        purgedStores.push('firebase_auth');
      }
      if (fsDeletedCount > 0 && !purgedStores.includes('firestore')) {
        purgedStores.push('firestore');
      }

      return res.json({
        success: true,
        deleted: true,
        requiresClientFirebaseDelete,
        status: 'completed',
        requestId: result.requestId,
        firebaseAuth: firebaseAuthSummary,
        estimatedCompletion: 'تم مسح حساب Firebase وبياناتك النشطة فوراً، وتكتمل إزالة أي بقايا في النسخ الاحتياطية خلال 48 ساعة كحد أقصى.',
        message: 'تم التحقق عبر Firebase Authentication وتنفيذ حذف الحساب والبيانات المرتبطة به نهائياً.',
        summary: {
          purgedStores,
          anonymizedFinancialRecords: result.anonymizedFinancialRecords,
          removedLocalFiles: result.removedLocalFiles,
          firestoreDeletedDocs: fsDeletedCount,
          completedAt: result.completedAt,
        },
      });
    }

    if (fbDeletedNow || requiresClientFirebaseDelete) {
      const nowIso = new Date().toISOString();
      const requestId = `DEL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const anonymizedRef = createAnonymizedRef(verified.uid || verified.email || 'firebase_user');
      const purgedStores = fbDeletedNow ? ['firebase_auth'] : ['alerts_pending_client_auth_delete'];
      if (fsDeletedCount > 0) purgedStores.push('firestore');

      for (const listener of accountDeletedListeners) {
        try {
          listener({
            userId: '',
            email: verified.email || '',
            firebaseUid: verified.uid,
            anonymizedRef,
          });
        } catch (lErr: any) {
          console.warn('[accountDeletion] listener error:', lErr?.message || lErr);
        }
      }

      appendDeletionAudit({
        requestId,
        anonymizedRef,
        method,
        status: 'completed',
        reason,
        purgedStores,
        anonymizedFinancialRecords: 0,
        removedLocalFiles: 0,
        createdAt: nowIso,
        completedAt: nowIso,
      });

      return res.json({
        success: true,
        deleted: true,
        requiresClientFirebaseDelete,
        status: 'completed',
        requestId,
        firebaseAuth: firebaseAuthSummary,
        estimatedCompletion: 'تم حذف حساب Firebase Auth وبيانات Firestore النشطة فوراً، وتكتمل إزالة أي بقايا في النسخ الاحتياطية خلال 48 ساعة كحد أقصى.',
        message: 'تم التحقق عبر Firebase Authentication وحذف حساب Firebase وبيانات Firestore نهائياً.',
        summary: {
          purgedStores,
          anonymizedFinancialRecords: 0,
          removedLocalFiles: 0,
          firestoreDeletedDocs: fsDeletedCount,
          completedAt: nowIso,
        },
      });
    }

    return res.json({
      success: true,
      deleted: false,
      status: 'no_account_found',
      firebaseAuth: firebaseAuthSummary,
      estimatedCompletion: 'لا يوجد حساب نشط مسجل بهذه الهوية حالياً (تم حذفه مسبقاً أو غير مسجل).',
      message: 'لا يوجد حساب نشط مرتبط بهذه الهوية حالياً.',
    });
  } catch (err: any) {
    const status = err?.message?.includes('المالك') ? 403 : 500;
    return res.status(status).json({
      success: false,
      error: err?.message || 'حدث خطأ أثناء معالجة حذف الحساب عبر Firebase.',
    });
  }
});

/**
 * Legacy Resend OTP endpoints — permanently retired in favor of Firebase Authentication + Firebase Admin SDK.
 */
accountDeletionRouter.post('/delete-request/send-code', (_req: Request, res: Response) => {
  return res.status(410).json({
    success: false,
    code: 'deprecated_use_firebase_auth',
    error: 'تم إيقاف التحقق عبر رموز البريد الخارجية؛ يتم التحقق وحذف الحساب حصرياً عبر Firebase Authentication.',
  });
});

accountDeletionRouter.post('/delete-request/verify', (_req: Request, res: Response) => {
  return res.status(410).json({
    success: false,
    code: 'deprecated_use_firebase_auth',
    error: 'تم إيقاف التحقق عبر رموز البريد الخارجية؛ يتم التحقق وحذف الحساب حصرياً عبر Firebase Authentication.',
  });
});
