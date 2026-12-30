import React, { useEffect, useRef, useState } from 'react';
import {
  getExternalMobileShellAdapter,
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
  const extAdapter = getExternalMobileShellAdapter();
  const heightPx = variant === 'full' ? 248 : 144;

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
    const unregister = registerIosNativeSlotElement(slotKey, el, priority, heightPx);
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
  }, [slotKey, priority, adFree, fillState, heightPx]);

  if (adFree) {
    return null;
  }

  if (!isNativeIos() && extAdapter?.renderNativeAdSlot) {
    return <>{extAdapter.renderNativeAdSlot(slotKey, variant, priority) as React.ReactNode}</>;
  }

  if (!isNativeIos() || fillState === false) {
    return null;
  }

  const isFilled = fillState === true;

  return (
    <div
      ref={containerRef}
      style={{
        height: isFilled ? `${heightPx}px` : '0px',
        minHeight: isFilled ? `${heightPx}px` : '0px',
      }}
      className={
        isFilled
          ? 'w-full rounded-2xl bg-white/70 dark:bg-[#10131B]/80 border border-[#E5E7EB]/70 dark:border-[#D4AF37]/20 overflow-hidden transition-[height] duration-200'
          : 'w-full !m-0 !p-0 border-0 h-0 overflow-hidden opacity-0 pointer-events-none'
      }
      aria-hidden="true"
    />
  );
};
