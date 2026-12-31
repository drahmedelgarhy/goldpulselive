import React, { useEffect, useState } from 'react';
import { AdMobBannerSlot } from '../components/ads/AdMobBannerSlot';
import { isStickyBottomAdRouteEligible } from '../config/admobConfig';
import { admobService } from '../services/admobService';
import { googlePlayBillingService } from '../services/googlePlayBillingService';

interface AndroidStickyBottomBannerProps {
  routeType: string;
  hasActiveOverlayOrModal: boolean;
  onHeightChange?: (heightPx: number) => void;
}

/**
 * Pure Native Sticky Bottom Adaptive Banner for Google Play (`com.goldpulselive.live`).
 * Mounted directly above the 62px Obsidian OLED bottom navigation bar with >= 24px hardware
 * clip clearance from scrolling in-content Native Ads, collapsing cleanly to 0px when unconfigured or unfilled.
 */
export const AndroidStickyBottomBanner: React.FC<AndroidStickyBottomBannerProps> = ({
  routeType,
  hasActiveOverlayOrModal,
  onHeightChange,
}) => {
  const [isAdFree, setIsAdFree] = useState<boolean>(() =>
    Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
  );
  const [fill, setFill] = useState<{ status: 'idle' | 'loaded' | 'failed'; heightDp: number }>({
    status: 'idle',
    heightDp: 0,
  });

  useEffect(() => {
    const sync = () => {
      setIsAdFree(
        Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
      );
    };
    const u1 = googlePlayBillingService.subscribe(sync);
    const u2 = admobService.subscribe(sync);
    return () => {
      u1();
      u2();
    };
  }, []);

  const eligible =
    admobService.isSupportedNative() &&
    !isAdFree &&
    !hasActiveOverlayOrModal &&
    isStickyBottomAdRouteEligible({ routeType });

  useEffect(() => {
    if (!eligible) {
      onHeightChange?.(0);
      return;
    }
    onHeightChange?.(fill.status === 'loaded' ? Math.max(54, fill.heightDp + 6) : 0);
  }, [eligible, fill.status, fill.heightDp, onHeightChange]);

  if (!eligible || fill.status === 'failed') {
    return null;
  }

  const isLoaded = fill.status === 'loaded';

  return (
    <div
      data-testid="mobile-sticky-bottom-ad-bar"
      style={{
        bottom: 'calc(62px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))',
      }}
      className={`md:hidden fixed inset-x-0 z-25 pointer-events-none transition-opacity duration-200 ${
        isLoaded
          ? 'opacity-100 bg-[#F7F6F2]/95 dark:bg-[#080A0F]/95 border-t border-black/8 dark:border-[#D4AF37]/20 shadow-[0_-4px_18px_rgba(0,0,0,0.45)]'
          : 'opacity-0 h-0 overflow-hidden'
      }`}
    >
      <div className="max-w-xl mx-auto px-1.5 py-0.5 pointer-events-auto">
        <AdMobBannerSlot
          slotKey="global:sticky-bottom-banner"
          routeKey="global:sticky"
          priority={15}
          viewportMode="any"
          pinnedBottom
          className="!my-0 !p-0 !border-0 !bg-transparent"
          onFillStateChange={(status, heightDp) => setFill({ status, heightDp })}
        />
      </div>
    </div>
  );
};
