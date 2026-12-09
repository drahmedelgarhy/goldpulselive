import crypto from 'crypto';

export type AuthDiagnosticEventType =
  | 'session_check'
  | 'admin_session_check'
  | 'firebase_sync'
  | 'login_attempt'
  | 'admin_login_attempt'
  | 'rate_limited_429'
  | 'rbac_denied'
  | 'token_expired_or_invalid';

export type AuthDiagnosticSource =
  | 'hmac_token'
  | 'firebase_id_token'
  | 'credentials'
  | 'none';

export interface AuthDiagnosticEvent {
  id: string;
  timestamp: string;
  event: AuthDiagnosticEventType;
  method: string;
  path: string;
  statusCode: number;
  authSource: AuthDiagnosticSource;
  userId: string | null;
  uidPrefix: string | null;
  role: string | null;
  ipHash: string;
  reason: string;
}

const MAX_EVENTS = 250;
const diagnosticRingBuffer: AuthDiagnosticEvent[] = [];

export function hashClientIp(rawIp?: string | null): string {
  const clean = String(rawIp || 'unknown').trim() || 'unknown';
  return crypto.createHash('sha256').update(clean).digest('hex').slice(0, 10);
}

function sanitizeDiagnosticReason(raw?: string | null): string {
  const text = String(raw || '').trim();
  if (!text) return 'ok';
  return text
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/=]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}/g, '[TOKEN_REDACTED]')
    .replace(/(password|secret|apiKey|token)\s*[:=]\s*\S+/gi, '$1=[REDACTED]')
    .slice(0, 220);
}

export function maskUidPrefix(uid?: string | null): string | null {
  const clean = String(uid || '').trim();
  if (!clean) return null;
  return `${clean.slice(0, 6)}***`;
}

export function logAuthDiagnostic(params: {
  event: AuthDiagnosticEventType;
  method: string;
  path: string;
  statusCode: number;
  authSource?: AuthDiagnosticSource;
  userId?: string | null;
  firebaseUid?: string | null;
  role?: string | null;
  ip?: string | null;
  reason?: string | null;
}): AuthDiagnosticEvent {
  const record: AuthDiagnosticEvent = {
    id: `auth_diag_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    event: params.event,
    method: String(params.method || 'GET').toUpperCase(),
    path: String(params.path || '/').split('?')[0].slice(0, 160),
    statusCode: Number(params.statusCode) || 200,
    authSource: params.authSource || 'none',
    userId: params.userId ? String(params.userId) : null,
    uidPrefix: maskUidPrefix(params.firebaseUid),
    role: params.role ? String(params.role) : null,
    ipHash: hashClientIp(params.ip),
    reason: sanitizeDiagnosticReason(params.reason),
  };

  diagnosticRingBuffer.push(record);
  if (diagnosticRingBuffer.length > MAX_EVENTS) {
    diagnosticRingBuffer.splice(0, diagnosticRingBuffer.length - MAX_EVENTS);
  }

  const isWarnEvent =
    record.event === 'rate_limited_429' ||
    record.event === 'rbac_denied' ||
    ((record.event === 'login_attempt' || record.event === 'admin_login_attempt') &&
      record.statusCode >= 400);

  if (isWarnEvent) {
    console.warn(
      `[AuthDiagnostic] event=${record.event} method=${record.method} path=${record.path} status=${record.statusCode} src=${record.authSource} uid=${record.uidPrefix || 'none'} ipHash=${record.ipHash} reason="${record.reason}"`
    );
  }

  return record;
}

export function getAuthDiagnosticsSummary(limit = 100): {
  totalBuffered: number;
  countsByEvent: Record<string, number>;
  countsByStatus: Record<string, number>;
  events: AuthDiagnosticEvent[];
} {
  const safeLimit = Math.max(1, Math.min(MAX_EVENTS, Number(limit) || 100));
  const countsByEvent: Record<string, number> = {};
  const countsByStatus: Record<string, number> = {};

  for (const ev of diagnosticRingBuffer) {
    countsByEvent[ev.event] = (countsByEvent[ev.event] || 0) + 1;
    const statusKey = String(ev.statusCode);
    countsByStatus[statusKey] = (countsByStatus[statusKey] || 0) + 1;
  }

  return {
    totalBuffered: diagnosticRingBuffer.length,
    countsByEvent,
    countsByStatus,
    events: diagnosticRingBuffer.slice(-safeLimit).reverse(),
  };
}
