import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { appendAuditLog, recordVersionSnapshot } from './auditAndVersioning';
import type { VersionDomain } from './types';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const SERVER_SECRET_PATH = path.join(DATA_DIR, '.server_secret');

export const BACKUP_ALLOWED_FILES = [
  'cms_articles_store.json',
  'page_builder_store.json',
  'design_tokens_store.json',
  'navigation_store.json',
  'media_library_store.json',
  'seo_overrides_store.json',
  'translations_store.json',
  'platform_config_store.json',
  'scheduler_jobs_store.json',
  'gold_publisher_config.json',
  'newsroom_sources_store.json',
] as const;

export type BackupAllowedFile = (typeof BACKUP_ALLOWED_FILES)[number];

const ALLOWED_FILES_SET = new Set<string>(BACKUP_ALLOWED_FILES);

const FILE_TO_VERSION_DOMAIN: Partial<Record<BackupAllowedFile, VersionDomain>> = {
  'cms_articles_store.json': 'cms',
  'page_builder_store.json': 'page_builder',
  'design_tokens_store.json': 'design',
  'navigation_store.json': 'navigation',
  'seo_overrides_store.json': 'seo',
  'translations_store.json': 'translations',
  'platform_config_store.json': 'system_config',
};

export interface BackupSummary {
  id: string;
  label: string;
  createdAt: string;
  createdBy: string;
  algorithm: 'aes-256-gcm';
  manifestSha256: string;
  domainsIncluded: string[];
  fileCount: number;
  encryptedSizeBytes: number;
}

interface EncryptedBackupEnvelope extends BackupSummary {
  iv: string;
  authTag: string;
  ciphertext: string;
}

interface BackupManifest {
  schemaVersion: 1;
  backupId: string;
  label: string;
  createdAt: string;
  createdBy: string;
  files: Record<
    string,
    {
      data: unknown;
      sha256: string;
      sizeBytes: number;
    }
  >;
}

function atomicWriteFile(filePath: string, content: string, mode?: number): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmpPath, content, { encoding: 'utf-8', ...(mode ? { mode } : {}) });
  fs.renameSync(tmpPath, filePath);
}

function deriveEncryptionKey(): Buffer {
  let rawSecret = '';

  const envBackupSecret = (process.env.BACKUP_ENCRYPTION_SECRET || '').trim();
  const envJwtSecret = (process.env.JWT_SECRET || '').trim();

  if (envBackupSecret.length >= 16) {
    rawSecret = envBackupSecret;
  } else if (envJwtSecret.length >= 16) {
    rawSecret = envJwtSecret;
  } else if (fs.existsSync(SERVER_SECRET_PATH)) {
    const fileSecret = fs.readFileSync(SERVER_SECRET_PATH, 'utf-8').trim();
    if (fileSecret.length >= 32) {
      rawSecret = fileSecret;
    }
  }

  if (!rawSecret) {
    rawSecret = crypto.randomBytes(32).toString('hex');
    atomicWriteFile(SERVER_SECRET_PATH, rawSecret, 0o600);
  }

  return crypto.createHash('sha256').update(rawSecret, 'utf-8').digest();
}

function resolveSafeBackupPath(backupId: string): string {
  const cleanId = String(backupId || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,120}$/.test(cleanId)) {
    throw new Error('معرّف النسخة الاحتياطية غير صالح.');
  }
  const backupsRoot = path.resolve(BACKUPS_DIR);
  const fullPath = path.resolve(backupsRoot, `${cleanId}.gpbak.json`);
  if (!fullPath.startsWith(backupsRoot + path.sep)) {
    throw new Error('مسار النسخة الاحتياطية غير مصرح بالوصول إليه.');
  }
  return fullPath;
}

function resolveSafeAllowedDataPath(fileName: string): string {
  const base = path.basename(String(fileName || '').trim());
  if (!ALLOWED_FILES_SET.has(base)) {
    throw new Error(`الملف "${fileName}" خارج نطاق ملفات CMS/Config المسموح بنسخها أو استعادتها.`);
  }
  const dataRoot = path.resolve(DATA_DIR);
  const fullPath = path.resolve(dataRoot, base);
  if (!fullPath.startsWith(dataRoot + path.sep)) {
    throw new Error('مسار البيانات غير صالح.');
  }
  return fullPath;
}

function decryptAndVerifyManifest(backupId: string): {
  envelope: EncryptedBackupEnvelope;
  manifest: BackupManifest;
} {
  const filePath = resolveSafeBackupPath(backupId);
  if (!fs.existsSync(filePath)) {
    throw new Error(`النسخة الاحتياطية غير موجودة: ${backupId}`);
  }

  const envelope = JSON.parse(
    fs.readFileSync(filePath, 'utf-8')
  ) as EncryptedBackupEnvelope;

  if (
    envelope.algorithm !== 'aes-256-gcm' ||
    !envelope.iv ||
    !envelope.authTag ||
    !envelope.ciphertext ||
    !envelope.manifestSha256
  ) {
    throw new Error('تنسيق ملف النسخة الاحتياطية المشفر غير صالح.');
  }

  const key = deriveEncryptionKey();
  const iv = Buffer.from(envelope.iv, 'base64');
  const authTag = Buffer.from(envelope.authTag, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const plaintextBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const manifestJson = plaintextBuf.toString('utf-8');

  const computedHashHex = crypto
    .createHash('sha256')
    .update(manifestJson, 'utf-8')
    .digest('hex');

  const expectedBuf = Buffer.from(envelope.manifestSha256, 'hex');
  const computedBuf = Buffer.from(computedHashHex, 'hex');
  if (
    expectedBuf.length !== computedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, computedBuf)
  ) {
    throw new Error('فشل التحقق من بصمة SHA-256 للنسخة الاحتياطية (تلف أو تعديل غير مصرح).');
  }

  const manifest = JSON.parse(manifestJson) as BackupManifest;
  if (!manifest || typeof manifest !== 'object' || !manifest.files) {
    throw new Error('محتوى البيان المفكوك التشفير غير صالح.');
  }

  return { envelope, manifest };
}

function countRecords(data: unknown): number {
  if (Array.isArray(data)) return data.length;
  if (data && typeof data === 'object') return Object.keys(data as Record<string, unknown>).length;
  return data === null || data === undefined ? 0 : 1;
}

export function createEncryptedBackup(
  actorEmail: string,
  opts?: { label?: string; domains?: string[] }
): BackupSummary {
  const requestedList = Array.isArray(opts?.domains) && opts.domains.length > 0
    ? opts.domains
    : [...BACKUP_ALLOWED_FILES];

  const selectedFiles: BackupAllowedFile[] = [];
  for (const name of requestedList) {
    const cleanName = path.basename(String(name || '').trim());
    if (!ALLOWED_FILES_SET.has(cleanName)) {
      throw new Error(`ممنوع تضمين الملف "${name}" في النسخة الاحتياطية.`);
    }
    if (!selectedFiles.includes(cleanName as BackupAllowedFile)) {
      selectedFiles.push(cleanName as BackupAllowedFile);
    }
  }

  const now = new Date().toISOString();
  const backupId = `bkp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const label = String(opts?.label || `CMS & Config Backup (${now.slice(0, 10)})`).trim();

  const files: BackupManifest['files'] = {};
  for (const fileName of selectedFiles) {
    const fullPath = resolveSafeAllowedDataPath(fileName);
    if (!fs.existsSync(fullPath)) continue;

    const rawText = fs.readFileSync(fullPath, 'utf-8');
    let parsedData: unknown;
    try {
      parsedData = JSON.parse(rawText);
    } catch {
      continue;
    }
    const fileSha = crypto.createHash('sha256').update(rawText, 'utf-8').digest('hex');
    files[fileName] = {
      data: parsedData,
      sha256: fileSha,
      sizeBytes: Buffer.byteLength(rawText, 'utf-8'),
    };
  }

  const manifest: BackupManifest = {
    schemaVersion: 1,
    backupId,
    label,
    createdAt: now,
    createdBy: String(actorEmail || 'system').toLowerCase().trim(),
    files,
  };

  const manifestJson = JSON.stringify(manifest);
  const manifestSha256 = crypto
    .createHash('sha256')
    .update(manifestJson, 'utf-8')
    .digest('hex');

  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encryptedBuf = Buffer.concat([
    cipher.update(manifestJson, 'utf-8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  const domainsIncluded = Object.keys(files);
  const envelope: EncryptedBackupEnvelope = {
    id: backupId,
    label,
    createdAt: now,
    createdBy: manifest.createdBy,
    algorithm: 'aes-256-gcm',
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    manifestSha256,
    domainsIncluded,
    fileCount: domainsIncluded.length,
    encryptedSizeBytes: encryptedBuf.length,
    ciphertext: encryptedBuf.toString('base64'),
  };

  const outPath = resolveSafeBackupPath(backupId);
  atomicWriteFile(outPath, JSON.stringify(envelope, null, 2), 0o600);

  appendAuditLog({
    actorId: manifest.createdBy,
    actorEmail: manifest.createdBy,
    actorRole: 'Super Admin',
    module: 'backup_restore',
    action: 'create',
    targetId: backupId,
    newValue: {
      backupId,
      label,
      domainsIncluded,
      manifestSha256,
      encryptedSizeBytes: encryptedBuf.length,
    },
    status: 'success',
  });

  return {
    id: envelope.id,
    label: envelope.label,
    createdAt: envelope.createdAt,
    createdBy: envelope.createdBy,
    algorithm: envelope.algorithm,
    manifestSha256: envelope.manifestSha256,
    domainsIncluded: envelope.domainsIncluded,
    fileCount: envelope.fileCount,
    encryptedSizeBytes: envelope.encryptedSizeBytes,
  };
}

export function listBackups(): BackupSummary[] {
  if (!fs.existsSync(BACKUPS_DIR)) {
    return [];
  }

  const entries = fs.readdirSync(BACKUPS_DIR, { withFileTypes: true });
  const summaries: BackupSummary[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.gpbak.json')) continue;
    try {
      const fullPath = path.join(BACKUPS_DIR, entry.name);
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as EncryptedBackupEnvelope;
      if (!parsed || !parsed.id) continue;
      summaries.push({
        id: parsed.id,
        label: parsed.label,
        createdAt: parsed.createdAt,
        createdBy: parsed.createdBy,
        algorithm: parsed.algorithm,
        manifestSha256: parsed.manifestSha256,
        domainsIncluded: Array.isArray(parsed.domainsIncluded) ? parsed.domainsIncluded : [],
        fileCount: Number(parsed.fileCount) || 0,
        encryptedSizeBytes: Number(parsed.encryptedSizeBytes) || 0,
      });
    } catch {
      // skip corrupt backup file
    }
  }

  return summaries.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function previewBackupRestore(backupId: string): {
  valid: boolean;
  checksumVerified: boolean;
  backupId: string;
  label: string;
  createdAt: string;
  createdBy: string;
  manifestSha256: string;
  files: Array<{
    fileName: string;
    existsLocally: boolean;
    status: 'identical' | 'modified' | 'new_local_restore';
    backupRecordCount: number;
    localRecordCount: number;
    backupSha256: string;
  }>;
} {
  const { envelope, manifest } = decryptAndVerifyManifest(backupId);

  const filePreviews: Array<{
    fileName: string;
    existsLocally: boolean;
    status: 'identical' | 'modified' | 'new_local_restore';
    backupRecordCount: number;
    localRecordCount: number;
    backupSha256: string;
  }> = [];

  for (const [fileName, entry] of Object.entries(manifest.files)) {
    if (!ALLOWED_FILES_SET.has(fileName)) continue;

    const localPath = resolveSafeAllowedDataPath(fileName);
    const existsLocally = fs.existsSync(localPath);
    let localRecordCount = 0;
    let status: 'identical' | 'modified' | 'new_local_restore' = 'new_local_restore';

    if (existsLocally) {
      try {
        const localRaw = fs.readFileSync(localPath, 'utf-8');
        const localParsed = JSON.parse(localRaw);
        localRecordCount = countRecords(localParsed);
        const localSha = crypto.createHash('sha256').update(localRaw, 'utf-8').digest('hex');
        status = localSha === entry.sha256 ? 'identical' : 'modified';
      } catch {
        status = 'modified';
      }
    }

    filePreviews.push({
      fileName,
      existsLocally,
      status,
      backupRecordCount: countRecords(entry.data),
      localRecordCount,
      backupSha256: entry.sha256,
    });
  }

  return {
    valid: true,
    checksumVerified: true,
    backupId: envelope.id,
    label: envelope.label,
    createdAt: envelope.createdAt,
    createdBy: envelope.createdBy,
    manifestSha256: envelope.manifestSha256,
    files: filePreviews,
  };
}

export function executeBackupRestore(
  backupId: string,
  actorEmail: string,
  opts?: { selectedFiles?: string[]; createSafetySnapshotFirst?: boolean }
): {
  success: boolean;
  backupId: string;
  safetyBackupId?: string;
  restoredFiles: string[];
  skippedFiles: string[];
} {
  const cleanActor = String(actorEmail || 'system').toLowerCase().trim();
  const { manifest } = decryptAndVerifyManifest(backupId);

  const selectedSet =
    Array.isArray(opts?.selectedFiles) && opts.selectedFiles.length > 0
      ? new Set(
          opts.selectedFiles.map((f) => {
            const base = path.basename(String(f || '').trim());
            if (!ALLOWED_FILES_SET.has(base)) {
              throw new Error(`الملف "${f}" غير مسموح باستعادته عبر Backup Center.`);
            }
            return base;
          })
        )
      : null;

  let safetyBackupId: string | undefined;
  if (opts?.createSafetySnapshotFirst !== false) {
    const safety = createEncryptedBackup(cleanActor, {
      label: `Pre-restore safety backup (before ${backupId})`,
    });
    safetyBackupId = safety.id;
  }

  const restoredFiles: string[] = [];
  const skippedFiles: string[] = [];

  for (const [fileName, fileEntry] of Object.entries(manifest.files)) {
    if (!ALLOWED_FILES_SET.has(fileName)) {
      skippedFiles.push(fileName);
      continue;
    }
    if (selectedSet && !selectedSet.has(fileName)) {
      skippedFiles.push(fileName);
      continue;
    }

    const targetPath = resolveSafeAllowedDataPath(fileName);
    atomicWriteFile(targetPath, JSON.stringify(fileEntry.data, null, 2));
    restoredFiles.push(fileName);

    const versionDomain = FILE_TO_VERSION_DOMAIN[fileName as BackupAllowedFile];
    if (versionDomain) {
      recordVersionSnapshot(
        versionDomain,
        fileEntry.data,
        cleanActor,
        `Restored ${fileName} from backup ${backupId}`
      );
    }
  }

  appendAuditLog({
    actorId: cleanActor,
    actorEmail: cleanActor,
    actorRole: 'Super Admin',
    module: 'backup_restore',
    action: 'restore',
    targetId: backupId,
    newValue: {
      backupId,
      safetyBackupId,
      restoredFiles,
      skippedFiles,
    },
    status: 'success',
  });

  return {
    success: true,
    backupId,
    safetyBackupId,
    restoredFiles,
    skippedFiles,
  };
}
