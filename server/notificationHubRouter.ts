/**
 * GoldPulse Live Unified Notification Hub (14 types)
 * ---------------------------------------------------------------------------
 * - Strict per-user opt-in (only ACCOUNT_SECURITY is mandatory, SUBSCRIPTION_STATUS defaults on).
 * - Deduplication window (10080m / 7 days for signals), scheduled / repeating dispatch queue, retry queue (MAX_ATTEMPTS = 3).
 * - Audience targeting: all | subscribers | active_signals | custom_uids.
 * - Persistent delivery log: data/notification_delivery_logs.json
 * - Push subscriptions store: data/push_subscriptions_store.json
 * - FCM device tokens store: data/fcm_device_tokens.json
 * - Honest push readiness: pure-Node VAPID keys & RFC 8291 sender ready; FCM env detection; real delivery counts.
 * - Real channels: `in_app` (per-user inbox), `web_push` (RFC 8291 encrypted push), `mobile_push` (FCM HTTP v1 / legacy).
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  getOrCreateVapidKeys,
  isSafeWebPushEndpoint,
  sendEncryptedWebPush,
  sendFcmMobilePush,
  validateFcmConnection,
  VapidKeys,
  WebPushSubscription,
  FcmDeviceTokenRecord,
} from './notifications/webPushSender';
import {
  getNotificationsDb,
  migrateLegacyNotificationJsonToSqlite,
  upsertCampaignSqlite,
  insertDeviceDeliveriesBatchSqlite,
  upsertFcmTokenSqlite,
  insertInboxItemSqlite,
  insertDeliveryLogSqlite,
  purgeUserFromNotificationsSqlite,
  getNotificationSqliteHealth,
  createNotificationsBackup,
} from './notifications/db';
import {
  BREAKING_NOTIFICATION_DESTINATIONS,
  DEFAULT_NOTIFICATION_DESTINATION,
  sanitizeNotificationDestination,
} from '../src/utils/notificationDestinations';

function attachArticlePushTrackingParams(safeLink: string, campaignId?: string | null): string {
  const cid = typeof campaignId === 'string' ? campaignId.trim() : '';
  if (!cid || !/^[A-Za-z0-9_.:-]{4,80}$/.test(cid)) return safeLink;
  const basePath = safeLink.split('?')[0].toLowerCase();
  if (!/^\/(ar\/|en\/)?(news|articles|academy|encyclopedia)\//i.test(basePath)) {
    return safeLink;
  }
  if (/[?&]gp_cid=/i.test(safeLink)) return safeLink;
  const sep = safeLink.includes('?') ? '&' : '?';
  const candidate = `${safeLink}${sep}gp_src=push&gp_cid=${encodeURIComponent(cid)}`;
  return sanitizeNotificationDestination(candidate);
}

export type HubType =
  | 'SIGNAL_NEW' | 'SIGNAL_ACTIVE' | 'SIGNAL_TP1' | 'SIGNAL_TP2' | 'SIGNAL_TP3' | 'SIGNAL_SL' | 'SIGNAL_EXPIRED' | 'SIGNAL_CANCELLED' | 'SIGNAL_CLOSED'
  | 'PRICE_ALERT' | 'GOLD_DAILY_REPORT' | 'GOLD_PRICE_45M_ALERT' | 'CRYPTO_MOVER' | 'ARTICLE_PUBLISHED'
  | 'SYSTEM_ANNOUNCEMENT' | 'APP_UPDATE' | 'ACCOUNT_SECURITY' | 'SUBSCRIPTION_STATUS'
  | 'COMMUNITY_FRIEND_REQUEST' | 'COMMUNITY_FRIEND_ACCEPTED' | 'COMMUNITY_NEW_FOLLOWER'
  | 'COMMUNITY_POST_LIKE' | 'COMMUNITY_POST_COMMENT' | 'COMMUNITY_COMMENT_REPLY'
  | 'COMMUNITY_DM_MESSAGE' | 'COMMUNITY_DM_REQUEST' | 'COMMUNITY_DM_REQUEST_ACCEPTED';

export interface HubTypeMeta {
  type: HubType;
  category: 'signals' | 'market' | 'system' | 'account' | 'community';
  labelAr: string;
  labelEn: string;
  defaultOptIn: boolean;
  mandatory: boolean;
  dedupeWindowMin: number;
}

export const HUB_TYPES: HubTypeMeta[] = [
  { type: 'SIGNAL_NEW', category: 'signals', labelAr: 'توصية جديدة', labelEn: 'New signal', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_ACTIVE', category: 'signals', labelAr: 'تفعيل الدخول', labelEn: 'Entry activated', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_TP1', category: 'signals', labelAr: 'تحقق الهدف الأول', labelEn: 'Target 1 hit', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_TP2', category: 'signals', labelAr: 'تحقق الهدف الثاني', labelEn: 'Target 2 hit', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_TP3', category: 'signals', labelAr: 'تحقق الهدف الثالث', labelEn: 'Target 3 hit', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_SL', category: 'signals', labelAr: 'ضرب وقف الخسارة', labelEn: 'Stop loss hit', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_EXPIRED', category: 'signals', labelAr: 'انتهاء صلاحية توصية', labelEn: 'Signal expired', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_CANCELLED', category: 'signals', labelAr: 'إلغاء توصية', labelEn: 'Signal cancelled', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'SIGNAL_CLOSED', category: 'signals', labelAr: 'إغلاق توصية وتثبيت النتيجة', labelEn: 'Signal closed', defaultOptIn: false, mandatory: false, dedupeWindowMin: 10080 },
  { type: 'PRICE_ALERT', category: 'market', labelAr: 'تنبيه سعري', labelEn: 'Price alert', defaultOptIn: false, mandatory: false, dedupeWindowMin: 30 },
  { type: 'GOLD_DAILY_REPORT', category: 'market', labelAr: 'التقرير اليومي للذهب', labelEn: 'Gold daily report', defaultOptIn: false, mandatory: false, dedupeWindowMin: 720 },
  { type: 'GOLD_PRICE_45M_ALERT', category: 'market', labelAr: 'تحديث سعر الذهب كل 45 دقيقة', labelEn: 'Gold price 45m alert', defaultOptIn: true, mandatory: false, dedupeWindowMin: 35 },
  { type: 'CRYPTO_MOVER', category: 'market', labelAr: 'تحركات العملات الرقمية', labelEn: 'Crypto movers', defaultOptIn: false, mandatory: false, dedupeWindowMin: 60 },
  { type: 'ARTICLE_PUBLISHED', category: 'market', labelAr: 'مقالات وأخبار جديدة', labelEn: 'New articles & news', defaultOptIn: false, mandatory: false, dedupeWindowMin: 1440 },
  { type: 'SYSTEM_ANNOUNCEMENT', category: 'system', labelAr: 'إعلانات النظام والإشعارات العامة', labelEn: 'System announcements', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'APP_UPDATE', category: 'system', labelAr: 'تحديثات التطبيق والمزايا الجديدة', labelEn: 'App updates & releases', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'ACCOUNT_SECURITY', category: 'account', labelAr: 'أمان الحساب', labelEn: 'Account security', defaultOptIn: true, mandatory: true, dedupeWindowMin: 5 },
  { type: 'SUBSCRIPTION_STATUS', category: 'account', labelAr: 'حالة الاشتراك', labelEn: 'Subscription status', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'COMMUNITY_FRIEND_REQUEST', category: 'community', labelAr: 'طلبات الصداقة في المجتمع', labelEn: 'Community friend requests', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'COMMUNITY_FRIEND_ACCEPTED', category: 'community', labelAr: 'قبول طلب الصداقة', labelEn: 'Friend request accepted', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'COMMUNITY_NEW_FOLLOWER', category: 'community', labelAr: 'متابع جديد في المجتمع', labelEn: 'New community follower', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'COMMUNITY_POST_LIKE', category: 'community', labelAr: 'إعجابات منشورات المجتمع', labelEn: 'Community post likes', defaultOptIn: true, mandatory: false, dedupeWindowMin: 60 },
  { type: 'COMMUNITY_POST_COMMENT', category: 'community', labelAr: 'تعليقات منشورات المجتمع', labelEn: 'Community post comments', defaultOptIn: true, mandatory: false, dedupeWindowMin: 15 },
  { type: 'COMMUNITY_COMMENT_REPLY', category: 'community', labelAr: 'ردود تعليقات المجتمع', labelEn: 'Community comment replies', defaultOptIn: true, mandatory: false, dedupeWindowMin: 15 },
  { type: 'COMMUNITY_DM_MESSAGE', category: 'community', labelAr: 'الرسائل الخاصة في المجتمع', labelEn: 'Community direct messages', defaultOptIn: true, mandatory: false, dedupeWindowMin: 1 },
  { type: 'COMMUNITY_DM_REQUEST', category: 'community', labelAr: 'طلبات المراسلة الخاصة', labelEn: 'Direct message requests', defaultOptIn: true, mandatory: false, dedupeWindowMin: 5 },
  { type: 'COMMUNITY_DM_REQUEST_ACCEPTED', category: 'community', labelAr: 'قبول طلب المراسلة', labelEn: 'Message request accepted', defaultOptIn: true, mandatory: false, dedupeWindowMin: 30 },
];
const TYPE_MAP = new Map(HUB_TYPES.map((t) => [t.type, t]));
export const AUDIENCES = ['all', 'subscribers', 'active_signals', 'tier_gold', 'tier_royal', 'free_users', 'custom_uids'] as const;
export type Audience = (typeof AUDIENCES)[number];
type Channel = 'in_app' | 'web_push' | 'mobile_push';

export interface GoldUpdateVerificationResult {
  ok: boolean;
  isFresh: boolean;
  isFallback?: boolean;
  stale?: boolean;
  activeProvider?: string;
  goldOunceUsd?: number | null;
  gramsEgp?: { k21?: number } | null;
  ageMs?: number | null;
  lastUpdated?: string | null;
  reason?: string;
}

export type ArticleAudienceMode = 'both' | 'app_only' | 'web_only';

export interface PublishedArticleSummary {
  id: string;
  slug: string;
  title: string;
  titleEn?: string;
  shortDescription?: string;
  shortDescriptionEn?: string;
  content?: string;
  featuredImage?: string;
  heroImageUrl?: string;
  coverImageUrl?: string;
  status?: string;
  publishedAt?: string | null;
  createdAt?: string | null;
  category?: string;
  kind?: 'news' | 'cms' | 'encyclopedia';
}

export interface HubDeps {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => any;
  activeNotifications?: any[] | (() => any[]);
  createSystemNotification?: (n: any) => any;
  usersStoreGetter?: () => any[];
  getPushSubscribers?: () => any[];
  listPublishedArticles?: () => PublishedArticleSummary[];
  verifyFreshGoldUpdate?: () => Promise<GoldUpdateVerificationResult>;
  dataDir?: string;
}

export interface HubMessage {
  type: HubType;
  title: string;
  body: string;
  titleEn?: string;
  bodyEn?: string;
  image?: string;
  link?: string;
  audience?: Audience;
  uids?: string[];
  excludeUids?: Set<string>;
  requireActivePushForAudience?: ArticleAudienceMode;
  dedupeKey?: string;
  dedupeWindowMin?: number;
  scheduledAt?: string;
  repeat?: 'none' | 'daily' | 'weekly';
  mirrorToGlobalFeed?: boolean;
  createdBy?: string;
  source?: string;
  campaignId?: string;
  data?: Record<string, any>;
  signalMemberships?: string[];
  channels?: Channel[];
  priority?: 'normal' | 'high';
  allowEmptyBody?: boolean;
  standalone?: boolean;
}

export interface NotificationCampaignRecord {
  campaignId: string;
  dispatchId: string | null;
  source: string;
  type: HubType;
  title: string;
  titleEn?: string;
  body: string;
  bodyEn?: string;
  image?: string;
  link: string;
  audience: Audience;
  channels: Channel[];
  status: 'Scheduled' | 'Sending' | 'Sent' | 'Partial' | 'Failed' | 'NoRecipients' | 'Cancelled';
  counts: {
    targeted: number;
    queued?: number;
    accepted: number;
    sent: number;
    inAppDelivered?: number;
    delivered: number;
    deviceConfirmed: number;
    failed: number;
    excluded: number;
    optedOut: number;
    opened: number;
    invalidTokensCleaned?: number;
  };
  succeededTargets: Array<{ uid: string; channel: Channel; providerMessageId?: string }>;
  failedTargets: Array<{
    uid: string;
    channel: Channel;
    reason: string;
    httpStatus?: number;
    providerErrorCode?: string;
    providerErrorMessage?: string;
    retries: number;
    permanent?: boolean;
  }>;
  createdAt: string;
  completedAt: string | null;
  scheduledAt: string | null;
  createdBy: string;
}

export interface MarketingEnabledTypesConfig {
  GOLD_PRICE_45M_ALERT: boolean;
  SIGNAL_NEW: boolean;
  ARTICLE_PUBLISHED: boolean;
  SYSTEM_ANNOUNCEMENT: boolean;
  SIGNAL_UPDATES: boolean;
}

export interface GoldAlertSchedulerConfig {
  enabled: boolean;
  intervalMinutes: number;
  enabledTypes?: MarketingEnabledTypesConfig;
  lastSuccessfulGoldUpdateAt: string | null;
  lastGoldSource: string | null;
  lastGoldOunceUsd: number | null;
  lastEgypt21kEgp: number | null;
  lastAlertSentAt: string | null;
  lastRunAt: string | null;
  lastRunStatus: 'idle' | 'sent' | 'paused' | 'interval_not_due' | 'skipped_stale_or_failed' | 'error';
  lastSkipReason: string | null;
  runHistory: Array<{
    at: string;
    status: string;
    reason?: string | null;
    goldOunceUsd?: number | null;
    egypt21kEgp?: number | null;
    source?: string | null;
    campaignId?: string | null;
  }>;
}

export interface PushSubscriptionRecord {
  id: string;
  uid: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  status: 'active' | 'expired' | 'unsubscribed';
  createdAt: string;
  updatedAt: string;
}

export interface FcmDeviceRecord {
  id: string;
  uid: string;
  deviceId?: string;
  token: string;
  platform: 'android' | 'ios' | 'web';
  appVersion?: string;
  status: 'active' | 'unregistered';
  createdAt?: string;
  updatedAt: string;
}

const MAX_ATTEMPTS = 3;
const BACKOFF_MIN = [1, 5, 15];

export function createNotificationHubRouter(deps: HubDeps) {
  const router = Router();
  // src/data is ignored by the vite watcher (like every other store); root data/ would trigger page reloads.
  const dataDir = deps.dataDir || path.join(process.cwd(), 'src', 'data');
  const P = {
    logs: path.join(dataDir, 'notification_delivery_logs.json'),
    prefs: path.join(dataDir, 'notification_preferences.json'),
    queue: path.join(dataDir, 'notification_hub_queue.json'),
    inbox: path.join(dataDir, 'notification_hub_inbox.json'),
    dedupe: path.join(dataDir, 'notification_hub_dedupe.json'),
    pushSubs: path.join(dataDir, 'push_subscriptions_store.json'),
    fcmTokens: path.join(dataDir, 'fcm_device_tokens.json'),
    campaigns: path.join(dataDir, 'notification_campaigns.json'),
    trackDedupe: path.join(dataDir, 'notification_track_dedupe.json'),
    goldAlertConfig: path.join(dataDir, 'gold_alert_scheduler_config.json'),
    notifiedArticles: path.join(dataDir, 'notified_articles_ledger.json'),
  };

  const readJson = <T,>(p: string, fb: T): T => {
    try {
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
    } catch (e) {
      console.error('[hub] read failed', p, e);
    }
    return fb;
  };

  const writeJson = (p: string, d: any): boolean => {
    try {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
      const serialized = JSON.stringify(d);
      fs.writeFileSync(tmp, serialized, 'utf-8');
      try {
        fs.renameSync(tmp, p);
      } catch {
        fs.writeFileSync(p, serialized, 'utf-8');
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
      }
      return true;
    } catch (e) {
      console.error('[hub] write failed', p, e);
      return false;
    }
  };

  // Safe idempotent migration from legacy JSON stores to SQLite WAL (backs up & preserves originals!)
  try {
    const mig = migrateLegacyNotificationJsonToSqlite(dataDir);
    if (!mig.alreadyMigrated) {
      console.log('[GoldPulse Live Notifications] Migrated legacy JSON stores to SQLite WAL:', mig.counts, 'verified=', mig.verified);
    }
  } catch (err) {
    console.warn('[GoldPulse Live Notifications] SQLite WAL migration warning (non-fatal):', (err as any)?.message || err);
  }

  let logs: any[] = readJson(P.logs, []);
  let prefs: Record<string, any> = readJson(P.prefs, {});
  let queue: any[] = readJson(P.queue, []);
  let inbox: Record<string, any[]> = readJson(P.inbox, {});
  let dedupe: Record<string, number> = readJson(P.dedupe, {});
  let pushSubs: PushSubscriptionRecord[] = readJson(P.pushSubs, []);
  let fcmTokens: FcmDeviceRecord[] = readJson(P.fcmTokens, []);
  let campaigns: NotificationCampaignRecord[] = readJson(P.campaigns, []);
  let notifiedArticles: Record<
    string,
    {
      articleId: string;
      slug: string;
      title: string;
      link?: string;
      notifiedAt: string;
      lastCampaignId?: string;
      notifiedUids?: string[];
      history?: Array<{
        campaignId: string;
        sentAt: string;
        actor: string;
        source: string;
        audienceMode: ArticleAudienceMode;
        title: string;
        body?: string;
        targeted: number;
        succeeded: number;
        androidSucceeded: number;
        webPushSucceeded: number;
        inAppDelivered: number;
        failed: number;
        invalidTokensCleaned: number;
        alreadyNotifiedSkipped: number;
        optedOutSkipped: number;
        status: string;
      }>;
      manualResends: Array<{ at: string; actor: string }>;
    }
  > = readJson(P.notifiedArticles, {});
  const defaultEnabledTypes: MarketingEnabledTypesConfig = {
    GOLD_PRICE_45M_ALERT: true,
    SIGNAL_NEW: true,
    ARTICLE_PUBLISHED: true,
    SYSTEM_ANNOUNCEMENT: true,
    SIGNAL_UPDATES: true,
  };
  const defaultGoldConfig: GoldAlertSchedulerConfig = {
    enabled: true,
    intervalMinutes: 45,
    enabledTypes: { ...defaultEnabledTypes },
    lastSuccessfulGoldUpdateAt: null,
    lastGoldSource: null,
    lastGoldOunceUsd: null,
    lastEgypt21kEgp: null,
    lastAlertSentAt: null,
    lastRunAt: null,
    lastRunStatus: 'idle',
    lastSkipReason: null,
    runHistory: [],
  };
  const storedGoldCfg = readJson<Partial<GoldAlertSchedulerConfig>>(P.goldAlertConfig, {}) || {};
  let goldAlertConfig: GoldAlertSchedulerConfig = {
    ...defaultGoldConfig,
    ...storedGoldCfg,
    enabledTypes: {
      ...defaultEnabledTypes,
      ...(storedGoldCfg.enabledTypes || {}),
    },
  };
  if (!Array.isArray(goldAlertConfig.runHistory)) goldAlertConfig.runHistory = [];

  if (!Array.isArray(logs)) logs = [];
  if (!Array.isArray(queue)) queue = [];
  if (!Array.isArray(pushSubs)) pushSubs = [];
  if (!Array.isArray(fcmTokens)) fcmTokens = [];
  if (!Array.isArray(campaigns)) campaigns = [];

  // Initialize VAPID keys for RFC 8291 Web Push
  const vapidKeys: VapidKeys = getOrCreateVapidKeys(dataDir);

  const isLoopbackEndpoint = (ep: string) =>
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(String(ep || ''));

  // Push delivery counters: HTTP 2xx accepted by push service vs genuine external endpoints
  let pushDeliveredCount = logs.filter(
    (l) => (l.channel === 'web_push' || l.channel === 'mobile_push') && (l.status === 'sent' || l.status === 'delivered')
  ).length;
  let externalPushVerifiedCount = logs.filter(
    (l) =>
      (l.channel === 'web_push' || l.channel === 'mobile_push') &&
      (l.status === 'sent' || l.status === 'delivered') &&
      l.externalEndpoint === true
  ).length;

  const uidOf = (u: any): string => String(u?.id || u?.uid || u?.userId || '');
  const nowIso = () => new Date().toISOString();
  const newId = (p: string) => `${p}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  function addLog(row: any) {
    const entry = { id: newId('dlv'), at: nowIso(), ...row };
    logs.unshift(entry);
    if (logs.length > 5000) logs.length = 5000;
    insertDeliveryLogSqlite(entry);
  }
  const saveLogs = () => writeJson(P.logs, logs);
  const savePushSubs = () => writeJson(P.pushSubs, pushSubs);
  const saveFcmTokens = () => writeJson(P.fcmTokens, fcmTokens);
  const saveCampaigns = () => {
    if (campaigns.length > 400) campaigns.length = 400;
    writeJson(P.campaigns, campaigns);
  };
  const saveGoldAlertConfig = () => {
    if (goldAlertConfig.runHistory.length > 100) goldAlertConfig.runHistory.length = 100;
    writeJson(P.goldAlertConfig, goldAlertConfig);
  };
  const saveNotifiedArticles = () => writeJson(P.notifiedArticles, notifiedArticles);

  // Sliding-window rate limiter to protect notification endpoints
  const rateBuckets = new Map<string, number[]>();
  function rateLimitMiddleware(bucketKeyPrefix: string, maxRequests: number, windowMs: number) {
    return (req: Request, res: Response, next: NextFunction) => {
      const uid = String((req as any).user?.userId || (req as any).user?.id || req.ip || 'anon');
      const key = `${bucketKeyPrefix}:${uid}`;
      const now = Date.now();
      const hits = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
      if (hits.length >= maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000));
        return res.status(429).json({
          success: false,
          error: 'rate_limit_exceeded',
          retryAfterSeconds: retryAfterSec,
        });
      }
      hits.push(now);
      rateBuckets.set(key, hits);
      next();
    };
  }

  // ------------------------------ Helper: Subscription Upsert ------------------------------
  function upsertBrowserSubscription(uid: string, sub: any, ua?: string): PushSubscriptionRecord | null {
    const endpoint = sub?.endpoint;
    const keys = sub?.keys;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return null;
    }

    let record = pushSubs.find((s) => s.endpoint === endpoint);
    if (record) {
      record.uid = uid;
      record.keys = { p256dh: keys.p256dh, auth: keys.auth };
      record.userAgent = ua || record.userAgent || 'Browser';
      record.status = 'active';
      record.updatedAt = nowIso();
    } else {
      record = {
        id: newId('wsub'),
        uid,
        endpoint,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
        userAgent: ua || 'Browser',
        status: 'active',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      pushSubs.unshift(record);
    }
    savePushSubs();

    // Auto-enable channels.web_push = true unless explicitly false
    const cur = prefs[uid] || { types: {}, channels: {} };
    if (!cur.channels) cur.channels = {};
    if (cur.channels.web_push !== false) {
      cur.channels.web_push = true;
      cur.updatedAt = nowIso();
      prefs[uid] = cur;
      writeJson(P.prefs, prefs);
    }

    return record;
  }

  const allowLiveExternalDigest =
    process.env.ALLOW_LIVE_PUSH_DIGEST === 'true' && process.env.NODE_ENV === 'production';
  const DIGEST_INTERVAL_MS = 45 * 60_000;
  let lastDigestRunAt: string | null = null;
  let lastDigestMode: 'dry_run' | 'live' = allowLiveExternalDigest ? 'live' : 'dry_run';

  // ------------------------------ Readiness ------------------------------
  function readiness() {
    const fcmCreds = !!(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.FCM_SERVER_KEY
    );

    // Count all active subscriptions with valid endpoints
    const activeStoredSubs = pushSubs.filter((s) => s.status === 'active' && s.endpoint);
    const legacySubs = (deps.getPushSubscribers?.() || []).filter(
      (s: any) => s?.subscription?.endpoint && s.status !== 'unsubscribed'
    );
    const subscribersWithEndpoint = activeStoredSubs.length + legacySubs.length;

    const activeFcm = fcmTokens.filter((t) => t.status === 'active' && t.token);
    const deviceConfirmedCount = logs.filter(
      (l) => (l.channel === 'web_push' || l.channel === 'mobile_push') && l.deviceConfirmed === true
    ).length;

    return {
      success: true,
      status: 'ready',
      inApp: { ready: true },
      webPush: {
        ready: true, // Pure-Node RFC 8291 sender with atomic VAPID keypair is always ready
        keySource: vapidKeys.source,
        vapidPublicKey: vapidKeys.publicKeyB64Url,
        subscribersWithEndpoint,
        pushDeliveredCount,
        externalPushVerifiedCount,
        deviceConfirmedCount,
      },
      fcm: {
        ready: fcmCreds,
        credentialsConfigured: fcmCreds,
        registeredDevicesCount: activeFcm.length,
      },
      channels: {
        in_app: { ready: true },
        web_push: {
          ready: true,
          keySource: vapidKeys.source,
          activeSubscriptions: subscribersWithEndpoint,
        },
        mobile_push: {
          ready: fcmCreds,
          activeDevices: activeFcm.length,
        },
      },
      digestScheduler: {
        enabled: goldAlertConfig.enabled,
        intervalMinutes: goldAlertConfig.intervalMinutes,
        dryRunLocalGate: !allowLiveExternalDigest,
        lastDigestRunAt,
        lastDigestMode,
        lastSuccessfulGoldUpdateAt: goldAlertConfig.lastSuccessfulGoldUpdateAt,
        lastAlertSentAt: goldAlertConfig.lastAlertSentAt,
        lastRunStatus: goldAlertConfig.lastRunStatus,
        lastSkipReason: goldAlertConfig.lastSkipReason,
      },
      subscribersWithEndpoint,
      pushDeliveredCount,
      externalPushVerifiedCount,
      deviceConfirmedCount,
      totalSubscriberRecords: pushSubs.length + (deps.getPushSubscribers?.() || []).length,
      noteAr:
        externalPushVerifiedCount > 0
          ? `تم إرسال ${externalPushVerifiedCount} إشعار Push خارجي عبر مزودات الدفع السحابية (التأكيد الفعلي على الجهاز: ${deviceConfirmedCount}).`
          : 'تشفير Web Push (RFC 8291 + VAPID ES256) والإشعارات الداخلية مفعّلان على الخادم؛ يتطلب الإرسال الفعلي للهاتف إضافة FIREBASE_SERVICE_ACCOUNT_JSON وتسجيل جهاز فعلي.',
    };
  }

  // ------------------------------ Preferences & Global Type Toggles ------------------------------
  const CORE_MARKETING_TYPES = new Set<HubType>([
    'GOLD_PRICE_45M_ALERT',
    'SIGNAL_NEW',
    'ARTICLE_PUBLISHED',
    'SYSTEM_ANNOUNCEMENT',
    'APP_UPDATE',
  ]);
  const SECONDARY_SIGNAL_TYPES = new Set<HubType>([
    'SIGNAL_ACTIVE',
    'SIGNAL_TP1',
    'SIGNAL_TP2',
    'SIGNAL_TP3',
    'SIGNAL_SL',
    'SIGNAL_EXPIRED',
    'SIGNAL_CANCELLED',
    'SIGNAL_CLOSED',
  ]);

  function isTypeEnabledByAdmin(type: HubType, source?: string): boolean {
    const meta = TYPE_MAP.get(type);
    if (meta?.mandatory) return true;
    if (
      source === 'admin_self_test' ||
      source === 'admin_manual_campaign' ||
      source === 'admin_breaking_push' ||
      source === 'admin_breaking_scheduled'
    ) {
      return true;
    }
    const et = goldAlertConfig.enabledTypes;
    if (type === 'GOLD_PRICE_45M_ALERT') {
      return goldAlertConfig.enabled !== false && et?.GOLD_PRICE_45M_ALERT !== false;
    }
    if (type === 'SIGNAL_NEW') return et?.SIGNAL_NEW !== false;
    if (type === 'ARTICLE_PUBLISHED') return et?.ARTICLE_PUBLISHED !== false;
    if (type === 'SYSTEM_ANNOUNCEMENT') return et?.SYSTEM_ANNOUNCEMENT !== false;
    if (SECONDARY_SIGNAL_TYPES.has(type)) return et?.SIGNAL_UPDATES !== false;
    return true;
  }

  function resolvedPrefs(uid: string) {
    const p = prefs[uid] || {};
    const hasActiveFcm = fcmTokens.some((t) => t.uid === uid && t.status === 'active' && Boolean(t.token));
    const hasActiveWebPush = pushSubs.some((s) => s.uid === uid && s.status === 'active' && Boolean(s.endpoint));
    const hasActiveDevicePush = hasActiveFcm || hasActiveWebPush;

    const types: Record<string, { enabled: boolean; explicit: boolean }> = {};
    for (const m of HUB_TYPES) {
      const explicit = typeof p.types?.[m.type] === 'boolean';
      let enabled = explicit
        ? p.types[m.type]
        : hasActiveDevicePush && CORE_MARKETING_TYPES.has(m.type)
        ? true
        : m.defaultOptIn;
      if (m.mandatory) enabled = true;
      types[m.type] = { enabled, explicit };
    }
    const channels = {
      in_app: p.channels?.in_app !== false,
      web_push: p.channels?.web_push === false ? false : Boolean(p.channels?.web_push === true || hasActiveWebPush),
      mobile_push: p.channels?.mobile_push === false ? false : Boolean(p.channels?.mobile_push === true || hasActiveFcm),
    };
    const quietHours = {
      enabled: Boolean(p.quietHours?.enabled),
      startHour: Number.isFinite(Number(p.quietHours?.startHour))
        ? Math.min(23, Math.max(0, Math.floor(Number(p.quietHours.startHour))))
        : 23,
      endHour: Number.isFinite(Number(p.quietHours?.endHour))
        ? Math.min(23, Math.max(0, Math.floor(Number(p.quietHours.endHour))))
        : 7,
    };
    return { types, channels, quietHours, updatedAt: p.updatedAt || null };
  }

  function isWithinQuietHours(uid: string, nowDate = new Date()): boolean {
    const qh = resolvedPrefs(uid).quietHours;
    if (!qh.enabled) return false;
    // Evaluate Cairo local hour (UTC+2)
    const cairoHour = (nowDate.getUTCHours() + 2) % 24;
    if (qh.startHour === qh.endHour) return false;
    if (qh.startHour < qh.endHour) {
      return cairoHour >= qh.startHour && cairoHour < qh.endHour;
    }
    return cairoHour >= qh.startHour || cairoHour < qh.endHour;
  }

  function isOptedIn(uid: string, type: HubType): boolean {
    return resolvedPrefs(uid).types[type]?.enabled === true;
  }

  // ------------------------------ Audience ------------------------------
  function tierOf(u: any): string {
    const plan = String(u?.membershipPlan || u?.plan || '').toLowerCase();
    if (plan.includes('royal') || plan.includes('ملكية')) return 'royal';
    if (plan.includes('vip')) return 'vip';
    if (plan.includes('gold') || plan.includes('pro') || plan.includes('ذهبية')) return 'gold';
    return 'free';
  }

  function tierAllowed(u: any, allowed?: string[]): boolean {
    if (!allowed || !allowed.length || allowed.map((x) => String(x).toLowerCase()).includes('all')) return true;
    const a = allowed.map((x) => String(x).toLowerCase());
    const t = tierOf(u);
    if (a.includes('free')) return true;
    if (a.includes('gold') && ['gold', 'vip', 'royal'].includes(t)) return true;
    if (a.includes('vip') && ['vip', 'royal'].includes(t)) return true;
    if (a.includes('royal') && t === 'royal') return true;
    return false;
  }

  function resolveRecipients(aud: Audience, uids: string[] | undefined, memberships?: string[]): any[] {
    const users = (deps.usersStoreGetter?.() || []).filter((u) => {
      const st = String(u?.status || 'active').toLowerCase();
      return uidOf(u) && st !== 'suspended' && st !== 'banned' && st !== 'deleted';
    });
    const knownUids = new Set(users.map((u) => uidOf(u)));
    const anonPushUsers: any[] = [];
    const seenAnon = new Set<string>();
    for (const t of fcmTokens) {
      if (t.status === 'active' && t.uid && !knownUids.has(t.uid) && !seenAnon.has(t.uid)) {
        seenAnon.add(t.uid);
        anonPushUsers.push({ id: t.uid, uid: t.uid, membershipPlan: 'Free', status: 'active', isAnonymousDevice: true });
      }
    }
    for (const s of pushSubs) {
      if (s.status === 'active' && s.uid && !knownUids.has(s.uid) && !seenAnon.has(s.uid)) {
        seenAnon.add(s.uid);
        anonPushUsers.push({ id: s.uid, uid: s.uid, membershipPlan: 'Free', status: 'active', isAnonymousDevice: true });
      }
    }

    let out: any[];
    switch (aud) {
      case 'custom_uids': {
        const set = new Set((uids || []).map(String));
        out = [...users, ...anonPushUsers].filter((u) => set.has(uidOf(u)));
        break;
      }
      case 'subscribers':
        out = users.filter((u) => tierOf(u) !== 'free' || String(u?.subscriptionStatus || '').toLowerCase() === 'active');
        break;
      case 'tier_gold':
        out = users.filter((u) => ['gold', 'vip'].includes(tierOf(u)));
        break;
      case 'tier_royal':
        out = users.filter((u) => tierOf(u) === 'royal');
        break;
      case 'free_users':
        out = [...users.filter((u) => tierOf(u) === 'free'), ...anonPushUsers];
        break;
      case 'active_signals':
        out = [...users, ...anonPushUsers].filter((u) => HUB_TYPES.some((m) => m.category === 'signals' && isOptedIn(uidOf(u), m.type)));
        break;
      default:
        out = [...users, ...anonPushUsers];
    }
    return out.filter((u) => tierAllowed(u, memberships));
  }

  // ------------------------------ Delivery ------------------------------
  // In-memory inbox append + SQLite WAL write (batched JSON flush avoids O(N²) full-file rewrites during campaigns!)
  function deliverInApp(uid: string, item: any, deferJsonFlush = false): boolean {
    const list = (inbox[uid] = inbox[uid] || []);
    if (item.dedupeKey && list.some((x) => x.dedupeKey === item.dedupeKey)) return true;
    list.unshift(item);
    if (list.length > 100) list.length = 100;
    insertInboxItemSqlite(uid, item);
    if (deferJsonFlush) return true;
    return writeJson(P.inbox, inbox);
  }

  async function deliverWebPush(
    uid: string,
    item: any
  ): Promise<{ ok: boolean; permanent?: boolean; reason?: string; externalEndpoint?: boolean; invalidTokensCleaned?: number }> {
    // 1. Gather all active subscriptions for uid
    const matchingStored = pushSubs.filter((s) => s.uid === uid && s.status === 'active' && s.endpoint);
    const matchingLegacy = ((deps.getPushSubscribers?.() || []) as any[])
      .filter((s) => (s.userId === uid || s.uid === uid) && s?.subscription?.endpoint && s.status !== 'unsubscribed')
      .map((s) => ({
        endpoint: s.subscription.endpoint,
        keys: s.subscription.keys,
        legacyRef: s,
      }));

    if (!matchingStored.length && !matchingLegacy.length) {
      return { ok: false, permanent: true, reason: 'no_browser_subscription' };
    }

    let anyDelivered = false;
    let anyExternal = false;
    let anyRetry = false;
    let invalidTokensCleaned = 0;
    let lastReason = '';

    const safeWebLink = attachArticlePushTrackingParams(
      sanitizeNotificationDestination(
        item.link || (String(item.type || '').startsWith('SIGNAL_') ? '/signals' : DEFAULT_NOTIFICATION_DESTINATION)
      ),
      item.campaignId
    );
    const payload = {
      title: item.title,
      body: typeof item.body === 'string' ? item.body : '',
      link: safeWebLink,
      destination: safeWebLink,
      route: safeWebLink,
      type: item.type,
      id: item.id,
      notificationId: item.id,
      ...(item.data?.standalone ? { standalone: true } : {}),
      ...(item.campaignId ? { campaignId: item.campaignId } : {}),
      ...(item.image ? { image: item.image } : {}),
    };

    // Deliver to stored subscriptions
    for (const sub of matchingStored) {
      const res = await sendEncryptedWebPush(
        { endpoint: sub.endpoint, keys: sub.keys },
        payload,
        vapidKeys
      );
      if (res.ok) {
        anyDelivered = true;
        pushDeliveredCount++;
        if (!isLoopbackEndpoint(sub.endpoint)) {
          externalPushVerifiedCount++;
          anyExternal = true;
        }
      } else if (res.permanent) {
        sub.status = 'expired';
        sub.updatedAt = nowIso();
        savePushSubs();
        invalidTokensCleaned++;
        lastReason = res.reason || 'subscription_expired';
      } else {
        anyRetry = true;
        lastReason = res.reason || 'push_http_error';
      }
    }

    // Deliver to legacy subscriptions if present
    for (const leg of matchingLegacy) {
      const res = await sendEncryptedWebPush(
        { endpoint: leg.endpoint, keys: leg.keys },
        payload,
        vapidKeys
      );
      if (res.ok) {
        anyDelivered = true;
        pushDeliveredCount++;
        if (!isLoopbackEndpoint(leg.endpoint)) {
          externalPushVerifiedCount++;
          anyExternal = true;
        }
      } else if (res.permanent) {
        leg.legacyRef.status = 'unsubscribed';
        lastReason = res.reason || 'subscription_expired';
      } else {
        anyRetry = true;
        lastReason = res.reason || 'push_http_error';
      }
    }

    if (anyDelivered) return { ok: true, externalEndpoint: anyExternal, invalidTokensCleaned };
    if (anyRetry) return { ok: false, permanent: false, reason: lastReason, invalidTokensCleaned };
    return { ok: false, permanent: true, reason: lastReason || 'subscription_expired', invalidTokensCleaned };
  }

  async function deliverMobilePush(
    uid: string,
    item: any
  ): Promise<{
    ok: boolean;
    permanent?: boolean;
    reason?: string;
    externalEndpoint?: boolean;
    httpStatus?: number;
    providerMessageId?: string;
    errorCode?: string;
    errorMessage?: string;
    invalidTokensCleaned?: number;
  }> {
    const matchingTokens = fcmTokens.filter((t) => t.uid === uid && t.status === 'active' && t.token);
    if (!matchingTokens.length) {
      return { ok: false, permanent: true, reason: 'no_device_token' };
    }

    const safeWebLink = attachArticlePushTrackingParams(
      sanitizeNotificationDestination(
        item.link || (String(item.type || '').startsWith('SIGNAL_') ? '/signals' : DEFAULT_NOTIFICATION_DESTINATION)
      ),
      item.campaignId
    );
    const payload = {
      title: item.title,
      body: typeof item.body === 'string' ? item.body : '',
      link: safeWebLink,
      destination: safeWebLink,
      route: safeWebLink,
      type: item.type,
      id: item.id,
      notificationId: item.id,
      ...(item.data?.standalone ? { standalone: true } : {}),
      ...(item.campaignId ? { campaignId: item.campaignId } : {}),
      ...(item.image ? { image: item.image } : {}),
    };

    let anyDelivered = false;
    let anyRetry = false;
    let tokensMutated = false;
    let invalidTokensCleaned = 0;
    let lastReason = '';
    let lastHttpStatus: number | undefined;
    let lastErrorCode: string | undefined;
    let lastErrorMessage: string | undefined;
    let lastProviderMessageId: string | undefined;
    const deliveryRecords: Array<any> = [];

    for (const tok of matchingTokens) {
      const res = await sendFcmMobilePush(tok, payload);
      if (res.ok) {
        anyDelivered = true;
        pushDeliveredCount++;
        externalPushVerifiedCount++;
        lastProviderMessageId = res.providerMessageId;
        deliveryRecords.push({
          id: newId('ndd'),
          campaignId: item.campaignId || null,
          dispatchId: item.dispatchId || null,
          notificationId: item.id,
          uid,
          channel: 'mobile_push',
          deviceTokenId: tok.id,
          status: 'sent',
          attempts: 1,
          permanent: false,
          httpStatus: res.httpStatus || 200,
          providerMessageId: res.providerMessageId || null,
        });
      } else if (res.permanent) {
        // Strictly unregister ONLY when FCM explicitly confirms the token itself is dead/invalid/mismatched
        // (NEVER unregister valid user tokens on IAM 403 PERMISSION_DENIED or missing credentials!)
        if (res.invalidToken) {
          tok.status = 'unregistered';
          tok.updatedAt = nowIso();
          tokensMutated = true;
          invalidTokensCleaned++;
          upsertFcmTokenSqlite({
            ...tok,
            lastErrorCode: res.errorCode,
            lastErrorMessage: res.errorMessage,
          });
        }
        lastReason = res.reason || 'device_unregistered';
        lastHttpStatus = res.httpStatus;
        lastErrorCode = res.errorCode;
        lastErrorMessage = res.errorMessage;
        deliveryRecords.push({
          id: newId('ndd'),
          campaignId: item.campaignId || null,
          dispatchId: item.dispatchId || null,
          notificationId: item.id,
          uid,
          channel: 'mobile_push',
          deviceTokenId: tok.id,
          status: 'failed',
          attempts: 1,
          permanent: true,
          httpStatus: res.httpStatus ?? null,
          providerErrorCode: res.errorCode || res.reason || null,
          providerErrorMessage: res.errorMessage || null,
        });
      } else {
        anyRetry = true;
        lastReason = res.reason || 'fcm_error';
        lastHttpStatus = res.httpStatus;
        lastErrorCode = res.errorCode;
        lastErrorMessage = res.errorMessage;
        deliveryRecords.push({
          id: newId('ndd'),
          campaignId: item.campaignId || null,
          dispatchId: item.dispatchId || null,
          notificationId: item.id,
          uid,
          channel: 'mobile_push',
          deviceTokenId: tok.id,
          status: 'retry_scheduled',
          attempts: 1,
          permanent: false,
          httpStatus: res.httpStatus ?? null,
          providerErrorCode: res.errorCode || res.reason || null,
          providerErrorMessage: res.errorMessage || null,
        });
      }
    }

    if (deliveryRecords.length > 0) {
      insertDeviceDeliveriesBatchSqlite(deliveryRecords);
    }
    if (tokensMutated) {
      saveFcmTokens();
    }

    if (anyDelivered) {
      return {
        ok: true,
        externalEndpoint: true,
        httpStatus: 200,
        providerMessageId: lastProviderMessageId,
        invalidTokensCleaned,
      };
    }
    if (anyRetry) {
      return {
        ok: false,
        permanent: false,
        reason: lastReason,
        httpStatus: lastHttpStatus,
        errorCode: lastErrorCode,
        errorMessage: lastErrorMessage,
        invalidTokensCleaned,
      };
    }
    return {
      ok: false,
      permanent: true,
      reason: lastReason || 'fcm_credentials_not_configured',
      httpStatus: lastHttpStatus,
      errorCode: lastErrorCode,
      errorMessage: lastErrorMessage,
      invalidTokensCleaned,
    };
  }

  async function deliverOne(
    uid: string,
    channel: Channel,
    item: any,
    attempt: number,
    dispatchId: string,
    deferInboxFlush = false
  ): Promise<{
    outcome: 'delivered' | 'sent' | 'retry' | 'failed' | 'skipped';
    reason?: string;
    permanent?: boolean;
    httpStatus?: number;
    providerMessageId?: string;
    providerErrorCode?: string;
    providerErrorMessage?: string;
    invalidTokensCleaned?: number;
  }> {
    let ok = false;
    let permanent = false;
    let reason = '';
    let externalEndpoint = false;
    let httpStatus: number | undefined;
    let providerMessageId: string | undefined;
    let providerErrorCode: string | undefined;
    let providerErrorMessage: string | undefined;
    let invalidTokensCleaned = 0;
    const queuedAt = nowIso();
    const sentAt = nowIso();

    if (channel === 'in_app') {
      ok = deliverInApp(uid, item, deferInboxFlush);
      if (!ok) reason = 'inbox_write_failed';
    } else if (channel === 'web_push') {
      const r = await deliverWebPush(uid, item);
      ok = r.ok;
      permanent = !!r.permanent;
      reason = r.reason || '';
      externalEndpoint = !!r.externalEndpoint;
      invalidTokensCleaned = Number(r.invalidTokensCleaned || 0);
    } else if (channel === 'mobile_push') {
      const r = await deliverMobilePush(uid, item);
      ok = r.ok;
      permanent = !!r.permanent;
      reason = r.reason || '';
      externalEndpoint = !!r.externalEndpoint;
      httpStatus = r.httpStatus;
      providerMessageId = r.providerMessageId;
      providerErrorCode = r.errorCode;
      providerErrorMessage = r.errorMessage;
      invalidTokensCleaned = Number(r.invalidTokensCleaned || 0);
    }

    if (ok) {
      const isInbox = channel === 'in_app';
      const status = isInbox ? 'delivered' : 'sent';
      addLog({
        dispatchId,
        campaignId: item.campaignId || null,
        notificationId: item.id,
        type: item.type,
        uid,
        channel,
        lifecycle: isInbox ? ['accepted', 'delivered'] : ['accepted', 'sent'],
        deliveryStage: status,
        providerAccepted: true,
        deviceConfirmed: isInbox,
        queuedAt,
        sentAt,
        status,
        httpStatus,
        providerMessageId,
        failureReason: null,
        attempt,
        ...(externalEndpoint ? { externalEndpoint: true } : {}),
      });
      return { outcome: isInbox ? 'delivered' : 'sent', httpStatus, providerMessageId, invalidTokensCleaned };
    }
    if (permanent) {
      addLog({
        dispatchId,
        campaignId: item.campaignId || null,
        notificationId: item.id,
        type: item.type,
        uid,
        channel,
        lifecycle: ['accepted', 'failed'],
        deliveryStage: 'failed',
        queuedAt,
        sentAt: null,
        status: 'failed',
        httpStatus,
        providerErrorCode,
        providerErrorMessage,
        reason,
        failureReason: providerErrorMessage || reason || 'permanent_delivery_failure',
        attempt,
      });
      return {
        outcome: 'skipped',
        reason: reason || 'permanent_delivery_failure',
        permanent: true,
        httpStatus,
        providerErrorCode,
        providerErrorMessage,
        invalidTokensCleaned,
      };
    }
    if (attempt < MAX_ATTEMPTS) {
      queue.push({
        id: newId('q'),
        kind: 'retry',
        uid,
        channel,
        item,
        attempt: attempt + 1,
        dispatchId,
        campaignId: item.campaignId || null,
        runAt: new Date(Date.now() + BACKOFF_MIN[Math.min(attempt - 1, BACKOFF_MIN.length - 1)] * 60_000).toISOString(),
      });
      addLog({
        dispatchId,
        campaignId: item.campaignId || null,
        notificationId: item.id,
        type: item.type,
        uid,
        channel,
        lifecycle: ['accepted', 'sent', 'retry_scheduled'],
        deliveryStage: 'failed',
        queuedAt,
        sentAt,
        status: 'retry_scheduled',
        httpStatus,
        providerErrorCode,
        providerErrorMessage,
        reason,
        failureReason: providerErrorMessage || reason || 'transient_retry_scheduled',
        attempt,
      });
      return {
        outcome: 'retry',
        reason: reason || 'transient_retry_scheduled',
        permanent: false,
        httpStatus,
        providerErrorCode,
        providerErrorMessage,
        invalidTokensCleaned,
      };
    }
    addLog({
      dispatchId,
      campaignId: item.campaignId || null,
      notificationId: item.id,
      type: item.type,
      uid,
      channel,
      lifecycle: ['accepted', 'sent', 'failed'],
      deliveryStage: 'failed',
      queuedAt,
      sentAt,
      status: 'failed',
      httpStatus,
      providerErrorCode,
      providerErrorMessage,
      reason,
      failureReason: providerErrorMessage || reason || 'max_attempts_exhausted',
      attempt,
    });
    return {
      outcome: 'failed',
      reason: reason || 'max_attempts_exhausted',
      permanent: false,
      httpStatus,
      providerErrorCode,
      providerErrorMessage,
      invalidTokensCleaned,
    };
  }

  function finalizeCampaignStatus(c: NotificationCampaignRecord): NotificationCampaignRecord['status'] {
    const pushSent = Number(c.counts.sent || 0);
    const inAppDelivered = Number(c.counts.inAppDelivered ?? c.counts.delivered ?? 0);
    const failed = Number(c.counts.failed || 0);
    const hasAnySuccess = pushSent > 0 || inAppDelivered > 0;
    // Honest status rules: NEVER report 'Sent' when zero notifications were accepted/delivered!
    if (!hasAnySuccess && failed === 0) return 'NoRecipients';
    if (failed > 0 && !hasAnySuccess) return 'Failed';
    const requestedExternalPush = c.channels.includes('mobile_push') || c.channels.includes('web_push');
    if (requestedExternalPush && failed > 0 && pushSent === 0) {
      // If external push completely failed even though in_app wrote locally, surface Partial/Failed honestly
      return inAppDelivered > 0 ? 'Partial' : 'Failed';
    }
    if (failed > 0 && hasAnySuccess) return 'Partial';
    return 'Sent';
  }

  async function dispatch(msg: HubMessage): Promise<any> {
    const meta = TYPE_MAP.get(msg.type);
    if (!meta) return { success: false, error: 'unknown_type' };
    const cleanTitle = String(msg.title || '').trim();
    const cleanBody = typeof msg.body === 'string' ? msg.body.trim() : '';
    if (!cleanTitle) return { success: false, error: 'title_required' };
    if (!cleanBody && !msg.allowEmptyBody) return { success: false, error: 'title_and_body_required' };
    msg = { ...msg, title: cleanTitle, body: cleanBody };
    if (!isTypeEnabledByAdmin(msg.type, msg.source)) {
      return { success: true, skipped: true, reason: 'type_disabled_by_admin' };
    }
    const resolvedLink = msg.link
      ? sanitizeNotificationDestination(msg.link)
      : String(msg.type).startsWith('SIGNAL_')
      ? '/signals'
      : DEFAULT_NOTIFICATION_DESTINATION;
    msg = { ...msg, link: resolvedLink };
    const audience: Audience = AUDIENCES.includes(msg.audience as any) ? (msg.audience as Audience) : 'all';
    if (audience === 'custom_uids' && !(msg.uids && msg.uids.length)) return { success: false, error: 'uids_required_for_custom_uids' };

    const cleanImage = msg.image && /^https?:\/\/.+|^\//i.test(String(msg.image).trim()) ? String(msg.image).trim() : undefined;
    const selectedChannels: Channel[] =
      Array.isArray(msg.channels) && msg.channels.length > 0
        ? msg.channels.filter((c): c is Channel => c === 'in_app' || c === 'web_push' || c === 'mobile_push')
        : ['in_app', 'web_push', 'mobile_push'];

    // Scheduled campaign
    if (msg.scheduledAt && Date.parse(msg.scheduledAt) > Date.now() + 5_000) {
      const campaignId = msg.campaignId || newId('cmp');
      const runAtIso = new Date(msg.scheduledAt).toISOString();
      const q = {
        id: newId('q'),
        campaignId,
        kind: 'scheduled',
        msg: { ...msg, campaignId },
        runAt: runAtIso,
        repeat: msg.repeat || 'none',
      };
      queue.push(q);
      writeJson(P.queue, queue);
      const schedCampaign: NotificationCampaignRecord = {
        campaignId,
        dispatchId: null,
        source: msg.source || 'admin_scheduled',
        type: msg.type,
        title: msg.title,
        titleEn: msg.titleEn,
        body: msg.body,
        bodyEn: msg.bodyEn,
        image: cleanImage,
        link: resolvedLink,
        audience,
        channels: selectedChannels,
        status: 'Scheduled',
        counts: {
          targeted: 0,
          queued: 1,
          accepted: 0,
          sent: 0,
          inAppDelivered: 0,
          delivered: 0,
          deviceConfirmed: 0,
          failed: 0,
          excluded: 0,
          optedOut: 0,
          opened: 0,
        },
        succeededTargets: [],
        failedTargets: [],
        createdAt: nowIso(),
        completedAt: null,
        scheduledAt: runAtIso,
        createdBy: msg.createdBy || 'Admin',
      };
      campaigns.unshift(schedCampaign);
      saveCampaigns();
      upsertCampaignSqlite(schedCampaign);
      addLog({ campaignId, type: msg.type, kind: 'queued', status: 'scheduled', reason: `runAt ${q.runAt}`, audience });
      saveLogs();
      return { success: true, scheduled: true, campaignId, queueId: q.id, runAt: q.runAt, destination: resolvedLink };
    }

    // Dedupe
    const windowMin = msg.dedupeWindowMin ?? meta.dedupeWindowMin;
    const key =
      msg.dedupeKey ||
      crypto
        .createHash('sha1')
        .update(`${msg.type}|${msg.title}|${msg.body}|${audience}|${(msg.uids || []).join(',')}`)
        .digest('hex');
    const last = dedupe[key];
    if (last && Date.now() - last < windowMin * 60_000) {
      addLog({ type: msg.type, kind: 'dispatch', status: 'deduped', reason: `same key within ${windowMin}m`, audience, dedupeKey: key });
      saveLogs();
      return { success: true, deduped: true, recipients: 0 };
    }
    // Note: dedupe[key] is written AFTER delivery succeeds (prevents dedupe poisoning when 0 recipients or 100% failed!)

    const dispatchId = newId('dsp');
    const campaignId = msg.campaignId || newId('cmp');
    const existingScheduled = campaigns.find((c) => c.campaignId === campaignId);
    const campaign: NotificationCampaignRecord = existingScheduled || {
      campaignId,
      dispatchId,
      source: msg.source || 'admin_or_event',
      type: msg.type,
      title: msg.title,
      titleEn: msg.titleEn,
      body: msg.body,
      bodyEn: msg.bodyEn,
      image: cleanImage,
      link: resolvedLink,
      audience,
      channels: selectedChannels,
      status: 'Sending',
      counts: {
        targeted: 0,
        queued: 0,
        accepted: 0,
        sent: 0,
        inAppDelivered: 0,
        delivered: 0,
        deviceConfirmed: 0,
        failed: 0,
        excluded: 0,
        optedOut: 0,
        opened: 0,
      },
      succeededTargets: [],
      failedTargets: [],
      createdAt: nowIso(),
      completedAt: null,
      scheduledAt: null,
      createdBy: msg.createdBy || 'system',
    };
    campaign.dispatchId = dispatchId;
    campaign.status = 'Sending';
    if (!existingScheduled) campaigns.unshift(campaign);

    const recipients = resolveRecipients(audience, msg.uids, msg.signalMemberships);
    const counts = {
      targeted: recipients.length,
      queued: 0,
      optedOut: 0,
      accepted: 0,
      inAppDelivered: 0,
      sent: 0,
      delivered: 0, // Backwards-compatible summary (inAppDelivered + deviceConfirmed)
      deviceConfirmed: 0,
      retry: 0,
      failed: 0,
      skipped: 0,
      excluded: 0,
    };

    const allowedChannelFilter = new Set<Channel>(selectedChannels);
    let invalidTokensCleanedTotal = 0;
    let inboxTouched = false;

    // Build delivery tasks first, then dispatch external pushes using bounded concurrency (BATCH_CONCURRENCY = 25)
    // so campaigns to 1,500+ Android devices complete in seconds without blocking the site!
    const deliveryTasks: Array<{ uid: string; channel: Channel; userItem: any }> = [];

    for (const u of recipients) {
      const uid = uidOf(u);
      if (msg.excludeUids && msg.excludeUids.has(uid)) {
        counts.excluded++;
        continue;
      }
      if (!isOptedIn(uid, msg.type)) {
        counts.optedOut++;
        counts.excluded++;
        continue;
      }
      const ch = resolvedPrefs(uid).channels;
      const hasActiveFcmForUid = fcmTokens.some((t) => t.uid === uid && t.status === 'active' && Boolean(t.token));
      const hasActiveWebForUid = pushSubs.some((s) => s.uid === uid && s.status === 'active' && Boolean(s.endpoint));
      if (msg.requireActivePushForAudience) {
        const mode = msg.requireActivePushForAudience;
        const okApp = hasActiveFcmForUid && ch.mobile_push;
        const okWeb = hasActiveWebForUid && ch.web_push;
        const eligiblePush =
          mode === 'app_only' ? okApp : mode === 'web_only' ? okWeb : okApp || okWeb;
        if (!eligiblePush) {
          counts.excluded++;
          continue;
        }
      }
      const channels: Channel[] = [];
      if (!u?.isAnonymousDevice && ch.in_app && allowedChannelFilter.has('in_app')) channels.push('in_app');
      if (ch.web_push && allowedChannelFilter.has('web_push') && hasActiveWebForUid) channels.push('web_push');
      if (ch.mobile_push && allowedChannelFilter.has('mobile_push') && hasActiveFcmForUid) channels.push('mobile_push');
      if (channels.length === 0) {
        counts.excluded++;
        continue;
      }
      const inQuiet = !meta.mandatory && isWithinQuietHours(uid);
      const userItem = {
        id: newId('hn'),
        campaignId,
        dispatchId,
        type: msg.type,
        category: meta.category,
        title: msg.title,
        titleEn: msg.titleEn,
        body: msg.body,
        bodyEn: msg.bodyEn,
        image: cleanImage,
        link: resolvedLink,
        data: msg.data || {},
        dedupeKey: key,
        createdAt: nowIso(),
        read: false,
        uid,
      };
      for (const c of channels) {
        if (inQuiet && (c === 'web_push' || c === 'mobile_push')) {
          addLog({
            dispatchId,
            campaignId,
            notificationId: userItem.id,
            type: msg.type,
            uid,
            channel: c,
            lifecycle: ['queued'],
            deliveryStage: 'queued',
            status: 'queued',
            reason: 'quiet_hours_deferred',
            failureReason: null,
            attempt: 0,
          });
          counts.queued++;
          counts.skipped++;
          counts.excluded++;
          continue;
        }
        counts.accepted++;
        deliveryTasks.push({ uid, channel: c, userItem });
      }
    }

    const BATCH_CONCURRENCY = 25;
    let taskCursor = 0;
    const runWorker = async () => {
      while (taskCursor < deliveryTasks.length) {
        const idx = taskCursor++;
        const { uid, channel: c, userItem } = deliveryTasks[idx];
        const r = await deliverOne(uid, c, userItem, 1, dispatchId, true);
        if (c === 'in_app' && r.outcome === 'delivered') {
          inboxTouched = true;
        }
        invalidTokensCleanedTotal += Number(r.invalidTokensCleaned || 0);
        if (r.outcome === 'delivered') {
          counts.inAppDelivered++;
          counts.delivered++;
          campaign.succeededTargets.push({ uid, channel: c });
        } else if (r.outcome === 'sent') {
          counts.sent++;
          counts.delivered++;
          campaign.succeededTargets.push({ uid, channel: c, providerMessageId: r.providerMessageId });
        } else if (r.outcome === 'retry') {
          counts.retry++;
          counts.queued++;
          counts.failed++;
          campaign.failedTargets.push({
            uid,
            channel: c,
            reason: r.reason || 'transient_retry_scheduled',
            httpStatus: r.httpStatus,
            providerErrorCode: r.providerErrorCode,
            providerErrorMessage: r.providerErrorMessage,
            retries: 1,
            permanent: false,
          });
        } else if (r.outcome === 'failed') {
          counts.failed++;
          campaign.failedTargets.push({
            uid,
            channel: c,
            reason: r.reason || 'delivery_failed',
            httpStatus: r.httpStatus,
            providerErrorCode: r.providerErrorCode,
            providerErrorMessage: r.providerErrorMessage,
            retries: 1,
            permanent: false,
          });
        } else {
          counts.skipped++;
          const noEndpoint = r.reason === 'no_browser_subscription' || r.reason === 'no_device_token';
          if (!noEndpoint) {
            counts.failed++;
            campaign.failedTargets.push({
              uid,
              channel: c,
              reason: r.reason || 'permanent_failure',
              httpStatus: r.httpStatus,
              providerErrorCode: r.providerErrorCode,
              providerErrorMessage: r.providerErrorMessage,
              retries: 1,
              permanent: true,
            });
          } else {
            counts.excluded++;
          }
        }
      }
    };
    const workerCount = Math.min(BATCH_CONCURRENCY, Math.max(1, deliveryTasks.length));
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

    // Single batched inbox flush (eliminates O(N²) disk rewrite storm!)
    if (inboxTouched) {
      writeJson(P.inbox, inbox);
    }

    campaign.counts = {
      targeted: counts.targeted,
      queued: counts.queued,
      accepted: counts.accepted,
      sent: counts.sent,
      inAppDelivered: counts.inAppDelivered,
      delivered: counts.inAppDelivered,
      deviceConfirmed: 0,
      failed: counts.failed,
      excluded: counts.excluded,
      optedOut: counts.optedOut,
      opened: 0,
      invalidTokensCleaned: invalidTokensCleanedTotal,
    };
    campaign.status = finalizeCampaignStatus(campaign);
    campaign.completedAt = nowIso();
    saveCampaigns();
    upsertCampaignSqlite(campaign);

    // Record dedupe key ONLY when at least one notification succeeded (no dedupe poisoning on failed campaigns!)
    if (counts.sent > 0 || counts.inAppDelivered > 0) {
      dedupe[key] = Date.now();
      for (const k of Object.keys(dedupe)) if (Date.now() - dedupe[k] > 8 * 86_400_000) delete dedupe[k];
      writeJson(P.dedupe, dedupe);
    }

    if (msg.mirrorToGlobalFeed && deps.createSystemNotification && msg.type === 'SYSTEM_ANNOUNCEMENT') {
      try {
        deps.createSystemNotification({
          title: msg.title,
          body: msg.body,
          type: 'system',
          link: msg.link || DEFAULT_NOTIFICATION_DESTINATION,
          createdBy: msg.createdBy || 'Admin',
        });
      } catch (e) {
        console.error('[hub] mirror failed', e);
      }
    }

    addLog({
      dispatchId,
      campaignId,
      type: msg.type,
      kind: 'dispatch',
      status:
        campaign.status === 'Failed'
          ? 'failed'
          : campaign.status === 'NoRecipients'
          ? 'skipped'
          : 'completed',
      audience,
      createdBy: msg.createdBy || 'system',
      title: msg.title,
      counts: campaign.counts,
    });
    saveLogs();
    writeJson(P.queue, queue);
    const androidSucceeded = (campaign.succeededTargets || []).filter((t) => t.channel === 'mobile_push').length;
    const webPushSucceeded = (campaign.succeededTargets || []).filter((t) => t.channel === 'web_push').length;
    const permFailures = (campaign.failedTargets || []).filter(
      (f) =>
        f.httpStatus === 403 ||
        String(f.providerErrorCode || '').toUpperCase() === 'PERMISSION_DENIED' ||
        /cloudmessaging\.messages\.create/i.test(String(f.providerErrorMessage || f.reason || ''))
    );
    const permissionDeniedCount = permFailures.length;
    const firstErr = (campaign.failedTargets || [])[0];
    const fcmErrorSummary = firstErr
      ? {
          httpStatus: firstErr.httpStatus ?? null,
          errorCode: firstErr.providerErrorCode || firstErr.reason || 'delivery_failed',
          errorMessage: firstErr.providerErrorMessage || firstErr.reason || 'فشل إرسال الإشعار.',
          permissionDenied: permissionDeniedCount > 0,
        }
      : null;
    const deliverySucceeded = campaign.status === 'Sent' || campaign.status === 'Partial';

    return {
      success: true,
      deliverySucceeded,
      dispatchId,
      campaignId,
      campaignStatus: campaign.status,
      destination: resolvedLink,
      audience,
      ...counts,
      androidSucceeded,
      webPushSucceeded,
      permissionDenied: permissionDeniedCount > 0,
      permissionDeniedCount,
      fcmErrorSummary,
      invalidTokensCleaned: invalidTokensCleanedTotal,
      honestLifecycle: {
        status: campaign.status,
        queued: counts.queued,
        accepted: counts.accepted,
        sentToProvider: counts.sent,
        androidSucceeded,
        webPushSucceeded,
        inAppDelivered: counts.inAppDelivered,
        deviceConfirmed: 0,
        opened: 0,
        failed: counts.failed,
        optedOut: counts.optedOut,
        excluded: counts.excluded,
        permissionDeniedCount,
        invalidTokensCleaned: invalidTokensCleanedTotal,
      },
    };
  }

  function dispatchSignalEvent(evt: {
    type: string;
    signal: any;
    titleAr: string;
    bodyAr: string;
    link?: string;
    freeGrowthOpenAccess?: boolean;
  }) {
    if (!TYPE_MAP.has(evt.type as HubType)) return Promise.resolve({ success: false, error: 'unknown_type' });
    if (evt.type === 'SIGNAL_NEW' && evt.signal?.expiresAt) {
      const expMs = Date.parse(String(evt.signal.expiresAt));
      if (Number.isFinite(expMs) && expMs <= Date.now()) {
        return Promise.resolve({ success: false, skipped: true, reason: 'signal_already_expired' });
      }
    }
    const deepLink =
      evt.link ||
      (evt.signal?.id ? `/signals?signal=${encodeURIComponent(String(evt.signal.id))}` : '/signals');

    return dispatch({
      type: evt.type as HubType,
      title: evt.titleAr,
      body: evt.bodyAr,
      link: deepLink,
      audience: 'all', // opt-in filter decides; only users who enabled SIGNAL_* receive it
      dedupeKey: `${evt.type}:${evt.signal?.id}`,
      signalMemberships: evt.freeGrowthOpenAccess ? ['all'] : evt.signal?.allowedMemberships,
      createdBy: 'auto-signals-engine',
      source: 'trading_signal_event',
      data: {
        signalId: evt.signal?.id,
        asset: evt.signal?.asset,
        tradingStyle: evt.signal?.tradingStyle || null,
        direction: evt.signal?.type || null,
        timeframe: evt.signal?.timeframe || null,
        link: deepLink,
        ...(evt.freeGrowthOpenAccess && evt.signal?.entryPrice !== undefined
          ? { entryPrice: evt.signal.entryPrice }
          : {}),
      },
    });
  }

  // ------------------------------ Automatic & Manual Article Notification Engine ------------------------------
  function stripHtmlForSummary(raw: string): string {
    return String(raw || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function resolveArticleLink(article: { slug: string; kind?: string }): string {
    const slug = String(article.slug || '').trim().replace(/^\/+/, '');
    return article.kind === 'encyclopedia' ? `/encyclopedia/${slug}` : `/news/${slug}`;
  }

  function getArticleLedgerEntry(artId?: string, slug?: string) {
    if (artId && notifiedArticles[artId]) return notifiedArticles[artId];
    if (slug) {
      return Object.values(notifiedArticles).find((x) => x.slug === slug) || null;
    }
    return null;
  }

  function getAlreadyNotifiedUidsForArticle(artId?: string, slug?: string, link?: string): Set<string> {
    const set = new Set<string>();
    const ledgerEntry = getArticleLedgerEntry(artId, slug);
    if (ledgerEntry && Array.isArray(ledgerEntry.notifiedUids)) {
      for (const u of ledgerEntry.notifiedUids) {
        if (u) set.add(String(u));
      }
    }
    const cleanSlug = String(slug || '').trim();
    const cleanLink = String(link || (cleanSlug ? `/news/${cleanSlug}` : '')).trim();
    for (const c of campaigns) {
      const sameLink = Boolean(cleanLink && c.link === cleanLink);
      const sameSlug = Boolean(cleanSlug && c.link && (c.link === `/news/${cleanSlug}` || c.link === `/encyclopedia/${cleanSlug}`));
      if (!sameLink && !sameSlug) continue;
      for (const t of c.succeededTargets || []) {
        if (t?.uid) set.add(String(t.uid));
      }
    }
    return set;
  }

  function estimateArticleRecipients(
    article: { id?: string; slug: string; kind?: string },
    audienceMode: ArticleAudienceMode = 'both'
  ) {
    const link = resolveArticleLink(article);
    const alreadySet = getAlreadyNotifiedUidsForArticle(article.id, article.slug, link);
    const recipients = resolveRecipients('all', undefined);

    let eligibleAndroidDevices = 0;
    let eligibleWebPushSubscribers = 0;
    let eligibleInAppUsers = 0;
    let expectedRecipients = 0;
    let alreadyNotifiedSkipped = 0;
    let optedOutSkipped = 0;
    let noPushSubscriptionSkipped = 0;

    for (const u of recipients) {
      const uid = uidOf(u);
      const hasActiveFcm = fcmTokens.some((t) => t.uid === uid && t.status === 'active' && Boolean(t.token));
      const hasActiveWeb = pushSubs.some((s) => s.uid === uid && s.status === 'active' && Boolean(s.endpoint));
      const p = resolvedPrefs(uid);
      const okApp = hasActiveFcm && p.channels.mobile_push;
      const okWeb = hasActiveWeb && p.channels.web_push;
      const matchesAudience =
        audienceMode === 'app_only' ? okApp : audienceMode === 'web_only' ? okWeb : okApp || okWeb;

      if (!matchesAudience) {
        noPushSubscriptionSkipped++;
        continue;
      }
      if (!isOptedIn(uid, 'ARTICLE_PUBLISHED')) {
        optedOutSkipped++;
        continue;
      }
      if (alreadySet.has(uid)) {
        alreadyNotifiedSkipped++;
        continue;
      }
      expectedRecipients++;
      if (okApp && (audienceMode === 'both' || audienceMode === 'app_only')) eligibleAndroidDevices++;
      if (okWeb && (audienceMode === 'both' || audienceMode === 'web_only')) eligibleWebPushSubscribers++;
      if (!u?.isAnonymousDevice && p.channels.in_app) eligibleInAppUsers++;
    }

    const rd = readiness();
    return {
      articleId: article.id || article.slug,
      slug: article.slug,
      link,
      audienceMode,
      expectedRecipients,
      eligibleAndroidDevices,
      eligibleWebPushSubscribers,
      eligibleInAppUsers,
      alreadyNotifiedTotal: alreadySet.size,
      alreadyNotifiedSkipped,
      optedOutSkipped,
      noPushSubscriptionSkipped,
      fcmConfigured: Boolean(rd.fcm?.ready),
      vapidConfigured: Boolean(rd.webPush?.ready),
      activeFcmDevicesTotal: fcmTokens.filter((t) => t.status === 'active' && Boolean(t.token)).length,
      activeWebPushTotal: pushSubs.filter((s) => s.status === 'active' && Boolean(s.endpoint)).length,
    };
  }

  async function dispatchArticlePublishedEvent(
    article: {
      id: string;
      slug: string;
      title: string;
      titleEn?: string;
      shortDescription?: string;
      shortDescriptionEn?: string;
      content?: string;
      featuredImage?: string;
      heroImageUrl?: string;
      coverImageUrl?: string;
      status?: string;
      kind?: 'news' | 'cms' | 'encyclopedia';
    },
    opts?: {
      manualResend?: boolean;
      manualArticleSend?: boolean;
      customTitle?: string;
      customBody?: string;
      audienceMode?: ArticleAudienceMode;
      actorEmail?: string;
      source?: string;
    }
  ) {
    const statusLower = String(article?.status || 'published').toLowerCase();
    if (statusLower !== 'published') {
      return { success: true, skipped: true, reason: `status_not_published:${article?.status || 'unknown'}` };
    }
    const artId = String(article.id || '').trim();
    const slug = String(article.slug || '').trim();
    if (!artId || !slug) {
      return { success: false, error: 'article_id_and_slug_required' };
    }

    const isManual = Boolean(opts?.manualArticleSend || opts?.manualResend);
    const audienceMode: ArticleAudienceMode =
      opts?.audienceMode === 'app_only' || opts?.audienceMode === 'web_only' ? opts.audienceMode : 'both';

    // Respect admin auto-send toggle for automatic triggers
    if (!isManual && goldAlertConfig.enabledTypes?.ARTICLE_PUBLISHED === false) {
      return { success: true, skipped: true, reason: 'auto_article_notifications_disabled_by_admin' };
    }

    const link = resolveArticleLink({ slug, kind: article.kind });
    const existing = getArticleLedgerEntry(artId, slug);
    if (existing && !isManual) {
      return { success: true, skipped: true, reason: 'already_notified_article' };
    }

    // Strict per-article + per-user deduplication: NEVER send the same article twice to the same user!
    const alreadyNotifiedUids = getAlreadyNotifiedUidsForArticle(artId, slug, link);
    const preEstimate = estimateArticleRecipients({ id: artId, slug, kind: article.kind }, audienceMode);

    if (preEstimate.expectedRecipients === 0) {
      return {
        success: true,
        alreadyFullyNotified: alreadyNotifiedUids.size > 0,
        skipped: true,
        reason: alreadyNotifiedUids.size > 0 ? 'all_eligible_recipients_already_notified' : 'no_eligible_push_recipients',
        article: { id: artId, slug, title: article.title, link },
        audienceMode,
        sentAt: nowIso(),
        summary: {
          targeted: 0,
          succeeded: 0,
          androidSucceeded: 0,
          webPushSucceeded: 0,
          inAppDelivered: 0,
          failed: 0,
          invalidTokensCleaned: 0,
          alreadyNotifiedSkipped: preEstimate.alreadyNotifiedSkipped,
          optedOutSkipped: preEstimate.optedOutSkipped,
        },
      };
    }

    const summarySrc =
      stripHtmlForSummary(opts?.customBody || '') ||
      stripHtmlForSummary(article.shortDescription || '') ||
      stripHtmlForSummary(article.content || '').slice(0, 170) ||
      'اقرأ التفاصيل الكاملة الآن على منصة نبض الذهب مباشر.';
    const rawArticleTitle = String(article.title || '').trim().slice(0, 140);
    const titleAr = opts?.customTitle?.trim()
      ? opts.customTitle.trim().slice(0, 140)
      : `مقال جديد: ${rawArticleTitle}`.slice(0, 140);
    const titleEn = opts?.customTitle?.trim()
      ? opts.customTitle.trim().slice(0, 140)
      : `New Article: ${article.titleEn ? String(article.titleEn).trim() : rawArticleTitle}`.slice(0, 140);
    const summaryAr = summarySrc.slice(0, 240);
    const summaryEn = opts?.customBody?.trim()
      ? summaryAr
      : stripHtmlForSummary(article.shortDescriptionEn || '').slice(0, 240) || summaryAr;
    const image = article.featuredImage || article.coverImageUrl || article.heroImageUrl || undefined;

    const channels: Channel[] =
      audienceMode === 'app_only'
        ? ['mobile_push', 'in_app']
        : audienceMode === 'web_only'
        ? ['web_push', 'in_app']
        : ['mobile_push', 'web_push', 'in_app'];

    const dedupeKey = isManual
      ? `ARTICLE_MANUAL:${artId}:${audienceMode}:${Date.now()}`
      : `ARTICLE_PUBLISHED:${artId}`;

    const res: any = await dispatch({
      type: 'ARTICLE_PUBLISHED',
      title: titleAr,
      titleEn,
      body: summaryAr,
      bodyEn: summaryEn,
      image,
      link,
      audience: 'all',
      channels,
      excludeUids: alreadyNotifiedUids,
      requireActivePushForAudience: audienceMode,
      dedupeKey,
      createdBy: opts?.actorEmail || 'article-publish-hook',
      source: opts?.manualArticleSend
        ? 'admin_manual_campaign'
        : opts?.manualResend
        ? 'article_manual_resend'
        : opts?.source || 'article_auto',
      data: {
        articleId: artId,
        slug,
        audienceMode,
        manualArticleSend: Boolean(opts?.manualArticleSend),
        manualResend: Boolean(opts?.manualResend),
      },
    });

    const sentAt = nowIso();
    const cmp = res?.campaignId ? campaigns.find((c) => c.campaignId === res.campaignId) : null;
    const androidSucceeded = (cmp?.succeededTargets || []).filter((t) => t.channel === 'mobile_push').length;
    const webPushSucceeded = (cmp?.succeededTargets || []).filter((t) => t.channel === 'web_push').length;
    const inAppDelivered = (cmp?.succeededTargets || []).filter((t) => t.channel === 'in_app').length;
    const newlyNotifiedUids = new Set<string>(alreadyNotifiedUids);
    for (const t of cmp?.succeededTargets || []) {
      if (t?.uid) newlyNotifiedUids.add(String(t.uid));
    }

    const totalPushSucceeded = androidSucceeded + webPushSucceeded;
    const totalFailed = Number(res?.failed || cmp?.counts?.failed || 0);
    const invalidTokensCleaned = Number(res?.invalidTokensCleaned || cmp?.counts?.invalidTokensCleaned || 0);

    if (res?.success && !res.deduped && (totalPushSucceeded > 0 || inAppDelivered > 0 || totalFailed > 0)) {
      if (!notifiedArticles[artId]) {
        notifiedArticles[artId] = {
          articleId: artId,
          slug,
          title: rawArticleTitle,
          link,
          notifiedAt: sentAt,
          lastCampaignId: res.campaignId,
          notifiedUids: Array.from(newlyNotifiedUids),
          history: [],
          manualResends: [],
        };
      } else {
        notifiedArticles[artId].link = link;
        notifiedArticles[artId].lastCampaignId = res.campaignId || notifiedArticles[artId].lastCampaignId;
        notifiedArticles[artId].notifiedUids = Array.from(newlyNotifiedUids);
        if (!Array.isArray(notifiedArticles[artId].history)) notifiedArticles[artId].history = [];
      }

      notifiedArticles[artId].history!.unshift({
        campaignId: res.campaignId || newId('cmp'),
        sentAt,
        actor: opts?.actorEmail || 'system',
        source: opts?.manualArticleSend
          ? 'manual_admin'
          : opts?.manualResend
          ? 'manual_resend'
          : opts?.source || 'auto_publish',
        audienceMode,
        title: titleAr,
        body: summaryAr,
        targeted: preEstimate.expectedRecipients,
        succeeded: totalPushSucceeded,
        androidSucceeded,
        webPushSucceeded,
        inAppDelivered,
        failed: totalFailed,
        invalidTokensCleaned,
        alreadyNotifiedSkipped: preEstimate.alreadyNotifiedSkipped,
        optedOutSkipped: preEstimate.optedOutSkipped,
        status: String(res.campaignStatus || cmp?.status || 'Sent'),
      });
      if (notifiedArticles[artId].history!.length > 30) {
        notifiedArticles[artId].history!.length = 30;
      }

      if (isManual) {
        notifiedArticles[artId].manualResends.push({
          at: sentAt,
          actor: opts?.actorEmail || 'Admin',
        });
      }
      saveNotifiedArticles();
    }

    return {
      ...res,
      alreadyFullyNotified: false,
      article: { id: artId, slug, title: rawArticleTitle, link },
      audienceMode,
      sentAt,
      summary: {
        targeted: preEstimate.expectedRecipients,
        succeeded: totalPushSucceeded,
        androidSucceeded,
        webPushSucceeded,
        inAppDelivered,
        failed: totalFailed,
        invalidTokensCleaned,
        alreadyNotifiedSkipped: preEstimate.alreadyNotifiedSkipped,
        optedOutSkipped: preEstimate.optedOutSkipped,
      },
    };
  }

  // ------------------------------ Periodic 45-Minute Marketing Gold Reminder Scheduler ------------------------------
  async function runGold45mAlertTick(opts?: { forceInterval?: boolean; nowMs?: number }) {
    const nowMs = opts?.nowMs ?? Date.now();
    const runAt = new Date(nowMs).toISOString();
    goldAlertConfig.lastRunAt = runAt;

    const isEnabled =
      goldAlertConfig.enabled !== false && goldAlertConfig.enabledTypes?.GOLD_PRICE_45M_ALERT !== false;
    if (!isEnabled && !opts?.forceInterval) {
      goldAlertConfig.lastRunStatus = 'paused';
      goldAlertConfig.lastSkipReason = 'scheduler_paused_by_admin';
      saveGoldAlertConfig();
      return { executed: true, sent: false, status: 'paused', reason: 'scheduler_paused_by_admin' };
    }

    const intervalMs = Math.max(15, Math.min(720, Number(goldAlertConfig.intervalMinutes || 45))) * 60_000;
    const lastSentMs = goldAlertConfig.lastAlertSentAt ? Date.parse(goldAlertConfig.lastAlertSentAt) : 0;
    if (!opts?.forceInterval && lastSentMs > 0 && nowMs - lastSentMs < intervalMs - 10_000) {
      return { executed: false, sent: false, status: 'interval_not_due' };
    }

    // Pure periodic marketing engagement reminder (no price-update or movement dependency)
    const bucketKey = opts?.forceInterval
      ? `gold_45m_manual_${nowMs}`
      : `gold_45m_${Math.floor(nowMs / intervalMs)}`;

    const dispatchRes = await dispatch({
      type: 'GOLD_PRICE_45M_ALERT',
      title: 'تابع أسعار الذهب الآن',
      body: 'افتح تطبيق نبض الذهب مباشر الآن لمتابعة أحدث أسعار الذهب المحلية والعالمية.',
      titleEn: 'Track Gold Prices Now',
      bodyEn: 'Open GoldPulse Live now to check the latest local and global gold prices.',
      link: '/',
      audience: 'all',
      dedupeKey: bucketKey,
      dedupeWindowMin: opts?.forceInterval ? 0 : Math.max(10, Number(goldAlertConfig.intervalMinutes || 45) - 5),
      createdBy: opts?.forceInterval ? 'Admin Manual Gold Trigger' : 'gold-45m-scheduler',
      source: opts?.forceInterval ? 'admin_manual_campaign' : 'gold_45m_scheduler',
      data: {
        link: '/',
        type: 'GOLD_PRICE_45M_ALERT',
      },
    });

    const wasSent = Boolean(dispatchRes?.success && !dispatchRes?.deduped && dispatchRes?.skipped !== true);
    if (wasSent) {
      goldAlertConfig.lastAlertSentAt = runAt;
      goldAlertConfig.lastRunStatus = 'sent';
      goldAlertConfig.lastSkipReason = null;
      goldAlertConfig.runHistory.unshift({
        at: runAt,
        status: 'sent',
        source: opts?.forceInterval ? 'manual_trigger' : 'periodic_marketing_reminder',
        campaignId: dispatchRes.campaignId || null,
      });
      saveGoldAlertConfig();
    }

    return {
      executed: true,
      sent: wasSent,
      deduped: Boolean(dispatchRes?.deduped),
      status: dispatchRes?.deduped ? 'deduped' : dispatchRes?.skipped === true ? 'paused' : 'sent',
      campaignId: dispatchRes?.campaignId || null,
      dispatch: dispatchRes,
    };
  }

  async function runDigestTick(forceDryRun?: boolean) {
    lastDigestRunAt = nowIso();
    if (forceDryRun === true) {
      lastDigestMode = 'dry_run';
      return { executed: true, dryRun: true, sent: false, status: goldAlertConfig.lastRunStatus, at: lastDigestRunAt };
    }
    lastDigestMode = 'live';
    const r = await runGold45mAlertTick({ forceInterval: true });
    return { ...r, dryRun: false, at: lastDigestRunAt };
  }

  // ------------------------------ Queue ticker ------------------------------
  let ticking = false;
  let timer: NodeJS.Timeout | null = null;
  let goldAlertTimer: NodeJS.Timeout | null = null;

  async function tick() {
    if (ticking) return;
    ticking = true;
    try {
      const due = queue.filter((q) => Date.parse(q.runAt) <= Date.now());
      if (!due.length) return;
      queue = queue.filter((q) => !due.includes(q));
      for (const q of due) {
        if (q.kind === 'retry') {
          const r = await deliverOne(q.uid, q.channel, q.item, q.attempt, q.dispatchId);
          if (q.campaignId && (r.outcome === 'delivered' || r.outcome === 'sent')) {
            const cmp = campaigns.find((c) => c.campaignId === q.campaignId);
            if (cmp) {
              cmp.failedTargets = cmp.failedTargets.filter((f) => !(f.uid === q.uid && f.channel === q.channel));
              if (!cmp.succeededTargets.some((s) => s.uid === q.uid && s.channel === q.channel)) {
                cmp.succeededTargets.push({ uid: q.uid, channel: q.channel });
              }
              if (r.outcome === 'delivered') {
                cmp.counts.delivered++;
                cmp.counts.inAppDelivered = (cmp.counts.inAppDelivered || 0) + 1;
              } else {
                cmp.counts.sent++;
              }
              cmp.counts.failed = cmp.failedTargets.length;
              cmp.status = finalizeCampaignStatus(cmp);
              saveCampaigns();
              upsertCampaignSqlite(cmp);
            }
          }
        } else if (q.kind === 'scheduled') {
          await dispatch({ ...q.msg, scheduledAt: undefined });
          if (q.repeat === 'daily' || q.repeat === 'weekly') {
            const step = q.repeat === 'daily' ? 86_400_000 : 7 * 86_400_000;
            const nextRunAt = new Date(Date.parse(q.runAt) + step).toISOString();
            queue.push({ ...q, id: newId('q'), runAt: nextRunAt });
          }
        }
      }
      writeJson(P.queue, queue);
      saveLogs();
    } catch (e) {
      console.error('[hub] tick failed', e);
    } finally {
      ticking = false;
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => {
      tick();
    }, 30_000);
    timer.unref?.();
    if (!goldAlertTimer) {
      goldAlertTimer = setInterval(() => {
        if (!goldAlertConfig.enabled || goldAlertConfig.enabledTypes?.GOLD_PRICE_45M_ALERT === false) return;
        const intervalMs = Math.max(15, Number(goldAlertConfig.intervalMinutes || 45)) * 60_000;
        const lastMs = goldAlertConfig.lastAlertSentAt ? Date.parse(goldAlertConfig.lastAlertSentAt) : 0;
        if (Date.now() - lastMs >= intervalMs) {
          void runGold45mAlertTick().catch((e) => console.error('[hub] gold 45m scheduler error', e));
        }
      }, 60_000);
      goldAlertTimer.unref?.();
    }
  }

  function stop() {
    if (timer) clearInterval(timer);
    if (goldAlertTimer) clearInterval(goldAlertTimer);
    timer = null;
    goldAlertTimer = null;
  }

  // ------------------------------ Routes ------------------------------
  const { requireAuth, requireAdmin } = deps;
  const me = (req: Request): string => String((req as any).user?.userId || (req as any).user?.id || '');
  const optionalAuth = (req: Request, res: Response, next: NextFunction) => {
    if ((req as any).user) return next();
    const hasAuthHeader = Boolean(req.headers.authorization || req.headers['x-test-uid']);
    if (!hasAuthHeader) return next();
    return requireAuth(req, res, next);
  };

  // 1. VAPID Public Key (Public: used by browser pushManager)
  router.get('/api/notifications/push/vapid-public-key', (_req: Request, res: Response) => {
    res.json({
      success: true,
      publicKey: vapidKeys.publicKeyB64Url,
      keySource: vapidKeys.source,
    });
  });

  // 2. Subscribe Browser Push (Authenticated or Guest + Rate Limited)
  router.post('/api/notifications/push/subscribe', optionalAuth, rateLimitMiddleware('push_sub', 30, 60_000), (req: Request, res: Response) => {
    const b = req.body || {};
    const subObj = b?.subscription?.endpoint ? b.subscription : b;
    const endpoint = subObj?.endpoint;
    const keys = subObj?.keys;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ success: false, error: 'invalid_subscription_payload' });
    }
    if (!isSafeWebPushEndpoint(String(endpoint))) {
      return res.status(400).json({ success: false, error: 'unsafe_push_endpoint' });
    }
    const authUid = me(req);
    const anonWebId = `anon_web_${crypto.createHash('sha1').update(String(endpoint)).digest('hex').slice(0, 14)}`;
    const uid = authUid || anonWebId;
    const record = upsertBrowserSubscription(uid, subObj, req.headers['user-agent'] as string);
    return res.json({ success: true, subscriber: record });
  });

  // 3. Unsubscribe Browser Push (Strict ownership / admin check for registered users; self-unsubscribe for anonymous endpoints)
  router.post('/api/notifications/push/unsubscribe', optionalAuth, (req: Request, res: Response) => {
    const uid = me(req);
    const callerRole = String((req as any).user?.role || '').toLowerCase();
    const isAdmin = callerRole.includes('admin') || callerRole.includes('owner');
    const endpoint = req.body?.endpoint;
    if (endpoint) {
      const found = pushSubs.find((s) => s.endpoint === endpoint);
      if (found) {
        const isAnonOwner = found.uid.startsWith('anon_');
        if (!isAnonOwner && found.uid !== uid && !isAdmin) {
          return res.status(403).json({ success: false, error: 'forbidden_subscription_owner' });
        }
        found.status = 'unsubscribed';
        found.updatedAt = nowIso();
        savePushSubs();
      }
    }
    return res.json({ success: true });
  });

  // 4. Register / Update Native Mobile Device Token (FCM for ALL installed Android / iOS devices, signed-in or guest)
  router.post('/api/notifications/fcm/register', optionalAuth, rateLimitMiddleware('fcm_reg', 40, 60_000), (req: Request, res: Response) => {
    const authUid = me(req);
    const { token, platform, deviceId, appVersion } = req.body || {};
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    if (!cleanToken) {
      return res.status(400).json({ success: false, error: 'token_required' });
    }
    const plat: 'android' | 'ios' | 'web' = platform === 'ios' || platform === 'android' ? platform : 'android';
    const cleanDeviceId = typeof deviceId === 'string' && deviceId.trim() ? deviceId.trim().slice(0, 96) : undefined;
    const cleanVersion = typeof appVersion === 'string' && appVersion.trim() ? appVersion.trim().slice(0, 32) : undefined;
    const fallbackAnonUid = cleanDeviceId
      ? `anon_dev_${cleanDeviceId.replace(/[^a-zA-Z0-9_-]/g, '')}`
      : `anon_fcm_${crypto.createHash('sha1').update(cleanToken).digest('hex').slice(0, 14)}`;
    const resolvedUid = authUid || fallbackAnonUid;

    // Match either the exact token OR an existing device record for this physical deviceId (token refresh/rotation)
    let entry =
      fcmTokens.find((t) => t.token === cleanToken) ||
      (cleanDeviceId ? fcmTokens.find((t) => t.deviceId === cleanDeviceId && t.platform === plat) : undefined);

    if (entry) {
      // Prevent UNAUTHENTICATED hijacking of a device already bound to a registered user account.
      // However, if a newly authenticated user (authUid) logs in on the same physical phone and presents the live FCM token,
      // cleanly rebind the device to the new logged-in user so they don't get permanently locked out with 403!
      const isOwnedByRegisteredUser = Boolean(entry.uid && !entry.uid.startsWith('anon_'));
      if (isOwnedByRegisteredUser && !authUid) {
        return res.status(403).json({ success: false, error: 'device_bound_to_authenticated_account' });
      }
      if (authUid || !entry.uid || entry.uid.startsWith('anon_')) {
        entry.uid = resolvedUid;
      }
      entry.token = cleanToken;
      if (cleanDeviceId) entry.deviceId = cleanDeviceId;
      if (cleanVersion) entry.appVersion = cleanVersion;
      entry.platform = plat;
      entry.status = 'active';
      entry.updatedAt = nowIso();
      fcmTokens = [
        entry,
        ...fcmTokens.filter(
          (t) => t !== entry && t.token !== cleanToken && !(cleanDeviceId && t.deviceId === cleanDeviceId && t.platform === plat)
        ),
      ];
    } else {
      const ts = nowIso();
      entry = {
        id: newId('fcm'),
        uid: resolvedUid,
        ...(cleanDeviceId ? { deviceId: cleanDeviceId } : {}),
        ...(cleanVersion ? { appVersion: cleanVersion } : {}),
        token: cleanToken,
        platform: plat,
        status: 'active',
        createdAt: ts,
        updatedAt: ts,
      };
      fcmTokens.unshift(entry);
    }
    saveFcmTokens();
    upsertFcmTokenSqlite(entry);

    // Auto-enable mobile_push and core notification types unless explicitly disabled by user
    const targetPrefUid = entry.uid;
    const cur = prefs[targetPrefUid] || { types: {}, channels: {} };
    if (!cur.channels) cur.channels = {};
    if (!cur.types) cur.types = {};
    let prefMutated = false;
    if (cur.channels.mobile_push !== false && cur.channels.mobile_push !== true) {
      cur.channels.mobile_push = true;
      prefMutated = true;
    }
    for (const mType of ['GOLD_PRICE_45M_ALERT', 'SIGNAL_NEW', 'ARTICLE_PUBLISHED', 'SYSTEM_ANNOUNCEMENT', 'APP_UPDATE'] as const) {
      if (typeof cur.types[mType] !== 'boolean') {
        cur.types[mType] = true;
        prefMutated = true;
      }
    }
    if (prefMutated) {
      cur.updatedAt = nowIso();
      prefs[targetPrefUid] = cur;
      writeJson(P.prefs, prefs);
    }

    const safeDeviceResponse = authUid
      ? entry
      : { id: entry.id, platform: entry.platform, status: entry.status, updatedAt: entry.updatedAt };
    return res.json({ success: true, device: safeDeviceResponse });
  });

  // 4b. Detach Authenticated User on Logout (converts phone back to anonymous guest device so previous user's private pushes stop!)
  router.post('/api/notifications/fcm/detach-user', requireAuth, (req: Request, res: Response) => {
    const authUid = me(req);
    const cleanToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const cleanDeviceId = typeof req.body?.deviceId === 'string' && req.body.deviceId.trim()
      ? req.body.deviceId.trim().slice(0, 96)
      : undefined;
    let detached = 0;
    const ts = nowIso();
    for (const t of fcmTokens) {
      if (t.uid !== authUid) continue;
      if ((cleanToken && t.token === cleanToken) || (cleanDeviceId && t.deviceId === cleanDeviceId) || (!cleanToken && !cleanDeviceId)) {
        const anonUid = t.deviceId
          ? `anon_dev_${t.deviceId.replace(/[^a-zA-Z0-9_-]/g, '')}`
          : `anon_fcm_${crypto.createHash('sha1').update(t.token).digest('hex').slice(0, 14)}`;
        t.uid = anonUid;
        t.updatedAt = ts;
        upsertFcmTokenSqlite(t);
        detached++;
      }
    }
    if (detached > 0) saveFcmTokens();
    return res.json({ success: true, detached });
  });

  // 5. Unregister Native Mobile Device Token (Supports guest opt-out + strict ownership / admin check for registered users)
  router.post('/api/notifications/fcm/unregister', optionalAuth, (req: Request, res: Response) => {
    const uid = me(req);
    const callerRole = String((req as any).user?.role || '').toLowerCase();
    const isAdmin = callerRole.includes('admin') || callerRole.includes('owner');
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const cleanDeviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';

    const entry = token
      ? fcmTokens.find((t) => t.token === token)
      : cleanDeviceId
      ? fcmTokens.find((t) => t.deviceId === cleanDeviceId)
      : undefined;

    if (entry) {
      const isAnonOwner = entry.uid.startsWith('anon_');
      if (!isAnonOwner && entry.uid !== uid && !isAdmin) {
        return res.status(403).json({ success: false, error: 'forbidden_device_owner' });
      }
      entry.status = 'unregistered';
      entry.updatedAt = nowIso();
      upsertFcmTokenSqlite({
        id: entry.id,
        token: entry.token,
        uid: entry.uid,
        platform: entry.platform,
        deviceId: entry.deviceId,
        appVersion: entry.appVersion,
        status: 'unregistered',
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      });
      saveFcmTokens();
    }
    return res.json({ success: true });
  });

  // 6. User Notification Preferences
  router.get('/api/notifications/preferences', requireAuth, (req: Request, res: Response) => {
    const r = resolvedPrefs(me(req));
    res.json({
      success: true,
      types: HUB_TYPES.map((m) => ({ ...m, enabled: r.types[m.type].enabled, explicit: r.types[m.type].explicit })),
      channels: r.channels,
      quietHours: r.quietHours,
      updatedAt: r.updatedAt,
      readiness: readiness(),
    });
  });

  router.put('/api/notifications/preferences', requireAuth, (req: Request, res: Response) => {
    const uid = me(req);
    const cur = prefs[uid] || { types: {}, channels: {}, quietHours: {} };
    const t = req.body?.types;
    if (t && typeof t === 'object') {
      for (const m of HUB_TYPES) {
        if (typeof t[m.type] === 'boolean' && !m.mandatory) cur.types[m.type] = t[m.type];
      }
    }
    const c = req.body?.channels;
    if (c && typeof c === 'object') {
      if (typeof c.in_app === 'boolean') cur.channels.in_app = c.in_app;
      if (typeof c.web_push === 'boolean') cur.channels.web_push = c.web_push;
      if (typeof c.mobile_push === 'boolean') cur.channels.mobile_push = c.mobile_push;
    }
    const qh = req.body?.quietHours;
    if (qh && typeof qh === 'object') {
      cur.quietHours = {
        enabled: Boolean(qh.enabled),
        startHour: Number.isFinite(Number(qh.startHour)) ? Math.min(23, Math.max(0, Math.floor(Number(qh.startHour)))) : 23,
        endHour: Number.isFinite(Number(qh.endHour)) ? Math.min(23, Math.max(0, Math.floor(Number(qh.endHour)))) : 7,
      };
    }
    cur.updatedAt = nowIso();
    prefs[uid] = cur;
    if (!writeJson(P.prefs, prefs)) return res.status(500).json({ success: false, error: 'save_failed' });
    const r = resolvedPrefs(uid);
    res.json({
      success: true,
      types: HUB_TYPES.map((m) => ({ ...m, enabled: r.types[m.type].enabled, explicit: r.types[m.type].explicit })),
      channels: r.channels,
      quietHours: r.quietHours,
      updatedAt: r.updatedAt,
    });
  });

  // 7. Inbox routes
  router.get('/api/notifications/hub/inbox', requireAuth, (req: Request, res: Response) => {
    const list = inbox[me(req)] || [];
    res.json({ success: true, items: list.slice(0, 100), unread: list.filter((x) => !x.read).length });
  });

  const storedTrackDedupe = readJson<{ delivered?: string[]; opened?: string[] }>(P.trackDedupe, {});
  const trackedDeliveryIds = new Set<string>(
    Array.isArray(storedTrackDedupe.delivered) ? storedTrackDedupe.delivered.map(String) : []
  );
  const trackedOpenIds = new Set<string>(
    Array.isArray(storedTrackDedupe.opened) ? storedTrackDedupe.opened.map(String) : []
  );
  const saveTrackDedupe = () => {
    const delivered = Array.from(trackedDeliveryIds).slice(-10000);
    const opened = Array.from(trackedOpenIds).slice(-10000);
    writeJson(P.trackDedupe, { delivered, opened });
  };

  router.post('/api/notifications/hub/inbox/read', requireAuth, (req: Request, res: Response) => {
    const list = inbox[me(req)] || [];
    const ids: string[] | undefined = Array.isArray(req.body?.ids) ? req.body.ids : undefined;
    let campaignsChanged = false;
    let logsChanged = false;
    let dedupeChanged = false;
    list.forEach((x) => {
      if (!ids || ids.includes(x.id)) {
        if (!x.read && x.campaignId) {
          const openKey = `${x.campaignId}:${x.id}:in_app`;
          const inAppLog = logs.find(
            (l) => l.notificationId === String(x.id) && l.channel === 'in_app' && l.status !== 'opened'
          );
          if (!trackedOpenIds.has(openKey) && !inAppLog?.openedAt) {
            trackedOpenIds.add(openKey);
            dedupeChanged = true;
            if (inAppLog) {
              inAppLog.openedAt = nowIso();
              inAppLog.deliveryStage = 'opened';
              if (Array.isArray(inAppLog.lifecycle) && !inAppLog.lifecycle.includes('opened')) {
                inAppLog.lifecycle.push('opened');
              }
              logsChanged = true;
            }
            const cmp = campaigns.find((c) => c.campaignId === x.campaignId);
            if (cmp) {
              cmp.counts.opened++;
              campaignsChanged = true;
            }
          }
        }
        x.read = true;
      }
    });
    if (dedupeChanged) saveTrackDedupe();
    if (logsChanged) saveLogs();
    if (campaignsChanged) saveCampaigns();
    try {
      const nDb = getNotificationsDb();
      const targetUid = me(req);
      if (ids && ids.length > 0) {
        const stmt = nDb.prepare(`UPDATE notification_hub_inbox SET is_read = 1 WHERE user_id = ? AND id = ?`);
        for (const idItem of ids) {
          stmt.run(targetUid, String(idItem));
        }
      } else {
        nDb.prepare(`UPDATE notification_hub_inbox SET is_read = 1 WHERE user_id = ?`).run(targetUid);
      }
    } catch {
      // non-fatal SQLite mirror sync
    }
    writeJson(P.inbox, inbox);
    res.json({ success: true, unread: list.filter((x) => !x.read).length });
  });

  // 7b. Delivery & Open Tracking Endpoint (from Service Worker / Native Android Push Tap)
  router.post('/api/notifications/hub/track', rateLimitMiddleware('hub_track', 120, 60_000), (req: Request, res: Response) => {
    const { event, campaignId, notificationId, channel } = req.body || {};
    if (event !== 'delivered' && event !== 'opened') {
      return res.status(400).json({ success: false, error: 'invalid_track_event' });
    }
    const cleanChan: Channel =
      channel === 'web_push' || channel === 'mobile_push' || channel === 'in_app' ? channel : 'web_push';
    const isDeliveryLog = (l: any) => l && l.status !== 'opened' && l.kind !== 'dispatch' && l.kind !== 'queued';

    const byNotificationId = notificationId
      ? logs.filter(
          (l) => isDeliveryLog(l) && l.notificationId === String(notificationId) && (!channel || l.channel === cleanChan)
        )
      : [];
    const byCampaignChannel =
      !notificationId && campaignId
        ? logs.filter((l) => isDeliveryLog(l) && l.campaignId === String(campaignId) && l.channel === cleanChan)
        : [];
    const candidates = byNotificationId.length > 0 ? byNotificationId : byCampaignChannel;
    const targetLog =
      candidates.find((l) => l.status === 'sent' || l.status === 'delivered') || candidates[0] || null;

    if (!targetLog) {
      return res.status(404).json({ success: false, error: 'notification_delivery_log_not_found' });
    }

    if (event === 'delivered' && targetLog.status !== 'sent' && targetLog.status !== 'delivered') {
      return res.status(409).json({
        success: false,
        error: 'cannot_confirm_delivery_for_unsent_notification',
        currentStatus: targetLog.status || null,
      });
    }
    if (event === 'opened' && targetLog.status !== 'sent' && targetLog.status !== 'delivered') {
      return res.status(409).json({
        success: false,
        error: 'cannot_open_undelivered_notification',
        currentStatus: targetLog.status || null,
      });
    }

    const resolvedCmpId = String(campaignId || targetLog.campaignId || '');
    const resolvedNotifId = String(notificationId || targetLog.notificationId || targetLog.id || 'anon');
    const dedupeTrackKey = `${resolvedCmpId}:${resolvedNotifId}:${cleanChan}`;
    const cmp = resolvedCmpId ? campaigns.find((c) => c.campaignId === resolvedCmpId) : undefined;

    if (event === 'delivered') {
      if (trackedDeliveryIds.has(dedupeTrackKey) || targetLog.deviceConfirmed === true) {
        trackedDeliveryIds.add(dedupeTrackKey);
        return res.json({ success: true, duplicate: true, event: 'delivered', campaignId: resolvedCmpId || null });
      }
      trackedDeliveryIds.add(dedupeTrackKey);
      saveTrackDedupe();
      targetLog.deviceConfirmed = true;
      targetLog.deliveryStage = 'delivered';
      targetLog.status = 'delivered';
      targetLog.deliveredAt = nowIso();
      if (Array.isArray(targetLog.lifecycle) && !targetLog.lifecycle.includes('delivered')) {
        targetLog.lifecycle.push('delivered');
      }
      saveLogs();
      if (cmp) {
        cmp.counts.deviceConfirmed++;
        cmp.counts.delivered++;
        saveCampaigns();
      }
      return res.json({ success: true, duplicate: false, event: 'delivered', campaignId: resolvedCmpId || null });
    }

    if (trackedOpenIds.has(dedupeTrackKey) || Boolean(targetLog.openedAt)) {
      trackedOpenIds.add(dedupeTrackKey);
      return res.json({ success: true, duplicate: true, event: 'opened', campaignId: resolvedCmpId || null });
    }
    trackedOpenIds.add(dedupeTrackKey);
    saveTrackDedupe();
    targetLog.openedAt = nowIso();
    targetLog.deliveryStage = 'opened';
    if (Array.isArray(targetLog.lifecycle) && !targetLog.lifecycle.includes('opened')) {
      targetLog.lifecycle.push('opened');
    }
    addLog({
      campaignId: resolvedCmpId || null,
      notificationId: notificationId || targetLog.notificationId || null,
      type: targetLog.type || cmp?.type || 'SYSTEM_ANNOUNCEMENT',
      channel: cleanChan,
      status: 'opened',
      deliveryStage: 'opened',
      uid: targetLog.uid || null,
    });
    saveLogs();
    if (cmp) {
      cmp.counts.opened++;
      saveCampaigns();
    }
    return res.json({ success: true, duplicate: false, event: 'opened', campaignId: resolvedCmpId || null });
  });

  // 8. Admin dispatch (Protected + Rate Limited)
  router.post('/api/notifications/hub/send', requireAdmin, rateLimitMiddleware('hub_send', 30, 60_000), async (req: Request, res: Response) => {
    try {
      const b = req.body || {};
      const validChannels = Array.isArray(b.channels)
        ? b.channels.filter((c: any) => c === 'in_app' || c === 'web_push' || c === 'mobile_push')
        : undefined;
      const r = await dispatch({
        type: String(b.type || 'SYSTEM_ANNOUNCEMENT').toUpperCase() as HubType,
        title: String(b.title || '').slice(0, 140),
        titleEn: b.titleEn ? String(b.titleEn).slice(0, 140) : undefined,
        body: String(b.body || '').slice(0, 600),
        bodyEn: b.bodyEn ? String(b.bodyEn).slice(0, 600) : undefined,
        image: b.image ? String(b.image).slice(0, 500) : undefined,
        link: b.link ? String(b.link).slice(0, 200) : '/signals',
        audience: b.audience,
        uids: Array.isArray(b.uids) ? b.uids.map(String) : undefined,
        channels: validChannels && validChannels.length > 0 ? validChannels : undefined,
        priority: b.priority === 'high' ? 'high' : 'normal',
        dedupeKey: b.dedupeKey ? String(b.dedupeKey) : undefined,
        scheduledAt: b.scheduledAt,
        repeat: b.repeat,
        mirrorToGlobalFeed: b.mirrorToGlobalFeed === true,
        source: 'admin_manual_campaign',
        createdBy: (req as any).user?.email || 'Admin',
      });
      res.status(r.success ? 200 : 400).json(r);
    } catch (e: any) {
      res.status(500).json({ success: false, error: e?.message || 'send_failed' });
    }
  });

  // 8b. Admin Self-Test Notification (sends a live test to the logged-in admin's own devices/inbox)
  router.post('/api/notifications/hub/test-self', requireAdmin, rateLimitMiddleware('hub_test_self', 20, 60_000), async (req: Request, res: Response) => {
    try {
      const adminUid = me(req);
      if (!adminUid) return res.status(400).json({ success: false, error: 'admin_uid_missing' });
      const b = req.body || {};
      const r = await dispatch({
        type: 'ACCOUNT_SECURITY',
        title: String(b.title || 'اختبار نظام إشعارات GoldPulse Live').slice(0, 140),
        body: String(b.body || 'إشعار تجريبي مباشر للتحقق من وصول Web Push وFCM وصندوق الإشعارات بنجاح.').slice(0, 600),
        image: b.image ? String(b.image).slice(0, 500) : undefined,
        link: String(b.link || '/dashboard/notifications').slice(0, 200),
        audience: 'custom_uids',
        uids: [adminUid],
        dedupeKey: `admin_test_${adminUid}_${Date.now()}`,
        source: 'admin_self_test',
        createdBy: (req as any).user?.email || 'Admin Test',
      });
      return res.json(r);
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e?.message || 'test_send_failed' });
    }
  });

  // 8b-2. List Registered Active Devices (for Admin "Send Test to My Device" selector — tokens strictly masked)
  router.get('/api/notifications/hub/devices', requireAdmin, (req: Request, res: Response) => {
    const adminUid = me(req);
    const users = deps.usersStoreGetter?.() || [];
    const userMap = new Map(users.map((u) => [uidOf(u), u]));
    const active = fcmTokens
      .filter((t) => t.status === 'active' && Boolean(t.token))
      .sort((a, b) => {
        const aMine = a.uid === adminUid ? 1 : 0;
        const bMine = b.uid === adminUid ? 1 : 0;
        if (aMine !== bMine) return bMine - aMine;
        return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
      })
      .slice(0, 60)
      .map((t) => {
        const u = userMap.get(t.uid);
        const tok = String(t.token || '');
        const maskedToken = tok.length > 18 ? `${tok.slice(0, 10)}…${tok.slice(-6)}` : '***';
        return {
          id: t.id,
          uid: t.uid,
          isAdminDevice: t.uid === adminUid,
          isAnonymous: t.uid.startsWith('anon_'),
          userName: u?.fullName || (t.uid.startsWith('anon_') ? 'جهاز تطبيق (ضيف)' : t.uid),
          userEmail: u?.email || '',
          platform: t.platform || 'android',
          appVersion: t.appVersion || null,
          deviceId: t.deviceId ? `${t.deviceId.slice(0, 12)}…` : null,
          maskedToken,
          updatedAt: t.updatedAt || t.createdAt,
        };
      });
    return res.json({
      success: true,
      totalActive: fcmTokens.filter((t) => t.status === 'active' && Boolean(t.token)).length,
      devices: active,
    });
  });

  // 8b-3. Send Test to My Device ONLY (strictly single-device targeted FCM push — zero broadcast!)
  router.post(
    '/api/notifications/hub/test-device',
    requireAdmin,
    rateLimitMiddleware('hub_test_device', 20, 60_000),
    async (req: Request, res: Response) => {
      try {
        const adminUid = me(req);
        const b = req.body || {};
        const deviceTokenId = typeof b.deviceTokenId === 'string' ? b.deviceTokenId.trim() : '';
        const manualToken = typeof b.token === 'string' ? b.token.trim() : '';

        let targetRecord: FcmDeviceRecord | undefined;
        if (deviceTokenId) {
          targetRecord = fcmTokens.find((t) => t.id === deviceTokenId && t.status === 'active');
        } else if (manualToken) {
          targetRecord = {
            id: 'manual_admin_test',
            uid: adminUid || 'admin_manual',
            token: manualToken,
            platform: 'android',
            status: 'active',
            createdAt: nowIso(),
            updatedAt: nowIso(),
          };
        } else if (adminUid) {
          targetRecord = fcmTokens.find((t) => t.uid === adminUid && t.status === 'active' && Boolean(t.token));
        }

        if (!targetRecord || !targetRecord.token) {
          return res.status(400).json({
            success: false,
            error: 'لم يتم العثور على جهاز Android مسجّل لهذا الاختبار. اختر جهازك من القائمة أو الصق FCM Token الخاص بهاتفك.',
          });
        }

        const notifId = newId('hn_test');
        const payload = {
          id: notifId,
          notificationId: notifId,
          type: 'SYSTEM_ANNOUNCEMENT',
          title: String(b.title || 'اختبار إشعار GoldPulse Live لجهازي').slice(0, 140),
          body: String(b.body || 'هذا إشعار تجريبي مرسل لهاتف المسؤول فقط للتحقق من FCM والرابط الداخلي.').slice(0, 600),
          image: typeof b.image === 'string' && b.image.trim() ? b.image.trim().slice(0, 500) : undefined,
          link: String(b.link || '/technical-analysis').slice(0, 200),
        };

        const sendRes = await sendFcmMobilePush(targetRecord, payload);
        if (!sendRes.ok && sendRes.invalidToken && targetRecord.id !== 'manual_admin_test') {
          targetRecord.status = 'unregistered';
          targetRecord.updatedAt = nowIso();
          saveFcmTokens();
          upsertFcmTokenSqlite({
            ...targetRecord,
            lastErrorCode: sendRes.errorCode,
            lastErrorMessage: sendRes.errorMessage,
          });
        }

        addLog({
          kind: 'delivery',
          dispatchId: newId('dsp_testdev'),
          notificationId: notifId,
          type: 'SYSTEM_ANNOUNCEMENT',
          uid: targetRecord.uid,
          channel: 'mobile_push',
          status: sendRes.ok ? 'sent' : 'failed',
          httpStatus: sendRes.httpStatus,
          providerMessageId: sendRes.providerMessageId,
          providerErrorCode: sendRes.errorCode,
          providerErrorMessage: sendRes.errorMessage,
          reason: sendRes.ok ? 'admin_test_device_ok' : sendRes.reason,
          externalEndpoint: true,
        });
        saveLogs();

        return res.status(sendRes.ok ? 200 : 502).json({
          success: sendRes.ok,
          singleDeviceOnly: true,
          targetDeviceId: targetRecord.id,
          targetPlatform: targetRecord.platform || 'android',
          httpStatus: sendRes.httpStatus ?? null,
          providerMessageId: sendRes.providerMessageId || null,
          errorCode: sendRes.errorCode || null,
          errorMessage: sendRes.errorMessage || null,
          reason: sendRes.reason || null,
          invalidTokenCleaned: Boolean(sendRes.invalidToken),
          payloadSent: {
            title: payload.title,
            body: payload.body,
            image: payload.image || null,
            link: payload.link,
          },
        });
      } catch (e: any) {
        return res.status(500).json({ success: false, error: e?.message || 'test_device_failed' });
      }
    }
  );

  // 8b-4. Safe Read-Only FCM Connection & IAM Permission Validation (`validate_only: true` — ZERO push sent!)
  router.post('/api/notifications/hub/fcm/validate', requireAdmin, async (req: Request, res: Response) => {
    try {
      const sampleToken =
        typeof req.body?.token === 'string' && req.body.token.trim()
          ? req.body.token.trim()
          : fcmTokens.find((t) => t.status === 'active' && Boolean(t.token))?.token;
      const report = await validateFcmConnection({ sampleToken });
      return res.json({ success: report.ok, report });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e?.message || 'fcm_validate_failed' });
    }
  });

  // 8b-5. SQLite WAL Notification Storage Health & Manual Hot Backup
  router.get('/api/notifications/hub/storage-health', requireAdmin, (_req: Request, res: Response) => {
    try {
      return res.json({ success: true, storage: getNotificationSqliteHealth() });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e?.message || 'storage_health_failed' });
    }
  });

  router.post('/api/notifications/hub/storage-backup', requireAdmin, (_req: Request, res: Response) => {
    try {
      const backup = createNotificationsBackup('admin_manual');
      return res.json({ success: backup.integrityOk, backup });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e?.message || 'storage_backup_failed' });
    }
  });

  // 8c. Admin Subscribers & Device Tokens Listing / Revocation / Pruning
  router.get('/api/notifications/hub/subscribers', requireAdmin, (req: Request, res: Response) => {
    const users = deps.usersStoreGetter?.() || [];
    const userMap = new Map(users.map((u) => [uidOf(u), u]));
    const q = String(req.query.q || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').trim().toLowerCase();

    const enrichUser = (uid: string) => {
      const u = userMap.get(uid);
      if (!u && uid.startsWith('anon_')) {
        return {
          userName: 'جهاز تطبيق (بدون حساب)',
          userEmail: '',
          membershipPlan: 'App Guest',
        };
      }
      return {
        userName: u?.fullName || u?.username || 'مستخدم',
        userEmail: u?.email || '',
        membershipPlan: u?.membershipPlan || 'Free',
      };
    };

    let webList = pushSubs.map((s) => ({
      id: s.id,
      kind: 'web_push' as const,
      uid: s.uid,
      ...enrichUser(s.uid),
      endpointPreview: s.endpoint.length > 64 ? `${s.endpoint.slice(0, 40)}...${s.endpoint.slice(-18)}` : s.endpoint,
      userAgent: s.userAgent || '',
      status: s.status,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));

    let fcmList = fcmTokens.map((t) => ({
      id: t.id,
      kind: 'fcm' as const,
      uid: t.uid,
      ...enrichUser(t.uid),
      platform: t.platform,
      tokenPreview: t.token.length > 28 ? `${t.token.slice(0, 14)}...${t.token.slice(-10)}` : t.token,
      status: t.status,
      updatedAt: t.updatedAt,
    }));

    if (statusFilter !== 'all') {
      webList = webList.filter((w) => w.status === statusFilter);
      fcmList = fcmList.filter((f) => f.status === statusFilter);
    }
    if (q) {
      webList = webList.filter(
        (w) =>
          w.uid.toLowerCase().includes(q) ||
          w.userEmail.toLowerCase().includes(q) ||
          w.userName.toLowerCase().includes(q)
      );
      fcmList = fcmList.filter(
        (f) =>
          f.uid.toLowerCase().includes(q) ||
          f.userEmail.toLowerCase().includes(q) ||
          f.userName.toLowerCase().includes(q)
      );
    }

    return res.json({
      success: true,
      webPush: webList,
      fcmDevices: fcmList,
      summary: {
        activeWebPush: pushSubs.filter((s) => s.status === 'active').length,
        expiredWebPush: pushSubs.filter((s) => s.status !== 'active').length,
        activeFcm: fcmTokens.filter((t) => t.status === 'active').length,
        unregisteredFcm: fcmTokens.filter((t) => t.status !== 'active').length,
      },
    });
  });

  router.delete('/api/notifications/hub/subscribers/:kind/:id', requireAdmin, (req: Request, res: Response) => {
    const { kind, id } = req.params;
    if (kind === 'web_push') {
      const found = pushSubs.find((s) => s.id === id);
      if (!found) return res.status(404).json({ success: false, error: 'subscription_not_found' });
      found.status = 'unsubscribed';
      found.updatedAt = nowIso();
      savePushSubs();
      return res.json({ success: true, revoked: found.id });
    }
    if (kind === 'fcm') {
      const found = fcmTokens.find((t) => t.id === id);
      if (!found) return res.status(404).json({ success: false, error: 'device_token_not_found' });
      found.status = 'unregistered';
      found.updatedAt = nowIso();
      saveFcmTokens();
      return res.json({ success: true, revoked: found.id });
    }
    return res.status(400).json({ success: false, error: 'invalid_subscriber_kind' });
  });

  router.post('/api/notifications/hub/subscribers/prune-expired', requireAdmin, (_req: Request, res: Response) => {
    const webBefore = pushSubs.length;
    const fcmBefore = fcmTokens.length;
    pushSubs = pushSubs.filter((s) => s.status === 'active');
    fcmTokens = fcmTokens.filter((t) => t.status === 'active');
    savePushSubs();
    saveFcmTokens();
    return res.json({
      success: true,
      removedWebPush: webBefore - pushSubs.length,
      removedFcm: fcmBefore - fcmTokens.length,
    });
  });

  // 8d. Admin User Search Picker for Targeted Notifications
  router.get('/api/notifications/hub/users-search', requireAdmin, (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const users = (deps.usersStoreGetter?.() || []).filter((u) => {
      const st = String(u?.status || 'active').toLowerCase();
      return uidOf(u) && st !== 'deleted';
    });
    const activeWebByUid = new Set(pushSubs.filter((s) => s.status === 'active').map((s) => s.uid));
    const activeFcmByUid = new Set(fcmTokens.filter((t) => t.status === 'active').map((t) => t.uid));

    const matched = users
      .filter((u) => {
        if (!q) return true;
        return (
          uidOf(u).toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q) ||
          String(u.fullName || u.username || '').toLowerCase().includes(q)
        );
      })
      .slice(0, limit)
      .map((u) => {
        const uid = uidOf(u);
        return {
          id: uid,
          email: u.email || '',
          fullName: u.fullName || u.username || 'مستخدم',
          membershipPlan: u.membershipPlan || 'Free',
          tier: tierOf(u),
          hasWebPush: activeWebByUid.has(uid),
          hasFcm: activeFcmByUid.has(uid),
        };
      });

    return res.json({ success: true, users: matched });
  });

  // 9. Admin Logs, Stats & Queue
  router.get('/api/notifications/hub/logs', requireAdmin, (req: Request, res: Response) => {
    const q = req.query as Record<string, string>;
    let rows = logs;
    if (q.type) rows = rows.filter((l) => l.type === q.type);
    if (q.status) rows = rows.filter((l) => l.status === q.status);
    if (q.uid) rows = rows.filter((l) => l.uid === q.uid);
    if (q.channel) rows = rows.filter((l) => l.channel === q.channel);
    const limit = Math.min(Math.max(parseInt(q.limit || '100', 10) || 100, 1), 500);
    res.json({ success: true, total: rows.length, logs: rows.slice(0, limit) });
  });

  router.get('/api/notifications/hub/stats', requireAdmin, (_req: Request, res: Response) => {
    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};
    logs.forEach((l) => {
      byStatus[l.status] = (byStatus[l.status] || 0) + 1;
      if (l.status === 'delivered') byType[l.type] = (byType[l.type] || 0) + 1;
    });
    const users = deps.usersStoreGetter?.() || [];
    const optIn: Record<string, number> = {};
    HUB_TYPES.forEach((m) => {
      optIn[m.type] = users.filter((u) => isOptedIn(uidOf(u), m.type)).length;
    });
    res.json({
      success: true,
      types: HUB_TYPES,
      totalLogs: logs.length,
      byStatus,
      deliveredByType: byType,
      optInCounts: optIn,
      totalUsers: users.length,
      queue: {
        pending: queue.length,
        scheduled: queue.filter((q) => q.kind === 'scheduled').length,
        retries: queue.filter((q) => q.kind === 'retry').length,
      },
      readiness: readiness(),
    });
  });

  router.get('/api/notifications/hub/queue', requireAdmin, (_req: Request, res: Response) => {
    res.json({
      success: true,
      queue: queue.map((q) => ({
        id: q.id,
        campaignId: q.campaignId || null,
        kind: q.kind,
        runAt: q.runAt,
        repeat: q.repeat,
        type: q.msg?.type || q.item?.type,
        title: q.msg?.title || q.item?.title,
        attempt: q.attempt,
      })),
    });
  });

  router.delete('/api/notifications/hub/queue/:id', requireAdmin, (req: Request, res: Response) => {
    const before = queue.length;
    const removed = queue.find((q) => q.id === req.params.id);
    queue = queue.filter((q) => q.id !== req.params.id);
    writeJson(P.queue, queue);
    if (removed?.campaignId) {
      const cmp = campaigns.find((c) => c.campaignId === removed.campaignId);
      if (cmp && cmp.status === 'Scheduled') {
        cmp.status = 'Cancelled';
        saveCampaigns();
      }
    }
    res.json({ success: before !== queue.length });
  });

  // 10. Campaigns History, Analytics, Cancel & Retry Failed Only
  router.get('/api/notifications/hub/campaigns', requireAdmin, (req: Request, res: Response) => {
    const statusFilter = String(req.query.status || '').trim();
    const typeFilter = String(req.query.type || '').trim();
    let list = [...campaigns];
    if (statusFilter) list = list.filter((c) => c.status.toLowerCase() === statusFilter.toLowerCase());
    if (typeFilter) list = list.filter((c) => c.type === typeFilter);
    const enriched = list.slice(0, 150).map((c) => {
      const baseDenominator = Math.max(1, c.counts.delivered + c.counts.sent);
      const ctrPct = Number(((c.counts.opened / baseDenominator) * 100).toFixed(1));
      return { ...c, ctrPct };
    });
    return res.json({ success: true, total: list.length, campaigns: enriched });
  });

  router.post('/api/notifications/hub/campaigns/:id/retry-failed', requireAdmin, rateLimitMiddleware('cmp_retry', 20, 60_000), async (req: Request, res: Response) => {
    const cmp = campaigns.find((c) => c.campaignId === req.params.id);
    if (!cmp) return res.status(404).json({ success: false, error: 'campaign_not_found' });
    if (!cmp.failedTargets.length) {
      return res.json({ success: true, retried: 0, message: 'لا توجد أهداف فاشلة لإعادة محاولتها.' });
    }

    const succeededSet = new Set(cmp.succeededTargets.map((s) => `${s.uid}|${s.channel}`));
    const retryCandidates = cmp.failedTargets.filter((f) => !succeededSet.has(`${f.uid}|${f.channel}`));
    const dispatchId = newId('retry');
    const remainingFailed: typeof cmp.failedTargets = [];
    let retriedCount = 0;
    let recoveredCount = 0;

    for (const target of retryCandidates) {
      retriedCount++;
      const retryItem = {
        id: newId('hn'),
        campaignId: cmp.campaignId,
        type: cmp.type,
        category: TYPE_MAP.get(cmp.type)?.category || 'system',
        title: cmp.title,
        titleEn: cmp.titleEn,
        body: cmp.body,
        bodyEn: cmp.bodyEn,
        image: cmp.image,
        link: cmp.link,
        data: {},
        createdAt: nowIso(),
        read: false,
        uid: target.uid,
      };
      const outcomeRes = await deliverOne(target.uid, target.channel, retryItem, target.retries + 1, dispatchId);
      if (outcomeRes.outcome === 'delivered' || outcomeRes.outcome === 'sent') {
        recoveredCount++;
        cmp.succeededTargets.push({ uid: target.uid, channel: target.channel });
        if (outcomeRes.outcome === 'delivered') {
          cmp.counts.inAppDelivered = (cmp.counts.inAppDelivered ?? 0) + 1;
          cmp.counts.delivered++;
        } else cmp.counts.sent++;
      } else {
        remainingFailed.push({
          ...target,
          retries: target.retries + 1,
          reason: outcomeRes.reason || target.reason,
          permanent: outcomeRes.permanent,
        });
      }
    }

    cmp.failedTargets = remainingFailed;
    cmp.counts.failed = remainingFailed.length;
    cmp.status = finalizeCampaignStatus(cmp);
    cmp.completedAt = nowIso();
    saveCampaigns();
    saveLogs();

    return res.json({
      success: true,
      campaignId: cmp.campaignId,
      retried: retriedCount,
      recovered: recoveredCount,
      remainingFailed: remainingFailed.length,
      campaign: cmp,
    });
  });

  router.post('/api/notifications/hub/campaigns/:id/cancel', requireAdmin, (req: Request, res: Response) => {
    const cmp = campaigns.find((c) => c.campaignId === req.params.id);
    if (!cmp) return res.status(404).json({ success: false, error: 'campaign_not_found' });
    if (cmp.status !== 'Scheduled') {
      return res.status(409).json({ success: false, error: 'only_scheduled_campaigns_can_be_cancelled' });
    }
    queue = queue.filter((q) => q.campaignId !== cmp.campaignId);
    writeJson(P.queue, queue);
    cmp.status = 'Cancelled';
    cmp.completedAt = nowIso();
    saveCampaigns();
    return res.json({ success: true, campaign: cmp });
  });

  // 11. Admin Controls for 45-Minute Gold Reminder & Marketing Notification Types
  router.get('/api/notifications/hub/gold-alert-schedule', requireAdmin, (_req: Request, res: Response) => {
    const intervalMs = Math.max(15, Number(goldAlertConfig.intervalMinutes || 45)) * 60_000;
    const lastMs = goldAlertConfig.lastAlertSentAt ? Date.parse(goldAlertConfig.lastAlertSentAt) : 0;
    const isGoldEnabled =
      goldAlertConfig.enabled !== false && goldAlertConfig.enabledTypes?.GOLD_PRICE_45M_ALERT !== false;
    const nextRunAt = isGoldEnabled ? new Date((lastMs || Date.now()) + intervalMs).toISOString() : null;
    res.json({ success: true, config: goldAlertConfig, nextRunAt });
  });

  router.put('/api/notifications/hub/gold-alert-schedule', requireAdmin, (req: Request, res: Response) => {
    const b = req.body || {};
    if (!goldAlertConfig.enabledTypes) {
      goldAlertConfig.enabledTypes = { ...defaultEnabledTypes };
    }
    if (typeof b.enabled === 'boolean') {
      goldAlertConfig.enabled = b.enabled;
      goldAlertConfig.enabledTypes.GOLD_PRICE_45M_ALERT = b.enabled;
    }
    if (b.intervalMinutes !== undefined && b.intervalMinutes !== null) {
      const iv = Math.round(Number(b.intervalMinutes));
      if (!Number.isFinite(iv) || iv < 15 || iv > 720) {
        return res.status(400).json({ success: false, error: 'intervalMinutes_must_be_15_to_720' });
      }
      goldAlertConfig.intervalMinutes = iv;
    }
    if (b.enabledTypes && typeof b.enabledTypes === 'object') {
      for (const k of ['GOLD_PRICE_45M_ALERT', 'SIGNAL_NEW', 'ARTICLE_PUBLISHED', 'SYSTEM_ANNOUNCEMENT', 'SIGNAL_UPDATES'] as const) {
        if (typeof b.enabledTypes[k] === 'boolean') {
          goldAlertConfig.enabledTypes[k] = b.enabledTypes[k];
          if (k === 'GOLD_PRICE_45M_ALERT') {
            goldAlertConfig.enabled = b.enabledTypes[k];
          }
        }
      }
    }
    saveGoldAlertConfig();
    return res.json({ success: true, config: goldAlertConfig });
  });

  router.post('/api/notifications/hub/gold-alert-schedule/run-now', requireAdmin, rateLimitMiddleware('gold_45m_now', 15, 60_000), async (_req: Request, res: Response) => {
    const r = await runGold45mAlertTick({ forceInterval: true });
    return res.json({ success: true, ...r, config: goldAlertConfig });
  });

  router.get('/api/push/readiness', requireAuth, (_req: Request, res: Response) => {
    res.json(readiness());
  });

  // ------------------------------ Admin Manual Article Notification Center Endpoints ------------------------------
  function getPublishedArticlesList(): PublishedArticleSummary[] {
    try {
      const items = deps.listPublishedArticles?.() || [];
      return items
        .filter((a) => a && a.slug && String(a.status || 'published').toLowerCase() === 'published')
        .sort((a, b) => {
          const da = Date.parse(String(a.publishedAt || a.createdAt || 0)) || 0;
          const db = Date.parse(String(b.publishedAt || b.createdAt || 0)) || 0;
          return db - da;
        });
    } catch {
      return [];
    }
  }

  router.get('/api/notifications/hub/admin/articles', requireAdmin, (_req: Request, res: Response) => {
    const published = getPublishedArticlesList();
    const enriched = published.map((art) => {
      const link = resolveArticleLink({ slug: art.slug, kind: art.kind });
      const ledger = getArticleLedgerEntry(art.id, art.slug);
      const alreadySet = getAlreadyNotifiedUidsForArticle(art.id, art.slug, link);
      const summaryText =
        stripHtmlForSummary(art.shortDescription || '') ||
        stripHtmlForSummary(art.content || '').slice(0, 180);
      return {
        id: art.id,
        slug: art.slug,
        title: art.title,
        titleEn: art.titleEn || '',
        shortDescription: summaryText,
        featuredImage: art.featuredImage || art.coverImageUrl || art.heroImageUrl || '',
        category: art.category || 'news',
        kind: art.kind || 'cms',
        link,
        url: `https://goldpulselive.com${link}`,
        publishedAt: art.publishedAt || art.createdAt || null,
        notificationStatus: {
          alreadyNotified: Boolean(ledger || alreadySet.size > 0),
          notifiedAt: ledger?.notifiedAt || null,
          notifiedUserCount: alreadySet.size,
          lastCampaignId: ledger?.lastCampaignId || null,
          historyCount: ledger?.history?.length || (ledger ? 1 : 0),
        },
      };
    });
    res.json({
      success: true,
      autoArticleNotificationsEnabled: goldAlertConfig.enabledTypes?.ARTICLE_PUBLISHED !== false,
      articles: enriched,
    });
  });

  router.get('/api/notifications/hub/admin/articles/:articleId/estimate', requireAdmin, (req: Request, res: Response) => {
    const rawId = String(req.params.articleId || '').trim();
    const rawMode = String(req.query.audienceMode || 'both').trim();
    const audienceMode: ArticleAudienceMode =
      rawMode === 'app_only' || rawMode === 'web_only' ? rawMode : 'both';

    const published = getPublishedArticlesList();
    const found = published.find((a) => a.id === rawId || a.slug === rawId);
    if (!found) {
      return res.status(404).json({ success: false, error: 'article_not_found' });
    }
    const estimate = estimateArticleRecipients(found, audienceMode);
    return res.json({ success: true, estimate });
  });

  router.post(
    '/api/notifications/hub/admin/articles/send',
    requireAdmin,
    rateLimitMiddleware('admin_article_push', 20, 60_000),
    async (req: Request, res: Response) => {
      const b = req.body || {};
      if (b.confirmed !== true) {
        return res.status(400).json({
          success: false,
          error: 'confirmation_required',
          message: 'يجب تأكيد الإرسال قبل إرسال إشعار المقال.',
        });
      }
      const rawId = String(b.articleId || b.slug || '').trim();
      const customTitle = String(b.title || '').trim();
      const customBody = String(b.body || '').trim();
      const rawMode = String(b.audienceMode || 'both').trim();
      const audienceMode: ArticleAudienceMode =
        rawMode === 'app_only' || rawMode === 'web_only' ? rawMode : 'both';

      if (!rawId) {
        return res.status(400).json({ success: false, error: 'article_required' });
      }
      if (!customTitle || !customBody) {
        return res.status(400).json({ success: false, error: 'title_and_body_required' });
      }

      const published = getPublishedArticlesList();
      const found = published.find((a) => a.id === rawId || a.slug === rawId);
      if (!found) {
        return res.status(404).json({ success: false, error: 'article_not_found' });
      }

      const actorEmail = String((req as any).user?.email || (req as any).user?.username || 'Admin');
      const result = await dispatchArticlePublishedEvent(found, {
        manualArticleSend: true,
        customTitle,
        customBody,
        audienceMode,
        actorEmail,
        source: 'admin_manual_campaign',
      });
      return res.json(result);
    }
  );

  router.get('/api/notifications/hub/admin/articles/history', requireAdmin, (_req: Request, res: Response) => {
    const items: Array<{
      id: string;
      campaignId: string;
      articleId: string;
      slug: string;
      articleTitle: string;
      notificationTitle: string;
      notificationBody: string;
      link: string;
      audienceMode: ArticleAudienceMode;
      source: string;
      actor: string;
      sentAt: string;
      status: string;
      targeted: number;
      succeeded: number;
      androidSucceeded: number;
      webPushSucceeded: number;
      inAppDelivered: number;
      failed: number;
      invalidTokensCleaned: number;
      opened: number;
    }> = [];
    const seenCampaignIds = new Set<string>();

    // 1. Pull structured history from notifiedArticles ledger
    for (const entry of Object.values(notifiedArticles)) {
      for (const h of entry.history || []) {
        if (h.campaignId) seenCampaignIds.add(h.campaignId);
        const matchedCmp = campaigns.find((c) => c.campaignId === h.campaignId);
        items.push({
          id: `${entry.articleId}:${h.campaignId}`,
          campaignId: h.campaignId,
          articleId: entry.articleId,
          slug: entry.slug,
          articleTitle: entry.title,
          notificationTitle: h.title,
          notificationBody: h.body || '',
          link: entry.link || `/news/${entry.slug}`,
          audienceMode: h.audienceMode || 'both',
          source: h.source,
          actor: h.actor,
          sentAt: h.sentAt,
          status: matchedCmp?.status || h.status || 'Sent',
          targeted: h.targeted,
          succeeded: h.succeeded,
          androidSucceeded: h.androidSucceeded,
          webPushSucceeded: h.webPushSucceeded,
          inAppDelivered: h.inAppDelivered,
          failed: h.failed,
          invalidTokensCleaned: h.invalidTokensCleaned,
          opened: Number(matchedCmp?.counts?.opened || 0),
        });
      }
    }

    // 2. Include historical ARTICLE_PUBLISHED campaigns (e.g., auto-published before history array existed)
    for (const c of campaigns) {
      if (c.type !== 'ARTICLE_PUBLISHED' || seenCampaignIds.has(c.campaignId)) continue;
      seenCampaignIds.add(c.campaignId);
      const slug = String(c.link || '').replace(/^\/(news|encyclopedia)\//, '').split('?')[0];
      const ledger = getArticleLedgerEntry(undefined, slug);
      const androidSucc = (c.succeededTargets || []).filter((t) => t.channel === 'mobile_push').length;
      const webSucc = (c.succeededTargets || []).filter((t) => t.channel === 'web_push').length;
      const inAppSucc = (c.succeededTargets || []).filter((t) => t.channel === 'in_app').length;
      const chSet = new Set(c.channels || []);
      const inferredMode: ArticleAudienceMode =
        chSet.has('mobile_push') && chSet.has('web_push')
          ? 'both'
          : chSet.has('mobile_push')
          ? 'app_only'
          : 'web_only';
      items.push({
        id: c.campaignId,
        campaignId: c.campaignId,
        articleId: ledger?.articleId || slug || c.campaignId,
        slug,
        articleTitle: ledger?.title || c.title.replace(/^مقال جديد:\s*/, ''),
        notificationTitle: c.title,
        notificationBody: c.body,
        link: c.link || (slug ? `/news/${slug}` : '/news'),
        audienceMode: inferredMode,
        source: c.source || 'article_auto',
        actor: c.createdBy || 'system',
        sentAt: c.completedAt || c.createdAt,
        status: c.status,
        targeted: Number(c.counts?.targeted || 0),
        succeeded: androidSucc + webSucc || Number(c.counts?.sent || 0),
        androidSucceeded: androidSucc || Number(c.counts?.sent || 0),
        webPushSucceeded: webSucc,
        inAppDelivered: inAppSucc || Number(c.counts?.inAppDelivered || 0),
        failed: Number(c.counts?.failed || 0),
        invalidTokensCleaned: Number(c.counts?.invalidTokensCleaned || 0),
        opened: Number(c.counts?.opened || 0),
      });
    }

    items.sort((a, b) => (Date.parse(b.sentAt || '') || 0) - (Date.parse(a.sentAt || '') || 0));
    res.json({
      success: true,
      autoArticleNotificationsEnabled: goldAlertConfig.enabledTypes?.ARTICLE_PUBLISHED !== false,
      history: items.slice(0, 100),
    });
  });

  router.put('/api/notifications/hub/admin/articles/auto-toggle', requireAdmin, (req: Request, res: Response) => {
    const enabled = Boolean(req.body?.enabled);
    if (!goldAlertConfig.enabledTypes) {
      goldAlertConfig.enabledTypes = { ...defaultEnabledTypes };
    }
    goldAlertConfig.enabledTypes.ARTICLE_PUBLISHED = enabled;
    saveGoldAlertConfig();
    res.json({
      success: true,
      autoArticleNotificationsEnabled: enabled,
    });
  });

  // ------------------------------ Standalone Breaking Push Notifications (No Article Required) ------------------------------
  function estimateBreakingRecipients(opts: {
    audience: Audience;
    audienceMode: ArticleAudienceMode;
    uids?: string[];
    includeInApp?: boolean;
  }) {
    const recipients = resolveRecipients(opts.audience, opts.uids);
    let optedOutCount = 0;
    let eligibleTotal = 0;
    let eligibleAndroidDevices = 0;
    let eligibleWebPushDevices = 0;
    let eligibleInAppUsers = 0;
    let quietHoursCount = 0;

    for (const u of recipients) {
      const uid = uidOf(u);
      if (!isOptedIn(uid, 'SYSTEM_ANNOUNCEMENT')) {
        optedOutCount++;
        continue;
      }
      const ch = resolvedPrefs(uid).channels;
      const activeFcmCount = fcmTokens.filter((t) => t.uid === uid && t.status === 'active' && Boolean(t.token)).length;
      const activeWebCount = pushSubs.filter((s) => s.uid === uid && s.status === 'active' && Boolean(s.endpoint)).length;
      const okApp = activeFcmCount > 0 && ch.mobile_push;
      const okWeb = activeWebCount > 0 && ch.web_push;
      const okInApp = opts.includeInApp !== false && !u?.isAnonymousDevice && ch.in_app;
      const eligiblePush =
        opts.audienceMode === 'app_only'
          ? okApp
          : opts.audienceMode === 'web_only'
          ? okWeb
          : okApp || okWeb;

      if (!eligiblePush && !okInApp) continue;
      if (opts.audienceMode === 'app_only' && !okApp) continue;
      if (opts.audienceMode === 'web_only' && !okWeb) continue;

      eligibleTotal++;
      if (okApp && opts.audienceMode !== 'web_only') eligibleAndroidDevices += activeFcmCount;
      if (okWeb && opts.audienceMode !== 'app_only') eligibleWebPushDevices += activeWebCount;
      if (okInApp) eligibleInAppUsers++;
      if (isWithinQuietHours(uid)) quietHoursCount++;
    }

    return {
      audience: opts.audience,
      audienceMode: opts.audienceMode,
      totalScanned: recipients.length,
      eligibleTotal,
      eligibleAndroidDevices,
      eligibleWebPushDevices,
      eligiblePushDevices: eligibleAndroidDevices + eligibleWebPushDevices,
      eligibleInAppUsers,
      optedOutCount,
      quietHoursCount,
      systemAnnouncementDefaultOptIn: TYPE_MAP.get('SYSTEM_ANNOUNCEMENT')?.defaultOptIn === true,
      readiness: readiness(),
    };
  }

  router.get('/api/notifications/hub/admin/breaking/destinations', requireAdmin, (_req: Request, res: Response) => {
    res.json({
      success: true,
      defaultDestination: DEFAULT_NOTIFICATION_DESTINATION,
      destinations: BREAKING_NOTIFICATION_DESTINATIONS,
      audiences: AUDIENCES,
      readiness: readiness(),
    });
  });

  router.post('/api/notifications/hub/admin/breaking/estimate', requireAdmin, (req: Request, res: Response) => {
    const b = req.body || {};
    const audience: Audience = AUDIENCES.includes(b.audience) ? b.audience : 'all';
    const rawMode = String(b.audienceMode || 'both').trim();
    const audienceMode: ArticleAudienceMode =
      rawMode === 'app_only' || rawMode === 'web_only' ? rawMode : 'both';
    const uids = Array.isArray(b.uids) ? b.uids.map(String) : undefined;
    const includeInApp = b.includeInApp !== false;
    const estimate = estimateBreakingRecipients({ audience, audienceMode, uids, includeInApp });
    res.json({ success: true, estimate });
  });

  router.post(
    '/api/notifications/hub/admin/breaking/send',
    requireAdmin,
    rateLimitMiddleware('admin_breaking_push', 25, 60_000),
    async (req: Request, res: Response) => {
      const b = req.body || {};
      if (b.confirmed !== true) {
        return res.status(400).json({
          success: false,
          deliverySucceeded: false,
          error: 'confirmation_required',
          message: 'يجب تأكيد الإرسال قبل إرسال الإشعار العاجل.',
        });
      }

      const title = String(b.title || '').trim();
      const body = typeof b.body === 'string' ? b.body.trim() : '';
      if (!title || title.length < 2) {
        return res.status(400).json({
          success: false,
          deliverySucceeded: false,
          error: 'title_required',
          message: 'عنوان الإشعار مطلوب.',
        });
      }
      if (title.length > 140) {
        return res.status(400).json({
          success: false,
          deliverySucceeded: false,
          error: 'title_too_long',
          message: 'عنوان الإشعار يجب ألا يتجاوز 140 حرفًا.',
        });
      }
      if (body.length > 300) {
        return res.status(400).json({
          success: false,
          deliverySucceeded: false,
          error: 'body_too_long',
          message: 'نص الرسالة القصيرة يجب ألا يتجاوز 300 حرف.',
        });
      }

      const destination = sanitizeNotificationDestination(b.destination || b.link || DEFAULT_NOTIFICATION_DESTINATION);
      const audience: Audience = AUDIENCES.includes(b.audience) ? b.audience : 'all';
      const uids = Array.isArray(b.uids) ? b.uids.map(String).filter(Boolean) : undefined;
      if (audience === 'custom_uids' && (!uids || uids.length === 0)) {
        return res.status(400).json({
          success: false,
          deliverySucceeded: false,
          error: 'uids_required_for_custom_uids',
          message: 'يرجى تحديد مستخدم واحد على الأقل عند اختيار مستخدمين محددين.',
        });
      }

      const rawMode = String(b.audienceMode || 'both').trim();
      const audienceMode: ArticleAudienceMode =
        rawMode === 'app_only' || rawMode === 'web_only' ? rawMode : 'both';
      const includeInApp = b.includeInApp !== false;

      const selectedChannels: Channel[] = [];
      if (audienceMode === 'both' || audienceMode === 'app_only') selectedChannels.push('mobile_push');
      if (audienceMode === 'both' || audienceMode === 'web_only') selectedChannels.push('web_push');
      if (includeInApp && audienceMode === 'both') selectedChannels.push('in_app');
      if (includeInApp && audienceMode !== 'both' && b.includeInApp === true) selectedChannels.push('in_app');

      const rawScheduledAt = typeof b.scheduledAt === 'string' && b.scheduledAt.trim() ? b.scheduledAt.trim() : '';
      let scheduledIso: string | undefined;
      if (rawScheduledAt) {
        const parsedMs = Date.parse(rawScheduledAt);
        if (!Number.isFinite(parsedMs)) {
          return res.status(400).json({
            success: false,
            deliverySucceeded: false,
            error: 'invalid_scheduled_at',
            message: 'تاريخ ووقت الجدولة غير صالح.',
          });
        }
        if (parsedMs <= Date.now() + 5_000) {
          return res.status(400).json({
            success: false,
            deliverySucceeded: false,
            error: 'scheduled_at_must_be_future',
            message: 'يجب أن يكون وقت الجدولة في المستقبل.',
          });
        }
        scheduledIso = new Date(parsedMs).toISOString();
      }

      const actorEmail = String((req as any).user?.email || (req as any).user?.username || 'Admin');
      const result = await dispatch({
        type: 'SYSTEM_ANNOUNCEMENT',
        title,
        body,
        allowEmptyBody: true,
        standalone: true,
        link: destination,
        audience,
        uids,
        channels: selectedChannels,
        requireActivePushForAudience: audienceMode,
        scheduledAt: scheduledIso,
        dedupeKey: `breaking:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`,
        dedupeWindowMin: 0,
        mirrorToGlobalFeed: b.mirrorToGlobalFeed === true,
        createdBy: actorEmail,
        source: scheduledIso ? 'admin_breaking_scheduled' : 'admin_breaking_push',
        priority: 'high',
        data: {
          standalone: true,
          destination,
          route: destination,
          link: destination,
          audienceMode,
          breakingPush: true,
        },
      });

      if (result?.scheduled) {
        return res.json({
          success: true,
          scheduled: true,
          deliverySucceeded: false,
          status: 'Scheduled',
          campaignId: result.campaignId,
          queueId: result.queueId,
          runAt: result.runAt,
          destination,
          title,
          body,
          audience,
          audienceMode,
        });
      }

      const status = String(result?.campaignStatus || 'Failed');
      const externalPushDelivered = Number(result?.androidSucceeded || 0) + Number(result?.webPushSucceeded || 0);
      const inAppDelivered = Number(result?.inAppDelivered || 0);
      const failedCount = Number(result?.failed || 0);
      const deliverySucceeded =
        status === 'Sent' || (status === 'Partial' && (externalPushDelivered > 0 || inAppDelivered > 0));

      // Honest response: NEVER claim success=true / deliverySucceeded=true when external delivery failed!
      return res.status(status === 'Failed' && result?.permissionDenied ? 502 : 200).json({
        success: deliverySucceeded,
        deliverySucceeded,
        scheduled: false,
        status,
        campaignId: result?.campaignId || null,
        dispatchId: result?.dispatchId || null,
        destination,
        title,
        body,
        audience,
        audienceMode,
        targeted: Number(result?.targeted || 0),
        androidSucceeded: Number(result?.androidSucceeded || 0),
        webPushSucceeded: Number(result?.webPushSucceeded || 0),
        externalPushDelivered,
        inAppDelivered,
        failed: failedCount,
        optedOut: Number(result?.optedOut || 0),
        excluded: Number(result?.excluded || 0),
        invalidTokensCleaned: Number(result?.invalidTokensCleaned || 0),
        permissionDenied: Boolean(result?.permissionDenied),
        permissionDeniedCount: Number(result?.permissionDeniedCount || 0),
        fcmErrorSummary: result?.fcmErrorSummary || null,
        message:
          status === 'Sent'
            ? `تم إرسال الإشعار بنجاح (${externalPushDelivered} دفع خارجي، ${inAppDelivered} داخل التطبيق).`
            : status === 'Partial'
            ? `تسليم جزئي: نجح ${externalPushDelivered} دفع خارجي وفشل ${failedCount}.`
            : status === 'NoRecipients'
            ? 'لا يوجد أجهزة نشطة مؤهلة للاستلام ضمن الجمهور المختار (بعد استبعاد المعطّلين للإشعارات).'
            : result?.permissionDenied
            ? `فشل الإرسال بسبب صلاحيات Firebase FCM (HTTP 403 / cloudmessaging.messages.create). لم يتم حذف أي توكنات صالحة.`
            : `فشل إرسال الإشعار (${result?.fcmErrorSummary?.errorMessage || 'راجع سجل التسليم'}).`,
      });
    }
  );

  router.get('/api/notifications/hub/admin/breaking/history', requireAdmin, (_req: Request, res: Response) => {
    const breakingCampaigns = campaigns.filter(
      (c) => c.source === 'admin_breaking_push' || c.source === 'admin_breaking_scheduled'
    );
    const history = breakingCampaigns.slice(0, 100).map((c) => {
      const androidSucceeded = (c.succeededTargets || []).filter((t) => t.channel === 'mobile_push').length;
      const webPushSucceeded = (c.succeededTargets || []).filter((t) => t.channel === 'web_push').length;
      const inAppDelivered =
        (c.succeededTargets || []).filter((t) => t.channel === 'in_app').length ||
        Number(c.counts?.inAppDelivered || 0);
      const permFail = (c.failedTargets || []).find(
        (f) =>
          f.httpStatus === 403 ||
          String(f.providerErrorCode || '').toUpperCase() === 'PERMISSION_DENIED' ||
          /cloudmessaging\.messages\.create/i.test(String(f.providerErrorMessage || f.reason || ''))
      );
      const firstFail = permFail || (c.failedTargets || [])[0];
      return {
        campaignId: c.campaignId,
        dispatchId: c.dispatchId,
        title: c.title,
        body: c.body || '',
        destination: sanitizeNotificationDestination(c.link || DEFAULT_NOTIFICATION_DESTINATION),
        audience: c.audience,
        channels: c.channels || [],
        status: c.status,
        source: c.source,
        createdBy: c.createdBy,
        createdAt: c.createdAt,
        scheduledAt: c.scheduledAt,
        completedAt: c.completedAt,
        targeted: Number(c.counts?.targeted || 0),
        androidSucceeded,
        webPushSucceeded,
        externalPushDelivered: androidSucceeded + webPushSucceeded,
        inAppDelivered,
        failed: Number(c.counts?.failed || 0),
        optedOut: Number(c.counts?.optedOut || 0),
        excluded: Number(c.counts?.excluded || 0),
        invalidTokensCleaned: Number(c.counts?.invalidTokensCleaned || 0),
        opened: Number(c.counts?.opened || 0),
        permissionDenied: Boolean(permFail),
        errorSummary: firstFail
          ? {
              httpStatus: firstFail.httpStatus ?? null,
              errorCode: firstFail.providerErrorCode || firstFail.reason || 'delivery_failed',
              errorMessage: firstFail.providerErrorMessage || firstFail.reason || '',
            }
          : null,
      };
    });

    const totals = history.reduce(
      (acc, h) => {
        acc.totalSentCampaigns += h.status === 'Sent' || h.status === 'Partial' ? 1 : 0;
        acc.scheduledCount += h.status === 'Scheduled' ? 1 : 0;
        acc.failedCampaigns += h.status === 'Failed' ? 1 : 0;
        acc.externalPushDelivered += h.externalPushDelivered;
        acc.failedDeliveries += h.failed;
        acc.invalidTokensCleaned += h.invalidTokensCleaned;
        acc.opened += h.opened;
        return acc;
      },
      {
        totalSentCampaigns: 0,
        scheduledCount: 0,
        failedCampaigns: 0,
        externalPushDelivered: 0,
        failedDeliveries: 0,
        invalidTokensCleaned: 0,
        opened: 0,
      }
    );

    res.json({
      success: true,
      totals,
      history,
    });
  });

  router.delete(
    '/api/notifications/hub/admin/breaking/scheduled/:campaignId',
    requireAdmin,
    (req: Request, res: Response) => {
      const campaignId = String(req.params.campaignId || '').trim();
      const cmp = campaigns.find(
        (c) =>
          c.campaignId === campaignId &&
          (c.source === 'admin_breaking_push' || c.source === 'admin_breaking_scheduled')
      );
      if (!cmp) {
        return res.status(404).json({ success: false, error: 'breaking_campaign_not_found' });
      }
      if (cmp.status !== 'Scheduled') {
        return res.status(409).json({ success: false, error: 'campaign_not_scheduled', status: cmp.status });
      }
      queue = queue.filter((q) => q.campaignId !== campaignId);
      writeJson(P.queue, queue);
      cmp.status = 'Cancelled';
      cmp.completedAt = nowIso();
      saveCampaigns();
      upsertCampaignSqlite(cmp);
      addLog({
        campaignId,
        type: cmp.type,
        kind: 'cancelled',
        status: 'cancelled',
        audience: cmp.audience,
        title: cmp.title,
      });
      saveLogs();
      return res.json({ success: true, campaignId, status: 'Cancelled' });
    }
  );

  function getSignalNotificationAnalytics() {
    const users = (deps.usersStoreGetter?.() || []).filter((u) => {
      const st = String(u?.status || 'active').toLowerCase();
      return uidOf(u) && st !== 'suspended' && st !== 'banned' && st !== 'deleted';
    });
    const signalOptInUsersCount = users.filter((u) => isOptedIn(uidOf(u), 'SIGNAL_NEW')).length;
    const activeWebPushSubscribers = pushSubs.filter((s) => s.status === 'active').length;
    const activeFcmSubscribers = fcmTokens.filter((t) => t.status === 'active').length;

    const signalCampaigns = campaigns.filter(
      (c) => c.source === 'trading_signal_event' || String(c.type || '').startsWith('SIGNAL_')
    );
    let targetedCount = 0;
    let queuedCount = 0;
    let sentCount = 0;
    let inAppDeliveredCount = 0;
    let deviceConfirmedCount = 0;
    let failedCount = 0;
    let openedCount = 0;

    for (const c of signalCampaigns) {
      targetedCount += c.counts?.targeted || 0;
      queuedCount += typeof c.counts?.queued === 'number' ? c.counts.queued : c.status === 'Scheduled' ? 1 : 0;
      sentCount += c.counts?.sent || 0;
      const cmpInApp =
        typeof c.counts?.inAppDelivered === 'number'
          ? c.counts.inAppDelivered
          : Math.max(0, (c.counts?.delivered || 0) - (c.counts?.deviceConfirmed || 0));
      inAppDeliveredCount += cmpInApp;
      deviceConfirmedCount += c.counts?.deviceConfirmed || 0;
      failedCount += c.counts?.failed || 0;
      openedCount += c.counts?.opened || 0;
    }

    const deliveredCount = inAppDeliveredCount + deviceConfirmedCount;
    const totalDispatched = sentCount + inAppDeliveredCount;
    const openRatePct = totalDispatched > 0 ? Number(((openedCount / totalDispatched) * 100).toFixed(1)) : null;

    return {
      signalOptInUsersCount,
      activeWebPushSubscribers,
      activeFcmSubscribers,
      signalCampaignsCount: signalCampaigns.length,
      targetedCount,
      queuedCount,
      sentCount,
      pushSentCount: sentCount,
      inAppDeliveredCount,
      deviceConfirmedCount,
      deliveredCount,
      failedCount,
      openedCount,
      openRatePct,
      noteAr:
        totalDispatched > 0 || queuedCount > 0
          ? `مجدول/بالانتظار: ${queuedCount} • مرسل للوسيط: ${sentCount} • واصل (داخل التطبيق ${inAppDeliveredCount} + مؤكد على الجهاز ${deviceConfirmedCount}) • مفتوح: ${openedCount} (${openRatePct ?? 0}%).`
          : 'لم تُرسل حملات إشعارات توصيات بعد في السجل الحالي.',
    };
  }

  function purgeUser(userId: string): { fcmRemoved: number; webPushRemoved: number; inboxRemoved: boolean } {
    const cleanUid = String(userId || '').trim();
    if (!cleanUid) return { fcmRemoved: 0, webPushRemoved: 0, inboxRemoved: false };
    const beforeFcm = fcmTokens.length;
    fcmTokens = fcmTokens.filter((t) => t.uid !== cleanUid);
    const fcmRemoved = beforeFcm - fcmTokens.length;
    if (fcmRemoved > 0) saveFcmTokens();

    const beforeWeb = pushSubs.length;
    pushSubs = pushSubs.filter((s) => s.uid !== cleanUid);
    const webPushRemoved = beforeWeb - pushSubs.length;
    if (webPushRemoved > 0) savePushSubs();

    const inboxRemoved = Boolean(inbox[cleanUid]);
    if (inboxRemoved) {
      delete inbox[cleanUid];
      writeJson(P.inbox, inbox);
    }
    if (prefs[cleanUid]) {
      delete prefs[cleanUid];
      writeJson(P.prefs, prefs);
    }
    purgeUserFromNotificationsSqlite(cleanUid);
    return { fcmRemoved, webPushRemoved, inboxRemoved };
  }

  const hub = {
    start,
    stop,
    dispatch,
    dispatchSignalEvent,
    dispatchArticlePublishedEvent,
    getSignalNotificationAnalytics,
    runGold45mAlertTick,
    purgeUser,
    getStorageHealth: getNotificationSqliteHealth,
    getGoldAlertConfig: () => goldAlertConfig,
    setGoldAlertConfig: (patch: Partial<Pick<GoldAlertSchedulerConfig, 'enabled' | 'intervalMinutes' | 'lastAlertSentAt'>>) => {
      if (typeof patch.enabled === 'boolean') goldAlertConfig.enabled = patch.enabled;
      if (typeof patch.intervalMinutes === 'number') goldAlertConfig.intervalMinutes = patch.intervalMinutes;
      if (patch.lastAlertSentAt !== undefined) goldAlertConfig.lastAlertSentAt = patch.lastAlertSentAt;
      saveGoldAlertConfig();
      return goldAlertConfig;
    },
    getCampaigns: () => campaigns,
    readiness,
    tick,
    runDigestTick,
    isWithinQuietHours,
    upsertBrowserSubscription,
  };
  return Object.assign(router, { hub });
}
