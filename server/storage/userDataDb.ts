/**
 * GoldPulse Live Platform User Data SQLite WAL Persistence Engine
 * ---------------------------------------------------------------------------
 * Persistent, ACID, indexed SQLite WAL store (native `node:sqlite`) for:
 *  1. Gold Wallet / Virtual Portfolio (holdings, daily snapshots, Zakat config)
 *  2. AI Chart Analyst history (strict per-user storage — no global 300-item eviction!)
 *  3. Price Alerts (per-user authenticated persistence)
 *  4. Watchlist items (per-user authenticated persistence)
 *  5. User Preferences (language, theme, preferred country, display currency, timezone)
 *
 * Safety & Migration Guarantees:
 * - Stored strictly outside replaceable build/deploy directories (`dist/`, `build/`, `public/`).
 * - Automatic timestamped pre-migration backup of legacy JSON files before first import.
 * - Original legacy JSON files are NEVER deleted or overwritten during migration (instant rollback).
 * - Hot consistent backups via `VACUUM INTO` + `PRAGMA integrity_check`.
 * - Every query strictly enforces `user_id = ?` for complete account isolation.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const FORBIDDEN_PATH_SEGMENTS = new Set(['dist', 'build', '.next', 'public', 'uploads']);

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;
let shutdownHooksRegistered = false;

export interface UserDataMigrationReport {
  migratedAt: string;
  backupDir: string;
  alreadyMigrated: boolean;
  portfolioUsersSource: number;
  portfolioHoldingsSource: number;
  portfolioHoldingsSqlite: number;
  chartAnalysesSource: number;
  chartAnalysesSqlite: number;
  verified: boolean;
}

export function assertUserDataPathOutsideDeployDir(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  const parts = resolved.split(path.sep).map((s) => s.toLowerCase());
  for (const part of parts) {
    if (FORBIDDEN_PATH_SEGMENTS.has(part)) {
      throw new Error(
        `Refusing to place Platform User Data SQLite database inside replaceable deploy directory ("${part}"): ${resolved}`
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

export function getUserDataDir(): string {
  const custom = process.env.PLATFORM_USER_DATA_DIR?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertUserDataPathOutsideDeployDir(resolved);
    return resolved;
  }
  if (process.platform !== 'win32' && process.env.NODE_ENV === 'production') {
    const sibling = path.resolve(process.cwd(), '..', 'goldpulselive_persistent_data', 'user_data');
    if (canWriteDir(sibling)) {
      assertUserDataPathOutsideDeployDir(sibling);
      return sibling;
    }
    const homeDir = path.resolve(os.homedir(), 'goldpulselive_persistent_data', 'user_data');
    if (canWriteDir(homeDir)) {
      assertUserDataPathOutsideDeployDir(homeDir);
      return homeDir;
    }
  }
  const localDir = path.resolve(process.cwd(), 'persistent_data', 'user_data');
  assertUserDataPathOutsideDeployDir(localDir);
  return localDir;
}

export function getUserDataDbPath(): string {
  const custom = process.env.PLATFORM_USER_DATA_DB_PATH?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertUserDataPathOutsideDeployDir(resolved);
    return resolved;
  }
  const resolved = path.resolve(getUserDataDir(), 'platform_user_data.sqlite');
  assertUserDataPathOutsideDeployDir(resolved);
  return resolved;
}

export function getUserDataBackupDir(): string {
  const resolved = path.resolve(path.dirname(getUserDataDbPath()), 'backups');
  assertUserDataPathOutsideDeployDir(resolved);
  return resolved;
}

function applySchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 8000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -16000;

    CREATE TABLE IF NOT EXISTS user_data_meta (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_portfolio_holdings (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL,
      metal TEXT NOT NULL,
      karat TEXT NOT NULL,
      purity REAL NOT NULL,
      weight_grams REAL NOT NULL,
      qty_count INTEGER NOT NULL DEFAULT 1,
      buy_price REAL NOT NULL DEFAULT 0,
      workmanship_paid REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'EGP',
      country_slug TEXT,
      acquired_at TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      thumbnail_data_url TEXT,
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE INDEX IF NOT EXISTS idx_uph_user_updated ON user_portfolio_holdings(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_uph_category ON user_portfolio_holdings(category);

    CREATE TABLE IF NOT EXISTS user_portfolio_snapshots (
      user_id TEXT NOT NULL,
      date TEXT NOT NULL,
      total_value_usd REAL NOT NULL,
      total_cost_usd REAL NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, date)
    );
    CREATE INDEX IF NOT EXISTS idx_ups_user_date ON user_portfolio_snapshots(user_id, date ASC);

    CREATE TABLE IF NOT EXISTS user_portfolio_zakat (
      user_id TEXT PRIMARY KEY,
      nisab_standard TEXT NOT NULL DEFAULT 'gold_85g',
      hawl_completed INTEGER NOT NULL DEFAULT 0,
      hawl_start_date TEXT,
      include_personal_jewelry INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_chart_analyses (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      symbol TEXT NOT NULL DEFAULT '',
      timeframe TEXT NOT NULL DEFAULT '',
      signal TEXT NOT NULL DEFAULT '',
      confidence REAL NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE INDEX IF NOT EXISTS idx_uca_user_created ON user_chart_analyses(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_price_alerts (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      asset_name TEXT NOT NULL,
      symbol TEXT NOT NULL,
      condition TEXT NOT NULL,
      target_price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_triggered INTEGER NOT NULL DEFAULT 0,
      triggered_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE INDEX IF NOT EXISTS idx_upa_user_updated ON user_price_alerts(user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS user_watchlist_items (
      user_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'gold',
      target_price REAL,
      alert_direction TEXT,
      notes TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL,
      added_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, item_id)
    );
    CREATE INDEX IF NOT EXISTS idx_uwi_user_added ON user_watchlist_items(user_id, added_at DESC);

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY,
      language TEXT,
      theme TEXT,
      preferred_country TEXT,
      display_currency TEXT,
      timezone TEXT,
      extra_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );
  `);
}

function registerShutdownHooks(): void {
  if (shutdownHooksRegistered) return;
  shutdownHooksRegistered = true;
  const closeSafely = () => {
    try {
      if (activeDb) {
        try {
          activeDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        } catch {
          // ignore checkpoint failure on shutdown
        }
        activeDb.close();
        activeDb = null;
        activeDbPath = null;
      }
    } catch {
      // ignore close failure on shutdown
    }
  };
  process.once('beforeExit', closeSafely);
  process.once('SIGINT', () => {
    closeSafely();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    closeSafely();
    process.exit(0);
  });
}

export function getUserDataDb(): DatabaseSync {
  const dbPath = getUserDataDbPath();
  if (activeDb && activeDbPath === dbPath) {
    return activeDb;
  }
  if (activeDb && activeDbPath !== dbPath) {
    try {
      activeDb.close();
    } catch {
      // ignore
    }
    activeDb = null;
    activeDbPath = null;
  }
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  applySchema(db);
  activeDb = db;
  activeDbPath = dbPath;
  registerShutdownHooks();
  ensureLegacyUserDataMigrated(db);
  return db;
}

export function closeUserDataDb(): void {
  if (!activeDb) return;
  try {
    try {
      activeDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // ignore
    }
    activeDb.close();
  } finally {
    activeDb = null;
    activeDbPath = null;
  }
}

export function createUserDataHotBackup(label = 'manual'): { backupPath: string; verified: boolean; sizeBytes: number } {
  const db = getUserDataDb();
  const backupDir = getUserDataBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `platform_user_data_${safeLabel}_${stamp}.sqlite`);
  const escaped = backupPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
  const checkDb = new DatabaseSync(backupPath, { readOnly: true });
  let verified = false;
  try {
    const row = checkDb.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string } | undefined;
    verified = row?.integrity_check === 'ok';
  } finally {
    checkDb.close();
  }
  const sizeBytes = fs.existsSync(backupPath) ? fs.statSync(backupPath).size : 0;
  return { backupPath, verified, sizeBytes };
}

function readJsonSafe(filePath: string): any | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

export function ensureLegacyUserDataMigrated(dbInstance?: DatabaseSync): UserDataMigrationReport {
  const db = dbInstance || getUserDataDb();
  const existingMeta = db
    .prepare(`SELECT value_json FROM user_data_meta WHERE key = 'legacy_json_migration_v1'`)
    .get() as { value_json?: string } | undefined;

  if (existingMeta?.value_json) {
    try {
      const prev = JSON.parse(existingMeta.value_json) as UserDataMigrationReport;
      if (prev.verified) {
        return { ...prev, alreadyMigrated: true };
      }
    } catch {
      // re-verify below
    }
  }

  const portfolioJsonPath =
    process.env.LEGACY_PORTFOLIO_JSON_PATH?.trim() ||
    path.join(process.cwd(), 'server', 'data', 'user_portfolios_store.json');
  const chartJsonPath =
    process.env.LEGACY_CHART_HISTORY_JSON_PATH?.trim() ||
    path.join(process.cwd(), 'src', 'data', 'chart_analyst_history.json');

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(getUserDataBackupDir(), `legacy_user_data_pre_migration_${stamp}`);
  let backedUpAny = false;
  for (const srcPath of [portfolioJsonPath, chartJsonPath]) {
    if (fs.existsSync(srcPath)) {
      if (!backedUpAny) {
        fs.mkdirSync(backupDir, { recursive: true });
        backedUpAny = true;
      }
      fs.copyFileSync(srcPath, path.join(backupDir, path.basename(srcPath)));
    }
  }

  const legacyPortfolio = readJsonSafe(portfolioJsonPath);
  const legacyCharts = readJsonSafe(chartJsonPath);

  let portfolioUsersSource = 0;
  let portfolioHoldingsSource = 0;
  let chartAnalysesSource = 0;

  const insertHolding = db.prepare(`
    INSERT OR IGNORE INTO user_portfolio_holdings (
      id, user_id, title, category, type, metal, karat, purity, weight_grams, qty_count,
      buy_price, workmanship_paid, currency, country_slug, acquired_at, notes,
      thumbnail_data_url, updated_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSnapshot = db.prepare(`
    INSERT OR IGNORE INTO user_portfolio_snapshots (
      user_id, date, total_value_usd, total_cost_usd, updated_at
    ) VALUES (?, ?, ?, ?, ?)
  `);

  const insertZakat = db.prepare(`
    INSERT OR IGNORE INTO user_portfolio_zakat (
      user_id, nisab_standard, hawl_completed, hawl_start_date, include_personal_jewelry, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertChart = db.prepare(`
    INSERT OR IGNORE INTO user_chart_analyses (
      id, user_id, symbol, timeframe, signal, confidence, payload_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    if (legacyPortfolio && typeof legacyPortfolio === 'object' && legacyPortfolio.users && typeof legacyPortfolio.users === 'object') {
      for (const [rawUserId, rawBucket] of Object.entries<any>(legacyPortfolio.users)) {
        const userId = String(rawUserId || '').trim();
        if (!userId || !rawBucket || typeof rawBucket !== 'object') continue;
        portfolioUsersSource += 1;
        const holdings = Array.isArray(rawBucket.holdings) ? rawBucket.holdings : [];
        for (const h of holdings) {
          if (!h || typeof h !== 'object') continue;
          const id = String(h.id || '').trim() || `gp_hold_${crypto.randomBytes(6).toString('hex')}`;
          const title = String(h.title || '').trim() || 'Gold Item';
          const weightGrams = Number(h.weightGrams);
          if (!Number.isFinite(weightGrams) || weightGrams <= 0) continue;
          portfolioHoldingsSource += 1;
          insertHolding.run(
            id,
            userId,
            title.slice(0, 120),
            String(h.category || 'gold_24k_bar'),
            String(h.type || 'bar'),
            String(h.metal || 'gold'),
            String(h.karat || '24K'),
            Number.isFinite(Number(h.purity)) ? Number(h.purity) : 1.0,
            Number(weightGrams.toFixed(4)),
            Math.max(1, Math.floor(Number(h.qtyCount) || 1)),
            Math.max(0, Number(h.buyPrice) || 0),
            Math.max(0, Number(h.workmanshipPaid) || 0),
            String(h.currency || 'USD').toUpperCase(),
            typeof h.countrySlug === 'string' ? h.countrySlug : null,
            typeof h.acquiredAt === 'string' && h.acquiredAt ? h.acquiredAt.slice(0, 10) : nowIso.slice(0, 10),
            typeof h.notes === 'string' ? h.notes.slice(0, 500) : '',
            typeof h.thumbnailDataUrl === 'string' ? h.thumbnailDataUrl : null,
            typeof h.updatedAt === 'string' && h.updatedAt ? h.updatedAt : nowIso,
            typeof h.updatedAt === 'string' && h.updatedAt ? h.updatedAt : nowIso
          );
        }

        const snapshots = Array.isArray(rawBucket.snapshots) ? rawBucket.snapshots : [];
        for (const s of snapshots) {
          if (!s || typeof s !== 'object' || !s.date) continue;
          insertSnapshot.run(
            userId,
            String(s.date).slice(0, 10),
            Number(s.totalValueUsd) || 0,
            Number(s.totalCostUsd) || 0,
            String(s.updatedAt || nowIso)
          );
        }

        if (rawBucket.zakatConfig && typeof rawBucket.zakatConfig === 'object') {
          insertZakat.run(
            userId,
            rawBucket.zakatConfig.nisabStandard === 'silver_595g' ? 'silver_595g' : 'gold_85g',
            rawBucket.zakatConfig.hawlCompleted ? 1 : 0,
            typeof rawBucket.zakatConfig.hawlStartDate === 'string'
              ? rawBucket.zakatConfig.hawlStartDate.slice(0, 10)
              : null,
            rawBucket.zakatConfig.includePersonalJewelry ? 1 : 0,
            String(rawBucket.zakatConfig.updatedAt || nowIso)
          );
        }
      }
    }

    if (Array.isArray(legacyCharts)) {
      for (const rec of legacyCharts) {
        if (!rec || typeof rec !== 'object') continue;
        const userId = String(rec.userId || '').trim();
        const id = String(rec.id || '').trim();
        if (!userId || !id) continue;
        chartAnalysesSource += 1;
        const createdAt =
          typeof rec.createdAt === 'string' && rec.createdAt
            ? rec.createdAt
            : typeof rec.timestamp === 'number'
              ? new Date(rec.timestamp).toISOString()
              : nowIso;
        insertChart.run(
          id,
          userId,
          String(rec.symbol || ''),
          String(rec.timeframe || ''),
          String(rec.signal || ''),
          Number(rec.confidence) || 0,
          JSON.stringify(rec),
          createdAt
        );
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }

  const holdingsCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM user_portfolio_holdings')
    .get() as { cnt: number };
  const chartsCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM user_chart_analyses')
    .get() as { cnt: number };

  const report: UserDataMigrationReport = {
    migratedAt: nowIso,
    backupDir: backedUpAny ? backupDir : '',
    alreadyMigrated: false,
    portfolioUsersSource,
    portfolioHoldingsSource,
    portfolioHoldingsSqlite: Number(holdingsCountRow?.cnt || 0),
    chartAnalysesSource,
    chartAnalysesSqlite: Number(chartsCountRow?.cnt || 0),
    verified:
      Number(holdingsCountRow?.cnt || 0) >= portfolioHoldingsSource &&
      Number(chartsCountRow?.cnt || 0) >= chartAnalysesSource,
  };

  db.prepare(
    `INSERT OR REPLACE INTO user_data_meta (key, value_json, updated_at) VALUES ('legacy_json_migration_v1', ?, ?)`
  ).run(JSON.stringify(report), nowIso);

  return report;
}

// ============================================================================
// CHART ANALYST PERSISTENCE (Per-User SQLite WAL, zero 300-record eviction!)
// ============================================================================
export function saveUserChartAnalysis(userId: string, record: Record<string, any>): void {
  const cleanUid = String(userId || '').trim();
  const id = String(record?.id || '').trim() || `ca_${crypto.randomBytes(6).toString('hex')}`;
  if (!cleanUid) return;
  const db = getUserDataDb();
  const createdAt =
    typeof record.createdAt === 'string' && record.createdAt
      ? record.createdAt
      : typeof record.timestamp === 'number'
        ? new Date(record.timestamp).toISOString()
        : new Date().toISOString();
  const payload: Record<string, any> = { ...record, id, userId: cleanUid, createdAt };
  db.prepare(`
    INSERT OR REPLACE INTO user_chart_analyses (
      id, user_id, symbol, timeframe, signal, confidence, payload_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    cleanUid,
    String(payload.symbol || '').slice(0, 60),
    String(payload.timeframe || '').slice(0, 32),
    String(payload.signal || '').slice(0, 32),
    Number(payload.confidence) || 0,
    JSON.stringify(payload),
    createdAt
  );
}

export function listUserChartAnalyses(userId: string, limit = 100): any[] {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return [];
  const db = getUserDataDb();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT payload_json FROM user_chart_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
    )
    .all(cleanUid, safeLimit) as Array<{ payload_json: string }>;
  const out: any[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(r.payload_json));
    } catch {
      // skip malformed
    }
  }
  return out;
}

export function deleteUserChartAnalysis(userId: string, analysisId: string): boolean {
  const cleanUid = String(userId || '').trim();
  const cleanId = String(analysisId || '').trim();
  if (!cleanUid || !cleanId) return false;
  const db = getUserDataDb();
  const res = db
    .prepare(`DELETE FROM user_chart_analyses WHERE user_id = ? AND id = ?`)
    .run(cleanUid, cleanId);
  return Number(res.changes || 0) > 0;
}

export function clearUserChartAnalyses(userId: string): number {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return 0;
  const db = getUserDataDb();
  const res = db.prepare(`DELETE FROM user_chart_analyses WHERE user_id = ?`).run(cleanUid);
  return Number(res.changes || 0);
}

// ============================================================================
// PRICE ALERTS PERSISTENCE (Per-User SQLite WAL)
// ============================================================================
export interface PersistedPriceAlert {
  id: string;
  userId: string;
  assetId: string;
  assetName: string;
  symbol: string;
  condition: 'above' | 'below';
  targetPrice: number;
  currency: string;
  isActive: boolean;
  isTriggered: boolean;
  triggeredAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export function listUserPriceAlerts(userId: string): PersistedPriceAlert[] {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return [];
  const db = getUserDataDb();
  const rows = db
    .prepare(`SELECT payload_json FROM user_price_alerts WHERE user_id = ? ORDER BY updated_at DESC`)
    .all(cleanUid) as Array<{ payload_json: string }>;
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload_json) as PersistedPriceAlert;
      } catch {
        return null;
      }
    })
    .filter((v): v is PersistedPriceAlert => Boolean(v));
}

export function upsertUserPriceAlert(userId: string, raw: Record<string, any>): PersistedPriceAlert | null {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid || !raw || typeof raw !== 'object') return null;
  const targetPrice = Number(raw.targetPrice);
  if (!Number.isFinite(targetPrice) || targetPrice <= 0) return null;
  const nowIso = new Date().toISOString();
  const id =
    typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(raw.id.trim())
      ? raw.id.trim()
      : `alert_${crypto.randomBytes(6).toString('hex')}`;
  const assetId = String(raw.assetId || raw.symbol || 'XAU').trim().slice(0, 64);
  const assetName = String(raw.assetName || raw.symbol || assetId).trim().slice(0, 100);
  const symbol = String(raw.symbol || assetId).trim().slice(0, 32);
  const condition: 'above' | 'below' = raw.condition === 'below' ? 'below' : 'above';
  const currency = String(raw.currency || 'USD').trim().toUpperCase().slice(0, 10);
  const isActive = raw.isActive === undefined ? true : Boolean(raw.isActive);
  const isTriggered = Boolean(raw.isTriggered);
  const triggeredAt = typeof raw.triggeredAt === 'string' && raw.triggeredAt ? raw.triggeredAt : undefined;
  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 300) : '';
  const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso;

  const record: PersistedPriceAlert = {
    ...raw,
    id,
    userId: cleanUid,
    assetId,
    assetName,
    symbol,
    condition,
    targetPrice: Number(targetPrice.toFixed(6)),
    currency,
    isActive,
    isTriggered,
    triggeredAt,
    notes,
    createdAt,
    updatedAt: nowIso,
  };

  const db = getUserDataDb();
  db.prepare(`
    INSERT OR REPLACE INTO user_price_alerts (
      id, user_id, asset_id, asset_name, symbol, condition, target_price, currency,
      is_active, is_triggered, triggered_at, notes, payload_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    record.id,
    cleanUid,
    record.assetId,
    record.assetName,
    record.symbol,
    record.condition,
    record.targetPrice,
    record.currency,
    record.isActive ? 1 : 0,
    record.isTriggered ? 1 : 0,
    record.triggeredAt || null,
    record.notes || '',
    JSON.stringify(record),
    record.createdAt,
    record.updatedAt
  );
  return record;
}

export function deleteUserPriceAlert(userId: string, alertId: string): boolean {
  const cleanUid = String(userId || '').trim();
  const cleanId = String(alertId || '').trim();
  if (!cleanUid || !cleanId) return false;
  const db = getUserDataDb();
  const res = db.prepare(`DELETE FROM user_price_alerts WHERE user_id = ? AND id = ?`).run(cleanUid, cleanId);
  return Number(res.changes || 0) > 0;
}

// ============================================================================
// WATCHLIST PERSISTENCE (Per-User SQLite WAL)
// ============================================================================
export interface PersistedWatchlistItem {
  id: string;
  symbol: string;
  name: string;
  type: string;
  targetPrice?: number;
  alertDirection?: 'above' | 'below';
  notes?: string;
  addedAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export function listUserWatchlist(userId: string): PersistedWatchlistItem[] {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return [];
  const db = getUserDataDb();
  const rows = db
    .prepare(`SELECT payload_json FROM user_watchlist_items WHERE user_id = ? ORDER BY added_at DESC`)
    .all(cleanUid) as Array<{ payload_json: string }>;
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload_json) as PersistedWatchlistItem;
      } catch {
        return null;
      }
    })
    .filter((v): v is PersistedWatchlistItem => Boolean(v));
}

export function upsertUserWatchlistItem(userId: string, raw: Record<string, any>): PersistedWatchlistItem | null {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid || !raw || typeof raw !== 'object') return null;
  const itemId = String(raw.id || raw.symbol || '').trim().slice(0, 80);
  if (!itemId) return null;
  const nowIso = new Date().toISOString();
  const symbol = String(raw.symbol || itemId).trim().slice(0, 40);
  const name = String(raw.name || symbol).trim().slice(0, 120);
  const type = String(raw.type || 'gold').trim().slice(0, 32);
  const targetPrice =
    raw.targetPrice !== undefined && raw.targetPrice !== null && Number.isFinite(Number(raw.targetPrice))
      ? Number(raw.targetPrice)
      : undefined;
  const alertDirection =
    raw.alertDirection === 'above' || raw.alertDirection === 'below' ? raw.alertDirection : undefined;
  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 300) : '';
  const addedAt = typeof raw.addedAt === 'string' && raw.addedAt ? raw.addedAt : nowIso;

  const record: PersistedWatchlistItem = {
    ...raw,
    id: itemId,
    symbol,
    name,
    type,
    ...(targetPrice !== undefined ? { targetPrice } : {}),
    ...(alertDirection ? { alertDirection } : {}),
    notes,
    addedAt,
    updatedAt: nowIso,
  };

  const db = getUserDataDb();
  db.prepare(`
    INSERT OR REPLACE INTO user_watchlist_items (
      user_id, item_id, symbol, name, type, target_price, alert_direction, notes, payload_json, added_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    cleanUid,
    record.id,
    record.symbol,
    record.name,
    record.type,
    record.targetPrice ?? null,
    record.alertDirection ?? null,
    record.notes || '',
    JSON.stringify(record),
    record.addedAt,
    record.updatedAt
  );
  return record;
}

export function deleteUserWatchlistItem(userId: string, itemId: string): boolean {
  const cleanUid = String(userId || '').trim();
  const cleanId = String(itemId || '').trim();
  if (!cleanUid || !cleanId) return false;
  const db = getUserDataDb();
  const res = db
    .prepare(`DELETE FROM user_watchlist_items WHERE user_id = ? AND item_id = ?`)
    .run(cleanUid, cleanId);
  return Number(res.changes || 0) > 0;
}

export function replaceUserWatchlist(userId: string, items: Record<string, any>[]): PersistedWatchlistItem[] {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return [];
  const db = getUserDataDb();
  const saved: PersistedWatchlistItem[] = [];
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`DELETE FROM user_watchlist_items WHERE user_id = ?`).run(cleanUid);
    for (const raw of (items || []).slice(0, 200)) {
      const rec = upsertUserWatchlistItem(cleanUid, raw);
      if (rec) saved.push(rec);
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
  return saved;
}

// ============================================================================
// USER PREFERENCES PERSISTENCE (Per-User SQLite WAL)
// ============================================================================
export interface PersistedUserPreferences {
  userId: string;
  language?: string;
  theme?: 'dark' | 'light';
  preferredCountry?: string;
  displayCurrency?: string;
  timezone?: string;
  extra?: Record<string, unknown>;
  updatedAt: string;
}

export function getUserPreferences(userId: string): PersistedUserPreferences | null {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return null;
  const db = getUserDataDb();
  const row = db
    .prepare(
      `SELECT user_id, language, theme, preferred_country, display_currency, timezone, extra_json, updated_at
       FROM user_preferences WHERE user_id = ?`
    )
    .get(cleanUid) as any;
  if (!row) return null;
  let extra: Record<string, unknown> = {};
  try {
    extra = JSON.parse(row.extra_json || '{}');
  } catch {
    extra = {};
  }
  return {
    userId: row.user_id,
    language: row.language || undefined,
    theme: row.theme === 'light' || row.theme === 'dark' ? row.theme : undefined,
    preferredCountry: row.preferred_country || undefined,
    displayCurrency: row.display_currency || undefined,
    timezone: row.timezone || undefined,
    extra,
    updatedAt: row.updated_at,
  };
}

export function saveUserPreferences(
  userId: string,
  patch: Partial<Omit<PersistedUserPreferences, 'userId' | 'updatedAt'>>
): PersistedUserPreferences {
  const cleanUid = String(userId || '').trim();
  const existing = getUserPreferences(cleanUid);
  const nowIso = new Date().toISOString();
  const next: PersistedUserPreferences = {
    userId: cleanUid,
    language:
      typeof patch.language === 'string' && patch.language.trim()
        ? patch.language.trim().slice(0, 12)
        : existing?.language,
    theme:
      patch.theme === 'light' || patch.theme === 'dark' ? patch.theme : existing?.theme,
    preferredCountry:
      typeof patch.preferredCountry === 'string' && patch.preferredCountry.trim()
        ? patch.preferredCountry.trim().slice(0, 48)
        : existing?.preferredCountry,
    displayCurrency:
      typeof patch.displayCurrency === 'string' && patch.displayCurrency.trim()
        ? patch.displayCurrency.trim().toUpperCase().slice(0, 10)
        : existing?.displayCurrency,
    timezone:
      typeof patch.timezone === 'string' && patch.timezone.trim()
        ? patch.timezone.trim().slice(0, 64)
        : existing?.timezone,
    extra: {
      ...(existing?.extra || {}),
      ...(patch.extra && typeof patch.extra === 'object' ? patch.extra : {}),
    },
    updatedAt: nowIso,
  };
  const db = getUserDataDb();
  db.prepare(`
    INSERT OR REPLACE INTO user_preferences (
      user_id, language, theme, preferred_country, display_currency, timezone, extra_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    cleanUid,
    next.language ?? null,
    next.theme ?? null,
    next.preferredCountry ?? null,
    next.displayCurrency ?? null,
    next.timezone ?? null,
    JSON.stringify(next.extra || {}),
    next.updatedAt
  );
  return next;
}

// ============================================================================
// ACCOUNT DELETION PURGE
// ============================================================================
export function purgeAllUserDataFromDb(userId: string): {
  holdings: number;
  snapshots: number;
  zakat: number;
  chartAnalyses: number;
  priceAlerts: number;
  watchlist: number;
  preferences: number;
} {
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) {
    return { holdings: 0, snapshots: 0, zakat: 0, chartAnalyses: 0, priceAlerts: 0, watchlist: 0, preferences: 0 };
  }
  const db = getUserDataDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const holdings = Number(db.prepare('DELETE FROM user_portfolio_holdings WHERE user_id = ?').run(cleanUid).changes || 0);
    const snapshots = Number(db.prepare('DELETE FROM user_portfolio_snapshots WHERE user_id = ?').run(cleanUid).changes || 0);
    const zakat = Number(db.prepare('DELETE FROM user_portfolio_zakat WHERE user_id = ?').run(cleanUid).changes || 0);
    const chartAnalyses = Number(db.prepare('DELETE FROM user_chart_analyses WHERE user_id = ?').run(cleanUid).changes || 0);
    const priceAlerts = Number(db.prepare('DELETE FROM user_price_alerts WHERE user_id = ?').run(cleanUid).changes || 0);
    const watchlist = Number(db.prepare('DELETE FROM user_watchlist_items WHERE user_id = ?').run(cleanUid).changes || 0);
    const preferences = Number(db.prepare('DELETE FROM user_preferences WHERE user_id = ?').run(cleanUid).changes || 0);
    db.exec('COMMIT');
    return { holdings, snapshots, zakat, chartAnalyses, priceAlerts, watchlist, preferences };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}
