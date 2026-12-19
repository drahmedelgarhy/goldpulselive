import { Capacitor, registerPlugin } from '@capacitor/core';

interface GPWidgetBridgePlugin {
  setSelection(options: { country: string; karat: string; lang: string }): Promise<{ ok: boolean }>;
  setLastPrices(options: { json: string }): Promise<{ ok: boolean }>;
}

interface GPBiometricPlugin {
  isAvailable(): Promise<{ biometryType: 'faceID' | 'touchID' | 'none' }>;
  authenticate(options: { reason: string }): Promise<{ ok: boolean }>;
}

const GPWidgetBridge = registerPlugin<GPWidgetBridgePlugin>('GPWidgetBridge');
const GPBiometric = registerPlugin<GPBiometricPlugin>('GPBiometric');

export function isNativeIos(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

export async function syncWidgetSelection(country: string, karat: string, lang: string): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPWidgetBridge.setSelection({ country, karat, lang });
  } catch {
    // plugin absent on older shells
  }
}

export async function syncWidgetPrices(payload: Record<string, unknown>): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPWidgetBridge.setLastPrices({ json: JSON.stringify(payload) });
  } catch {
    // plugin absent on older shells
  }
}

export async function checkBiometry(): Promise<'faceID' | 'touchID' | 'none'> {
  if (!isNativeIos()) return 'none';
  try {
    const res = await GPBiometric.isAvailable();
    return res?.biometryType || 'none';
  } catch {
    return 'none';
  }
}

export async function authenticateBiometric(reason: string): Promise<boolean> {
  if (!isNativeIos()) return true;
  try {
    const res = await GPBiometric.authenticate({ reason });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function triggerHaptic(style: 'light' | 'medium' = 'light'): Promise<void> {
  if (!isNativeIos()) return;
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
  } catch {
    // ignore
  }
}

export async function shareTextNative(title: string, text: string, url?: string): Promise<void> {
  try {
    if (isNativeIos()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text, url });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title, text, url });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(`${text}${url ? `\n${url}` : ''}`);
    }
  } catch {
    // user cancelled share sheet
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  try {
    if (isNativeIos()) {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export async function requestIosPushToken(): Promise<string | null> {
  if (!isNativeIos()) return null;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    const perm = await PushNotifications.requestPermissions();
    if (perm.receive !== 'granted') return null;

    return await new Promise<string | null>((resolve) => {
      let settled = false;
      const done = (val: string | null) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      const timer = window.setTimeout(() => done(null), 12000);
      void PushNotifications.addListener('registration', (t) => {
        window.clearTimeout(timer);
        done(t?.value || null);
      });
      void PushNotifications.addListener('registrationError', () => {
        window.clearTimeout(timer);
        done(null);
      });
      void PushNotifications.register();
    });
  } catch {
    return null;
  }
}

let socialInitDone = false;
async function ensureSocialLoginInit(): Promise<any> {
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  if (!socialInitDone) {
    await SocialLogin.initialize({
      apple: {
        clientId: 'com.goldpulselive.live',
        redirectUrl: '',
      },
      google: {
        iOSClientId: '575629263620-67vi74b6gnoscftmbpl6m8vi3bhjc2ou.apps.googleusercontent.com',
      },
    });
    socialInitDone = true;
  }
  return SocialLogin;
}

function generateRawNonce(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function nativeAppleSignIn(): Promise<{ idToken: string; rawNonce?: string; authorizationCode?: string }> {
  const SocialLogin = await ensureSocialLoginInit();
  const rawNonce = generateRawNonce(32);
  const hashedNonce = await sha256Hex(rawNonce);
  const res = await SocialLogin.login({
    provider: 'apple',
    options: { scopes: ['email', 'name'], nonce: hashedNonce },
  });
  const r: any = res?.result || {};
  const idToken = String(r.idToken || '').trim();
  if (!idToken) throw new Error('APPLE_NO_ID_TOKEN');
  return {
    idToken,
    rawNonce,
    authorizationCode: r.authorizationCode || undefined,
  };
}

export async function nativeGoogleSignIn(): Promise<{ idToken: string }> {
  const SocialLogin = await ensureSocialLoginInit();
  const res = await SocialLogin.login({
    provider: 'google',
    options: { scopes: ['email', 'profile'] },
  });
  const r: any = res?.result || {};
  const idToken = String(r.idToken || '').trim();
  if (!idToken) throw new Error('GOOGLE_NO_ID_TOKEN');
  return { idToken };
}
