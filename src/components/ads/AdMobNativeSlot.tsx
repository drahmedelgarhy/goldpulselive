import React, { useEffect, useRef, useState } from 'react';
import { admobService } from '../../services/admobService';
import type { AdMobNativeVariant, AdMobViewportMode } from '../../services/admobSlotCoordinatorCore';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';

interface AdMobNativeSlotProps {
  slotKey?: string;
  variant?: AdMobNativeVariant;
  priority?: number;
  viewportMode?: AdMobViewportMode;
  routeKey?: string;
  className?: string;
}

export const AdMobNativeSlot: React.FC<AdMobNativeSlotProps> = ({
  slotKey = 'default:native',
  variant = 'native',
  priority = 5,
  viewportMode = 'mobile',
  routeKey,
  className = '',
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const containerRef = useRef<HTMLDivElement>(null);

  const [canShow, setCanShow] = useState<boolean>(() => {
    if (!admobService.isSlotMountingAllowed('native') || typeof window === 'undefined') return false;
    if (viewportMode === 'any') return true;
    const isDesktop = window.innerWidth >= 1024;
    return viewportMode === 'desktop' ? isDesktop : !isDesktop;
  });
  const [fillState, setFillState] = useState(() => admobService.getSlotVisualState('native', slotKey));

  useEffect(() => {
    const computeVisibility = () => {
      setFillState(admobService.getSlotVisualState('native', slotKey));
      if (!admobService.isSlotMountingAllowed('native') || typeof window === 'undefined') {
        setCanShow(false);
        return;
      }
      if (viewportMode === 'any') {
        setCanShow(true);
        return;
      }
      const isDesktop = window.innerWidth >= 1024;
      setCanShow(viewportMode === 'desktop' ? isDesktop : !isDesktop);
    };

    computeVisibility();
    const unsub = admobService.subscribe(computeVisibility);
    window.addEventListener('resize', computeVisibility);
    return () => {
      unsub();
      window.removeEventListener('resize', computeVisibility);
    };
  }, [viewportMode, slotKey]);

  useEffect(() => {
    if (!canShow) return;
    const el = containerRef.current;
    if (!el) return;

    const unregister = admobService.registerSlot({
      slotKey,
      kind: 'native',
      variant,
      routeKey: routeKey || admobService.getCurrentRouteKey(),
      priority,
      viewportMode,
      element: el,
    });

    const sync = () => admobService.scheduleSlotSync();
    const t1 = window.setTimeout(sync, 250);
    const t2 = window.setTimeout(sync, 950);
    window.addEventListener('load', sync);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => sync())
        : null;
    if (ro) ro.observe(el);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(() => sync(), { threshold: [0, 0.2] })
        : null;
    if (io) io.observe(el);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('load', sync);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      unregister();
    };
  }, [canShow, slotKey, variant, priority, viewportMode, routeKey, resolvedTheme, language]);

  if (!canShow || fillState.status === 'failed') return null;

  const isCompactBanner = variant === 'native_banner';
  const isFilled = fillState.status === 'loaded';
  const filledHeightPx = fillState.renderedHeightDp
    ? Math.max(fillState.renderedHeightDp, isCompactBanner ? 136 : 236)
    : isCompactBanner
    ? 144
    : 248;

  return (
    <aside
      aria-label={isAr ? 'محتوى إعلاني ممول' : 'Sponsored Native Ad'}
      data-admob-slot={slotKey}
      data-admob-variant={variant}
      className={
        isFilled
          ? `w-full overflow-hidden rounded-2xl select-none transition-[height] duration-200 ${
              isLight
                ? 'bg-white/75 border border-[#E5E7EB]/70'
                : 'bg-[#0B0E14]/85 border border-[#D4AF37]/20'
            } ${className}`
          : 'w-full !m-0 !p-0 border-0 h-0 overflow-hidden opacity-0 pointer-events-none'
      }
    >
      <div
        ref={containerRef}
        style={{
          height: isFilled ? `${filledHeightPx}px` : '0px',
          minHeight: isFilled ? `${filledHeightPx}px` : '0px',
        }}
        className="w-full rounded-2xl overflow-hidden"
      />
    </aside>
  );
};
