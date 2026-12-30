import React, { useState, useRef, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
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
  BookOpen,
  Scale,
  ArrowLeftRight,
  CheckCheck,
  TrendingUp,
  Smartphone,
  Crown,
} from 'lucide-react';
import { Language, ThemeMode } from '../types';
import { APP_CONFIG } from '../config/appConfig';
import { AppStoreBadge, GooglePlayBadge } from './common/StoreBadges';
import { aiVisibilityAnalytics } from '../services/aiVisibilityAnalyticsService';
import { buildLocalizedPath, switchLocaleUrl } from '../utils/localeUrl';
import { authService } from '../services/authService';
import { systemNotificationService, AppNotification } from '../services/systemNotificationService';
import { notificationHubClient as notificationHubApi } from '../services/notificationHubClient';
import { GoldPriceLogo } from './brand/GoldPriceLogo';
import { UserAvatar } from './UserAvatar';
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
  const [openMenu, setOpenMenu] = useState<'none' | 'gold' | 'more' | 'app' | 'user' | 'notifs'>('none');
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
  const isAdmin =
    import.meta.env.VITE_STORE_CHANNEL !== 'appstore' &&
    Boolean(sessionUser && authService.isAdminUser(sessionUser));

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
  const isMoreActive = ['tools', 'news', 'library', 'al-sagha', 'forex', 'crypto-hub', 'portfolio', 'watchlist'].includes(activeTab);

  const navPillClass = (active: boolean) =>
    `relative inline-flex items-center gap-1 px-2.5 py-2 text-[12.5px] xl:text-[13px] font-bold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer no-underline ${
      active
        ? isLight
          ? 'text-[#131722] after:content-[""] after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:bg-[#131722] after:rounded-full'
          : 'text-[#F8FAFC] after:content-[""] after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:bg-[#CBD5E1] after:rounded-full'
        : isLight
          ? 'text-[#525866] hover:text-[#131722] hover:bg-[#F1F5F9] rounded-lg'
          : 'text-[#8C93A4] hover:text-[#F8FAFC] hover:bg-[#1E222D] rounded-lg'
    }`;

  const dropdownSurface = isLight
    ? 'bg-white border border-[#E0E3EB] text-[#131722] shadow-[0_16px_40px_-8px_rgba(15,23,42,0.16)]'
    : 'bg-[#131722] border border-[#2A2E39] shadow-[0_20px_50px_rgba(0,0,0,0.72)] text-[#F1F4F9]';

  return (
    <header
      ref={headerRef}
      data-site-floating-header="true"
      className={`sticky top-0 z-40 w-full border-b backdrop-blur-md transition-colors ${
        isLight
          ? 'bg-white/96 border-[#E0E3EB]'
          : 'bg-[#131722]/96 border-[#2A2E39]'
      }`}
    >
      <div className="max-w-[1400px] w-full min-w-0 box-border mx-auto h-14 sm:h-[60px] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2">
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
          className="hidden xl:flex flex-1 items-center justify-center gap-0.5 2xl:gap-1 min-w-0 px-1"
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
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'gold' ? 'none' : 'gold')}
              className={navPillClass(isGoldActive || openMenu === 'gold')}
            >
              <span>{isAr ? 'أسعار الذهب' : 'Gold Prices'}</span>
              <ChevronDown className={`w-3.5 h-3.5 opacity-75 transition-transform ${openMenu === 'gold' ? 'rotate-180' : ''}`} />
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
                        <Icon className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />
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
            <span>{isAr ? 'البيتكوين' : 'Bitcoin'}</span>
          </a>

          <a
            href={buildLocalizedPath('/portfolio', language)}
            onClick={(e) => {
              e.preventDefault();
              navigate('portfolio');
            }}
            className={navPillClass(activeTab === 'portfolio')}
          >
            <span>{isAr ? 'المحفظة' : 'Portfolio'}</span>
          </a>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'more' ? 'none' : 'more')}
              className={navPillClass(isMoreActive || openMenu === 'more')}
            >
              <span>{isAr ? 'الأدوات' : 'Tools'}</span>
              <ChevronDown className={`w-3.5 h-3.5 opacity-75 transition-transform ${openMenu === 'more' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'more' && (
              <div
                className={`absolute top-full mt-3 ${
                  isAr ? 'left-0' : 'right-0'
                } w-[300px] max-w-[92vw] max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-3xl p-2.5 z-50 ${dropdownSurface}`}
              >
                {[
                  { icon: Calculator, ar: 'حاسبات الذهب والمصنعية والزكاة', en: 'Gold & Zakat Calculators', tab: 'tools' },
                  { icon: Wallet, ar: 'محفظة الذهب الحية', en: 'Live Gold Portfolio', tab: 'portfolio' },
                  { icon: Newspaper, ar: 'أخبار وتحليلات سوق الذهب', en: 'Gold Market News', tab: 'news' },
                  { icon: BookOpen, ar: 'موسوعة نبض الذهب المعرفية', en: 'Knowledge Encyclopedia', tab: 'library' },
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
                      <Icon className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
                      <span>{isAr ? item.ar : item.en}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Utilities + TradingView Gold Primary CTA */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('gp:open-adfree-modal'))}
            aria-label={isAr ? 'إزالة الإعلانات نهائياً - نبض الذهب بلس' : 'Remove Ads - GoldPulse Plus'}
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg border border-[#D4AF37]/55 bg-gradient-to-l from-[#FFF8E1] to-[#FFFDF5] dark:from-[#262012] dark:to-[#1E222D] hover:border-[#D4AF37] text-[11px] sm:text-xs font-extrabold text-[#7A580A] dark:text-[#F1CF66] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-all shadow-xs"
          >
            <Crown className="w-3.5 h-3.5 shrink-0 text-[#B5891E] dark:text-[#F1CF66]" />
            <span className="hidden sm:inline">{isAr ? 'بدون إعلانات' : 'Ad-Free'}</span>
            <span className="sm:hidden">{isAr ? 'بلس' : 'Plus'}</span>
          </button>

          {!Capacitor.isNativePlatform() && (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'app' ? 'none' : 'app')}
                aria-label={isAr ? 'تحميل تطبيق نبض الذهب مباشر' : 'Download GoldPulse Live App'}
                className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg border border-[#D4AF37]/45 bg-[#FFFDF5] dark:bg-[#1E222D] hover:bg-[#FBF2D5] dark:hover:bg-[#252A37] text-[11px] sm:text-xs font-extrabold text-[#7A580A] dark:text-[#F1CF66] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0 text-[#089981]" />
                <span>{isAr ? 'التطبيق' : 'Get App'}</span>
              </button>

              {openMenu === 'app' && (
                <div
                  className={`fixed inset-x-3 top-[4.5rem] sm:absolute sm:inset-x-auto sm:top-full sm:mt-3 ${
                    isAr ? 'sm:left-0' : 'sm:right-0'
                  } sm:w-[290px] rounded-3xl p-3.5 z-50 space-y-2.5 ${dropdownSurface}`}
                >
                  <div className="pb-2 border-b border-black/5 dark:border-white/10">
                    <div className="text-xs font-black text-[#131722] dark:text-[#F8FAFC]">
                      {isAr ? 'حمّل تطبيق نبض الذهب مباشر الرسمي' : 'Download Official GoldPulse Live App'}
                    </div>
                    <div className="text-[11px] text-[#66635C] dark:text-[#94A3B8] mt-0.5">
                      {isAr
                        ? 'متاح الآن مجاناً للآيفون والآيباد والأندرويد'
                        : 'Free on Apple App Store & Google Play'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <AppStoreBadge
                      href={APP_CONFIG.APPLE_APP_STORE_URL}
                      onClick={() => {
                        setOpenMenu('none');
                        aiVisibilityAnalytics.trackStoreClick('app_store', APP_CONFIG.APPLE_APP_STORE_URL, 'header_app_menu');
                      }}
                      className="w-full justify-center !py-2.5"
                    />
                    <GooglePlayBadge
                      href={APP_CONFIG.GOOGLE_PLAY_URL}
                      onClick={() => {
                        setOpenMenu('none');
                        aiVisibilityAnalytics.trackStoreClick('google_play', APP_CONFIG.GOOGLE_PLAY_URL, 'header_app_menu');
                      }}
                      className="w-full justify-center !py-2.5"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu('none');
                      window.history.pushState(null, '', buildLocalizedPath('/app', language));
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }}
                    className="w-full text-center pt-1 text-[11.5px] font-extrabold text-[#9A6B0E] dark:text-[#F1CF66] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    {isAr ? 'عرض مميزات التطبيق والودجت ←' : 'View App Features & Widgets →'}
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={isAr ? 'بحث' : 'Search'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] hover:bg-[#F0F3FA] dark:hover:bg-[#252A37] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#131722] dark:text-[#D1D4DC]" />
          </button>

          <button
            type="button"
            onClick={handleToggleLanguage}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8FAFC] dark:bg-[#1E222D] hover:bg-[#F1F5F9] dark:hover:bg-[#252A37] text-[11px] sm:text-xs font-bold text-[#334155] dark:text-[#CBD5E1] cursor-pointer shrink-0 transition-colors"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>

          <div className="shrink-0">
            <ThemeSwitcher variant="compact" iconOnly align={isAr ? 'left' : 'right'} />
          </div>

          {sessionUser ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'notifs' ? 'none' : 'notifs')}
                  aria-label={isAr ? 'الإشعارات' : 'Notifications'}
                  className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] hover:bg-[#F0F3FA] dark:hover:bg-[#252A37] inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Bell className="w-4 h-4 text-[#131722] dark:text-[#D1D4DC]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F23645] text-white text-[10px] font-black flex items-center justify-center">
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
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] hover:underline cursor-pointer"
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
                              if (link.startsWith('/news')) navigate('news');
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
                  className="tv-btn-gold hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11.5px] font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'لوحة الإدارة' : 'Admin'}</span>
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'user' ? 'none' : 'user')}
                  className="inline-flex items-center gap-1.5 p-1 pe-2 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] hover:bg-[#F0F3FA] dark:hover:bg-[#252A37] cursor-pointer transition-colors"
                >
                  <UserAvatar user={sessionUser} className="w-7 h-7 rounded-md" />
                  <ChevronDown className="w-3.5 h-3.5 text-[#787B86] hidden sm:block" />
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
                      <LayoutDashboard className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
                      <span>{isAr ? 'لوحة تحكم العضو' : 'Member Dashboard'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('portfolio')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/80 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Wallet className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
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
              className="tv-btn-gold px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{isAr ? 'دخول' : 'Sign In'}</span>
            </button>
          )}

          {onOpenAllSections && (
            <button
              type="button"
              onClick={onOpenAllSections}
              aria-label={isAr ? 'كل الأقسام' : 'All Sections'}
              className="xl:hidden w-8 h-8 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4 text-[#131722] dark:text-[#F1F4F9]" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
});

Header.displayName = 'Header';
export default Header;
