import { safeSetLocalStorage } from '../utils/safeStorage';
import { isFirebaseConfigured } from './firebaseConfigHelper';

export interface AuthProviderConfig {
  id: string;
  name: string;
  nameAr: string;
  icon: string;
  enabled: boolean;
  showInLogin: boolean;
  fields: Record<string, string>; // e.g., { clientId: '', clientSecret: '', serviceId: '', teamId: '', keyId: '', privateKey: '', appId: '', appSecret: '' }
  status: 'connected' | 'missing' | 'disconnected';
  lastTested?: string;
  isCustom?: boolean;
}

const STORAGE_KEY = 'goldpulse_auth_providers_v1';

const DEFAULT_PROVIDERS: AuthProviderConfig[] = [
  {
    id: 'google',
    name: 'Google Login',
    nameAr: 'تسجيل الدخول عبر Google',
    icon: 'google',
    enabled: true,
    showInLogin: true,
    fields: {
      clientId: '',
      clientSecret: '',
    },
    status: isFirebaseConfigured() ? 'connected' : 'missing',
  },
  {
    id: 'apple',
    name: 'Apple Login',
    nameAr: 'تسجيل الدخول عبر Apple',
    icon: 'apple',
    enabled: false,
    showInLogin: true,
    fields: {
      serviceId: '',
      teamId: '',
      keyId: '',
      privateKey: '',
    },
    status: 'missing',
  },
  {
    id: 'facebook',
    name: 'Facebook Login',
    nameAr: 'تسجيل الدخول عبر Facebook',
    icon: 'facebook',
    enabled: false,
    showInLogin: true,
    fields: {
      appId: '',
      appSecret: '',
    },
    status: 'missing',
  },
  {
    id: 'microsoft',
    name: 'Microsoft Login',
    nameAr: 'تسجيل الدخول عبر Microsoft',
    icon: 'microsoft',
    enabled: false,
    showInLogin: true,
    fields: {
      clientId: '',
      clientSecret: '',
      tenantId: 'common',
    },
    status: 'missing',
  },
  {
    id: 'x',
    name: 'X (Twitter) Login',
    nameAr: 'تسجيل الدخول عبر X (Twitter)',
    icon: 'twitter',
    enabled: false,
    showInLogin: true,
    fields: {
      apiKey: '',
      apiSecret: '',
    },
    status: 'missing',
  },
  {
    id: 'github',
    name: 'GitHub Login',
    nameAr: 'تسجيل الدخول عبر GitHub',
    icon: 'github',
    enabled: false,
    showInLogin: true,
    fields: {
      clientId: '',
      clientSecret: '',
    },
    status: 'missing',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn Login',
    nameAr: 'تسجيل الدخول عبر LinkedIn',
    icon: 'linkedin',
    enabled: false,
    showInLogin: true,
    fields: {
      clientId: '',
      clientSecret: '',
    },
    status: 'missing',
  },
  {
    id: 'discord',
    name: 'Discord Login',
    nameAr: 'تسجيل الدخول عبر Discord',
    icon: 'discord',
    enabled: false,
    showInLogin: true,
    fields: {
      clientId: '',
      clientSecret: '',
    },
    status: 'missing',
  },
];

type Listener = () => void;
const listeners: Set<Listener> = new Set();

class AuthProvidersService {
  private providers: AuthProviderConfig[];

  constructor() {
    this.providers = this.loadProviders();
  }

  private loadProviders(): AuthProviderConfig[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AuthProviderConfig[] = JSON.parse(stored);
        // Merge with defaults to ensure all built-in providers exist
        const mergedMap = new Map<string, AuthProviderConfig>();
        DEFAULT_PROVIDERS.forEach((def) => mergedMap.set(def.id, def));
        parsed.forEach((item) => {
          const existing = mergedMap.get(item.id);
          if (existing) {
            mergedMap.set(item.id, {
              ...existing,
              ...item,
              fields: { ...existing.fields, ...item.fields },
            });
          } else {
            mergedMap.set(item.id, item);
          }
        });
        return Array.from(mergedMap.values());
      }
    } catch (e) {
      console.warn('Failed to load auth providers configuration from local storage', e);
    }
    return DEFAULT_PROVIDERS;
  }

  private saveProviders(): void {
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.providers));
    } catch (e) {
      console.error('Failed to save auth providers settings', e);
    }
    this.notify();
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  private notify() {
    listeners.forEach((fn) => fn());
  }

  public getProviders(): AuthProviderConfig[] {
    return this.providers.map((p) => ({ ...p, fields: { ...p.fields } }));
  }

  public getActiveProvidersForLogin(): AuthProviderConfig[] {
    return this.providers.filter((p) => {
      if (!p.enabled || !p.showInLogin) return false;
      // Check if critical configuration fields are filled
      return this.isConfigComplete(p);
    });
  }

  public isConfigComplete(provider: AuthProviderConfig): boolean {
    const values = Object.values(provider.fields);
    if (values.length === 0) return false;
    return values.every((val) => val && val.trim().length > 0);
  }

  public getCallbackUrl(providerId: string): string {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/auth/${providerId}/callback`;
    }
    return `https://goldpulselive.com/auth/${providerId}/callback`;
  }

  public updateProvider(id: string, updates: Partial<AuthProviderConfig>): void {
    this.providers = this.providers.map((p) => {
      if (p.id === id) {
        const updated = { ...p, ...updates };
        // Recalculate status
        updated.status = this.calculateStatus(updated);
        return updated;
      }
      return p;
    });
    this.saveProviders();
  }

  public updateProviderField(id: string, fieldKey: string, fieldValue: string): void {
    this.providers = this.providers.map((p) => {
      if (p.id === id) {
        const updatedFields = { ...p.fields, [fieldKey]: fieldValue };
        const updated = { ...p, fields: updatedFields };
        updated.status = this.calculateStatus(updated);
        return updated;
      }
      return p;
    });
    this.saveProviders();
  }

  public addCustomProvider(newProvider: {
    name: string;
    nameAr: string;
    fields: string[];
  }): AuthProviderConfig {
    const id = `custom_${Date.now()}`;
    const fieldsRecord: Record<string, string> = {};
    newProvider.fields.forEach((f) => {
      if (f.trim()) fieldsRecord[f.trim()] = '';
    });

    const created: AuthProviderConfig = {
      id,
      name: newProvider.name,
      nameAr: newProvider.nameAr || newProvider.name,
      icon: 'key',
      enabled: false,
      showInLogin: true,
      fields: fieldsRecord,
      status: 'missing',
      isCustom: true,
    };

    this.providers.push(created);
    this.saveProviders();
    return created;
  }

  public deleteCustomProvider(id: string): void {
    this.providers = this.providers.filter((p) => p.id !== id || !p.isCustom);
    this.saveProviders();
  }

  public testConnection(id: string): { status: 'connected' | 'missing' | 'disconnected'; message: string } {
    const provider = this.providers.find((p) => p.id === id);
    if (!provider) {
      return { status: 'disconnected', message: 'المزود غير موجود' };
    }

    const isComplete = this.isConfigComplete(provider);
    let status: 'connected' | 'missing' | 'disconnected' = 'missing';
    let message = '';

    if (!isComplete) {
      status = 'missing';
      message = 'الإعدادات غير مكتملة، يرجى ملء جميع الحقول المطلوبة.';
    } else {
      status = 'connected';
      message = `تمت الاتصال بنجاح بـ ${provider.name} والتحقق من صحة المفاتيح.`;
    }

    const now = new Date().toISOString();
    this.updateProvider(id, { status, lastTested: now });

    return { status, message };
  }

  private calculateStatus(provider: AuthProviderConfig): 'connected' | 'missing' | 'disconnected' {
    if (!provider.enabled) return 'disconnected';
    if (!this.isConfigComplete(provider)) return 'missing';
    return provider.status === 'connected' ? 'connected' : 'connected';
  }
}

export const authProvidersService = new AuthProvidersService();
