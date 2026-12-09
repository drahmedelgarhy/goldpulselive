import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { AuditLogEntry, VersionDomain, VersionSnapshot } from './types';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const AUDIT_LOGS_PATH = path.join(DATA_DIR, 'admin_audit_logs.json');
const VERSIONS_STORE_PATH = path.join(DATA_DIR, 'platform_versions_store.json');

const MAX_AUDIT_LOGS = 2000;
const MAX_SNAPSHOTS_PER_DOMAIN = 15;
const MAX_SNAPSHOTS_HEAVY_DOMAIN = 4;
const HEAVY_VERSION_DOMAINS = new Set<VersionDomain>(['cms', 'translations']);

let versionsStoreCompactedOnce = false;

const NON_SECRET_DESIGN_TOKEN_KEYS = new Set([
  'bgtoken',
  'bordertoken',
  'texttoken',
  'colortoken',
  'designtokens',
  'tokenbalance',
  'tokensbalance',
  'coinsbalance',
]);

const SECRET_KEY_PATTERNS = [
  'secret',
  'password',
  'passwd',
  'apikey',
  'api_key',
  'privatekey',
  'private_key',
  'hash',
  'token',
  'credential',
  'authorization',
  'passphrase',
  'clientsecret',
  'jwt',
];

function atomicWriteJson(filePath: string, data: unknown, compact = false): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const serialized = compact ? JSON.stringify(data) : JSON.stringify(data, null, 2);
  fs.writeFileSync(tmpPath, serialized, 'utf-8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Windows EPERM/EBUSY fallback: copy directly then remove temp file cleanly
    try {
      fs.writeFileSync(filePath, serialized, 'utf-8');
    } finally {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore temp unlink race
      }
    }
  }
}

function isSensitiveKey(key: string): boolean {
  const raw = String(key || '').trim();
  if (!raw) return false;
  const compact = raw.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  if (NON_SECRET_DESIGN_TOKEN_KEYS.has(compact)) {
    return false;
  }
  const lower = raw.toLowerCase();
  return SECRET_KEY_PATTERNS.some((pattern) => lower.includes(pattern) || compact.includes(pattern.replace(/_/g, '')));
}

export function redactSensitiveData<T>(value: T, seen = new WeakSet<object>(), depth = 0): T {
  if (value === null || value === undefined) return value;
  if (depth > 16) return '[MAX_DEPTH]' as unknown as T;
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString() as unknown as T;

  if (seen.has(value as object)) {
    return '[CIRCULAR]' as unknown as T;
  }
  seen.add(value as object);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, seen, depth + 1)) as unknown as T;
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSensitiveData(v, seen, depth + 1);
    }
  }
  return out as T;
}

function readRawAuditLogs(): any[] {
  try {
    if (!fs.existsSync(AUDIT_LOGS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(AUDIT_LOGS_PATH, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeAuditLogEntry(raw: any): AuditLogEntry {
  const details = raw?.details && typeof raw.details === 'object' ? raw.details : undefined;
  return {
    id: String(raw?.id || `audit_${Date.now()}`),
    timestamp: String(raw?.timestamp || new Date().toISOString()),
    actorId: String(raw?.actorId || raw?.targetId || 'system'),
    actorEmail: String(raw?.actorEmail || raw?.actor || 'unknown'),
    actorRole: String(raw?.actorRole || 'Admin'),
    module: String(raw?.module || raw?.area || 'system'),
    action: String(raw?.action || 'unknown'),
    targetId: raw?.targetId !== undefined ? String(raw.targetId) : undefined,
    previousValue: raw?.previousValue !== undefined ? redactSensitiveData(raw.previousValue) : undefined,
    newValue:
      raw?.newValue !== undefined
        ? redactSensitiveData(raw.newValue)
        : details !== undefined
        ? redactSensitiveData(details)
        : undefined,
    reason: raw?.reason || details?.reason || details?.message,
    ip: raw?.ip,
    userAgent: raw?.userAgent,
    status: raw?.status === 'denied' || raw?.status === 'failed' ? raw.status : 'success',
  };
}

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const sanitizedEntry: AuditLogEntry = {
    id: `audit_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actorId: String(entry.actorId || 'system'),
    actorEmail: String(entry.actorEmail || 'unknown').toLowerCase().trim(),
    actorRole: String(entry.actorRole || 'Unknown'),
    module: entry.module,
    action: String(entry.action || 'unknown'),
    targetId: entry.targetId,
    previousValue:
      entry.previousValue !== undefined ? redactSensitiveData(entry.previousValue) : undefined,
    newValue: entry.newValue !== undefined ? redactSensitiveData(entry.newValue) : undefined,
    reason: entry.reason,
    ip: entry.ip,
    userAgent: entry.userAgent,
    status: entry.status || 'success',
  };

  const currentLogs = readRawAuditLogs();
  currentLogs.unshift(sanitizedEntry);
  const bounded = currentLogs.slice(0, MAX_AUDIT_LOGS);
  atomicWriteJson(AUDIT_LOGS_PATH, bounded);
  return sanitizedEntry;
}

export function getAuditLogs(filters?: {
  module?: string;
  actorEmail?: string;
  status?: string;
  search?: string;
  limit?: number;
}): AuditLogEntry[] {
  const normalized = readRawAuditLogs().map(normalizeAuditLogEntry);

  let filtered = normalized;
  if (filters?.module && filters.module !== 'all') {
    const modLower = filters.module.trim().toLowerCase();
    filtered = filtered.filter((item) => String(item.module || '').toLowerCase() === modLower);
  }
  if (filters?.actorEmail && filters.actorEmail !== 'all') {
    const emailLower = filters.actorEmail.trim().toLowerCase();
    filtered = filtered.filter((item) =>
      String(item.actorEmail || '').toLowerCase().includes(emailLower)
    );
  }
  if (filters?.status && filters.status !== 'all') {
    const statusLower = filters.status.trim().toLowerCase();
    filtered = filtered.filter((item) => String(item.status || '').toLowerCase() === statusLower);
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    filtered = filtered.filter((item) => {
      const haystack = [
        item.actorEmail,
        item.actorRole,
        item.module,
        item.action,
        item.targetId || '',
        item.reason || '',
        item.ip || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  if (typeof filters?.limit === 'number' && Number.isFinite(filters.limit) && filters.limit > 0) {
    return filtered.slice(0, Math.floor(filters.limit));
  }

  return filtered;
}

interface VersionsStoreFile {
  domains: Partial<Record<VersionDomain, VersionSnapshot[]>>;
}

function pruneVersionsDomains(
  domains: Partial<Record<VersionDomain, VersionSnapshot[]>>
): Partial<Record<VersionDomain, VersionSnapshot[]>> {
  const pruned: Partial<Record<VersionDomain, VersionSnapshot[]>> = {};
  for (const [domKey, list] of Object.entries(domains)) {
    if (!Array.isArray(list)) continue;
    const dom = domKey as VersionDomain;
    const cap = HEAVY_VERSION_DOMAINS.has(dom) ? MAX_SNAPSHOTS_HEAVY_DOMAIN : MAX_SNAPSHOTS_PER_DOMAIN;
    pruned[dom] = list.slice(0, cap);
  }
  return pruned;
}

function readVersionsStore(): VersionsStoreFile {
  try {
    if (!fs.existsSync(VERSIONS_STORE_PATH)) {
      return { domains: {} };
    }
    const statSize = fs.statSync(VERSIONS_STORE_PATH).size;
    const parsed = JSON.parse(fs.readFileSync(VERSIONS_STORE_PATH, 'utf-8'));
    let normalized: VersionsStoreFile = { domains: {} };
    if (parsed && typeof parsed === 'object' && parsed.domains && typeof parsed.domains === 'object') {
      normalized = { domains: pruneVersionsDomains(parsed.domains) };
    } else if (Array.isArray(parsed)) {
      const domains: Partial<Record<VersionDomain, VersionSnapshot[]>> = {};
      for (const snap of parsed) {
        if (snap && snap.domain) {
          const dom = snap.domain as VersionDomain;
          domains[dom] = domains[dom] || [];
          domains[dom]!.push(snap);
        }
      }
      normalized = { domains: pruneVersionsDomains(domains) };
    }

    // One-time auto-compaction when legacy bloated store (> 12 MB) is detected
    if (!versionsStoreCompactedOnce && statSize > 12 * 1024 * 1024) {
      versionsStoreCompactedOnce = true;
      try {
        atomicWriteJson(VERSIONS_STORE_PATH, normalized, true);
      } catch {
        // non-fatal compaction fallback
      }
    }
    return normalized;
  } catch {
    // fallback to empty
  }
  return { domains: {} };
}

function writeVersionsStore(store: VersionsStoreFile): void {
  atomicWriteJson(VERSIONS_STORE_PATH, { domains: pruneVersionsDomains(store.domains) }, true);
}

function fastPayloadHash(value: unknown): string {
  try {
    const raw = typeof value === 'string' ? value : JSON.stringify(value) || 'null';
    return crypto.createHash('sha256').update(raw).digest('hex');
  } catch {
    return crypto.createHash('sha256').update(String(Date.now())).digest('hex');
  }
}

function clonePayload<T>(payload: T): T {
  try {
    return JSON.parse(JSON.stringify(payload)) as T;
  } catch {
    return payload;
  }
}

function summarizeVal(v: unknown): string {
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'string') return v.length > 48 ? `"${v.slice(0, 45)}..."` : JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return `Array(${v.length})`;
  return '{...}';
}

function computePayloadDiff(prevVal: any, nextVal: any, prefix = '', changes: string[] = [], maxChanges = 150): string[] {
  if (changes.length >= maxChanges) return changes;
  if (Object.is(prevVal, nextVal)) return changes;

  const prevIsObj = prevVal !== null && typeof prevVal === 'object';
  const nextIsObj = nextVal !== null && typeof nextVal === 'object';

  if (!prevIsObj || !nextIsObj) {
    const label = prefix || '(root)';
    changes.push(`${label}: ${summarizeVal(prevVal)} -> ${summarizeVal(nextVal)}`);
    return changes;
  }

  if (Array.isArray(prevVal) && Array.isArray(nextVal)) {
    if (prevVal.length !== nextVal.length) {
      changes.push(`${prefix || '(root)'}.length: ${prevVal.length} -> ${nextVal.length}`);
    }
    const maxLen = Math.min(Math.max(prevVal.length, nextVal.length), 50);
    for (let i = 0; i < maxLen; i += 1) {
      if (changes.length >= maxChanges) break;
      const itemPath = `${prefix}[${i}]`;
      if (i >= prevVal.length) {
        changes.push(`+ ${itemPath}: ${summarizeVal(nextVal[i])}`);
      } else if (i >= nextVal.length) {
        changes.push(`- ${itemPath}: ${summarizeVal(prevVal[i])}`);
      } else {
        computePayloadDiff(prevVal[i], nextVal[i], itemPath, changes, maxChanges);
      }
    }
    return changes;
  }

  if (Array.isArray(prevVal) !== Array.isArray(nextVal)) {
    changes.push(`${prefix || '(root)'}: ${summarizeVal(prevVal)} -> ${summarizeVal(nextVal)}`);
    return changes;
  }

  const allKeys = new Set([...Object.keys(prevVal), ...Object.keys(nextVal)]);
  for (const key of allKeys) {
    if (changes.length >= maxChanges) break;
    const childPath = prefix ? `${prefix}.${key}` : key;
    if (!(key in prevVal)) {
      changes.push(`+ ${childPath}: ${summarizeVal(nextVal[key])}`);
    } else if (!(key in nextVal)) {
      changes.push(`- ${childPath}: ${summarizeVal(prevVal[key])}`);
    } else {
      computePayloadDiff(prevVal[key], nextVal[key], childPath, changes, maxChanges);
    }
  }
  return changes;
}

export function recordVersionSnapshot<T>(
  domain: VersionDomain,
  payload: T,
  actorEmail: string,
  summary: string
): VersionSnapshot<T> {
  const normalizedActor = String(actorEmail || 'system').toLowerCase().trim();
  const isAutomatedActor =
    normalizedActor === 'system' ||
    normalizedActor.startsWith('scheduler') ||
    normalizedActor.startsWith('automated');

  // Avoid blocking the Node event loop with full-array CMS snapshots on automated background ticks
  if (HEAVY_VERSION_DOMAINS.has(domain) && isAutomatedActor) {
    return {
      id: `ver_${domain}_auto_${Date.now()}`,
      domain,
      versionNumber: 0,
      createdAt: new Date().toISOString(),
      actorEmail: normalizedActor,
      summary: String(summary || 'Automated background update'),
      stateHash: fastPayloadHash(Array.isArray(payload) ? { count: payload.length, summary } : summary),
      payload,
      diffSummary: [String(summary || 'Automated background update')],
    };
  }

  const store = readVersionsStore();
  const domainSnapshots = Array.isArray(store.domains[domain]) ? [...store.domains[domain]!] : [];

  const cloned = clonePayload(payload);
  const safePayload =
    domain === 'system_config' ? redactSensitiveData(cloned) : cloned;

  const stateHash = fastPayloadHash(safePayload);

  const maxVersion = domainSnapshots.reduce(
    (max, item) => Math.max(max, Number(item.versionNumber) || 0),
    0
  );
  const versionNumber = maxVersion + 1;

  const latestPrevious = domainSnapshots[0];
  const diffSummary =
    latestPrevious && !HEAVY_VERSION_DOMAINS.has(domain)
      ? computePayloadDiff(latestPrevious.payload, safePayload)
      : latestPrevious && Array.isArray(latestPrevious.payload) && Array.isArray(safePayload)
        ? [`Items: ${latestPrevious.payload.length} -> ${safePayload.length} (${summary || 'updated'})`]
        : ['Initial snapshot created'];

  const snapshot: VersionSnapshot<T> = {
    id: `ver_${domain}_v${versionNumber}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    domain,
    versionNumber,
    createdAt: new Date().toISOString(),
    actorEmail: normalizedActor,
    summary: String(summary || `Version ${versionNumber}`),
    stateHash,
    payload: safePayload,
    diffSummary,
  };

  const cap = HEAVY_VERSION_DOMAINS.has(domain) ? MAX_SNAPSHOTS_HEAVY_DOMAIN : MAX_SNAPSHOTS_PER_DOMAIN;
  domainSnapshots.unshift(snapshot);
  store.domains[domain] = domainSnapshots.slice(0, cap);
  writeVersionsStore(store);

  return snapshot;
}

export function listVersionSnapshots(domain?: VersionDomain): VersionSnapshot[] {
  const store = readVersionsStore();
  if (domain) {
    const list = store.domains[domain] || [];
    return [...list].sort((a, b) => (b.versionNumber || 0) - (a.versionNumber || 0));
  }

  const all: VersionSnapshot[] = [];
  for (const list of Object.values(store.domains)) {
    if (Array.isArray(list)) {
      all.push(...list);
    }
  }
  return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getVersionSnapshotById(id: string): VersionSnapshot | null {
  if (!id) return null;
  const store = readVersionsStore();
  for (const list of Object.values(store.domains)) {
    if (!Array.isArray(list)) continue;
    const match = list.find((snap) => snap.id === id);
    if (match) return match;
  }
  return null;
}

export function diffVersionSnapshots(
  domain: VersionDomain,
  fromVersionId: string,
  toVersionId?: string,
  currentPayload?: any
): { changes: string[]; olderCount: number } {
  const snapshots = listVersionSnapshots(domain);
  const fromSnap = snapshots.find((s) => s.id === fromVersionId);
  if (!fromSnap) {
    return { changes: [], olderCount: 0 };
  }

  let targetPayload: any;
  let targetVersionNum = snapshots[0]?.versionNumber ?? fromSnap.versionNumber;

  if (toVersionId) {
    const toSnap = snapshots.find((s) => s.id === toVersionId);
    if (!toSnap) {
      return { changes: [], olderCount: 0 };
    }
    targetPayload = toSnap.payload;
    targetVersionNum = toSnap.versionNumber;
  } else if (currentPayload !== undefined) {
    targetPayload = currentPayload;
  } else {
    targetPayload = snapshots[0]?.payload;
  }

  const changes = computePayloadDiff(fromSnap.payload, targetPayload);
  const olderCount = snapshots.filter(
    (s) => s.versionNumber > fromSnap.versionNumber && s.versionNumber <= targetVersionNum
  ).length;

  return { changes, olderCount };
}

export function verifyRollbackConflict(
  domain: VersionDomain,
  targetVersionId: string,
  forceConfirm?: boolean
): { ok: boolean; newerVersionsCount: number; target?: VersionSnapshot; message?: string } {
  const snapshots = listVersionSnapshots(domain);
  const target = snapshots.find((s) => s.id === targetVersionId);
  if (!target) {
    return {
      ok: false,
      newerVersionsCount: 0,
      message: 'الإصدار المطلوب استرجاعه غير موجود.',
    };
  }

  const newerVersionsCount = snapshots.filter(
    (s) => s.versionNumber > target.versionNumber
  ).length;

  if (newerVersionsCount > 0 && !forceConfirm) {
    return {
      ok: false,
      newerVersionsCount,
      target,
      message: `يوجد ${newerVersionsCount} إصداراً أحدث من الإصدار v${target.versionNumber}. يرجى التأكيد لتجنب الكتابة فوق التعديلات الأحدث.`,
    };
  }

  return {
    ok: true,
    newerVersionsCount,
    target,
  };
}
