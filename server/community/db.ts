import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  applyCommunityMigrations,
  getCommunityMigrationStatus,
  rollbackLastCommunityMigration,
} from './migrations';
import type {
  CommunityBackupEntry,
  CommunityBackupResult,
  CommunityDbHealthReport,
} from './types';

export {
  applyCommunityMigrations,
  getCommunityMigrationStatus,
  rollbackLastCommunityMigration,
};

const SQLITE_MAGIC_HEADER = 'SQLite format 3\0';
const MAX_BUSY_RETRIES = 6;

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;
let txDepth = 0;
let shutdownHooksRegistered = false;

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

/**
 * Guardrail: community SQLite data and backups must NEVER live inside replaceable
 * build/deploy/static folders (dist/, build/, public/, uploads/).
 */
export function assertNotInsideReplaceableDeployDir(targetPath: string): void {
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
        `Community persistent storage path (${targetPath}) must never be placed inside replaceable/public directory (${dir}).`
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

/**
 * Resolves the persistent storage root outside replaceable build/deploy directories.
 * Priority:
 *  1. COMMUNITY_DATA_DIR env var (recommended on VPS: e.g. /home/antigravity/goldpulselive_persistent_data/community or /var/lib/goldprice/community)
 *  2. On Linux/Unix production: sibling ../goldpulselive_persistent_data/community (or ~/.goldprice-data/community) outside the release directory
 *  3. Local/Windows workspace fallback: <cwd>/persistent_data/community (outside dist/, build/, src/, public/)
 */
export function getCommunityDataDir(): string {
  const customDir = process.env.COMMUNITY_DATA_DIR?.trim();
  if (customDir) {
    const resolved = path.resolve(customDir);
    assertNotInsideReplaceableDeployDir(resolved);
    return resolved;
  }

  if (process.platform !== 'win32' && process.env.NODE_ENV === 'production') {
    const siblingPersistent = path.resolve(process.cwd(), '..', 'goldpulselive_persistent_data', 'community');
    if (canWriteDirectory(siblingPersistent)) {
      assertNotInsideReplaceableDeployDir(siblingPersistent);
      return siblingPersistent;
    }
    const homePersistent = path.resolve(os.homedir(), 'goldpulselive_persistent_data', 'community');
    if (canWriteDirectory(homePersistent)) {
      assertNotInsideReplaceableDeployDir(homePersistent);
      return homePersistent;
    }
  }

  const localPersistent = path.resolve(process.cwd(), 'persistent_data', 'community');
  assertNotInsideReplaceableDeployDir(localPersistent);
  return localPersistent;
}

export function getCommunityDbPath(): string {
  const customDb = process.env.COMMUNITY_DB_PATH?.trim();
  if (customDb) {
    const resolved = path.resolve(customDb);
    assertNotInsideReplaceableDeployDir(resolved);
    return resolved;
  }
  const resolved = path.resolve(getCommunityDataDir(), 'community.sqlite');
  assertNotInsideReplaceableDeployDir(resolved);
  return resolved;
}

export function getCommunityBackupDir(): string {
  const customBackupDir = process.env.COMMUNITY_BACKUP_DIR?.trim();
  if (customBackupDir) {
    const resolved = path.resolve(customBackupDir);
    assertNotInsideReplaceableDeployDir(resolved);
    return resolved;
  }
  const resolved = path.resolve(path.dirname(getCommunityDbPath()), 'backups');
  assertNotInsideReplaceableDeployDir(resolved);
  return resolved;
}

function configureCommunityPragmas(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 8000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -16000;
  `);
}

function registerCommunityShutdownHooksOnce(): void {
  if (shutdownHooksRegistered) return;
  shutdownHooksRegistered = true;

  process.on('beforeExit', () => {
    checkpointCommunityDb();
  });

  const handleSignal = (sig: 'SIGINT' | 'SIGTERM') => {
    try {
      checkpointCommunityDb();
    } catch {
      // ignore checkpoint failure during shutdown
    }
    if (process.listenerCount(sig) === 0) {
      checkpointAndCloseCommunityDb();
      process.exit(0);
    }
  };

  process.once('SIGINT', () => handleSignal('SIGINT'));
  process.once('SIGTERM', () => handleSignal('SIGTERM'));
}

export function getCommunityDb(): DatabaseSync {
  const targetPath = getCommunityDbPath();

  if (activeDb && activeDbPath === targetPath) {
    return activeDb;
  }

  if (activeDb && activeDbPath !== targetPath) {
    checkpointAndCloseCommunityDb();
  }

  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  configureCommunityPragmas(db);
  applyCommunityMigrations(db);

  activeDb = db;
  activeDbPath = targetPath;
  txDepth = 0;
  registerCommunityShutdownHooksOnce();

  return db;
}

export function checkpointCommunityDb(): void {
  if (!activeDb) return;
  try {
    activeDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore if busy or already closed
  }
}

export function checkpointAndCloseCommunityDb(): void {
  if (!activeDb) return;
  const dbToClose = activeDb;
  activeDb = null;
  activeDbPath = null;
  txDepth = 0;
  try {
    dbToClose.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore checkpoint failure on close
  }
  try {
    dbToClose.close();
  } catch {
    // ignore already closed
  }
}

function isBusySqliteError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('database is locked') ||
    msg.includes('database table is locked') ||
    msg.includes('sqlite_busy') ||
    msg.includes('busy')
  );
}

let pendingAfterCommitCallbacks: Array<() => void> = [];

/**
 * Registers a non-blocking side-effect (e.g. notification dispatch) to run ONLY AFTER
 * the enclosing SQLite transaction commits (never while holding BEGIN IMMEDIATE lock,
 * and discarded automatically on ROLLBACK).
 */
export function runAfterCommunityCommit(fn: () => void): void {
  if (txDepth > 0) {
    pendingAfterCommitCallbacks.push(fn);
    return;
  }
  setImmediate(() => {
    try {
      fn();
    } catch {
      // non-blocking post-commit hook
    }
  });
}

/**
 * Executes a synchronous atomic SQLite write transaction using BEGIN IMMEDIATE
 * (preventing mid-transaction read->write lock deadlocks), with nested savepoints
 * and bounded SQLITE_BUSY retry at top level.
 */
export function runInCommunityTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getCommunityDb();
  const currentDepth = txDepth;

  if (currentDepth === 0) {
    for (let attempt = 0; attempt <= MAX_BUSY_RETRIES; attempt++) {
      let begun = false;
      pendingAfterCommitCallbacks = [];
      try {
        db.exec('BEGIN IMMEDIATE;');
        begun = true;
        txDepth = 1;
        const result = fn(db);
        db.exec('COMMIT;');
        txDepth = 0;
        const callbacks = pendingAfterCommitCallbacks;
        pendingAfterCommitCallbacks = [];
        if (callbacks.length > 0) {
          setImmediate(() => {
            for (const cb of callbacks) {
              try {
                cb();
              } catch {
                // non-blocking post-commit hook
              }
            }
          });
        }
        return result;
      } catch (err) {
        pendingAfterCommitCallbacks = [];
        if (begun) {
          try {
            db.exec('ROLLBACK;');
          } catch {
            // ignore rollback error
          }
        }
        txDepth = 0;
        if (isBusySqliteError(err) && attempt < MAX_BUSY_RETRIES) {
          try {
            const sab = new SharedArrayBuffer(4);
            const arr = new Int32Array(sab);
            Atomics.wait(arr, 0, 0, 15 + attempt * 20);
          } catch {
            // fallback busy loop skipped
          }
          continue;
        }
        throw err;
      } finally {
        txDepth = 0;
      }
    }
    throw new Error('Community database transaction failed after maximum busy retries.');
  }

  const savepointName = `sp_community_${currentDepth}`;
  db.exec(`SAVEPOINT ${savepointName};`);
  txDepth = currentDepth + 1;
  try {
    const result = fn(db);
    db.exec(`RELEASE SAVEPOINT ${savepointName};`);
    return result;
  } catch (err) {
    try {
      db.exec(`ROLLBACK TO SAVEPOINT ${savepointName};`);
      db.exec(`RELEASE SAVEPOINT ${savepointName};`);
    } catch {
      // ignore nested rollback error
    }
    throw err;
  } finally {
    txDepth = currentDepth;
  }
}

function verifySqliteFileIntegrity(filePath: string): 'ok' {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    throw new Error('SQLite backup file does not exist.');
  }
  const stat = fs.statSync(filePath);
  if (stat.size < 100) {
    throw new Error('Invalid SQLite backup file (too small).');
  }
  const fd = fs.openSync(filePath, 'r');
  try {
    const headerBuf = Buffer.alloc(16);
    fs.readSync(fd, headerBuf, 0, 16, 0);
    if (headerBuf.toString('latin1') !== SQLITE_MAGIC_HEADER) {
      throw new Error('Invalid SQLite header signature in backup file.');
    }
  } finally {
    fs.closeSync(fd);
  }

  const verifyDb = new DatabaseSync(filePath, { readOnly: true });
  try {
    const row = verifyDb.prepare('PRAGMA integrity_check;').get() as
      | { integrity_check?: string }
      | undefined;
    if (!row || String(row.integrity_check).toLowerCase() !== 'ok') {
      throw new Error(`SQLite backup failed integrity_check: ${String(row?.integrity_check || 'unknown')}`);
    }
  } finally {
    verifyDb.close();
  }
  return 'ok';
}

function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function pruneOldBackups(backupDir: string, maxKeep: number): void {
  if (!Number.isFinite(maxKeep) || maxKeep <= 0 || !fs.existsSync(backupDir)) return;
  try {
    const entries = fs
      .readdirSync(backupDir)
      .filter((f) => /^community_backup_.*\.sqlite$/i.test(f))
      .map((fileName) => {
        const full = path.join(backupDir, fileName);
        const st = fs.statSync(full);
        return { fileName, full, mtimeMs: st.mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const stale of entries.slice(maxKeep)) {
      try {
        fs.unlinkSync(stale.full);
      } catch {
        // ignore prune error
      }
    }
  } catch {
    // ignore listing error
  }
}

/**
 * Online transactionally consistent SQLite backup using VACUUM INTO,
 * followed by read-only integrity_check + SHA-256 verification and retention pruning.
 */
export function createCommunityBackup(
  destFilePath?: string,
  options: { maxKeep?: number } = {}
): CommunityBackupResult {
  const db = getCommunityDb();
  const defaultBackupDir = getCommunityBackupDir();
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = crypto.randomBytes(3).toString('hex');
  const resolvedDest = destFilePath
    ? path.resolve(destFilePath)
    : path.resolve(defaultBackupDir, `community_backup_${ts}_${suffix}.sqlite`);

  assertNotInsideReplaceableDeployDir(resolvedDest);

  const destDir = path.dirname(resolvedDest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  if (fs.existsSync(resolvedDest)) {
    fs.unlinkSync(resolvedDest);
  }

  const escapedPath = resolvedDest.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedPath}';`);

  const integrityCheck = verifySqliteFileIntegrity(resolvedDest);
  const stat = fs.statSync(resolvedDest);
  const sha256 = computeFileSha256(resolvedDest);

  if (!destFilePath) {
    pruneOldBackups(defaultBackupDir, options.maxKeep ?? 14);
  }

  return {
    success: true,
    backupPath: resolvedDest,
    fileName: path.basename(resolvedDest),
    sizeBytes: stat.size,
    sha256,
    integrityCheck,
    createdAt: new Date().toISOString(),
  };
}

export function listCommunityBackups(): CommunityBackupEntry[] {
  const backupDir = getCommunityBackupDir();
  if (!fs.existsSync(backupDir)) return [];
  try {
    return fs
      .readdirSync(backupDir)
      .filter((f) => /\.sqlite$/i.test(f))
      .map((fileName) => {
        const backupPath = path.join(backupDir, fileName);
        const stat = fs.statSync(backupPath);
        return {
          fileName,
          backupPath,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export function restoreCommunityBackup(backupFilePath: string): {
  success: true;
  restoredTo: string;
  currentVersion: number;
  restoredAt: string;
} {
  const resolvedBackup = path.resolve(backupFilePath);
  verifySqliteFileIntegrity(resolvedBackup);

  const targetDbPath = getCommunityDbPath();
  assertNotInsideReplaceableDeployDir(targetDbPath);

  checkpointAndCloseCommunityDb();

  const targetDir = path.dirname(targetDbPath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const tmpRestorePath = `${targetDbPath}.restore_tmp_${Date.now()}`;
  fs.copyFileSync(resolvedBackup, tmpRestorePath);

  for (const suffix of ['-wal', '-shm']) {
    const sideFile = `${targetDbPath}${suffix}`;
    if (fs.existsSync(sideFile)) {
      try {
        fs.unlinkSync(sideFile);
      } catch {
        // ignore if already unlinked
      }
    }
  }

  fs.renameSync(tmpRestorePath, targetDbPath);

  const reopened = getCommunityDb();
  const status = getCommunityMigrationStatus(reopened);

  return {
    success: true,
    restoredTo: targetDbPath,
    currentVersion: status.currentVersion,
    restoredAt: new Date().toISOString(),
  };
}

export function getCommunityDbHealth(): CommunityDbHealthReport {
  const db = getCommunityDb();
  const dbPath = getCommunityDbPath();
  const backupDir = getCommunityBackupDir();

  const jmRow = db.prepare('PRAGMA journal_mode;').get() as { journal_mode?: string } | undefined;
  const fkRow = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys?: number } | undefined;
  const icRow = db.prepare('PRAGMA quick_check;').get() as { quick_check?: string } | undefined;
  const mig = getCommunityMigrationStatus(db);

  const countOne = (sql: string): number => {
    const r = db.prepare(sql).get() as { cnt?: number } | undefined;
    return Number(r?.cnt || 0);
  };

  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const walPath = `${dbPath}-wal`;
  const walSizeBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;

  return {
    ok: String(jmRow?.journal_mode || '').toLowerCase() === 'wal' && Number(fkRow?.foreign_keys) === 1 && String(icRow?.quick_check || '').toLowerCase() === 'ok',
    journalMode: String(jmRow?.journal_mode || 'unknown'),
    foreignKeys: Number(fkRow?.foreign_keys) === 1,
    integrityCheck: String(icRow?.quick_check || 'unknown'),
    schemaVersion: mig.currentVersion,
    dbPath,
    backupDir,
    dbSizeBytes,
    walSizeBytes,
    counts: {
      profiles: countOne('SELECT COUNT(*) AS cnt FROM community_profiles WHERE deleted_at IS NULL'),
      friendships: countOne('SELECT COUNT(*) AS cnt FROM community_friendships'),
      pendingFriendRequests: countOne("SELECT COUNT(*) AS cnt FROM community_friend_requests WHERE status = 'pending'"),
      follows: countOne('SELECT COUNT(*) AS cnt FROM community_follows'),
      posts: countOne("SELECT COUNT(*) AS cnt FROM community_posts WHERE status = 'active' AND deleted_at IS NULL"),
      comments: countOne("SELECT COUNT(*) AS cnt FROM community_comments WHERE status = 'active' AND deleted_at IS NULL"),
    },
  };
}
