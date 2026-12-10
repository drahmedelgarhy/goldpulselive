import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { getMobileApiBaseUrl, resolveApiUrl } from './capacitorRuntimeBridge';
import { admobService } from './admobService';
import { versionGateService } from './versionGateService';
import {
  buildOtaAttemptKey,
  decideOtaApply,
  type OtaApplyTrigger,
} from './otaAutoApplyPolicy';

export interface LiveUpdateState {
  activeVersion: string;
  activePath: string;
  currentConfirmedVersion: string;
  previousConfirmedVersion: string;
  stagedVersion: string;
  stagedMandatory: boolean;
  stagedResetToBuiltin: boolean;
  pendingConfirmVersion: string;
  pendingBootAttempts: number;
  nativeVersionCode: number;
  nativeVersionName: string;
  deviceId: string;
  newlyConfirmed?: boolean;
}

export interface LiveUpdateSyncResult {
  action:
    | 'none'
    | 'staged'
    | 'reset_to_builtin'
    | 'native_update_required'
    | 'incompatible_skipped'
    | 'skipped_failed_version'
    | 'busy'
    | 'error';
  version?: string;
  mandatory?: boolean;
  forceImmediate?: boolean;
  autoApplyOnIdle?: boolean;
  rollback?: boolean;
  releaseNotesAr?: string;
  releaseNotesEn?: string;
  playStoreUrl?: string;
  minSupportedAndroidVersionCode?: number;
  nativeUpdateRequired?: boolean;
  nativeUpdateRecommended?: boolean;
  error?: string;
}

interface GoldPriceLiveUpdatePluginInterface {
  getState(): Promise<LiveUpdateState>;
  notifyAppReady(): Promise<LiveUpdateState>;
  syncUpdate(options: { apiBaseUrl: string; channel?: string }): Promise<LiveUpdateSyncResult>;
  applyStagedUpdate(): Promise<{ applied: boolean; activeVersion?: string; reason?: string }>;
  rollbackToLastGood(options?: { reason?: string }): Promise<LiveUpdateState>;
}

const GoldPriceLiveUpdate = registerPlugin<GoldPriceLiveUpdatePluginInterface>('GoldPriceLiveUpdate');

export const OTA_RESTORE_ROUTE_KEY = 'gp_ota_restore_route';
const SYNC_COOLDOWN_MS = 8_000;
let lastSyncAt = 0;

export interface OtaUpdateBannerInfo {
  kind: 'native_required';
  version?: string;
  mandatory?: boolean;
  rollback?: boolean;
  notesAr?: string;
  notesEn?: string;
  playStoreUrl?: string;
}

class LiveUpdateService {
  private bootStartedAtMs = Date.now();
  private userHasInteracted = false;
  private backgroundedAtMs: number | null = null;
  private activeVersionCached = 'builtin';
  private nativeVersionNameCached = '';
  private pendingStaged: { version: string; mandatory: boolean; rollback?: boolean } | null = null;
  private isApplying = false;
  private activeCallbacks: {
    isBusyWithCheckout: () => boolean;
    isBusy?: () => boolean;
    onBanner: (info: OtaUpdateBannerInfo | null) => void;
  } | null = null;

  isSupportedNative(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  }

  async getState(): Promise<LiveUpdateState | null> {
    if (!this.isSupportedNative()) return null;
    try {
      return await GoldPriceLiveUpdate.getState();
    } catch {
      return null;
    }
  }

  private hasAttemptedVersion(version: string): boolean {
    if (typeof window === 'undefined' || !version) return false;
    try {
      return window.sessionStorage.getItem(buildOtaAttemptKey(version)) === '1';
    } catch {
      return false;
    }
  }

  private markAttemptedVersion(version: string): void {
    if (typeof window === 'undefined' || !version) return;
    try {
      window.sessionStorage.setItem(buildOtaAttemptKey(version), '1');
    } catch {
      // ignore storage errors
    }
  }

  private clearAttemptedVersionIfActive(activeVersion: string): void {
    if (typeof window === 'undefined' || !activeVersion) return;
    try {
      window.sessionStorage.removeItem(buildOtaAttemptKey(activeVersion));
    } catch {
      // ignore storage errors
    }
  }

  private computeIsBusy(overrideBusy?: () => boolean): boolean {
    if (this.isApplying) return true;
    try {
      if (this.activeCallbacks?.isBusyWithCheckout?.()) return true;
      if (this.activeCallbacks?.isBusy?.()) return true;
      if (overrideBusy?.()) return true;
      if (admobService.isFullScreenAdShowing()) return true;
      if (admobService.isAnalysisLocked()) return true;
    } catch {
      // ignore helper errors
    }
    return false;
  }

  private async maybeAutoApplyStaged(
    trigger: OtaApplyTrigger,
    targetVersion: string,
    mandatory: boolean,
    overrideBusy?: () => boolean,
    backgroundDurationMs = 0,
    isRollback = false
  ): Promise<boolean> {
    if (!this.nativeVersionNameCached) {
      const st = await this.getState();
      if (st?.nativeVersionName) {
        this.nativeVersionNameCached = st.nativeVersionName;
      }
      if (st?.activeVersion) {
        this.activeVersionCached = st.activeVersion;
      }
    }
    const decision = decideOtaApply({
      trigger,
      hasStagedUpdate: Boolean(targetVersion),
      targetVersion,
      activeBundleId: this.activeVersionCached,
      nativeVersionName: this.nativeVersionNameCached,
      isRollback,
      mandatory,
      alreadyAttempted: this.hasAttemptedVersion(targetVersion),
      isBusy: this.computeIsBusy(overrideBusy),
      userHasInteracted: this.userHasInteracted,
      elapsedSinceBootMs: Date.now() - this.bootStartedAtMs,
      backgroundDurationMs,
    });

    console.info(
      '[GoldPriceOTA-JS] decision ' +
        JSON.stringify({
          trigger,
          targetVersion,
          mandatory,
          activeVersion: this.activeVersionCached,
          shouldApply: decision.shouldApply,
          reason: decision.reason,
        })
    );

    if (!decision.shouldApply) {
      return false;
    }

    this.isApplying = true;
    this.markAttemptedVersion(targetVersion);
    this.pendingStaged = null;
    try {
      const applied = await this.applyStagedUpdateNow();
      return applied;
    } finally {
      this.isApplying = false;
    }
  }

  async reportTelemetry(
    state: Pick<LiveUpdateState, 'activeVersion' | 'nativeVersionCode' | 'deviceId'>,
    event: 'healthy' | 'applied' | 'rolled_back',
    bundleVersionOverride?: string,
    reason?: string
  ): Promise<void> {
    try {
      await fetch(resolveApiUrl('/api/ota/report'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: state.deviceId,
          platform: 'android',
          nativeVersionCode: state.nativeVersionCode,
          bundleVersion: bundleVersionOverride || state.activeVersion || 'builtin',
          event,
          ...(reason ? { reason } : {}),
        }),
      });
    } catch {
      // Telemetry is best-effort and never blocks UX
    }
  }

  async applyStagedUpdateNow(): Promise<boolean> {
    if (!this.isSupportedNative()) return false;
    try {
      if (typeof window !== 'undefined') {
        const currentFull = `${window.location.pathname || '/'}${window.location.search || ''}`;
        if (currentFull && currentFull !== '/') {
          window.sessionStorage.setItem(OTA_RESTORE_ROUTE_KEY, currentFull);
        }
      }
      const res = await GoldPriceLiveUpdate.applyStagedUpdate();
      return Boolean(res?.applied);
    } catch {
      return false;
    }
  }

  consumePendingRestoreRoute(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.sessionStorage.getItem(OTA_RESTORE_ROUTE_KEY);
      if (saved) {
        window.sessionStorage.removeItem(OTA_RESTORE_ROUTE_KEY);
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  }

  async checkAndSyncNow(options?: {
    force?: boolean;
    isBusyWithCheckout?: () => boolean;
    onBanner?: (info: OtaUpdateBannerInfo | null) => void;
  }): Promise<LiveUpdateSyncResult | null> {
    if (!this.isSupportedNative()) return null;
    const now = Date.now();
    if (!options?.force && now - lastSyncAt < SYNC_COOLDOWN_MS) {
      return null;
    }
    lastSyncAt = now;

    try {
      const apiBaseUrl = getMobileApiBaseUrl();
      const result = await GoldPriceLiveUpdate.syncUpdate({
        apiBaseUrl,
        channel: 'production',
      });

      if (result.action === 'native_update_required') {
        versionGateService.enforceMandatoryFromPayload({
          minSupportedAndroidVersionCode: result.minSupportedAndroidVersionCode,
          playStoreUrl:
            result.playStoreUrl || 'https://play.google.com/store/apps/details?id=com.goldpulselive.app',
        });
        (options?.onBanner || this.activeCallbacks?.onBanner)?.({
          kind: 'native_required',
          playStoreUrl:
            result.playStoreUrl || 'https://play.google.com/store/apps/details?id=com.goldpulselive.app',
        });
        return result;
      }

      if (result.action === 'reset_to_builtin') {
        const mandatory = Boolean(result.forceImmediate || result.mandatory);
        this.pendingStaged = { version: 'builtin', mandatory };
        await this.maybeAutoApplyStaged(
          'sync_staged',
          'builtin',
          mandatory,
          options?.isBusyWithCheckout
        );
        return result;
      }

      if (result.action === 'staged' && result.version) {
        const mandatory = Boolean(result.mandatory || result.forceImmediate);
        const isRollback = Boolean(result.rollback);
        this.pendingStaged = { version: result.version, mandatory, rollback: isRollback };
        await this.maybeAutoApplyStaged(
          'sync_staged',
          result.version,
          mandatory,
          options?.isBusyWithCheckout,
          0,
          isRollback
        );
        return result;
      }

      return result;
    } catch {
      return null;
    }
  }

  initLiveUpdateLifecycle(callbacks: {
    isBusyWithCheckout: () => boolean;
    isBusy?: () => boolean;
    onBanner: (info: OtaUpdateBannerInfo | null) => void;
  }): () => void {
    if (!this.isSupportedNative() || typeof window === 'undefined') {
      return () => {};
    }

    let disposed = false;
    let initialTimer: number | null = null;
    let resumeSubPromise: Promise<{ remove: () => Promise<void> }> | null = null;
    this.activeCallbacks = callbacks;
    this.bootStartedAtMs = Date.now();
    this.userHasInteracted = false;

    const markInteracted = () => {
      this.userHasInteracted = true;
    };
    const markScrollInteraction = () => {
      if (window.scrollY > 40) {
        this.userHasInteracted = true;
      }
    };

    window.addEventListener('pointerdown', markInteracted, { passive: true });
    window.addEventListener('touchstart', markInteracted, { passive: true });
    window.addEventListener('keydown', markInteracted, { passive: true });
    window.addEventListener('scroll', markScrollInteraction, { passive: true });

    // 1. Disarm native boot/runtime watchdog immediately once React mounts
    const notifyBootHealthy = () => {
      void GoldPriceLiveUpdate.notifyAppReady()
        .then((state) => {
          if (disposed || !state) return;
          const ver = state.activeVersion || 'builtin';
          this.activeVersionCached = ver;
          if (state.nativeVersionName) {
            this.nativeVersionNameCached = state.nativeVersionName;
          }
          if (state.nativeVersionCode > 0) {
            versionGateService.syncWithNativeVersion(
              state.nativeVersionCode,
              state.nativeVersionName
            );
          }
          this.clearAttemptedVersionIfActive(ver);

          if (state.stagedVersion || state.stagedResetToBuiltin) {
            const stagedTarget = state.stagedResetToBuiltin ? 'builtin' : state.stagedVersion;
            const mandatory = Boolean(state.stagedMandatory);
            this.pendingStaged = { version: stagedTarget, mandatory };
            void this.maybeAutoApplyStaged('boot_state', stagedTarget, mandatory);
          } else {
            this.pendingStaged = null;
          }

          const repKey = `gp_ota_reported_${ver}`;
          try {
            if (!window.sessionStorage.getItem(repKey)) {
              window.sessionStorage.setItem(repKey, '1');
              void this.reportTelemetry(state, 'healthy');
            }
          } catch {
            void this.reportTelemetry(state, 'healthy');
          }
        })
        .catch(() => undefined);
    };

    notifyBootHealthy();

    // 2. Background sync 1.5s after mount (never blocks first paint)
    initialTimer = window.setTimeout(() => {
      if (!disposed) {
        void this.checkAndSyncNow({
          force: true,
          isBusyWithCheckout: callbacks.isBusyWithCheckout,
          onBanner: callbacks.onBanner,
        });
      }
    }, 1500);

    // 3. Apply previously staged update on safe resume OR re-check foreground sync
    resumeSubPromise = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (disposed) return;
      if (!isActive) {
        this.backgroundedAtMs = Date.now();
        return;
      }
      const bgDurationMs =
        this.backgroundedAtMs !== null ? Math.max(0, Date.now() - this.backgroundedAtMs) : 0;
      this.backgroundedAtMs = null;

      if (this.pendingStaged) {
        void this.maybeAutoApplyStaged(
          'resume',
          this.pendingStaged.version,
          this.pendingStaged.mandatory,
          callbacks.isBusyWithCheckout,
          bgDurationMs,
          Boolean(this.pendingStaged.rollback)
        ).then((applied) => {
          if (!applied && !disposed) {
            void this.checkAndSyncNow({
              isBusyWithCheckout: callbacks.isBusyWithCheckout,
              onBanner: callbacks.onBanner,
            });
          }
        });
      } else {
        void this.checkAndSyncNow({
          isBusyWithCheckout: callbacks.isBusyWithCheckout,
          onBanner: callbacks.onBanner,
        });
      }
    });

    // 4. Re-check on network restore
    const handleOnline = () => {
      if (!disposed) {
        void this.checkAndSyncNow({
          isBusyWithCheckout: callbacks.isBusyWithCheckout,
          onBanner: callbacks.onBanner,
        });
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      disposed = true;
      if (initialTimer !== null) window.clearTimeout(initialTimer);
      window.removeEventListener('pointerdown', markInteracted);
      window.removeEventListener('touchstart', markInteracted);
      window.removeEventListener('keydown', markInteracted);
      window.removeEventListener('scroll', markScrollInteraction);
      window.removeEventListener('online', handleOnline);
      if (resumeSubPromise) {
        void resumeSubPromise.then((h) => h.remove()).catch(() => undefined);
      }
    };
  }
}

export const liveUpdateService = new LiveUpdateService();
