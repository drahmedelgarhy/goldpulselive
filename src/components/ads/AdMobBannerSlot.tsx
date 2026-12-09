import React, { useEffect, useRef, useState } from 'react';
import { admobService } from '../../services/admobService';
import type { AdMobBannerVariant, AdMobViewportMode } from '../../services/admobSlotCoordinatorCore';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';

interface AdMobBannerSlotProps {
  slotKey?: string;
  variant?: AdMobBannerVariant;
  priority?: number;
  viewportMode?: AdMobViewportMode;
  routeKey?: string;
  pinnedBottom?: boolean;
  className?: string;
  onFillStateChange?: (status: 'idle' | 'loaded' | 'failed', heightDp: number) => void;
}

export const AdMobBannerSlot: React.FC<AdMobBannerSlotProps> = ({
  slotKey = 'default:banner',
  variant = 'banner',
  priority = 5,
  viewportMode = 'mobile',
  routeKey,
  pinnedBottom = false,
  className = '',
  onFillStateChange,
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const containerRef = useRef<HTMLDivElement>(null);

  const [canShow, setCanShow] = useState<boolean>(() => {
    if (!admobService.isSlotMountingAllowed('banner') || typeof window === 'undefined') return false;
    if (viewportMode === 'any') return true;
    const isDesktop = window.innerWidth >= 1024;
    return viewportMode === 'desktop' ? isDesktop : !isDesktop;
  });
  const [fillState, setFillState] = useState(() => admobService.getSlotVisualState('banner', slotKey));

  useEffect(() => {
    const computeVisibility = () => {
      const nextState = admobService.getSlotVisualState('banner', slotKey);
      setFillState(nextState);
      onFillStateChange?.(nextState.status, nextState.renderedHeightDp || 0);
      if (!admobService.isSlotMountingAllowed('banner') || typeof window === 'undefined') {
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
      kind: 'banner',
      variant,
      routeKey: routeKey || admobService.getCurrentRouteKey(),
      priority,
      viewportMode,
      pinnedBottom,
      element: el,
    });

    const sync = () => admobService.scheduleSlotSync();
    const t1 = window.setTimeout(sync, 200);
    const t2 = window.setTimeout(sync, 900);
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
  }, [canShow, slotKey, variant, priority, viewportMode, routeKey, pinnedBottom, resolvedTheme, language]);

  if (!canShow || fillState.status === 'failed') return null;

  const isMrec = variant === 'medium_rectangle';

  return (
    <aside
      aria-label={isAr ? 'إعلان بانر' : 'Banner Advertisement'}
      data-admob-slot={slotKey}
      data-admob-variant={variant}
      className={`w-full overflow-hidden rounded-[14px] px-1.5 py-1 select-none ${
        fillState.status === 'loaded'
          ? isLight
            ? 'bg-[#F9F4E8]/80 border border-[#E4D8BF]'
            : 'bg-[#0A0A0E]/80 border border-white/[0.07]'
          : 'bg-transparent'
      } ${className}`}
    >
      {fillState.status === 'loaded' && (
        <div className="flex items-center justify-between px-1 pb-0.5">
          <span
            className={`text-[8.5px] font-bold uppercase tracking-wider leading-none ${
              isLight ? 'text-[#7A6B4F]' : 'text-[#8A8F99]'
            }`}
          >
            {isAr ? 'إعلان' : 'Ad'}
          </span>
        </div>
      )}
      <div
        ref={containerRef}
        style={
          fillState.renderedHeightDp
            ? { height: `${Math.max(fillState.renderedHeightDp + 2, isMrec ? 250 : 52)}px` }
            : undefined
        }
        className={`w-full rounded-xl overflow-hidden ${
          isMrec ? 'h-[252px] max-w-[336px] mx-auto' : 'h-[58px]'
        }`}
      />
    </aside>
  );
};
