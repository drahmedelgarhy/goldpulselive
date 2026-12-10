import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';
import { UserAvatar } from '../UserAvatar';
import {
  LayoutDashboard,
  User,
  Award,
  Zap,
  History,
  TrendingUp,
  Bell,
  Headphones,
  Newspaper,
  Calculator,
  Settings,
  Smartphone,
  LogOut,
  Menu,
  X,
  Search,
  ChevronLeft,
  ShieldCheck,
  ArrowUpRight,
  Globe,
  Coins,
  Wallet,
  Briefcase,
  Eye,
  Calendar,
  BarChart3,
  Lock,
} from 'lucide-react';
import { UserProfile, SubscriptionDetail, AffiliateMetrics } from '../../types/dashboard';
import { authService } from '../../services/authService';
import { subscriptionService } from '../../services/subscriptionService';
import { affiliateService } from '../../services/affiliateService';
import { systemNotificationService } from '../../services/systemNotificationService';
import { useLanguage } from '../../providers/AppConfigProvider';
import { LanguageSelector } from '../LanguageSelector';
import { ThemeSwitcher } from '../common/ThemeSwitcher';
import { BuyTokensTab } from './BuyTokensTab';
import { OverviewTab } from './OverviewTab';
import { ProfileTab } from './ProfileTab';
import { SubscriptionTab } from './SubscriptionTab';
import { AffiliateTab } from './AffiliateTab';
import { SupportTab } from './SupportTab';
import { SettingsTab } from './SettingsTab';
import { PwaInstallTab } from './PwaInstallTab';
import { NotificationsTab } from './NotificationsTab';
import { NewsTab } from './NewsTab';
import { ToolsTab } from './ToolsTab';
import { WalletTransactionsTab } from './WalletTransactionsTab';
import { VirtualGoldPortfolio } from '../tools/VirtualGoldPortfolio';
import { PersonalWatchlistView } from '../tools/PersonalWatchlistView';
import { GoldMarketCalendarPage } from '../markets/GoldMarketCalendarPage';
import { PaymentItem } from '../../types/payment';

interface UserDashboardProps {
  initialTab?: string;
  onLogout: () => void;
  onNavigateHome: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onSubscribePlan?: (item: PaymentItem) => void;
}

interface NavItemConfig {
  id: string;
  label: string;
  icon: any;
  section: string;
  unreadCount?: number;
  keywords?: string;
}

const VALID_DASHBOARD_TABS = new Set([
  'overview',
  'portfolio',
  'watchlist',
  'calendar',
  'news',
  'tools',
  'wallet',
  'buy-tokens',
  'subscription',
  'affiliate',
  'profile',
  'notifications',
  'support',
  'settings',
  'pwa',
  'install-app',
]);

export const UserDashboard: React.FC<UserDashboardProps> = ({
  initialTab = 'overview',
  onLogout,
  onNavigateHome,
  onOpenAuth,
  onSubscribePlan,
}) => {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';
  const normalizedInitial =
    initialTab === 'install-app'
      ? 'pwa'
      : VALID_DASHBOARD_TABS.has(initialTab)
      ? initialTab
      : 'overview';

  const [activeTab, setActiveTab] = useState<string>(normalizedInitial);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoadingTab, setIsLoadingTab] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(() => authService.getCurrentUser());
  const [subscription, setSubscription] = useState<SubscriptionDetail | null>(null);
  const [affiliate, setAffiliate] = useState<AffiliateMetrics | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const target =
      initialTab === 'install-app'
        ? 'pwa'
        : VALID_DASHBOARD_TABS.has(initialTab)
        ? initialTab
        : 'overview';
    setActiveTab(target);
  }, [initialTab]);

  const refreshUnreadNotifications = useCallback(async () => {
    try {
      const [{ notificationHubClient }, sysData] = await Promise.all([
        import('../../services/notificationHubClient'),
        systemNotificationService.fetchAdminNotifications('active').catch(() => ({ notifications: [] })),
      ]);
      const sysUnread = (sysData?.notifications || []).filter((n) => n && !n.isRead).length;
      let hubUnread = 0;
      if (authService.isLoggedIn()) {
        const hubInbox = await notificationHubClient.inbox().catch(() => null);
        hubUnread = Number((hubInbox as any)?.unread ?? (hubInbox as any)?.unreadCount ?? 0);
      }
      setUnreadNotifications(sysUnread + hubUnread);
    } catch {
      // ignore background error
    }
  }, []);

  useEffect(() => {
    const syncAuthAndData = () => {
      const u = authService.getCurrentUser();
      setUser(u);
      if (u) {
        setSubscription(subscriptionService.getUserSubscription(u.id));
        setAffiliate(affiliateService.getMetrics(u.id, u.referralCode));
        void subscriptionService.fetchLiveSubscriptionFromServer(u.id).then((liveSub) => {
          if (liveSub) setSubscription(liveSub);
        });
      } else {
        setSubscription(null);
        setAffiliate(null);
      }
    };

    syncAuthAndData();
    if (authService.isLoggedIn()) {
      void authService.refreshCurrentUserFromServer(true);
    }
    refreshUnreadNotifications();

    const unsubAuth = authService.subscribe(() => {
      syncAuthAndData();
    });
    return () => unsubAuth();
  }, [refreshUnreadNotifications]);

  // Keyboard shortcut Ctrl+K for command search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isAdmin = Boolean(user && authService.isAdminUser(user));

  const handleOpenAdminPanel = () => {
    if (!isAdmin) return;
    window.history.pushState(null, '', '/admin');
    window.dispatchEvent(new Event('popstate'));
  };

  const handleSwitchTab = (tabId: string) => {
    const cleanRaw = String(tabId || '').trim();
    if (
      cleanRaw.startsWith('/') ||
      cleanRaw === 'community' ||
      cleanRaw.startsWith('community/') ||
      cleanRaw === 'al-sagha' ||
      cleanRaw.startsWith('al-sagha/')
    ) {
      const targetPath = cleanRaw.startsWith('/') ? cleanRaw : `/${cleanRaw}`;
      setIsMobileMenuOpen(false);
      setIsSearchOpen(false);
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', targetPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      return;
    }

    const resolvedTab = cleanRaw === 'install-app' ? 'pwa' : cleanRaw;
    if (resolvedTab === activeTab) {
      setIsMobileMenuOpen(false);
      setIsSearchOpen(false);
      return;
    }

    setIsLoadingTab(true);
    setActiveTab(resolvedTab);
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setSearchQuery('');

    const targetUrl = resolvedTab === 'overview' ? '/dashboard' : `/dashboard/${resolvedTab}`;
    if (typeof window !== 'undefined' && window.location.pathname !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }

    refreshUnreadNotifications();

    setTimeout(() => {
      setIsLoadingTab(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 120);
  };

  const navItems: NavItemConfig[] = useMemo(
    () => [
      {
        id: 'overview',
        label: isAr ? 'نظرة عامة' : 'Overview',
        icon: LayoutDashboard,
        section: isAr ? 'الرئيسية' : 'Main',
        keywords: 'الرئيسية لوحة القيادة الشارت الإحصائيات overview dashboard',
      },
      {
        id: 'portfolio',
        label: isAr ? 'محفظة الذهب' : 'Gold Portfolio',
        icon: Briefcase,
        section: isAr ? 'التداول والأسواق' : 'Trading & Markets',
        keywords: 'محفظة سبائك ذهب أرباح خسائر حيازة portfolio',
      },
      {
        id: 'watchlist',
        label: isAr ? 'قائمة المراقبة' : 'Watchlist',
        icon: Eye,
        section: isAr ? 'التداول والأسواق' : 'Trading & Markets',
        keywords: 'مراقبة أسعار العملات والذهب watchlist',
      },
      {
        id: 'calendar',
        label: isAr ? 'المفكرة الاقتصادية' : 'Economic Calendar',
        icon: Calendar,
        section: isAr ? 'التداول والأسواق' : 'Trading & Markets',
        keywords: 'أحداث اقتصادية أخبار الفائدة الفيدرالي التضخم calendar',
      },
      {
        id: 'news',
        label: isAr ? 'أخبار الذهب والأسواق' : 'Market News',
        icon: Newspaper,
        section: isAr ? 'التداول والأسواق' : 'Trading & Markets',
        keywords: 'أخبار تقارير تحليلات news',
      },
      {
        id: 'tools',
        label: isAr ? 'حاسبات التداول والذهب' : 'Gold & Trading Calculators',
        icon: Calculator,
        section: isAr ? 'التداول والأسواق' : 'Trading & Markets',
        keywords: 'حاسبة اللوت إدارة المخاطر عيارات الذهب calculators',
      },
      {
        id: 'wallet',
        label: isAr ? 'المحفظة والمعاملات' : 'Wallet & Transactions',
        icon: Wallet,
        section: isAr ? 'المالية والاشتراكات' : 'Billing & Plans',
        keywords: 'محفظة فواتير معاملات سجل التوكنز wallet invoices',
      },
      {
        id: 'buy-tokens',
        label: isAr ? 'شحن رصيد التوكنز' : 'Buy Tokens',
        icon: Coins,
        section: isAr ? 'المالية والاشتراكات' : 'Billing & Plans',
        keywords: 'شراء توكنز رصيد تحليل فني tokens',
      },
      {
        id: 'subscription',
        label: isAr ? 'باقة العضوية والترقية' : 'Premium & Membership',
        icon: Award,
        section: isAr ? 'المالية والاشتراكات' : 'Billing & Plans',
        keywords: 'اشتراك عضوية باقة ترقية تجديد فاتورة premium subscription',
      },
      {
        id: 'affiliate',
        label: isAr ? 'التسويق بالعمولة' : 'Affiliate Program',
        icon: TrendingUp,
        section: isAr ? 'المالية والاشتراكات' : 'Billing & Plans',
        keywords: 'إحالة أرباح عمولات سحب affiliate',
      },
      {
        id: 'profile',
        label: isAr ? 'الملف الشخصي' : 'Profile',
        icon: User,
        section: isAr ? 'الحساب والدعم' : 'Account & Support',
        keywords: 'حسابي الصورة الاسم الدولة المهارة profile',
      },
      {
        id: 'notifications',
        label: isAr ? 'مركز التنبيهات' : 'Notifications',
        icon: Bell,
        section: isAr ? 'الحساب والدعم' : 'Account & Support',
        unreadCount: unreadNotifications > 0 ? unreadNotifications : undefined,
        keywords: 'إشعارات تنبيهات تفضيلات notifications',
      },
      {
        id: 'support',
        label: isAr ? 'تذاكر الدعم الفني' : 'Support Tickets',
        icon: Headphones,
        section: isAr ? 'الحساب والدعم' : 'Account & Support',
        keywords: 'مساعدة تذكرة دعم تواصل support',
      },
      {
        id: 'settings',
        label: isAr ? 'الأمان وإعدادات الحساب' : 'Account Settings & Security',
        icon: Settings,
        section: isAr ? 'الحساب والدعم' : 'Account & Support',
        keywords: 'كلمة المرور أمان توثيق لغة منطقة زمنية settings',
      },
      {
        id: 'pwa',
        label: isAr ? 'تثبيت تطبيق نبض الذهب مباشر' : 'Install GoldPulse Live App',
        icon: Smartphone,
        section: isAr ? 'الحساب والدعم' : 'Account & Support',
        keywords: 'تطبيق موبايل تثبيت أندرويد أيفون install app',
      },
    ],
    [unreadNotifications, isAr]
  );

  const groupedNav = useMemo(() => {
    const groups: Record<string, NavItemConfig[]> = {};
    navItems.forEach((item) => {
      if (!groups[item.section]) groups[item.section] = [];
      groups[item.section].push(item);
    });
    return groups;
  }, [navItems]);

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q))
    );
  }, [navItems, searchQuery]);

  if (!user) {
    return (
      <div
        dir={dir}
        className="min-h-screen bg-[#050506] flex flex-col items-center justify-center p-6 text-center font-sans relative overflow-hidden"
      >
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#111115] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-white/[0.02] rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-md w-full bg-[#0A0A0D] border border-white/15 rounded-3xl p-8 space-y-6 shadow-2xl relative z-10">
          <GoldPriceLogo variant="full" className="h-14 w-auto mx-auto" showPulse={false} />
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>{isAr ? 'بوابة الأعضاء المحمية' : 'Protected Members Portal'}</span>
            </div>
            <h2 className="text-2xl font-black text-[#F5F6F8]">
              {isAr ? 'تسجيل الدخول إلى لوحة الأعضاء' : 'Sign In to Members Dashboard'}
            </h2>
            <p className="text-xs text-[#8A8F99] leading-relaxed">
              {isAr
                ? 'هذه المنطقة مخصصة لأعضاء منصة نبض الذهب مباشر. سجل الدخول بحسابك أو باستخدام Google للوصول إلى محفظتك واشتراكاتك والتحليلات المباشرة.'
                : 'This area is reserved for GoldPulse Live members. Sign in with your account or Google to access your portfolio, Premium membership, and live analysis.'}
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <button
              onClick={() => onOpenAuth?.('login')}
              className="goldprice-btn-gold w-full py-3.5 rounded-xl font-black text-sm transition shadow-lg cursor-pointer"
            >
              {isAr ? 'تسجيل الدخول الآن' : 'Sign In Now'}
            </button>
            <button
              onClick={() => onOpenAuth?.('register')}
              className="w-full py-3.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] font-bold text-sm border border-white/15 transition cursor-pointer"
            >
              {isAr ? 'إنشاء حساب عضو جديد' : 'Create a New Account'}
            </button>
            <button
              onClick={onNavigateHome}
              className="w-full py-3 rounded-xl bg-[#050506] hover:bg-[#17171D] text-[#D4D7DE] font-bold text-xs border border-white/15 transition cursor-pointer"
            >
              {isAr ? 'العودة إلى الأسعار والصفحة الرئيسية' : 'Back to Live Prices & Home'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentTabInfo = navItems.find((i) => i.id === activeTab);

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <OverviewTab
            user={user}
            subscription={subscription || subscriptionService.getUserSubscription(user.id)}
            affiliate={affiliate || affiliateService.getMetrics(user.id, user.referralCode)}
            onNavigateTab={handleSwitchTab}
          />
        );
      case 'profile':
        return <ProfileTab user={user} onUserUpdated={(u) => setUser(u)} />;
      case 'buy-tokens':
        return (
          <BuyTokensTab
            user={user}
            onNavigateTab={handleSwitchTab}
            onOpenAuth={onOpenAuth}
            onSubscribePlan={onSubscribePlan}
          />
        );
      case 'wallet':
        return <WalletTransactionsTab user={user} onNavigateTab={handleSwitchTab} />;
      case 'subscription':
        return (
          <SubscriptionTab
            user={user}
            subscription={subscription || subscriptionService.getUserSubscription(user.id)}
            onSubscriptionUpdated={(sub) => setSubscription(sub)}
          />
        );
      case 'portfolio':
        return <VirtualGoldPortfolio onNavigateTab={handleSwitchTab} />;
      case 'watchlist':
        return <PersonalWatchlistView onNavigateTab={handleSwitchTab} />;
      case 'calendar':
        return <GoldMarketCalendarPage onNavigateTab={handleSwitchTab} />;
      case 'affiliate':
        return <AffiliateTab user={user} affiliate={affiliate || undefined} />;
      case 'notifications':
        return <NotificationsTab user={user} onNavigateTab={handleSwitchTab} />;
      case 'support':
        return <SupportTab user={user} />;
      case 'news':
        return <NewsTab />;
      case 'tools':
        return <ToolsTab />;
      case 'settings':
        return <SettingsTab user={user} />;
      case 'pwa':
        return <PwaInstallTab />;
      default:
        return (
          <OverviewTab
            user={user}
            subscription={subscription || subscriptionService.getUserSubscription(user.id)}
            affiliate={affiliate || affiliateService.getMetrics(user.id, user.referralCode)}
            onNavigateTab={handleSwitchTab}
          />
        );
    }
  };

  return (
    <div
      dir={dir}
      className="min-h-screen bg-[#050506] text-[#F5F6F8] flex flex-col font-sans antialiased selection:bg-[#C9A24B] selection:text-[#050506]"
    >
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 h-16 sm:h-20 bg-[#0A0A0D]/95 backdrop-blur-xl border-b border-white/15 px-3 sm:px-6 flex items-center justify-between gap-2 shadow-2xl">
        <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 shrink-0">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isAr ? 'فتح القائمة الجانبية' : 'Toggle Sidebar'}
            className="lg:hidden p-2 sm:p-2.5 rounded-xl bg-[#17171D] border border-white/15 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer shrink-0"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            onClick={onNavigateHome}
            className="flex items-center gap-2.5 cursor-pointer group shrink-0 text-start"
            title={isAr ? 'العودة إلى الموقع الرئيسي' : 'Back to Home'}
          >
            <span className="hidden lg:inline-flex shrink-0">
              <GoldPriceLogo variant="full" hideSubtext className="h-8 lg:h-9 w-auto" showPulse={false} />
            </span>
            <span className="inline-flex lg:hidden shrink-0">
              <GoldPriceLogo variant="icon" className="w-8 h-8 sm:w-9 sm:h-9" showPulse={false} />
            </span>
            <div className="hidden xl:flex flex-col border-s border-white/15 ps-3 shrink-0">
              <span className="text-xs font-black text-[#F5F6F8] tracking-wide whitespace-nowrap">
                {isAr ? 'بوابة الأعضاء' : 'Members Portal'}
              </span>
              <span className="text-[10px] text-[#D4D7DE] font-bold whitespace-nowrap">
                {isAr ? 'لوحة تحكم GoldPulse Live' : 'GoldPulse Live Dashboard'}
              </span>
            </div>
          </button>

          {currentTabInfo && (
            <div className="hidden 2xl:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-white/15 text-xs text-[#D4D7DE] shrink-0 whitespace-nowrap">
              <ChevronLeft className={`w-3.5 h-3.5 text-[#8A8F99] ${!isAr ? 'rotate-180' : ''}`} />
              <span className="font-bold text-[#F5F6F8]">{currentTabInfo.label}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search Trigger */}
          <button
            onClick={() => setIsSearchOpen(true)}
            className="hidden lg:flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] text-xs font-bold transition w-48 xl:w-56 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span className="flex items-center gap-2 text-[#8A8F99] truncate">
              <Search className="w-3.5 h-3.5 text-[#D4D7DE] shrink-0" />
              <span className="truncate">{isAr ? 'بحث سريع...' : 'Quick search...'}</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-[#050506] border border-white/15 text-[10px] font-mono text-[#8A8F99] shrink-0">
              Ctrl+K
            </kbd>
          </button>

          <button
            onClick={() => setIsSearchOpen(true)}
            aria-label={isAr ? 'بحث سريع' : 'Quick Search'}
            className="lg:hidden p-2 sm:p-2.5 rounded-xl bg-[#111115] border border-white/15 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Admin Panel Switcher (Verified Owner & Admins Only) */}
          {isAdmin && (
            <button
              onClick={handleOpenAdminPanel}
              className="goldprice-btn-gold flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl font-black text-xs transition shadow-lg cursor-pointer shrink-0 whitespace-nowrap"
              title={isAr ? 'الدخول المباشر إلى لوحة التحكم العليا بنفس الجلسة' : 'Open Admin Console'}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isAr ? 'لوحة الإدارة' : 'Admin Panel'}</span>
            </button>
          )}

          <button
            onClick={onNavigateHome}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] font-bold text-xs transition cursor-pointer shrink-0 whitespace-nowrap"
            title={isAr ? 'الموقع الرئيسي' : 'Main Site'}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">{isAr ? 'الموقع الرئيسي' : 'Main Site'}</span>
          </button>

          <div className="hidden sm:block shrink-0">
            <ThemeSwitcher variant="compact" align={isAr ? 'left' : 'right'} />
          </div>

          <div className="hidden sm:block shrink-0">
            <LanguageSelector compact />
          </div>

          <button
            onClick={() => handleSwitchTab('notifications')}
            aria-label={isAr ? 'الإشعارات' : 'Notifications'}
            className="relative p-2.5 rounded-xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/45 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A24B] text-[#050506] text-[10px] font-mono font-black flex items-center justify-center border border-[#0A0A0D]">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          <button
            onClick={() => handleSwitchTab('profile')}
            className="flex items-center gap-2 ps-1.5 pe-2.5 py-1.5 rounded-2xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/45 transition cursor-pointer"
          >
            <div className="relative">
              <UserAvatar
                user={user}
                className="w-8 h-8 rounded-xl border border-[#C9A24B]/50"
                textClassName="text-xs font-black"
              />
              <span
                className={`absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0A0A0D] ${
                  user.isEmailVerified ? 'bg-[#C9A24B]' : 'bg-[#8A8F99]'
                }`}
              />
            </div>
            <div className="hidden xl:block text-start">
              <p className="text-xs font-black text-[#F5F6F8] leading-tight max-w-[130px] truncate">
                {user.fullName}
              </p>
              <p className="text-[10px] font-bold text-[#D4D7DE] leading-tight">
                {!user.membershipPlan || user.membershipPlan === 'Free' || /^(super[\s_-]*admin|admin)$/i.test(user.membershipPlan.trim())
                  ? isAr
                    ? 'عضو مفعّل'
                    : 'Member'
                  : user.membershipPlan}
              </p>
            </div>
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative max-w-[1680px] w-full mx-auto">
        {/* Desktop Sidebar & Mobile Slide Drawer */}
        <aside
          className={`fixed lg:sticky top-16 sm:top-20 start-0 z-50 lg:z-30 w-72 h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)] bg-[#050506] border-e border-white/15 transition-transform duration-300 ease-in-out overflow-y-auto px-4 py-6 flex flex-col justify-between ${
            isMobileMenuOpen
              ? 'translate-x-0 shadow-2xl'
              : isAr
                ? 'translate-x-full lg:translate-x-0'
                : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="space-y-5">
            {/* Compact Member Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#111115] to-[#0A0A0D] border border-white/15 shadow-lg">
              <div className="flex items-center gap-3">
                <UserAvatar
                  user={user}
                  className="w-11 h-11 rounded-2xl border border-[#C9A24B]/50 shrink-0"
                  textClassName="text-sm font-black"
                />
                <div className="overflow-hidden">
                  <p className="text-xs font-black text-[#F5F6F8] truncate">{user.fullName}</p>
                  <p className="text-[11px] font-mono text-[#D4D7DE] truncate">@{user.username}</p>
                  <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-[10px] font-black">
                      <Award className="w-2.5 h-2.5" />
                      {user.membershipPlan && !/^(super[\s_-]*admin|admin)$/i.test(user.membershipPlan.trim())
                        ? user.membershipPlan
                        : 'Free'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {isAdmin && (
              <button
                onClick={handleOpenAdminPanel}
                className="goldprice-btn-gold w-full py-2.5 px-3.5 rounded-xl font-black text-xs flex items-center justify-between shadow-lg transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  <span>فتح لوحة الإدارة العليا</span>
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            )}

            {/* Navigation Groups */}
            {Object.entries(groupedNav).map(([sectionName, items]) => (
              <div key={sectionName} className="space-y-1.5">
                <h4 className="text-[11px] font-black text-[#8A8F99] uppercase tracking-wider px-2.5">
                  {sectionName}
                </h4>
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleSwitchTab(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35 shadow-sm'
                            : 'text-[#D4D7DE] hover:bg-[#111115] hover:text-[#F5F6F8] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.unreadCount !== undefined && (
                          <span className="px-2 py-0.5 rounded-full bg-[#C9A24B] text-[#050506] text-[10px] font-mono font-black">
                            {item.unreadCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Sidebar Bottom Actions */}
          <div className="mt-8 space-y-3 pt-4 border-t border-white/15">
            <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-black text-[#F5F6F8]">
                <span>برنامج الشركاء</span>
                <TrendingUp className="w-3.5 h-3.5 text-[#D4D7DE]" />
              </div>
              <p className="text-[11px] text-[#8A8F99] leading-relaxed">
                شارك رابطك عبر goldpulselive.com واربح عمولة مستمرة على اشتراكات الأعضاء.
              </p>
              <button
                onClick={() => handleSwitchTab('affiliate')}
                className="w-full py-2 rounded-lg bg-[#050506] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>عرض رابط الإحالة</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <button
              onClick={onLogout}
              className="w-full py-3 rounded-xl bg-[#141418] hover:bg-[#17171D] text-[#B0B5BF] font-bold text-xs border border-white/20 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer Overlay */}
        {isMobileMenuOpen && (
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/75 z-40 lg:hidden backdrop-blur-sm"
          />
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-3 sm:p-6 lg:p-8 pb-[var(--gp-bottom-nav-clearance,112px)] lg:pb-10">
          {/* In-Flow Mobile Dashboard Section Switcher (replaces duplicate fixed bottom nav so global MobileBottomNav stays unique) */}
          <div
            aria-label="أقسام لوحة الحساب"
            className="lg:hidden mb-4 p-1.5 rounded-2xl bg-[#0A0A0D] border border-white/12 flex items-center gap-1 overflow-x-auto no-scrollbar"
          >
            {[
              { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
              { id: 'portfolio', label: 'محفظة الذهب', icon: Briefcase },
              { id: 'wallet', label: 'المعاملات', icon: Wallet },
              { id: 'buy-tokens', label: 'التوكنز', icon: Coins },
            ].map((btn) => {
              const Icon = btn.icon;
              const isActive = activeTab === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => handleSwitchTab(btn.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer border shrink-0 ${
                    isActive
                      ? 'bg-[#14151C] text-[#DFBE6F] border-[#C9A24B]/45'
                      : 'text-[#9CA3AF] border-transparent hover:text-[#F5F6F8]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 shrink-0 ms-auto cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" />
              <span>المزيد</span>
            </button>
          </div>

          {isLoadingTab ? (
            <div className="h-[60vh] flex flex-col items-center justify-center space-y-3">
              <div className="w-9 h-9 border-2 border-[#C9A24B] border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-bold text-[#8A8F99]">جاري تحميل القسم...</p>
            </div>
          ) : (
            renderContent()
          )}
        </main>
      </div>

      {/* Quick Command Search Modal */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
          onClick={() => setIsSearchOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#0A0A0D] border border-white/15 rounded-3xl shadow-2xl overflow-hidden"
          >
            <div className="p-4 border-b border-white/15 flex items-center gap-3">
              <Search className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن قسم أو أداة (التوصيات، المحفظة، التوكنز، الدعم، المفكرة...)"
                className="flex-1 bg-transparent text-sm text-[#F5F6F8] placeholder-[#8A8F99] focus:outline-none"
              />
              <button
                onClick={() => setIsSearchOpen(false)}
                className="p-1.5 rounded-lg bg-[#050506] text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-3 space-y-1.5">
              {filteredSearchItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#8A8F99]">
                  لا توجد نتائج مطابقة للبحث "{searchQuery}"
                </div>
              ) : (
                filteredSearchItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSwitchTab(item.id)}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#050506]/60 hover:bg-[#17171D] border border-transparent hover:border-[#C9A24B]/35 text-right transition cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#D4D7DE]" />
                        <span>
                          <span className="block text-xs font-black text-[#F5F6F8]">{item.label}</span>
                          <span className="block text-[10px] text-[#8A8F99]">{item.section}</span>
                        </span>
                      </span>
                      <ChevronLeft className="w-4 h-4 text-[#8A8F99]" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
