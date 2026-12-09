import { safeSetLocalStorage } from '../utils/safeStorage';

export type AdPlacementId =
  | 'top-header'
  | 'bottom-header'
  | 'before-hero'
  | 'after-hero'
  | 'top-article'
  | 'mid-article'
  | 'end-article'
  | 'top-academy'
  | 'inside-academy-articles'
  | 'bottom-academy-articles'
  | 'top-news'
  | 'inside-news-page'
  | 'sidebar-right'
  | 'sidebar-left'
  | 'before-footer'
  | 'inside-footer'
  | 'floating-bottom'
  | 'floating-top'
  | 'popup-entry'
  | 'popup-delay'
  | 'between-news-cards'
  | 'between-academy-cards'
  | 'inside-social-feed'
  | 'inside-chart-analyst'
  | 'inside-prices-page'
  | 'before-gold-pound'
  | 'sticky-bottom-bar'
  | 'content-slot-1'
  | 'content-slot-2';

export type AdType = 'code' | 'media';
export type TargetWindow = '_blank' | '_self';

export interface AdItem {
  id: string;
  name: string;
  placement: AdPlacementId;
  enabled: boolean;
  type: AdType;
  
  // For 'code' type (HTML / JS / AdSense / Ad Manager)
  htmlCode?: string;

  // For 'media' type (Image / GIF / WebP / SVG / MP4)
  mediaUrl?: string;
  mediaType?: 'image' | 'video'; // image covers JPG, PNG, GIF, WebP, SVG
  targetUrl?: string;
  targetWindow?: TargetWindow;

  // Scheduling (ISO strings)
  startDate?: string;
  endDate?: string;

  // For popup-delay placement
  popupDelaySeconds?: number;

  // Stats
  impressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdPlacementInfo {
  id: AdPlacementId;
  nameAr: string;
  nameEn: string;
  description: string;
  category: 'header_footer' | 'hero' | 'news_academy' | 'layout_sidebars' | 'floating_popups' | 'pages';
}

export const AD_PLACEMENTS: AdPlacementInfo[] = [
  { id: 'top-header', nameAr: 'أعلى الهيدر (Top Header)', nameEn: 'Top Header', description: 'يظهر في أعلى رأس الموقع تماماً فوق شريط التنقل', category: 'header_footer' },
  { id: 'bottom-header', nameAr: 'أسفل الهيدر (Bottom Header)', nameEn: 'Bottom Header', description: 'يظهر مباشرة تحت شريط القائمة الرئيسية', category: 'header_footer' },
  { id: 'before-hero', nameAr: 'قبل الهيرو (Before Hero)', nameEn: 'Before Hero', description: 'يظهر مباشرة فوق قسم الهيرو في الصفحة الرئيسية', category: 'hero' },
  { id: 'after-hero', nameAr: 'بعد الهيرو (After Hero)', nameEn: 'After Hero', description: 'يظهر مباشرة أسفل قسم الهيرو في الصفحة الرئيسية', category: 'hero' },
  { id: 'top-article', nameAr: 'أعلى المقال أو الخبر', nameEn: 'Top Article', description: 'يظهر في بداية تفاصيل المقال أو الخبر فوق العنوان/المحتوى', category: 'news_academy' },
  { id: 'mid-article', nameAr: 'منتصف المقال', nameEn: 'Mid Article', description: 'يظهر بين فقرات الخبر أو المقال', category: 'news_academy' },
  { id: 'end-article', nameAr: 'نهاية المقال', nameEn: 'End Article', description: 'يظهر أسفل محتوى المقال أو الخبر', category: 'news_academy' },
  { id: 'top-academy', nameAr: 'أعلى صفحة الأكاديمية', nameEn: 'Top Academy Page', description: 'يظهر في أعلى رئيسية الأكاديمية والدروس', category: 'news_academy' },
  { id: 'inside-academy-articles', nameAr: 'داخل مقالات الأكاديمية', nameEn: 'Inside Academy Articles', description: 'يظهر داخل محتوى مقال/درس الأكاديمية', category: 'news_academy' },
  { id: 'bottom-academy-articles', nameAr: 'أسفل مقالات الأكاديمية', nameEn: 'Bottom Academy Articles', description: 'يظهر في نهاية دروس الأكاديمية', category: 'news_academy' },
  { id: 'top-news', nameAr: 'أعلى صفحة الأخبار', nameEn: 'Top News Page', description: 'يظهر في أعلى مركز الأخبار', category: 'news_academy' },
  { id: 'inside-news-page', nameAr: 'داخل صفحة الأخبار', nameEn: 'Inside News Page', description: 'يظهر داخل تخطيط قسم الأخبار', category: 'news_academy' },
  { id: 'sidebar-right', nameAr: 'الشريط الجانبي (يمين)', nameEn: 'Right Sidebar', description: 'يظهر في القائمة الجانبية اليمنى للصفحات ذات التخطيط المزدوج', category: 'layout_sidebars' },
  { id: 'sidebar-left', nameAr: 'الشريط الجانبي (يسار)', nameEn: 'Left Sidebar', description: 'يظهر في القائمة الجانبية اليسرى للصفحات ذات التخطيط المزدوج', category: 'layout_sidebars' },
  { id: 'before-footer', nameAr: 'قبل الفوتر (Before Footer)', nameEn: 'Before Footer', description: 'يظهر مباشرة فوق ترويسة ذيل الموقع', category: 'header_footer' },
  { id: 'inside-footer', nameAr: 'داخل الفوتر (Inside Footer)', nameEn: 'Inside Footer', description: 'يظهر كعنصر ترويجي داخل ذيل الموقع', category: 'header_footer' },
  { id: 'floating-bottom', nameAr: 'إعلان عائم أسفل الشاشة', nameEn: 'Floating Bottom Banner', description: 'شريط إعلاني ثابت ومتنقل في أسفل الشاشة', category: 'floating_popups' },
  { id: 'floating-top', nameAr: 'إعلان عائم أعلى الشاشة', nameEn: 'Floating Top Banner', description: 'شريط إعلاني ثابت ومتنقل في أعلى الشاشة', category: 'floating_popups' },
  { id: 'popup-entry', nameAr: 'Popup عند دخول الموقع', nameEn: 'Entry Popup', description: 'نافذة منبثقة تظهر فور دخول الزائر للموقع', category: 'floating_popups' },
  { id: 'popup-delay', nameAr: 'Popup بعد ثوانٍ محددة', nameEn: 'Delayed Popup', description: 'نافذة منبثقة تظهر تلقائياً بعد مرور عدد محدد من الثواني', category: 'floating_popups' },
  { id: 'between-news-cards', nameAr: 'بين بطاقات الأخبار', nameEn: 'Between News Cards', description: 'يظهر كبطاقة إعلانية مدرجة بين شبكة كروت الأخبار', category: 'pages' },
  { id: 'between-academy-cards', nameAr: 'بين بطاقات الأكاديمية', nameEn: 'Between Academy Cards', description: 'يظهر بين شبكة كروت دروس الأكاديمية', category: 'pages' },
  { id: 'inside-social-feed', nameAr: 'داخل المجتمع (Social Feed)', nameEn: 'Inside Social Feed', description: 'يظهر كمنشور ترويجي إعلاني داخل خلاصة المنشورات', category: 'pages' },
  { id: 'inside-chart-analyst', nameAr: 'داخل صفحة تحليل الذكاء الاصطناعي', nameEn: 'Inside AI Chart Page', description: 'يظهر داخل واجهة المحلل المالي الذكي', category: 'pages' },
  { id: 'inside-prices-page', nameAr: 'داخل صفحة الأسعار', nameEn: 'Inside Live Prices Page', description: 'يظهر داخل جداول ومراكز أسعار الذهب والعملات والأسهم', category: 'pages' },
  { id: 'before-gold-pound', nameAr: 'فوق كارت الجنيه الذهب (الرئيسية)', nameEn: 'Before Gold Pound (Home)', description: 'إعلان مدمج بعد أسعار الذهب والفضة العالمية وقبل كارت الجنيه الذهب في الصفحة الرئيسية', category: 'hero' },
  { id: 'sticky-bottom-bar', nameAr: 'الشريط الثابت فوق التنقل السفلي', nameEn: 'Sticky Bottom Bar Above Nav', description: 'موضع إعلان ثابت ومستقل فوق شريط التنقل السفلي على جميع الصفحات المؤهلة', category: 'floating_popups' },
  { id: 'content-slot-1', nameAr: 'إعلان المحتوى الأول (صفحات المحتوى)', nameEn: 'In-Content Ad Slot 1', description: 'الموضع الإعلاني الأول المدمج بعد بداية محتوى المقالات وصفحات التحليل والمعلومات', category: 'pages' },
  { id: 'content-slot-2', nameAr: 'إعلان المحتوى الثاني (صفحات المحتوى)', nameEn: 'In-Content Ad Slot 2', description: 'الموضع الإعلاني الثاني المدمج بعد جزء إضافي من محتوى المقالات وصفحات التحليل', category: 'pages' },
];

const STORAGE_KEY = 'goldpulse_ads_manager_data_v1';

type Listener = () => void;
const listeners: Set<Listener> = new Set();

class AdsManagerService {
  private ads: AdItem[];

  constructor() {
    this.ads = this.loadAds();
  }

  private loadAds(): AdItem[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load ads data from storage', e);
    }
    return [];
  }

  private saveAds(): void {
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.ads));
    } catch (e) {
      console.error('Failed to save ads data', e);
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

  public getAllAds(): AdItem[] {
    return [...this.ads];
  }

  public getAdById(id: string): AdItem | undefined {
    return this.ads.find((a) => a.id === id);
  }

  public getActiveAdForPlacement(placement: AdPlacementId): AdItem | undefined {
    const now = new Date();
    const combined = [...this.ads, ...this.serverHydratedAds];

    // Find all valid active ads for placement
    const valid = combined.filter((ad) => {
      if (!ad.enabled || ad.placement !== placement) return false;

      // Check dates scheduling if configured
      if (ad.startDate) {
        const start = new Date(ad.startDate);
        if (now < start) return false;
      }
      if (ad.endDate) {
        const end = new Date(ad.endDate);
        if (now > end) return false;
      }

      return true;
    });

    if (valid.length === 0) return undefined;
    
    // Return first active or randomly select if multiple
    return valid[0];
  }

  public saveAd(adData: Partial<AdItem> & { name: string; placement: AdPlacementId }): AdItem {
    const now = new Date().toISOString();

    if (adData.id) {
      // Edit existing
      const index = this.ads.findIndex((a) => a.id === adData.id);
      if (index !== -1) {
        const updated: AdItem = {
          ...this.ads[index],
          ...adData,
          updatedAt: now,
        };
        this.ads[index] = updated;
        this.saveAds();
        return updated;
      }
    }

    // Create new
    const newAd: AdItem = {
      id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: adData.name,
      placement: adData.placement,
      enabled: adData.enabled ?? true,
      type: adData.type || 'media',
      htmlCode: adData.htmlCode || '',
      mediaUrl: adData.mediaUrl || '',
      mediaType: adData.mediaType || 'image',
      targetUrl: adData.targetUrl || '',
      targetWindow: adData.targetWindow || '_blank',
      startDate: adData.startDate || '',
      endDate: adData.endDate || '',
      popupDelaySeconds: adData.popupDelaySeconds || 5,
      impressions: 0,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.ads.unshift(newAd);
    this.saveAds();
    return newAd;
  }

  public toggleAdStatus(id: string): boolean {
    const ad = this.ads.find((a) => a.id === id);
    if (ad) {
      ad.enabled = !ad.enabled;
      ad.updatedAt = new Date().toISOString();
      this.saveAds();
      return ad.enabled;
    }
    return false;
  }

  public deleteAd(id: string): boolean {
    const initialLen = this.ads.length;
    this.ads = this.ads.filter((a) => a.id !== id);
    if (this.ads.length !== initialLen) {
      this.saveAds();
      return true;
    }
    return false;
  }

  public recordImpression(id: string): void {
    const ad = this.ads.find((a) => a.id === id);
    if (ad) {
      ad.impressions = (ad.impressions || 0) + 1;
      this.saveAds();
    }
  }

  public recordClick(id: string): void {
    const ad = this.ads.find((a) => a.id === id);
    if (ad) {
      ad.clicks = (ad.clicks || 0) + 1;
      this.saveAds();
    }
  }

  public resetAdStats(id: string): void {
    const ad = this.ads.find((a) => a.id === id);
    if (ad) {
      ad.impressions = 0;
      ad.clicks = 0;
      ad.updatedAt = new Date().toISOString();
      this.saveAds();
    }
  }

  private disabledPlacementsFromServer = new Set<string>();
  private serverHydratedAds: AdItem[] = [];

  public hydrateFromRuntimeConfig(
    adSlots?:
      | Record<string, boolean>
      | Array<{
          id?: string;
          name?: string;
          placement?: string;
          enabled?: boolean;
          type?: AdType;
          htmlCode?: string;
          mediaUrl?: string;
          mediaType?: 'image' | 'video';
          targetUrl?: string;
          targetWindow?: TargetWindow;
          startDate?: string;
          endDate?: string;
        }>
      | null
  ): void {
    if (!adSlots || typeof adSlots !== 'object') return;
    const normalizedInput =
      !Array.isArray(adSlots) && Array.isArray((adSlots as any).adSlots)
        ? (adSlots as any).adSlots
        : adSlots;
    let changed = false;
    const nextDisabled = new Set<string>();
    const nextServerAds: AdItem[] = [];
    if (Array.isArray(normalizedInput)) {
      const placementStates = new Map<string, boolean>();
      for (const slot of normalizedInput) {
        const key = String(slot?.placement || slot?.id || '').trim();
        if (!key) continue;
        if (slot?.enabled !== false) {
          placementStates.set(key, true);
          if ((slot.mediaUrl || slot.htmlCode) && slot.placement) {
            nextServerAds.push({
              id: String(slot.id || `srv_${key}`),
              name: String(slot.name || key),
              placement: slot.placement as AdPlacementId,
              enabled: true,
              type: slot.type === 'code' || slot.htmlCode ? 'code' : 'media',
              htmlCode: slot.htmlCode || '',
              mediaUrl: slot.mediaUrl || '',
              mediaType: slot.mediaType || 'image',
              targetUrl: slot.targetUrl || '',
              targetWindow: slot.targetWindow || '_blank',
              startDate: slot.startDate || '',
              endDate: slot.endDate || '',
              impressions: 0,
              clicks: 0,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
          }
        } else if (!placementStates.has(key)) {
          placementStates.set(key, false);
        }
      }
      placementStates.forEach((enabled, key) => {
        if (!enabled) nextDisabled.add(key);
      });
    } else {
      for (const [key, enabled] of Object.entries(normalizedInput)) {
        if (enabled === false) nextDisabled.add(key);
      }
    }
    if (nextDisabled.size !== this.disabledPlacementsFromServer.size) {
      changed = true;
    } else {
      nextDisabled.forEach((k) => {
        if (!this.disabledPlacementsFromServer.has(k)) changed = true;
      });
    }
    if (nextServerAds.length !== this.serverHydratedAds.length) {
      changed = true;
    }
    this.disabledPlacementsFromServer = nextDisabled;
    this.serverHydratedAds = nextServerAds;
    if (changed) this.notify();
  }

  public isPlacementAllowedByServer(placement: AdPlacementId | string): boolean {
    return !this.disabledPlacementsFromServer.has(placement);
  }
}

export const adsManagerService = new AdsManagerService();
