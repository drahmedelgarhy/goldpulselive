import { safeGetLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';

export interface HeroQuickService {
  id: string;
  titleAr: string;
  titleEn?: string;
  subtitleAr?: string;
  icon: string;
  linkUrl: string;
  target: '_self' | '_blank';
  isVisible: boolean;
  order: number;
}

export interface HeroStatCard {
  id: string;
  value: string;
  titleAr: string;
  titleEn?: string;
  subtitleAr?: string;
  icon?: string;
  iconColor?: string;
  isVisible: boolean;
  order: number;
}

export interface HeroFeatureCard {
  id: string;
  titleAr: string;
  titleEn?: string;
  descriptionAr: string;
  descriptionEn?: string;
  icon: string;
  linkUrl: string;
  target?: '_self' | '_blank';
  iconColor?: string;
  bgColor?: string;
  isVisible: boolean;
  order: number;
}

export interface HeroBrandingConfig {
  // Logo & Identity
  logoUrl?: string; // Base64, SVG, PNG data
  siteName: string; // e.g., 'GoldPulse'
  siteSubtitle: string; // e.g., 'Markets & Gold'

  // Main Hero Header & Banner Text
  heroTitleAr: string;
  heroTitleEn: string;
  heroSubtitleAr: string;
  heroSubtitleEn: string;
  heroDescriptionAr: string;
  heroDescriptionEn: string;

  primaryBtnTextAr: string;
  primaryBtnTextEn: string;
  primaryBtnLink: string;
  primaryBtnTarget: '_self' | '_blank';
  primaryBtnShow: boolean;

  secondaryBtnTextAr: string;
  secondaryBtnTextEn: string;
  secondaryBtnLink: string;
  secondaryBtnTarget: '_self' | '_blank';
  secondaryBtnShow: boolean;

  heroImage: string;
  heroChecklist: string[];

  // Quick Service Buttons inside Hero
  quickServices: HeroQuickService[];

  // Statistics Cards
  statsCards: HeroStatCard[];

  // Feature Cards
  featureCards: HeroFeatureCard[];
}

const STORAGE_KEY = 'goldpulse_hero_branding_config_v1';

export const DEFAULT_HERO_CONFIG: HeroBrandingConfig = {
  logoUrl: '',
  siteName: 'GoldPulse Live',
  siteSubtitle: 'أسعار الذهب العالمية',

  heroTitleAr: 'المنصة العربية الأولى لتحليلات الذهب والأسوق العالمية المباشرة',
  heroTitleEn: 'The Leading Arabic Platform for Live Gold & Global Market Analytics',
  heroSubtitleAr: 'مركز التحليل المالي والأسعار المباشرة',
  heroSubtitleEn: 'Financial Analytics & Live Market Hub',
  heroDescriptionAr: 'تابع أسعار الذهب والعملات والأسهم لحظة بلحظة مع تحليلات الذكاء الاصطناعي وتوصيات كبار الخبراء وأدوات التداول الاحترافية.',
  heroDescriptionEn: 'Track live gold, currency, and stock prices with AI analytics, expert signals, and professional trading tools.',

  primaryBtnTextAr: 'توصيات التداول المباشرة',
  primaryBtnTextEn: 'Live Trading Signals',
  primaryBtnLink: '/signals',
  primaryBtnTarget: '_self',
  primaryBtnShow: true,

  secondaryBtnTextAr: 'أسعار الذهب العالمية',
  secondaryBtnTextEn: 'Global Gold Prices',
  secondaryBtnLink: '/prices',
  secondaryBtnTarget: '_self',
  secondaryBtnShow: true,

  heroImage: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1000&auto=format&fit=crop&q=80',

  heroChecklist: [
    'تحديثات لحظية 24/7',
    'تغطية شاملة للأسواق',
    'تحليل الذكاء الاصطناعي',
    'توصيات تداول مؤكدة',
    'حاسبة ذهب دقيقة',
    'الأكاديمية التعليمية المجانية',
  ],

  quickServices: [
    {
      id: 'qs_1',
      titleAr: 'حاسبة أسعار الذهب',
      subtitleAr: 'حساب العيار والدمغة',
      icon: 'Calculator',
      linkUrl: '/tools',
      target: '_self',
      isVisible: true,
      order: 1,
    },
    {
      id: 'qs_2',
      titleAr: 'التوصيات والإشارات',
      subtitleAr: 'إشارات وتوصيات يومية',
      icon: 'TrendingUp',
      linkUrl: '/signals',
      target: '_self',
      isVisible: true,
      order: 2,
    },
    {
      id: 'qs_3',
      titleAr: 'تحليل الذكاء الاصطناعي',
      subtitleAr: 'محلل الشارت SMC/ICT',
      icon: 'Cpu',
      linkUrl: '/chart-analyst',
      target: '_self',
      isVisible: true,
      order: 3,
    },
    {
      id: 'qs_4',
      titleAr: 'الأكاديمية المجانية',
      subtitleAr: 'دروس ودلائل تعليمية',
      icon: 'GraduationCap',
      linkUrl: '/academy',
      target: '_self',
      isVisible: true,
      order: 4,
    },
  ],

  statsCards: [
    {
      id: 'stat_1',
      value: '15,420',
      titleAr: 'تحديثات يومية',
      subtitleAr: 'تغطية لحظية للسوق',
      icon: 'Activity',
      iconColor: '#D4AF37',
      isVisible: true,
      order: 1,
    },
    {
      id: 'stat_2',
      value: '12',
      titleAr: 'دولة مغطاة',
      subtitleAr: 'أسعار عربية وعالمية',
      icon: 'Globe',
      iconColor: '#3B82F6',
      isVisible: true,
      order: 2,
    },
    {
      id: 'stat_3',
      value: '45',
      titleAr: 'شارت تم تحليله',
      subtitleAr: 'بواسطة الذكاء الاصطناعي',
      icon: 'BarChart3',
      iconColor: '#D4AF37',
      isVisible: true,
      order: 3,
    },
    {
      id: 'stat_4',
      value: '250%',
      titleAr: 'نسبة دقة التوصيات',
      subtitleAr: 'نسبة أرباح تراكمية',
      icon: 'Zap',
      iconColor: '#10B981',
      isVisible: true,
      order: 4,
    },
    {
      id: 'stat_5',
      value: '18',
      titleAr: 'مستخدم نشط',
      subtitleAr: 'متداول في المنصة',
      icon: 'Users',
      iconColor: '#10B981',
      isVisible: true,
      order: 5,
    },
  ],

  featureCards: [
    {
      id: 'feat_1',
      titleAr: 'أسعار الذهب والعملات',
      descriptionAr: 'متابعة لحظية ومباشرة لأسعار الذهب والعملات العالمية والمحلية في الدول العربية',
      icon: 'LineChart',
      linkUrl: '/prices',
      target: '_self',
      iconColor: '#D4AF37',
      bgColor: '#151B23',
      isVisible: true,
      order: 1,
    },
    {
      id: 'feat_2',
      titleAr: 'تحليل الذكاء الاصطناعي',
      descriptionAr: 'قراءة للشارتات والاتجاهات باستخدام نماذج AI المتقدمة وهياكل SMC/ICT',
      icon: 'Cpu',
      linkUrl: '/chart-analyst',
      target: '_self',
      iconColor: '#3B82F6',
      bgColor: '#151B23',
      isVisible: true,
      order: 2,
    },
    {
      id: 'feat_3',
      titleAr: 'توصيات وإشارات التداول',
      descriptionAr: 'نقاط دخول وخروج محددة بدقة مع مستويات جني الأرباح ووقف الخسارة',
      icon: 'Users',
      linkUrl: '/signals',
      target: '_self',
      iconColor: '#10B981',
      bgColor: '#151B23',
      isVisible: true,
      order: 3,
    },
    {
      id: 'feat_4',
      titleAr: 'أدوات وحاسبات متطورة',
      descriptionAr: 'حاسبة الذهب ومحول العملات وحساب الهامش والمخاطر مجاناً',
      icon: 'GraduationCap',
      linkUrl: '/tools',
      target: '_self',
      iconColor: '#8B5CF6',
      bgColor: '#151B23',
      isVisible: true,
      order: 4,
    },
    {
      id: 'feat_5',
      titleAr: 'الأكاديمية المجانية',
      descriptionAr: 'دروس ودلائل تعليمية مجانية للتداول واستراتيجيات SMC/ICT والتحليل المالي',
      icon: 'GraduationCap',
      linkUrl: '/academy',
      target: '_self',
      iconColor: '#EC4899',
      bgColor: '#151B23',
      isVisible: true,
      order: 5,
    },
  ],
};

class HeroService {
  private listeners: (() => void)[] = [];

  public getConfig(): HeroBrandingConfig {
    try {
      const stored = safeGetLocalStorage(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const config: HeroBrandingConfig = {
          ...DEFAULT_HERO_CONFIG,
          ...parsed,
          logoUrl: parsed.logoUrl && !String(parsed.logoUrl).includes('goldpulse') ? parsed.logoUrl : '',
          siteName: !parsed.siteName || parsed.siteName === 'GoldPulse' ? 'GoldPulse Live' : parsed.siteName,
          quickServices: (parsed.quickServices || DEFAULT_HERO_CONFIG.quickServices).filter(
            (item: HeroQuickService) => item.linkUrl !== '/chat' && !item.titleAr.includes('غرفة') && !item.titleAr.includes('مجتمع')
          ),
          statsCards: parsed.statsCards || DEFAULT_HERO_CONFIG.statsCards,
          featureCards: (parsed.featureCards || DEFAULT_HERO_CONFIG.featureCards).filter(
            (item: HeroFeatureCard) => item.linkUrl !== '/chat' && !item.titleAr.includes('غرفة') && !item.titleAr.includes('مجتمع')
          ),
        };
        return config;
      }
    } catch (e) {
      console.error('Failed to parse hero config', e);
    }
    return DEFAULT_HERO_CONFIG;
  }

  public saveConfig(config: HeroBrandingConfig): boolean {
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(config));
      this.notify();
      return true;
    } catch (e) {
      console.error('Failed to save hero config', e);
      return false;
    }
  }

  public resetToDefault(): HeroBrandingConfig {
    this.saveConfig(DEFAULT_HERO_CONFIG);
    return DEFAULT_HERO_CONFIG;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => {
      try {
        l();
      } catch (e) {
        console.error('Error in heroService listener', e);
      }
    });
  }
}

export const heroService = new HeroService();
