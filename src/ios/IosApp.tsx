import React, { Component, useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Bell, Briefcase, Calculator, Crown, MoreHorizontal, Plus, RefreshCw, TrendingUp } from 'lucide-react';
import {
  fetchBtcSpot,
  fetchCountryGold,
  fetchEgyptLocal,
  fetchGoldHistory,
  fetchMetals,
  reportIosDiagnostic,
} from './api';
import { getIosCountry } from './countries';
import { getIosIdToken, subscribeIosAuth } from './firebaseIos';
import { IosAdFreePaywallModal } from './components/IosAdFreePaywallModal';
import { PortfolioRewardedGateModal } from './components/PortfolioRewardedGateModal';
import {
  authenticateBiometric,
  checkBiometry,
  getExternalMobileShellAdapter,
  getIosAdFreeCached,
  getMobileStickyBannerHeight,
  iosLogScreen,
  iosNotifyOnboardingComplete,
  iosNotifyTabSwitch,
  iosSetAnalyticsUser,
  iosSyncStickyBannerForTab,
  isNativeIos,
  preloadPortfolioRewardedGate,
  refreshIosEntitlements,
  setIosAdEnvironment,
  shouldBypassPortfolioRewardedGate,
  subscribeIosAdFree,
  subscribeMobileStickyBannerHeight,
  syncWidgetPrices,
  syncWidgetSelection,
  triggerHaptic,
} from './native/bridges';
import { AlertsScreen } from './screens/AlertsScreen';
import { CalculatorsScreen } from './screens/CalculatorsScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { PortfolioScreen } from './screens/PortfolioScreen';
import { PricesScreen } from './screens/PricesScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { iosStore } from './store';
import type {
  CountryGoldSnapshot,
  EgyptLocalSnapshot,
  HistoryPoint,
  IosAuthUser,
  IosLang,
  IosTab,
  IosTheme,
  KaratKey,
  LocalPortfolioItem,
  MetalsSnapshot,
} from './types';

class IosErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected issue' };
  }

  componentDidCatch(error: Error) {
    reportIosDiagnostic('ios_root_boundary', error?.message || 'root_boundary_error');
  }

  render() {
    if (this.state.hasError) {
      const ar = iosStore.getLang() !== 'en';
      return (
        <div
          dir={ar ? 'rtl' : 'ltr'}
          className="min-h-[100dvh] flex flex-col items-center justify-center p-6 text-center bg-[#050608] text-white space-y-4"
        >
          <img src="/brand/goldpulselive-emblem.png" alt="GoldPulse Live" className="w-16 h-16 rounded-2xl border border-[#D4AF37]/50" />
          <div className="text-lg font-black">
            {ar ? 'تعذر عرض الصفحة مؤقتاً' : 'Temporarily unable to load view'}
          </div>
          <p className="text-xs text-[#94A3B8] max-w-xs">
            {ar ? 'اضغط إعادة المحاولة لاستئناف متابعة الأسعار مباشرة.' : 'Tap retry to resume live prices.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#A67C1E] text-[#0B0802] text-sm font-black inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{ar ? 'إعادة المحاولة' : 'Retry'}</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function IosShell() {
  const [onboarded, setOnboarded] = useState<boolean>(() => iosStore.isOnboarded());
  const [lang, setLang] = useState<IosLang>(() => iosStore.getLang());
  const [theme, setTheme] = useState<IosTheme>(() => iosStore.getTheme());
  const [countrySlug, setCountrySlug] = useState<string>(() => iosStore.getCountry());
  const [favoriteKarat, setFavoriteKarat] = useState<KaratKey>(() => iosStore.getKarat());
  const [faceIdEnabled, setFaceIdEnabled] = useState<boolean>(() => iosStore.isFaceIdEnabled());
  const [deviceId, setDeviceId] = useState<string | null>(() => iosStore.getDeviceId());
  const [tab, setTab] = useState<IosTab>('prices');
  const [calcInitialMode, setCalcInitialMode] = useState<'gram' | 'bullion' | 'zakat'>('gram');
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [portfolioAddTrigger, setPortfolioAddTrigger] = useState(0);
  const [user, setUser] = useState<IosAuthUser | null>(null);

  const [metals, setMetals] = useState<MetalsSnapshot | null>(() => iosStore.getCachedMetals());
  const [egypt, setEgypt] = useState<EgyptLocalSnapshot | null>(() => iosStore.getCachedEgypt());
  const [countryGold, setCountryGold] = useState<CountryGoldSnapshot | null>(() =>
    iosStore.getCachedCountry(iosStore.getCountry())
  );
  const [btc, setBtc] = useState<{ priceUsd: number; change24h: number } | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  const [portfolioItems, setPortfolioItems] = useState<LocalPortfolioItem[]>(() => iosStore.getPortfolio());
  const [biometryType, setBiometryType] = useState<'faceID' | 'touchID' | 'none'>('none');
  const [portfolioLocked, setPortfolioLocked] = useState<boolean>(() => iosStore.isFaceIdEnabled());
  const [adFree, setAdFree] = useState<boolean>(() => getIosAdFreeCached());
  const [paywallOpen, setPaywallOpen] = useState<boolean>(false);
  const [portfolioGateOpen, setPortfolioGateOpen] = useState<boolean>(false);
  const [portfolioAdUnlocked, setPortfolioAdUnlocked] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage?.getItem('gp_portfolio_unlocked_v1') === '1';
    } catch {
      return false;
    }
  });
  const [stickyBannerHeight, setStickyBannerHeight] = useState<number>(() => getMobileStickyBannerHeight());

  const isAr = lang === 'ar';
  const isDark = theme === 'dark';

  const handleOpenPaywall = useCallback(() => {
    const ext = getExternalMobileShellAdapter();
    if (ext?.onOpenPaywallOverride && ext.onOpenPaywallOverride()) {
      return;
    }
    setPaywallOpen(true);
  }, []);

  useEffect(() => subscribeIosAdFree(setAdFree), []);
  useEffect(() => subscribeMobileStickyBannerHeight(setStickyBannerHeight), []);

  useEffect(() => {
    if (!onboarded) return;
    iosSyncStickyBannerForTab(tab, paywallOpen || countryPickerOpen || portfolioGateOpen);
  }, [onboarded, tab, adFree, paywallOpen, countryPickerOpen, portfolioGateOpen]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = isAr ? 'rtl' : 'ltr';
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    setIosAdEnvironment(theme, isAr);
  }, [lang, theme, isAr]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const useLightText = !onboarded || theme === 'dark';
    const platform = Capacitor.getPlatform();
    if (platform === 'ios') {
      void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
      void StatusBar.setStyle({ style: useLightText ? Style.Dark : Style.Light }).catch(() => {});
    } else {
      void StatusBar.setBackgroundColor({ color: useLightText ? '#050608' : '#F7F6F2' }).catch(() => {});
      void StatusBar.setStyle({ style: useLightText ? Style.Dark : Style.Light }).catch(() => {});
    }
  }, [onboarded, theme]);

  useEffect(() => {
    return subscribeIosAuth((u) => {
      setUser(u);
      void iosSetAnalyticsUser(u?.uid || null);
      void (async () => {
        const tok = u ? await getIosIdToken().catch(() => undefined) : undefined;
        await refreshIosEntitlements(tok);
      })();
    });
  }, []);

  useEffect(() => {
    if (!onboarded) return;
    void iosNotifyOnboardingComplete();
    void refreshIosEntitlements();
  }, [onboarded]);

  useEffect(() => {
    if (!onboarded) return;
    void iosLogScreen(`mobile_${tab}_${countrySlug}`, 'IosShell');
  }, [onboarded, tab, countrySlug]);

  useEffect(() => {
    void checkBiometry().then(setBiometryType);
  }, []);

  // Re-lock portfolio when app goes to background
  useEffect(() => {
    const lockIfEnabled = () => {
      if (faceIdEnabled) setPortfolioLocked(true);
    };
    const onVis = () => {
      if (document.hidden) lockIfEnabled();
    };
    document.addEventListener('visibilitychange', onVis);

    let cleanupApp: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      void import('@capacitor/app').then(({ App }) => {
        const sub1 = App.addListener('appStateChange', ({ isActive }) => {
          if (!isActive) lockIfEnabled();
        });
        const sub2 = App.addListener('appUrlOpen', ({ url }) => {
          try {
            const parsed = new URL(url);
            if (parsed.pathname.includes('prices') || parsed.host === 'prices') {
              const c = parsed.searchParams.get('country');
              if (c) {
                setCountrySlug(c);
                iosStore.setCountry(c);
              }
              setTab('prices');
            } else if (parsed.pathname.includes('alerts') || parsed.host === 'alerts') {
              setTab('alerts');
            }
          } catch {
            // ignore malformed deep link
          }
        });
        cleanupApp = () => {
          void sub1.then((h) => h.remove());
          void sub2.then((h) => h.remove());
        };
      });
    }
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      cleanupApp?.();
    };
  }, [faceIdEnabled]);

  const refreshMarket = useCallback(
    async (slug = countrySlug) => {
      setLoading(true);
      try {
        const [m, btcRes, histRes] = await Promise.all([
          fetchMetals(),
          fetchBtcSpot(),
          fetchGoldHistory('XAU/USD', '1W'),
        ]);
        setMetals(m);
        iosStore.setCachedMetals(m);
        if (btcRes) setBtc(btcRes);
        if (histRes.length > 0) setHistory(histRes);

        if (slug === 'egypt') {
          const eg = await fetchEgyptLocal();
          setEgypt(eg);
          iosStore.setCachedEgypt(eg);
          void syncWidgetPrices({
            country: 'egypt',
            karat: favoriteKarat,
            currency: 'EGP',
            k24: eg.karats.k24.sell,
            k22: eg.karats.k22.sell,
            k21: eg.karats.k21.sell,
            k18: eg.karats.k18.sell,
            k14: eg.karats.k14.sell,
            pound: eg.karats.goldPound.sell,
            xauUsd: m.goldOunceUsd,
            xagUsd: m.silverOunceUsd,
            fxRate: eg.globalReference?.bankUsdEgp || m.currencies?.EGP || 0,
            updatedAt: eg.providerUpdatedAt,
          });
        } else {
          const cg = await fetchCountryGold(slug);
          setCountryGold(cg);
          iosStore.setCachedCountry(slug, cg);
          void syncWidgetPrices({
            country: slug,
            karat: favoriteKarat,
            currency: cg.currency,
            k24: cg.prices.k24,
            k22: cg.prices.k22,
            k21: cg.prices.k21,
            k18: cg.prices.k18,
            k14: cg.prices.k14,
            pound: cg.prices.pound,
            xauUsd: m.goldOunceUsd,
            xagUsd: m.silverOunceUsd,
            fxRate: cg.fxRate || m.currencies?.[cg.currency] || 0,
            updatedAt: cg.updatedAt,
          });
        }
        setOffline(false);
      } catch {
        setOffline(true);
      } finally {
        setLoading(false);
      }
    },
    [countrySlug, favoriteKarat]
  );

  useEffect(() => {
    void refreshMarket(countrySlug);
    const timer = window.setInterval(() => {
      if (!document.hidden) void refreshMarket(countrySlug);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [countrySlug, refreshMarket]);

  const handleSelectCountry = (slug: string) => {
    setCountrySlug(slug);
    iosStore.setCountry(slug);
    setCountryPickerOpen(false);
    const cached = slug === 'egypt' ? null : iosStore.getCachedCountry(slug);
    if (cached) setCountryGold(cached);
    void syncWidgetSelection(slug, favoriteKarat, lang);
  };

  const handleChangeKarat = (k: KaratKey) => {
    setFavoriteKarat(k);
    iosStore.setKarat(k);
    void syncWidgetSelection(countrySlug, k, lang);
  };

  const handleChangeLang = (l: IosLang) => {
    setLang(l);
    iosStore.setLang(l);
    void syncWidgetSelection(countrySlug, favoriteKarat, l);
  };

  const handleChangeTheme = (t: IosTheme) => {
    setTheme(t);
    iosStore.setTheme(t);
  };

  const handleChangeFaceId = (v: boolean) => {
    setFaceIdEnabled(v);
    iosStore.setFaceIdEnabled(v);
    if (!v) setPortfolioLocked(false);
  };

  const handleUnlockPortfolio = async () => {
    const ok = await authenticateBiometric(
      isAr ? 'لفتح محفظة الذهب الخاصة بك بأمان' : 'Unlock your private Gold Portfolio'
    );
    if (ok) {
      setPortfolioLocked(false);
      void triggerHaptic('light');
    }
  };

  const handleSavePortfolio = (items: LocalPortfolioItem[]) => {
    setPortfolioItems(items);
    iosStore.setPortfolio(items);
  };

  const switchTab = (nextTab: IosTab, calcMode?: 'gram' | 'bullion' | 'zakat') => {
    const prevTab = tab;
    if (
      nextTab === 'portfolio' &&
      prevTab !== 'portfolio' &&
      !adFree &&
      !portfolioAdUnlocked &&
      !shouldBypassPortfolioRewardedGate()
    ) {
      void triggerHaptic('light');
      void preloadPortfolioRewardedGate();
      setPortfolioGateOpen(true);
      return;
    }
    if (calcMode) setCalcInitialMode(calcMode);
    setTab(nextTab);
    void iosNotifyTabSwitch(nextTab, prevTab);
    void triggerHaptic('light');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePortfolioGateUnlocked = () => {
    try {
      window.sessionStorage?.setItem('gp_portfolio_unlocked_v1', '1');
    } catch {
      // ignore storage errors
    }
    setPortfolioAdUnlocked(true);
    setPortfolioGateOpen(false);
    setTab('portfolio');
    void triggerHaptic('medium');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!onboarded) {
    return (
      <OnboardingScreen
        lang={lang}
        initialCountry={countrySlug}
        initialKarat={favoriteKarat}
        onComplete={(c, k, l) => {
          iosStore.setCountry(c);
          iosStore.setKarat(k);
          iosStore.setLang(l);
          iosStore.setOnboarded();
          setCountrySlug(c);
          setFavoriteKarat(k);
          setLang(l);
          setOnboarded(true);
          void syncWidgetSelection(c, k, l);
          void triggerHaptic('medium');
        }}
      />
    );
  }

  // Exact Concept 1 Tab Bar Order: الأسعار | المحفظة | الحاسبة | التنبيهات | المزيد
  const navItems: Array<{ id: IosTab; ar: string; en: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'prices', ar: 'الأسعار', en: 'Prices', icon: TrendingUp },
    { id: 'portfolio', ar: 'المحفظة', en: 'Portfolio', icon: Briefcase },
    { id: 'calculators', ar: 'الحاسبة', en: 'Calc', icon: Calculator },
    { id: 'alerts', ar: 'التنبيهات', en: 'Alerts', icon: Bell },
    { id: 'settings', ar: 'المزيد', en: 'More', icon: MoreHorizontal },
  ];

  const countryObj = getIosCountry(countrySlug);

  const headerTitle =
    tab === 'prices'
      ? isAr
        ? 'الأسعار المباشرة'
        : 'Live Gold Prices'
      : tab === 'portfolio'
      ? isAr
        ? 'محفظتي الذهبية'
        : 'My Gold Portfolio'
      : tab === 'calculators'
      ? isAr
        ? 'الحاسبة والزكاة'
        : 'Calculator & Zakat'
      : tab === 'alerts'
      ? isAr
        ? 'تنبيهات الأسعار'
        : 'Price Alerts'
      : isAr
      ? 'الإعدادات والمزيد'
      : 'Settings & More';

  const headerSubtitle =
    tab === 'portfolio'
      ? isAr
        ? `تقييم حي بسوق ${countryObj.nameAr}`
        : `Live valuation · ${countryObj.nameEn}`
      : tab === 'calculators'
      ? isAr
        ? 'المصنعية والسبائك وزكاة الذهب الحية'
        : 'Making fee, bullion & live Zakat'
      : 'GOLDPULSE LIVE';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      style={
        isDark
          ? {
              backgroundImage:
                'radial-gradient(ellipse at 50% 0%, rgba(212,175,55,0.13) 0%, rgba(5,6,8,0) 38%)',
            }
          : undefined
      }
      className="min-h-[100dvh] bg-[#F7F6F2] dark:bg-[#050608] text-[#131722] dark:text-[#F8FAFC] flex flex-col md:flex-row"
    >
      {/* Tablet / iPad Sidebar (>= 768px) */}
      <aside
        style={{
          paddingTop: 'max(20px, calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 10px))',
          paddingBottom: 'max(20px, calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + 10px))',
        }}
        className="hidden md:flex md:w-60 md:flex-col md:shrink-0 md:border-e md:border-[#E5E7EB] dark:md:border-[#D4AF37]/20 bg-white dark:bg-[#0A0C11] px-3.5 justify-between sticky top-0 h-[100dvh]"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <img
              src="/brand/goldpulselive-emblem.png"
              alt="GoldPulse Live"
              className="w-11 h-11 rounded-2xl border border-[#E5B94C]/55 shadow-[0_4px_18px_rgba(212,175,55,0.24)] object-cover"
            />
            <div>
              <div className="text-sm font-black">{isAr ? 'نبض الذهب مباشر' : 'GoldPulse Live'}</div>
              <div className="text-[10.5px] font-bold text-[#9A7418] dark:text-[#D4AF37] flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
                <span>{countryObj.flag} {isAr ? countryObj.nameAr : countryObj.nameEn}</span>
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-extrabold transition ${
                    active
                      ? 'bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] shadow-[0_4px_14px_rgba(212,175,55,0.28)]'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5">
          {!adFree && (
            <button
              type="button"
              onClick={handleOpenPaywall}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black shadow-md"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{isAr ? 'إزالة الإعلانات' : 'Remove Ads'}</span>
            </button>
          )}
          <div className="px-2 text-[10px] text-[#64748B] dark:text-[#7C8494]">
            goldpulselive.com · v1.0.5
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Concept 1 Obsidian OLED Mobile Header */}
        <header
          data-gp-top-chrome="true"
          style={{
            paddingTop: 'max(10px, calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 6px))',
          }}
          className="sticky top-0 z-20 px-4 pb-2.5 bg-[#F7F6F2]/95 dark:bg-[#050608]/95 backdrop-blur-xl border-b border-black/5 dark:border-[#D4AF37]/15 flex items-center justify-between gap-2 md:hidden"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand/goldpulselive-emblem.png"
              alt="GoldPulse Live"
              className="w-10 h-10 rounded-xl border border-[#E5B94C]/55 shadow-[0_4px_16px_rgba(212,175,55,0.22)] shrink-0 object-cover"
            />
            <div className="min-w-0">
              <div className="text-[17px] font-black leading-tight truncate text-[#131722] dark:text-white">
                {headerTitle}
              </div>
              <div className="text-[10px] font-extrabold tracking-wider text-[#9A7418] dark:text-[#D4AF37] flex items-center gap-1.5 mt-0.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981] shrink-0" />
                <span className="truncate">{headerSubtitle}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!adFree && tab !== 'portfolio' && (
              <button
                type="button"
                onClick={handleOpenPaywall}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[10.5px] font-black text-[#85611A] dark:text-[#F5D57A]"
              >
                <Crown className="w-3 h-3" />
                <span>{isAr ? 'بلس' : 'Plus'}</span>
              </button>
            )}

            {tab === 'portfolio' ? (
              <button
                type="button"
                onClick={() => {
                  setPortfolioAddTrigger((n) => n + 1);
                  void triggerHaptic('light');
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black shadow-[0_4px_14px_rgba(212,175,55,0.28)]"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
                <span>{isAr ? 'إضافة ذهب' : 'Add Gold'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (tab !== 'prices') switchTab('prices');
                  setCountryPickerOpen((v) => !v);
                  void triggerHaptic('light');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#10131A] border border-[#E5DEC9] dark:border-[#D4AF37]/35 text-xs font-extrabold text-[#131722] dark:text-[#F5F5F7] shadow-sm"
              >
                <img
                  src={`/assets/flags/${countryObj.iso2}.svg`}
                  alt={countryObj.iso2}
                  className="w-4 h-3 rounded-[2px] object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <span>{isAr ? countryObj.nameAr : countryObj.nameEn}</span>
                <span className="text-[10px] text-[#9A7418] dark:text-[#D4AF37]">▾</span>
              </button>
            )}
          </div>
        </header>

        <main
          style={{
            paddingBottom:
              stickyBannerHeight > 0
                ? `calc(${86 + stickyBannerHeight + 24}px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))`
                : 'calc(82px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))',
          }}
          className="flex-1 w-full max-w-4xl mx-auto px-3.5 pt-3 md:pt-[max(14px,calc(env(safe-area-inset-top,0px)+8px))] md:!pb-8"
        >
          {tab === 'prices' && (
            <PricesScreen
              lang={lang}
              countrySlug={countrySlug}
              favoriteKarat={favoriteKarat}
              metals={metals}
              egypt={egypt}
              countryGold={countryGold}
              btc={btc}
              history={history}
              loading={loading}
              offline={offline}
              pickerOpen={countryPickerOpen}
              onTogglePicker={() => setCountryPickerOpen((v) => !v)}
              onRefresh={() => refreshMarket(countrySlug)}
              onSelectCountry={handleSelectCountry}
              onNavigateTab={switchTab}
            />
          )}
          {tab === 'calculators' && (
            <CalculatorsScreen
              lang={lang}
              countrySlug={countrySlug}
              egypt={egypt}
              countryGold={countryGold}
              initialMode={calcInitialMode}
            />
          )}
          {tab === 'portfolio' && (
            <PortfolioScreen
              lang={lang}
              countrySlug={countrySlug}
              egypt={egypt}
              countryGold={countryGold}
              items={portfolioItems}
              locked={faceIdEnabled && portfolioLocked}
              biometryType={biometryType}
              externalAddTrigger={portfolioAddTrigger}
              onUnlock={handleUnlockPortfolio}
              onLock={() => setPortfolioLocked(true)}
              onSaveItems={handleSavePortfolio}
              onNavigateSettings={() => switchTab('settings')}
            />
          )}
          {tab === 'alerts' && (
            <AlertsScreen
              lang={lang}
              countrySlug={countrySlug}
              egypt={egypt}
              countryGold={countryGold}
              deviceId={deviceId}
              onDeviceRegistered={setDeviceId}
            />
          )}
          {tab === 'settings' && (
            <SettingsScreen
              lang={lang}
              theme={theme}
              countrySlug={countrySlug}
              favoriteKarat={favoriteKarat}
              faceIdEnabled={faceIdEnabled}
              deviceId={deviceId}
              user={user}
              adFree={adFree}
              onOpenPaywall={handleOpenPaywall}
              onChangeLang={handleChangeLang}
              onChangeTheme={handleChangeTheme}
              onChangeCountry={handleSelectCountry}
              onChangeKarat={handleChangeKarat}
              onChangeFaceId={handleChangeFaceId}
            />
          )}
        </main>

        <IosAdFreePaywallModal
          isOpen={paywallOpen}
          lang={lang}
          onClose={() => setPaywallOpen(false)}
        />

        <PortfolioRewardedGateModal
          isOpen={portfolioGateOpen}
          lang={lang}
          onUnlocked={handlePortfolioGateUnlocked}
          onCancel={() => setPortfolioGateOpen(false)}
          onOpenPlusPaywall={handleOpenPaywall}
        />

        {/* Concept 1 Obsidian OLED Bottom Navigation Bar */}
        <nav
          data-gp-bottom-chrome="true"
          aria-label={isAr ? 'التنقل السفلي' : 'Mobile Quick Navigation'}
          style={{
            paddingBottom: 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))',
          }}
          className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 dark:bg-[#0A0C11]/95 backdrop-blur-xl border-t border-black/8 dark:border-[#D4AF37]/20"
        >
          <div className="grid grid-cols-5 h-[62px]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 text-[10.5px] font-extrabold transition-colors ${
                    active
                      ? 'text-[#9A7418] dark:text-[#F4D57A]'
                      : 'text-[#64748B] dark:text-[#7C8494]'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function IosApp() {
  return (
    <IosErrorBoundary>
      <IosShell />
    </IosErrorBoundary>
  );
}
