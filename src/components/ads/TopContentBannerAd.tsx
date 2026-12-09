import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AdMobBannerSlot } from './AdMobBannerSlot';
import { adsManagerService, type AdItem } from '../../services/adsManagerService';
import { adsenseComplianceManager, ADSENSE_PUBLISHER_CLIENT } from '../../services/adsenseComplianceManager';
import { consentManagerService } from '../../services/consentManagerService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { admobService } from '../../services/admobService';
import { useTheme } from '../../providers/AppConfigProvider';
import { isNativeCapacitorApp } from '../../services/appLanguageBoot';

export interface TopContentBannerRouteInput {
  routeType: string;
  legalSlug?: string;
  saghaSection?: string;
  isNativeAppHomeDashboard?: boolean;
}

const INELIGIBLE_TOP_BANNER_ROUTES = new Set([
  'home',
  'admin',
  'dashboard',
  'buy-tokens',
  'chart-analyst',
  'watchlist',
  'portfolio',
  'auth-page',
  'app-landing',
  'not-found',
  'news-preview',
  'library-preview',
  'legal',
  'community',
]);

const PRIVATE_SAGHA_SECTIONS = new Set([
  'sell',
  'edit-listing',
  'register-shop',
  'my-account',
  'search',
  'subscribe',
  'upgrade',
  'merchant',
]);

export function isTopContentBannerEligible(input: TopContentBannerRouteInput): boolean {
  if (input.isNativeAppHomeDashboard) return false;
  if (INELIGIBLE_TOP_BANNER_ROUTES.has(input.routeType)) return false;
  if (input.routeType === 'al-sagha' && input.saghaSection && PRIVATE_SAGHA_SECTIONS.has(input.saghaSection)) {
    return false;
  }
  return true;
}

interface TopContentBannerAdProps {
  routeType: string;
  routeKey: string;
  legalSlug?: string;
  saghaSection?: string;
  language: string;
  isNativeAppHomeDashboard?: boolean;
}

/**
 * Single unified Top-of-Content Banner Ad component rendered across all eligible website & app pages.
 * - Normal document flow (zero fixed overlap with Header, Page Titles, or Bottom Nav).
 * - Zero intrusive CLS: compact pre-bounded horizontal slot that collapses cleanly on No-Fill / Ad-Free.
 * - Supports Native Android AdMob Adaptive Banner, Admin CMS Banner, and Consented Google AdSense Display Unit.
 */
export const TopContentBannerAd: React.FC<TopContentBannerAdProps> = React.memo(({
  routeType,
  routeKey,
  legalSlug,
  saghaSection,
  language,
  isNativeAppHomeDashboard = false,
}) => {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const isAr = language === 'ar';
  const isNative = isNativeCapacitorApp() && admobService.isSupportedNative();

  const eligibleByRoute = isTopContentBannerEligible({
    routeType,
    legalSlug,
    saghaSection,
    isNativeAppHomeDashboard,
  });

  const [isAdFree, setIsAdFree] = useState<boolean>(() =>
    Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
  );
  const [webRouteAllowed, setWebRouteAllowed] = useState<boolean>(() =>
    !isNative ? adsenseComplianceManager.canRenderAds() : false
  );
  const [hasWebAdConsent, setHasWebAdConsent] = useState<boolean>(() => {
    const c = consentManagerService.getState();
    return (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive();
  });
  const [cmsAd, setCmsAd] = useState<AdItem | undefined>(() =>
    isNative
      ? undefined
      : adsManagerService.getActiveAdForPlacement('bottom-header') ||
        adsManagerService.getActiveAdForPlacement('top-header')
  );
  const [adsenseUnfilled, setAdsenseUnfilled] = useState(false);
  const [adsenseFilled, setAdsenseFilled] = useState(false);
  const insRef = useRef<HTMLModElement | null>(null);
  const codeContainerRef = useRef<HTMLDivElement | null>(null);
  const pushedRouteRef = useRef<string>('');
  const isLocalPreviewHost =
    typeof window !== 'undefined' &&
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname || '');

  useEffect(() => {
    const syncEntitlements = () => {
      setIsAdFree(
        Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
      );
    };
    const unsubPlay = googlePlayBillingService.subscribe(syncEntitlements);
    const unsubAdmob = admobService.subscribe(syncEntitlements);
    return () => {
      unsubPlay();
      unsubAdmob();
    };
  }, []);

  useEffect(() => {
    if (isNative) return;
    const syncWeb = () => {
      setWebRouteAllowed(adsenseComplianceManager.canRenderAds());
      const c = consentManagerService.getState();
      setHasWebAdConsent(
        (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive()
      );
      setCmsAd(
        adsManagerService.getActiveAdForPlacement('bottom-header') ||
          adsManagerService.getActiveAdForPlacement('top-header')
      );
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
    setAdsenseUnfilled(false);
    setAdsenseFilled(false);
    pushedRouteRef.current = '';
  }, [routeKey]);

  useEffect(() => {
    if (
      isNative ||
      !eligibleByRoute ||
      isAdFree ||
      !webRouteAllowed ||
      !hasWebAdConsent ||
      !cmsAd ||
      cmsAd.type !== 'code' ||
      !cmsAd.htmlCode ||
      !codeContainerRef.current
    ) {
      return;
    }
    const container = codeContainerRef.current;
    container.innerHTML = cmsAd.htmlCode;
    const scripts = container.getElementsByTagName('script');
    Array.from(scripts).forEach((oldScript) => {
      const s = document.createElement('script');
      Array.from(oldScript.attributes).forEach((attr) => s.setAttribute(attr.name, attr.value));
      if (oldScript.innerHTML) s.appendChild(document.createTextNode(oldScript.innerHTML));
      oldScript.parentNode?.replaceChild(s, oldScript);
    });
  }, [isNative, eligibleByRoute, isAdFree, webRouteAllowed, hasWebAdConsent, cmsAd]);

  useEffect(() => {
    if (
      isNative ||
      isLocalPreviewHost ||
      !eligibleByRoute ||
      isAdFree ||
      !webRouteAllowed ||
      cmsAd ||
      !hasWebAdConsent
    ) {
      return;
    }
    const insEl = insRef.current;
    if (!insEl) return;

    const mo = new MutationObserver(() => {
      const status = insEl.getAttribute('data-ad-status');
      if (status === 'filled') {
        setAdsenseFilled(true);
      } else if (status === 'unfilled') {
        setAdsenseUnfilled(true);
        setAdsenseFilled(false);
      }
    });
    mo.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });

    const pushKey = `${routeKey}`;
    if (pushedRouteRef.current !== pushKey) {
      pushedRouteRef.current = pushKey;
      try {
        const win = window as any;
        win.adsbygoogle = win.adsbygoogle || [];
        win.adsbygoogle.push({});
      } catch {
        setAdsenseUnfilled(true);
      }
    }

    // Collapse cleanly if AdSense script is blocked or has not filled within 3.5s (prevents empty space)
    const fallbackCollapseTimer = window.setTimeout(() => {
      const status = insEl.getAttribute('data-ad-status');
      const hasIframe = Boolean(insEl.querySelector('iframe'));
      if (status === 'unfilled' || (!status && !hasIframe && insEl.offsetHeight < 16)) {
        setAdsenseUnfilled(true);
      }
    }, 3500);

    return () => {
      mo.disconnect();
      window.clearTimeout(fallbackCollapseTimer);
    };
  }, [isNative, eligibleByRoute, isAdFree, webRouteAllowed, cmsAd, hasWebAdConsent, routeKey]);

  if (!eligibleByRoute || isAdFree) {
    return null;
  }

  // 1. Native Android Unified Top-of-Content Adaptive Banner (normalized pathname routeKey fixes route matching!)
  if (isNative) {
    return (
      <div
        data-testid="unified-top-banner-native"
        className="w-full mb-2.5 overflow-hidden"
      >
        <AdMobBannerSlot
          slotKey={`top:${routeKey}:banner`}
          routeKey={admobService.getCurrentRouteKey()}
          priority={11}
          viewportMode="any"
          className="!my-0"
        />
      </div>
    );
  }

  // 2. Website Unified Top-of-Content Banner
  if (!webRouteAllowed || !adsManagerService.isPlacementAllowedByServer('top-content-banner')) {
    return null;
  }

  // 2A. Active Admin CMS Creative (Media or Code)
  if (
    cmsAd &&
    cmsAd.enabled &&
    ((cmsAd.type === 'media' && cmsAd.mediaUrl) ||
      (cmsAd.type === 'code' && hasWebAdConsent && cmsAd.htmlCode))
  ) {
    return (
      <aside
        data-testid="unified-top-banner-cms"
        aria-label={isAr ? 'إعلان أعلى المحتوى' : 'Sponsored Top Banner'}
        className={`w-full mb-3 rounded-2xl border px-3 py-2 overflow-hidden transition-colors ${
          isLight
            ? 'bg-[#FAF6EE] border-[#E4D9C3]'
            : 'bg-[#0B0B0F]/90 border-white/8'
        }`}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-[9px] font-mono font-bold text-[#8A8F99] uppercase tracking-wider leading-none">
            {isAr ? 'إعلان • Ad' : 'Sponsored • Ad'}
          </span>
        </div>
        {cmsAd.type === 'code' ? (
          <div ref={codeContainerRef} className="w-full overflow-hidden flex justify-center items-center" />
        ) : cmsAd.type === 'media' && cmsAd.mediaUrl ? (
          <a
            href={cmsAd.targetUrl || '#'}
            target={cmsAd.targetWindow || '_blank'}
            rel="noopener noreferrer sponsored"
            onClick={() => adsManagerService.recordClick(cmsAd.id)}
            className="block w-full group relative overflow-hidden rounded-xl"
          >
            <img
              src={cmsAd.mediaUrl}
              alt={cmsAd.name}
              loading="eager"
              decoding="async"
              className="w-full max-h-[90px] sm:max-h-[110px] object-cover rounded-xl"
            />
            {cmsAd.targetUrl && (
              <span className="hidden sm:inline-flex items-center gap-1 absolute bottom-2 end-2 px-2 py-0.5 rounded-md bg-[#C9A24B] text-[#050506] text-[10px] font-black shadow">
                <span>{isAr ? 'فتح' : 'Open'}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </span>
            )}
          </a>
        ) : null}
      </aside>
    );
  }

  // 2B. Consented Google AdSense Responsive Horizontal Banner
  // Stays completely collapsed (0px, never showing a blank white box) unless an actual ad fills on a live domain.
  if (isLocalPreviewHost || !hasWebAdConsent || adsenseUnfilled) {
    return null;
  }

  return (
    <aside
      data-testid="unified-top-banner-adsense"
      aria-label={isAr ? 'مساحة إعلانية' : 'Advertisement'}
      className={
        adsenseFilled
          ? `w-full mb-3 rounded-2xl border px-2.5 py-1.5 overflow-hidden transition-all ${
              isLight
                ? 'bg-[#FAF6EE]/85 border-[#E4D9C3]/80'
                : 'bg-[#0B0B0F]/75 border-white/8'
            }`
          : 'w-full overflow-hidden m-0 p-0 border-0'
      }
    >
      {adsenseFilled && (
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-[9px] font-mono font-bold text-[#8A8F99] uppercase tracking-wider leading-none">
            {isAr ? 'إعلان • Ad' : 'Ad'}
          </span>
        </div>
      )}
      <div className="w-full max-h-[96px] flex items-center justify-center overflow-hidden">
        <ins
          key={routeKey}
          ref={insRef}
          className="adsbygoogle block w-full"
          style={{ display: 'block', width: '100%', maxHeight: '92px', minHeight: adsenseFilled ? '60px' : '1px' }}
          data-ad-client={ADSENSE_PUBLISHER_CLIENT}
          data-ad-format="horizontal"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
});
