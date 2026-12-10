import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Coins,
  Globe,
  Scale,
  BarChart3,
  Layers,
  ArrowLeftRight,
  Bitcoin,
  TrendingUp,
  Calendar,
  Zap,
  CandlestickChart,
  Activity,
  History,
  Wrench,
  Calculator,
  Award,
  PieChart,
  DollarSign,
  Shield,
  Newspaper,
  GraduationCap,
  Briefcase,
  Bookmark,
  Gem,
  Download,
  HelpCircle,
  Info,
  Mail,
  Users,
  Share2,
  LayoutDashboard,
  User,
  CreditCard,
  Wallet,
  Bell,
  Settings,
  ShieldCheck,
  LogOut,
  LogIn,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Store,
  Building2,
  Plus,
} from 'lucide-react';
import { Language } from '../../types';
import { authService } from '../../services/authService';
import { UserAvatar } from '../UserAvatar';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';
import { ThemeSwitcher } from '../common/ThemeSwitcher';

export interface AllSectionsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  activeTab: string;
  onNavigateTab: (tabId: string, slug?: string) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenSearch: () => void;
  onLogout?: () => void;
}

interface DrawerItem {
  id: string;
  labelAr: string;
  labelEn: string;
  keywords: string;
  icon: React.ReactNode;
  isActive?: boolean;
  badgeAr?: string;
  badgeEn?: string;
  tone?: 'default' | 'gold' | 'admin';
  onClick: () => void;
}

interface DrawerGroup {
  id: string;
  titleAr: string;
  titleEn: string;
  items: DrawerItem[];
}

export const AllSectionsDrawer: React.FC<AllSectionsDrawerProps> = ({
  isOpen,
  onClose,
  language,
  activeTab,
  onNavigateTab,
  onOpenAuth,
  onOpenSearch,
  onLogout,
}) => {
  const [query, setQuery] = useState('');
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [isLoggedIn, setIsLoggedIn] = useState(() => authService.isLoggedIn() && Boolean(authService.getCurrentUser()));

  useEffect(() => {
    const syncAuth = () => {
      const user = authService.getCurrentUser();
      setCurrentUser(user);
      setIsLoggedIn(authService.isLoggedIn() && Boolean(user));
    };
    syncAuth();
    const unsub = authService.subscribe(syncAuth);
    return unsub;
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const isAr = language === 'ar';
  const currentPath =
    typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/';

  const navigate = (tabId: string, slug?: string) => {
    onClose();
    onNavigateTab(tabId, slug);
  };

  const handleLogoutClick = () => {
    onClose();
    if (onLogout) {
      onLogout();
    } else {
      authService.logout();
      onNavigateTab('home');
    }
  };

  const groups: DrawerGroup[] = useMemo(() => {
    const isAdmin = authService.isAdminUser(currentUser);
    const ChevronDir = isAr ? ChevronLeft : ChevronRight;

    const marketItems: DrawerItem[] = [
      {
        id: 'mkt-gold-eg',
        labelAr: 'أسعار الذهب في مصر',
        labelEn: 'Egypt Gold Prices',
        keywords: 'مصر الذهب عيار 21 24 الجنيه egypt gold',
        icon: <Coins className="w-4 h-4" />,
        isActive: activeTab === 'egypt-gold' || currentPath.includes('/gold-prices/egypt'),
        onClick: () => navigate('gold', 'egypt'),
      },
      {
        id: 'mkt-gold-ksa',
        labelAr: 'أسعار الذهب في السعودية',
        labelEn: 'Saudi Arabia Gold Prices',
        keywords: 'السعودية الرياض ريال ذهب saudi arabia ksa gold',
        icon: <Globe className="w-4 h-4" />,
        isActive: currentPath.includes('/gold-prices/saudi-arabia'),
        onClick: () => navigate('gold', 'saudi-arabia'),
      },
      {
        id: 'mkt-gold-uae',
        labelAr: 'أسعار الذهب في الإمارات',
        labelEn: 'UAE Gold Prices',
        keywords: 'الإمارات دبي درهم ذهب uae dubai gold',
        icon: <Globe className="w-4 h-4" />,
        isActive: currentPath.includes('/gold-prices/uae'),
        onClick: () => navigate('gold', 'uae'),
      },
      {
        id: 'mkt-silver',
        labelAr: 'أسعار الفضة',
        labelEn: 'Silver Prices',
        keywords: 'الفضة عيار 999 925 silver',
        icon: <Scale className="w-4 h-4" />,
        isActive: activeTab === 'egypt-silver' || activeTab === 'silver',
        onClick: () => navigate('silver', 'egypt'),
      },
      {
        id: 'mkt-prices-hub',
        labelAr: 'مركز الأسعار والأسواق العالمية',
        labelEn: 'Global Prices & Markets Hub',
        keywords: 'الأسعار العالمية الدول الأسواق global prices markets',
        icon: <BarChart3 className="w-4 h-4" />,
        isActive:
          activeTab === 'prices' &&
          !currentPath.includes('/prices/stocks') &&
          !currentPath.includes('/prices/crypto'),
        onClick: () => navigate('prices'),
      },
      {
        id: 'mkt-bullion',
        labelAr: 'مركز السبائك والمسكوكات',
        labelEn: 'Bullion & Gold Coins Center',
        keywords: 'السبائك المسكوكات الجنيه الذهب btc bullion',
        icon: <Layers className="w-4 h-4" />,
        isActive: activeTab === 'bullion',
        onClick: () => navigate('bullion'),
      },
      {
        id: 'mkt-compare',
        labelAr: 'مقارنة أسعار الذهب بين الدول',
        labelEn: 'Multi-Country Gold Comparison',
        keywords: 'مقارنة الدول فرق السعر compare gold countries',
        icon: <ArrowLeftRight className="w-4 h-4" />,
        isActive: activeTab === 'compare-gold',
        onClick: () => navigate('compare-gold'),
      },
      {
        id: 'mkt-crypto',
        labelAr: 'العملات الرقمية المباشرة',
        labelEn: 'Live Cryptocurrencies Hub',
        keywords: 'العملات الرقمية بيتكوين ايثيريوم كريبتو crypto bitcoin',
        icon: <Bitcoin className="w-4 h-4" />,
        isActive: activeTab === 'crypto-hub' || currentPath.startsWith('/cryptocurrencies'),
        onClick: () => navigate('crypto-hub'),
      },
      {
        id: 'mkt-stocks',
        labelAr: 'الأسهم والمؤشرات العالمية',
        labelEn: 'Global Stocks & Indices',
        keywords: 'الأسهم البورصة ناسداك داو جونز stocks indices nas100',
        icon: <TrendingUp className="w-4 h-4" />,
        isActive: currentPath.includes('/prices/stocks') || currentPath.startsWith('/stocks'),
        onClick: () => navigate('prices', 'stocks'),
      },
      {
        id: 'mkt-forex',
        labelAr: 'أسعار الفوركس المباشرة',
        labelEn: 'Live Forex Rates',
        keywords: 'فوركس عملات يورو دولار جنيه forex usd egp eur',
        icon: <ArrowLeftRight className="w-4 h-4" />,
        isActive: activeTab === 'forex' || currentPath.startsWith('/forex'),
        onClick: () => navigate('forex'),
      },
      {
        id: 'mkt-gold-index',
        labelAr: 'مؤشر الذهب العالمي ومصر',
        labelEn: 'Global & Egypt Gold Index',
        keywords: 'مؤشر الذهب index xauusd',
        icon: <Activity className="w-4 h-4" />,
        isActive: activeTab === 'gold-index' || currentPath.startsWith('/gold-index'),
        onClick: () => navigate('gold-index'),
      },
      {
        id: 'mkt-calendar',
        labelAr: 'التقويم الاقتصادي للذهب',
        labelEn: 'Gold Economic Calendar',
        keywords: 'التقويم الاقتصادي الفائدة التضخم الفيدرالي calendar',
        icon: <Calendar className="w-4 h-4" />,
        isActive: activeTab === 'calendar',
        onClick: () => navigate('calendar'),
      },
    ];

    const tradingItems: DrawerItem[] = [
      {
        id: 'trd-bitcoin',
        labelAr: 'البيتكوين والعملات الرقمية (مباشر)',
        labelEn: 'Bitcoin & Crypto Prices (Live)',
        keywords: 'البيتكوين بيتكوين bitcoin btc crypto عملات رقمية',
        icon: <Bitcoin className="w-4 h-4" />,
        isActive: activeTab === 'crypto-hub' || activeTab === 'crypto',
        tone: 'gold',
        onClick: () => navigate('crypto-hub'),
      },
      {
        id: 'trd-technical',
        labelAr: 'التحليل الفني المباشر ومؤشرات السوق',
        labelEn: 'Live Technical Analysis & Indicators',
        keywords: 'التحليل الفني المؤشرات دعم مقاومة technical',
        icon: <Activity className="w-4 h-4" />,
        isActive: activeTab === 'technical',
        onClick: () => navigate('technical'),
      },
    ];

    const toolsItems: DrawerItem[] = [
      {
        id: 'tool-all',
        labelAr: 'جميع الأدوات والحاسبات',
        labelEn: 'All Tools & Calculators',
        keywords: 'الأدوات الحاسبات tools calculators',
        icon: <Wrench className="w-4 h-4" />,
        isActive: activeTab === 'tools',
        onClick: () => navigate('tools'),
      },
      {
        id: 'tool-making-fee',
        labelAr: 'حاسبة الذهب والمصنعية',
        labelEn: 'Gold & Making Fee Calculator',
        keywords: 'حاسبة الذهب المصنعية الضريبة making fee',
        icon: <Calculator className="w-4 h-4" />,
        onClick: () => navigate('tools', 'gold-making-fee'),
      },
      {
        id: 'tool-zakat',
        labelAr: 'حاسبة زكاة الذهب',
        labelEn: 'Gold Zakat Calculator',
        keywords: 'حاسبة زكاة الذهب النصاب zakat',
        icon: <Award className="w-4 h-4" />,
        onClick: () => navigate('tools', 'gold-zakat'),
      },
      {
        id: 'tool-avg',
        labelAr: 'حاسبة متوسط الاستثمار',
        labelEn: 'Gold Investment Average',
        keywords: 'متوسط الاستثمار الشراء الادخار dca investment average',
        icon: <PieChart className="w-4 h-4" />,
        onClick: () => navigate('tools', 'gold-investment-avg'),
      },
      {
        id: 'tool-fx',
        labelAr: 'محول العملات المباشر',
        labelEn: 'Live Currency Converter',
        keywords: 'محول العملات الصرف دولار يورو جنيه currency converter',
        icon: <DollarSign className="w-4 h-4" />,
        onClick: () => navigate('tools', 'currency-converter'),
      },
      {
        id: 'tool-lot',
        labelAr: 'حاسبة حجم اللوت وإدارة المخاطر',
        labelEn: 'Lot Size & Risk Calculator',
        keywords: 'حاسبة اللوت إدارة المخاطر فوركس ذهب lot size risk',
        icon: <Shield className="w-4 h-4" />,
        onClick: () => navigate('tools', 'lot-size'),
      },
    ];

    const contentItems: DrawerItem[] = [
      {
        id: 'cnt-articles',
        labelAr: 'مكتبة المقالات الشاملة (ذهب • فوركس • كريبتو)',
        labelEn: 'Knowledge Hub Articles (34 Guides)',
        keywords: 'مقالات تعليمية ذهب فوركس عملات رقمية articles guides',
        icon: <Newspaper className="w-4 h-4" />,
        isActive: activeTab === 'articles',
        onClick: () => navigate('articles'),
      },
      {
        id: 'cnt-news',
        labelAr: 'الأخبار والتحليلات الاقتصادية',
        labelEn: 'Economic News & Analysis',
        keywords: 'المقالات الأخبار الاقتصادية تقارير news articles',
        icon: <Newspaper className="w-4 h-4" />,
        isActive: activeTab === 'news',
        onClick: () => navigate('news'),
      },
    ];

    const investmentItems: DrawerItem[] = [
      {
        id: 'inv-community',
        labelAr: 'مجتمع نبض الذهب مباشر',
        labelEn: 'GoldPulse Live Community',
        keywords: 'المجتمع مجتمع نبض الذهب منشورات أصدقاء متابعين تحليلات community social posts friends',
        icon: <Users className="w-4 h-4" />,
        isActive: activeTab === 'community' || currentPath.startsWith('/community'),
        badgeAr: 'المجتمع',
        badgeEn: 'Social',
        tone: 'gold',
        onClick: () => navigate('community'),
      },
      {
        id: 'inv-portfolio',
        labelAr: 'محفظة الذهب الافتراضية',
        labelEn: 'Virtual Gold Portfolio',
        keywords: 'محفظة الذهب الافتراضية استثمار مقتنيات portfolio',
        icon: <Briefcase className="w-4 h-4" />,
        isActive: activeTab === 'portfolio',
        onClick: () => navigate('portfolio'),
      },
      {
        id: 'inv-watchlist',
        labelAr: 'قائمة المتابعة وتنبيهات الأسعار',
        labelEn: 'Watchlist & Price Alerts',
        keywords: 'قائمة المتابعة تنبيهات الأسعار المفضلة watchlist',
        icon: <Bookmark className="w-4 h-4" />,
        isActive: activeTab === 'watchlist',
        onClick: () => navigate('watchlist'),
      },
    ];

    const membershipItems: DrawerItem[] = [
      {
        id: 'srv-tokens',
        labelAr: 'العضويات وباقات التوكنز',
        labelEn: 'Memberships & Token Packs',
        keywords: 'العضويات الاشتراك باقات التوكنز membership buy tokens',
        icon: <Gem className="w-4 h-4" />,
        isActive: activeTab === 'buy-tokens',
        tone: 'gold',
        onClick: () => navigate('buy-tokens'),
      },
      {
        id: 'srv-app',
        labelAr: 'تطبيق نبض الذهب مباشر (Google Play وPWA)',
        labelEn: 'GoldPulse Live App (Google Play & PWA)',
        keywords: 'تطبيق جولد برايس ويندوز ايفون اندرويد app pwa google play',
        icon: <Download className="w-4 h-4" />,
        isActive: activeTab === 'app',
        tone: 'gold',
        onClick: () => navigate('app'),
      },
      {
        id: 'srv-downloads',
        labelAr: 'مركز التحميل والتطبيقات',
        labelEn: 'Download Center & Apps',
        keywords: 'التحميل التطبيقات اندرويد ايفون سطح المكتب downloads',
        icon: <Download className="w-4 h-4" />,
        isActive: activeTab === 'downloads',
        onClick: () => navigate('downloads'),
      },
      {
        id: 'srv-faq',
        labelAr: 'المساعدة والأسئلة الشائعة',
        labelEn: 'Help & FAQ',
        keywords: 'المساعدة الأسئلة الشائعة الدعم faq help',
        icon: <HelpCircle className="w-4 h-4" />,
        isActive: activeTab === 'legal-faq',
        onClick: () => navigate('faq'),
      },
      {
        id: 'srv-about',
        labelAr: 'من نحن',
        labelEn: 'About GoldPulse Live',
        keywords: 'من نحن عن المنصة about',
        icon: <Info className="w-4 h-4" />,
        isActive: activeTab === 'legal-about',
        onClick: () => navigate('about'),
      },
      {
        id: 'srv-contact',
        labelAr: 'تواصل معنا',
        labelEn: 'Contact Us',
        keywords: 'تواصل معنا اتصل بنا contact support',
        icon: <Mail className="w-4 h-4" />,
        isActive: activeTab === 'legal-contact',
        onClick: () => navigate('contact'),
      },
    ];

    const affiliateItems: DrawerItem[] = [
      {
        id: 'aff-program',
        labelAr: 'برنامج التسويق بالعمولة',
        labelEn: 'Affiliate Partner Program',
        keywords: 'التسويق بالعمولة الشراكة العمولات affiliate',
        icon: <Users className="w-4 h-4" />,
        isActive: activeTab === 'affiliate',
        onClick: () => navigate('affiliate'),
      },
      {
        id: 'aff-dash',
        labelAr: 'لوحة المسوق وروابط الإحالة',
        labelEn: 'Affiliate Dashboard & Links',
        keywords: 'لوحة المسوق روابط الإحالة أرباح affiliate dashboard',
        icon: <Share2 className="w-4 h-4" />,
        onClick: () =>
          isLoggedIn ? navigate('dashboard', 'affiliate') : navigate('affiliate'),
      },
    ];

    const accountItems: DrawerItem[] = isLoggedIn
      ? [
          {
            id: 'acc-overview',
            labelAr: 'لوحة التحكم',
            labelEn: 'Dashboard Overview',
            keywords: 'لوحة التحكم حسابي dashboard overview',
            icon: <LayoutDashboard className="w-4 h-4" />,
            onClick: () => navigate('dashboard', 'overview'),
          },
          {
            id: 'acc-profile',
            labelAr: 'الملف الشخصي',
            labelEn: 'My Profile',
            keywords: 'الملف الشخصي البيانات profile',
            icon: <User className="w-4 h-4" />,
            onClick: () => navigate('dashboard', 'profile'),
          },
          {
            id: 'acc-sub',
            labelAr: 'الاشتراك الحالي',
            labelEn: 'Current Subscription',
            keywords: 'الاشتراك العضوية الباقة subscription',
            icon: <CreditCard className="w-4 h-4" />,
            onClick: () => navigate('dashboard', 'subscription'),
          },
          {
            id: 'acc-wallet',
            labelAr: 'المحفظة والفواتير',
            labelEn: 'Wallet & Invoices',
            keywords: 'المحفظة الفواتير المدفوعات wallet invoices',
            icon: <Wallet className="w-4 h-4" />,
            onClick: () => navigate('dashboard', 'wallet'),
          },
          {
            id: 'acc-notifs',
            labelAr: 'الإشعارات',
            labelEn: 'Notifications',
            keywords: 'الإشعارات التنبيهات notifications',
            icon: <Bell className="w-4 h-4" />,
            onClick: () => navigate('dashboard', 'notifications'),
          },
          {
            id: 'acc-settings',
            labelAr: 'الإعدادات',
            labelEn: 'Settings',
            keywords: 'الإعدادات الأمان settings',
            icon: <Settings className="w-4 h-4" />,
            onClick: () => navigate('dashboard', 'settings'),
          },
          ...(isAdmin
            ? [
                {
                  id: 'acc-admin',
                  labelAr: 'لوحة الإدارة العليا',
                  labelEn: 'Admin Control Panel',
                  keywords: 'لوحة الإدارة العليا ادمن admin control',
                  icon: <ShieldCheck className="w-4 h-4" />,
                  tone: 'admin' as const,
                  onClick: () => navigate('admin'),
                },
              ]
            : []),
          {
            id: 'acc-logout',
            labelAr: 'تسجيل الخروج',
            labelEn: 'Sign Out',
            keywords: 'تسجيل الخروج logout sign out',
            icon: <LogOut className="w-4 h-4" />,
            onClick: handleLogoutClick,
          },
        ]
      : [
          {
            id: 'acc-login',
            labelAr: 'تسجيل الدخول',
            labelEn: 'Sign In',
            keywords: 'تسجيل الدخول دخول حساب login sign in',
            icon: <LogIn className="w-4 h-4" />,
            tone: 'gold',
            onClick: () => {
              onClose();
              onOpenAuth('login');
            },
          },
          {
            id: 'acc-register',
            labelAr: 'إنشاء حساب جديد',
            labelEn: 'Create New Account',
            keywords: 'إنشاء حساب تسجيل جديد register sign up',
            icon: <UserPlus className="w-4 h-4" />,
            onClick: () => {
              onClose();
              onOpenAuth('register');
            },
          },
        ];

    const saghaItems: DrawerItem[] = [
      {
        id: 'sagha-stores',
        labelAr: 'متاجر الذهب الإلكترونية',
        labelEn: 'Online Gold Stores',
        keywords: 'متاجر الذهب الإلكترونية المتاجر كتالوج مشغولات online gold stores catalog',
        icon: <Store className="w-4 h-4" />,
        isActive: currentPath.includes('/al-sagha/stores'),
        tone: 'gold',
        onClick: () => navigate('al-sagha', 'stores'),
      },
      {
        id: 'sagha-home',
        labelAr: 'الصاغة – سوق الذهب في مصر',
        labelEn: 'Al-Sagha Gold Marketplace',
        keywords: 'الصاغة سوق الذهب مصر بيع شراء محلات al sagha marketplace gold market egypt',
        icon: <Store className="w-4 h-4" />,
        isActive: currentPath === '/al-sagha' || currentPath === '/en/al-sagha',
        tone: 'gold',
        onClick: () => navigate('al-sagha', 'home'),
      },
      {
        id: 'sagha-used',
        labelAr: 'سوق الذهب المستعمل',
        labelEn: 'Used Gold Classifieds',
        keywords: 'الذهب المستعمل كسر خواتم غوايش بيع ذهب used gold rings bangles classifieds',
        icon: <Coins className="w-4 h-4" />,
        isActive: currentPath.includes('/al-sagha/used-gold'),
        onClick: () => navigate('al-sagha', 'used-gold'),
      },
      {
        id: 'sagha-shops',
        labelAr: 'دليل محلات الذهب والصاغة',
        labelEn: 'Gold & Jewelry Shops Directory',
        keywords: 'دليل محلات الذهب الصاغة جواهرجي موثق gold shops directory jewelry stores',
        icon: <Building2 className="w-4 h-4" />,
        isActive: currentPath.includes('/al-sagha/shops'),
        onClick: () => navigate('al-sagha', 'shops'),
      },
      {
        id: 'sagha-bullion',
        labelAr: 'السبائك والجنيهات في الصاغة',
        labelEn: 'Al-Sagha Bullion & Coins',
        keywords: 'سبائك جنيهات ذهب عروض المتاجر sagha bullion gold coins bars',
        icon: <Layers className="w-4 h-4" />,
        isActive: currentPath.includes('/al-sagha/bullion'),
        onClick: () => navigate('al-sagha', 'bullion'),
      },
      {
        id: 'sagha-sell',
        labelAr: 'أضف إعلان بيع ذهب مستعمل',
        labelEn: 'Post Used Gold Listing',
        keywords: 'أضف إعلان اعرض ذهبك للبيع مستعمل sell gold post listing',
        icon: <Plus className="w-4 h-4" />,
        isActive: currentPath.includes('/al-sagha/sell'),
        onClick: () => navigate('al-sagha', 'sell'),
      },
      {
        id: 'sagha-reg-shop',
        labelAr: 'سجّل محل ذهب في الدليل مجانًا',
        labelEn: 'Register Your Gold Shop (Free)',
        keywords: 'سجل محلك تسجيل محل ذهب توثيق مجاني register gold shop merchant',
        icon: <ShieldCheck className="w-4 h-4" />,
        isActive: currentPath.includes('/al-sagha/register-shop'),
        onClick: () => navigate('al-sagha', 'register-shop'),
      },
    ];

    void ChevronDir;

    return [
      { id: 'al-sagha', titleAr: 'سوق الصاغة', titleEn: 'Al-Sagha Market', items: saghaItems },
      { id: 'markets', titleAr: 'الأسواق', titleEn: 'Markets', items: marketItems },
      { id: 'trading', titleAr: 'التداول والتحليل', titleEn: 'Trading & Analysis', items: tradingItems },
      { id: 'tools', titleAr: 'الأدوات والحاسبات', titleEn: 'Tools & Calculators', items: toolsItems },
      { id: 'content', titleAr: 'المحتوى والمعرفة', titleEn: 'Content & Knowledge', items: contentItems },
      { id: 'investment', titleAr: 'الاستثمار والمتابعة', titleEn: 'Investment & Tracking', items: investmentItems },
      { id: 'memberships', titleAr: 'العضويات والخدمات', titleEn: 'Memberships & Services', items: membershipItems },
      { id: 'affiliate', titleAr: 'الشراكة والتسويق', titleEn: 'Partnership & Affiliate', items: affiliateItems },
      { id: 'account', titleAr: 'حسابي', titleEn: 'My Account', items: accountItems },
    ];
  }, [activeTab, currentPath, currentUser, isAr, isLoggedIn]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.labelAr.toLowerCase().includes(q) ||
            item.labelEn.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, query]);

  if (!isOpen) return null;

  const DirChevron = isAr ? ChevronLeft : ChevronRight;

  return (
    <div
      data-preserve-dark="true"
      className="fixed inset-0 z-[90] flex"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'جميع أقسام المنصة' : 'All Platform Sections'}
    >
      {/* Obsidian Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm animate-fadeIn"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Direction-Aware Obsidian Drawer */}
      <aside
        dir={isAr ? 'rtl' : 'ltr'}
        className={`fixed inset-y-0 z-[95] w-full max-w-[min(400px,calc(100vw-2rem))] sm:max-w-[440px] flex flex-col bg-[#07070A] border-white/10 ${
          isAr
            ? 'right-0 border-l shadow-[-24px_0_64px_rgba(0,0,0,0.92)]'
            : 'left-0 border-r shadow-[24px_0_64px_rgba(0,0,0,0.92)]'
        }`}
      >
        {/* Top Header Bar */}
        <div className="shrink-0 px-4 pt-safe bg-[#0A0A0D] border-b border-white/10">
          <div className="h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <GoldPriceLogo variant="icon" className="w-7 h-7" showPulse={false} />
              <div className="min-w-0">
                <h2 className="text-sm font-black text-[#F5F6F8] truncate">
                  {isAr ? 'جميع الأقسام والقائمة' : 'All Platform Sections'}
                </h2>
                <p className="text-[10px] text-[#8A8F99] font-medium truncate">
                  {isAr ? 'الوصول السريع لكافة أسواق وأدوات GoldPulse Live' : 'Complete GoldPulse Live directory & tools'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
              className="w-9 h-9 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/45 flex items-center justify-center text-[#C8CBD2] hover:text-[#F5F6F8] transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Section Filter + Global Search Trigger */}
          <div className="pb-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? 'ابحث في الأقسام والأدوات...' : 'Filter sections & tools...'}
                className="w-full h-10 ps-9 pe-3 rounded-xl bg-[#111115] border border-white/10 focus:border-[#C9A24B]/60 focus:outline-none text-xs font-medium text-[#F5F6F8] placeholder:text-[#8A8F99]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSearch();
              }}
              className="h-10 px-3 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/45 text-[11px] font-bold text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer shrink-0 whitespace-nowrap"
              title={isAr ? 'بحث شامل في الأصول والمقالات' : 'Global Asset Search'}
            >
              {isAr ? 'بحث شامل' : 'Search All'}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 pb-24 lg:pb-8 space-y-5">
          {/* Site-Wide Theme Switcher Card (Light / Dark / Auto Cairo Time) */}
          <ThemeSwitcher variant="card" />
          {/* Authenticated Session Summary Strip */}
          {isLoggedIn && currentUser && (
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex items-center gap-3">
              <UserAvatar
                user={currentUser}
                className="w-10 h-10 rounded-xl border border-[#C9A24B]/60 shrink-0"
                textClassName="text-xs font-black text-[#F5F6F8]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black text-[#F5F6F8] truncate">
                    {currentUser.fullName}
                  </p>
                  <span className="px-2 py-0.5 rounded-md bg-[#17171D] border border-[#C9A24B]/35 text-[10px] font-bold text-[#D4D7DE] shrink-0">
                    {currentUser.membershipPlan && !/^(super[\s_-]*admin|admin)$/i.test(currentUser.membershipPlan.trim())
                      ? currentUser.membershipPlan
                      : isAr
                        ? 'عضو'
                        : 'Member'}
                  </span>
                </div>
                <p className="text-[11px] text-[#8A8F99] truncate font-mono">
                  {currentUser.email}
                </p>
              </div>
            </div>
          )}

          {filteredGroups.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 rounded-2xl bg-[#111115] border border-white/8">
              <Search className="w-7 h-7 text-[#8A8F99] mx-auto" />
              <p className="text-xs font-bold text-[#C8CBD2]">
                {isAr ? 'لا توجد أقسام مطابقة لعبارة البحث.' : 'No matching sections found.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSearch();
                }}
                className="goldprice-btn-gold px-4 py-2 text-xs cursor-pointer"
              >
                {isAr ? 'فتح البحث الشامل في المنصة' : 'Open Global Platform Search'}
              </button>
            </div>
          ) : (
            filteredGroups.map((group) => (
              <section key={group.id} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-[11px] font-extrabold text-[#D4D7DE] tracking-wide uppercase">
                    {isAr ? group.titleAr : group.titleEn}
                  </h3>
                  <span className="text-[10px] font-mono text-[#8A8F99]">
                    {group.items.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {group.items.map((item) => {
                    const isHighlighted = item.isActive;
                    const isGoldAccent = item.tone === 'gold' || item.tone === 'admin';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer group ${
                          isHighlighted
                            ? 'bg-[#17171D] border-[#C9A24B]/55 text-[#F5F6F8]'
                            : isGoldAccent
                            ? 'bg-[#111115] hover:bg-[#17171D] border-[#C9A24B]/30 hover:border-[#C9A24B]/55 text-[#F5F6F8]'
                            : 'bg-[#111115] hover:bg-[#17171D] border-white/8 hover:border-white/20 text-[#D4D7DE] hover:text-[#F5F6F8]'
                        } ${isAr ? 'text-right' : 'text-left'}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                              isHighlighted || isGoldAccent
                                ? 'bg-[#111115] border-[#C9A24B]/40 text-[#D4D7DE]'
                                : 'bg-[#0A0A0D] border-white/10 text-[#C8CBD2] group-hover:text-[#F5F6F8] group-hover:border-[#C9A24B]/35'
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="text-xs font-bold truncate">
                            {isAr ? item.labelAr : item.labelEn}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isHighlighted && (
                            <span className="px-1.5 py-0.5 rounded bg-[#C9A24B]/20 border border-[#C9A24B]/40 text-[9px] font-black text-[#F5F6F8]">
                              {isAr ? 'نشط' : 'Active'}
                            </span>
                          )}
                          <DirChevron className="w-3.5 h-3.5 text-[#8A8F99] group-hover:text-[#F5F6F8] transition-colors" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
