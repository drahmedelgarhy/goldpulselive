import { UserProfile, UserRole } from '../types/dashboard';
import { safeSetLocalStorage, safeGetLocalStorage, safeRemoveLocalStorage } from '../utils/safeStorage';

// Types for Admin Panel CMS
export interface HomepageCardItem {
  id: string;
  titleAr: string;
  titleEn?: string;
  subtitleAr?: string;
  descriptionAr?: string;
  icon?: string;
  imageUrl?: string;
  linkUrl?: string;
  badge?: string;
}

export interface HomepageSection {
  id: string;
  key: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  isVisible: boolean;
  order: number;
  badgeAr?: string;
  badgeEn?: string;
  primaryButtonTextAr?: string;
  primaryButtonTextEn?: string;
  primaryButtonLink?: string;
  primaryButtonTarget?: '_self' | '_blank';
  primaryButtonStyle?: 'primary' | 'secondary' | 'outline' | 'glow';
  primaryButtonShow?: boolean;
  secondaryButtonTextAr?: string;
  secondaryButtonTextEn?: string;
  secondaryButtonLink?: string;
  secondaryButtonTarget?: '_self' | '_blank';
  secondaryButtonStyle?: 'primary' | 'secondary' | 'outline' | 'glow';
  secondaryButtonShow?: boolean;
  imageUrl?: string;
  bgImageUrl?: string;
  videoUrl?: string;
  iconName?: string;
  accentColor?: string;
  bgColor?: string;
  textColor?: string;
  paddingY?: 'none' | 'small' | 'medium' | 'large';
  customCssClass?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImageUrl?: string;
  scheduledPublishAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  cardsList?: HomepageCardItem[];
  customData?: Record<string, any>;
}

export interface CmsVersionSnapshot {
  id: string;
  versionNumber: number;
  createdAt: string;
  authorEmail: string;
  changeSummary: string;
  sections: HomepageSection[];
}

export interface MenuItem {
  id: string;
  menuLocation?: string; // 'header' | 'mobile' | 'footer' | 'explore_dropdown' | 'account_menu' | 'admin_quick_links' | custom
  parentId?: string; // For nested menus
  titleAr: string;
  titleEn?: string;
  internalName?: string;
  url: string;
  linkType?: 'internal' | 'external' | 'anchor' | 'tel' | 'email' | 'deep_link';
  target?: '_self' | '_blank';
  icon?: string;
  badge?: string;
  tooltip?: string;
  description?: string;
  order: number;
  
  // Rules & Status
  isHidden?: boolean;
  isDisabled?: boolean;
  requiresAuth?: boolean;
  audience?: 'all' | 'guests' | 'logged_in' | 'free' | 'premium' | 'vip' | 'admin';
  deviceVisibility?: 'all' | 'desktop_only' | 'mobile_only';

  // Legacy flags compatibility
  showInHeader?: boolean;
  showInFooter?: boolean;
  showInMobile?: boolean;

  children?: MenuItem[];
}

export interface MenuVersionSnapshot {
  id: string;
  versionNumber: number;
  createdAt: string;
  authorEmail: string;
  changeSummary: string;
  items: MenuItem[];
}

export interface MediaUsageLocation {
  module: string;
  title: string;
  url?: string;
}

export interface MediaFolder {
  id: string;
  name: string;
  description?: string;
  color?: string;
  createdAt: string;
}

export interface MediaFile {
  id: string;
  name: string;
  originalName?: string;
  url: string;
  type: 'image' | 'video' | 'pdf' | 'document' | 'icon' | 'logo' | 'audio' | 'archive';
  mimeType?: string;
  extension?: string;
  sizeBytes: number;
  folder: string;
  createdAt: string;
  updatedAt?: string;
  uploadedBy?: string;
  dimensions?: string;
  durationSeconds?: number;
  thumbnailUrl?: string;
  usedInCount: number;
  usageLocations?: MediaUsageLocation[];
  securityStatus?: 'scanned_clean' | 'pending' | 'flagged';
  isDeleted?: boolean;
  deletedAt?: string;
}

export interface MarketApiConfig {
  id: string;
  name: string;
  providerKey: string; // e.g., 'goldapi', 'metalprice', 'binance', 'marketstack'
  apiKey: string;
  endpointUrl: string;
  priority: number; // 1 = highest
  isPrimary: boolean;
  status: 'active' | 'degraded' | 'disabled' | 'error';
  lastPingMs: number;
  rateLimitPerMin: number;
  callsToday: number;
  lastSuccessTimestamp?: string;
}

export interface SeoPageSetting {
  id: string;
  pageRoute: string; // e.g. '/', '/prices', '/academy', '/signals'
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  keywordsAr: string[];
  keywordsEn: string[];
  ogImage: string;
  canonicalUrl: string;
  noIndex: boolean;
  schemaJson?: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  message: string;
  type: 'system' | 'user' | 'signal' | 'community' | 'payment' | 'security';
  isRead: boolean;
  createdAt: string;
  relatedLink?: string;
}

export interface AdminUserCredentials {
  email: string;
  passwordHash: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface SystemAuditLog {
  id: string;
  adminEmail: string;
  action: string;
  category: string;
  details: string;
  ipAddress: string;
  timestamp: string;
}

// Default Homepage Sections
const DEFAULT_HOMEPAGE_SECTIONS: HomepageSection[] = [
  {
    id: 'sec_hero',
    key: 'hero',
    titleAr: 'نبض الأسواق في لحظة وصناعة قراراتك بثقة',
    titleEn: 'Market Pulse in Seconds, Decide with Confidence',
    subtitleAr: 'منصة الذهب والتداول الأولى في الشرق الأوسط ⚡',
    subtitleEn: '#1 Gold & Trading Platform in MEA',
    descriptionAr: 'منصة عربية متكاملة تمنحك تفوقاً حقيقياً في أسواق الذهب والمعادن والأسهم العالمية عبر التحليلات اللحظية والإشارات الذكية والأكاديمية.',
    descriptionEn: 'Integrated Arabic platform providing real-time edge in gold, metals and global stocks.',
    isVisible: true,
    order: 1,
    badgeAr: 'تحديث مباشر Live',
    badgeEn: 'Live Realtime',
    primaryButtonTextAr: 'استكشف التوصيات والإشارات',
    primaryButtonTextEn: 'Explore Signals',
    primaryButtonLink: '/signals',
    secondaryButtonTextAr: 'فتح الأكاديمية المجانية',
    secondaryButtonTextEn: 'Open Academy',
    secondaryButtonLink: '/academy',
    imageUrl: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1000&auto=format&fit=crop&q=80',
    iconName: 'Layers',
    accentColor: '#C9A24B',
  },
  {
    id: 'sec_prices',
    key: 'live_prices',
    titleAr: 'أسعار الذهب المباشرة والأسواق العالمية',
    titleEn: 'Live Gold Prices & Global Markets',
    subtitleAr: 'تحديثات مباشرة بالثانية بدون تأخير',
    subtitleEn: 'Realtime updates without latency',
    descriptionAr: 'متابعة أسعار الذهب الفوري (XAUUSD)، عيارات الذهب في مصر والسعودية والإمارات، والأسهم والعملات الرقمية.',
    descriptionEn: 'Track spot gold, karat prices across Egypt, Saudi, UAE, plus crypto and stocks.',
    isVisible: true,
    order: 2,
    badgeAr: 'بيانات حيّة',
    primaryButtonTextAr: 'عرض كافة الأسواق',
    primaryButtonLink: '/prices',
    accentColor: '#10B981',
  },
  {
    id: 'sec_egypt_gold',
    key: 'egypt_gold',
    titleAr: 'أسعار الذهب اليوم في مصر 🇪🇬',
    titleEn: 'Today Gold Prices in Egypt',
    subtitleAr: 'سعر الذهب عيار 21، 24، 18 والجنيه الذهب تحديث لحظي',
    subtitleEn: 'Live 21k, 24k, 18k and Gold Sovereign in EGP',
    descriptionAr: 'تغطية شاملة لأسعار الذهب في الصاغة المصرية مع حساب المصنعية والمتوسطات بالسوق المصري.',
    descriptionEn: 'Comprehensive coverage of Egyptian gold market with making fees & averages.',
    isVisible: true,
    order: 3,
    badgeAr: 'سوق مصر',
    primaryButtonTextAr: 'متابعة أسعار مصر بالتفصيل',
    primaryButtonLink: '/gold-prices/egypt',
    accentColor: '#EAB308',
  },
  {
    id: 'sec_signals',
    key: 'trading_signals',
    titleAr: 'إشارات التداول والفرص اليومية',
    titleEn: 'Trading Signals & Daily Opportunities',
    subtitleAr: 'توصيات عالية الدقة بنسبة نجاح تفوق 92.5%',
    subtitleEn: 'High accuracy signals >92.5% win rate',
    descriptionAr: 'توصيات لحظية للذهب والعملات مع أهداف محددة ونقاط وقف الخسارة مدعومة بنظام تنبيهات فوري.',
    descriptionEn: 'Realtime gold & forex signals with predefined TP/SL and push notifications.',
    isVisible: true,
    order: 4,
    badgeAr: 'دقة عالية VIP',
    primaryButtonTextAr: 'الانضمام لنادي VIP',
    primaryButtonLink: '/signals',
    accentColor: '#3B82F6',
  },
  {
    id: 'sec_tools',
    key: 'trading_tools',
    titleAr: 'حاسبات وأدوات التداول الذكية',
    titleEn: 'Smart Trading Calculators & Tools',
    subtitleAr: '18+ أدوات وتحليلات تفاعلية مجانية',
    subtitleEn: '18+ free interactive tools',
    descriptionAr: 'حاسبة أرباح الذهب، حاسبة إدارة المخاطر، المحول اللحظي للعملات، وحاسبة النقاط والرافعات المالية.',
    descriptionEn: 'Gold profit calculator, risk management, realtime currency converter and position sizing.',
    isVisible: true,
    order: 5,
    badgeAr: 'أدوات مجانية',
    primaryButtonTextAr: 'تجربة كافة الأدوات',
    primaryButtonLink: '/tools',
    accentColor: '#8B5CF6',
  },
  {
    id: 'sec_academy',
    key: 'academy',
    titleAr: 'أكاديمية GoldPulse Live التعليمية',
    titleEn: 'GoldPulse Live Learning Academy',
    subtitleAr: 'تعلم التداول والتحليل من الصفر حتى الاحتراف',
    subtitleEn: 'Learn trading from scratch to pro',
    descriptionAr: 'دورات تعليمية شاملة، مقالات تحليلية، واستراتيجيات تداول الذهب مجاناً لكافة المستويات.',
    descriptionEn: 'Comprehensive courses, analytical articles, and gold trading strategies.',
    isVisible: true,
    order: 6,
    badgeAr: 'مجاناً 100%',
    primaryButtonTextAr: 'تصفح المقالات والدروس',
    primaryButtonLink: '/academy',
    accentColor: '#EC4899',
  },
  {
    id: 'sec_urgent_news',
    key: 'urgent_news',
    titleAr: 'الأخبار والتحليلات العاجلة',
    titleEn: 'Urgent News & Financial Analysis',
    subtitleAr: 'تغطية حية على مدار 24 ساعة لأسواق الذهب والاقتصاد العالمي',
    subtitleEn: 'Live 24/7 financial and gold market coverage',
    descriptionAr: 'آخر المستجدات الاقتصادية، تصريحات الفيدرالي، أسعار الذهب الفورية، وتحليلات GoldPulse Live AI الذكية.',
    descriptionEn: 'Latest economic updates, Fed statements, spot gold prices and GoldPulse Live AI insights.',
    isVisible: true,
    order: 7,
    badgeAr: 'تحديث عاجل Live ⚡',
    primaryButtonTextAr: 'عرض جميع الأخبار والتحليلات',
    primaryButtonLink: '/news',
    accentColor: '#D4AF37',
  },
];

// Initial Menus List across all supported menu locations
const DEFAULT_MENUS: MenuItem[] = [
  // --- HEADER MENU ---
  { id: 'm_hdr_1', menuLocation: 'header', titleAr: 'الرئيسية', titleEn: 'Home', url: '/', order: 1, showInHeader: true, showInFooter: true, showInMobile: true, icon: 'Home', audience: 'all', deviceVisibility: 'all' },
  { id: 'm_hdr_2', menuLocation: 'header', titleAr: 'الأسعار الفورية', titleEn: 'Live Prices', url: '/prices', order: 2, showInHeader: true, showInFooter: true, showInMobile: true, icon: 'BarChart2', audience: 'all', deviceVisibility: 'all' },
  { id: 'm_hdr_3', menuLocation: 'header', titleAr: 'ذهب مصر', titleEn: 'Egypt Gold', url: '/gold-prices/egypt', badge: '🔥 الأكثر طلباً', order: 3, showInHeader: true, showInFooter: true, showInMobile: true, icon: 'Coins', audience: 'all', deviceVisibility: 'all' },
  { id: 'm_hdr_ai', menuLocation: 'header', titleAr: 'تحليل الشارت بالذكاء الاصطناعي', titleEn: 'AI Chart Analyst', url: '/chart-analyst', badge: '✨ AI', order: 4, showInHeader: true, showInFooter: true, showInMobile: true, icon: 'Layers', audience: 'all', deviceVisibility: 'all' },
  { id: 'm_hdr_4', menuLocation: 'header', titleAr: 'توصيات وإشارات التداول', titleEn: 'Trading Signals', url: '/signals', badge: 'توصيات حية', order: 5, showInHeader: true, showInFooter: true, showInMobile: true, icon: 'Zap', audience: 'all', deviceVisibility: 'all' },
  { id: 'm_hdr_download', menuLocation: 'header', titleAr: 'مركز التحميل', titleEn: 'Download Center', url: '/downloads', badge: 'تحميل', order: 7, showInHeader: true, showInFooter: true, showInMobile: true, icon: 'Download', audience: 'all', deviceVisibility: 'all' },

  // --- MOBILE NAV ---
  { id: 'm_mob_1', menuLocation: 'mobile', titleAr: 'الرئيسية', titleEn: 'Home', url: '/', order: 1, icon: 'Home', showInMobile: true },
  { id: 'm_mob_news', menuLocation: 'mobile', titleAr: 'الأخبار', titleEn: 'News', url: '/news', badge: 'عاجل', order: 2, icon: 'Newspaper', showInMobile: true },
  { id: 'm_mob_2', menuLocation: 'mobile', titleAr: 'الأسعار', titleEn: 'Prices', url: '/prices', order: 3, icon: 'BarChart2', showInMobile: true },
  { id: 'm_mob_3', menuLocation: 'mobile', titleAr: 'إشارات وتوصيات التداول', titleEn: 'Signals', url: '/signals', badge: 'توصيات', order: 4, icon: 'Zap', showInMobile: true },
  { id: 'm_mob_4', menuLocation: 'mobile', titleAr: 'الأدوات', titleEn: 'Tools', url: '/tools', order: 6, icon: 'Calculator', showInMobile: true },

  // --- FOOTER MENU ---
  { id: 'm_ftr_1', menuLocation: 'footer', titleAr: 'الرئيسية', titleEn: 'Home', url: '/', order: 1, showInFooter: true },
  { id: 'm_ftr_2', menuLocation: 'footer', titleAr: 'أسعار الذهب في مصر', titleEn: 'Gold Prices in Egypt', url: '/gold-prices/egypt', order: 2, showInFooter: true },
  { id: 'm_ftr_3', menuLocation: 'footer', titleAr: 'الأسعار العالمية', titleEn: 'Global Prices', url: '/prices', order: 3, showInFooter: true },
  { id: 'm_ftr_4', menuLocation: 'footer', titleAr: 'العملات المشفرة', titleEn: 'Cryptocurrencies', url: '/crypto', order: 4, showInFooter: true },
  { id: 'm_ftr_5', menuLocation: 'footer', titleAr: 'تحليل الشارت بالذكاء الاصطناعي', titleEn: 'AI Chart Analysis', url: '/chart-analyst', order: 5, showInFooter: true },
  { id: 'm_ftr_6', menuLocation: 'footer', titleAr: 'توصيات وإشارات التداول', titleEn: 'Trading Signals', url: '/signals', order: 6, showInFooter: true },
  { id: 'm_ftr_7', menuLocation: 'footer', titleAr: 'برنامج التسويق بالعمولة', titleEn: 'Affiliate Program', url: '/affiliate', order: 7, showInFooter: true },
  { id: 'm_ftr_8', menuLocation: 'footer', titleAr: 'الأكاديمية التعليمية', titleEn: 'Educational Academy', url: '/academy', order: 8, showInFooter: true },
  { id: 'm_ftr_download', menuLocation: 'footer', titleAr: 'مركز التحميل (Download Center)', titleEn: 'Download Center', url: '/downloads', order: 10, showInFooter: true },

  // --- EXPLORE DROPDOWN ---
  { id: 'm_exp_news', menuLocation: 'explore_dropdown', titleAr: 'الأخبار والتحليلات العاجلة', titleEn: 'Urgent News & Analysis', url: '/news', icon: 'Newspaper', badge: 'عاجل ⚡', description: 'تغطية فورية لأخبار الذهب، العملات، الفيدرالي والتحليلات المباشرة', order: 1 },
  { id: 'm_exp_ai', menuLocation: 'explore_dropdown', titleAr: 'تحليل الشارت بالذكاء الاصطناعي', titleEn: 'AI Chart Analyst', url: '/chart-analyst', icon: 'Layers', badge: '✨ AI', description: 'تحليل مؤسسي ذكي للشارتات باستخدام رؤية الذكاء الاصطناعي واستخراج الأهداف والوقف', order: 2 },
  { id: 'm_exp_1', menuLocation: 'explore_dropdown', titleAr: 'الأدوات والحاسبات', titleEn: 'Tools & Calculators', url: '/tools', icon: 'Calculator', badge: 'جديد', description: 'حاسبات الذهب والمصنعية، حاسبة أرباح الصفقة، ومحول العملات المباشر', order: 4 },
  { id: 'm_exp_2', menuLocation: 'explore_dropdown', titleAr: 'التحليل الفني المباشر', titleEn: 'Technical Analysis', url: '/technical', icon: 'LineChart', description: 'مؤشرات الفيبوناتشي ومستويات الدعم والمقاومة اليومية للذهب والمعادن', order: 5 },
  { id: 'm_exp_3', menuLocation: 'explore_dropdown', titleAr: 'الأكاديمية التعليمية', titleEn: 'Educational Academy', url: '/academy', icon: 'GraduationCap', badge: 'أدلة', description: 'دروس واستراتيجيات شاملة لتعلم تداول الذهب وإدارة المخاطر', order: 6 },
  { id: 'm_exp_download', menuLocation: 'explore_dropdown', titleAr: 'مركز التحميل', titleEn: 'Download Center', url: '/downloads', icon: 'Download', badge: 'تحميل', description: 'تطبيقات الكمبيوتر، الهاتف، إضافات المتصفح، وقوالب MT5 الرسمية', order: 7 },
  { id: 'm_exp_affiliate', menuLocation: 'explore_dropdown', titleAr: '🤝 التسويق بالعمولة', titleEn: 'Affiliate Program', url: '/affiliate', icon: 'Wallet', badge: 'جديد', description: 'اربح عمولات من دعوة الأعضاء للاشتراك في GoldPulse Live.', order: 8 },
  { id: 'm_exp_5', menuLocation: 'explore_dropdown', titleAr: 'التقويم الاقتصادي', titleEn: 'Economic Calendar', url: '/calendar', icon: 'Calendar', description: 'مواعيد صدور مؤشرات التضخم والفائدة المباشرة المؤثرة على الذهب', order: 9 },

  // --- ACCOUNT MENU ---
  { id: 'm_acc_1', menuLocation: 'account_menu', titleAr: 'لوحة التحكم والملف الشخصي', titleEn: 'My Dashboard', url: '/dashboard', icon: 'User', description: 'إدارة البيانات الشخصية وإعدادات الحساب', order: 1, requiresAuth: true },
  { id: 'm_acc_2', menuLocation: 'account_menu', titleAr: 'إشاراتي المحفوظة', titleEn: 'Saved Signals', url: '/signals?saved=true', icon: 'Bookmark', badge: 'VIP', order: 2, requiresAuth: true },
  { id: 'm_acc_3', menuLocation: 'account_menu', titleAr: 'الاشتراكات والترقية', titleEn: 'Memberships', url: '/memberships', icon: 'CreditCard', badge: 'ترقية', order: 3, requiresAuth: true },
  { id: 'm_acc_4', menuLocation: 'account_menu', titleAr: 'إعدادات التنبيهات', titleEn: 'Notification Settings', url: '/settings', icon: 'Bell', order: 4, requiresAuth: true },

  // --- ADMIN QUICK LINKS ---
  { id: 'm_adm_1', menuLocation: 'admin_quick_links', titleAr: 'لوحة تحكم الإدارة', titleEn: 'Admin Dashboard', url: '/admin/dashboard', icon: 'LayoutDashboard', order: 1, audience: 'admin' },
  { id: 'm_adm_2', menuLocation: 'admin_quick_links', titleAr: 'بناء وتخصيص الموقع', titleEn: 'Website Builder', url: '/admin/builder', icon: 'Globe', order: 2, audience: 'admin' },
  { id: 'm_adm_3', menuLocation: 'admin_quick_links', titleAr: 'مدير القوائم والتنقل', titleEn: 'Menu Manager', url: '/admin/menu', icon: 'Menu', order: 3, audience: 'admin' },
  { id: 'm_adm_4', menuLocation: 'admin_quick_links', titleAr: 'موزع الأسعار والـ APIs', titleEn: 'Market APIs', url: '/admin/market-apis', icon: 'Activity', order: 4, audience: 'admin' },
];

// Event listener mechanism for realtime Admin sync across components
type AdminSyncCallback = () => void;
const listeners: Set<AdminSyncCallback> = new Set();

export const adminService = {
  // Subscribe to changes
  subscribe(callback: AdminSyncCallback): () => void {
    listeners.add(callback);
    return () => listeners.delete(callback);
  },

  notifyListeners() {
    listeners.forEach((cb) => cb());
  },

  // ADMIN AUTHENTICATION (Unified with site session)
  getAdminAuthToken(): string | null {
    return localStorage.getItem('goldpulse_auth_token') || localStorage.getItem('goldpulse_admin_token');
  },

  getAuthHeaders(): Record<string, string> {
    const token = this.getAdminAuthToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  },

  async adminLogin(email: string, pass: string): Promise<{ success: boolean; message?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: pass }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.token) {
        localStorage.setItem('goldpulse_auth_token', data.token);
        if (data.user) {
          localStorage.setItem('goldpulse_user_session', JSON.stringify(data.user));
        }
        this.logAuditAction('Login', 'Auth', 'تسجيل دخول ناجح للوحة التحكم الرئيسية');
        this.notifyListeners();
        return { success: true };
      }
      this.logAuditAction('Failed Login', 'Auth', `محاولة دخول فاشلة بالبريد: ${email}`);
      return { success: false, message: data.error || 'بيانات الاعتماد غير صحيحة. يرجى التأكد من البريد وكلمة المرور.' };
    } catch (e: any) {
      return { success: false, message: 'فشل الاتصال بخادم المصادقة.' };
    }
  },

  isAdminLoggedIn(): boolean {
    const token = this.getAdminAuthToken();
    if (!token) return false;
    try {
      const savedUser = localStorage.getItem('goldpulse_user_session');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed && parsed.status === 'active') {
          const role = String(parsed.role || '').toLowerCase().trim();
          if (
            parsed.isAdmin === true ||
            parsed.hasAdminAccess === true ||
            parsed.isOwner === true ||
            role === 'admin' ||
            role === 'super admin' ||
            role === 'superadmin'
          ) {
            return true;
          }
        }
      }
    } catch {}
    return false;
  },

  adminLogout() {
    this.logAuditAction('Logout', 'Auth', 'تسجيل الخروج من لوحة التحكم');
    localStorage.removeItem('goldpulse_admin_session');
    localStorage.removeItem('goldpulse_admin_token');
    localStorage.removeItem('goldpulse_auth_token');
    localStorage.removeItem('goldpulse_user_session');
    this.notifyListeners();
  },

  getAdminCredentials(): { email: string; updatedAt?: string; lastLoginAt?: string } {
    const saved = localStorage.getItem('goldpulse_user_session');
    if (saved) {
      try {
        const u = JSON.parse(saved);
        if (u) {
          return {
            email: u.email || 'admin@goldpulselive.com',
            updatedAt: u.updatedAt || u.updated_at,
            lastLoginAt: u.lastLoginAt,
          };
        }
      } catch (e) {}
    }
    return {
      email: 'admin@goldpulselive.com',
      updatedAt: '2026-01-01',
      lastLoginAt: new Date().toISOString(),
    };
  },

  async updateAdminCredentials(newEmail: string, _newPassword?: string): Promise<{ success: boolean; message?: string }> {
    if (!newEmail || !newEmail.includes('@')) {
      return { success: false, message: 'يرجى كتابة بريد إلكتروني صحيح' };
    }

    const saved = localStorage.getItem('goldpulse_user_session');
    if (saved) {
      try {
        const u = JSON.parse(saved);
        u.email = newEmail.trim();
        localStorage.setItem('goldpulse_user_session', JSON.stringify(u));
      } catch (e) {}
    }
    this.logAuditAction('Update Credentials', 'Security', `تم تحديث بيانات المسؤول: ${newEmail}`);
    this.notifyListeners();
    return { success: true, message: 'تم تحديث بيانات الدخول بنجاح' };
  },

  // WEBSITE BUILDER & HOMEPAGE SECTIONS
  getHomepageSections(mode: 'draft' | 'published' = 'draft'): HomepageSection[] {
    const draftSaved = safeGetLocalStorage('goldpulse_cms_homepage_sections_draft');
    const pubSaved = safeGetLocalStorage('goldpulse_cms_homepage_sections_published');
    const legacySaved = safeGetLocalStorage('goldpulse_cms_homepage_sections');

    const saved = draftSaved || pubSaved || legacySaved;
    
    if (saved) {
      try {
        let parsed: HomepageSection[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Remove legacy removed keys and promotional banner sections
          parsed = parsed.filter((s) => 
            s &&
            s.key !== 'community_chat' && 
            s.key !== 'download_app' && 
            s.key !== 'banner' &&
            s.key !== 'promo' &&
            s.key !== 'vip_offer' &&
            s.badgeAr !== 'عرض حصري' &&
            !s.badgeAr?.includes('عرض حصري') &&
            !s.titleAr?.includes('عرض حصري') &&
            !s.primaryButtonTextAr?.includes('انضم للعضوية VIP') &&
            !s.primaryButtonTextAr?.includes('انضم الفوري لـ VIP')
          );

          // Ensure urgent_news section is present
          const hasUrgentNews = parsed.some((s) => s.key === 'urgent_news');
          if (!hasUrgentNews) {
            const urgentSec = DEFAULT_HOMEPAGE_SECTIONS.find((s) => s.key === 'urgent_news');
            if (urgentSec) {
              parsed.push(urgentSec);
            }
          }

          // Ensure all default sections are present in parsed if missing
          DEFAULT_HOMEPAGE_SECTIONS.forEach((defaultSec) => {
            if (!parsed.some((s) => s.key === defaultSec.key)) {
              parsed.push(defaultSec);
            }
          });

          const normalizePublicText = (val?: string) =>
            typeof val === 'string'
              ? val.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
              : val;
          parsed = parsed.map((s) => ({
            ...s,
            titleAr: normalizePublicText(s.titleAr) || s.titleAr,
            titleEn: normalizePublicText(s.titleEn) || s.titleEn,
            descriptionAr: normalizePublicText(s.descriptionAr) || s.descriptionAr,
            descriptionEn: normalizePublicText(s.descriptionEn) || s.descriptionEn,
          }));

          const sorted = parsed.sort((a, b) => a.order - b.order);

          // Keep all keys synchronized in storage
          const sortedStr = JSON.stringify(sorted);
          if (draftSaved !== sortedStr || pubSaved !== sortedStr || legacySaved !== sortedStr) {
            safeSetLocalStorage('goldpulse_cms_homepage_sections_draft', sortedStr);
            safeSetLocalStorage('goldpulse_cms_homepage_sections_published', sortedStr);
            safeSetLocalStorage('goldpulse_cms_homepage_sections', sortedStr);
          }

          return sorted;
        }
      } catch (e) {
        // fallback
      }
    }

    const defaultSorted = DEFAULT_HOMEPAGE_SECTIONS.sort((a, b) => a.order - b.order);
    const defaultStr = JSON.stringify(defaultSorted);
    safeSetLocalStorage('goldpulse_cms_homepage_sections_draft', defaultStr);
    safeSetLocalStorage('goldpulse_cms_homepage_sections_published', defaultStr);
    safeSetLocalStorage('goldpulse_cms_homepage_sections', defaultStr);
    return defaultSorted;
  },

  getPublishedHomepageSections(): HomepageSection[] {
    return (this.getHomepageSections('published') || []).filter((s) => s && s.isVisible);
  },

  getDraftHomepageSections(): HomepageSection[] {
    return this.getHomepageSections('draft');
  },

  saveHomepageSections(sections: HomepageSection[], autoPublish = true) {
    const sorted = sections.map((sec, idx) => ({ ...sec, order: idx + 1 }));
    localStorage.setItem('goldpulse_cms_homepage_sections_draft', JSON.stringify(sorted));
    localStorage.setItem('goldpulse_cms_homepage_sections_published', JSON.stringify(sorted));
    localStorage.setItem('goldpulse_cms_homepage_sections', JSON.stringify(sorted)); // backward compatibility
    
    this.logAuditAction('Save & Sync Sections', 'WebsiteBuilder', 'حفظ ونشر فوري للتحديثات على الموقع الفعلي');
    this.notifyListeners();
  },

  addHomepageSection(section: HomepageSection) {
    const sections = this.getDraftHomepageSections();
    sections.unshift(section);
    this.saveHomepageSections(sections, true);
  },

  exportFullBackupJson() {
    return {
      sections: this.getDraftHomepageSections(),
      menus: this.getDraftMenus(),
      timestamp: new Date().toISOString(),
      version: '2.0-AI-OS'
    };
  },

  publishDraftSections(changeSummary = 'تغييرات جديدة في تصميم ومحتوى الصفحة الرئيسية'): CmsVersionSnapshot {
    const draftSections = this.getDraftHomepageSections();
    localStorage.setItem('goldpulse_cms_homepage_sections_published', JSON.stringify(draftSections));
    localStorage.setItem('goldpulse_cms_homepage_sections', JSON.stringify(draftSections));

    // Save Version Snapshot
    const versions = this.getVersionHistory();
    const versionNum = versions.length + 1;
    const creds = this.getAdminCredentials();

    const snapshot: CmsVersionSnapshot = {
      id: `ver_${Date.now()}`,
      versionNumber: versionNum,
      createdAt: new Date().toISOString(),
      authorEmail: creds.email,
      changeSummary,
      sections: JSON.parse(JSON.stringify(draftSections)),
    };

    versions.unshift(snapshot);
    localStorage.setItem('goldpulse_cms_homepage_versions', JSON.stringify(versions));

    this.logAuditAction('Publish Version', 'WebsiteBuilder', `نشر الإصدار #${versionNum} من الصفحة الرئيسية بالموقع الفعلي`);
    this.notifyListeners();
    return snapshot;
  },

  getVersionHistory(): CmsVersionSnapshot[] {
    const saved = localStorage.getItem('goldpulse_cms_homepage_versions');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // fallback
      }
    }
    // Default initial version
    return [
      {
        id: 'ver_init',
        versionNumber: 1,
        createdAt: new Date().toISOString(),
        authorEmail: 'Admin@goldpulselive.com',
        changeSummary: 'الإصدار المعتمد الأولي للهيكل العام للموقع',
        sections: DEFAULT_HOMEPAGE_SECTIONS,
      },
    ];
  },

  restoreVersion(versionId: string): boolean {
    const versions = this.getVersionHistory();
    const target = versions.find((v) => v.id === versionId);
    if (target) {
      this.saveHomepageSections(target.sections, true);
      this.logAuditAction('Restore Version', 'WebsiteBuilder', `استعادة الإصدار #${target.versionNumber} من أرشيف النسخ`);
      return true;
    }
    return false;
  },

  updateSectionContent(id: string, updated: Partial<HomepageSection>) {
    const sections = this.getDraftHomepageSections();
    const idx = sections.findIndex((s) => s.id === id);
    if (idx !== -1) {
      sections[idx] = { ...sections[idx], ...updated };
      this.saveHomepageSections(sections);
    }
  },

  toggleSectionVisibility(id: string) {
    const sections = this.getDraftHomepageSections();
    const idx = sections.findIndex((s) => s.id === id);
    if (idx !== -1) {
      sections[idx].isVisible = !sections[idx].isVisible;
      this.saveHomepageSections(sections);
    }
  },

  duplicateSection(id: string) {
    const sections = this.getDraftHomepageSections();
    const original = sections.find((s) => s.id === id);
    if (original) {
      const newSec: HomepageSection = {
        ...original,
        id: `sec_${Date.now()}`,
        key: `${original.key}_copy_${Date.now().toString().slice(-4)}`,
        titleAr: `${original.titleAr} (نسخة)`,
        order: sections.length + 1,
      };
      sections.push(newSec);
      this.saveHomepageSections(sections);
    }
  },

  discardDraftChanges() {
    const published = this.getHomepageSections('published');
    localStorage.setItem('goldpulse_cms_homepage_sections_draft', JSON.stringify(published));
    localStorage.setItem('goldpulse_cms_homepage_sections', JSON.stringify(published));
    this.logAuditAction('Discard Draft', 'WebsiteBuilder', 'إلغاء التعديلات المسودة والعودة للموقع الفعلي');
    this.notifyListeners();
  },

  saveAutoSaveDraft(sections: HomepageSection[]) {
    const payload = {
      timestamp: new Date().toISOString(),
      sections,
    };
    localStorage.setItem('goldpulse_cms_homepage_autosave', JSON.stringify(payload));
  },

  getAutoSaveDraft(): { timestamp: string; sections: HomepageSection[] } | null {
    const saved = localStorage.getItem('goldpulse_cms_homepage_autosave');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  },

  softDeleteSection(id: string) {
    const sections = this.getDraftHomepageSections();
    const target = sections.find((s) => s.id === id);
    if (target) {
      const updatedDraft = sections.filter((s) => s.id !== id);
      this.saveHomepageSections(updatedDraft);

      const trash = this.getTrashSections();
      trash.push({
        ...target,
        isDeleted: true,
        deletedAt: new Date().toISOString(),
      });
      localStorage.setItem('goldpulse_cms_homepage_trash', JSON.stringify(trash));
      this.logAuditAction('Soft Delete Section', 'WebsiteBuilder', `نقل القسم (${target.titleAr}) إلى سلة المحذوفات المؤقتة`);
      this.notifyListeners();
    }
  },

  getTrashSections(): HomepageSection[] {
    const saved = localStorage.getItem('goldpulse_cms_homepage_trash');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  restoreTrashSection(id: string) {
    const trash = this.getTrashSections();
    const targetIdx = trash.findIndex((s) => s.id === id);
    if (targetIdx !== -1) {
      const restored = trash[targetIdx];
      trash.splice(targetIdx, 1);
      localStorage.setItem('goldpulse_cms_homepage_trash', JSON.stringify(trash));

      delete restored.isDeleted;
      delete restored.deletedAt;

      const draft = this.getDraftHomepageSections();
      draft.push(restored);
      this.saveHomepageSections(draft);
      this.logAuditAction('Restore Trash Section', 'WebsiteBuilder', `استعادة القسم (${restored.titleAr}) من سلة المحذوفات إلى المسودة`);
      this.notifyListeners();
    }
  },

  permanentlyDeleteTrashSection(id: string) {
    const trash = this.getTrashSections().filter((s) => s.id !== id);
    localStorage.setItem('goldpulse_cms_homepage_trash', JSON.stringify(trash));
    this.logAuditAction('Permanent Delete Section', 'WebsiteBuilder', `حذف القسم نهائياً من سلة المحذوفات`);
    this.notifyListeners();
  },

  // MENUS MANAGER (Production Ready Phase 3)
  getPublishedMenus(): MenuItem[] {
    const draftSaved = localStorage.getItem('goldpulse_cms_menus_draft');
    const pubSaved = localStorage.getItem('goldpulse_cms_menus');
    const saved = draftSaved || pubSaved;

    if (saved) {
      try {
        const parsed: MenuItem[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const filtered = parsed.filter((m) => m && m.id !== 'm_hdr_5' && m.id !== 'm_hdr_news' && !(m.menuLocation === 'header' && (m.titleAr === 'الأكاديمية' || m.url === '/news' || m.url === 'news')));
          
          // Auto-merge news menu items if missing in cached storage
          const defaultNewsItems = DEFAULT_MENUS.filter((m) => m.id.includes('news'));
          defaultNewsItems.forEach((newsItem) => {
            const exists = filtered.some((m) => m.id === newsItem.id || (m.url === newsItem.url && m.menuLocation === newsItem.menuLocation));
            if (!exists) {
              filtered.push(newsItem);
            }
          });

          // Auto-merge Download Center explore item if missing
          const hasDownloadExplore = filtered.some((m) => m.id === 'm_exp_download' || (m.menuLocation === 'explore_dropdown' && (m.url === '/downloads' || m.url === 'downloads')));
          if (!hasDownloadExplore) {
            const downloadExploreItem = DEFAULT_MENUS.find((m) => m.id === 'm_exp_download');
            if (downloadExploreItem) filtered.push(downloadExploreItem);
          }

          // Auto-merge Affiliate Program explore item if missing
          const hasAffiliateExplore = filtered.some((m) => m.id === 'm_exp_affiliate' || (m.menuLocation === 'explore_dropdown' && (m.url === '/affiliate' || m.url === 'affiliate')));
          if (!hasAffiliateExplore) {
            const affiliateExploreItem = DEFAULT_MENUS.find((m) => m.id === 'm_exp_affiliate');
            if (affiliateExploreItem) filtered.push(affiliateExploreItem);
          }

          const hasExplore = filtered.some((m) => m.menuLocation === 'explore_dropdown');
          let result = filtered;
          if (!hasExplore) {
            const exploreDefaults = DEFAULT_MENUS.filter((m) => m.menuLocation === 'explore_dropdown');
            result = [...filtered, ...exploreDefaults];
          }

          // Ensure footer items match the official 9 items structure if legacy items are present
          const defaultFooterItems = DEFAULT_MENUS.filter((m) => m.menuLocation === 'footer');
          const currentFooterItems = result.filter((m) => m.menuLocation === 'footer');
          const hasLegacyFooterItems = currentFooterItems.some((m) => m.id === 'm_ftr_news' || m.url === '/news' || m.url === '/technical' || m.url === '/tools');
          const hasNewFooterItems = currentFooterItems.some((m) => m.id === 'm_ftr_8' || m.url === '/academy');

          if (hasLegacyFooterItems || !hasNewFooterItems) {
            const nonFooterItems = result.filter((m) => m.menuLocation !== 'footer');
            result = [...nonFooterItems, ...defaultFooterItems];
          }

          const normalizeMenuItemBrand = (m: MenuItem): MenuItem => ({
            ...m,
            titleAr:
              typeof m.titleAr === 'string'
                ? m.titleAr.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
                : m.titleAr,
            titleEn:
              typeof m.titleEn === 'string'
                ? m.titleEn.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
                : m.titleEn,
            description:
              typeof m.description === 'string'
                ? m.description.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
                : m.description,
          });

          const sorted = result.map(normalizeMenuItemBrand).sort((a, b) => a.order - b.order);
          const sortedStr = JSON.stringify(sorted);
          if (draftSaved !== sortedStr || pubSaved !== sortedStr) {
            localStorage.setItem('goldpulse_cms_menus_draft', sortedStr);
            localStorage.setItem('goldpulse_cms_menus', sortedStr);
          }

          return sorted;
        }
      } catch (e) {
        // fallback
      }
    }
    const defaults = DEFAULT_MENUS.filter((m) => m.id !== 'm_hdr_5').map((m) => ({
      ...m,
      titleAr:
        typeof m.titleAr === 'string'
          ? m.titleAr.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
          : m.titleAr,
      titleEn:
        typeof m.titleEn === 'string'
          ? m.titleEn.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
          : m.titleEn,
      description:
        typeof m.description === 'string'
          ? m.description.replace(/GoldPulse Live/gi, 'GoldPulse Live').replace(/GoldPulse/gi, 'GoldPulse Live')
          : m.description,
    })).sort((a, b) => a.order - b.order);
    const defaultsStr = JSON.stringify(defaults);
    localStorage.setItem('goldpulse_cms_menus_draft', defaultsStr);
    localStorage.setItem('goldpulse_cms_menus', defaultsStr);
    return defaults;
  },

  getDraftMenus(): MenuItem[] {
    return this.getPublishedMenus();
  },

  // Alias for backwards compatibility
  getMenus(): MenuItem[] {
    return this.getPublishedMenus();
  },

  saveDraftMenus(menus: MenuItem[]) {
    localStorage.setItem('goldpulse_cms_menus_draft', JSON.stringify(menus));
    localStorage.setItem('goldpulse_cms_menus', JSON.stringify(menus)); // Synchronize published directly
    localStorage.setItem('goldpulse_cms_menus_last_autosave', new Date().toISOString());
    this.notifyListeners();
  },

  saveMenus(menus: MenuItem[]) {
    this.saveDraftMenus(menus);
    this.publishMenus('تحديث سريع لروابط القوائم');
  },

  publishMenus(changeSummary: string = 'نشر تحديثات القوائم والتنقل بالموقع'): { success: boolean; versionNumber: number } {
    const draft = this.getDraftMenus();
    localStorage.setItem('goldpulse_cms_menus', JSON.stringify(draft));

    // Save Version Snapshot
    const versions = this.getMenuVersions();
    const versionNumber = versions.length + 1;
    const creds = this.getAdminCredentials();

    const snapshot: MenuVersionSnapshot = {
      id: `v_menu_${Date.now()}`,
      versionNumber,
      createdAt: new Date().toISOString(),
      authorEmail: creds.email,
      changeSummary,
      items: JSON.parse(JSON.stringify(draft)),
    };

    versions.unshift(snapshot);
    // Keep last 30 versions
    if (versions.length > 30) versions.pop();
    localStorage.setItem('goldpulse_cms_menus_versions', JSON.stringify(versions));

    this.logAuditAction('Publish Menus', 'MenuManager', `نشر إصدار جديد رقم #${versionNumber} للقوائم: ${changeSummary}`);
    this.notifyListeners();
    return { success: true, versionNumber };
  },

  discardDraftMenus() {
    const published = this.getPublishedMenus();
    localStorage.setItem('goldpulse_cms_menus_draft', JSON.stringify(published));
    this.notifyListeners();
  },

  getMenuVersions(): MenuVersionSnapshot[] {
    const saved = localStorage.getItem('goldpulse_cms_menus_versions');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  restoreMenuVersion(versionId: string) {
    const versions = this.getMenuVersions();
    const target = versions.find((v) => v.id === versionId);
    if (target) {
      this.saveDraftMenus(target.items);
      this.logAuditAction('Restore Menu Version', 'MenuManager', `استعادة نسخة القوائم الإصدار #${target.versionNumber}`);
      this.notifyListeners();
    }
  },

  getMenuTrash(): MenuItem[] {
    const saved = localStorage.getItem('goldpulse_cms_menus_trash');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  softDeleteMenuItem(id: string) {
    const draft = this.getDraftMenus();
    const targetIdx = draft.findIndex((m) => m.id === id);
    if (targetIdx !== -1) {
      const [removed] = draft.splice(targetIdx, 1);
      this.saveDraftMenus(draft);

      const trash = this.getMenuTrash();
      trash.unshift(removed);
      localStorage.setItem('goldpulse_cms_menus_trash', JSON.stringify(trash));

      this.logAuditAction('Trash Menu Item', 'MenuManager', `نقل رابط القائمة (${removed.titleAr}) إلى سلة المحذوفات`);
      this.notifyListeners();
    }
  },

  restoreTrashMenuItem(id: string) {
    const trash = this.getMenuTrash();
    const targetIdx = trash.findIndex((m) => m.id === id);
    if (targetIdx !== -1) {
      const [restored] = trash.splice(targetIdx, 1);
      localStorage.setItem('goldpulse_cms_menus_trash', JSON.stringify(trash));

      const draft = this.getDraftMenus();
      draft.push(restored);
      this.saveDraftMenus(draft);

      this.logAuditAction('Restore Trash Menu Item', 'MenuManager', `استعادة الرابط (${restored.titleAr}) من المحذوفات للمسودة`);
      this.notifyListeners();
    }
  },

  permanentlyDeleteTrashMenuItem(id: string) {
    const trash = this.getMenuTrash().filter((m) => m.id !== id);
    localStorage.setItem('goldpulse_cms_menus_trash', JSON.stringify(trash));
    this.logAuditAction('Permanent Delete Menu Item', 'MenuManager', `حذف رابط قائمة نهائياً من سلة المحذوفات`);
    this.notifyListeners();
  },

  addMenuItem(item: Omit<MenuItem, 'id'>) {
    const draft = this.getDraftMenus();
    const newItem: MenuItem = {
      ...item,
      id: `m_${Date.now()}`,
    };
    draft.push(newItem);
    this.saveDraftMenus(draft);
  },

  deleteMenuItem(id: string) {
    this.softDeleteMenuItem(id);
  },

  validateMenus(items: MenuItem[]): Array<{ field: string; message: string; itemId?: string }> {
    const errors: Array<{ field: string; message: string; itemId?: string }> = [];
    const urlMap = new Map<string, string>(); // url+location -> id

    items.forEach((item, index) => {
      // Check empty title
      if (!item.titleAr || !item.titleAr.trim()) {
        errors.push({
          field: 'titleAr',
          message: `عنصر رقم #${index + 1}: العنوان باللغة العربية مطلوب ولا يمكن تركه فارغاً`,
          itemId: item.id,
        });
      }

      // Check URL / Route
      if (!item.url || !item.url.trim()) {
        errors.push({
          field: 'url',
          message: `عنصر (${item.titleAr || 'بدون عنوان'}): المسار أو الرابط مطلوب`,
          itemId: item.id,
        });
      } else {
        const cleanUrl = item.url.trim();
        // Check spaces in internal route
        if (cleanUrl.startsWith('/') && cleanUrl.includes(' ')) {
          errors.push({
            field: 'url',
            message: `عنصر (${item.titleAr}): المسار الداخلي يحتوي على مسافات غير مسموحة (${cleanUrl})`,
            itemId: item.id,
          });
        }

        // Check duplicate URL inside same menu location
        const key = `${item.menuLocation || 'default'}:${cleanUrl.toLowerCase()}`;
        if (urlMap.has(key)) {
          errors.push({
            field: 'duplicate_url',
            message: `تنبيه تكرار: الرابط (${cleanUrl}) مكرر أكثر من مرة داخل قائمة (${item.menuLocation || 'الهيدر'})`,
            itemId: item.id,
          });
        } else {
          urlMap.set(key, item.id);
        }
      }
    });

    return errors;
  },

  // MEDIA LIBRARY (Enterprise Phase 4)
  getMediaFolders(): MediaFolder[] {
    const saved = localStorage.getItem('goldpulse_media_folders');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        // fallback
      }
    }
    return [
      { id: 'fol_1', name: 'Hero Images', description: 'صور الهيرو والبنرات الرئيسية بالموقع', color: '#D4AF37', createdAt: '2026-07-01' },
      { id: 'fol_2', name: 'Academy', description: 'وسائط وصور الأكاديمية والدروس التعليمية', color: '#3B82F6', createdAt: '2026-07-01' },
      { id: 'fol_3', name: 'Articles', description: 'صور المقالات والأخبار والمشاركات', color: '#10B981', createdAt: '2026-07-01' },
      { id: 'fol_6', name: 'Signals', description: 'مخططات ورسومات إشارات وتوصيات التداول', color: '#F59E0B', createdAt: '2026-07-01' },
      { id: 'fol_7', name: 'Gold Prices', description: 'رسوم ومخططات أسعار الذهب وسوق مصر', color: '#E11D48', createdAt: '2026-07-01' },
      { id: 'fol_8', name: 'Icons', description: 'أيقونات المنصة والأزرار التفاعلية', color: '#06B6D4', createdAt: '2026-07-01' },
      { id: 'fol_9', name: 'Logos', description: 'شعارات ورسميات GoldPulse بمختلف الأحجام', color: '#D4AF37', createdAt: '2026-07-01' },
      { id: 'fol_10', name: 'Downloads', description: 'الكتيبات والملفات القابلة للتحميل للمستخدمين', color: '#64748B', createdAt: '2026-07-01' },
      { id: 'fol_11', name: 'Videos', description: 'فيديوهات الشرح والتحليلات المرئية', color: '#EF4444', createdAt: '2026-07-01' },
      { id: 'fol_12', name: 'Documents', description: 'المستندات والتقارير التنفيذية PDF & Excel', color: '#6366F1', createdAt: '2026-07-01' },
    ];
  },

  addMediaFolder(folder: Omit<MediaFolder, 'id' | 'createdAt'>) {
    const folders = this.getMediaFolders();
    const newFol: MediaFolder = {
      ...folder,
      id: `fol_${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0],
    };
    folders.push(newFol);
    localStorage.setItem('goldpulse_media_folders', JSON.stringify(folders));
    this.logAuditAction('Add Folder', 'Media', `إضافة مجلد جديد في مكتبة الوسائط: ${folder.name}`);
    this.notifyListeners();
  },

  deleteMediaFolder(id: string) {
    const folders = this.getMediaFolders().filter((f) => f.id !== id);
    localStorage.setItem('goldpulse_media_folders', JSON.stringify(folders));
    this.notifyListeners();
  },

  renameMediaFolder(id: string, newName: string) {
    const folders = this.getMediaFolders().map((f) => (f.id === id ? { ...f, name: newName } : f));
    localStorage.setItem('goldpulse_media_folders', JSON.stringify(folders));
    this.notifyListeners();
  },

  getMediaList(): MediaFile[] {
    const saved = localStorage.getItem('goldpulse_media_library');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((f) => !f.isDeleted);
        }
      } catch (e) {
        // fallback
      }
    }
    return [];
  },

  getAllRawMediaFiles(): MediaFile[] {
    const saved = localStorage.getItem('goldpulse_media_library');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        // fallback
      }
    }
    return this.getMediaList();
  },

  saveMediaList(files: MediaFile[]) {
    localStorage.setItem('goldpulse_media_library', JSON.stringify(files));
    this.notifyListeners();
  },

  addMediaFile(file: Omit<MediaFile, 'id' | 'createdAt'>) {
    const list = this.getAllRawMediaFiles();
    const creds = this.getAdminCredentials();
    const newMedia: MediaFile = {
      ...file,
      id: `med_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString(),
      uploadedBy: file.uploadedBy || creds.email || 'الإدارة',
      securityStatus: file.securityStatus || 'scanned_clean',
      usedInCount: file.usedInCount || 0,
      usageLocations: file.usageLocations || [],
      isDeleted: false,
    };
    list.unshift(newMedia);
    this.saveMediaList(list);
    this.logAuditAction('Upload Media', 'Media', `رفع ملف جديد لمكتبة الوسائط: ${file.name} (${file.folder})`);
  },

  updateMediaFile(id: string, updates: Partial<MediaFile>) {
    const list = this.getAllRawMediaFiles().map((m) => {
      if (m.id === id) {
        return {
          ...m,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
      }
      return m;
    });
    this.saveMediaList(list);
    this.logAuditAction('Update Media', 'Media', `تعديل بيانات الملف الرقمي: ${id}`);
  },

  replaceMediaFile(id: string, newFileData: { url: string; sizeBytes: number; dimensions?: string; extension?: string; mimeType?: string; name?: string }) {
    const list = this.getAllRawMediaFiles().map((m) => {
      if (m.id === id) {
        return {
          ...m,
          url: newFileData.url,
          sizeBytes: newFileData.sizeBytes,
          dimensions: newFileData.dimensions || m.dimensions,
          extension: newFileData.extension || m.extension,
          mimeType: newFileData.mimeType || m.mimeType,
          name: newFileData.name || m.name,
          updatedAt: new Date().toISOString(),
          securityStatus: 'scanned_clean' as const,
        };
      }
      return m;
    });
    this.saveMediaList(list);
    this.logAuditAction('Replace Media File', 'Media', `استبدال محتوى الملف: ${id} مع الحفاظ على ذات المعرف والروابط`);
  },

  duplicateMediaFile(id: string) {
    const list = this.getAllRawMediaFiles();
    const target = list.find((m) => m.id === id);
    if (target) {
      const dup: MediaFile = {
        ...target,
        id: `med_${Date.now()}`,
        name: `copy_${target.name}`,
        createdAt: new Date().toISOString().split('T')[0],
        usedInCount: 0,
        usageLocations: [],
      };
      list.unshift(dup);
      this.saveMediaList(list);
      this.logAuditAction('Duplicate Media', 'Media', `نسخ الملف: ${target.name}`);
    }
  },

  deleteMediaFile(id: string) {
    this.softDeleteMediaFile(id);
  },

  softDeleteMediaFile(id: string) {
    const list = this.getAllRawMediaFiles().map((m) => {
      if (m.id === id) {
        return {
          ...m,
          isDeleted: true,
          deletedAt: new Date().toISOString(),
        };
      }
      return m;
    });
    this.saveMediaList(list);
    this.logAuditAction('Trash Media', 'Media', `نقل الملف (${id}) إلى سلة محذوفات الوسائط`);
  },

  restoreMediaFile(id: string) {
    const list = this.getAllRawMediaFiles().map((m) => {
      if (m.id === id) {
        return {
          ...m,
          isDeleted: false,
          deletedAt: undefined,
        };
      }
      return m;
    });
    this.saveMediaList(list);
    this.logAuditAction('Restore Media', 'Media', `استعادة الملف (${id}) من سلة المحذوفات`);
  },

  permanentlyDeleteMediaFile(id: string) {
    const list = this.getAllRawMediaFiles().filter((m) => m.id !== id);
    this.saveMediaList(list);
    this.logAuditAction('Permanent Delete Media', 'Media', `حذف نهائي للملف الرقمي: ${id}`);
  },

  getMediaTrash(): MediaFile[] {
    return this.getAllRawMediaFiles().filter((m) => m.isDeleted);
  },

  // Security Scanner for Files
  validateAndScanFile(file: File): { isValid: boolean; errorMessage?: string; detectedType: MediaFile['type']; extension: string } {
    const forbiddenExtensions = ['exe', 'bat', 'cmd', 'sh', 'php', 'dll', 'vbs', 'msi', 'js', 'jar', 'apk', 'sys', 'com', 'pif'];
    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts.pop()!.toLowerCase() : '';

    if (forbiddenExtensions.includes(ext)) {
      return {
        isValid: false,
        errorMessage: `الملف (${file.name}) يحتوي على امتداد محظور لأسباب أمنية (.${ext})`,
        detectedType: 'document',
        extension: ext,
      };
    }

    // Check size limit: 50MB
    const MAX_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return {
        isValid: false,
        errorMessage: `حجم الملف (${(file.size / (1024 * 1024)).toFixed(1)}MB) يتجاوز الحد المسموح به (50MB)`,
        detectedType: 'document',
        extension: ext,
      };
    }

    let detectedType: MediaFile['type'] = 'document';
    if (file.type.startsWith('image/')) {
      if (ext === 'svg' || file.name.includes('icon')) detectedType = 'icon';
      else if (file.name.includes('logo')) detectedType = 'logo';
      else detectedType = 'image';
    } else if (file.type.startsWith('video/')) {
      detectedType = 'video';
    } else if (file.type === 'application/pdf' || ext === 'pdf') {
      detectedType = 'pdf';
    } else if (file.type.startsWith('audio/')) {
      detectedType = 'audio';
    } else if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      detectedType = 'archive';
    }

    return {
      isValid: true,
      detectedType,
      extension: ext,
    };
  },

  // MARKET APIS CONFIG
  getMarketApis(): MarketApiConfig[] {
    const saved = localStorage.getItem('goldpulse_market_apis');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((item: MarketApiConfig) => {
            const key = String(item?.apiKey || '');
            const isLegacyDemoKey =
              (key.endsWith('-998811') || key.endsWith('-332211')) && key.includes('-token-');
            return isLegacyDemoKey || key === 'public-stream' ? { ...item, apiKey: '' } : item;
          });
        }
      } catch (e) {
        // fallback
      }
    }
    return [
      {
        id: 'api_1',
        name: 'GoldAPI.io Primary',
        providerKey: 'goldapi',
        apiKey: '',
        endpointUrl: 'https://www.goldapi.io/api/XAU/USD',
        priority: 1,
        isPrimary: true,
        status: 'active',
        lastPingMs: 145,
        rateLimitPerMin: 500,
        callsToday: 1420,
        lastSuccessTimestamp: 'منذ ثوانٍ',
      },
      {
        id: 'api_2',
        name: 'MetalPriceAPI Fallback',
        providerKey: 'metalprice',
        apiKey: '',
        endpointUrl: 'https://api.metalpriceapi.com/v1/latest',
        priority: 2,
        isPrimary: false,
        status: 'active',
        lastPingMs: 210,
        rateLimitPerMin: 300,
        callsToday: 180,
        lastSuccessTimestamp: 'منذ دقيقة',
      },
      {
        id: 'api_3',
        name: 'Binance Crypto Stream',
        providerKey: 'binance',
        apiKey: '',
        endpointUrl: 'wss://stream.binance.com:9443/ws',
        priority: 1,
        isPrimary: true,
        status: 'active',
        lastPingMs: 42,
        rateLimitPerMin: 2000,
        callsToday: 15400,
        lastSuccessTimestamp: 'مباشر (WebSocket)',
      },
    ];
  },

  saveMarketApis(apis: MarketApiConfig[]) {
    localStorage.setItem('goldpulse_market_apis', JSON.stringify(apis));
    this.logAuditAction('Update APIs', 'MarketData', 'تحديث مزودي أسعار الذهب والأسواق المباشرة');
    this.notifyListeners();
  },

  // SEO SETTINGS
  getSeoSettings(): SeoPageSetting[] {
    const saved = localStorage.getItem('goldpulse_seo_settings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // fallback
      }
    }
    return [
      {
        id: 'seo_home',
        pageRoute: '/',
        titleAr: 'GoldPulse Live - أسعار الذهب والتداول المباشر وإشارات الأسواق',
        titleEn: 'GoldPulse Live - Live Gold Prices & Trading Signals',
        descriptionAr: 'منصة نبض الذهب مباشر العالمية لأسعار الذهب الفورية عيار 21، 24، 18، التحليل الفني والإشارات الذكية.',
        descriptionEn: 'The global platform for live gold prices, 21k, 24k, technical analysis and trading signals.',
        keywordsAr: ['أسعار الذهب', 'الذهب اليوم', 'تداول الذهب', 'توصيات الذهب', 'GoldPulse Live'],
        keywordsEn: ['gold prices', 'xauusd', 'gold trading', 'signals'],
        ogImage: '/og-goldpulselive.png',
        canonicalUrl: 'https://goldpulselive.com',
        noIndex: false,
      },
    ];
  },

  saveSeoSettings(settings: SeoPageSetting[]) {
    localStorage.setItem('goldpulse_seo_settings', JSON.stringify(settings));
    this.logAuditAction('Update SEO', 'SEO', 'تحديث إعدادات السيو والـ OpenGraph للروابط');
    this.notifyListeners();
  },

  // AUDIT LOGS
  getAuditLogs(): SystemAuditLog[] {
    const saved = localStorage.getItem('goldpulse_audit_logs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // fallback
      }
    }
    return [
      {
        id: 'log_1',
        adminEmail: 'Admin@goldpulselive.com',
        action: 'System Boot',
        category: 'System',
        details: 'بدء تشغيل منصة GoldPulse Master Admin Panel',
        ipAddress: '127.0.0.1',
        timestamp: new Date().toISOString(),
      },
    ];
  },

  logAuditAction(action: string, category: string, details: string) {
    const logs = this.getAuditLogs();
    const creds = this.getAdminCredentials();
    const newLog: SystemAuditLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      adminEmail: creds.email,
      action,
      category,
      details,
      ipAddress: 'server',
      timestamp: new Date().toISOString(),
    };
    logs.unshift(newLog);
    // Keep last 200 logs
    if (logs.length > 200) logs.pop();
    localStorage.setItem('goldpulse_audit_logs', JSON.stringify(logs));

    // Persist audit log on server when admin token exists
    const headers = this.getAuthHeaders();
    if (headers.Authorization) {
      fetch('/api/admin/audit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action, area: category, category, details: { message: details } }),
      }).catch(() => {});
    }
  },

  logSystemActivity(action: string, category: string, details: string, ipAddress?: string) {
    this.logAuditAction(action, category, details);
  },

  // ADMIN NOTIFICATIONS CENTER
  getAdminNotifications(): AdminNotification[] {
    const saved = localStorage.getItem('goldpulse_admin_notifications');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // fallback
      }
    }
    return [];
  },

  markNotificationRead(id: string) {
    const list = this.getAdminNotifications();
    const item = list.find((n) => n.id === id);
    if (item) {
      item.isRead = true;
      localStorage.setItem('goldpulse_admin_notifications', JSON.stringify(list));
      this.notifyListeners();
    }
  },

  markAllNotificationsRead() {
    const list = this.getAdminNotifications();
    list.forEach((n) => (n.isRead = true));
    safeSetLocalStorage('goldpulse_admin_notifications', JSON.stringify(list));
    this.notifyListeners();
  },

  deleteNotification(id: string) {
    const list = this.getAdminNotifications().filter((n) => n.id !== id);
    safeSetLocalStorage('goldpulse_admin_notifications', JSON.stringify(list));
    this.notifyListeners();
  },

  addAdminNotification(notif: Omit<AdminNotification, 'id' | 'createdAt' | 'isRead'>) {
    const list = this.getAdminNotifications();
    const newNotif: AdminNotification = {
      ...notif,
      id: `notif_${Date.now()}`,
      isRead: false,
      createdAt: 'الآن',
    };
    list.unshift(newNotif);
    safeSetLocalStorage('goldpulse_admin_notifications', JSON.stringify(list.slice(0, 50)));
    this.notifyListeners();
  },

  // UNIVERSAL GLOBAL SEARCH FOR ADMIN
  searchAdmin(query: string) {
    if (!query.trim()) return [];
    const q = query.toLowerCase().trim();

    const results: Array<{ id: string; title: string; category: string; link: string; type: string }> = [];

    // Search Sections
    this.getHomepageSections().forEach((sec) => {
      if (sec.titleAr.toLowerCase().includes(q) || sec.key.includes(q)) {
        results.push({
          id: sec.id,
          title: `قسم الصفحة الرئيسية: ${sec.titleAr}`,
          category: 'بناء الموقع (Builder)',
          link: 'builder',
          type: 'section',
        });
      }
    });

    // Search Menus
    this.getMenus().forEach((m) => {
      if (m.titleAr.toLowerCase().includes(q) || m.url.includes(q)) {
        results.push({
          id: m.id,
          title: `عنصر القائمة: ${m.titleAr} (${m.url})`,
          category: 'مدير القوائم',
          link: 'menu',
          type: 'menu',
        });
      }
    });

    // Search APIs
    this.getMarketApis().forEach((api) => {
      if (api.name.toLowerCase().includes(q) || api.providerKey.includes(q)) {
        results.push({
          id: api.id,
          title: `واجهة سعر: ${api.name}`,
          category: 'APIs وربط الأسواق',
          link: 'market-apis',
          type: 'api',
        });
      }
    });

    // General pages & modules
    const pages = [
      { name: 'إدارة المستخدمين والأعضاء', link: 'users', category: 'المستخدمون' },
      { name: 'إشارات وتوصيات التداول', link: 'signals', category: 'الإشارات' },
      { name: 'إدارة مقالات الأكاديمية', link: 'academy', category: 'الأكاديمية' },
      { name: 'إدارة الأخبار والتحليلات', link: 'news', category: 'الأخبار' },
      { name: 'إدارة الخطط والاشتراكات', link: 'memberships', category: 'الاشتراكات' },
      { name: 'برنامج التسويق بالعمولة (الأفلييت)', link: 'affiliate', category: 'التسويق' },
      { name: 'إعدادات SEO والسيو', link: 'seo', category: 'الإعدادات' },
      { name: 'النسخ الاحتياطي وحالة السيرفر', link: 'system', category: 'النظام' },
      { name: 'مكتبة الوسائط الموحدة', link: 'media', category: 'الوسائط' },
      { name: 'لوحة القيادة الرئيسية', link: 'dashboard', category: 'الرئيسية' },
    ];

    pages.forEach((p) => {
      if (p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) {
        results.push({
          id: p.link,
          title: p.name,
          category: `صفحة إدارية (${p.category})`,
          link: p.link,
          type: 'page',
        });
      }
    });

    return results;
  },

  getUsdtPaymentRequests(): Array<{ id: string; amountUsdt: number; status: string; createdAt: string; membershipPlan: string }> {
    try {
      const saved = localStorage.getItem('goldpulse_usdt_payment_requests');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return [];
  },
};
