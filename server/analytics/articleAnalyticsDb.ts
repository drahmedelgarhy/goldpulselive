import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;
let shutdownHookRegistered = false;

function isInsideDir(targetPath: string, forbiddenRoot: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedRoot = path.resolve(forbiddenRoot);
  if (process.platform === 'win32') {
    const a = resolvedTarget.toLowerCase();
    const b = resolvedRoot.toLowerCase();
    return a === b || a.startsWith(b + path.sep);
  }
  return resolvedTarget === resolvedRoot || resolvedTarget.startsWith(resolvedRoot + path.sep);
}

function assertNotInsideReplaceableDir(targetPath: string): void {
  const cwd = process.cwd();
  const forbiddenDirs = [
    path.resolve(cwd, 'dist'),
    path.resolve(cwd, 'build'),
    path.resolve(cwd, 'public'),
    path.resolve(cwd, 'uploads'),
  ];
  for (const dir of forbiddenDirs) {
    if (isInsideDir(targetPath, dir)) {
      throw new Error(
        `Article analytics SQLite path (${targetPath}) must never be placed inside replaceable directory (${dir}).`
      );
    }
  }
}

function canWriteDirectory(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function getArticleAnalyticsDataDir(): string {
  const customDir = process.env.ARTICLE_ANALYTICS_DATA_DIR?.trim();
  if (customDir) {
    const resolved = path.resolve(customDir);
    assertNotInsideReplaceableDir(resolved);
    return resolved;
  }

  if (process.platform !== 'win32' && process.env.NODE_ENV === 'production') {
    const siblingPersistent = path.resolve(process.cwd(), '..', 'goldpulselive_persistent_data', 'analytics');
    if (canWriteDirectory(siblingPersistent)) {
      assertNotInsideReplaceableDir(siblingPersistent);
      return siblingPersistent;
    }
    const homePersistent = path.resolve(os.homedir(), 'goldpulselive_persistent_data', 'analytics');
    if (canWriteDirectory(homePersistent)) {
      assertNotInsideReplaceableDir(homePersistent);
      return homePersistent;
    }
  }

  const localPersistent = path.resolve(process.cwd(), 'persistent_data', 'analytics');
  assertNotInsideReplaceableDir(localPersistent);
  return localPersistent;
}

export function getArticleAnalyticsDbPath(): string {
  const customPath = process.env.ARTICLE_ANALYTICS_DB_PATH?.trim();
  if (customPath) {
    const resolved = path.resolve(customPath);
    assertNotInsideReplaceableDir(resolved);
    return resolved;
  }
  const resolved = path.resolve(getArticleAnalyticsDataDir(), 'article_analytics.sqlite');
  assertNotInsideReplaceableDir(resolved);
  return resolved;
}

function configurePragmas(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 8000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -12000;
  `);
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS article_analytics_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS article_view_events (
      event_id TEXT PRIMARY KEY,
      article_id TEXT NOT NULL,
      article_slug TEXT NOT NULL,
      article_title_snapshot TEXT NOT NULL DEFAULT '',
      article_type TEXT NOT NULL DEFAULT 'cms_news',
      occurred_at INTEGER NOT NULL,
      date_utc TEXT NOT NULL,
      hour_utc INTEGER NOT NULL,
      platform TEXT NOT NULL CHECK (platform IN ('web', 'android_app', 'ios_app')),
      acquisition_source TEXT NOT NULL CHECK (
        acquisition_source IN (
          'push_notification',
          'search',
          'social',
          'direct',
          'external_referral',
          'internal_web',
          'in_app'
        )
      ),
      referrer_domain TEXT NOT NULL DEFAULT '',
      referrer_url TEXT NOT NULL DEFAULT '',
      notification_campaign_id TEXT,
      session_id TEXT NOT NULL,
      viewer_hash TEXT NOT NULL,
      device_type TEXT NOT NULL CHECK (device_type IN ('mobile', 'tablet', 'desktop')),
      is_returning_viewer INTEGER NOT NULL DEFAULT 0,
      reading_duration_sec INTEGER NOT NULL DEFAULT 0,
      max_scroll_depth INTEGER NOT NULL DEFAULT 0,
      is_engaged INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS article_viewer_first_seen (
      viewer_hash TEXT PRIMARY KEY,
      first_seen_at INTEGER NOT NULL,
      first_seen_date TEXT NOT NULL,
      total_views INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS article_analytics_daily_rollup (
      date_utc TEXT NOT NULL,
      article_id TEXT NOT NULL,
      article_type TEXT NOT NULL DEFAULT 'cms_news',
      platform TEXT NOT NULL,
      acquisition_source TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 0,
      engaged_views INTEGER NOT NULL DEFAULT 0,
      total_reading_sec INTEGER NOT NULL DEFAULT 0,
      scroll_sum INTEGER NOT NULL DEFAULT 0,
      scroll_samples INTEGER NOT NULL DEFAULT 0,
      returning_views INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (date_utc, article_id, platform, acquisition_source)
    );

    CREATE INDEX IF NOT EXISTS idx_ave_date_article ON article_view_events (date_utc, article_id);
    CREATE INDEX IF NOT EXISTS idx_ave_article_occurred ON article_view_events (article_id, occurred_at);
    CREATE INDEX IF NOT EXISTS idx_ave_platform_date ON article_view_events (platform, date_utc);
    CREATE INDEX IF NOT EXISTS idx_ave_source_date ON article_view_events (acquisition_source, date_utc);
    CREATE INDEX IF NOT EXISTS idx_ave_campaign_article ON article_view_events (notification_campaign_id, article_id);
    CREATE INDEX IF NOT EXISTS idx_ave_date_hour ON article_view_events (date_utc, hour_utc);
    CREATE INDEX IF NOT EXISTS idx_ave_viewer_date ON article_view_events (viewer_hash, date_utc);
    CREATE INDEX IF NOT EXISTS idx_ave_session_date ON article_view_events (session_id, date_utc);
    CREATE INDEX IF NOT EXISTS idx_aadr_article_date ON article_analytics_daily_rollup (article_id, date_utc);
  `);

  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO article_analytics_meta (key, value) VALUES ('tracking_started_at', ?)`
  ).run(nowIso);
}

export function getArticleAnalyticsDb(): DatabaseSync {
  const dbPath = getArticleAnalyticsDbPath();
  if (activeDb && activeDbPath === dbPath) {
    return activeDb;
  }
  if (activeDb) {
    try {
      activeDb.close();
    } catch {
      // ignore close error on path switch
    }
    activeDb = null;
    activeDbPath = null;
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  configurePragmas(db);
  initializeSchema(db);
  activeDb = db;
  activeDbPath = dbPath;

  if (!shutdownHookRegistered) {
    shutdownHookRegistered = true;
    process.on('beforeExit', () => {
      try {
        activeDb?.exec('PRAGMA wal_checkpoint(PASSIVE);');
      } catch {
        // ignore
      }
    });
  }

  return db;
}

export function closeArticleAnalyticsDb(): void {
  if (!activeDb) return;
  try {
    activeDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore
  }
  try {
    activeDb.close();
  } catch {
    // ignore
  }
  activeDb = null;
  activeDbPath = null;
}

export function runArticleAnalyticsTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getArticleAnalyticsDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}
