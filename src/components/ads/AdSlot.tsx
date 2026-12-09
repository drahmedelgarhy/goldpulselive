import React, { useState, useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import { adsManagerService, AdPlacementId, AdItem } from '../../services/adsManagerService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { adsenseComplianceManager } from '../../services/adsenseComplianceManager';
import { consentManagerService } from '../../services/consentManagerService';

interface AdSlotProps {
  placement: AdPlacementId;
  className?: string;
  cardStyle?: boolean;
}

const BLOCKED_INTRUSIVE_PLACEMENTS = new Set<AdPlacementId>([
  'popup-entry',
  'popup-delay',
  'floating-top',
  'floating-bottom',
]);

export const AdSlot: React.FC<AdSlotProps> = ({ placement, className = '', cardStyle = false }) => {
  const isNativeApp = nativeMobileService.isNativeCapacitor();
  const isIntrusiveBlocked = BLOCKED_INTRUSIVE_PLACEMENTS.has(placement);

  const [isRouteAllowed, setIsRouteAllowed] = useState<boolean>(() =>
    !isNativeApp && !isIntrusiveBlocked ? adsenseComplianceManager.canRenderAds() : false
  );
  const [hasConsentForCodeAds, setHasConsentForCodeAds] = useState<boolean>(() => {
    const c = consentManagerService.getState();
    return (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive();
  });
  const [ad, setAd] = useState<AdItem | undefined>(() =>
    isNativeApp || isIntrusiveBlocked ? undefined : adsManagerService.getActiveAdForPlacement(placement)
  );
  const [isVisible, setIsVisible] = useState(false);
  const impressionRecordedRef = useRef<string | null>(null);
  const scriptContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isNativeApp || isIntrusiveBlocked) return;
    const syncAll = () => {
      setIsRouteAllowed(adsenseComplianceManager.canRenderAds());
      const c = consentManagerService.getState();
      setHasConsentForCodeAds(
        (c.decided && c.adStorage === 'granted') || consentManagerService.isExternalCmpActive()
      );
      setAd(adsManagerService.getActiveAdForPlacement(placement));
    };

    syncAll();
    const unsubAds = adsManagerService.subscribe(syncAll);
    const unsubCompliance = adsenseComplianceManager.subscribe(syncAll);
    const unsubConsent = consentManagerService.subscribe(syncAll);
    return () => {
      unsubAds();
      unsubCompliance();
      unsubConsent();
    };
  }, [placement, isNativeApp, isIntrusiveBlocked]);

  useEffect(() => {
    if (isNativeApp || isIntrusiveBlocked || !isRouteAllowed || !ad || !ad.enabled) {
      setIsVisible(false);
      return;
    }
    if (ad.type === 'code' && !hasConsentForCodeAds) {
      setIsVisible(false);
      return;
    }
    setIsVisible(true);
  }, [ad, isRouteAllowed, hasConsentForCodeAds, isNativeApp, isIntrusiveBlocked]);

  useEffect(() => {
    if (!isNativeApp && !isIntrusiveBlocked && isRouteAllowed && ad && isVisible && impressionRecordedRef.current !== ad.id) {
      impressionRecordedRef.current = ad.id;
      adsManagerService.recordImpression(ad.id);
    }
  }, [ad, isVisible, isRouteAllowed, isNativeApp, isIntrusiveBlocked]);

  useEffect(() => {
    if (
      !isNativeApp &&
      !isIntrusiveBlocked &&
      isRouteAllowed &&
      hasConsentForCodeAds &&
      ad &&
      ad.type === 'code' &&
      ad.htmlCode &&
      scriptContainerRef.current
    ) {
      const container = scriptContainerRef.current;
      container.innerHTML = ad.htmlCode;

      const scripts = container.getElementsByTagName('script');
      Array.from(scripts).forEach((oldScript) => {
        const newScript = document.createElement('script');
        Array.from(oldScript.attributes).forEach((attr) => {
          newScript.setAttribute(attr.name, attr.value);
        });
        if (oldScript.innerHTML) {
          newScript.appendChild(document.createTextNode(oldScript.innerHTML));
        }
        if (oldScript.parentNode) {
          oldScript.parentNode.replaceChild(newScript, oldScript);
        }
      });
    }
  }, [ad, isVisible, isRouteAllowed, hasConsentForCodeAds, isNativeApp, isIntrusiveBlocked]);

  if (isNativeApp || isIntrusiveBlocked || !isRouteAllowed || !ad || !ad.enabled || !isVisible) {
    return null;
  }

  const handleClick = () => {
    if (ad) {
      adsManagerService.recordClick(ad.id);
    }
  };

  return (
    <aside
      aria-label="إعلان برعاية — Sponsored Advertisement"
      className={`relative w-full my-2 overflow-hidden ${
        cardStyle
          ? 'p-2.5 rounded-[14px] bg-[#0B0B0F]/90 border border-white/8 hover:border-[#C9A24B]/35 transition'
          : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-[9px] font-mono font-bold text-[#8A8F99] uppercase tracking-wider leading-none">
          إعلان • Ad
        </span>
      </div>

      {ad.type === 'code' ? (
        <div ref={scriptContainerRef} className="w-full overflow-hidden min-h-[60px] flex justify-center items-center" />
      ) : ad.targetUrl ? (
        <a
          href={ad.targetUrl}
          target={ad.targetWindow || '_blank'}
          rel="noopener noreferrer sponsored"
          onClick={handleClick}
          className="block w-full group relative overflow-hidden rounded-xl border border-white/8 hover:border-[#C9A24B]/45 transition cursor-pointer"
        >
          {ad.mediaType === 'video' ? (
            <video
              src={ad.mediaUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full max-h-[168px] sm:max-h-[210px] object-cover rounded-xl"
            />
          ) : (
            <img
              src={ad.mediaUrl}
              alt={ad.name}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[168px] sm:max-h-[210px] object-cover rounded-xl group-hover:scale-[1.01] transition-transform duration-300"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2.5">
            <span className="text-xs font-black text-[#F5F6F8]">{ad.name}</span>
            <span className="px-2.5 py-1 rounded-lg bg-[#C9A24B] text-[#050506] font-black text-[10px] flex items-center gap-1 shadow-md">
              <span>عرض الرابط</span>
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>
      ) : (
        <div className="w-full overflow-hidden rounded-xl border border-white/8">
          {ad.mediaType === 'video' ? (
            <video src={ad.mediaUrl} autoPlay loop muted playsInline className="w-full max-h-[168px] sm:max-h-[210px] object-cover" />
          ) : (
            <img
              src={ad.mediaUrl}
              alt={ad.name}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[168px] sm:max-h-[210px] object-cover"
            />
          )}
        </div>
      )}
    </aside>
  );
};
