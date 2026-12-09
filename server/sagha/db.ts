import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import {
  applySaghaMigrations,
  getSaghaMigrationStatus,
  rollbackLastSaghaMigration,
} from './migrations';
import { seedSaghaReferenceData } from './egyptLocationsSeed';

export { applySaghaMigrations, getSaghaMigrationStatus, rollbackLastSaghaMigration };

const SQLITE_MAGIC_HEADER = 'SQLite format 3\0';

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;
let txDepth = 0;
let shutdownHooksRegistered = false;

export function getSaghaDbPath(): string {
  const custom = process.env.SAGHA_DB_PATH?.trim();
  if (custom) {
    return path.resolve(custom);
  }
  return path.resolve(process.cwd(), 'src', 'data', 'sagha_marketplace.sqlite');
}

function configurePragmas(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);
}

function registerSaghaShutdownHooksOnce(): void {
  if (shutdownHooksRegistered) return;
  shutdownHooksRegistered = true;

  process.on('beforeExit', () => {
    checkpointSaghaDb();
  });

  const handleSignal = (sig: 'SIGINT' | 'SIGTERM') => {
    try {
      checkpointSaghaDb();
    } catch {
      // ignore checkpoint failure during signal
    }
    // Only exit if no other signal handlers are registered
    if (process.listenerCount(sig) === 0) {
      checkpointAndCloseSaghaDb();
      process.exit(0);
    }
  };

  process.once('SIGINT', () => handleSignal('SIGINT'));
  process.once('SIGTERM', () => handleSignal('SIGTERM'));
}

export function getSaghaDb(): DatabaseSync {
  const targetPath = getSaghaDbPath();

  if (activeDb && activeDbPath === targetPath) {
    return activeDb;
  }

  if (activeDb && activeDbPath !== targetPath) {
    checkpointAndCloseSaghaDb();
  }

  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  configurePragmas(db);
  applySaghaMigrations(db);
  seedSaghaReferenceData(db);

  activeDb = db;
  activeDbPath = targetPath;
  txDepth = 0;
  registerSaghaShutdownHooksOnce();

  return db;
}

export function checkpointSaghaDb(): void {
  if (!activeDb) return;
  try {
    activeDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore if busy or already closed
  }
}

export function checkpointAndCloseSaghaDb(): void {
  if (!activeDb) return;
  const dbToClose = activeDb;
  activeDb = null;
  activeDbPath = null;
  txDepth = 0;
  try {
    dbToClose.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore checkpoint error on close
  }
  try {
    dbToClose.close();
  } catch {
    // ignore already closed
  }
}

export function runInSaghaTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getSaghaDb();
  const currentDepth = txDepth;

  if (currentDepth === 0) {
    let begun = false;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        db.exec('BEGIN IMMEDIATE;');
        begun = true;
        break;
      } catch (err: any) {
        const msg = String(err?.message || '');
        if ((msg.includes('SQLITE_BUSY') || msg.includes('database is locked')) && attempt < 4) {
          const until = Date.now() + 25 * (attempt + 1);
          while (Date.now() < until) {
            // brief bounded backoff on SQLITE_BUSY
          }
          continue;
        }
        throw err;
      }
    }
    if (!begun) {
      throw new Error('Failed to acquire Sagha SQLite transaction lock');
    }
    txDepth = 1;
    try {
      const result = fn(db);
      db.exec('COMMIT;');
      return result;
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      txDepth = 0;
    }
  }

  const savepointName = `sp_sagha_${currentDepth}`;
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

export function createSaghaBackup(destFilePath?: string): {
  success: true;
  backupPath: string;
  sizeBytes: number;
  createdAt: string;
} {
  const db = getSaghaDb();
  const dbPath = getSaghaDbPath();
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const resolvedDest = destFilePath
    ? path.resolve(destFilePath)
    : path.resolve(path.dirname(dbPath), 'backups', `sagha_backup_${ts}.sqlite`);

  const destDir = path.dirname(resolvedDest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  if (fs.existsSync(resolvedDest)) {
    fs.unlinkSync(resolvedDest);
  }

  const escapedPath = resolvedDest.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedPath}';`);

  const stat = fs.statSync(resolvedDest);
  return {
    success: true,
    backupPath: resolvedDest,
    sizeBytes: stat.size,
    createdAt: new Date().toISOString(),
  };
}

export function restoreSaghaBackup(backupFilePath: string): {
  success: true;
  restoredTo: string;
  currentVersion: number;
  restoredAt: string;
} {
  const resolvedBackup = path.resolve(backupFilePath);
  if (!fs.existsSync(resolvedBackup) || !fs.statSync(resolvedBackup).isFile()) {
    throw new Error('Backup SQLite file does not exist.');
  }

  const stat = fs.statSync(resolvedBackup);
  if (stat.size < 100) {
    throw new Error('Invalid SQLite backup file (too small).');
  }

  const fd = fs.openSync(resolvedBackup, 'r');
  try {
    const headerBuf = Buffer.alloc(16);
    fs.readSync(fd, headerBuf, 0, 16, 0);
    if (headerBuf.toString('latin1') !== SQLITE_MAGIC_HEADER) {
      throw new Error('Invalid SQLite header signature in backup file.');
    }
  } finally {
    fs.closeSync(fd);
  }

  const verifyDb = new DatabaseSync(resolvedBackup, { readOnly: true });
  try {
    const integrityRow = verifyDb.prepare('PRAGMA integrity_check;').get() as
      | { integrity_check?: string }
      | undefined;
    if (!integrityRow || String(integrityRow.integrity_check).toLowerCase() !== 'ok') {
      throw new Error(
        `SQLite backup failed integrity_check: ${String(integrityRow?.integrity_check || 'unknown')}`
      );
    }
  } finally {
    verifyDb.close();
  }

  const targetDbPath = getSaghaDbPath();
  checkpointAndCloseSaghaDb();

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

  const reopened = getSaghaDb();
  const status = getSaghaMigrationStatus(reopened);

  return {
    success: true,
    restoredTo: targetDbPath,
    currentVersion: status.currentVersion,
    restoredAt: new Date().toISOString(),
  };
}
