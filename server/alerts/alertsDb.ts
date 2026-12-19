import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getUserDataDir } from '../storage/userDataDb';

export interface AlertDeviceRow {
  id: string;
  platform: 'ios' | 'android';
  token: string;
  lang: 'ar' | 'en';
  tz: string;
  user_id: string | null;
  created_at: string;
  updated_at: string;
  disabled: number;
}

export interface PriceAlertRow {
  id: string;
  device_id: string;
  user_id: string | null;
  country: string;
  target_type: 'karat' | 'asset';
  target_key: string;
  condition: 'above' | 'below' | 'pct_change' | 'daily_summary';
  target_value: number;
  pct_threshold: number | null;
  baseline_price: number | null;
  summary_hour: number | null;
  repeat_mode: 'once' | 'daily';
  cooldown_min: number;
  active: number;
  last_triggered_at: string | null;
  last_value: number | null;
  created_at: string;
}

export interface ClientPriceAlert {
  id: string;
  country: string;
  targetType: 'karat' | 'asset';
  targetKey: string;
  condition: 'above' | 'below' | 'pct_change' | 'daily_summary';
  targetValue: number;
  pctThreshold?: number;
  baselinePrice?: number;
  summaryHour?: number;
  repeatMode: 'once' | 'daily';
  cooldownMin: number;
  active: boolean;
  lastTriggeredAt?: string | null;
  createdAt: string;
}

let activeDb: DatabaseSync | null = null;

export function getAlertsDb(): DatabaseSync {
  if (activeDb) return activeDb;
  const dir = getUserDataDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const dbPath = path.join(dir, 'alerts.sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      platform TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      lang TEXT NOT NULL DEFAULT 'ar',
      tz TEXT NOT NULL DEFAULT 'Africa/Cairo',
      user_id TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      user_id TEXT NULL,
      country TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_key TEXT NOT NULL,
      condition TEXT NOT NULL,
      target_value REAL NOT NULL DEFAULT 0,
      pct_threshold REAL NULL,
      baseline_price REAL NULL,
      summary_hour INTEGER NULL,
      repeat_mode TEXT NOT NULL DEFAULT 'once',
      cooldown_min INTEGER NOT NULL DEFAULT 60,
      active INTEGER NOT NULL DEFAULT 1,
      last_triggered_at TEXT NULL,
      last_value REAL NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_alerts_active ON alerts(active);
    CREATE INDEX IF NOT EXISTS idx_alerts_device_id ON alerts(device_id);
    CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id);
  `);
  activeDb = db;
  return db;
}

export function serializeAlert(row: PriceAlertRow): ClientPriceAlert {
  return {
    id: row.id,
    country: row.country,
    targetType: row.target_type,
    targetKey: row.target_key,
    condition: row.condition,
    targetValue: Number(row.target_value || 0),
    ...(row.pct_threshold != null ? { pctThreshold: Number(row.pct_threshold) } : {}),
    ...(row.baseline_price != null ? { baselinePrice: Number(row.baseline_price) } : {}),
    ...(row.summary_hour != null ? { summaryHour: Number(row.summary_hour) } : {}),
    repeatMode: row.repeat_mode === 'daily' ? 'daily' : 'once',
    cooldownMin: Number(row.cooldown_min || 60),
    active: Number(row.active) === 1,
    lastTriggeredAt: row.last_triggered_at || null,
    createdAt: row.created_at,
  };
}

export function upsertDevice(params: {
  platform: 'ios' | 'android';
  token: string;
  lang: 'ar' | 'en';
  tz: string;
  userId?: string | null;
}): AlertDeviceRow {
  const db = getAlertsDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT * FROM devices WHERE token = ? LIMIT 1')
    .get(params.token) as unknown as AlertDeviceRow | undefined;

  if (existing) {
    db.prepare(`
      UPDATE devices
      SET platform = ?, lang = ?, tz = ?, user_id = COALESCE(?, user_id), updated_at = ?, disabled = 0
      WHERE id = ?
    `).run(params.platform, params.lang, params.tz, params.userId || null, now, existing.id);
    return db
      .prepare('SELECT * FROM devices WHERE id = ? LIMIT 1')
      .get(existing.id) as unknown as AlertDeviceRow;
  }

  const newId = `${crypto.randomUUID()}${crypto.randomBytes(16).toString('hex')}`;
  db.prepare(`
    INSERT INTO devices (id, platform, token, lang, tz, user_id, created_at, updated_at, disabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(newId, params.platform, params.token, params.lang, params.tz, params.userId || null, now, now);

  return db
    .prepare('SELECT * FROM devices WHERE id = ? LIMIT 1')
    .get(newId) as unknown as AlertDeviceRow;
}

export function getDeviceById(deviceId: string): AlertDeviceRow | null {
  const db = getAlertsDb();
  const row = db
    .prepare('SELECT * FROM devices WHERE id = ? LIMIT 1')
    .get(deviceId) as unknown as AlertDeviceRow | undefined;
  return row || null;
}

export function disableDevice(deviceId: string): void {
  const db = getAlertsDb();
  db.prepare('UPDATE devices SET disabled = 1, updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    deviceId
  );
}

export function listAlertsForOwner(params: {
  deviceId?: string | null;
  userId?: string | null;
}): PriceAlertRow[] {
  const db = getAlertsDb();
  if (params.deviceId && params.userId) {
    return db
      .prepare('SELECT * FROM alerts WHERE device_id = ? OR user_id = ? ORDER BY created_at DESC')
      .all(params.deviceId, params.userId) as unknown as PriceAlertRow[];
  }
  if (params.userId) {
    return db
      .prepare('SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC')
      .all(params.userId) as unknown as PriceAlertRow[];
  }
  if (params.deviceId) {
    return db
      .prepare('SELECT * FROM alerts WHERE device_id = ? ORDER BY created_at DESC')
      .all(params.deviceId) as unknown as PriceAlertRow[];
  }
  return [];
}

export function countAlertsForDevice(deviceId: string): number {
  const db = getAlertsDb();
  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM alerts WHERE device_id = ?')
    .get(deviceId) as unknown as { cnt: number } | undefined;
  return Number(row?.cnt || 0);
}

export function insertAlert(params: {
  deviceId: string;
  userId?: string | null;
  country: string;
  targetType: 'karat' | 'asset';
  targetKey: string;
  condition: 'above' | 'below' | 'pct_change' | 'daily_summary';
  targetValue: number;
  pctThreshold: number | null;
  baselinePrice: number | null;
  summaryHour: number | null;
  repeatMode: 'once' | 'daily';
  cooldownMin: number;
}): PriceAlertRow {
  const db = getAlertsDb();
  const id = `pa_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO alerts (
      id, device_id, user_id, country, target_type, target_key, condition,
      target_value, pct_threshold, baseline_price, summary_hour,
      repeat_mode, cooldown_min, active, last_triggered_at, last_value, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, NULL, ?)
  `).run(
    id,
    params.deviceId,
    params.userId || null,
    params.country,
    params.targetType,
    params.targetKey,
    params.condition,
    params.targetValue,
    params.pctThreshold,
    params.baselinePrice,
    params.summaryHour,
    params.repeatMode,
    params.cooldownMin,
    now
  );
  return db.prepare('SELECT * FROM alerts WHERE id = ? LIMIT 1').get(id) as unknown as PriceAlertRow;
}

export function getAlertById(id: string): PriceAlertRow | null {
  const db = getAlertsDb();
  const row = db
    .prepare('SELECT * FROM alerts WHERE id = ? LIMIT 1')
    .get(id) as unknown as PriceAlertRow | undefined;
  return row || null;
}

export function setAlertActive(id: string, active: boolean): void {
  const db = getAlertsDb();
  db.prepare('UPDATE alerts SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
}

export function deleteAlertById(id: string): void {
  const db = getAlertsDb();
  db.prepare('DELETE FROM alerts WHERE id = ?').run(id);
}

export function linkDeviceAndAlertsToUser(deviceId: string, userId: string): void {
  const db = getAlertsDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE devices SET user_id = ?, updated_at = ? WHERE id = ?').run(userId, now, deviceId);
  db.prepare('UPDATE alerts SET user_id = ? WHERE device_id = ?').run(userId, deviceId);
}

export function getActiveAlertsWithDevices(): Array<PriceAlertRow & {
  device_platform: string;
  device_token: string;
  device_lang: 'ar' | 'en';
  device_tz: string;
  device_disabled: number;
}> {
  const db = getAlertsDb();
  return db
    .prepare(`
      SELECT a.*,
             d.platform AS device_platform,
             d.token AS device_token,
             d.lang AS device_lang,
             d.tz AS device_tz,
             d.disabled AS device_disabled
      FROM alerts a
      JOIN devices d ON d.id = a.device_id
      WHERE a.active = 1 AND d.disabled = 0
    `)
    .all() as unknown as Array<
    PriceAlertRow & {
      device_platform: string;
      device_token: string;
      device_lang: 'ar' | 'en';
      device_tz: string;
      device_disabled: number;
    }
  >;
}

export function updateAlertAfterEval(params: {
  id: string;
  lastValue: number | null;
  triggered?: boolean;
  deactivate?: boolean;
  newBaseline?: number | null;
}): void {
  const db = getAlertsDb();
  if (params.triggered) {
    const now = new Date().toISOString();
    if (params.deactivate) {
      db.prepare('UPDATE alerts SET last_value = ?, last_triggered_at = ?, active = 0 WHERE id = ?').run(
        params.lastValue,
        now,
        params.id
      );
    } else if (params.newBaseline != null) {
      db.prepare('UPDATE alerts SET last_value = ?, last_triggered_at = ?, baseline_price = ? WHERE id = ?').run(
        params.lastValue,
        now,
        params.newBaseline,
        params.id
      );
    } else {
      db.prepare('UPDATE alerts SET last_value = ?, last_triggered_at = ? WHERE id = ?').run(
        params.lastValue,
        now,
        params.id
      );
    }
    return;
  }
  if (params.newBaseline != null) {
    db.prepare('UPDATE alerts SET last_value = ?, baseline_price = ? WHERE id = ?').run(
      params.lastValue,
      params.newBaseline,
      params.id
    );
  } else {
    db.prepare('UPDATE alerts SET last_value = ? WHERE id = ?').run(params.lastValue, params.id);
  }
}

export function purgeAlertsForUser(userId: string): number {
  const clean = String(userId || '').trim();
  if (!clean) return 0;
  const db = getAlertsDb();
  const resAlerts = db.prepare('DELETE FROM alerts WHERE user_id = ?').run(clean);
  db.prepare('DELETE FROM devices WHERE user_id = ?').run(clean);
  return Number(resAlerts?.changes || 0);
}
