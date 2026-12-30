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

  return (
    <aside
      aria-label={isAr ? 'محتوى إعلاني ممول' : 'Sponsored Native Ad'}
      data-admob-slot={slotKey}
      data-admob-variant={variant}
      className={`w-full overflow-hidden rounded-[14px] select-none ${
        fillState.status === 'loaded'
          ? isLight
            ? 'bg-[#FFFDF9]/80'
            : 'bg-[#0B0B0F]/70'
          : 'bg-transparent'
      } ${className}`}
    >
      <div
        ref={containerRef}
        style={
          fillState.renderedHeightDp
            ? { height: `${Math.max(fillState.renderedHeightDp, isCompactBanner ? 136 : 236)}px` }
            : undefined
        }
        className={`w-full rounded-[14px] overflow-hidden ${
          isCompactBanner ? 'h-[144px]' : 'h-[248px]'
        }`}
      />
    </aside>
  );
};
