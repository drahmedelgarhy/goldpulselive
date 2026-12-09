import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, 
  BarChart2, 
  Coins, 
  LineChart, 
  GraduationCap, 
  Zap, 
  Calculator, 
  ChevronDown,
  Menu,
  X,
  Compass,
  Users,
  MessageCircle,
  Share2,
  ArrowLeft,
  Newspaper,
  ChevronLeft,
  User,
  LayoutDashboard,
  LogOut,
  Bell,
  Crown,
  LogIn,
  UserPlus,
  Sun,
  Moon
} from 'lucide-react';
import { PricesDropdownMenu } from './prices/PricesDropdownMenu';
import { DetailedMarketAsset } from '../data/marketsData';
import { adminService, MenuItem } from '../services/adminService';
import { authService } from '../services/authService';
import { UserAvatar } from './UserAvatar';
import { NEWS_SUBCATEGORIES } from '../data/newsCategories';
import { renderIcon } from '../utils/iconMap';
import { Language } from '../types';
import { useLanguage } from '../providers/AppConfigProvider';
import { getLocalizedText } from '../services/i18n';
import { LanguageSelector } from './LanguageSelector';

interface NavbarProps {
  language?: Language;
  onLanguageChange?: (lang: Language) => void;
  theme?: 'dark' | 'light';
  onThemeToggle?: () => void;
  activeTab: string;
  onTabChange: (tabId: string, slug?: string) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenSearch?: () => void;
  marketAssets?: DetailedMarketAsset[];
  onSelectAsset?: (assetId: string) => void;
  recentlyVisitedIds?: string[];
  sessionUser?: any;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  language: propLanguage,
  onLanguageChange,
  theme,
  onThemeToggle,
  activeTab,
  onTabChange,
  onOpenAuth,
  onOpenSearch = () => {},
  marketAssets = [],
  onSelectAsset = () => {},
  recentlyVisitedIds = [],
  sessionUser,
  onLogout,
}) => {
  const { language: contextLang, setLanguage, t } = useLanguage();
  const currentLang = propLanguage || contextLang;
  const isAr = currentLang === 'ar';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileNewsExpanded, setMobileNewsExpanded] = useState(false);
  const [pricesMegaOpen, setPricesMegaOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);
  const [hoveredExploreItem, setHoveredExploreItem] = useState<string>('news');
  const [publishedMenus, setPublishedMenus] = useState<MenuItem[]>(() => adminService.getPublishedMenus());
  const [authUpdated, setAuthUpdated] = useState(0);

  const currentUser = sessionUser || authService.getCurrentUser();
  const exploreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubAdmin = adminService.subscribe(() => {
      setPublishedMenus(adminService.getPublishedMenus());
    });
    const unsubAuth = authService.subscribe(() => {
      setAuthUpdated((prev) => prev + 1);
    });
    return () => {
      unsubAdmin();
      unsubAuth();
    };
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exploreRef.current && !exploreRef.current.contains(event.target as Node)) {
        setExploreDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Filter published menus for Header, Explore, and Mobile
  // EXCLUDE standalone news item from top-level header row to eliminate duplication
  const headerItems = (publishedMenus || [])
    .filter((m) => m && (m.menuLocation === 'header' || m.showInHeader) && !m.isHidden && !m.isDisabled)
    .filter((m) => m && m.id !== 'm_hdr_news' && m.url !== '/news' && m.url !== 'news')
    .sort((a, b) => a.order - b.order);

  const exploreItems = (publishedMenus || [])
    .filter((m) => m && m.menuLocation === 'explore_dropdown' && !m.isHidden && !m.isDisabled)
    .sort((a, b) => a.order - b.order);

  const mobileItems = (publishedMenus || [])
    .filter((m) => m && (m.menuLocation === 'mobile' || m.showInMobile) && !m.isHidden && !m.isDisabled)
    .sort((a, b) => a.order - b.order);

  const isExploreActive = activeTab === 'news' || exploreItems.some((item) => {
    const clean = item.url.replace(/^\//, '');
    return clean === activeTab || (clean === 'gold-prices/egypt' && activeTab === 'egypt-gold') || (clean === 'silver-prices/egypt' && activeTab === 'egypt-silver');
  });

  const handleMenuItemClick = (item: MenuItem) => {
    if (item.target === '_blank' || item.linkType === 'external' || item.url.startsWith('http')) {
      window.open(item.url, '_blank');
    } else if (item.url.startsWith('#')) {
      const el = document.querySelector(item.url);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      const clean = item.url.replace(/^\//, '');
      let tab = clean || 'home';
      if (clean === 'gold-prices/egypt') tab = 'egypt-gold';
      if (clean === 'silver-prices/egypt') tab = 'egypt-silver';
      onTabChange(tab);
    }
    setMobileMenuOpen(false);
    setPricesMegaOpen(false);
    setExploreDropdownOpen(false);
  };

  const handleNavClick = (id: string, slug?: string) => {
    onTabChange(id, slug);
    setMobileMenuOpen(false);
    setPricesMegaOpen(false);
    setExploreDropdownOpen(false);
  };

  // Unified executive Header now owns all Desktop & Mobile navigation (Reference 01 & 02)
  return null;

  return (
    <nav className="bg-[#0A0A0D]/95 backdrop-blur-md border-b border-white/10 sticky top-16 z-40 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Desktop Navbar */}
        <div className="hidden lg:flex items-center justify-between h-13">
          <div className="flex items-center space-x-1 space-x-reverse overflow-x-visible py-1">
            
            {/* Render Dynamic Header Items from Menu Manager */}
            {headerItems.map((item) => {
              const cleanUrl = item.url.replace(/^\//, '');
              const isPrices = item.url === '/prices' || cleanUrl === 'prices';
              const isActive = activeTab === cleanUrl || (cleanUrl === 'gold-prices/egypt' && activeTab === 'egypt-gold') || (cleanUrl === '' && activeTab === 'home');

              if (isPrices) {
                return (
                  <PricesDropdownMenu
                    key={item.id}
                    isOpen={pricesMegaOpen}
                    onToggle={(open) => setPricesMegaOpen(open !== undefined ? open : !pricesMegaOpen)}
                    onNavigateSection={(sectionId) => {
                      if (sectionId === 'egypt-gold') {
                        handleNavClick('egypt-gold');
                      } else if (sectionId === 'egypt-silver') {
                        handleNavClick('egypt-silver');
                      } else if (sectionId === 'worldwide') {
                        handleNavClick('prices', 'worldwide');
                      } else if (sectionId === 'crypto' || sectionId === 'cryptocurrencies') {
                        handleNavClick('prices', 'crypto');
                      } else if (sectionId === 'stocks') {
                        handleNavClick('prices', 'stocks');
                      }
                    }}
                    onOpenQuickSearch={() => {
                      onOpenSearch();
                      setPricesMegaOpen(false);
                    }}
                    activeSection={activeTab}
                  />
                );
              }

              return (
                <button
                  key={item.id}
                  onClick={() => handleMenuItemClick(item)}
                  className={`relative flex items-center gap-1.5 whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'goldprice-pill-active px-3.5 py-1.5 rounded-full text-xs font-black shadow-md'
                      : 'text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-[#17171D] px-3 py-1.5 rounded-xl text-xs font-bold'
                  }`}
                >
                  <span className={isActive ? 'text-[#050506]' : 'text-[#D4D7DE]'}>
                    {renderIcon(item.icon, 'w-3.5 h-3.5')}
                  </span>
                  <span>{getLocalizedText(item, 'title', currentLang)}</span>
                </button>
              );
            })}

            {/* Premium Explore Dropdown with Full News Mega Dropdown */}
            {exploreItems.length > 0 && (
              <div ref={exploreRef} className="relative">
                <button
                  onClick={() => setExploreDropdownOpen(!exploreDropdownOpen)}
                  onMouseEnter={() => setExploreDropdownOpen(true)}
                  className={`relative flex items-center gap-1.5 px-3 py-2 text-xs font-black rounded-xl whitespace-nowrap transition-all duration-200 cursor-pointer border ${
                    isExploreActive || exploreDropdownOpen
                      ? 'text-[#050506] bg-[#C9A24B] border-[#C9A24B] shadow-md font-black'
                      : 'text-[#F5F6F8] bg-[#111115] border-white/10 hover:border-[#C9A24B]/45'
                  }`}
                >
                  <Compass className={`w-4 h-4 ${isExploreActive || exploreDropdownOpen ? 'text-[#050506]' : 'text-[#D4D7DE]'}`} />
                  <span>{t('explore')}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${exploreDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Explore Mega Hover Dropdown Container */}
                {exploreDropdownOpen && (
                  <div 
                    onMouseLeave={() => setExploreDropdownOpen(false)}
                    className="absolute right-0 mt-1 w-[820px] bg-[#0A0A0D] rounded-3xl shadow-2xl border border-white/10 p-4 z-50 animate-fadeIn grid grid-cols-12 gap-4"
                  >
                    
                    {/* Right Column: Explore Feature Items */}
                    <div className="col-span-4 border-l border-white/10 pl-3 space-y-1">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 px-1">
                        <span className="text-[11px] font-black text-[#D4D7DE] flex items-center gap-1">
                          <Compass className="w-3.5 h-3.5" />
                          {t('exploreSections')}
                        </span>
                        <span className="text-[10px] text-[#8A8F99] font-bold">Core</span>
                      </div>

                      {exploreItems.map((item) => {
                        const clean = item.url.replace(/^\//, '');
                        const isNewsItem = clean === 'news';
                        const isHovered = hoveredExploreItem === (isNewsItem ? 'news' : clean);
                        const isItemActive = activeTab === clean;

                        return (
                          <button
                            key={item.id}
                            onClick={() => handleMenuItemClick(item)}
                            onMouseEnter={() => setHoveredExploreItem(isNewsItem ? 'news' : clean)}
                            className={`w-full text-right p-2.5 rounded-2xl transition-all flex items-start gap-2.5 cursor-pointer group ${
                              isHovered || isItemActive
                                ? 'bg-[#17171D] border border-[#C9A24B]/45 text-[#F5F6F8]'
                                : 'hover:bg-[#111115] border border-transparent text-[#D4D7DE]'
                            }`}
                          >
                            <div className={`p-2 rounded-xl shrink-0 transition-colors ${
                              isHovered || isItemActive 
                                ? 'bg-[#C9A24B] text-[#050506]' 
                                : 'bg-[#17171D] text-[#D4D7DE] group-hover:bg-[#C9A24B] group-hover:text-[#050506]'
                            }`}>
                              {renderIcon(item.icon, 'w-4 h-4')}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-black line-clamp-1">
                                  {getLocalizedText(item, 'title', currentLang)}
                                </span>
                              </div>
                              {item.description && (
                                <p className="text-[10px] text-[#8A8F99] line-clamp-1 mt-0.5">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Left Column: Dynamic Mega Subpanel (News Categories Grid by default) */}
                    <div className="col-span-8 flex flex-col justify-between pl-1">
                      {hoveredExploreItem === 'news' ? (
                        <div className="space-y-3">
                          {/* News Mega Dropdown Header */}
                          <div className="flex items-center justify-between pb-2 border-b border-white/10">
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 rounded-xl bg-[#17171D] border border-white/10 text-[#D4D7DE]">
                                <Newspaper className="w-4 h-4" />
                              </div>
                              <div>
                                <h3 className="text-xs font-black text-[#F5F6F8]">
                                  {t('allNewsSections')}
                                </h3>
                                <p className="text-[10px] text-[#8A8F99]">
                                  {t('news')} ({NEWS_SUBCATEGORIES.length}):
                                </p>
                              </div>
                            </div>

                            <button
                              onClick={() => handleNavClick('news')}
                              className="px-2.5 py-1 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-[11px] transition flex items-center gap-1 cursor-pointer shadow-sm shrink-0"
                            >
                              <span>{t('mainNewsPage')}</span>
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Complete 3-Column News Subcategories Grid */}
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            {/* Option 1: All News */}
                            <button
                              onClick={() => handleNavClick('news')}
                              className="p-2 rounded-xl bg-[#17171D] border border-[#C9A24B]/35 hover:bg-[#C9A24B] hover:text-[#050506] text-right transition flex items-center gap-2 cursor-pointer group"
                            >
                              <div className="p-1 rounded-lg bg-[#C9A24B] text-[#050506] font-black group-hover:bg-[#050506] group-hover:text-[#F5F6F8]">
                                <Newspaper className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[11px] font-black line-clamp-1">{t('allNews')}</span>
                            </button>

                            {/* All 19 Subcategories from NEWS_SUBCATEGORIES */}
                            {NEWS_SUBCATEGORIES.map((cat) => (
                              <button
                                key={cat.id}
                                onClick={() => handleNavClick('news', cat.slug)}
                                className="p-2 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/45 hover:bg-[#17171D] text-right transition flex items-center gap-2 cursor-pointer group"
                              >
                                <span className="p-1 rounded-lg bg-[#17171D] text-[#D4D7DE] group-hover:bg-[#C9A24B] group-hover:text-[#050506] transition shrink-0">
                                  {renderIcon(cat.iconName, 'w-3.5 h-3.5')}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[11px] font-bold text-[#D4D7DE] group-hover:text-[#F5F6F8] transition line-clamp-1 block">
                                    {getLocalizedText(cat, 'name', currentLang)}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="p-6 rounded-2xl bg-[#111115] border border-white/10 flex flex-col items-center justify-center text-center space-y-3 h-full">
                          <Compass className="w-10 h-10 text-[#D4D7DE]" />
                          <h4 className="text-sm font-black text-[#F5F6F8]">
                            {t('exploreMore')}
                          </h4>
                          <p className="text-xs text-[#8A8F99] max-w-sm">
                            {t('appTagline')}
                          </p>
                          <button
                            onClick={() => {
                              const target = exploreItems.find((m) => m.url.includes(hoveredExploreItem));
                              if (target) handleMenuItemClick(target);
                              else handleNavClick(hoveredExploreItem);
                            }}
                            className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#DFBE6F] transition cursor-pointer shadow-md flex items-center gap-1.5"
                          >
                            <span>{t('openToolNow')}</span>
                            <ArrowLeft className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                  </div>
                )}
              </div>
            )}

          </div>
        </div>

        {/* Mobile Navbar Header Bar */}
        <div className="lg:hidden flex items-center justify-between h-12">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-[#D4D7DE] hover:bg-[#17171D] flex items-center gap-2 font-bold text-xs cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5 text-[#F5F6F8]" /> : <Menu className="w-5 h-5 text-[#D4D7DE]" />}
            <span>{t('platformMenu')}</span>
          </button>
        </div>

        {/* Mobile Menu Overlay Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-white/10 space-y-4 animate-fadeIn max-h-[85vh] overflow-y-auto px-1">
            
            {/* 1. Account & Auth Section on Mobile */}
            <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-3">
              {currentUser ? (
                /* Logged In User State */
                <div className="space-y-3">
                  <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                    <UserAvatar
                      user={currentUser}
                      className="w-11 h-11 rounded-xl border-2 border-[#C9A24B] shadow-sm"
                      textClassName="text-sm font-black text-[#F5F6F8]"
                    />
                    <div className={`flex-1 min-w-0 ${isAr ? 'text-right' : 'text-left'}`}>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-black text-[#F5F6F8] truncate">{currentUser.fullName}</span>
                        <span className="px-2 py-0.5 rounded bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-extrabold shrink-0">
                          {currentUser.membershipPlan && !/^(super[\s_-]*admin|admin)$/i.test(currentUser.membershipPlan.trim())
                            ? currentUser.membershipPlan
                            : isAr
                              ? 'عضو'
                              : 'Member'}
                        </span>
                      </div>
                      <span className="text-xs text-[#8A8F99] truncate block font-mono">{currentUser.email}</span>
                      <span className="text-[10px] text-[#D4D7DE] font-bold block mt-0.5">
                        {isAr ? 'رصيد التوكنز:' : 'Token Balance:'}{' '}
                        <span className="font-mono font-black text-[#F5F6F8]">{currentUser.aiTokensBalance ?? 5}</span>
                      </span>
                    </div>
                  </div>

                  {/* Grid of User Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => { setMobileMenuOpen(false); onTabChange('dashboard', 'profile'); }}
                      className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10 text-xs font-bold text-[#F5F6F8] hover:border-[#C9A24B]/50 transition flex items-center gap-2 cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#D4D7DE]" />
                      <span>{isAr ? 'الملف الشخصي' : 'Profile'}</span>
                    </button>

                    <button
                      onClick={() => { setMobileMenuOpen(false); onTabChange('dashboard'); }}
                      className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10 text-xs font-bold text-[#F5F6F8] hover:border-[#C9A24B]/50 transition flex items-center gap-2 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#D4D7DE]" />
                      <span>{isAr ? 'لوحة التحكم' : 'Dashboard'}</span>
                    </button>

                    <button
                      onClick={() => { setMobileMenuOpen(false); onTabChange('buy-tokens'); }}
                      className="p-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black transition flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isAr ? 'شراء التوكنز' : 'Buy Tokens'}</span>
                    </button>

                    <button
                      onClick={() => { setMobileMenuOpen(false); onTabChange('dashboard', 'notifications'); }}
                      className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10 text-xs font-bold text-[#F5F6F8] hover:border-[#C9A24B]/50 transition flex items-center gap-2 cursor-pointer"
                    >
                      <Bell className="w-4 h-4 text-[#D4D7DE]" />
                      <span>{isAr ? 'الإشعارات' : 'Notifications'}</span>
                    </button>
                  </div>

                  {/* Logout Button */}
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (onLogout) onLogout();
                      else authService.logout();
                      window.location.reload();
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#17171D] border border-white/15 text-[#D4D7DE] hover:bg-[#1E1E26] hover:text-[#F5F6F8] font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </div>
              ) : (
                /* Guest User State */
                <div className="space-y-3">
                  <div className={isAr ? 'text-right' : 'text-left'}>
                    <span className="text-xs font-black text-[#F5F6F8] block">
                      {isAr ? 'مرحباً بك في GoldPulse Live' : 'Welcome to GoldPulse Live'}
                    </span>
                    <span className="text-[11px] text-[#8A8F99] block">
                      {isAr
                        ? 'قم بتسجيل الدخول للاستفادة الكاملة من إشارات التداول والتحليل'
                        : 'Sign in for full access to live trading signals & chart analysis'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => { setMobileMenuOpen(false); onOpenAuth('login'); }}
                      className="py-2.5 px-3 rounded-xl bg-[#17171D] border border-white/10 text-[#F5F6F8] font-black text-xs hover:bg-[#C9A24B] hover:text-[#050506] transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 text-[#D4D7DE]" />
                      <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
                    </button>

                    <button
                      onClick={() => { setMobileMenuOpen(false); onOpenAuth('register'); }}
                      className="py-2.5 px-3 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#DFBE6F] transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isAr ? 'إنشاء حساب' : 'Create Account'}</span>
                    </button>
                  </div>

                  <button
                    onClick={() => { setMobileMenuOpen(false); onTabChange('buy-tokens'); }}
                    className="w-full py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Coins className="w-4 h-4" />
                    <span>{isAr ? 'شراء التوكنز' : 'Buy Tokens'}</span>
                  </button>
                </div>
              )}
            </div>
            
            {/* Main Mobile Items Group */}
            <div className="space-y-1">
              <span className="text-[10px] font-black text-[#8A8F99] uppercase tracking-wider block px-2 mb-1">
                {t('mainSections')}
              </span>
              {mobileItems.map((item) => {
                const clean = item.url.replace(/^\//, '');
                const isActive = activeTab === clean || (clean === 'gold-prices/egypt' && activeTab === 'egypt-gold');
                return (
                  <button
                    key={item.id}
                    onClick={() => handleMenuItemClick(item)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl font-bold text-xs transition cursor-pointer ${
                      isActive
                        ? 'bg-[#C9A24B] text-[#050506] font-black'
                        : 'bg-[#111115] text-[#D4D7DE]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {renderIcon(item.icon, `w-4 h-4 ${isActive ? 'text-[#050506]' : 'text-[#D4D7DE]'}`)}
                      <span>{getLocalizedText(item, 'title', currentLang)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Explore Items Group with Expandable News Subcategories in Mobile */}
            {exploreItems.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-white/10">
                <span className="text-[10px] font-black text-[#D4D7DE] uppercase tracking-wider block px-2 mb-1">
                  {t('exploreMore')}
                </span>

                {/* News Accordion in Mobile Explore */}
                <div className="rounded-2xl bg-[#111115] border border-white/10 overflow-hidden">
                  <div className="flex items-center justify-between p-3">
                    <button
                      onClick={() => handleNavClick('news')}
                      className="flex items-center gap-3 font-bold text-xs text-[#F5F6F8] hover:text-[#D4D7DE]"
                    >
                      <Newspaper className="w-4 h-4 text-[#D4D7DE]" />
                      <span>{t('allNewsAndAnalysis')}</span>
                    </button>
                    <button
                      onClick={() => setMobileNewsExpanded(!mobileNewsExpanded)}
                      className="p-1 rounded-lg bg-[#17171D] text-[#D4D7DE]"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${mobileNewsExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {mobileNewsExpanded && (
                    <div className="p-2 pt-0 space-y-1 border-t border-white/10 bg-[#0A0A0D]">
                      <button
                        onClick={() => handleNavClick('news')}
                        className="w-full text-right p-2 rounded-xl text-xs font-black text-[#F5F6F8] hover:bg-[#17171D] flex items-center justify-between"
                      >
                        <span>{t('allNews')}</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <div className="grid grid-cols-2 gap-1 pt-1">
                        {NEWS_SUBCATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            onClick={() => handleNavClick('news', cat.slug)}
                            className="p-2 rounded-xl text-[11px] font-bold text-[#D4D7DE] hover:text-[#F5F6F8] bg-[#111115] text-right flex items-center gap-1.5"
                          >
                            <span className="text-[#D4D7DE]">
                              {renderIcon(cat.iconName, 'w-3 h-3')}
                            </span>
                            <span className="line-clamp-1">{getLocalizedText(cat, 'name', currentLang)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {exploreItems
                  .filter((m) => m.url !== '/news' && m.url !== 'news')
                  .map((item) => {
                    const clean = item.url.replace(/^\//, '');
                    const isActive = activeTab === clean;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleMenuItemClick(item)}
                        className={`w-full flex items-center justify-between p-3 rounded-2xl font-bold text-xs transition cursor-pointer ${
                          isActive
                            ? 'bg-[#C9A24B] text-[#050506] font-black'
                            : 'bg-[#111115] text-[#D4D7DE]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {renderIcon(item.icon, `w-4 h-4 ${isActive ? 'text-[#050506]' : 'text-[#D4D7DE]'}`)}
                          <span>{getLocalizedText(item, 'title', currentLang)}</span>
                        </div>
                      </button>
                    );
                  })}
               </div>
            )}

            {/* Mobile Menu Language & Theme Preferences */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 px-1">
              <LanguageSelector 
                currentLanguage={currentLang} 
                onLanguageChange={onLanguageChange} 
              />
              {onThemeToggle && (
                <button
                  onClick={onThemeToggle}
                  type="button"
                  aria-label="تبديل المظهر / Toggle Theme"
                  className="p-2 rounded-xl bg-[#111115] border border-white/10 text-[#D4D7DE] transition cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#D4D7DE]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#D4D7DE]" />
                  )}
                </button>
              )}
            </div>

          </div>
        )}

      </div>
    </nav>
  );
};
