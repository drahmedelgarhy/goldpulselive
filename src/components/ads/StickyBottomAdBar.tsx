import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ExternalLink, X } from 'lucide-react';
import { AdMobBannerSlot } from './AdMobBannerSlot';
import { clearAdSlotAudit, recordAdSlotAudit } from './InContentNativeAd';
import { isStickyBottomAdRouteEligible } from '../../config/admobConfig';
import { adsManagerService, type AdItem } from '../../services/adsManagerService';
import { adsenseComplianceManager, ADSENSE_PUBLISHER_CLIENT } from '../../services/adsenseComplianceManager';
import { consentManagerService } from '../../services/consentManagerService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { admobService } from '../../services/admobService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';

export interface StickyBottomAdBarProps {
  routeType: string;
  routeKey: string;
  legalSlug?: string;
  saghaSection?: string;
  communitySection?: string;
  hasActiveOverlayOrModal?: boolean;
}

function isRunningNativeApp(): boolean {
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // ignore
  }
  return nativeMobileService.isNativeCapacitor();
}

/**
 * Independent Fixed Bottom Ad Bar mounted ONCE at the root App shell directly above MobileBottomNav.
 * - Independent from in-content Native ads (dedicated 'sticky-bottom-bar' Web placement & pinnedBottom Native Banner).
 * - Syncs CSS variables:
 *     --gp-bottom-nav-total-height (live measured height of MobileBottomNav + safe area)
 *     --gp-sticky-ad-height        (live rendered height of this bar, or 0px when collapsed/no-fill)
 * - Strictly respects Android/iOS Safe Areas, never covers MobileBottomNav, buttons, forms, or content,
 *   never duplicates across nested layouts, and collapses completely (0px) when no ad fills.
 */
export const StickyBottomAdBar: React.FC<StickyBottomAdBarProps> = ({
  routeType,
  routeKey,
  legalSlug,
  saghaSection,
  communitySection,
  hasActiveOverlayOrModal = false,
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const isNative = isRunningNativeApp() && admobService.isSupportedNative();

  const barRef = useRef<HTMLDivElement | null>(null);
  const insRef = useRef<HTMLModElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const pushedRouteRef = useRef<string>('');
  const recordedImpRef = useRef<string | null>(null);

  const [dismissedForRoute, setDismissedForRoute] = useState<string | null>(null);
  const [isAdFree, setIsAdFree] = useState<boolean>(() =>
    Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
  );
  const [webAllowed, setWebAllowed] = useState<boolean>(() =>
    !isNative ? adsenseComplianceManager.canRenderAds() : false
  );
  const [hasWebConsent, setHasWebConsent] = useState<boolean>(() => {
    const c = consentManagerService.getState();
    return (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive();
  });
  const [cmsAd, setCmsAd] = useState<AdItem | undefined>(() =>
    isNative ? undefined : adsManagerService.getActiveAdForPlacement('sticky-bottom-bar')
  );
  const [adsenseStatus, setAdsenseStatus] = useState<'idle' | 'requested' | 'filled' | 'unfilled'>('idle');
  const [nativeFill, setNativeFill] = useState<{ status: 'idle' | 'loaded' | 'failed'; heightDp: number }>({
    status: 'idle',
    heightDp: 0,
  });

  const isLocalHost =
    typeof window !== 'undefined' &&
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname || '');

  const routeEligible = isStickyBottomAdRouteEligible({
    routeType,
    legalSlug,
    saghaSection,
    communitySection,
  });

  const lastNavHeightVarRef = useRef<string>('');

  // Sync MobileBottomNav real rendered height into --gp-bottom-nav-total-height ONLY when changed (no per-route :root recalc!)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const syncNavHeight = () => {
      const nav = document.querySelector('[data-gp-bottom-chrome="true"]') as HTMLElement | null;
      const isDesktop = window.innerWidth >= 1024;
      const nextVal =
        !nav || isDesktop
          ? 'var(--gp-safe-bottom, 0px)'
          : (() => {
              const rect = nav.getBoundingClientRect();
              return rect.height > 0 ? `${Math.ceil(rect.height)}px` : 'var(--gp-safe-bottom, 0px)';
            })();
      if (lastNavHeightVarRef.current !== nextVal) {
        lastNavHeightVarRef.current = nextVal;
        document.documentElement.style.setProperty('--gp-bottom-nav-total-height', nextVal);
      }
    };

    syncNavHeight();
    const navEl = document.querySelector('[data-gp-bottom-chrome="true"]');
    const ro = typeof ResizeObserver !== 'undefined' && navEl ? new ResizeObserver(syncNavHeight) : null;
    if (ro && navEl) ro.observe(navEl);
    window.addEventListener('resize', syncNavHeight, { passive: true });
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', syncNavHeight);
    };
  }, []);

  useEffect(() => {
    const syncEntitlements = () => {
      setIsAdFree(
        Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
      );
    };
    const u1 = googlePlayBillingService.subscribe(syncEntitlements);
    const u2 = admobService.subscribe(syncEntitlements);
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    if (isNative) return;
    const syncWeb = () => {
      setWebAllowed(adsenseComplianceManager.canRenderAds());
      const c = consentManagerService.getState();
      setHasWebConsent(
        (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive()
      );
      setCmsAd(adsManagerService.getActiveAdForPlacement('sticky-bottom-bar'));
    };
    syncWeb();
    const u1 = adsManagerService.subscribe(syncWeb);
    const u2 = adsenseComplianceManager.subscribe(syncWeb);
    const u3 = consentManagerService.subscribe(syncWeb);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [isNative, routeKey]);

  useEffect(() => {
    setDismissedForRoute((prev) => (prev && prev !== routeKey ? null : prev));
  }, [routeKey]);

  const placementAllowedByServer = adsManagerService.isPlacementAllowedByServer('sticky-bottom-bar');
  const isSuppressed =
    !routeEligible ||
    isAdFree ||
    hasActiveOverlayOrModal ||
    dismissedForRoute === routeKey ||
    (!isNative && (!webAllowed || !placementAllowedByServer));

  const hasUsableCmsAd = Boolean(
    !isNative &&
      !isSuppressed &&
      cmsAd &&
      cmsAd.enabled &&
      (cmsAd.type !== 'code' || hasWebConsent) &&
      (cmsAd.mediaUrl || cmsAd.htmlCode)
  );

  const canRequestWebAdsense = Boolean(
    !isNative &&
      !isSuppressed &&
      !hasUsableCmsAd &&
      hasWebConsent &&
      !isLocalHost
  );

  useEffect(() => {
    if (hasUsableCmsAd && cmsAd && recordedImpRef.current !== cmsAd.id) {
      recordedImpRef.current = cmsAd.id;
      adsManagerService.recordImpression(cmsAd.id);
    }
  }, [hasUsableCmsAd, cmsAd]);

  useEffect(() => {
    if (!hasUsableCmsAd || !cmsAd || cmsAd.type !== 'code' || !cmsAd.htmlCode || !codeRef.current) return;
    const container = codeRef.current;
    container.innerHTML = cmsAd.htmlCode;
    const scripts = container.getElementsByTagName('script');
    Array.from(scripts).forEach((oldScript) => {
      const s = document.createElement('script');
      Array.from(oldScript.attributes).forEach((attr) => s.setAttribute(attr.name, attr.value));
      if (oldScript.innerHTML) s.appendChild(document.createTextNode(oldScript.innerHTML));
      oldScript.parentNode?.replaceChild(s, oldScript);
    });
  }, [hasUsableCmsAd, cmsAd]);

  useEffect(() => {
    if (!canRequestWebAdsense) return;
    const insEl = insRef.current;
    if (!insEl) return;

    const mo = new MutationObserver(() => {
      const st = insEl.getAttribute('data-ad-status');
      if (st === 'filled') setAdsenseStatus('filled');
      else if (st === 'unfilled') setAdsenseStatus('unfilled');
    });
    mo.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });

    if (pushedRouteRef.current !== routeKey) {
      pushedRouteRef.current = routeKey;
      setAdsenseStatus('requested');
      try {
        const win = window as any;
        win.adsbygoogle = win.adsbygoogle || [];
        win.adsbygoogle.push({});
      } catch {
        setAdsenseStatus('unfilled');
      }
    }

    const collapseTimer = window.setTimeout(() => {
      const st = insEl.getAttribute('data-ad-status');
      const hasIframe = Boolean(insEl.querySelector('iframe'));
      if (st === 'filled' || (hasIframe && insEl.offsetHeight >= 24)) {
        setAdsenseStatus('filled');
      } else if (st === 'unfilled' || (!hasIframe && insEl.offsetHeight < 20)) {
        setAdsenseStatus('unfilled');
      }
    }, 4500);

    return () => {
      mo.disconnect();
      window.clearTimeout(collapseTimer);
    };
  }, [canRequestWebAdsense, routeKey]);

  const isVisiblyFilled = isNative
    ? !isSuppressed && nativeFill.status === 'loaded'
    : !isSuppressed && (hasUsableCmsAd || adsenseStatus === 'filled');

  const lastStickyHeightVarRef = useRef<string>('0px');

  // Keep --gp-sticky-ad-height synced ONLY when the pixel height actually changes (prevents :root style invalidation storms!)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const setHeightVarIfChanged = (nextVal: string) => {
      if (lastStickyHeightVarRef.current !== nextVal) {
        lastStickyHeightVarRef.current = nextVal;
        document.documentElement.style.setProperty('--gp-sticky-ad-height', nextVal);
      }
    };
    const updateHeightVar = () => {
      if (!isVisiblyFilled || !barRef.current) {
        setHeightVarIfChanged('0px');
        return;
      }
      const h = Math.ceil(barRef.current.getBoundingClientRect().height);
      setHeightVarIfChanged(`${h}px`);
    };
    updateHeightVar();
    const ro =
      typeof ResizeObserver !== 'undefined' && barRef.current
        ? new ResizeObserver(updateHeightVar)
        : null;
    if (ro && barRef.current) ro.observe(barRef.current);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [isVisiblyFilled, nativeFill.heightDp, adsenseStatus, hasUsableCmsAd]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.documentElement.style.setProperty('--gp-sticky-ad-height', '0px');
      }
    };
  }, []);

  // Expose honest audit state
  useEffect(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
    recordAdSlotAudit({
      slotKey: 'global:sticky-bottom-bar',
      placement: 'sticky-bottom-bar',
      kind: 'sticky-bottom',
      platform: isNative ? 'native' : 'web',
      route: pathname,
      eligible: routeEligible && !isAdFree && (isNative ? admobService.isAdsCurrentlyAllowed() : webAllowed && placementAllowedByServer),
      consentGranted: isNative ? true : hasWebConsent,
      status: isSuppressed
        ? 'blocked'
        : isNative
          ? nativeFill.status === 'loaded'
            ? 'filled'
            : nativeFill.status === 'failed'
              ? 'unfilled'
              : 'requested'
          : hasUsableCmsAd || adsenseStatus === 'filled'
            ? 'filled'
            : isLocalHost
              ? 'collapsed'
              : adsenseStatus === 'unfilled'
                ? 'unfilled'
                : 'requested',
      updatedAt: new Date().toISOString(),
    });
    return () => clearAdSlotAudit('global:sticky-bottom-bar');
  }, [
    isNative,
    routeEligible,
    isAdFree,
    webAllowed,
    placementAllowedByServer,
    hasWebConsent,
    isSuppressed,
    nativeFill.status,
    hasUsableCmsAd,
    adsenseStatus,
    isLocalHost,
  ]);

  if (isSuppressed) return null;

  const fixedBottomStyle: React.CSSProperties = {
    bottom: 'var(--gp-bottom-nav-total-height, var(--gp-safe-bottom, 0px))',
  };

  // 1. Native Android Independent Pinned Bottom Adaptive Banner (right above MobileBottomNav)
  if (isNative) {
    if (nativeFill.status === 'failed') return null;
    return (
      <div
        ref={barRef}
        data-testid="sticky-bottom-ad-bar"
        data-ad-platform="native"
        data-ad-fill={nativeFill.status}
        style={{
          bottom: 'var(--gp-bottom-nav-total-height, calc(90px + var(--gp-safe-bottom, 0px)))',
        }}
        className={`fixed inset-x-0 z-[45] pl-safe pr-safe pointer-events-none transition-all ${
          nativeFill.status === 'loaded'
            ? isLight
              ? 'bg-[#FFFDF8]/96 border-t border-[#E4D9C3] shadow-[0_-4px_14px_rgba(23,22,20,0.06)]'
              : 'bg-[#08080C]/96 border-t border-white/[0.08] shadow-[0_-4px_16px_rgba(0,0,0,0.5)]'
            : 'bg-transparent'
        }`}
      >
        <div className="max-w-[728px] mx-auto px-1.5 py-0.5 pointer-events-auto">
          <AdMobBannerSlot
            slotKey="global:sticky-bottom-banner"
            routeKey="global:sticky"
            priority={15}
            viewportMode="any"
            pinnedBottom
            className="!my-0 !p-0 !border-0 !bg-transparent"
            onFillStateChange={(status, heightDp) => setNativeFill({ status, heightDp })}
          />
        </div>
      </div>
    );
  }

  // 2. Web Sticky Bottom Bar (CMS Creative or Consented AdSense Horizontal Unit)
  if (!hasUsableCmsAd && (!canRequestWebAdsense || adsenseStatus === 'unfilled')) {
    return null;
  }

  const isVisibleNow = hasUsableCmsAd || adsenseStatus === 'filled';

  return (
    <aside
      ref={barRef}
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="sticky-bottom-ad-bar"
      data-ad-platform="web"
      data-ad-fill={hasUsableCmsAd ? 'cms' : adsenseStatus}
      aria-label={isAr ? 'شريط إعلاني ثابت' : 'Sticky Bottom Advertisement'}
      style={fixedBottomStyle}
      className={
        isVisibleNow
          ? `fixed inset-x-0 z-[45] pl-safe pr-safe overflow-x-clip transition-all ${
              isLight
                ? 'bg-[#FFFDF8]/98 border-t border-[#E4D9C3] shadow-[0_-4px_14px_rgba(23,22,20,0.07)]'
                : 'bg-[#08080C]/98 border-t border-white/[0.09] shadow-[0_-4px_16px_rgba(0,0,0,0.55)]'
            }`
          : 'fixed inset-x-0 z-[45] pointer-events-none overflow-hidden'
      }
    >
      <div className="max-w-[760px] mx-auto px-2 py-1 relative">
        {isVisibleNow && (
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span
              className={`text-[8.5px] font-bold uppercase tracking-wider leading-none ${
                isLight ? 'text-[#7A6B4F]' : 'text-[#8A8F99]'
              }`}
            >
              {isAr ? 'إعلان • Ad' : 'Ad'}
            </span>
            <button
              type="button"
              onClick={() => setDismissedForRoute(routeKey)}
              aria-label={isAr ? 'إخفاء الشريط الإعلاني' : 'Hide ad bar'}
              className={`p-0.5 rounded-md cursor-pointer transition ${
                isLight
                  ? 'text-[#6E5629] hover:bg-[#EFE6D2]'
                  : 'text-[#8A8F99] hover:bg-white/10 hover:text-white'
              }`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {hasUsableCmsAd && cmsAd ? (
          cmsAd.type === 'code' ? (
            <div ref={codeRef} className="w-full max-h-[58px] overflow-hidden flex items-center justify-center" />
          ) : (
            <a
              href={cmsAd.targetUrl || '#'}
              target={cmsAd.targetWindow || '_blank'}
              rel="noopener noreferrer sponsored"
              onClick={() => adsManagerService.recordClick(cmsAd.id)}
              className="flex items-center justify-between gap-2 w-full rounded-lg overflow-hidden"
            >
              <img
                src={cmsAd.mediaUrl}
                alt={cmsAd.name}
                loading="eager"
                decoding="async"
                className="w-full max-h-[52px] object-contain rounded-lg"
              />
              {cmsAd.targetUrl && (
                <ExternalLink className="w-3.5 h-3.5 text-[#C9A24B] shrink-0 hidden sm:block" />
              )}
            </a>
          )
        ) : (
          <div className="w-full max-h-[60px] flex items-center justify-center overflow-hidden">
            <ins
              key={`sticky:${routeKey}`}
              ref={insRef}
              className="adsbygoogle block w-full"
              style={{
                display: 'block',
                width: '100%',
                maxHeight: '58px',
                minHeight: isVisibleNow ? '50px' : '1px',
              }}
              data-ad-client={ADSENSE_PUBLISHER_CLIENT}
              data-ad-format="horizontal"
              data-full-width-responsive="true"
            />
          </div>
        )}
      </div>
    </aside>
  );
};

export default StickyBottomAdBar;
