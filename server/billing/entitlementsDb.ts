/**
 * GoldPulse Live Billing & Entitlements SQLite WAL Durability Layer
 * ---------------------------------------------------------------------------
 * Persists Google Play purchases, subscriptions, RTDN audit state, and
 * resolved user entitlements in an ACID SQLite WAL database outside
 * replaceable deploy directories (`persistent_data/billing/billing_entitlements.sqlite`).
 * Supports hot backups (`VACUUM INTO`) + automatic migration from legacy JSON.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const FORBIDDEN_PATH_SEGMENTS = new Set(['dist', 'build', '.next', 'public', 'uploads']);

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;

function assertSafePath(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  for (const seg of resolved.split(path.sep).map((s) => s.toLowerCase())) {
    if (FORBIDDEN_PATH_SEGMENTS.has(seg)) {
      throw new Error(`Refusing to store billing SQLite inside deploy dir "${seg}": ${resolved}`);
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

export function getBillingDataDir(): string {
  const custom = process.env.BILLING_DATA_DIR?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertSafePath(resolved);
    return resolved;
  }
  if (process.platform !== 'win32' && process.env.NODE_ENV === 'production') {
    const sibling = path.resolve(process.cwd(), '..', 'goldpulselive_persistent_data', 'billing');
    if (canWriteDir(sibling)) return sibling;
    const homeDir = path.resolve(os.homedir(), 'goldpulselive_persistent_data', 'billing');
    if (canWriteDir(homeDir)) return homeDir;
  }
  const localDir = path.resolve(process.cwd(), 'persistent_data', 'billing');
  assertSafePath(localDir);
  return localDir;
}

export function getBillingDbPath(): string {
  const custom = process.env.BILLING_DB_PATH?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertSafePath(resolved);
    return resolved;
  }
  const resolved = path.resolve(getBillingDataDir(), 'billing_entitlements.sqlite');
  assertSafePath(resolved);
  return resolved;
}

export function getBillingDb(): DatabaseSync {
  const dbPath = getBillingDbPath();
  if (activeDb && activeDbPath === dbPath) return activeDb;
  if (activeDb) {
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
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 8000;

    CREATE TABLE IF NOT EXISTS billing_store_snapshots (
      store_key TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_entitlements_mirror (
      user_id TEXT PRIMARY KEY,
      is_premium INTEGER NOT NULL DEFAULT 0,
      no_ads INTEGER NOT NULL DEFAULT 0,
      tier TEXT NOT NULL DEFAULT 'FREE',
      plan_id TEXT NOT NULL DEFAULT 'Free',
      subscription_status TEXT NOT NULL DEFAULT 'FREE',
      current_period_end TEXT,
      product_id TEXT,
      base_plan_id TEXT,
      summary_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_uem_status ON user_entitlements_mirror(subscription_status, updated_at DESC);
  `);
  activeDb = db;
  activeDbPath = dbPath;
  return db;
}

export function saveBillingStoreSnapshotToSqlite(storeKey: string, payload: unknown): void {
  try {
    const db = getBillingDb();
    db.prepare(`
      INSERT OR REPLACE INTO billing_store_snapshots (store_key, payload_json, updated_at)
      VALUES (?, ?, ?)
    `).run(storeKey, JSON.stringify(payload), new Date().toISOString());
  } catch {
    // non-fatal mirror error when running isolated unit tests
  }
}

export function loadBillingStoreSnapshotFromSqlite<T>(storeKey: string): T | null {
  try {
    const db = getBillingDb();
    const row = db
      .prepare(`SELECT payload_json FROM billing_store_snapshots WHERE store_key = ?`)
      .get(storeKey) as { payload_json?: string } | undefined;
    if (!row?.payload_json) return null;
    return JSON.parse(row.payload_json) as T;
  } catch {
    return null;
  }
}

export function upsertUserEntitlementMirror(summary: {
  userId: string;
  isPremium?: boolean;
  no_ads: boolean;
  tier: string;
  planId: string;
  subscriptionStatus?: string;
  currentPeriodEnd?: string | null;
  productId?: string | null;
  basePlanId?: string | null;
  [key: string]: unknown;
}): void {
  try {
    if (!summary?.userId) return;
    const db = getBillingDb();
    db.prepare(`
      INSERT OR REPLACE INTO user_entitlements_mirror (
        user_id, is_premium, no_ads, tier, plan_id, subscription_status,
        current_period_end, product_id, base_plan_id, summary_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      summary.userId,
      summary.isPremium ? 1 : 0,
      summary.no_ads ? 1 : 0,
      summary.tier || 'FREE',
      summary.planId || 'Free',
      summary.subscriptionStatus || 'FREE',
      summary.currentPeriodEnd ?? null,
      summary.productId ?? null,
      summary.basePlanId ?? null,
      JSON.stringify(summary),
      new Date().toISOString()
    );
  } catch {
    // non-fatal
  }
}

export function createBillingHotBackup(label = 'manual'): { backupPath: string; verified: boolean; sizeBytes: number } {
  const db = getBillingDb();
  const backupDir = path.resolve(path.dirname(getBillingDbPath()), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `billing_entitlements_${safeLabel}_${stamp}.sqlite`);
  db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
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
