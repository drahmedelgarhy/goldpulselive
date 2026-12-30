import React, { useEffect, useState } from 'react';
import IosApp from '../ios/IosApp';
import {
  registerExternalMobileShellAdapter,
  setExternalAdFreeState,
} from '../ios/native/bridges';
import { iosStore } from '../ios/store';
import { AppConfigProvider } from '../providers/AppConfigProvider';
import { AdMobNativeSlot } from '../components/ads/AdMobNativeSlot';
import { AuthModals } from '../components/AuthModals';
import { AdFreeMembershipModal } from '../components/premium/AdFreeMembershipModal';
import { admobService } from '../services/admobService';
import { googlePlayBillingService } from '../services/googlePlayBillingService';

const TAB_TO_ROUTE_TYPE: Record<string, string> = {
  prices: 'home',
  portfolio: 'portfolio',
  calculators: 'tools',
  alerts: 'watchlist',
  settings: 'downloads',
};

/**
 * Unified Obsidian OLED & 24K Gold Bevel Native Mobile Shell Host for Google Play (Android).
 * Shares 100% of the approved Dark OLED mobile design with iPhone while wiring Android's native
 * GoldPriceAdMobPlugin (App Open + 35s Interstitial + 2-3 Native Ads/tab) and Google Play Billing 8.0.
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
        setExternalAdFreeState(Boolean(ent.no_ads));
      })
      .catch(() => {});

    registerExternalMobileShellAdapter({
      hideAppleSignIn: true,
      onOpenPaywallOverride: () => {
        setPlayPaywallOpen(true);
        return true;
      },
      onTabSwitch: (tabId: string) => {
        setActiveTabId(tabId);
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

  return (
    <AppConfigProvider>
      <IosApp />
      <AdFreeMembershipModal
        isOpen={playPaywallOpen}
        onClose={() => {
          setPlayPaywallOpen(false);
          const ent = googlePlayBillingService.getCachedEntitlements();
          setExternalAdFreeState(Boolean(ent.no_ads));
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
