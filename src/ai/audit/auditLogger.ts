import { AuditLogEntry, UserRole } from '../types';

const AUDIT_LOGS_KEY = 'goldpulse_ai_os_audit_logs';

export class AuditLogger {
  private logs: AuditLogEntry[] = [];

  constructor() {
    this.loadLogs();
  }

  private loadLogs() {
    try {
      const saved = localStorage.getItem(AUDIT_LOGS_KEY);
      if (saved) {
        this.logs = JSON.parse(saved);
      }
    } catch (e) {
      console.warn('⚠️ [AuditLogger] Failed to load audit logs:', e);
    }
  }

  private saveLogs() {
    try {
      localStorage.setItem(AUDIT_LOGS_KEY, JSON.stringify(this.logs.slice(0, 100)));
    } catch (e) {
      console.error('❌ [AuditLogger] Failed to persist audit logs:', e);
    }
  }

  public recordLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const fullEntry: AuditLogEntry = {
      ...entry,
      id: 'audit_os_' + Date.now(),
      timestamp: new Date().toISOString()
    };

    this.logs.unshift(fullEntry);
    this.saveLogs();
    return fullEntry;
  }

  public getLogs(): AuditLogEntry[] {
    return this.logs;
  }
}

export const auditLogger = new AuditLogger();
