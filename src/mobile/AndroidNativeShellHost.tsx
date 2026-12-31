import React, { useEffect, useState } from 'react';
import IosApp from '../ios/IosApp';
import {
  registerExternalMobileShellAdapter,
  setExternalAdFreeState,
  setExternalStickyBannerHeight,
} from '../ios/native/bridges';
import { iosStore } from '../ios/store';
import { AppConfigProvider } from '../providers/AppConfigProvider';
import { AdMobNativeSlot } from '../components/ads/AdMobNativeSlot';
import { AuthModals } from '../components/AuthModals';
import { AdFreeMembershipModal } from '../components/premium/AdFreeMembershipModal';
import { admobService } from '../services/admobService';
import { googlePlayBillingService } from '../services/googlePlayBillingService';
import { navigationInterstitialCoordinator } from '../services/navigationInterstitialCoordinator';
import { AndroidStickyBottomBanner } from './AndroidStickyBottomBanner';

const TAB_TO_ROUTE_TYPE: Record<string, string> = {
  prices: 'home',
  portfolio: 'portfolio',
  calculators: 'tools',
  alerts: 'alerts',
  settings: 'downloads',
};

const GOOGLE_WEB_CLIENT_ID =
  '575629263620-39s2g307demqcuph7gur0gkqbahk5jd1.apps.googleusercontent.com';

/**
 * Unified Obsidian OLED (#050608) & 24K Gold Bevel Native Mobile Shell Host for Google Play (Android).
 * Shares 100% of the iPhone Dark OLED design while wiring Android's Enterprise 5-Network Ad Engine:
 * - 0ms Cold-Start + Warm-Resume App Open
 * - 22s Engaged Preload + Natural-Transition ONLY Interstitial (60s cooldown, zero 35s timer)
 * - StickyBottomBanner above 62px bottom nav (>= 24px hardware clip gap from Native cards)
 * - 2-3 Clipped In-Content Native Ads per tab with IVT Click Protection & zero blank gaps
 * - Google Play Billing 8.0 Ad-Free Plus subscription
 */
export const AndroidNativeShellHost: React.FC = () => {
  const [playPaywallOpen, setPlayPaywallOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [activeTabId, setActiveTabId] = useState<string>('prices');

  useEffect(() => {
    void googlePlayBillingService
      .fetchCatalogAndStorePrices()
      .then(() => {
        const ent = googlePlayBillingService.getCachedEntitlements();
        const isAdFree = Boolean(ent.no_ads);
        setExternalAdFreeState(isAdFree);
        admobService.setAdFreeStatus(isAdFree);
      })
      .catch(() => {});

    registerExternalMobileShellAdapter({
      hideAppleSignIn: true,
      googleWebClientId: GOOGLE_WEB_CLIENT_ID,
      onOpenPaywallOverride: () => {
        setPlayPaywallOpen(true);
        return true;
      },
      shouldBypassPortfolioRewardedGate: () => {
        return Boolean(
          !admobService.isSupportedNative() ||
            admobService.isAdFreeEntitled() ||
            googlePlayBillingService.getCachedEntitlements().no_ads
        );
      },
      preloadPortfolioRewardedGate: async () => {
        await admobService.preloadPortfolioGateAd();
      },
      showPortfolioRewardedGate: async () => {
        return await admobService.showPortfolioGateAd();
      },
      onTabSwitch: (nextTabId: string, prevTabId: string) => {
        const targetRouteType = TAB_TO_ROUTE_TYPE[nextTabId] || 'home';
        void navigationInterstitialCoordinator.navigateWithOptionalInterstitial({
          fromTab: prevTabId || 'prices',
          toTab: nextTabId,
          targetRouteType,
          hasActiveOverlayOrFlow: false,
          performNavigate: () => {
            setActiveTabId(nextTabId);
          },
        });
      },
      renderNativeAdSlot: (slotKey, variant, priority) => (
        <AdMobNativeSlot
          key={slotKey}
          slotKey={slotKey}
          variant={variant === 'full' ? 'native' : 'native_banner'}
          priority={priority}
          viewportMode="any"
        />
      ),
    });

    return () => {
      registerExternalMobileShellAdapter(null);
      setExternalStickyBannerHeight(0);
    };
  }, []);

  useEffect(() => {
    const isLightTheme =
      typeof document !== 'undefined' ? document.documentElement.classList.contains('light') : false;
    admobService.syncEnvironmentState({
      routeType: TAB_TO_ROUTE_TYPE[activeTabId] || 'home',
      hasActiveOverlayOrModal: playPaywallOpen || authOpen,
      isPaymentInProgress: playPaywallOpen,
      isLightTheme,
      language: iosStore.getLang() === 'en' ? 'en' : 'ar',
    });
  }, [activeTabId, playPaywallOpen, authOpen]);

  const activeRouteType = TAB_TO_ROUTE_TYPE[activeTabId] || 'home';

  return (
    <AppConfigProvider>
      <IosApp />
      <AndroidStickyBottomBanner
        routeType={activeRouteType}
        hasActiveOverlayOrModal={playPaywallOpen || authOpen}
        onHeightChange={setExternalStickyBannerHeight}
      />
      <AdFreeMembershipModal
        isOpen={playPaywallOpen}
        onClose={() => {
          setPlayPaywallOpen(false);
          const ent = googlePlayBillingService.getCachedEntitlements();
          const isAdFree = Boolean(ent.no_ads);
          setExternalAdFreeState(isAdFree);
          admobService.setAdFreeStatus(isAdFree);
        }}
        onOpenWebCheckout={() => {}}
        onOpenAuth={(m) => {
          setPlayPaywallOpen(false);
          setAuthMode(m);
          setAuthOpen(true);
        }}
      />
      <AuthModals
        isOpen={authOpen}
        mode={authMode}
        onClose={() => setAuthOpen(false)}
        onSwitchMode={setAuthMode}
        onSuccessLogin={() => {
          setAuthOpen(false);
          setPlayPaywallOpen(true);
        }}
      />
    </AppConfigProvider>
  );
};
