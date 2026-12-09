import { safeGetLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';

export interface FooterLink {
  id: string;
  titleAr: string;
  titleEn?: string;
  url: string;
  badge?: string;
  badgeColor?: string;
  target?: '_self' | '_blank';
  isHidden?: boolean;
  order: number;
}

export interface FooterSection {
  id: string;
  titleAr: string;
  titleEn?: string;
  type: 'links' | 'text' | 'about' | 'social';
  contentAr?: string;
  contentEn?: string;
  isHidden?: boolean;
  order: number;
  links: FooterLink[];
}

export interface FooterConfig {
  sections: FooterSection[];
  disclaimerAr: string;
  disclaimerEn: string;
  showDisclaimer: boolean;
  copyrightAr: string;
  copyrightEn: string;
  showCopyright: boolean;
}

const STORAGE_KEY = 'goldpulse_footer_config_v3';

const DEFAULT_FOOTER_CONFIG: FooterConfig = {
  showDisclaimer: true,
  disclaimerAr: 'إخلاء المسؤولية عن المخاطر: التداول في الأسواق المالية والعملات الرقمية ينطوي على مخاطر عالية قد لا تناسب جميع المستثمرين. التحليلات والبيانات المقدمة في GoldPulse Live هي لأغراض تعليمية وإخبارية فقط ولا تعتبر استشارة مالية أو استثمارية مباشرة.',
  disclaimerEn: 'Risk Disclaimer: Trading financial instruments and cryptocurrencies involves high risk. Analysis and data provided on GoldPulse Live are for informational and educational purposes only and do not constitute direct investment advice.',
  showCopyright: true,
  copyrightAr: 'جميع الحقوق محفوظة © 2026 GoldPulse Live - منصة أسعار الذهب والأسواق العالمية',
  copyrightEn: 'All rights reserved © 2026 GoldPulse Live - Global Gold & Financial Market Intelligence',
  sections: [
    {
      id: 'sec_about',
      titleAr: 'عن GoldPulse Live',
      titleEn: 'About GoldPulse Live',
      type: 'about',
      contentAr: 'منصتك المتقدمة لمتابعة أسعار الذهب والعملات، التوصيات اللحظية، والتحليل الفني الذكي بالذكاء الاصطناعي.',
      contentEn: 'Your premier platform for live gold & currency prices, real-time trading signals, and AI chart analysis.',
      isHidden: false,
      order: 1,
      links: []
    },
    {
      id: 'sec_main_nav',
      titleAr: 'أقسام الموقع الرئيسية',
      titleEn: 'Main Sections',
      type: 'links',
      isHidden: false,
      order: 2,
      links: [
        { id: 'm_ftr_1', titleAr: 'الرئيسية', titleEn: 'Home', url: '/', order: 1, isHidden: false },
        { id: 'm_ftr_2', titleAr: 'أسعار الذهب في مصر', titleEn: 'Gold Prices in Egypt', url: '/gold-prices/egypt', order: 2, isHidden: false },
        { id: 'm_ftr_2b', titleAr: 'أسعار الذهب في السعودية', titleEn: 'Gold Prices in Saudi Arabia', url: '/gold-prices/saudi-arabia', order: 3, isHidden: false },
        { id: 'm_ftr_2c', titleAr: 'سوق الصاغة والذهب المستعمل', titleEn: 'Al-Sagha & Used Gold', url: '/al-sagha/used-gold', order: 4, isHidden: false },
        { id: 'm_ftr_3', titleAr: 'أسعار الذهب عالميًا', titleEn: 'Global Gold Prices', url: '/gold-prices', order: 5, isHidden: false },
        { id: 'm_ftr_community', titleAr: 'مجتمع نبض الذهب مباشر', titleEn: 'GoldPulse Live Community', url: '/community', badge: 'مجتمع', order: 6, isHidden: false },
        { id: 'm_ftr_4', titleAr: 'الحاسبات والأدوات', titleEn: 'Calculators & Tools', url: '/tools', order: 7, isHidden: false },
        { id: 'm_ftr_5', titleAr: 'الأخبار والتحليلات', titleEn: 'News & Analysis', url: '/news', order: 8, isHidden: false },
        { id: 'm_ftr_6', titleAr: 'توصيات وإشارات التداول', titleEn: 'Trading Signals', url: '/signals', badge: 'حية', order: 9, isHidden: false },
        { id: 'm_ftr_8', titleAr: 'الأكاديمية التعليمية', titleEn: 'Educational Academy', url: '/academy', order: 10, isHidden: false },
        { id: 'm_ftr_download', titleAr: 'مركز التحميل وتطبيق Android', titleEn: 'Download Center', url: '/downloads', order: 11, isHidden: false }
      ]
    },
    {
      id: 'sec_tools',
      titleAr: 'الأدوات والخدمات',
      titleEn: 'Tools & Services',
      type: 'links',
      isHidden: false,
      order: 3,
      links: [
        { id: 't_1', titleAr: 'حاسبة أرباح الذهب', titleEn: 'Gold Profit Calculator', url: 'tools', order: 1, isHidden: false },
        { id: 't_2', titleAr: 'حاسبة حجم اللوت (Lot Calculator)', titleEn: 'Lot Calculator', url: 'tools', order: 2, isHidden: false },
        { id: 't_3', titleAr: 'محول الذهب والعملات', titleEn: 'Gold & Currency Converter', url: 'tools', order: 3, isHidden: false },
        { id: 't_4', titleAr: 'المعلومات والتقويم الاقتصادي', titleEn: 'Economic Calendar & Market Info', url: 'calendar', order: 4, isHidden: false },
        { id: 't_5', titleAr: '🚀 مركز التحميل (Download Center)', titleEn: 'Download Center App', url: 'downloads', badge: 'تطبيقات', order: 5, isHidden: false }
      ]
    },
    {
      id: 'sec_legal',
      titleAr: 'المعلومات القانونية',
      titleEn: 'Legal Information',
      type: 'links',
      isHidden: false,
      order: 4,
      links: [
        { id: 'l_1', titleAr: 'سياسة الخصوصية', titleEn: 'Privacy Policy', url: 'legal-privacy', order: 1, isHidden: false },
        { id: 'l_2', titleAr: 'شروط الاستخدام', titleEn: 'Terms of Service', url: 'legal-terms', order: 2, isHidden: false },
        { id: 'l_3', titleAr: 'سياسة الكوكيز', titleEn: 'Cookie Policy', url: 'legal-cookies', order: 3, isHidden: false },
        { id: 'l_4', titleAr: 'إخلاء المسؤولية', titleEn: 'Disclaimer', url: 'legal-disclaimer', order: 4, isHidden: false },
        { id: 'l_5', titleAr: 'الإفصاح عن المخاطر', titleEn: 'Risk Disclosure', url: 'legal-risk-disclosure', order: 5, isHidden: false },
        { id: 'l_6', titleAr: 'سياسة الاسترداد', titleEn: 'Refund Policy', url: 'legal-refund-policy', order: 6, isHidden: false },
        { id: 'l_7', titleAr: 'حذف الحساب والبيانات', titleEn: 'Delete Account', url: 'legal-delete-account', order: 7, isHidden: true }
      ]
    },
    {
      id: 'sec_community',
      titleAr: 'الدعم والخدمات',
      titleEn: 'Support & Help',
      type: 'links',
      isHidden: false,
      order: 5,
      links: [
        { id: 'c_1', titleAr: 'من نحن', titleEn: 'About Us', url: 'legal-about', order: 1, isHidden: false },
        { id: 'c_2', titleAr: 'الأسئلة الشائعة', titleEn: 'FAQ', url: 'legal-faq', order: 2, isHidden: false },
        { id: 'c_3', titleAr: 'مركز المساعدة', titleEn: 'Help Center', url: 'legal-help-center', order: 3, isHidden: false },
        { id: 'c_4', titleAr: 'اتصل بنا', titleEn: 'Contact Us', url: '#contact', order: 4, isHidden: false },
        { id: 'c_5', titleAr: 'خريطة الموقع Sitemap.xml', titleEn: 'Sitemap.xml', url: '#sitemap', badge: 'XML', order: 5, isHidden: false },
        { id: 'c_6', titleAr: 'لوحة التحكم الإدارية', titleEn: 'Admin Dashboard', url: 'admin-login', badge: 'Admin', order: 6, isHidden: true }
      ]
    },
    {
      id: 'sec_social',
      titleAr: 'تابعنا',
      titleEn: 'Follow Us',
      type: 'social',
      isHidden: false,
      order: 6,
      links: []
    }
  ]
};

type Listener = () => void;

class FooterService {
  private config: FooterConfig;
  private listeners: Listener[] = [];

  constructor() {
    this.config = this.loadConfig();
  }

  private loadConfig(): FooterConfig {
    try {
      const saved = safeGetLocalStorage(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.sections)) {
          const replaceBrand = (val?: string) =>
            typeof val === 'string'
              ? val.replace(/GoldPulse Inc\./gi, 'GoldPulse Live').replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
              : val;
          return {
            ...parsed,
            disclaimerAr: replaceBrand(parsed.disclaimerAr) || DEFAULT_FOOTER_CONFIG.disclaimerAr,
            disclaimerEn: replaceBrand(parsed.disclaimerEn) || DEFAULT_FOOTER_CONFIG.disclaimerEn,
            copyrightAr: replaceBrand(parsed.copyrightAr) || DEFAULT_FOOTER_CONFIG.copyrightAr,
            copyrightEn: replaceBrand(parsed.copyrightEn) || DEFAULT_FOOTER_CONFIG.copyrightEn,
            sections: parsed.sections.map((s: FooterSection) => {
              const baseLinks = Array.isArray(s.links) ? [...s.links] : [];
              if (s.id === 'sec_main_nav' && !baseLinks.some((l) => l.url === '/community' || l.id === 'm_ftr_community')) {
                baseLinks.splice(Math.min(5, baseLinks.length), 0, {
                  id: 'm_ftr_community',
                  titleAr: 'مجتمع نبض الذهب مباشر',
                  titleEn: 'GoldPulse Live Community',
                  url: '/community',
                  badge: 'مجتمع',
                  order: 6,
                  isHidden: false,
                });
              }
              return {
                ...s,
                titleAr: replaceBrand(s.titleAr) || s.titleAr,
                titleEn: replaceBrand(s.titleEn) || s.titleEn,
                contentAr: replaceBrand(s.contentAr),
                contentEn: replaceBrand(s.contentEn),
                links: baseLinks,
              };
            }),
          };
        }
      }
    } catch (e) {
      console.warn('Failed to load footer config, using defaults:', e);
    }
    return DEFAULT_FOOTER_CONFIG;
  }

  private saveConfigToStorage(): void {
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.config));
    } catch (e) {
      console.error('Failed to save footer config:', e);
    }
    this.notify();
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in footer listener:', e);
      }
    });
  }

  public getConfig(): FooterConfig {
    return JSON.parse(JSON.stringify(this.config));
  }

  public getSections(): FooterSection[] {
    return JSON.parse(JSON.stringify(this.config.sections))
      .sort((a: FooterSection, b: FooterSection) => a.order - b.order);
  }

  public saveConfig(newConfig: FooterConfig): void {
    this.config = JSON.parse(JSON.stringify(newConfig));
    this.saveConfigToStorage();
  }

  public addSection(sectionData: Omit<FooterSection, 'id' | 'links'> & { links?: FooterLink[] }): FooterSection {
    const newSection: FooterSection = {
      ...sectionData,
      id: `sec_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      links: sectionData.links || [],
      order: sectionData.order ?? (this.config.sections.length + 1),
      isHidden: sectionData.isHidden ?? false
    };
    this.config.sections.push(newSection);
    this.saveConfigToStorage();
    return newSection;
  }

  public updateSection(sectionId: string, updates: Partial<FooterSection>): void {
    const idx = this.config.sections.findIndex((s) => s.id === sectionId);
    if (idx !== -1) {
      this.config.sections[idx] = { ...this.config.sections[idx], ...updates };
      this.saveConfigToStorage();
    }
  }

  public deleteSection(sectionId: string): void {
    this.config.sections = this.config.sections.filter((s) => s.id !== sectionId);
    this.saveConfigToStorage();
  }

  public toggleHideSection(sectionId: string): void {
    const section = this.config.sections.find((s) => s.id === sectionId);
    if (section) {
      section.isHidden = !section.isHidden;
      this.saveConfigToStorage();
    }
  }

  public reorderSections(orderedSectionIds: string[]): void {
    orderedSectionIds.forEach((id, index) => {
      const sec = this.config.sections.find((s) => s.id === id);
      if (sec) {
        sec.order = index + 1;
      }
    });
    this.config.sections.sort((a, b) => a.order - b.order);
    this.saveConfigToStorage();
  }

  public addLinkToSection(sectionId: string, linkData: Omit<FooterLink, 'id'>): FooterLink | null {
    const section = this.config.sections.find((s) => s.id === sectionId);
    if (!section) return null;

    const newLink: FooterLink = {
      ...linkData,
      id: `lnk_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      order: linkData.order ?? (section.links.length + 1),
      isHidden: linkData.isHidden ?? false
    };

    section.links.push(newLink);
    this.saveConfigToStorage();
    return newLink;
  }

  public updateLink(sectionId: string, linkId: string, updates: Partial<FooterLink>): void {
    const section = this.config.sections.find((s) => s.id === sectionId);
    if (!section) return;

    const linkIdx = section.links.findIndex((l) => l.id === linkId);
    if (linkIdx !== -1) {
      section.links[linkIdx] = { ...section.links[linkIdx], ...updates };
      this.saveConfigToStorage();
    }
  }

  public deleteLink(sectionId: string, linkId: string): void {
    const section = this.config.sections.find((s) => s.id === sectionId);
    if (!section) return;

    section.links = section.links.filter((l) => l.id !== linkId);
    this.saveConfigToStorage();
  }

  public toggleHideLink(sectionId: string, linkId: string): void {
    const section = this.config.sections.find((s) => s.id === sectionId);
    if (!section) return;

    const link = section.links.find((l) => l.id === linkId);
    if (link) {
      link.isHidden = !link.isHidden;
      this.saveConfigToStorage();
    }
  }

  public reorderLinks(sectionId: string, orderedLinkIds: string[]): void {
    const section = this.config.sections.find((s) => s.id === sectionId);
    if (!section) return;

    orderedLinkIds.forEach((id, index) => {
      const link = section.links.find((l) => l.id === id);
      if (link) {
        link.order = index + 1;
      }
    });
    section.links.sort((a, b) => a.order - b.order);
    this.saveConfigToStorage();
  }

  public resetToDefaults(): void {
    this.config = JSON.parse(JSON.stringify(DEFAULT_FOOTER_CONFIG));
    this.saveConfigToStorage();
  }
}

export const footerService = new FooterService();
