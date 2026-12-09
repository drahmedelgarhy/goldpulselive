import { Capacitor, registerPlugin } from '@capacitor/core';
import { getMobileApiBaseUrl, resolveApiUrl } from './capacitorRuntimeBridge';

export type DiagnosticEventType =
  | 'app_mounted'
  | 'js_error'
  | 'unhandled_rejection'
  | 'react_boundary'
  | 'failed_resource'
  | 'failed_chunk'
  | 'network_failure'
  | 'memory_pressure'
  | 'recovery_requested';

export interface DiagnosticEvent {
  type: DiagnosticEventType;
  code: string;
  message: string;
  errorId?: string;
  stage?: string;
  stack?: string;
  resourcePath?: string;
  ts: number;
}

export interface NativeDeviceDiagnostics {
  appVersionName: string;
  appVersionCode: number;
  androidApiLevel: number;
  androidRelease: string;
  deviceModel: string;
  webViewPackage: string;
  webViewVersion: string;
  lowMemory: boolean;
  totalRamMb: number;
  availRamMb: number;
  startupDurationMs: number;
  recoveryAttempts: number;
  rendererCrashCount: number;
  unresponsiveCount: number;
  recentEvents: Array<{ type: string; code: string; message: string; resourcePath?: string; ts: number }>;
}

interface GoldPriceDiagnosticsPluginInterface {
  getDeviceDiagnostics(): Promise<NativeDeviceDiagnostics>;
  markAppMounted(options: { startupDurationMs: number; route: string }): Promise<{ ok: boolean }>;
  recordEvent(options: { type: string; code: string; message: string; resourcePath?: string }): Promise<{ ok: boolean }>;
  reportCurrentRoute(options: { route: string }): Promise<{ ok: boolean }>;
  getPendingRestoreRoute(): Promise<{ route: string }>;
  requestSafeRecovery(options: { clearCache: boolean; resetOta: boolean }): Promise<{ ok: boolean }>;
}

const GoldPriceDiagnostics = registerPlugin<GoldPriceDiagnosticsPluginInterface>('GoldPriceDiagnostics');

const MAX_LOCAL_EVENTS = 25;
const UPLOAD_COOLDOWN_MS = 5 * 60 * 1000;
const LAST_UPLOAD_KEY = 'gp_diag_last_upload_ms';
const DIAG_OPT_OUT_KEY = 'gp_diagnostics_opt_out';

function sanitizeText(raw: unknown, maxLen = 180): string {
  return String(raw || '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[jwt]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/(password|token|secret|auth|cookie|session)=[^&\s]+/gi, '$1=[redacted]')
    .slice(0, maxLen);
}

function sanitizeResourcePath(raw: unknown): string {
  try {
    const u = new URL(String(raw || ''), typeof window !== 'undefined' ? window.location.origin : 'https://goldpulselive.com');
    return (u.pathname || '/').slice(0, 140);
  } catch {
    return String(raw || '').split(/[?#]/)[0].slice(0, 140);
  }
}

export function generateDiagnosticErrorId(prefix = 'GP'): string {
  const tsPart = Date.now().toString(36).toUpperCase().slice(-6);
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `${prefix}-${tsPart}-${randPart}`;
}

export function sanitizeStackTrace(rawStack: unknown, maxLen = 420): string | undefined {
  if (!rawStack) return undefined;
  const text = String(rawStack || '').trim();
  if (!text) return undefined;
  const lines = text
    .split(/\r?\n/)
    .slice(0, 6)
    .map((line) =>
      line
        .replace(/https?:\/\/[^/\s]+/gi, '')
        .replace(/\?[^\s)]+/g, '')
        .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
        .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[jwt]')
        .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
        .trim()
    )
    .filter(Boolean);
  return lines.length > 0 ? lines.join(' | ').slice(0, maxLen) : undefined;
}

function isDiagnosticUploadPermitted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(DIAG_OPT_OUT_KEY) === '1') return false;
    const rawConsent = window.localStorage.getItem('goldprice_consent_v2');
    if (rawConsent) {
      const parsed = JSON.parse(rawConsent);
      if (parsed && parsed.analytics === false) return false;
    }
  } catch {
    // Allow minimal anonymous crash/stability telemetry unless explicitly declined
  }
  return true;
}

class ClientDiagnosticsService {
  private events: DiagnosticEvent[] = [];
  private listenersInstalled = false;
  private mountedNotified = false;
  private startupDurationMs = 0;

  isNativeAndroid(): boolean {
    try {
      return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  }

  installGlobalListeners(): void {
    if (this.listenersInstalled || typeof window === 'undefined') return;
    this.listenersInstalled = true;

    // Drain any pre-React errors captured by index.html inline watchdog
    const bootState = (window as any).__GP_BOOT__?.state;
    if (bootState) {
      if (Array.isArray(bootState.errors)) {
        for (const err of bootState.errors) {
          this.recordEvent(
            'js_error',
            err?.stage || 'pre_react_error',
            err?.message || 'boot_error',
            undefined,
            {
              errorId: err?.errorId,
              stage: err?.stage || 'pre_react_boot',
              stack: err?.stack,
            }
          );
        }
      }
      if (Array.isArray(bootState.failedResources)) {
        for (const res of bootState.failedResources) {
          this.recordEvent('failed_resource', res?.tag || 'resource', 'pre_react_resource_failed', res?.path);
        }
      }
    }

    window.addEventListener(
      'error',
      (ev) => {
        const target = ev?.target as any;
        if (target && target !== window && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
          this.recordEvent('failed_resource', target.tagName, 'asset_load_failed', target.src || target.href);
          return;
        }
        if (ev?.message) {
          this.recordEvent('js_error', 'window_error', ev.message);
        }
      },
      true
    );

    window.addEventListener('unhandledrejection', (ev) => {
      const reason = (ev as PromiseRejectionEvent)?.reason;
      const msg = reason instanceof Error ? reason.message : String(reason || 'unhandled_rejection');
      this.recordEvent('unhandled_rejection', 'promise_rejection', msg);
    });

    window.addEventListener('offline', () => {
      this.recordEvent('network_failure', 'offline', 'device_went_offline');
    });

    window.addEventListener('gp:memory-pressure', () => {
      this.recordEvent('memory_pressure', 'trim_memory', 'android_memory_trim');
    });
  }

  recordEvent(
    type: DiagnosticEventType,
    code: string,
    message: string,
    resourcePath?: string,
    meta?: { errorId?: string; stage?: string; stack?: string }
  ): void {
    const cleanEvent: DiagnosticEvent = {
      type,
      code: sanitizeText(code, 48),
      message: sanitizeText(message, 180),
      ...(meta?.errorId ? { errorId: sanitizeText(meta.errorId, 32) } : {}),
      ...(meta?.stage ? { stage: sanitizeText(meta.stage, 64) } : {}),
      ...(meta?.stack ? { stack: sanitizeStackTrace(meta.stack) } : {}),
      ...(resourcePath ? { resourcePath: sanitizeResourcePath(resourcePath) } : {}),
      ts: Date.now(),
    };
    this.events.push(cleanEvent);
    if (this.events.length > MAX_LOCAL_EVENTS) {
      this.events.shift();
    }

    if (this.isNativeAndroid()) {
      void GoldPriceDiagnostics.recordEvent({
        type: cleanEvent.type,
        code: cleanEvent.code,
        message: cleanEvent.errorId ? `[${cleanEvent.errorId}] ${cleanEvent.message}`.slice(0, 180) : cleanEvent.message,
        ...(cleanEvent.resourcePath ? { resourcePath: cleanEvent.resourcePath } : {}),
      }).catch(() => undefined);
    }
  }

  recordDetailedError(params: {
    type: DiagnosticEventType;
    stage: string;
    code: string;
    error: unknown;
    resourcePath?: string;
    extraStack?: string;
  }): string {
    const errorId = generateDiagnosticErrorId('GP');
    const msg =
      params.error instanceof Error
        ? params.error.message
        : String(params.error || params.code || 'unexpected_error');
    const rawStack =
      (params.error instanceof Error ? params.error.stack : undefined) || params.extraStack;
    this.recordEvent(params.type, params.code, msg, params.resourcePath, {
      errorId,
      stage: params.stage,
      stack: rawStack,
    });
    return errorId;
  }

  notifyAppMounted(route = '/'): void {
    if (this.mountedNotified || typeof window === 'undefined') return;
    this.mountedNotified = true;

    const bootApi = (window as any).__GP_BOOT__;
    const duration =
      bootApi && typeof bootApi.markMounted === 'function'
        ? Number(bootApi.markMounted()) || 1
        : Math.max(1, Math.round(performance.now()));
    this.startupDurationMs = duration;

    const cleanRoute = sanitizeResourcePath(route);
    this.recordEvent('app_mounted', 'ok', `mounted_in_${duration}ms`, cleanRoute);

    if (this.isNativeAndroid()) {
      void GoldPriceDiagnostics.markAppMounted({
        startupDurationMs: duration,
        route: cleanRoute,
      }).catch(() => undefined);
    }

    // Schedule lightweight anonymous crash/boot report flush strictly off the critical render path
    window.setTimeout(() => {
      void this.flushAnonymousReportIfNeeded();
    }, 6500);
  }

  reportCurrentRoute(route: string): void {
    if (!this.isNativeAndroid()) return;
    const clean = sanitizeResourcePath(route);
    void GoldPriceDiagnostics.reportCurrentRoute({ route: clean }).catch(() => undefined);
  }

  async consumePendingRestoreRoute(): Promise<string | null> {
    if (!this.isNativeAndroid()) return null;
    try {
      const res = await GoldPriceDiagnostics.getPendingRestoreRoute();
      const r = String(res?.route || '').trim();
      if (r && r.startsWith('/') && r !== '/' && !r.includes('..')) {
        return r;
      }
    } catch {
      // ignore
    }
    return null;
  }

  async requestSafeRecovery(clearCache: boolean, resetOta = false): Promise<void> {
    this.recordEvent(
      'recovery_requested',
      clearCache ? 'clean_reload' : 'soft_reload',
      'user_triggered_recovery',
      undefined,
      { stage: 'safe_recovery' }
    );
    if (this.isNativeAndroid()) {
      try {
        await GoldPriceDiagnostics.requestSafeRecovery({ clearCache, resetOta });
        return;
      } catch {
        // fallback below
      }
    }
    if (typeof window !== 'undefined') {
      // Strictly preserve all localStorage user/auth/theme/wallet state — ONLY clear transient CacheStorage & SW
      const tasks: Promise<unknown>[] = [];
      if (clearCache) {
        try {
          window.sessionStorage.removeItem('gp_boot_reload_count');
          window.sessionStorage.removeItem('gp_boot_last_reload_ms');
          window.sessionStorage.removeItem('gp_chunk_auto_reload_ts');
          window.sessionStorage.removeItem('gp_boot_auto_asset_reload_ms');
        } catch {
          // ignore
        }
        try {
          if ('caches' in window && window.caches?.keys) {
            tasks.push(
              window.caches
                .keys()
                .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
                .catch(() => undefined)
            );
          }
          if ('serviceWorker' in navigator && navigator.serviceWorker?.getRegistrations) {
            tasks.push(
              navigator.serviceWorker
                .getRegistrations()
                .then((regs) => Promise.all(regs.map((r) => r.unregister())))
                .catch(() => undefined)
            );
          }
        } catch {
          // ignore
        }
      }
      // Revalidate HTML shell bypassing stale HTTP cache before reload
      tasks.push(
        fetch(window.location.pathname || '/', {
          method: 'GET',
          cache: 'reload',
          credentials: 'same-origin',
        }).catch(() => undefined)
      );

      await Promise.race([
        Promise.all(tasks),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      window.location.reload();
    }
  }

  async getSnapshot(): Promise<{ native: NativeDeviceDiagnostics | null; webEvents: DiagnosticEvent[]; startupDurationMs: number }> {
    let native: NativeDeviceDiagnostics | null = null;
    if (this.isNativeAndroid()) {
      try {
        native = await GoldPriceDiagnostics.getDeviceDiagnostics();
      } catch {
        native = null;
      }
    }
    return {
      native,
      webEvents: [...this.events],
      startupDurationMs: this.startupDurationMs,
    };
  }

  async flushAnonymousReportIfNeeded(force = false): Promise<void> {
    if (typeof window === 'undefined' || !isDiagnosticUploadPermitted()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    try {
      const lastMs = Number(window.localStorage.getItem(LAST_UPLOAD_KEY) || '0');
      if (!force && Date.now() - lastMs < UPLOAD_COOLDOWN_MS) return;
    } catch {
      // ignore
    }

    const snap = await this.getSnapshot();
    const hasNotableIssue =
      Boolean(snap.native && (snap.native.rendererCrashCount > 0 || snap.native.recoveryAttempts > 0 || snap.native.unresponsiveCount > 0)) ||
      snap.webEvents.some((e) => e.type !== 'app_mounted');

    if (!force && !hasNotableIssue) return;

    try {
      window.localStorage.setItem(LAST_UPLOAD_KEY, String(Date.now()));
    } catch {
      // ignore
    }

    const endpoint = this.isNativeAndroid()
      ? `${getMobileApiBaseUrl()}/api/diagnostics/client-health`
      : resolveApiUrl('/api/diagnostics/client-health');

    const payload = {
      platform: this.isNativeAndroid() ? 'android' : 'web',
      appVersion: snap.native ? `${snap.native.appVersionName} (${snap.native.appVersionCode})` : 'web',
      androidApiLevel: snap.native?.androidApiLevel ?? null,
      webViewVersion: snap.native?.webViewVersion ?? null,
      startupDurationMs: snap.startupDurationMs || snap.native?.startupDurationMs || 0,
      lowMemory: Boolean(snap.native?.lowMemory),
      rendererCrashCount: snap.native?.rendererCrashCount ?? 0,
      unresponsiveCount: snap.native?.unresponsiveCount ?? 0,
      recoveryAttempts: snap.native?.recoveryAttempts ?? 0,
      events: [
        ...(snap.native?.recentEvents || []).slice(-10),
        ...snap.webEvents.filter((e) => e.type !== 'app_mounted').slice(-10),
      ].slice(-15),
    };

    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    } catch {
      // Best-effort anonymous telemetry; never affects UX
    }
  }
}

export const clientDiagnosticsService = new ClientDiagnosticsService();
