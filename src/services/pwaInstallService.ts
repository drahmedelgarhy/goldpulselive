export type PwaPlatform = 'windows' | 'android' | 'ios' | 'macos' | 'other';

export interface PwaInstallSnapshot {
  platform: PwaPlatform;
  isStandalone: boolean;
  canPromptInstall: boolean;
  browserSupported: boolean;
  isIosSafari: boolean;
}

export type PwaInstallOutcome =
  | 'accepted'
  | 'dismissed'
  | 'already-installed'
  | 'ios-instructions'
  | 'manual-instructions';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

declare global {
  interface Window {
    __GP_DEFERRED_PWA_PROMPT__?: BeforeInstallPromptEvent | null;
    __GP_PWA_INSTALLED__?: boolean;
  }
}

export function detectPwaPlatform(): PwaPlatform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/android/i.test(ua)) return 'android';
  if (/windows/i.test(ua)) return 'windows';
  if (/macintosh|mac os x/i.test(ua)) return 'macos';
  return 'other';
}

export function isPwaStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const mq = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const iosStandalone = Boolean((window.navigator as any)?.standalone);
    return Boolean(mq || iosStandalone || window.__GP_PWA_INSTALLED__);
  } catch {
    return false;
  }
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  const platform = detectPwaPlatform();
  const isStandalone = isPwaStandaloneMode();
  const canPromptInstall =
    typeof window !== 'undefined' && Boolean(window.__GP_DEFERRED_PWA_PROMPT__);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIosSafari =
    platform === 'ios' && /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
  const browserSupported =
    platform === 'windows' || platform === 'android' || platform === 'macos' || platform === 'ios';

  return {
    platform,
    isStandalone,
    canPromptInstall,
    browserSupported,
    isIosSafari,
  };
}

export function subscribePwaInstallState(onChange: (snap: PwaInstallSnapshot) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const emit = () => onChange(getPwaInstallSnapshot());
  window.addEventListener('gp:pwa-prompt-ready', emit);
  window.addEventListener('gp:pwa-installed', emit);
  window.addEventListener('beforeinstallprompt', emit);
  window.addEventListener('appinstalled', emit);
  return () => {
    window.removeEventListener('gp:pwa-prompt-ready', emit);
    window.removeEventListener('gp:pwa-installed', emit);
    window.removeEventListener('beforeinstallprompt', emit);
    window.removeEventListener('appinstalled', emit);
  };
}

export async function triggerPwaInstall(): Promise<PwaInstallOutcome> {
  const snap = getPwaInstallSnapshot();
  if (snap.isStandalone) return 'already-installed';
  if (snap.platform === 'ios') return 'ios-instructions';

  const deferred = typeof window !== 'undefined' ? window.__GP_DEFERRED_PWA_PROMPT__ : null;
  if (deferred && typeof deferred.prompt === 'function') {
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      window.__GP_DEFERRED_PWA_PROMPT__ = null;
      if (choice?.outcome === 'accepted') {
        window.__GP_PWA_INSTALLED__ = true;
        window.dispatchEvent(new Event('gp:pwa-installed'));
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'manual-instructions';
    }
  }

  return 'manual-instructions';
}
