import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  onAppUpdateRequiredResponse,
  openExternalUrlInCustomTab,
  resolveApiUrl,
  setNativeAndroidVersionContext,
} from './capacitorRuntimeBridge';
import { admobService } from './admobService';

export interface MandatoryVersionGateState {
  locked: boolean;
  checking: boolean;
  isOffline: boolean;
  currentVersionCode: number;
  currentVersionName: string;
  minSupportedVersionCode: number;
  latestVersionCode: number;
  latestVersionName: string;
  playStoreUrl: string;
  messageAr: string;
  messageEn: string;
  lastErrorReason?: string | null;
}

interface GoldPriceAppUpdatePluginInterface {
  getVersionGateState(): Promise<{
    currentVersionCode: number;
    currentVersionName: string;
    minSupportedVersionCode: number;
    mandatoryLocked: boolean;
    playUpdateAvailable?: boolean;
    playAvailableVersionCode?: number;
    playImmediateAllowed?: boolean;
    lastStatus?: string;
    playStoreUrl?: string;
  }>;
  checkAndEnforce(): Promise<{
    mandatoryLocked: boolean;
    currentVersionCode: number;
    currentVersionName: string;
    minSupportedVersionCode: number;
    latestVersionCode?: number;
    latestVersionName?: string;
    playStoreUrl?: string;
    messageAr?: string;
    messageEn?: string;
    status?: string;
  }>;
  startImmediateOrOpenStore(): Promise<{
    startedImmediate: boolean;
    openedStore: boolean;
    status?: string;
  }>;
}

const GoldPriceAppUpdate = registerPlugin<GoldPriceAppUpdatePluginInterface>('GoldPriceAppUpdate');

const PERSISTED_MIN_VC_KEY = 'gp_mandatory_min_android_vc_v1';
const PERSISTED_LATEST_NAME_KEY = 'gp_mandatory_latest_android_name_v1';
const DEFAULT_PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.goldpulselive.app';

const DEFAULT_MESSAGE_AR =
  'أصدرنا تحديثاً أساسياً إلزامياً لتطبيق نبض الذهب مباشر لتحسين الأمان والأداء واستقرار الأسعار اللحظية. يرجى التحديث الآن من Google Play للمتابعة (بيانات حسابك واشتراكاتك محفوظة بالكامل).';
const DEFAULT_MESSAGE_EN =
  'A mandatory core update for GoldPulse Live is available with critical performance and stability improvements. Please update now on Google Play to continue (your account and subscriptions remain intact).';

export function evaluateClientMandatoryLock(params: {
  isNativeAndroid: boolean;
  currentVersionCode: number;
  minSupportedVersionCode: number;
}): boolean {
  if (!params.isNativeAndroid) return false;
  if (!Number.isFinite(params.currentVersionCode) || params.currentVersionCode <= 0) return false;
  if (!Number.isFinite(params.minSupportedVersionCode) || params.minSupportedVersionCode <= 1) {
    return false;
  }
  return params.currentVersionCode < params.minSupportedVersionCode;
}

class VersionGateService {
  private state: MandatoryVersionGateState = {
    locked: false,
    checking: false,
    isOffline: typeof navigator !== 'undefined' ? navigator.onLine === false : false,
    currentVersionCode: 0,
    currentVersionName: '',
    minSupportedVersionCode: 1,
    latestVersionCode: 17,
    latestVersionName: '1.8.5',
    playStoreUrl: DEFAULT_PLAY_STORE_URL,
    messageAr: DEFAULT_MESSAGE_AR,
    messageEn: DEFAULT_MESSAGE_EN,
    lastErrorReason: null,
  };

  private listeners = new Set<(state: MandatoryVersionGateState) => void>();
  private initialized = false;

  public isNativeAndroid(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  }

  public hasNativeAppUpdatePlugin(): boolean {
    if (!this.isNativeAndroid()) return false;
    try {
      return Capacitor.isPluginAvailable('GoldPriceAppUpdate');
    } catch {
      return false;
    }
  }

  public getState(): MandatoryVersionGateState {
    return { ...this.state };
  }

  public subscribe(listener: (state: MandatoryVersionGateState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    admobService.setExternalOverlayOpen(this.state.locked, 'mandatory_update_gate');
    const snapshot = this.getState();
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // ignore listener error
      }
    });
  }

  private readPersistedMinVc(): { minVc: number; latestName: string } {
    if (typeof window === 'undefined') return { minVc: 1, latestName: '1.8.5' };
    try {
      const raw = Number.parseInt(window.localStorage.getItem(PERSISTED_MIN_VC_KEY) || '1', 10);
      const name = window.localStorage.getItem(PERSISTED_LATEST_NAME_KEY) || '1.8.5';
      return {
        minVc: Number.isFinite(raw) && raw > 0 ? raw : 1,
        latestName: name,
      };
    } catch {
      return { minVc: 1, latestName: '1.8.5' };
    }
  }

  private persistMinVc(minVc: number, latestName?: string): void {
    if (typeof window === 'undefined') return;
    try {
      if (Number.isFinite(minVc) && minVc >= 1) {
        window.localStorage.setItem(PERSISTED_MIN_VC_KEY, String(Math.floor(minVc)));
      }
      if (latestName && latestName.trim()) {
        window.localStorage.setItem(PERSISTED_LATEST_NAME_KEY, latestName.trim());
      }
    } catch {
      // ignore storage quota errors
    }
  }

  public syncWithNativeVersion(versionCode: number, versionName?: string): void {
    if (!Number.isFinite(versionCode) || versionCode <= 0) return;
    const cleanVc = Math.floor(versionCode);
    const cleanName = versionName?.trim() || this.state.currentVersionName || '';
    setNativeAndroidVersionContext(cleanVc, cleanName);

    const persisted = this.readPersistedMinVc();
    const effectiveMin = Math.max(this.state.minSupportedVersionCode, persisted.minVc);
    const shouldLock = evaluateClientMandatoryLock({
      isNativeAndroid: this.isNativeAndroid(),
      currentVersionCode: cleanVc,
      minSupportedVersionCode: effectiveMin,
    });

    this.state = {
      ...this.state,
      currentVersionCode: cleanVc,
      currentVersionName: cleanName,
      minSupportedVersionCode: effectiveMin,
      latestVersionName: this.state.latestVersionName || persisted.latestName,
      locked: shouldLock,
    };
    this.emit();
    void this.checkPolicyNow();
  }

  public enforceMandatoryFromPayload(payload: {
    minSupportedAndroidVersionCode?: number;
    latestAndroidVersionCode?: number;
    latestAndroidVersionName?: string;
    playStoreUrl?: string;
    messageAr?: string;
    messageEn?: string;
  }): void {
    if (!this.isNativeAndroid()) return;
    const nextMin = Math.max(
      this.state.minSupportedVersionCode,
      Number(payload.minSupportedAndroidVersionCode || 0)
    );
    const nextLatestName =
      payload.latestAndroidVersionName?.trim() || this.state.latestVersionName || '1.8.5';
    if (nextMin > 1) {
      this.persistMinVc(nextMin, nextLatestName);
    }
    this.state = {
      ...this.state,
      locked: true,
      minSupportedVersionCode: nextMin > 1 ? nextMin : Math.max(2, this.state.currentVersionCode + 1),
      latestVersionCode: Number(payload.latestAndroidVersionCode || nextMin || 17),
      latestVersionName: nextLatestName,
      playStoreUrl: payload.playStoreUrl || this.state.playStoreUrl || DEFAULT_PLAY_STORE_URL,
      messageAr: payload.messageAr || this.state.messageAr || DEFAULT_MESSAGE_AR,
      messageEn: payload.messageEn || this.state.messageEn || DEFAULT_MESSAGE_EN,
      lastErrorReason: null,
    };
    this.emit();
  }

  public async checkPolicyNow(): Promise<MandatoryVersionGateState> {
    if (!this.isNativeAndroid()) return this.getState();

    this.state = {
      ...this.state,
      checking: true,
      isOffline: typeof navigator !== 'undefined' ? navigator.onLine === false : false,
    };
    this.emit();

    // 1. Query Native AppUpdate plugin first if compiled into APK (v17+)
    if (this.hasNativeAppUpdatePlugin()) {
      try {
        const nativeRes = await GoldPriceAppUpdate.checkAndEnforce();
        if (nativeRes?.currentVersionCode > 0) {
          setNativeAndroidVersionContext(
            nativeRes.currentVersionCode,
            nativeRes.currentVersionName
          );
          this.state.currentVersionCode = nativeRes.currentVersionCode;
          this.state.currentVersionName =
            nativeRes.currentVersionName || this.state.currentVersionName;
        }
        if (nativeRes?.minSupportedVersionCode && nativeRes.minSupportedVersionCode >= 1) {
          this.persistMinVc(
            nativeRes.minSupportedVersionCode,
            nativeRes.latestVersionName || this.state.latestVersionName
          );
          this.state.minSupportedVersionCode = nativeRes.minSupportedVersionCode;
        }
        if (nativeRes?.mandatoryLocked) {
          this.state = {
            ...this.state,
            locked: true,
            checking: false,
            latestVersionCode: nativeRes.latestVersionCode || this.state.latestVersionCode,
            latestVersionName: nativeRes.latestVersionName || this.state.latestVersionName,
            playStoreUrl: nativeRes.playStoreUrl || this.state.playStoreUrl,
            messageAr: nativeRes.messageAr || this.state.messageAr,
            messageEn: nativeRes.messageEn || this.state.messageEn,
            lastErrorReason: nativeRes.status || null,
          };
          this.emit();
          return this.getState();
        }
      } catch {
        // Fall through to direct HTTPS /api/version-policy check
      }
    }

    // 2. Direct Central Remote Version Gate check (works on ALL versions v1..v17+)
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 7000);
      const vcParam = this.state.currentVersionCode > 0 ? `&versionCode=${this.state.currentVersionCode}` : '';
      const verParam = this.state.currentVersionName
        ? `&appVersion=${encodeURIComponent(this.state.currentVersionName)}`
        : '';
      const res = await fetch(
        resolveApiUrl(`/api/version-policy?platform=android${vcParam}${verParam}`),
        { cache: 'no-store', signal: ctrl.signal }
      );
      window.clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const remoteMin = Math.max(1, Number(data?.minSupportedAndroidVersionCode || 1));
        const latestVc = Math.max(remoteMin, Number(data?.latestAndroidVersionCode || remoteMin));
        const latestName = String(data?.latestAndroidVersionName || '1.8.5').trim();
        this.persistMinVc(remoteMin, latestName);

        const locked = evaluateClientMandatoryLock({
          isNativeAndroid: true,
          currentVersionCode: this.state.currentVersionCode,
          minSupportedVersionCode: remoteMin,
        });

        this.state = {
          ...this.state,
          locked,
          checking: false,
          isOffline: false,
          minSupportedVersionCode: remoteMin,
          latestVersionCode: latestVc,
          latestVersionName: latestName,
          playStoreUrl: data?.playStoreUrl || DEFAULT_PLAY_STORE_URL,
          messageAr: data?.messageAr || DEFAULT_MESSAGE_AR,
          messageEn: data?.messageEn || DEFAULT_MESSAGE_EN,
          lastErrorReason: null,
        };
        this.emit();
        return this.getState();
      }
    } catch {
      const persisted = this.readPersistedMinVc();
      const lockedOffline = evaluateClientMandatoryLock({
        isNativeAndroid: true,
        currentVersionCode: this.state.currentVersionCode,
        minSupportedVersionCode: Math.max(this.state.minSupportedVersionCode, persisted.minVc),
      });
      this.state = {
        ...this.state,
        locked: this.state.locked || lockedOffline,
        checking: false,
        isOffline: true,
        lastErrorReason: 'network_unavailable',
      };
      this.emit();
      return this.getState();
    }

    this.state = { ...this.state, checking: false };
    this.emit();
    return this.getState();
  }

  public async triggerUpdateAction(): Promise<void> {
    if (this.hasNativeAppUpdatePlugin()) {
      try {
        const out = await GoldPriceAppUpdate.startImmediateOrOpenStore();
        if (out?.startedImmediate || out?.openedStore) {
          return;
        }
      } catch {
        // Fallback to opening Play Store URL directly
      }
    }

    const url = this.state.playStoreUrl || DEFAULT_PLAY_STORE_URL;
    try {
      await openExternalUrlInCustomTab(url);
    } catch {
      if (typeof window !== 'undefined') {
        window.location.href = url;
      }
    }
  }

  public initLifecycle(): () => void {
    if (this.initialized || typeof window === 'undefined' || !this.isNativeAndroid()) {
      return () => {};
    }
    this.initialized = true;

    const persisted = this.readPersistedMinVc();
    if (persisted.minVc > 1) {
      this.state.minSupportedVersionCode = persisted.minVc;
      this.state.latestVersionName = persisted.latestName;
    }

    const unsub426 = onAppUpdateRequiredResponse((payload) => {
      this.enforceMandatoryFromPayload(payload);
    });

    const onOnline = () => {
      this.state.isOffline = false;
      void this.checkPolicyNow();
    };
    const onOffline = () => {
      this.state.isOffline = true;
      this.emit();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const resumeSub = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void this.checkPolicyNow();
      }
    });

    if (this.hasNativeAppUpdatePlugin()) {
      void GoldPriceAppUpdate.getVersionGateState()
        .then((s) => {
          if (s?.currentVersionCode > 0) {
            this.syncWithNativeVersion(s.currentVersionCode, s.currentVersionName);
          } else {
            void this.checkPolicyNow();
          }
        })
        .catch(() => {
          void this.checkPolicyNow();
        });
    } else {
      void this.checkPolicyNow();
    }

    return () => {
      this.initialized = false;
      unsub426();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      void resumeSub.then((h) => h.remove()).catch(() => undefined);
    };
  }
}

export const versionGateService = new VersionGateService();
