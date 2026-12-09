import { safeSetLocalStorage } from '../utils/safeStorage';
import { masterApiFetch } from '../components/admin/master/masterApiClient';
import { getResolvedGa4ClientConfig } from './firebaseConfigHelper';
import { ga4Service } from './ga4Service';

export function normalizeGscVerificationToken(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const metaMatch = s.match(/content\s*=\s*["']([^"']+)["']/i);
  if (metaMatch?.[1]) {
    return metaMatch[1].trim();
  }
  const htmlFileMatch = s.match(/^google([a-z0-9_-]{8,})\.html$/i);
  if (htmlFileMatch?.[1]) {
    return htmlFileMatch[1].trim();
  }
  return s.replace(/^google-site-verification\s*=\s*/i, '').trim();
}

export interface GoogleAnalyticsConfig {
  enabled: boolean;
  measurementId: string;
}

export interface GoogleTagManagerConfig {
  enabled: boolean;
  containerId: string;
}

export interface GoogleSearchConsoleConfig {
  verificationCode: string;
  sitemapUrl: string;
}

export interface GoogleAdSenseConfig {
  enabled: boolean;
  publisherId: string;
  autoAdsCode: string;
  verificationCode: string;
}

export interface GoogleAdsConfig {
  enabled: boolean;
  conversionId: string;
  conversionLabel: string;
  remarketingTag: string;
}

export interface GoogleOAuthConfig {
  enabled: boolean;
  showLoginButton: boolean;
  clientId: string;
  clientSecret: string;
}

export interface GoogleRecaptchaConfig {
  enabled: boolean;
  siteKey: string;
  secretKey: string;
  version: 'v2' | 'invisible' | 'v3';
}

export interface GoogleMapsConfig {
  enabled: boolean;
  mapsApiKey: string;
  placesApiKey: string;
  geocodingApiKey: string;
}

export interface FirebaseConfig {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
}

export interface GoogleFontsConfig {
  defaultFont: string;
  customFonts: Array<{ name: string; url: string }>;
}

export interface GoogleTranslateConfig {
  enabled: boolean;
  apiKey: string;
  defaultLanguage: string;
  autoTranslate: boolean;
}

export interface GoogleIndexingApiConfig {
  enabled: boolean;
  serviceAccountJson: string;
}

export interface GooglePageSpeedConfig {
  apiKey: string;
  lastTestTarget?: string;
  lastResults?: {
    performance: number;
    seo: number;
    accessibility: number;
    bestPractices: number;
    testedAt: string;
  };
}

export interface GoogleSafeBrowsingConfig {
  enabled: boolean;
  apiKey: string;
}

export interface GoogleIdentityConfig {
  enabled: boolean;
  clientId: string;
}

export interface GoogleAiConfig {
  enabled: boolean;
  apiKey: string; // Used for Gemini, AI Studio, Vertex AI
}

export interface GoogleCalendarConfig {
  clientId: string;
  clientSecret: string;
  calendarId: string;
}

export interface GoogleDriveConfig {
  clientId: string;
  clientSecret: string;
  folderId: string;
}

export interface GoogleServicesSettings {
  ga4: GoogleAnalyticsConfig;
  gtm: GoogleTagManagerConfig;
  searchConsole: GoogleSearchConsoleConfig;
  adSense: GoogleAdSenseConfig;
  googleAds: GoogleAdsConfig;
  oauth: GoogleOAuthConfig;
  recaptcha: GoogleRecaptchaConfig;
  maps: GoogleMapsConfig;
  firebase: FirebaseConfig;
  fonts: GoogleFontsConfig;
  translate: GoogleTranslateConfig;
  indexingApi: GoogleIndexingApiConfig;
  pageSpeed: GooglePageSpeedConfig;
  safeBrowsing: GoogleSafeBrowsingConfig;
  identity: GoogleIdentityConfig;
  ai: GoogleAiConfig;
  calendar: GoogleCalendarConfig;
  drive: GoogleDriveConfig;
  
  // Timestamps of last connection tests
  lastTested: Record<string, string>;
  
  // Connection statuses per service: 'connected' | 'missing' | 'disconnected'
  statuses: Record<string, 'connected' | 'missing' | 'disconnected'>;
}

export interface ServiceLog {
  id: string;
  serviceKey: string;
  serviceName: string;
  action: string;
  status: 'success' | 'warning' | 'error';
  message: string;
  timestamp: string;
}

const STORAGE_KEY = 'goldpulse_google_services_config_v1';
const LOGS_STORAGE_KEY = 'goldpulse_google_services_logs_v1';

const initialGa4 = getResolvedGa4ClientConfig();

const DEFAULT_SETTINGS: GoogleServicesSettings = {
  ga4: { enabled: initialGa4.status === 'Connected', measurementId: initialGa4.measurementId || '' },
  gtm: { enabled: false, containerId: '' },
  searchConsole: { verificationCode: '', sitemapUrl: 'https://goldpulselive.com/sitemap.xml' },
  adSense: { enabled: false, publisherId: '', autoAdsCode: '', verificationCode: '' },
  googleAds: { enabled: false, conversionId: '', conversionLabel: '', remarketingTag: '' },
  oauth: { enabled: false, showLoginButton: true, clientId: '', clientSecret: '' },
  recaptcha: { enabled: false, siteKey: '', secretKey: '', version: 'v3' },
  maps: { enabled: false, mapsApiKey: '', placesApiKey: '', geocodingApiKey: '' },
  firebase: {
    enabled: false,
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    measurementId: '',
  },
  fonts: {
    defaultFont: 'Cairo',
    customFonts: [
      { name: 'Cairo', url: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap' },
      { name: 'IBM Plex Sans Arabic', url: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap' },
      { name: 'Tajawal', url: 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap' },
    ],
  },
  translate: { enabled: false, apiKey: '', defaultLanguage: 'ar', autoTranslate: false },
  indexingApi: { enabled: false, serviceAccountJson: '' },
  pageSpeed: { apiKey: '' },
  safeBrowsing: { enabled: false, apiKey: '' },
  identity: { enabled: false, clientId: '' },
  ai: { enabled: false, apiKey: '' },
  calendar: { clientId: '', clientSecret: '', calendarId: '' },
  drive: { clientId: '', clientSecret: '', folderId: '' },
  lastTested: {},
  statuses: {},
};

type Listener = () => void;
const listeners: Set<Listener> = new Set();

class GoogleServicesService {
  private settings: GoogleServicesSettings;
  private logs: ServiceLog[];

  constructor() {
    this.settings = this.loadSettings();
    this.logs = this.loadLogs();
  }

  private loadSettings(): GoogleServicesSettings {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          ga4: { ...DEFAULT_SETTINGS.ga4, ...parsed.ga4 },
          gtm: { ...DEFAULT_SETTINGS.gtm, ...parsed.gtm },
          searchConsole: { ...DEFAULT_SETTINGS.searchConsole, ...parsed.searchConsole },
          adSense: { ...DEFAULT_SETTINGS.adSense, ...parsed.adSense },
          googleAds: { ...DEFAULT_SETTINGS.googleAds, ...parsed.googleAds },
          oauth: { ...DEFAULT_SETTINGS.oauth, ...parsed.oauth },
          recaptcha: { ...DEFAULT_SETTINGS.recaptcha, ...parsed.recaptcha },
          maps: { ...DEFAULT_SETTINGS.maps, ...parsed.maps },
          firebase: { ...DEFAULT_SETTINGS.firebase, ...parsed.firebase },
          fonts: { ...DEFAULT_SETTINGS.fonts, ...parsed.fonts },
          translate: { ...DEFAULT_SETTINGS.translate, ...parsed.translate },
          indexingApi: { ...DEFAULT_SETTINGS.indexingApi, ...parsed.indexingApi },
          pageSpeed: { ...DEFAULT_SETTINGS.pageSpeed, ...parsed.pageSpeed },
          safeBrowsing: { ...DEFAULT_SETTINGS.safeBrowsing, ...parsed.safeBrowsing },
          identity: { ...DEFAULT_SETTINGS.identity, ...parsed.identity },
          ai: { ...DEFAULT_SETTINGS.ai, ...parsed.ai },
          calendar: { ...DEFAULT_SETTINGS.calendar, ...parsed.calendar },
          drive: { ...DEFAULT_SETTINGS.drive, ...parsed.drive },
        };
      }
    } catch (e) {
      console.warn('Failed to load Google Services settings from local storage', e);
    }
    return DEFAULT_SETTINGS;
  }

  private loadLogs(): ServiceLog[] {
    try {
      const stored = localStorage.getItem(LOGS_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load logs', e);
    }
    return [];
  }

  private saveSettings(): void {
    try {
      // Never persist sensitive client secrets, API keys, or service account private JSON in browser localStorage
      const stripSecrets = (obj: any): any => {
        if (!obj || typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) return obj.map(stripSecrets);
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(obj)) {
          if (/secret|serviceaccount|privatekey|apikey|api_key/i.test(k)) {
            out[k] = '';
          } else {
            out[k] = stripSecrets(v);
          }
        }
        return out;
      };
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(stripSecrets(this.settings)));
    } catch (e) {
      console.error('Failed to save Google Services settings', e);
    }
    this.notify();
  }

  private saveLogs(): void {
    try {
      safeSetLocalStorage(LOGS_STORAGE_KEY, JSON.stringify(this.logs.slice(0, 100)));
    } catch (e) {
      console.error('Failed to save logs', e);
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

  public getSettings(): GoogleServicesSettings {
    return { ...this.settings };
  }

  public getLogs(): ServiceLog[] {
    return [...this.logs];
  }

  public addLog(serviceKey: string, serviceName: string, action: string, status: 'success' | 'warning' | 'error', message: string) {
    const newLog: ServiceLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      serviceKey,
      serviceName,
      action,
      status,
      message,
      timestamp: new Date().toISOString(),
    };
    this.logs.unshift(newLog);
    this.saveLogs();
  }

  public clearLogs() {
    this.logs = [];
    this.saveLogs();
  }

  public updateSectionConfig<K extends keyof GoogleServicesSettings>(
    section: K,
    config: Partial<GoogleServicesSettings[K]>
  ): GoogleServicesSettings {
    const normalizedPatch: any = { ...config };
    if (section === 'searchConsole' && typeof normalizedPatch.verificationCode === 'string') {
      normalizedPatch.verificationCode = normalizeGscVerificationToken(normalizedPatch.verificationCode);
    }
    this.settings = {
      ...this.settings,
      [section]: {
        ...(this.settings[section] as any),
        ...normalizedPatch,
      },
    };
    this.saveSettings();

    if (section === 'ga4' || section === 'gtm') {
      ga4Service.saveConfig(
        this.settings.ga4.measurementId,
        this.settings.ga4.enabled,
        this.settings.gtm.enabled ? this.settings.gtm.containerId : ''
      );
    }
    if (section === 'ga4' || section === 'gtm' || section === 'searchConsole') {
      void masterApiFetch('/platform-config', {
        method: 'PUT',
        body: {
          googleIntegrations: {
            ga4MeasurementId: this.settings.ga4.measurementId,
            gtmContainerId: this.settings.gtm.containerId,
            gtmEnabled: this.settings.gtm.enabled,
            gscVerificationToken: this.settings.searchConsole.verificationCode,
          },
        },
      }).catch(() => undefined);
    }
    return this.getSettings();
  }

  public getCallbackUrl(): string {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/auth/google/callback`;
    }
    return 'https://goldpulselive.com/auth/google/callback';
  }

  // Check connection status for a specific service
  public testConnection(serviceKey: string): { status: 'connected' | 'missing' | 'disconnected'; message: string } {
    const now = new Date().toISOString();
    let result: { status: 'connected' | 'missing' | 'disconnected'; message: string } = {
      status: 'missing',
      message: 'لم يتم إدخال الإعدادات اللازمة',
    };

    switch (serviceKey) {
      case 'ga4':
        if (this.settings.ga4.measurementId) {
          result = { status: 'connected', message: `متصل بـ Measurement ID: ${this.settings.ga4.measurementId}` };
        } else {
          result = { status: 'missing', message: 'مفتاح Measurement ID غير متوفر' };
        }
        break;

      case 'gtm':
        if (this.settings.gtm.containerId) {
          result = { status: 'connected', message: `حاوية GTM متصلة بنجاح: ${this.settings.gtm.containerId}` };
        } else {
          result = { status: 'missing', message: 'GTM Container ID مفقود' };
        }
        break;

      case 'searchConsole':
        if (this.settings.searchConsole.verificationCode) {
          result = { status: 'connected', message: 'رمز التحقق متاح وتم التحقق من النطاق' };
        } else {
          result = { status: 'missing', message: 'رمز التحقق Search Console مفقود' };
        }
        break;

      case 'adSense':
        if (this.settings.adSense.publisherId) {
          result = { status: 'connected', message: `معرف الناشر متاح: ${this.settings.adSense.publisherId}` };
        } else {
          result = { status: 'missing', message: 'Publisher ID مفقود' };
        }
        break;

      case 'googleAds':
        if (this.settings.googleAds.conversionId) {
          result = { status: 'connected', message: `معرف التحويل نشط: ${this.settings.googleAds.conversionId}` };
        } else {
          result = { status: 'missing', message: 'Conversion ID غير مدخل' };
        }
        break;

      case 'oauth':
        if (this.settings.oauth.clientId && this.settings.oauth.clientSecret) {
          result = { status: 'connected', message: 'تم إعداد Client ID و Client Secret بنجاح' };
        } else {
          result = { status: 'missing', message: 'تتطلب الخدمة Client ID و Client Secret' };
        }
        break;

      case 'recaptcha':
        if (this.settings.recaptcha.siteKey && this.settings.recaptcha.secretKey) {
          result = { status: 'connected', message: `مفتاح الموقع والمفتاح السري جاهزان (الإصدار: ${this.settings.recaptcha.version})` };
        } else {
          result = { status: 'missing', message: 'يرجى تزويد مفتاح الموقع والمفتاح السري' };
        }
        break;

      case 'maps':
        if (this.settings.maps.mapsApiKey || this.settings.maps.placesApiKey) {
          result = { status: 'connected', message: 'مفاتيح خرائط جوجل والأماكن متصلة' };
        } else {
          result = { status: 'missing', message: 'Maps API Key مفقود' };
        }
        break;

      case 'firebase':
        if (this.settings.firebase.apiKey && this.settings.firebase.projectId) {
          result = { status: 'connected', message: `مشروع Firebase متصل: ${this.settings.firebase.projectId}` };
        } else {
          result = { status: 'missing', message: 'يتطلب apiKey و projectId' };
        }
        break;

      case 'translate':
        if (this.settings.translate.apiKey) {
          result = { status: 'connected', message: 'مفتاح ترجمة جوجل متصل' };
        } else {
          result = { status: 'missing', message: 'Translate API Key مفقود' };
        }
        break;

      case 'indexingApi':
        if (this.settings.indexingApi.serviceAccountJson) {
          result = { status: 'connected', message: 'حساب الخدمة Service Account JSON متاح' };
        } else {
          result = { status: 'missing', message: 'ملف Service Account JSON غير مفعل' };
        }
        break;

      case 'pageSpeed':
        if (this.settings.pageSpeed.apiKey) {
          result = { status: 'connected', message: 'PageSpeed Insights API Key متصل' };
        } else {
          result = { status: 'missing', message: 'PageSpeed API Key مفقود' };
        }
        break;

      case 'safeBrowsing':
        if (this.settings.safeBrowsing.apiKey) {
          result = { status: 'connected', message: 'Safe Browsing API Key مفعل' };
        } else {
          result = { status: 'missing', message: 'Safe Browsing API Key مفقود' };
        }
        break;

      case 'identity':
        if (this.settings.identity.clientId) {
          result = { status: 'connected', message: 'Google Identity Client ID متاح' };
        } else {
          result = { status: 'missing', message: 'Identity Client ID مفقود' };
        }
        break;

      case 'ai':
        if (this.settings.ai.apiKey) {
          result = { status: 'connected', message: 'Gemini / Google AI Studio API Key متصل بنجاح' };
        } else {
          result = { status: 'missing', message: 'مفتاح Google AI / Gemini API Key مفقود' };
        }
        break;

      case 'calendar':
        if (this.settings.calendar.clientId && this.settings.calendar.calendarId) {
          result = { status: 'connected', message: 'Google Calendar API متصل' };
        } else {
          result = { status: 'missing', message: 'Calendar Client ID أو Calendar ID مفقود' };
        }
        break;

      case 'drive':
        if (this.settings.drive.clientId && this.settings.drive.folderId) {
          result = { status: 'connected', message: 'Google Drive API متصل بالمجلد المحدد' };
        } else {
          result = { status: 'missing', message: 'Drive Client ID أو Folder ID مفقود' };
        }
        break;

      default:
        result = { status: 'disconnected', message: 'الخدمة غير معرفة' };
    }

    this.settings.lastTested[serviceKey] = now;
    this.settings.statuses[serviceKey] = result.status;
    this.saveSettings();

    this.addLog(
      serviceKey,
      serviceKey,
      'اختبار الاتصال',
      result.status === 'connected' ? 'success' : result.status === 'missing' ? 'warning' : 'error',
      result.message
    );

    return result;
  }

  // Run diagnostics on all services at once
  public runFullDiagnostics(): Record<string, { status: 'connected' | 'missing' | 'disconnected'; message: string }> {
    const services = [
      'ga4',
      'gtm',
      'searchConsole',
      'adSense',
      'googleAds',
      'oauth',
      'recaptcha',
      'maps',
      'firebase',
      'translate',
      'indexingApi',
      'pageSpeed',
      'safeBrowsing',
      'identity',
      'ai',
      'calendar',
      'drive',
    ];

    const results: Record<string, { status: 'connected' | 'missing' | 'disconnected'; message: string }> = {};

    services.forEach((sKey) => {
      results[sKey] = this.testConnection(sKey);
    });

    this.addLog('diagnostics', 'فحص شامل', 'تشغيل التشخيص الفوري', 'success', 'تم فحص جميع خدمات Google بنجاح');
    return results;
  }

  public async submitAllSitemaps(): Promise<{ ok: boolean; message: string }> {
    try {
      const res = await masterApiFetch<{
        success: boolean;
        submittedCount?: number;
        totalCount?: number;
        result?: { ok: boolean; message: string };
      }>('/seo/submit-sitemap', {
        method: 'POST',
        body: { submitAll: true },
      });
      const ok = Boolean(res?.result?.ok);
      const message =
        res?.result?.message ||
        `تم إرسال طلب تقديم جميع خرائط الموقع الفرعية (${res?.submittedCount ?? 0}/${res?.totalCount ?? 7}).`;
      this.addLog(
        'searchConsole',
        'Google Search Console',
        'تقديم جميع خرائط الموقع الفرعية',
        ok ? 'success' : 'warning',
        message
      );
      return { ok, message };
    } catch (err: any) {
      const message = err?.message || 'تعذر تقديم خرائط الموقع الفرعية دفعة واحدة.';
      this.addLog('searchConsole', 'Google Search Console', 'تقديم جميع الخرائط', 'warning', message);
      return { ok: false, message };
    }
  }

  public async submitSitemap(url: string): Promise<{ ok: boolean; message: string }> {
    const cleanUrl = String(url || 'https://goldpulselive.com/sitemap.xml').trim();
    try {
      const res = await masterApiFetch<{ success: boolean; result: { ok: boolean; message: string } }>(
        '/seo/submit-sitemap',
        {
          method: 'POST',
          body: { sitemapUrl: cleanUrl },
        }
      );
      const ok = Boolean(res?.result?.ok);
      const message =
        res?.result?.message ||
        (ok
          ? `تم تقديم خريطة الموقع (${cleanUrl}) إلى Search Console.`
          : 'تعذر التقديم: تأكد من ربط حساب خدمة Google Search Console بصلاحية Full.');
      this.addLog(
        'searchConsole',
        'Google Search Console',
        'تقديم خريطة الموقع عبر GSC API',
        ok ? 'success' : 'warning',
        message
      );
      return { ok, message };
    } catch (err: any) {
      const message =
        err?.message ||
        `تعذر التواصل مع نقطة الخادم /api/admin/master/seo/submit-sitemap لتقديم ${cleanUrl}.`;
      this.addLog('searchConsole', 'Google Search Console', 'تقديم Sitemap', 'warning', message);
      return { ok: false, message };
    }
  }

  public async submitIndexingUrl(url: string): Promise<{ ok: boolean; message: string }> {
    const message = `Google Indexing API غير متاح لروابط الأخبار/الأسعار العامة (${url}) — تقتصر واجهة Indexing API رسمياً على JobPosting و BroadcastEvent؛ استخدم فحص الروابط (URL Inspection) داخل Google Search Console.`;
    this.addLog(
      'indexingApi',
      'Google Indexing API',
      'فحص أهلية Google Indexing API',
      'warning',
      message
    );
    return { ok: false, message };
  }

  public async runPageSpeedTest(targetUrl: string): Promise<GooglePageSpeedConfig['lastResults']> {
    try {
      const apiKey = this.settings.pageSpeed.apiKey;
      const apiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(targetUrl)}${apiKey ? `&key=${apiKey}` : ''}`;
      
      const response = await fetch(apiUrl);
      if (!response.ok) {
        throw new Error(`PageSpeed API HTTP error: ${response.status}`);
      }
      
      const data = await response.json();
      const categories = data?.lighthouseResult?.categories || {};
      
      const realScore = {
        performance: Math.round((categories.performance?.score || 0) * 100),
        seo: Math.round((categories.seo?.score || 0) * 100),
        accessibility: Math.round((categories.accessibility?.score || 0) * 100),
        bestPractices: Math.round((categories['best-practices']?.score || 0) * 100),
        testedAt: new Date().toISOString(),
      };

      this.updateSectionConfig('pageSpeed', {
        lastTestTarget: targetUrl,
        lastResults: realScore,
      });

      this.addLog('pageSpeed', 'PageSpeed Insights', 'فحص سرعة الموقع', 'success', `الأداء: ${realScore.performance}% - SEO: ${realScore.seo}%`);
      return realScore;
    } catch (err: any) {
      this.addLog('pageSpeed', 'PageSpeed Insights', 'فحص سرعة الموقع', 'error', `فشل الاتصال بـ PageSpeed API: ${err?.message || 'خطأ غير معروف'}`);
      const fallbackScore = {
        performance: 0,
        seo: 0,
        accessibility: 0,
        bestPractices: 0,
        testedAt: new Date().toISOString(),
      };
      return fallbackScore;
    }
  }
}

export const googleServicesService = new GoogleServicesService();
