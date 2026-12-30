import React, { useEffect, useRef, useState } from 'react';
import {
  getIosAdFreeCached,
  getIosSlotFillState,
  isNativeIos,
  registerIosNativeSlotElement,
  scheduleIosNativeSlotSync,
  subscribeIosAdFree,
  subscribeIosSlotFills,
} from '../native/bridges';

interface IosNativeAdSlotProps {
  slotKey: string;
  variant?: 'compact' | 'full';
  priority?: number;
}

export const IosNativeAdSlot: React.FC<IosNativeAdSlotProps> = ({
  slotKey,
  variant = 'compact',
  priority = 8,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [adFree, setAdFree] = useState<boolean>(() => getIosAdFreeCached());
  const [fillState, setFillState] = useState<boolean | undefined>(() => getIosSlotFillState(slotKey));

  useEffect(() => subscribeIosAdFree(setAdFree), []);
  useEffect(
    () =>
      subscribeIosSlotFills(() => {
        setFillState(getIosSlotFillState(slotKey));
      }),
    [slotKey]
  );

  useEffect(() => {
    if (!isNativeIos() || adFree || fillState === false) return;
    const el = containerRef.current;
    if (!el) return;
    const unregister = registerIosNativeSlotElement(slotKey, el, priority);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => scheduleIosNativeSlotSync())
        : null;
    ro?.observe(el);
    window.addEventListener('resize', scheduleIosNativeSlotSync);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', scheduleIosNativeSlotSync);
      unregister();
    };
  }, [slotKey, priority, adFree, fillState]);

  if (!isNativeIos() || adFree || fillState === false) {
    return null;
  }

  const heightPx = variant === 'full' ? 248 : 144;

  return (
    <div
      ref={containerRef}
      style={{ height: `${heightPx}px`, minHeight: `${heightPx}px` }}
      className="w-full rounded-[18px] bg-white/60 dark:bg-[#151921]/60 border border-[#E5E7EB]/70 dark:border-white/8 overflow-hidden"
      aria-hidden="true"
    />
  );
};
