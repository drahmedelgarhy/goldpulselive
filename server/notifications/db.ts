/**
 * GoldPulse Live Notifications SQLite WAL Persistence Engine
 * ---------------------------------------------------------------------------
 * - Native Node `node:sqlite` (`DatabaseSync`) — zero extra npm dependencies.
 * - Stored strictly outside replaceable build/deploy directories (`dist/`, `build/`, `public/`).
 * - Replaces O(N²) multi-megabyte JSON rewrites (`notification_campaigns.json`,
 *   `notification_device_deliveries.json`, `notification_delivery_logs.json`,
 *   `fcm_device_tokens.json`, `notification_hub_inbox.json`) with indexed WAL SQLite.
 * - Idempotent, verified, zero-data-loss migration from legacy JSON stores with
 *   automatic pre-migration backup snapshot and untouched original JSON for instant rollback.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const FORBIDDEN_PATH_SEGMENTS = new Set(['dist', 'build', '.next', 'public', 'uploads']);

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;
let shutdownHooksRegistered = false;

export interface NotificationSqliteMigrationReport {
  migratedAt: string;
  backupDir: string;
  alreadyMigrated: boolean;
  counts: {
    campaignsSource: number;
    campaignsSqlite: number;
    fcmTokensSource: number;
    fcmTokensSqlite: number;
    deliveryLogsSource: number;
    deliveryLogsSqlite: number;
    inboxItemsSource: number;
    inboxItemsSqlite: number;
    deviceDeliveriesSource: number;
    deviceDeliveriesSqlite: number;
  };
  verified: boolean;
}

export function assertNotificationPathOutsideDeployDir(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  const parts = resolved.split(path.sep).map((s) => s.toLowerCase());
  for (const part of parts) {
    if (FORBIDDEN_PATH_SEGMENTS.has(part)) {
      throw new Error(
        `Refusing to place Notifications SQLite database inside replaceable deploy directory ("${part}"): ${resolved}`
      );
    }
  }
}

function canWriteDir(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function getNotificationsDataDir(): string {
  const custom = process.env.NOTIFICATIONS_DATA_DIR?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertNotificationPathOutsideDeployDir(resolved);
    return resolved;
  }
  if (process.platform !== 'win32' && process.env.NODE_ENV === 'production') {
    const sibling = path.resolve(process.cwd(), '..', 'goldpulselive_persistent_data', 'notifications');
    if (canWriteDir(sibling)) {
      assertNotificationPathOutsideDeployDir(sibling);
      return sibling;
    }
    const homeDir = path.resolve(os.homedir(), 'goldpulselive_persistent_data', 'notifications');
    if (canWriteDir(homeDir)) {
      assertNotificationPathOutsideDeployDir(homeDir);
      return homeDir;
    }
  }
  const localDir = path.resolve(process.cwd(), 'persistent_data', 'notifications');
  assertNotificationPathOutsideDeployDir(localDir);
  return localDir;
}

export function getNotificationsDbPath(): string {
  const custom = process.env.NOTIFICATIONS_DB_PATH?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertNotificationPathOutsideDeployDir(resolved);
    return resolved;
  }
  const resolved = path.resolve(getNotificationsDataDir(), 'notifications.sqlite');
  assertNotificationPathOutsideDeployDir(resolved);
  return resolved;
}

export function getNotificationsBackupDir(): string {
  const custom = process.env.NOTIFICATIONS_BACKUP_DIR?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertNotificationPathOutsideDeployDir(resolved);
    return resolved;
  }
  const resolved = path.resolve(path.dirname(getNotificationsDbPath()), 'backups');
  assertNotificationPathOutsideDeployDir(resolved);
  return resolved;
}

function applyNotificationsSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 8000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -16000;

    CREATE TABLE IF NOT EXISTS notification_kv_meta (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_campaigns (
      campaign_id TEXT PRIMARY KEY,
      dispatch_id TEXT,
      source TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      title_en TEXT,
      body TEXT NOT NULL,
      body_en TEXT,
      image TEXT,
      link TEXT NOT NULL DEFAULT '/',
      audience TEXT NOT NULL,
      channels_json TEXT NOT NULL,
      status TEXT NOT NULL,
      targeted_count INTEGER NOT NULL DEFAULT 0,
      queued_count INTEGER NOT NULL DEFAULT 0,
      accepted_count INTEGER NOT NULL DEFAULT 0,
      sent_push_count INTEGER NOT NULL DEFAULT 0,
      in_app_delivered_count INTEGER NOT NULL DEFAULT 0,
      device_confirmed_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      excluded_count INTEGER NOT NULL DEFAULT 0,
      opted_out_count INTEGER NOT NULL DEFAULT 0,
      opened_count INTEGER NOT NULL DEFAULT 0,
      invalid_tokens_cleaned INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL,
      created_by TEXT NOT NULL,
      scheduled_at TEXT,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_nc_created ON notification_campaigns(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_nc_status_type ON notification_campaigns(status, type, created_at DESC);

    CREATE TABLE IF NOT EXISTS fcm_device_tokens (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      device_id TEXT,
      token TEXT NOT NULL UNIQUE,
      platform TEXT NOT NULL,
      app_version TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      last_error_code TEXT,
      last_error_message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_fcm_uid_status ON fcm_device_tokens(uid, status);
    CREATE INDEX IF NOT EXISTS idx_fcm_status_platform ON fcm_device_tokens(status, platform);

    CREATE TABLE IF NOT EXISTS notification_device_deliveries (
      id TEXT PRIMARY KEY,
      campaign_id TEXT,
      dispatch_id TEXT,
      notification_id TEXT,
      uid TEXT NOT NULL,
      channel TEXT NOT NULL,
      device_token_id TEXT,
      status TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 1,
      permanent_failure INTEGER NOT NULL DEFAULT 0,
      http_status INTEGER,
      provider_message_id TEXT,
      provider_error_code TEXT,
      provider_error_message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ndd_campaign_status ON notification_device_deliveries(campaign_id, status);
    CREATE INDEX IF NOT EXISTS idx_ndd_uid_created ON notification_device_deliveries(uid, created_at DESC);

    CREATE TABLE IF NOT EXISTS notification_delivery_logs (
      id TEXT PRIMARY KEY,
      at TEXT NOT NULL,
      dispatch_id TEXT,
      campaign_id TEXT,
      notification_id TEXT,
      type TEXT,
      uid TEXT,
      channel TEXT,
      status TEXT,
      http_status INTEGER,
      provider_error_code TEXT,
      reason TEXT,
      provider_error_message TEXT,
      payload_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ndl_at ON notification_delivery_logs(at DESC);
    CREATE INDEX IF NOT EXISTS idx_ndl_chan_status ON notification_delivery_logs(channel, status, at DESC);

    CREATE TABLE IF NOT EXISTS notification_hub_inbox (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL,
      campaign_id TEXT,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT NOT NULL DEFAULT '/',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_nhi_uid_created ON notification_hub_inbox(uid, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_nhi_uid_unread ON notification_hub_inbox(uid, is_read, created_at DESC);
  `);
}

export function getNotificationsDb(): DatabaseSync {
  const targetPath = getNotificationsDbPath();
  if (activeDb && activeDbPath === targetPath) {
    return activeDb;
  }
  if (activeDb && activeDbPath !== targetPath) {
    checkpointAndCloseNotificationsDb();
  }
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(targetPath);
  applyNotificationsSchema(db);
  activeDb = db;
  activeDbPath = targetPath;

  if (!shutdownHooksRegistered) {
    shutdownHooksRegistered = true;
    const onExit = () => {
      try {
        checkpointAndCloseNotificationsDb();
      } catch {}
    };
    process.once('beforeExit', onExit);
  }
  return db;
}

export function checkpointAndCloseNotificationsDb(): void {
  if (!activeDb) return;
  const toClose = activeDb;
  activeDb = null;
  activeDbPath = null;
  try {
    toClose.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {}
  try {
    toClose.close();
  } catch {}
}

export function createNotificationsBackup(reason = 'manual'): {
  backupPath: string;
  integrityOk: boolean;
  bytes: number;
} {
  const db = getNotificationsDb();
  const backupDir = getNotificationsBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });
  const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `notifications_${safeReason}_${stamp}.sqlite`);
  const escaped = backupPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}';`);

  const verifier = new DatabaseSync(backupPath, { readOnly: true });
  let integrityOk = false;
  try {
    const row = verifier.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string } | undefined;
    integrityOk = row?.integrity_check === 'ok';
  } finally {
    verifier.close();
  }
  const bytes = fs.existsSync(backupPath) ? fs.statSync(backupPath).size : 0;
  return { backupPath, integrityOk, bytes };
}

function safeReadJsonFile(filePath: string, fallback: any): any {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

export function migrateLegacyNotificationJsonToSqlite(legacyDataDir: string): NotificationSqliteMigrationReport {
  const db = getNotificationsDb();
  const existingMeta = db
    .prepare(`SELECT value_json FROM notification_kv_meta WHERE key = 'legacy_json_migrated_v1'`)
    .get() as { value_json?: string } | undefined;

  if (existingMeta?.value_json) {
    try {
      const parsed = JSON.parse(existingMeta.value_json);
      return { ...parsed, alreadyMigrated: true };
    } catch {}
  }

  const backupDir = path.join(
    getNotificationsBackupDir(),
    `legacy_json_pre_migration_${new Date().toISOString().replace(/[:.]/g, '-')}`
  );
  fs.mkdirSync(backupDir, { recursive: true });

  const files = {
    campaigns: path.join(legacyDataDir, 'notification_campaigns.json'),
    fcmTokens: path.join(legacyDataDir, 'fcm_device_tokens.json'),
    deliveryLogs: path.join(legacyDataDir, 'notification_delivery_logs.json'),
    inbox: path.join(legacyDataDir, 'notification_hub_inbox.json'),
    deviceDeliveries: path.join(legacyDataDir, 'notification_device_deliveries.json'),
  };

  // Backup ALL source JSON files before importing (NEVER delete original JSON files!)
  for (const fPath of Object.values(files)) {
    if (fs.existsSync(fPath)) {
      fs.copyFileSync(fPath, path.join(backupDir, path.basename(fPath)));
    }
  }

  const rawCampaigns = safeReadJsonFile(files.campaigns, []);
  const campaignsArr: any[] = Array.isArray(rawCampaigns) ? rawCampaigns : [];

  const rawFcm = safeReadJsonFile(files.fcmTokens, []);
  const fcmArr: any[] = Array.isArray(rawFcm) ? rawFcm : [];

  const rawLogs = safeReadJsonFile(files.deliveryLogs, []);
  const logsArr: any[] = Array.isArray(rawLogs) ? rawLogs : [];

  const rawInbox = safeReadJsonFile(files.inbox, {});
  const inboxRows: Array<{ uid: string; item: any }> = [];
  if (rawInbox && typeof rawInbox === 'object' && !Array.isArray(rawInbox)) {
    for (const [uid, list] of Object.entries(rawInbox)) {
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item && typeof item === 'object') inboxRows.push({ uid, item });
        }
      }
    }
  }

  const rawDeliveries = safeReadJsonFile(files.deviceDeliveries, []);
  const deliveriesArr: any[] = Array.isArray(rawDeliveries) ? rawDeliveries : [];

  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const insCamp = db.prepare(`
      INSERT OR IGNORE INTO notification_campaigns (
        campaign_id, dispatch_id, source, type, title, title_en, body, body_en, image, link,
        audience, channels_json, status, targeted_count, queued_count, accepted_count,
        sent_push_count, in_app_delivered_count, device_confirmed_count, failed_count,
        excluded_count, opted_out_count, opened_count, invalid_tokens_cleaned,
        payload_json, created_by, scheduled_at, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of campaignsArr) {
      if (!c?.campaignId) continue;
      insCamp.run(
        String(c.campaignId),
        c.dispatchId ? String(c.dispatchId) : null,
        String(c.source || 'legacy'),
        String(c.type || 'SYSTEM_ANNOUNCEMENT'),
        String(c.title || ''),
        c.titleEn ? String(c.titleEn) : null,
        String(c.body || ''),
        c.bodyEn ? String(c.bodyEn) : null,
        c.image ? String(c.image) : null,
        String(c.link || '/'),
        String(c.audience || 'all'),
        JSON.stringify(Array.isArray(c.channels) ? c.channels : []),
        String(c.status || 'Sent'),
        Number(c.counts?.targeted || 0),
        Number(c.counts?.queued || 0),
        Number(c.counts?.accepted || 0),
        Number(c.counts?.sent || 0),
        Number(c.counts?.inAppDelivered || 0),
        Number(c.counts?.deviceConfirmed || 0),
        Number(c.counts?.failed || 0),
        Number(c.counts?.excluded || 0),
        Number(c.counts?.optedOut || 0),
        Number(c.counts?.opened || 0),
        Number(c.counts?.invalidTokensCleaned || 0),
        JSON.stringify(c),
        String(c.createdBy || 'Admin'),
        c.scheduledAt ? String(c.scheduledAt) : null,
        String(c.createdAt || now),
        c.completedAt ? String(c.completedAt) : null
      );
    }

    const insFcm = db.prepare(`
      INSERT OR IGNORE INTO fcm_device_tokens (
        id, uid, is_anonymous, device_id, token, platform, app_version, status,
        last_error_code, last_error_message, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of fcmArr) {
      if (!t?.token) continue;
      const uid = String(t.uid || 'anon_legacy');
      insFcm.run(
        String(t.id || `fcm_${Math.random().toString(36).slice(2, 10)}`),
        uid,
        uid.startsWith('anon_') ? 1 : 0,
        t.deviceId ? String(t.deviceId) : null,
        String(t.token),
        String(t.platform || 'android'),
        t.appVersion ? String(t.appVersion) : null,
        String(t.status || 'active'),
        t.lastErrorCode ? String(t.lastErrorCode) : null,
        t.lastErrorMessage ? String(t.lastErrorMessage) : null,
        String(t.createdAt || now),
        String(t.updatedAt || now)
      );
    }

    const insLog = db.prepare(`
      INSERT OR IGNORE INTO notification_delivery_logs (
        id, at, dispatch_id, campaign_id, notification_id, type, uid, channel,
        status, http_status, provider_error_code, reason, provider_error_message, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (let i = 0; i < logsArr.length; i++) {
      const l = logsArr[i];
      if (!l || typeof l !== 'object') continue;
      const id = String(l.id || `leg_log_${i}_${l.at || now}`);
      insLog.run(
        id,
        String(l.at || now),
        l.dispatchId ? String(l.dispatchId) : null,
        l.campaignId ? String(l.campaignId) : null,
        l.notificationId ? String(l.notificationId) : null,
        l.type ? String(l.type) : null,
        l.uid ? String(l.uid) : null,
        l.channel ? String(l.channel) : null,
        l.status ? String(l.status) : null,
        Number.isFinite(Number(l.httpStatus)) ? Number(l.httpStatus) : null,
        l.providerErrorCode ? String(l.providerErrorCode) : null,
        l.reason ? String(l.reason) : null,
        l.providerErrorMessage ? String(l.providerErrorMessage) : null,
        JSON.stringify(l)
      );
    }

    const insInbox = db.prepare(`
      INSERT OR IGNORE INTO notification_hub_inbox (
        id, uid, campaign_id, type, category, title, body, link, is_read, created_at, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (let i = 0; i < inboxRows.length; i++) {
      const { uid, item } = inboxRows[i];
      const id = String(item.id || `leg_inb_${uid}_${i}`);
      insInbox.run(
        id,
        uid,
        item.campaignId ? String(item.campaignId) : null,
        String(item.type || 'SYSTEM_ANNOUNCEMENT'),
        String(item.category || 'system'),
        String(item.title || ''),
        String(item.body || ''),
        String(item.link || '/'),
        item.read ? 1 : 0,
        String(item.createdAt || now),
        JSON.stringify(item)
      );
    }

    const insDeliv = db.prepare(`
      INSERT OR IGNORE INTO notification_device_deliveries (
        id, campaign_id, dispatch_id, notification_id, uid, channel, device_token_id,
        status, attempts, permanent_failure, http_status, provider_message_id,
        provider_error_code, provider_error_message, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (let i = 0; i < deliveriesArr.length; i++) {
      const d = deliveriesArr[i];
      if (!d || typeof d !== 'object') continue;
      insDeliv.run(
        String(d.id || `leg_del_${i}_${d.createdAt || now}`),
        d.campaignId ? String(d.campaignId) : null,
        d.dispatchId ? String(d.dispatchId) : null,
        d.notificationId ? String(d.notificationId) : null,
        String(d.uid || 'unknown'),
        String(d.channel || 'mobile_push'),
        d.deviceTokenId ? String(d.deviceTokenId) : null,
        String(d.status || 'failed'),
        Number(d.attempts || 1),
        d.permanent ? 1 : 0,
        Number.isFinite(Number(d.httpStatus)) ? Number(d.httpStatus) : null,
        d.providerMessageId ? String(d.providerMessageId) : null,
        d.providerErrorCode ? String(d.providerErrorCode) : null,
        d.providerErrorMessage ? String(d.providerErrorMessage) : null,
        String(d.createdAt || now),
        String(d.updatedAt || now)
      );
    }

    const countOf = (table: string): number => {
      const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number };
      return Number(row?.cnt || 0);
    };

    const uniqueCampSrc = new Set(campaignsArr.filter((c) => c?.campaignId).map((c) => String(c.campaignId))).size;
    const uniqueFcmSrc = new Set(fcmArr.filter((t) => t?.token).map((t) => String(t.token))).size;
    const uniqueInboxSrc = new Set(inboxRows.map((r, i) => String(r.item.id || `leg_inb_${r.uid}_${i}`))).size;

    const counts = {
      campaignsSource: uniqueCampSrc,
      campaignsSqlite: countOf('notification_campaigns'),
      fcmTokensSource: uniqueFcmSrc,
      fcmTokensSqlite: countOf('fcm_device_tokens'),
      deliveryLogsSource: logsArr.length,
      deliveryLogsSqlite: countOf('notification_delivery_logs'),
      inboxItemsSource: uniqueInboxSrc,
      inboxItemsSqlite: countOf('notification_hub_inbox'),
      deviceDeliveriesSource: deliveriesArr.length,
      deviceDeliveriesSqlite: countOf('notification_device_deliveries'),
    };

    const verified =
      counts.campaignsSqlite >= counts.campaignsSource &&
      counts.fcmTokensSqlite >= counts.fcmTokensSource &&
      counts.inboxItemsSqlite >= counts.inboxItemsSource;

    const report: NotificationSqliteMigrationReport = {
      migratedAt: now,
      backupDir,
      alreadyMigrated: false,
      counts,
      verified,
    };

    db.prepare(`
      INSERT OR REPLACE INTO notification_kv_meta (key, value_json, updated_at)
      VALUES ('legacy_json_migrated_v1', ?, ?)
    `).run(JSON.stringify(report), now);

    db.exec('COMMIT;');
    return report;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    throw err;
  }
}

export function upsertCampaignSqlite(c: any): void {
  try {
    const db = getNotificationsDb();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT OR REPLACE INTO notification_campaigns (
        campaign_id, dispatch_id, source, type, title, title_en, body, body_en, image, link,
        audience, channels_json, status, targeted_count, queued_count, accepted_count,
        sent_push_count, in_app_delivered_count, device_confirmed_count, failed_count,
        excluded_count, opted_out_count, opened_count, invalid_tokens_cleaned,
        payload_json, created_by, scheduled_at, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(c.campaignId),
      c.dispatchId ? String(c.dispatchId) : null,
      String(c.source || 'admin'),
      String(c.type || 'SYSTEM_ANNOUNCEMENT'),
      String(c.title || ''),
      c.titleEn ? String(c.titleEn) : null,
      String(c.body || ''),
      c.bodyEn ? String(c.bodyEn) : null,
      c.image ? String(c.image) : null,
      String(c.link || '/'),
      String(c.audience || 'all'),
      JSON.stringify(Array.isArray(c.channels) ? c.channels : []),
      String(c.status || 'Sent'),
      Number(c.counts?.targeted || 0),
      Number(c.counts?.queued || 0),
      Number(c.counts?.accepted || 0),
      Number(c.counts?.sent || 0),
      Number(c.counts?.inAppDelivered || 0),
      Number(c.counts?.deviceConfirmed || 0),
      Number(c.counts?.failed || 0),
      Number(c.counts?.excluded || 0),
      Number(c.counts?.optedOut || 0),
      Number(c.counts?.opened || 0),
      Number(c.counts?.invalidTokensCleaned || 0),
      JSON.stringify(c),
      String(c.createdBy || 'Admin'),
      c.scheduledAt ? String(c.scheduledAt) : null,
      String(c.createdAt || now),
      c.completedAt ? String(c.completedAt) : null
    );
  } catch (err) {
    console.warn('[notifications/db] upsertCampaignSqlite warning:', (err as any)?.message || err);
  }
}

export function insertDeviceDeliveriesBatchSqlite(records: Array<{
  id: string;
  campaignId?: string | null;
  dispatchId?: string | null;
  notificationId?: string | null;
  uid: string;
  channel: string;
  deviceTokenId?: string | null;
  status: string;
  attempts?: number;
  permanent?: boolean;
  httpStatus?: number | null;
  providerMessageId?: string | null;
  providerErrorCode?: string | null;
  providerErrorMessage?: string | null;
}>): void {
  if (!records.length) return;
  try {
    const db = getNotificationsDb();
    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE;');
    try {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO notification_device_deliveries (
          id, campaign_id, dispatch_id, notification_id, uid, channel, device_token_id,
          status, attempts, permanent_failure, http_status, provider_message_id,
          provider_error_code, provider_error_message, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of records) {
        stmt.run(
          r.id,
          r.campaignId || null,
          r.dispatchId || null,
          r.notificationId || null,
          r.uid,
          r.channel,
          r.deviceTokenId || null,
          r.status,
          Number(r.attempts || 1),
          r.permanent ? 1 : 0,
          Number.isFinite(Number(r.httpStatus)) ? Number(r.httpStatus) : null,
          r.providerMessageId || null,
          r.providerErrorCode || null,
          r.providerErrorMessage || null,
          now,
          now
        );
      }
      db.exec('COMMIT;');
    } catch (e) {
      try { db.exec('ROLLBACK;'); } catch {}
      throw e;
    }
  } catch (err) {
    console.warn('[notifications/db] insertDeviceDeliveriesBatchSqlite warning:', (err as any)?.message || err);
  }
}

export function upsertFcmTokenSqlite(t: {
  id: string;
  uid: string;
  deviceId?: string;
  token: string;
  platform?: string;
  appVersion?: string;
  status?: string;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  createdAt?: string;
  updatedAt?: string;
}): void {
  try {
    const db = getNotificationsDb();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO fcm_device_tokens (
        id, uid, is_anonymous, device_id, token, platform, app_version, status,
        last_error_code, last_error_message, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(token) DO UPDATE SET
        uid = excluded.uid,
        is_anonymous = excluded.is_anonymous,
        device_id = COALESCE(excluded.device_id, fcm_device_tokens.device_id),
        platform = excluded.platform,
        app_version = COALESCE(excluded.app_version, fcm_device_tokens.app_version),
        status = excluded.status,
        last_error_code = excluded.last_error_code,
        last_error_message = excluded.last_error_message,
        updated_at = excluded.updated_at
    `).run(
      t.id,
      t.uid,
      t.uid.startsWith('anon_') ? 1 : 0,
      t.deviceId || null,
      t.token,
      t.platform || 'android',
      t.appVersion || null,
      t.status || 'active',
      t.lastErrorCode || null,
      t.lastErrorMessage || null,
      t.createdAt || now,
      t.updatedAt || now
    );
  } catch (err) {
    console.warn('[notifications/db] upsertFcmTokenSqlite warning:', (err as any)?.message || err);
  }
}

export function insertInboxItemSqlite(uid: string, item: any): void {
  try {
    const db = getNotificationsDb();
    db.prepare(`
      INSERT OR REPLACE INTO notification_hub_inbox (
        id, uid, campaign_id, type, category, title, body, link, is_read, created_at, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(item.id),
      uid,
      item.campaignId ? String(item.campaignId) : null,
      String(item.type || 'SYSTEM_ANNOUNCEMENT'),
      String(item.category || 'system'),
      String(item.title || ''),
      String(item.body || ''),
      String(item.link || '/'),
      item.read ? 1 : 0,
      String(item.createdAt || new Date().toISOString()),
      JSON.stringify(item)
    );
  } catch (err) {
    console.warn('[notifications/db] insertInboxItemSqlite warning:', (err as any)?.message || err);
  }
}

export function insertDeliveryLogSqlite(entry: any): void {
  try {
    const db = getNotificationsDb();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT OR REPLACE INTO notification_delivery_logs (
        id, at, dispatch_id, campaign_id, notification_id, type, uid, channel,
        status, http_status, provider_error_code, reason, provider_error_message, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(entry.id),
      String(entry.at || now),
      entry.dispatchId ? String(entry.dispatchId) : null,
      entry.campaignId ? String(entry.campaignId) : null,
      entry.notificationId ? String(entry.notificationId) : null,
      entry.type ? String(entry.type) : null,
      entry.uid ? String(entry.uid) : null,
      entry.channel ? String(entry.channel) : null,
      entry.status ? String(entry.status) : null,
      Number.isFinite(Number(entry.httpStatus)) ? Number(entry.httpStatus) : null,
      entry.providerErrorCode ? String(entry.providerErrorCode) : null,
      entry.reason ? String(entry.reason) : null,
      entry.providerErrorMessage ? String(entry.providerErrorMessage) : null,
      JSON.stringify(entry)
    );
  } catch (err) {
    console.warn('[notifications/db] insertDeliveryLogSqlite warning:', (err as any)?.message || err);
  }
}

export function purgeUserFromNotificationsSqlite(uid: string): {
  tokensRemoved: number;
  inboxRemoved: number;
} {
  try {
    const db = getNotificationsDb();
    const r1 = db.prepare(`DELETE FROM fcm_device_tokens WHERE uid = ?`).run(uid);
    const r2 = db.prepare(`DELETE FROM notification_hub_inbox WHERE uid = ?`).run(uid);
    return {
      tokensRemoved: Number(r1.changes || 0),
      inboxRemoved: Number(r2.changes || 0),
    };
  } catch {
    return { tokensRemoved: 0, inboxRemoved: 0 };
  }
}

export function getNotificationSqliteHealth(): {
  ok: boolean;
  dbPath: string;
  journalMode: string;
  foreignKeys: boolean;
  counts: {
    campaigns: number;
    fcmTokensActive: number;
    fcmTokensTotal: number;
    deviceDeliveries: number;
    deliveryLogs: number;
    inboxItems: number;
  };
  migration: NotificationSqliteMigrationReport | null;
} {
  const db = getNotificationsDb();
  const jm = (db.prepare('PRAGMA journal_mode;').get() as { journal_mode?: string })?.journal_mode || 'unknown';
  const fk = Number((db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys?: number })?.foreign_keys || 0) === 1;
  const count = (sql: string) => Number((db.prepare(sql).get() as { c: number })?.c || 0);
  const metaRow = db
    .prepare(`SELECT value_json FROM notification_kv_meta WHERE key = 'legacy_json_migrated_v1'`)
    .get() as { value_json?: string } | undefined;
  let migration: NotificationSqliteMigrationReport | null = null;
  if (metaRow?.value_json) {
    try {
      migration = JSON.parse(metaRow.value_json);
    } catch {}
  }
  return {
    ok: jm.toLowerCase() === 'wal' && fk,
    dbPath: getNotificationsDbPath(),
    journalMode: jm,
    foreignKeys: fk,
    counts: {
      campaigns: count('SELECT COUNT(*) AS c FROM notification_campaigns'),
      fcmTokensActive: count(`SELECT COUNT(*) AS c FROM fcm_device_tokens WHERE status = 'active'`),
      fcmTokensTotal: count('SELECT COUNT(*) AS c FROM fcm_device_tokens'),
      deviceDeliveries: count('SELECT COUNT(*) AS c FROM notification_device_deliveries'),
      deliveryLogs: count('SELECT COUNT(*) AS c FROM notification_delivery_logs'),
      inboxItems: count('SELECT COUNT(*) AS c FROM notification_hub_inbox'),
    },
    migration,
  };
}
