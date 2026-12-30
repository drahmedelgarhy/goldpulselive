import { safeSetLocalStorage } from '../utils/safeStorage';
import { APP_CONFIG } from '../config/appConfig';
import { fetchSharedRuntimeConfig } from './runtimeConfigCache';

export interface AppLinksSettings {
  androidUrl: string;
  androidEnabled: boolean;
  androidVersion: string;
  
  iosUrl: string;
  iosEnabled: boolean;
  iosVersion: string;
  
  windowsUrl: string;
  windowsEnabled: boolean;
  windowsVersion: string;
  
  macUrl: string;
  macEnabled: boolean;
  macVersion: string;
  
  apkUrl: string;
  apkEnabled: boolean;

  lastUpdated: string;
}

const STORAGE_KEY = 'goldpulse_app_links_settings';

const DEFAULT_SETTINGS: AppLinksSettings = {
  androidUrl: APP_CONFIG.GOOGLE_PLAY_URL,
  androidEnabled: true,
  androidVersion: 'v1.0.1',
  
  iosUrl: APP_CONFIG.APPLE_APP_STORE_URL,
  iosEnabled: true,
  iosVersion: 'v1.0.0',
  
  windowsUrl: '',
  windowsEnabled: false,
  windowsVersion: 'v1.0.0',
  
  macUrl: '',
  macEnabled: false,
  macVersion: 'v1.0.0',
  
  apkUrl: '',
  apkEnabled: false,

  lastUpdated: '2026-12-30',
};

const isLegacyOrPlaceholderStoreUrl = (url: unknown): boolean => {
  const s = String(url || '').trim();
  if (!s) return true;
  return /com\.goldpulselive\.app|com\.goldprice\.day\.app|goldpulselive\.com|id123456789/i.test(s);
};

function sanitizeAppLinksSettings(raw: AppLinksSettings): AppLinksSettings {
  const androidUrl = isLegacyOrPlaceholderStoreUrl(raw.androidUrl)
    ? APP_CONFIG.GOOGLE_PLAY_URL
    : String(raw.androidUrl).trim();
  const iosUrl = isLegacyOrPlaceholderStoreUrl(raw.iosUrl)
    ? APP_CONFIG.APPLE_APP_STORE_URL
    : String(raw.iosUrl).trim();
  const windowsUrl = isLegacyOrPlaceholderStoreUrl(raw.windowsUrl) ? '' : String(raw.windowsUrl).trim();
  const macUrl = isLegacyOrPlaceholderStoreUrl(raw.macUrl) ? '' : String(raw.macUrl).trim();
  const apkUrl = isLegacyOrPlaceholderStoreUrl(raw.apkUrl) ? '' : String(raw.apkUrl).trim();

  return {
    ...raw,
    androidUrl,
    androidEnabled: raw.androidEnabled !== false && Boolean(androidUrl),
    iosUrl,
    iosEnabled: raw.iosEnabled !== false && Boolean(iosUrl),
    windowsUrl,
    windowsEnabled: Boolean(windowsUrl) && raw.windowsEnabled === true,
    macUrl,
    macEnabled: Boolean(macUrl) && raw.macEnabled === true,
    apkUrl,
    apkEnabled: Boolean(apkUrl) && raw.apkEnabled === true,
  };
}

type Listener = () => void;
const listeners: Set<Listener> = new Set();

class AppSettingsService {
  private settings: AppLinksSettings;
  private syncInFlight: Promise<AppLinksSettings> | null = null;

  constructor() {
    this.settings = this.loadSettings();
    if (typeof window !== 'undefined') {
      void this.syncFromServer().catch(() => {});
    }
  }

  private loadSettings(): AppLinksSettings {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return sanitizeAppLinksSettings({
          ...DEFAULT_SETTINGS,
          ...parsed,
        });
      }
    } catch (e) {
      console.warn('Failed to load app links settings from storage', e);
    }
    return sanitizeAppLinksSettings(DEFAULT_SETTINGS);
  }

  public getSettings(): AppLinksSettings {
    return { ...this.settings };
  }

  public hydrateFromRuntimeConfig(
    appDownloads?: Partial<AppLinksSettings> | null,
    updatedAt?: string
  ): AppLinksSettings {
    if (!appDownloads || typeof appDownloads !== 'object') {
      return this.getSettings();
    }

    const next = sanitizeAppLinksSettings({
      ...this.settings,
      androidUrl: typeof appDownloads.androidUrl === 'string' ? appDownloads.androidUrl : this.settings.androidUrl,
      androidEnabled:
        typeof appDownloads.androidEnabled === 'boolean'
          ? appDownloads.androidEnabled
          : this.settings.androidEnabled,
      androidVersion:
        typeof appDownloads.androidVersion === 'string'
          ? appDownloads.androidVersion
          : this.settings.androidVersion,
      iosUrl: typeof appDownloads.iosUrl === 'string' ? appDownloads.iosUrl : this.settings.iosUrl,
      iosEnabled:
        typeof appDownloads.iosEnabled === 'boolean' ? appDownloads.iosEnabled : this.settings.iosEnabled,
      iosVersion:
        typeof appDownloads.iosVersion === 'string' ? appDownloads.iosVersion : this.settings.iosVersion,
      windowsUrl:
        typeof appDownloads.windowsUrl === 'string' ? appDownloads.windowsUrl : this.settings.windowsUrl,
      windowsEnabled:
        typeof appDownloads.windowsEnabled === 'boolean'
          ? appDownloads.windowsEnabled
          : this.settings.windowsEnabled,
      windowsVersion:
        typeof appDownloads.windowsVersion === 'string'
          ? appDownloads.windowsVersion
          : this.settings.windowsVersion,
      macUrl: typeof appDownloads.macUrl === 'string' ? appDownloads.macUrl : this.settings.macUrl,
      macEnabled:
        typeof appDownloads.macEnabled === 'boolean' ? appDownloads.macEnabled : this.settings.macEnabled,
      macVersion:
        typeof appDownloads.macVersion === 'string' ? appDownloads.macVersion : this.settings.macVersion,
      apkUrl: typeof appDownloads.apkUrl === 'string' ? appDownloads.apkUrl : this.settings.apkUrl,
      apkEnabled:
        typeof appDownloads.apkEnabled === 'boolean' ? appDownloads.apkEnabled : this.settings.apkEnabled,
      lastUpdated:
        typeof updatedAt === 'string' && updatedAt
          ? updatedAt
          : typeof appDownloads.lastUpdated === 'string' && appDownloads.lastUpdated
            ? appDownloads.lastUpdated
            : this.settings.lastUpdated,
    });

    const changed = JSON.stringify(next) !== JSON.stringify(this.settings);
    if (changed) {
      this.settings = next;
      try {
        safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.settings));
      } catch (e) {
        console.error('Failed to persist hydrated app links settings', e);
      }
      this.notify();
    }

    return this.getSettings();
  }

  public async syncFromServer(): Promise<AppLinksSettings> {
    if (typeof window === 'undefined') return this.getSettings();
    if (this.syncInFlight) return this.syncInFlight;

    this.syncInFlight = (async () => {
      try {
        const data = await fetchSharedRuntimeConfig(false);
        if (data?.success && data?.config?.appDownloads) {
          return this.hydrateFromRuntimeConfig(data.config.appDownloads, data.config.updatedAt);
        }
      } catch {
        // Non-blocking fallback to cached/default settings
      } finally {
        this.syncInFlight = null;
      }
      return this.getSettings();
    })();

    return this.syncInFlight;
  }

  public saveSettings(newSettings: Partial<AppLinksSettings>): AppLinksSettings {
    this.settings = {
      ...this.settings,
      ...newSettings,
    };
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.error('Failed to save app links settings', e);
    }
    this.notify();
    return this.getSettings();
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  private notify() {
    listeners.forEach((fn) => fn());
  }
}

export const appSettingsService = new AppSettingsService();
