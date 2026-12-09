import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ExternalLink, Megaphone } from 'lucide-react';
import { adsManagerService, type AdItem } from '../../services/adsManagerService';
import { adsenseComplianceManager, ADSENSE_PUBLISHER_CLIENT } from '../../services/adsenseComplianceManager';
import { consentManagerService } from '../../services/consentManagerService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { admobService } from '../../services/admobService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { useTheme } from '../../providers/AppConfigProvider';

interface CommunityNativeAdCardProps {
  language: 'ar' | 'en';
  routeKey: string;
}

function isRunningInNativeApp(): boolean {
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // ignore
  }
  return nativeMobileService.isNativeCapacitor();
}

/**
 * Web-Only Native Feed Ad Card for GoldPulse Live Community.
 * - Strictly hidden on native Capacitor Android/iOS via Capacitor.isNativePlatform().
 * - Reuses existing 'inside-social-feed' placement & AdSense compliance/consent guards
 *   without altering AdSense/Ad Manager settings or creating fake ad units.
 * - Styled natively like a Community feed card with clear "إعلان • Sponsored" disclosure.
 */
export const CommunityNativeAdCard: React.FC<CommunityNativeAdCardProps> = ({
  language,
  routeKey,
}) => {
  const isAr = language === 'ar';
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const isNative = isRunningInNativeApp();

  const [isAdFree, setIsAdFree] = useState<boolean>(() =>
    Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
  );
  const [webAllowed, setWebAllowed] = useState<boolean>(() =>
    !isNative ? adsenseComplianceManager.canRenderAds() : false
  );
  const [hasConsent, setHasConsent] = useState<boolean>(() => {
    const c = consentManagerService.getState();
    return (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive();
  });
  const [cmsAd, setCmsAd] = useState<AdItem | undefined>(() =>
    isNative ? undefined : adsManagerService.getActiveAdForPlacement('inside-social-feed')
  );
  const [adsenseFilled, setAdsenseFilled] = useState(false);
  const [adsenseUnfilled, setAdsenseUnfilled] = useState(false);
  const insRef = useRef<HTMLModElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const pushedKeyRef = useRef<string>('');
  const impressionIdRef = useRef<string | null>(null);

  const isLocalHost =
    typeof window !== 'undefined' &&
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname || '');

  useEffect(() => {
    if (isNative) return;
    const sync = () => {
      setIsAdFree(
        Boolean(googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled())
      );
      setWebAllowed(adsenseComplianceManager.canRenderAds());
      const c = consentManagerService.getState();
      setHasConsent((c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive());
      setCmsAd(adsManagerService.getActiveAdForPlacement('inside-social-feed'));
    };
    sync();
    const u1 = adsManagerService.subscribe(sync);
    const u2 = adsenseComplianceManager.subscribe(sync);
    const u3 = consentManagerService.subscribe(sync);
    const u4 = googlePlayBillingService.subscribe(sync);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [isNative]);

  useEffect(() => {
    if (!isNative && webAllowed && !isAdFree && cmsAd?.enabled && impressionIdRef.current !== cmsAd.id) {
      impressionIdRef.current = cmsAd.id;
      adsManagerService.recordImpression(cmsAd.id);
    }
  }, [isNative, webAllowed, isAdFree, cmsAd]);

  useEffect(() => {
    if (isNative || isAdFree || !webAllowed || !hasConsent || !cmsAd || cmsAd.type !== 'code' || !cmsAd.htmlCode || !codeRef.current) {
      return;
    }
    const container = codeRef.current;
    container.innerHTML = cmsAd.htmlCode;
    const scripts = container.getElementsByTagName('script');
    Array.from(scripts).forEach((oldScript) => {
      const s = document.createElement('script');
      Array.from(oldScript.attributes).forEach((attr) => s.setAttribute(attr.name, attr.value));
      if (oldScript.innerHTML) s.appendChild(document.createTextNode(oldScript.innerHTML));
      oldScript.parentNode?.replaceChild(s, oldScript);
    });
  }, [isNative, isAdFree, webAllowed, hasConsent, cmsAd]);

  useEffect(() => {
    if (isNative || isAdFree || !webAllowed || !hasConsent || cmsAd?.enabled || isLocalHost) {
      return;
    }
    const insEl = insRef.current;
    if (!insEl) return;

    const mo = new MutationObserver(() => {
      const status = insEl.getAttribute('data-ad-status');
      if (status === 'filled') {
        setAdsenseFilled(true);
        setAdsenseUnfilled(false);
      } else if (status === 'unfilled') {
        setAdsenseUnfilled(true);
        setAdsenseFilled(false);
      }
    });
    mo.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });

    if (pushedKeyRef.current !== routeKey) {
      pushedKeyRef.current = routeKey;
      try {
        const win = window as any;
        win.adsbygoogle = win.adsbygoogle || [];
        win.adsbygoogle.push({});
      } catch {
        setAdsenseUnfilled(true);
      }
    }

    const timer = window.setTimeout(() => {
      const status = insEl.getAttribute('data-ad-status');
      const hasIframe = Boolean(insEl.querySelector('iframe'));
      if (status === 'unfilled' || (!status && !hasIframe && insEl.offsetHeight < 16)) {
        setAdsenseUnfilled(true);
      }
    }, 3500);

    return () => {
      mo.disconnect();
      window.clearTimeout(timer);
    };
  }, [isNative, isAdFree, webAllowed, hasConsent, cmsAd, isLocalHost, routeKey]);

  // Strict web-only & compliance guardrails
  if (isNative || isAdFree || !webAllowed) {
    return null;
  }

  const cardBg = isLight
    ? 'bg-[#FFFDF8] border-[#E4D9C3] text-[#171614]'
    : 'bg-[#0F1117] border-white/10 text-[#F5F6F8]';

  // 1. Admin CMS Native Feed Creative ('inside-social-feed')
  if (cmsAd && cmsAd.enabled && (cmsAd.type !== 'code' || hasConsent)) {
    return (
      <aside
        data-testid="community-native-ad-cms"
        aria-label={isAr ? 'إعلان مدمج في مجتمع نبض الذهب مباشر' : 'Sponsored Community Native Ad'}
        className={`rounded-2xl border p-3.5 sm:p-4 shadow-sm transition-colors ${cardBg}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#C9A24B]/18 border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-[#C9A24B]" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{cmsAd.name}</div>
              <div className="text-[11px] text-[#8A8F99]">
                {isAr ? 'إعلان برعاية • Sponsored' : 'Sponsored • Ad'}
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#C9A24B]/35 bg-[#C9A24B]/10 text-[#C9A24B] shrink-0">
            {isAr ? 'إعلان' : 'Ad'}
          </span>
        </div>

        {cmsAd.type === 'code' ? (
          <div ref={codeRef} className="w-full min-h-[70px] flex items-center justify-center overflow-hidden rounded-xl" />
        ) : cmsAd.mediaUrl && cmsAd.mediaType !== 'video' ? (
          <a
            href={cmsAd.targetUrl || '#'}
            target={cmsAd.targetWindow || '_blank'}
            rel="noopener noreferrer sponsored"
            onClick={() => adsManagerService.recordClick(cmsAd.id)}
            className="block rounded-xl overflow-hidden border border-white/10 group relative"
          >
            <img
              src={cmsAd.mediaUrl}
              alt={cmsAd.name}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[240px] object-cover group-hover:scale-[1.01] transition-transform duration-300"
            />
            {cmsAd.targetUrl && (
              <span className="inline-flex items-center gap-1 absolute bottom-2.5 end-2.5 px-2.5 py-1 rounded-lg bg-[#C9A24B] text-[#050506] text-[11px] font-bold shadow">
                <span>{isAr ? 'التفاصيل' : 'Learn more'}</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            )}
          </a>
        ) : null}
      </aside>
    );
  }

  // 2. Live Consented Web Google AdSense Fluid/Responsive Slot (collapses cleanly to 0px when unfilled or on localhost)
  if (isLocalHost || !hasConsent || adsenseUnfilled) {
    return null;
  }

  return (
    <aside
      data-testid="community-native-ad-adsense"
      aria-label={isAr ? 'مساحة إعلانية' : 'Sponsored Advertisement'}
      className={
        adsenseFilled
          ? `rounded-2xl border p-3 sm:p-3.5 transition-all ${cardBg}`
          : 'w-full overflow-hidden m-0 p-0 border-0'
      }
    >
      {adsenseFilled && (
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F99]">
            {isAr ? 'إعلان برعاية • Sponsored' : 'Sponsored • Ad'}
          </span>
        </div>
      )}
      <div className="w-full overflow-hidden flex items-center justify-center">
        <ins
          key={`comm-ad-${routeKey}`}
          ref={insRef}
          className="adsbygoogle block w-full"
          style={{ display: 'block', width: '100%', minHeight: adsenseFilled ? '80px' : '1px' }}
          data-ad-client={ADSENSE_PUBLISHER_CLIENT}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
};
