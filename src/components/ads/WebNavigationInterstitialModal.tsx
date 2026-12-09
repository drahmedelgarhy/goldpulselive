import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import {
  navigationInterstitialCoordinator,
  type WebInterstitialCreative,
} from '../../services/navigationInterstitialCoordinator';
import { adsManagerService } from '../../services/adsManagerService';

interface WebNavigationInterstitialModalProps {
  language: string;
}

export const WebNavigationInterstitialModal: React.FC<WebNavigationInterstitialModalProps> = ({
  language,
}) => {
  const isAr = language === 'ar';
  const [creative, setCreative] = useState<WebInterstitialCreative | null>(() =>
    navigationInterstitialCoordinator.getActiveWebCreative()
  );

  useEffect(() => {
    const sync = () => setCreative(navigationInterstitialCoordinator.getActiveWebCreative());
    return navigationInterstitialCoordinator.subscribe(sync);
  }, []);

  useEffect(() => {
    if (!creative) return;
    if (creative.adItem) {
      adsManagerService.recordImpression(creative.adItem.id);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        navigationInterstitialCoordinator.dismissWebInterstitial();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [creative]);

  if (!creative || !creative.adItem) return null;

  const ad = creative.adItem;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-gp-overlay="true"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          navigationInterstitialCoordinator.dismissWebInterstitial();
        }
      }}
      className="fixed inset-0 z-[92] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/40 shadow-2xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#111115] border-b border-white/10 flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-bold text-[#8A8F99] uppercase tracking-wider">
            {isAr ? 'إعلان فاصل • Ad' : 'Interstitial Ad'}
          </span>
          <button
            type="button"
            onClick={() => navigationInterstitialCoordinator.dismissWebInterstitial()}
            className="px-3 py-1 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{isAr ? 'تخطي والمتابعة' : 'Continue'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {ad.type === 'code' && ad.htmlCode ? (
            <div
              className="rounded-xl overflow-hidden border border-white/10 bg-[#050506] p-2 text-center"
              dangerouslySetInnerHTML={{ __html: ad.htmlCode }}
            />
          ) : (
            ad.mediaUrl && (
              <a
                href={ad.targetUrl || '#'}
                target={ad.targetWindow || '_blank'}
                rel="noopener noreferrer sponsored"
                onClick={() => adsManagerService.recordClick(ad.id)}
                className="block rounded-xl overflow-hidden border border-white/10"
              >
                <img
                  src={ad.mediaUrl}
                  alt={ad.name}
                  className="w-full max-h-[280px] object-cover"
                />
              </a>
            )
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#F5F6F8] truncate">{ad.name}</span>
            {ad.targetUrl && (
              <a
                href={ad.targetUrl}
                target={ad.targetWindow || '_blank'}
                rel="noopener noreferrer sponsored"
                onClick={() => adsManagerService.recordClick(ad.id)}
                className="px-3 py-1.5 rounded-xl bg-[#17171D] border border-[#C9A24B]/40 text-xs font-bold text-[#DFBE6F] inline-flex items-center gap-1"
              >
                <span>{isAr ? 'زيارة الرابط' : 'Learn More'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
