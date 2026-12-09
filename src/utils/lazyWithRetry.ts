import React, { useState } from 'react';
import {
  clientDiagnosticsService,
  sanitizeStackTrace,
} from '../services/clientDiagnosticsService';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isStaleChunkFetchError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('unable to preload css') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk')
  );
}

function tryOneShotStaleChunkAutoReload(stage: string, err: unknown): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (!isStaleChunkFetchError(err)) return false;

  try {
    const lastTs = parseInt(window.sessionStorage.getItem('gp_chunk_auto_reload_ts') || '0', 10) || 0;
    if (Date.now() - lastTs < 30_000) {
      return false;
    }
    window.sessionStorage.setItem('gp_chunk_auto_reload_ts', String(Date.now()));
    clientDiagnosticsService.recordDetailedError({
      type: 'failed_chunk',
      stage,
      code: 'stale_chunk_auto_reload',
      error: err,
    });
    void clientDiagnosticsService.requestSafeRecovery(true);
    return true;
  } catch {
    return false;
  }
}

function buildRecoverableChunkComponent<T extends React.ComponentType<any>>(
  label: string,
  errorId: string,
  retryLoader: () => Promise<T>
): React.ComponentType<any> {
  const RecoverableChunkFallback: React.FC<any> = (forwardedProps) => {
    const [retrying, setRetrying] = useState(false);
    const [recoveredComp, setRecoveredComp] = useState<T | null>(null);
    const [currentErrorId, setCurrentErrorId] = useState(errorId);

    if (recoveredComp) {
      return React.createElement(recoveredComp, forwardedProps);
    }

    const isAr =
      typeof document !== 'undefined' ? document.documentElement.lang !== 'en' : true;

    const handleInPlaceRetry = async () => {
      if (retrying) return;
      setRetrying(true);
      try {
        const comp = await retryLoader();
        setRecoveredComp(() => comp);
      } catch (err) {
        const nextId = clientDiagnosticsService.recordDetailedError({
          type: 'failed_chunk',
          stage: `lazy_chunk_retry:${label}`,
          code: label,
          error: err,
        });
        setCurrentErrorId(nextId);
        // If online and chunk hash changed on server, trigger safe cache-revalidating reload
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          if (isStaleChunkFetchError(err)) {
            void clientDiagnosticsService.requestSafeRecovery(true);
            return;
          }
        }
      } finally {
        setRetrying(false);
      }
    };

    return React.createElement(
      'div',
      {
        'data-testid': 'gp-chunk-fallback',
        dir: isAr ? 'rtl' : 'ltr',
        className:
          'p-6 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-center my-4 max-w-lg mx-auto',
      },
      React.createElement(
        'h3',
        { className: 'text-sm font-black text-[#F5F6F8] mb-1.5' },
        isAr ? 'تعذر تحميل هذا القسم حالياً' : 'Unable to Load This Section Right Now'
      ),
      React.createElement(
        'p',
        { className: 'text-xs text-[#9CA3AF] mb-4 leading-relaxed' },
        isAr
          ? 'قد يكون السبب انقطاعاً مؤقتاً بالاتصال أو تحديثاً جديداً للواجهة. بياناتك وحسابك آمنان — اضغط إعادة المحاولة للمتابعة.'
          : 'This may be caused by a brief connection drop or an app update. Your account and data are safe — tap Retry to continue.'
      ),
      React.createElement(
        'div',
        { className: 'flex flex-wrap items-center justify-center gap-2' },
        React.createElement(
          'button',
          {
            type: 'button',
            disabled: retrying,
            onClick: () => void handleInPlaceRetry(),
            className:
              'px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] disabled:opacity-60 text-[#050506] font-bold text-xs cursor-pointer',
          },
          retrying
            ? isAr
              ? 'جارٍ إعادة التحميل...'
              : 'Retrying...'
            : isAr
              ? 'إعادة المحاولة'
              : 'Retry'
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: () => void clientDiagnosticsService.requestSafeRecovery(true),
            className:
              'px-4 py-2 rounded-xl bg-[#181921] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer',
          },
          isAr ? 'تنظيف الكاش المؤقت' : 'Clear Temp Cache'
        )
      ),
      React.createElement(
        'div',
        {
          dir: 'ltr',
          className: 'mt-3 text-[10.5px] font-mono text-[#6E7582]',
        },
        `${currentErrorId} · lazy_chunk:${label}`
      )
    );
  };
  RecoverableChunkFallback.displayName = `ChunkFallback(${label})`;
  return RecoverableChunkFallback;
}

/**
 * Resilient React.lazy wrapper for named exports:
 * - Retries failed dynamic imports (350ms, 900ms) for transient mobile I/O hiccups.
 * - Automatically performs 1 safe cache-revalidating reload if online and a post-build chunk hash 404s.
 * - Logs structured non-sensitive diagnostics (Error ID + Stage + sanitized Stack Trace).
 * - Supports genuine in-place Retry (re-invoking factory() without losing app state once back online!).
 */
export function lazyNamedWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<Record<string, any>>,
  exportName: string
): React.LazyExoticComponent<T> {
  const loadNamed = async (): Promise<T> => {
    const mod = await factory();
    const comp = mod?.[exportName];
    if (comp) return comp as T;
    throw new Error(`Missing export ${exportName}`);
  };

  return React.lazy(async () => {
    const delays = [350, 900];
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const comp = await loadNamed();
        return { default: comp };
      } catch (err) {
        lastError = err;
        if (attempt < delays.length) {
          await wait(delays[attempt]);
        }
      }
    }

    const stage = `lazy_chunk:${exportName}`;
    if (tryOneShotStaleChunkAutoReload(stage, lastError)) {
      await wait(5000);
    }

    const errorId = clientDiagnosticsService.recordDetailedError({
      type: 'failed_chunk',
      stage,
      code: exportName,
      error: lastError,
      extraStack: sanitizeStackTrace((lastError as any)?.stack),
    });

    return {
      default: buildRecoverableChunkComponent<T>(exportName, errorId, loadNamed) as unknown as T,
    };
  });
}

export function lazyDefaultWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  label = 'DefaultChunk'
): React.LazyExoticComponent<T> {
  const loadDefault = async (): Promise<T> => {
    const mod = await factory();
    if (mod?.default) return mod.default;
    throw new Error(`Missing default export ${label}`);
  };

  return React.lazy(async () => {
    const delays = [350, 900];
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const comp = await loadDefault();
        return { default: comp };
      } catch (err) {
        lastError = err;
        if (attempt < delays.length) {
          await wait(delays[attempt]);
        }
      }
    }

    const stage = `lazy_chunk:${label}`;
    if (tryOneShotStaleChunkAutoReload(stage, lastError)) {
      await wait(5000);
    }

    const errorId = clientDiagnosticsService.recordDetailedError({
      type: 'failed_chunk',
      stage,
      code: label,
      error: lastError,
      extraStack: sanitizeStackTrace((lastError as any)?.stack),
    });

    return {
      default: buildRecoverableChunkComponent<T>(label, errorId, loadDefault) as unknown as T,
    };
  });
}
