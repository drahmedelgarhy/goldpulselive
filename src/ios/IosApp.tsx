import React, { Component, useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Bell, Briefcase, Calculator, Coins, Crown, RefreshCw, Settings } from 'lucide-react';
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
import {
  authenticateBiometric,
  checkBiometry,
  getIosAdFreeCached,
  iosLogScreen,
  iosNotifyOnboardingComplete,
  iosNotifyTabSwitch,
  iosSetAnalyticsUser,
  isNativeIos,
  refreshIosEntitlements,
  setIosAdEnvironment,
  subscribeIosAdFree,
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
          className="min-h-[100dvh] flex flex-col items-center justify-center p-6 text-center bg-[#0B0E11] text-white space-y-4"
        >
          <img src="/brand/goldpulselive-emblem.svg" alt="GoldPulse Live" className="w-16 h-16" />
          <div className="text-lg font-black">
            {ar ? 'تعذر عرض الصفحة مؤقتاً' : 'Temporarily unable to load view'}
          </div>
          <p className="text-xs text-[#94A3B8] max-w-xs">
            {ar ? 'اضغط إعادة المحاولة لاستئناف متابعة الأسعار مباشرة.' : 'Tap retry to resume live prices.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 rounded-2xl bg-[#D4AF37] text-[#110D03] text-sm font-black inline-flex items-center gap-2"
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

  const isAr = lang === 'ar';

  useEffect(() => subscribeIosAdFree(setAdFree), []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = isAr ? 'rtl' : 'ltr';
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.dataset.theme = theme;
    setIosAdEnvironment(theme, isAr);
  }, [lang, theme, isAr]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const useLightText = !onboarded || theme === 'dark';
    void StatusBar.setStyle({ style: useLightText ? Style.Dark : Style.Light }).catch(() => {});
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
    void iosLogScreen(`ios_${tab}_${countrySlug}`, 'IosShell');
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
    if (isNativeIos()) {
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

  const navItems: Array<{ id: IosTab; ar: string; en: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'prices', ar: 'الأسعار', en: 'Prices', icon: Coins },
    { id: 'calculators', ar: 'الحاسبات', en: 'Calc', icon: Calculator },
    { id: 'portfolio', ar: 'المحفظة', en: 'Portfolio', icon: Briefcase },
    { id: 'alerts', ar: 'التنبيهات', en: 'Alerts', icon: Bell },
    { id: 'settings', ar: 'الإعدادات', en: 'Settings', icon: Settings },
  ];

  const countryObj = getIosCountry(countrySlug);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] bg-[#F4F6FA] dark:bg-[#0B0E11] text-[#131722] dark:text-[#F1F4F9] flex flex-col md:flex-row"
    >
      {/* iPad Sidebar (>= 768px) */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:shrink-0 md:border-e md:border-[#E5E7EB] dark:md:border-white/10 bg-white dark:bg-[#11151C] px-3 py-5 justify-between sticky top-0 h-[100dvh]">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <img src="/brand/goldpulselive-emblem.svg" alt="GoldPulse Live" className="w-9 h-9 rounded-xl bg-black p-1" />
            <div>
              <div className="text-sm font-black">{isAr ? 'نبض الذهب مباشر' : 'GoldPulse Live'}</div>
              <div className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">{countryObj.flag} {isAr ? countryObj.nameAr : countryObj.nameEn}</div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    void iosNotifyTabSwitch();
                    void triggerHaptic('light');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition ${
                    active
                      ? 'bg-[#D4AF37]/20 text-[#7A580A] dark:text-[#F3D26B] border border-[#D4AF37]/40'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-black/5 dark:hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          {!adFree && (
            <button
              type="button"
              onClick={() => setPaywallOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#110D03] text-xs font-black shadow-sm"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{isAr ? 'إزالة الإعلانات' : 'Remove Ads'}</span>
            </button>
          )}
          <div className="px-2 text-[10px] text-[#64748B] dark:text-[#94A3B8]">
            goldpulselive.com · v1.0.1
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 bg-white/90 dark:bg-[#0B0E11]/90 backdrop-blur-lg border-b border-[#E5E7EB] dark:border-white/10 flex items-center justify-between md:hidden">
          <div className="flex items-center gap-2">
            <img src="/brand/goldpulselive-emblem.svg" alt="GoldPulse Live" className="w-7 h-7 rounded-lg bg-black p-0.5" />
            <span className="text-sm font-black">{isAr ? 'نبض الذهب مباشر' : 'GoldPulse Live'}</span>
          </div>
          <div className="flex items-center gap-2">
            {!adFree && (
              <button
                type="button"
                onClick={() => setPaywallOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/45 text-[10.5px] font-black text-[#7A580A] dark:text-[#F3D26B]"
              >
                <Crown className="w-3 h-3" />
                <span>{isAr ? 'بدون إعلانات' : 'Ad-Free'}</span>
              </button>
            )}
            <span className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
              {countryObj.flag} {isAr ? countryObj.nameAr : countryObj.nameEn}
            </span>
          </div>
        </header>

        <main className="flex-1 w-full max-w-4xl mx-auto px-4 pt-4 pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-8">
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
              onRefresh={() => refreshMarket(countrySlug)}
              onSelectCountry={handleSelectCountry}
            />
          )}
          {tab === 'calculators' && (
            <CalculatorsScreen
              lang={lang}
              countrySlug={countrySlug}
              egypt={egypt}
              countryGold={countryGold}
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
              onUnlock={handleUnlockPortfolio}
              onLock={() => setPortfolioLocked(true)}
              onSaveItems={handleSavePortfolio}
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
              onOpenPaywall={() => setPaywallOpen(true)}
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

        {/* iPhone Bottom Tab Bar */}
        <nav className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 dark:bg-[#11151C]/95 backdrop-blur-xl border-t border-[#E5E7EB] dark:border-white/10 pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-5 h-16">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    void iosNotifyTabSwitch();
                    void triggerHaptic('light');
                  }}
                  className={`flex flex-col items-center justify-center gap-1 text-[10px] font-extrabold ${
                    active ? 'text-[#B5891E] dark:text-[#F3D26B]' : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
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
