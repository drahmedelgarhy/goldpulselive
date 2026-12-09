import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ExternalLink } from 'lucide-react';
import { AdMobNativeSlot } from './AdMobNativeSlot';
import { adsManagerService, type AdItem, type AdPlacementId } from '../../services/adsManagerService';
import { adsenseComplianceManager, ADSENSE_PUBLISHER_CLIENT } from '../../services/adsenseComplianceManager';
import { consentManagerService } from '../../services/consentManagerService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { admobService } from '../../services/admobService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import type { AdMobNativeVariant } from '../../services/admobSlotCoordinatorCore';

export interface InContentNativeAdProps {
  /** Unique slot key for diagnostics, deduplication & native AdMob coordination */
  slotKey: string;
  /** Logical placement ID in adsManagerService */
  placement: AdPlacementId;
  /** Optional explicit AdSense ad-slot ID (if configured via env/config) */
  adSlotId?: string;
  /** Visual density on web */
  variant?: 'compact-native' | 'native-card';
  /** Native Android AdMob variant */
  nativeVariant?: AdMobNativeVariant;
  /** Native slot coordinator priority */
  priority?: number;
  /** Optional route key to force fresh AdSense push on route change */
  routeKey?: string;
  className?: string;
}

export interface AdAuditSlotEntry {
  slotKey: string;
  placement: string;
  kind: 'in-content' | 'sticky-bottom' | 'top-banner' | 'community-native';
  platform: 'web' | 'native';
  route: string;
  eligible: boolean;
  consentGranted: boolean;
  status: 'idle' | 'requested' | 'filled' | 'unfilled' | 'collapsed' | 'blocked';
  updatedAt: string;
}

export function recordAdSlotAudit(entry: AdAuditSlotEntry): void {
  if (typeof window === 'undefined') return;
  const win = window as any;
  if (!win.__GP_ADS_AUDIT__ || typeof win.__GP_ADS_AUDIT__ !== 'object') {
    win.__GP_ADS_AUDIT__ = { slots: {} };
  }
  win.__GP_ADS_AUDIT__.slots[entry.slotKey] = entry;
}

export function clearAdSlotAudit(slotKey: string): void {
  if (typeof window === 'undefined') return;
  const win = window as any;
  if (win.__GP_ADS_AUDIT__?.slots) {
    delete win.__GP_ADS_AUDIT__.slots[slotKey];
  }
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
 * Unified Cross-Platform Native / In-Content Ad Component.
 * - Native Android: Delegates to AdMobNativeSlot (using normalized pathname routeKey & viewportMode="any").
 * - Web: Enforces adsenseComplianceManager, Consent Mode v2, Ad-Free entitlement & server kill-switch.
 *   Renders CMS creative (media/code) if configured, or a responsive Google AdSense <ins> unit using
 *   existing publisher ca-pub-6585513721433011.
 * - Measurable width during AdSense load (avoids 0px collapse bug), then auto-collapses to null (0px)
 *   if unfilled / blocked / no-consent so zero blank gaps remain.
 * - Styled natively like a GoldPulse Live financial card with clear non-deceptive "إعلان • Ad" disclosure.
 */
export const InContentNativeAd: React.FC<InContentNativeAdProps> = ({
  slotKey,
  placement,
  adSlotId,
  variant = 'native-card',
  nativeVariant = 'native',
  priority = 8,
  routeKey,
  className = '',
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const isNative = isRunningNativeApp() && admobService.isSupportedNative();

  const resolvedPathname =
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  const effectiveRouteKey = routeKey || resolvedPathname;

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
    isNative ? undefined : adsManagerService.getActiveAdForPlacement(placement)
  );
  const [adsenseStatus, setAdsenseStatus] = useState<'idle' | 'requested' | 'filled' | 'unfilled'>('idle');

  const insRef = useRef<HTMLModElement | null>(null);
  const codeContainerRef = useRef<HTMLDivElement | null>(null);
  const pushedKeyRef = useRef<string>('');
  const recordedImpIdRef = useRef<string | null>(null);

  const isLocalHost =
    typeof window !== 'undefined' &&
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname || '');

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
      setCmsAd(adsManagerService.getActiveAdForPlacement(placement));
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
  }, [isNative, placement, effectiveRouteKey]);

  useEffect(() => {
    setAdsenseStatus('idle');
    pushedKeyRef.current = '';
  }, [effectiveRouteKey, slotKey]);

  // Record CMS creative impression once
  useEffect(() => {
    if (!isNative && !isAdFree && webAllowed && cmsAd?.enabled && recordedImpIdRef.current !== cmsAd.id) {
      if (cmsAd.type !== 'code' || hasWebConsent) {
        recordedImpIdRef.current = cmsAd.id;
        adsManagerService.recordImpression(cmsAd.id);
      }
    }
  }, [isNative, isAdFree, webAllowed, hasWebConsent, cmsAd]);

  // Execute CMS HTML/JS code creative safely only after consent
  useEffect(() => {
    if (
      isNative ||
      isAdFree ||
      !webAllowed ||
      !hasWebConsent ||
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
  }, [isNative, isAdFree, webAllowed, hasWebConsent, cmsAd]);

  const placementAllowedByServer = adsManagerService.isPlacementAllowedByServer(placement);
  const hasUsableCmsAd = Boolean(
    cmsAd && cmsAd.enabled && (cmsAd.type !== 'code' || hasWebConsent) && (cmsAd.mediaUrl || cmsAd.htmlCode)
  );
  const canRequestAdsense = Boolean(
    !isNative &&
      !isAdFree &&
      webAllowed &&
      placementAllowedByServer &&
      !hasUsableCmsAd &&
      hasWebConsent &&
      !isLocalHost
  );

  // Request Google AdSense unit with measurable width (NOT hidden at 0px) and clean collapse on no-fill
  useEffect(() => {
    if (!canRequestAdsense) return;
    const insEl = insRef.current;
    if (!insEl) return;

    const mo = new MutationObserver(() => {
      const st = insEl.getAttribute('data-ad-status');
      if (st === 'filled') {
        setAdsenseStatus('filled');
      } else if (st === 'unfilled') {
        setAdsenseStatus('unfilled');
      }
    });
    mo.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });

    const pushKey = `${slotKey}|${effectiveRouteKey}`;
    if (pushedKeyRef.current !== pushKey) {
      pushedKeyRef.current = pushKey;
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
  }, [canRequestAdsense, slotKey, effectiveRouteKey]);

  // Publish live diagnostic state for audit & QA verification
  useEffect(() => {
    const nativeVisual = isNative
      ? admobService.getSlotVisualState('native', slotKey)
      : null;
    const status: AdAuditSlotEntry['status'] = isAdFree
      ? 'blocked'
      : isNative
        ? !admobService.isAdsCurrentlyAllowed()
          ? 'blocked'
          : nativeVisual?.status === 'loaded'
            ? 'filled'
            : nativeVisual?.status === 'failed'
              ? 'unfilled'
              : 'requested'
        : !webAllowed || !placementAllowedByServer
          ? 'blocked'
          : hasUsableCmsAd
            ? 'filled'
            : !hasWebConsent
              ? 'blocked'
              : isLocalHost
                ? 'collapsed'
                : adsenseStatus === 'filled'
                  ? 'filled'
                  : adsenseStatus === 'unfilled'
                    ? 'unfilled'
                    : 'requested';

    recordAdSlotAudit({
      slotKey,
      placement,
      kind: 'in-content',
      platform: isNative ? 'native' : 'web',
      route: resolvedPathname,
      eligible: isNative ? admobService.isAdsCurrentlyAllowed() && !isAdFree : webAllowed && !isAdFree && placementAllowedByServer,
      consentGranted: isNative ? true : hasWebConsent,
      status,
      updatedAt: new Date().toISOString(),
    });
    return () => clearAdSlotAudit(slotKey);
  }, [
    slotKey,
    placement,
    isNative,
    isAdFree,
    webAllowed,
    placementAllowedByServer,
    hasUsableCmsAd,
    hasWebConsent,
    isLocalHost,
    adsenseStatus,
    resolvedPathname,
  ]);

  if (isAdFree) return null;

  // 1. Native Android AdMob Native / In-Content Card
  if (isNative) {
    return (
      <div
        data-testid={`incontent-ad-${slotKey}`}
        data-ad-placement={placement}
        data-ad-platform="native"
        className={`w-full overflow-hidden ${className}`}
      >
        <AdMobNativeSlot
          slotKey={slotKey}
          variant={nativeVariant}
          priority={priority}
          viewportMode="any"
          routeKey={admobService.getCurrentRouteKey()}
        />
      </div>
    );
  }

  // 2. Web Guardrails
  if (!webAllowed || !placementAllowedByServer) return null;

  const cardSurface = isLight
    ? 'bg-[#FFFDF8]/95 border-[#E4D9C3] text-[#171614]'
    : 'bg-[#0C0D12]/90 border-white/[0.08] text-[#F5F6F8]';

  // 2A. Active CMS Creative (Media or Consented Code)
  if (hasUsableCmsAd && cmsAd) {
    return (
      <aside
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid={`incontent-ad-${slotKey}`}
        data-ad-placement={placement}
        data-ad-platform="web"
        data-ad-fill="cms"
        aria-label={isAr ? 'محتوى إعلاني ممول' : 'Sponsored Advertisement'}
        className={`w-full rounded-[15px] border overflow-hidden transition-colors ${
          variant === 'compact-native' ? 'p-2.5' : 'p-3'
        } ${cardSurface} ${className}`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-bold tracking-wide ${
              isLight
                ? 'bg-[#EFE6D2] text-[#6E5629]'
                : 'bg-white/[0.06] text-[#9EA4B0]'
            }`}
          >
            {isAr ? 'إعلان • محتوى ممول' : 'Ad • Sponsored'}
          </span>
          {cmsAd.targetUrl && (
            <span className="text-[10px] font-semibold text-[#C9A24B] inline-flex items-center gap-1">
              <span>{isAr ? 'رابط خارجي' : 'External'}</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </span>
          )}
        </div>

        {cmsAd.type === 'code' ? (
          <div ref={codeContainerRef} className="w-full overflow-hidden flex justify-center items-center" />
        ) : cmsAd.targetUrl ? (
          <a
            href={cmsAd.targetUrl}
            target={cmsAd.targetWindow || '_blank'}
            rel="noopener noreferrer sponsored"
            onClick={() => adsManagerService.recordClick(cmsAd.id)}
            className="block w-full rounded-xl overflow-hidden border border-current/10"
          >
            <img
              src={cmsAd.mediaUrl}
              alt={cmsAd.name}
              loading="lazy"
              decoding="async"
              className={`w-full object-cover ${
                variant === 'compact-native' ? 'max-h-[115px] sm:max-h-[135px]' : 'max-h-[180px] sm:max-h-[220px]'
              }`}
            />
          </a>
        ) : (
          <div className="w-full rounded-xl overflow-hidden border border-current/10">
            <img
              src={cmsAd.mediaUrl}
              alt={cmsAd.name}
              loading="lazy"
              decoding="async"
              className={`w-full object-cover ${
                variant === 'compact-native' ? 'max-h-[115px] sm:max-h-[135px]' : 'max-h-[180px] sm:max-h-[220px]'
              }`}
            />
          </div>
        )}
      </aside>
    );
  }

  // 2B. Consented Google AdSense In-Content Responsive Native Unit
  if (!canRequestAdsense || adsenseStatus === 'unfilled') {
    return null;
  }

  const isFilled = adsenseStatus === 'filled';

  return (
    <aside
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid={`incontent-ad-${slotKey}`}
      data-ad-placement={placement}
      data-ad-platform="web"
      data-ad-fill={adsenseStatus}
      aria-label={isAr ? 'محتوى إعلاني ممول' : 'Sponsored Advertisement'}
      className={
        isFilled
          ? `w-full rounded-[15px] border overflow-hidden transition-all ${
              variant === 'compact-native' ? 'p-2.5' : 'p-3'
            } ${cardSurface} ${className}`
          : 'w-full overflow-hidden m-0 p-0 border-0'
      }
    >
      {isFilled && (
        <div className="flex items-center justify-between mb-1.5">
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[9.5px] font-bold tracking-wide ${
              isLight ? 'bg-[#EFE6D2] text-[#6E5629]' : 'bg-white/[0.06] text-[#9EA4B0]'
            }`}
          >
            {isAr ? 'إعلان • Ad' : 'Sponsored • Ad'}
          </span>
        </div>
      )}
      <div className="w-full flex items-center justify-center overflow-hidden">
        <ins
          key={`${slotKey}:${effectiveRouteKey}`}
          ref={insRef}
          className="adsbygoogle block w-full"
          style={{
            display: 'block',
            width: '100%',
            minHeight: isFilled ? (variant === 'compact-native' ? '64px' : '90px') : '1px',
          }}
          data-ad-client={ADSENSE_PUBLISHER_CLIENT}
          {...(adSlotId ? { 'data-ad-slot': adSlotId } : {})}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
};

export default InContentNativeAd;
