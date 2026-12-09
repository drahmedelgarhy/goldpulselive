/**
 * GoldPulse Live Unified Remote Feature Flags Service (Web + Android Capacitor)
 * ------------------------------------------------------------------------
 * Single Source of Truth: `GET /api/public/feature-flags` on the backend.
 *
 * Guarantees:
 * - Zero dependency on build-time env vars or Vite static constants.
 * - Fail-closed boot default (`aiAssistantEnabled = false`) so no stale local cache
 *   can ever flash or display the AI Assistant when the server says OFF.
 * - Automatic refresh on app/page open, every 30 seconds, on Android/Web foreground
 *   resume, on network reconnect, and immediately upon Admin Panel toggle.
 * - Offline resilience: if network fails, retains last trusted server value; if no
 *   trusted value exists, safely hides the AI Assistant (`false`).
 */
import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { resolveApiUrl } from './capacitorRuntimeBridge';

export type RemoteFeatureFlagSource =
  | 'boot_safe_default'
  | 'server'
  | 'offline_last_known'
  | 'offline_safe_default';

export interface RemoteFeatureFlagsSnapshot {
  aiAssistantEnabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  source: RemoteFeatureFlagSource;
  lastSyncedAt: number | null;
  lastAttemptFailed: boolean;
}

interface PersistedFeatureFlagRecord {
  aiAssistantEnabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  fetchedAt: number;
}

const STORAGE_KEY = 'gp_remote_feature_flags_v1';
const BROADCAST_CHANNEL_NAME = 'gp_remote_feature_flags';
const POLL_INTERVAL_MS = 30_000;
const MIN_FOCUS_REFRESH_GAP_MS = 3_000;
const FETCH_TIMEOUT_MS = 6_000;

function readTrustedStorageRecord(): PersistedFeatureFlagRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.aiAssistantEnabled === 'boolean' &&
      typeof parsed.fetchedAt === 'number' &&
      Number.isFinite(parsed.fetchedAt)
    ) {
      return {
        aiAssistantEnabled: parsed.aiAssistantEnabled,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : null,
        fetchedAt: parsed.fetchedAt,
      };
    }
  } catch {
    /* ignore storage errors */
  }
  return null;
}

function writeTrustedStorageRecord(rec: PersistedFeatureFlagRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch {
    /* ignore storage quota / private mode errors */
  }
}

class RemoteFeatureFlagsService {
  private snapshot: RemoteFeatureFlagsSnapshot = {
    aiAssistantEnabled: false,
    updatedAt: null,
    updatedBy: null,
    source: 'boot_safe_default',
    lastSyncedAt: null,
    lastAttemptFailed: false,
  };

  private listeners = new Set<() => void>();
  private started = false;
  private hasAuthoritativeSync = false;
  private inFlightPromise: Promise<RemoteFeatureFlagsSnapshot> | null = null;
  private lastFetchStartedAt = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private broadcastChannel: BroadcastChannel | null = null;

  public getSnapshot = (): RemoteFeatureFlagsSnapshot => {
    return this.snapshot;
  };

  public isAiAssistantEnabled = (): boolean => {
    return this.snapshot.aiAssistantEnabled === true;
  };

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (typeof window !== 'undefined' && !this.started) {
      this.start();
    }
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        /* isolate subscriber errors */
      }
    }
  }

  private setSnapshot(next: RemoteFeatureFlagsSnapshot): void {
    const prev = this.snapshot;
    if (
      prev.aiAssistantEnabled === next.aiAssistantEnabled &&
      prev.updatedAt === next.updatedAt &&
      prev.updatedBy === next.updatedBy &&
      prev.source === next.source &&
      prev.lastAttemptFailed === next.lastAttemptFailed &&
      prev.lastSyncedAt === next.lastSyncedAt
    ) {
      return;
    }
    this.snapshot = next;
    this.emit();
  }

  public applyAuthoritativeState(
    payload: {
      aiAssistantEnabled: boolean;
      updatedAt?: string | null;
      updatedBy?: string | null;
    },
    broadcast = true
  ): void {
    const now = Date.now();
    const enabled = payload.aiAssistantEnabled === true;
    const updatedAt = payload.updatedAt ?? new Date(now).toISOString();
    const updatedBy = payload.updatedBy ?? null;

    this.hasAuthoritativeSync = true;
    writeTrustedStorageRecord({
      aiAssistantEnabled: enabled,
      updatedAt,
      updatedBy,
      fetchedAt: now,
    });

    this.setSnapshot({
      aiAssistantEnabled: enabled,
      updatedAt,
      updatedBy,
      source: 'server',
      lastSyncedAt: now,
      lastAttemptFailed: false,
    });

    if (broadcast && this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'SYNC',
          aiAssistantEnabled: enabled,
          updatedAt,
          updatedBy,
          fetchedAt: now,
        });
      } catch {
        /* ignore channel errors */
      }
    }
  }

  public async refresh(
    reason = 'manual',
    force = true
  ): Promise<RemoteFeatureFlagsSnapshot> {
    if (typeof window === 'undefined') {
      return this.snapshot;
    }

    const now = Date.now();
    if (!force && now - this.lastFetchStartedAt < MIN_FOCUS_REFRESH_GAP_MS) {
      return this.snapshot;
    }

    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    this.lastFetchStartedAt = now;

    const run = async (): Promise<RemoteFeatureFlagsSnapshot> => {
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer =
        controller !== null
          ? setTimeout(() => {
              try {
                controller.abort();
              } catch {
                /* ignore */
              }
            }, FETCH_TIMEOUT_MS)
          : null;

      try {
        const baseUrl = resolveApiUrl('/api/public/feature-flags');
        const sep = baseUrl.includes('?') ? '&' : '?';
        const url = `${baseUrl}${sep}_t=${Date.now()}&r=${encodeURIComponent(reason)}`;

        const resp = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          credentials: 'omit',
          signal: controller?.signal,
          headers: {
            Accept: 'application/json',
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
          },
        });

        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }

        const data = await resp.json();
        const enabled =
          typeof data?.aiAssistantEnabled === 'boolean'
            ? data.aiAssistantEnabled
            : data?.featureFlags?.aiAssistantEnabled === true;

        this.applyAuthoritativeState(
          {
            aiAssistantEnabled: enabled === true,
            updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
            updatedBy: typeof data?.updatedBy === 'string' ? data.updatedBy : null,
          },
          true
        );

        return this.snapshot;
      } catch {
        // Offline / server unreachable fallback:
        // Use last known trusted server state if available; otherwise fail-closed (false).
        if (this.hasAuthoritativeSync) {
          this.setSnapshot({
            ...this.snapshot,
            source: 'offline_last_known',
            lastAttemptFailed: true,
          });
          return this.snapshot;
        }

        const stored = readTrustedStorageRecord();
        if (stored) {
          this.setSnapshot({
            aiAssistantEnabled: stored.aiAssistantEnabled,
            updatedAt: stored.updatedAt,
            updatedBy: stored.updatedBy,
            source: 'offline_last_known',
            lastSyncedAt: stored.fetchedAt,
            lastAttemptFailed: true,
          });
          return this.snapshot;
        }

        this.setSnapshot({
          aiAssistantEnabled: false,
          updatedAt: null,
          updatedBy: null,
          source: 'offline_safe_default',
          lastSyncedAt: null,
          lastAttemptFailed: true,
        });
        return this.snapshot;
      } finally {
        if (timer !== null) {
          clearTimeout(timer);
        }
        this.inFlightPromise = null;
      }
    };

    this.inFlightPromise = run();
    return this.inFlightPromise;
  }

  public start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;

    // 1. Immediate fetch on app/page boot
    void this.refresh('boot', true);

    // 2. Periodic 30-second background poll
    this.pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      void this.refresh('poll_30s', true);
    }, POLL_INTERVAL_MS);

    // 3. Web visibility / focus / online listeners
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void this.refresh('visibility_resume', true);
        }
      });
    }

    window.addEventListener('focus', () => {
      void this.refresh('window_focus', false);
    });

    window.addEventListener('online', () => {
      void this.refresh('network_online', true);
    });

    // 4. Cross-tab instant updates when toggled from Admin Panel
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        this.broadcastChannel.onmessage = (ev) => {
          const msg = ev?.data;
          if (msg && msg.type === 'SYNC' && typeof msg.aiAssistantEnabled === 'boolean') {
            this.applyAuthoritativeState(
              {
                aiAssistantEnabled: msg.aiAssistantEnabled,
                updatedAt: msg.updatedAt ?? null,
                updatedBy: msg.updatedBy ?? null,
              },
              false
            );
          }
        };
      } catch {
        this.broadcastChannel = null;
      }
    }

    window.addEventListener('storage', (ev) => {
      if (ev.key !== STORAGE_KEY || !ev.newValue) return;
      const stored = readTrustedStorageRecord();
      if (stored) {
        this.applyAuthoritativeState(
          {
            aiAssistantEnabled: stored.aiAssistantEnabled,
            updatedAt: stored.updatedAt,
            updatedBy: stored.updatedBy,
          },
          false
        );
      }
    });

    // 5. Native Capacitor Android/iOS foreground resume listener
    try {
      if (Capacitor.isNativePlatform()) {
        void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            void this.refresh('capacitor_app_active', true);
          }
        });
        void CapacitorApp.addListener('resume', () => {
          void this.refresh('capacitor_resume', true);
        });
      }
    } catch {
      /* ignore non-native environments */
    }
  }
}

export const remoteFeatureFlagsService = new RemoteFeatureFlagsService();

export function useRemoteFeatureFlags(): RemoteFeatureFlagsSnapshot {
  return useSyncExternalStore(
    remoteFeatureFlagsService.subscribe,
    remoteFeatureFlagsService.getSnapshot,
    remoteFeatureFlagsService.getSnapshot
  );
}

export function useAiAssistantEnabled(): boolean {
  return useRemoteFeatureFlags().aiAssistantEnabled;
}
