import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { installCapacitorRuntimeBridge } from './services/capacitorRuntimeBridge';
import { installGithubPreviewBridge } from './services/githubPreviewBridge';
import { applyNativeLanguagePreferenceBeforeRender } from './services/appLanguageBoot';
import { clientDiagnosticsService } from './services/clientDiagnosticsService';
import App from './App.tsx';
import { AndroidNativeShellHost } from './mobile/AndroidNativeShellHost';
import './index.css';

// Install anonymous crash/resource diagnostic listeners early
clientDiagnosticsService.installGlobalListeners();

// Install native API/deep-link/external-browser bridge before React mounts (no-op on web)
installCapacitorRuntimeBridge();
// Install interactive GitHub Pages preview bridge when hosted on *.github.io (no-op on production)
installGithubPreviewBridge();
// Enforce native default ('en') or explicit saved preference before first render to prevent RTL flash
applyNativeLanguagePreferenceBeforeRender();

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root mount container #root not found');
  }
  const useUnifiedAndroidDarkShell =
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  createRoot(rootEl).render(
    <StrictMode>
      {useUnifiedAndroidDarkShell ? <AndroidNativeShellHost /> : <App />}
    </StrictMode>,
  );
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err || 'root_render_failed');
  const stack = err instanceof Error ? err.stack : undefined;
  const errId = clientDiagnosticsService.recordDetailedError({
    type: 'js_error',
    stage: 'react_root_mount',
    code: 'react_boot_catch',
    error: err,
  });
  console.error(`[GoldPulse Live Boot][${errId}] Stage=react_root_mount`, msg);
  if (typeof window !== 'undefined' && (window as any).__GP_BOOT__?.showFatalRecovery) {
    (window as any).__GP_BOOT__.showFatalRecovery(msg, stack, {
      errorId: errId,
      stage: 'react_root_mount',
    });
  }
}

if (typeof window !== 'undefined') {
  const isNative = Capacitor.isNativePlatform();
  const isGithubPages = window.location.hostname.endsWith('.github.io');
  const baseUrl = String((import.meta as any).env?.BASE_URL || '/');
  if ('serviceWorker' in navigator) {
    if ((import.meta as any).env?.PROD && !isNative && !isGithubPages && baseUrl === '/') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => undefined);
      });
    } else {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => undefined);
    }
  }

  // On native Android/iOS, purge any stale WebView CacheStorage left behind by older app updates
  if (isNative && 'caches' in window && window.caches?.keys) {
    window.caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
      .catch(() => undefined);
  }
}
