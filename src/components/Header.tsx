import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  Activity,
  LayoutDashboard,
  User,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Coins,
  Menu,
  Wallet,
  Globe,
  Calculator,
  Users,
  Bitcoin,
  Newspaper,
  Store,
  BookOpen,
  Scale,
  ArrowLeftRight,
  CheckCheck,
  TrendingUp,
} from 'lucide-react';
import { Language, ThemeMode } from '../types';
import { buildLocalizedPath, switchLocaleUrl } from '../utils/localeUrl';
import { authService } from '../services/authService';
import { systemNotificationService, AppNotification } from '../services/systemNotificationService';
import { notificationHubClient as notificationHubApi } from '../services/notificationHubClient';
import { GoldPriceLogo } from './brand/GoldPriceLogo';
import { UserAvatar } from './UserAvatar';
import { CommunityDmIcon } from './community/CommunityDmIcon';
import { ThemeSwitcher } from './common/ThemeSwitcher';
import { CountryFlag } from './common/CountryFlag';
import { useAppConfig } from '../providers/AppConfigProvider';

interface HeaderProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme?: ThemeMode;
  onThemeToggle?: () => void;
  onOpenSearch: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenMonitoring?: () => void;
  onNavigateTab?: (tabId: string, slug?: string) => void;
  onOpenAllSections?: () => void;
  isAllSectionsOpen?: boolean;
  activeTab?: string;
}

/**
 * Floating 3D Liquid Crystal Glass Header Bar with Mirror-Polished 24K Gold CTA
 * (Directly implements Approved Concept 1 & 2 floating crystal nav bar)
 */
export const Header: React.FC<HeaderProps> = React.memo(({
  language,
  onLanguageChange,
  onOpenSearch,
  onOpenAuth,
  onNavigateTab,
  onOpenAllSections,
  activeTab = 'home',
}) => {
  const { resolvedTheme } = useAppConfig();
  const isLight = resolvedTheme === 'light';
  const isAr = language === 'ar';

  const [sessionUser, setSessionUser] = useState(() => authService.getCurrentUser());
  const [openMenu, setOpenMenu] = useState<'none' | 'gold' | 'more' | 'user' | 'notifs'>('none');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = authService.subscribe(() => setSessionUser(authService.getCurrentUser()));
    return unsub;
  }, []);

  useEffect(() => {
    if (openMenu !== 'none') {
      window.dispatchEvent(new Event('goldpulse:close-theme-menu'));
    }
  }, [openMenu]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu('none');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu('none');
    };
    const onCloseMenus = () => setOpenMenu('none');
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    window.addEventListener('goldpulse:close-header-menus', onCloseMenus);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('goldpulse:close-header-menus', onCloseMenus);
    };
  }, []);

  useEffect(() => {
    if (!sessionUser) {
      setNotifications([]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const [hub, sys] = await Promise.all([
          notificationHubApi.inbox().catch(() => ({ items: [], unread: 0 })),
          systemNotificationService.fetchAdminNotifications('active').catch(() => ({ notifications: [] })),
        ]);
        if (cancelled) return;
        const mappedHub: AppNotification[] = (hub?.items || []).map((item: any) => ({
          id: item.id,
          title: item.title || '',
          body: item.body || '',
          message: item.body || '',
          type: item.category || 'system',
          icon: 'Bell',
          color: 'amber',
          allowedMemberships: ['all'],
          createdBy: 'system',
          status: 'active',
          link: item.link || '/technical-analysis',
          createdAt: item.createdAt || new Date().toISOString(),
          isRead: Boolean(item.read),
        }));
        const mappedSys: AppNotification[] = (sys?.notifications || []).map((n: any) => ({
          id: n.id,
          title: n.title || '',
          body: n.body || n.message || '',
          message: n.body || n.message || '',
          type: n.type || 'system',
          icon: n.icon || 'Bell',
          color: n.color || 'amber',
          allowedMemberships: n.allowedMemberships || ['all'],
          createdBy: n.createdBy || 'system',
          status: 'active',
          link: n.link || '/technical-analysis',
          createdAt: n.createdAt || new Date().toISOString(),
          isRead: Boolean(n.isRead),
        }));
        const dedup = new Map<string, AppNotification>();
        [...mappedHub, ...mappedSys].forEach((n) => {
          if (n.id && !dedup.has(n.id)) dedup.set(n.id, n);
        });
        setNotifications(
          Array.from(dedup.values())
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
            .slice(0, 15)
        );
      } catch {
        // non-blocking
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionUser?.id]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isAdmin = sessionUser ? authService.isAdminUser(sessionUser) : false;

  const navigate = (tabId: string, slug?: string) => {
    setOpenMenu('none');
    onNavigateTab?.(tabId, slug);
  };

  const handleToggleLanguage = () => {
    const nextLang: Language = isAr ? 'en' : 'ar';
    onLanguageChange(nextLang);
    if (typeof window !== 'undefined') {
      const nextUrl = switchLocaleUrl(window.location.pathname, nextLang);
      if (nextUrl && nextUrl !== window.location.pathname) {
        window.history.pushState(null, '', nextUrl);
        window.dispatchEvent(new Event('goldprice:route'));
      }
    }
  };

  const handleMarkAllRead = async () => {
    await Promise.all([
      notificationHubApi.markInboxRead().catch(() => {}),
      systemNotificationService.markAllNotificationsRead().catch(() => {}),
    ]);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const isGoldActive = ['gold', 'prices', 'bullion', 'compare-gold', 'silver', 'egypt-gold'].includes(activeTab);
  const isTechActive = activeTab === 'technical';
  const isBitcoinActive = activeTab === 'crypto-hub' || activeTab === 'crypto';
  const isCommunityActive = activeTab === 'community';
  const isMoreActive = ['tools', 'news', 'library', 'al-sagha', 'forex', 'crypto-hub', 'portfolio', 'watchlist'].includes(activeTab);

  const navPillClass = (active: boolean) =>
    `inline-flex items-center gap-1 2xl:gap-1.5 px-1.5 2xl:px-3.5 py-1.5 text-xs 2xl:text-[13px] font-bold transition-all duration-200 rounded-full whitespace-nowrap cursor-pointer no-underline ${
      active
        ? 'gpl-crystal-pill text-[#18181B] dark:text-[#F5E2A3] ring-1 ring-[#18181B]/20 dark:ring-[#CFA64B]/45'
        : isLight
          ? 'text-[#3F3D38] hover:text-[#18181B] hover:bg-white/75'
          : 'text-[#E0D6C1] hover:text-[#F2CA52] hover:bg-white/5'
    }`;

  const dropdownSurface = isLight
    ? 'gpl-crystal-slab !bg-white/97 backdrop-blur-2xl text-[#18181B] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.22),0_0_0_1px_rgba(180,158,112,0.26)]'
    : 'bg-[#12110E]/97 backdrop-blur-2xl border border-[#D4AF37]/30 shadow-[0_28px_72px_rgba(0,0,0,0.92)] text-[#FAF6EC]';

  return (
    <header
      ref={headerRef}
      data-site-floating-header="true"
      className="sticky top-0 z-40 w-full px-3 sm:px-6 lg:px-8 pt-2 sm:pt-3 pb-1"
    >
      <div
        className={`max-w-7xl w-full min-w-0 box-border mx-auto h-[58px] sm:h-[66px] px-3 sm:px-4 rounded-full flex items-center justify-between gap-1.5 sm:gap-2.5 ${
          isLight
            ? 'gpl-crystal-slab'
            : 'bg-[#17140E]/90 backdrop-blur-2xl border border-[#D4AF37]/30 shadow-2xl'
        }`}
      >
        {/* 3D Mirror-Gold Brand Logo */}
        <a
          href={buildLocalizedPath('/', language)}
          onClick={(e) => {
            e.preventDefault();
            navigate('home');
          }}
          className="shrink-0 no-underline focus:outline-none min-w-0"
        >
          <GoldPriceLogo showPulse hideSubtext language={language} />
        </a>

        {/* Desktop Floating Crystal Navigation */}
        <nav
          aria-label={isAr ? 'القائمة الرئيسية' : 'Main Navigation'}
          className="hidden xl:flex items-center gap-0.5 2xl:gap-1.5 min-w-0"
        >
          <a
            href={buildLocalizedPath('/', language)}
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
            className={navPillClass(activeTab === 'home')}
          >
            <span>{isAr ? 'الرئيسية' : 'Home'}</span>
          </a>

          {/* Gold Prices Crystal Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'gold' ? 'none' : 'gold')}
              className={navPillClass(isGoldActive || openMenu === 'gold')}
            >
              <Coins className="w-3.5 h-3.5 text-[#B58724]" />
              <span>{isAr ? 'أسعار الذهب' : 'Gold Prices'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openMenu === 'gold' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'gold' && (
              <div
                className={`absolute top-full mt-3 ${
                  isAr ? 'right-0' : 'left-0'
                } w-[340px] max-w-[92vw] max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-3xl p-3.5 z-50 ${dropdownSurface}`}
              >
                <div className="px-2 pb-2 mb-2 border-b border-black/5 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-[#18181B] dark:text-[#E4E4E7]">
                    {isAr ? 'أسواق الذهب المباشرة (66 دولة)' : 'Live World Gold Markets (66)'}
                  </span>
                  <span className="gpl-gold3d-pill text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                    {isAr ? 'لحظة بلحظة' : 'LIVE'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    { flag: '🇪🇬', titleAr: 'أسعار الذهب في مصر', subAr: 'عيار 21 · 24 · 18 · الجنيه الذهب', titleEn: 'Egypt Gold Prices', subEn: '21K · 24K · 18K · Gold Pound', tab: 'gold', slug: 'egypt' },
                    { flag: '🇸🇦', titleAr: 'أسعار الذهب في السعودية', subAr: 'تحديث مباشر بالريال السعودي (SAR)', titleEn: 'Saudi Arabia Gold Prices', subEn: 'Live SAR rates per gram', tab: 'gold', slug: 'saudi-arabia' },
                    { flag: '🇦🇪', titleAr: 'أسعار الذهب في الإمارات', subAr: 'تحديث مباشر بالدرهم الإماراتي (AED)', titleEn: 'UAE Gold Prices', subEn: 'Live Dubai & UAE AED rates', tab: 'gold', slug: 'uae' },
                    { flag: '🇺🇸', titleAr: 'أسعار الذهب في أمريكا', subAr: 'الأونصة والعيارات بالدولار (USD)', titleEn: 'USA Gold Prices (USD)', subEn: 'Live USD spot & bullion rates', tab: 'gold', slug: 'usa' },
                  ].map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => navigate(c.tab, c.slug)}
                      className="gpl-crystal-pill w-full flex items-center gap-3 p-2.5 rounded-2xl text-start cursor-pointer"
                    >
                      <CountryFlag flag={c.flag} alt={isAr ? c.titleAr : c.titleEn} className="w-6 h-4" />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold">{isAr ? c.titleAr : c.titleEn}</div>
                        <div className="text-[11px] text-[#66635C]">{isAr ? c.subAr : c.subEn}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 pt-2.5 border-t border-black/5 grid grid-cols-2 gap-1.5">
                  {[
                    { icon: Globe, ar: 'كل دول العالم', en: 'All Countries', tab: 'prices' },
                    { icon: Coins, ar: 'السبائك الذهبية', en: 'Gold Bullion', tab: 'bullion' },
                    { icon: Scale, ar: 'مقارنة الدول', en: 'Compare', tab: 'compare-gold' },
                    { icon: TrendingUp, ar: 'أسعار الفضة', en: 'Silver', tab: 'silver', slug: 'egypt' },
                  ].map((it) => {
                    const Icon = it.icon;
                    return (
                      <button
                        key={it.tab}
                        type="button"
                        onClick={() => navigate(it.tab, it.slug)}
                        className="gpl-crystal-pill flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <Icon className="w-3.5 h-3.5 text-[#B58724]" />
                        <span>{isAr ? it.ar : it.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <a
            href={buildLocalizedPath('/technical-analysis', language)}
            onClick={(e) => {
              e.preventDefault();
              navigate('technical');
            }}
            className={navPillClass(isTechActive)}
          >
            <Activity className="w-3.5 h-3.5 text-[#B58724]" />
            <span>{isAr ? 'التحليل الفني' : 'Technical'}</span>
          </a>

          <a
            href={buildLocalizedPath('/crypto', language)}
            onClick={(e) => {
              e.preventDefault();
              navigate('crypto-hub');
            }}
            className={navPillClass(isBitcoinActive)}
          >
            <Bitcoin className="w-3.5 h-3.5 text-[#B58724]" />
            <span>{isAr ? 'البيتكوين' : 'Bitcoin'}</span>
          </a>

          <a
            href={buildLocalizedPath('/community', language)}
            onClick={(e) => {
              e.preventDefault();
              navigate('community');
            }}
            className={navPillClass(isCommunityActive)}
          >
            <Users className="w-3.5 h-3.5 text-[#B58724]" />
            <span>{isAr ? 'المجتمع' : 'Community'}</span>
          </a>

          <a
            href={buildLocalizedPath('/portfolio', language)}
            onClick={(e) => {
              e.preventDefault();
              navigate('portfolio');
            }}
            className={navPillClass(activeTab === 'portfolio')}
          >
            <Wallet className="w-3.5 h-3.5 text-[#B58724]" />
            <span>{isAr ? 'المحفظة' : 'Portfolio'}</span>
          </a>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'more' ? 'none' : 'more')}
              className={navPillClass(isMoreActive || openMenu === 'more')}
            >
              <span>{isAr ? 'الأدوات والأخبار' : 'Tools & News'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openMenu === 'more' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'more' && (
              <div
                className={`absolute top-full mt-3 ${
                  isAr ? 'left-0' : 'right-0'
                } w-[300px] max-w-[92vw] max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-3xl p-2.5 z-50 ${dropdownSurface}`}
              >
                {[
                  { icon: Calculator, ar: 'حاسبات الذهب والمصنعية والزكاة', en: 'Gold & Zakat Calculators', tab: 'tools' },
                  { icon: Wallet, ar: 'محفظة الذهب الافتراضية', en: 'Gold Portfolio Tracker', tab: 'portfolio' },
                  { icon: Newspaper, ar: 'أخبار وتحليلات سوق الذهب', en: 'Gold Market News', tab: 'news' },
                  { icon: BookOpen, ar: 'موسوعة نبض الذهب المعرفية', en: 'Knowledge Encyclopedia', tab: 'library' },
                  { icon: Store, ar: 'سوق الصاغة والمتاجر المعتمدة', en: 'Al-Sagha Gold Stores', tab: 'al-sagha' },
                  { icon: ArrowLeftRight, ar: 'أسعار العملات والفوركس', en: 'Forex & Currencies', tab: 'forex' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => navigate(item.tab)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold text-start hover:bg-white/85 dark:hover:bg-white/10 transition cursor-pointer"
                    >
                      <Icon className="w-4 h-4 text-[#B58724] shrink-0" />
                      <span>{isAr ? item.ar : item.en}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Frosted Crystal Utilities + Real 3D Mirror-Gold Sign In Button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={isAr ? 'بحث' : 'Search'}
            className="gpl-crystal-pill w-8 h-8 sm:w-9 sm:h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#27272A] dark:text-[#FAF6EC]" />
          </button>

          <button
            type="button"
            onClick={handleToggleLanguage}
            className="gpl-crystal-pill h-8 sm:h-9 px-2 sm:px-2.5 rounded-full text-[11px] sm:text-xs font-extrabold text-[#7D580E] dark:text-[#F2CA52] cursor-pointer"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>

          <div className="hidden sm:block">
            <ThemeSwitcher variant="compact" align={isAr ? 'left' : 'right'} />
          </div>

          {sessionUser ? (
            <>
              <button
                type="button"
                onClick={() => navigate('community', 'messages')}
                aria-label={isAr ? 'رسائل المجتمع' : 'Community Messages'}
                className="gpl-crystal-pill hidden 2xl:inline-flex w-9 h-9 rounded-full items-center justify-center cursor-pointer"
              >
                <CommunityDmIcon className="w-4 h-4 text-[#B58724]" strokeWidth={2} />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'notifs' ? 'none' : 'notifs')}
                  aria-label={isAr ? 'الإشعارات' : 'Notifications'}
                  className="gpl-crystal-pill relative w-8 h-8 sm:w-9 sm:h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-[#27272A] dark:text-[#FAF6EC]" />
                  {unreadCount > 0 && (
                    <span className="gpl-gold3d-pill absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-black flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {openMenu === 'notifs' && (
                  <div
                    className={`fixed inset-x-3 top-[4.5rem] sm:absolute sm:inset-x-auto sm:top-full sm:mt-3 ${
                      isAr ? 'sm:left-0' : 'sm:right-0'
                    } sm:w-[320px] max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-3xl p-3.5 z-50 ${dropdownSurface}`}
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-black/5">
                      <span className="text-xs font-extrabold">{isAr ? 'الإشعارات' : 'Notifications'}</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8E6212] hover:underline cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تحديد كمقروء' : 'Mark all read'}</span>
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#66635C]">
                        {isAr ? 'لا توجد إشعارات جديدة حالياً' : 'No new notifications'}
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-1.5">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setOpenMenu('none');
                              const link = String(n.link || '/technical-analysis');
                              if (link.startsWith('/community')) navigate('community');
                              else if (link.startsWith('/news')) navigate('news');
                              else navigate('technical');
                            }}
                            className="gpl-crystal-pill w-full text-start p-2.5 rounded-2xl cursor-pointer"
                          >
                            <div className="text-xs font-bold line-clamp-1">{n.title}</div>
                            <div className="text-[11px] text-[#66635C] line-clamp-2 mt-0.5">{n.body || n.message}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  title={isAr ? 'فتح لوحة الإدارة المركزية' : 'Open Super Admin Console'}
                  className="goldprice-btn-gold hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'لوحة الإدارة' : 'Admin'}</span>
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'user' ? 'none' : 'user')}
                  className="gpl-crystal-pill inline-flex items-center gap-1.5 p-1 pe-2 rounded-full cursor-pointer"
                >
                  <UserAvatar user={sessionUser} className="w-7 h-7 rounded-full" />
                  <ChevronDown className="w-3.5 h-3.5 text-[#8E6212] hidden sm:block" />
                </button>

                {openMenu === 'user' && (
                  <div
                    className={`absolute top-full mt-3 ${
                      isAr ? 'left-0' : 'right-0'
                    } w-64 max-w-[92vw] max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-3xl p-2.5 z-50 ${dropdownSurface}`}
                  >
                    <div className="px-3 py-2 mb-1.5 border-b border-black/5">
                      <div className="text-xs font-extrabold truncate">{sessionUser.fullName || sessionUser.email}</div>
                      <div className="text-[11px] text-[#66635C] truncate">{sessionUser.email}</div>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => navigate('admin')}
                        className="goldprice-btn-gold w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer mb-1.5"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'لوحة الإدارة المركزية (Super Admin)' : 'Master Admin Panel'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('dashboard')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/80 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#B58724]" />
                      <span>{isAr ? 'لوحة تحكم العضو' : 'Member Dashboard'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('community', 'u/me')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/80 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#B58724]" />
                      <span>{isAr ? 'ملفي في المجتمع' : 'My Community Profile'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('portfolio')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/80 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Wallet className="w-4 h-4 text-[#B58724]" />
                      <span>{isAr ? 'محفظة الذهب' : 'Gold Portfolio'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu('none');
                        authService.logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="gpl-gold3d-btn px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{isAr ? 'دخول' : 'Sign In'}</span>
            </button>
          )}

          {onOpenAllSections && (
            <button
              type="button"
              onClick={onOpenAllSections}
              aria-label={isAr ? 'كل الأقسام' : 'All Sections'}
              className="gpl-crystal-pill xl:hidden w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4 text-[#18181B] dark:text-[#FAF6EC]" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
});

Header.displayName = 'Header';
export default Header;
