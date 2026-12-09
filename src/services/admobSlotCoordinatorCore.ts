/**
 * Pure slot selection coordinator for GoldPulse Live Native Android AdMob overlays.
 *
 * Ensures multiple mounted AdMobBannerSlot or AdMobNativeSlot placeholders
 * across Home, General pages, and Articles never fight over the native view:
 * only the single best eligible slot for the active route wins and drives the
 * native overlay bounds.
 */

export type AdMobSlotKind = 'banner' | 'native';
export type AdMobBannerVariant = 'banner' | 'medium_rectangle';
export type AdMobNativeVariant = 'native' | 'native_banner';
export type AdMobViewportMode = 'mobile' | 'desktop' | 'any';

export interface SlotRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface RegisteredSlotCandidate {
  slotId: string;
  slotKey: string;
  kind: AdMobSlotKind;
  variant?: AdMobBannerVariant | AdMobNativeVariant;
  routeKey: string;
  priority: number;
  viewportMode: AdMobViewportMode;
  pinnedBottom?: boolean;
  rect: SlotRect;
}

export interface SelectActiveSlotOptions {
  kind: AdMobSlotKind;
  activeRouteKey: string;
  isDesktopViewport: boolean;
  viewportWidth: number;
  viewportHeight: number;
  adsAllowed: boolean;
  currentWinnerId?: string | null;
  /** Optional proximity cap (px outside viewport) so distant off-screen slots do not mount overlays. */
  maxViewportDistancePx?: number;
  /** Optional rect of the other active ad kind (e.g., Native when selecting Banner) to prevent same-viewport crowding. */
  otherActiveSlotRect?: SlotRect | null;
  /** Minimum vertical separation (px) between Banner and Native overlays. */
  minSeparationFromOtherKindPx?: number;
}

function viewportMatches(mode: AdMobViewportMode, isDesktopViewport: boolean): boolean {
  if (mode === 'any') return true;
  return mode === 'desktop' ? isDesktopViewport : !isDesktopViewport;
}

function meetsMinimumGeometry(candidate: RegisteredSlotCandidate): boolean {
  const { kind, variant, rect } = candidate;
  if (!Number.isFinite(rect.width) || !Number.isFinite(rect.height)) return false;
  if (kind === 'banner') {
    if (variant === 'medium_rectangle') {
      return rect.width >= 280 && rect.height >= 240;
    }
    return rect.width >= 200 && rect.height >= 40;
  }
  if (variant === 'native_banner') {
    return rect.width >= 200 && rect.height >= 76;
  }
  return rect.width >= 200 && rect.height >= 170;
}

function isRectOnScreen(rect: SlotRect, viewportHeight: number, viewportWidth: number): boolean {
  const bottom = rect.top + rect.height;
  const right = rect.left + rect.width;
  return bottom > 20 && rect.top < viewportHeight - 20 && right > 0 && rect.left < viewportWidth;
}

function distanceToViewport(rect: SlotRect, viewportHeight: number): number {
  const bottom = rect.top + rect.height;
  if (bottom < 0) return Math.abs(bottom);
  if (rect.top > viewportHeight) return rect.top - viewportHeight;
  return 0;
}

export const PINNED_BOTTOM_MIN_SEPARATION_PX = 24;

function verticalGapBetweenRects(a: SlotRect, b: SlotRect): number {
  const aBottom = a.top + a.height;
  const bBottom = b.top + b.height;
  if (aBottom <= b.top) return b.top - aBottom;
  if (bBottom <= a.top) return a.top - bBottom;
  return -1; // overlapping
}

/**
 * Selects the winning candidate slot for a given ad kind ('banner' | 'native').
 * Priority order:
 * 1. Route & viewport match, valid minimum dimensions, proximity band, and zero collision with other ad kind.
 * 2. On-screen visibility inside current viewport.
 * 3. Sticky hysteresis for the current winner when still on-screen in same priority tier.
 * 4. Higher explicit priority, then closer to viewport / center.
 */
export function selectActiveAdSlot(
  candidates: RegisteredSlotCandidate[],
  options: SelectActiveSlotOptions
): RegisteredSlotCandidate | null {
  if (!options.adsAllowed || !candidates.length) return null;

  const maxDist =
    typeof options.maxViewportDistancePx === 'number' && options.maxViewportDistancePx >= 0
      ? options.maxViewportDistancePx
      : Number.POSITIVE_INFINITY;
  const minSep =
    typeof options.minSeparationFromOtherKindPx === 'number' && options.minSeparationFromOtherKindPx > 0
      ? options.minSeparationFromOtherKindPx
      : 0;

  const eligible = candidates.filter((c) => {
    const routeMatches = Boolean(c.pinnedBottom) || c.routeKey === options.activeRouteKey;
    if (
      c.kind !== options.kind ||
      !routeMatches ||
      !viewportMatches(c.viewportMode, options.isDesktopViewport) ||
      !meetsMinimumGeometry(c)
    ) {
      return false;
    }
    const dist = c.pinnedBottom ? 0 : distanceToViewport(c.rect, options.viewportHeight);
    if (dist > maxDist) return false;

    if (options.otherActiveSlotRect) {
      const gap = verticalGapBetweenRects(c.rect, options.otherActiveSlotRect);
      if (c.pinnedBottom) {
        // Pinned-bottom StickyBottomAdBar MUST yield whenever an on-screen InContentNativeAd scrolls
        // within PINNED_BOTTOM_MIN_SEPARATION_PX (24px) or overlaps it — prevents native overlay collision IVT!
        const otherOnScreen = isRectOnScreen(
          options.otherActiveSlotRect,
          options.viewportHeight,
          options.viewportWidth
        );
        if (otherOnScreen && gap < PINNED_BOTTOM_MIN_SEPARATION_PX) {
          return false;
        }
      } else if (minSep > 0) {
        const bothOnScreen =
          isRectOnScreen(c.rect, options.viewportHeight, options.viewportWidth) &&
          isRectOnScreen(options.otherActiveSlotRect, options.viewportHeight, options.viewportWidth);
        if (gap < 0 || (bothOnScreen && gap < minSep)) {
          return false;
        }
      }
    }
    return true;
  });

  if (eligible.length === 0) return null;
  if (eligible.length === 1) return eligible[0];

  const viewportCenterY = options.viewportHeight / 2;

  const ranked = [...eligible].sort((a, b) => {
    const aVisible = isRectOnScreen(a.rect, options.viewportHeight, options.viewportWidth);
    const bVisible = isRectOnScreen(b.rect, options.viewportHeight, options.viewportWidth);
    if (aVisible !== bVisible) return aVisible ? -1 : 1;

    const aDist = distanceToViewport(a.rect, options.viewportHeight);
    const bDist = distanceToViewport(b.rect, options.viewportHeight);
    if (aDist !== bDist) return aDist - bDist;

    if (a.priority !== b.priority) return b.priority - a.priority;

    // Slight stickiness for the currently active visible slot to avoid scroll jitter
    if (options.currentWinnerId) {
      const aIsWinner = a.slotId === options.currentWinnerId;
      const bIsWinner = b.slotId === options.currentWinnerId;
      if (aIsWinner !== bIsWinner) return aIsWinner ? -1 : 1;
    }

    const aCenterDist = Math.abs(a.rect.top + a.rect.height / 2 - viewportCenterY);
    const bCenterDist = Math.abs(b.rect.top + b.rect.height / 2 - viewportCenterY);
    return aCenterDist - bCenterDist;
  });

  return ranked[0] || null;
}
