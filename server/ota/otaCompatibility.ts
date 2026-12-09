export const DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE = 3;

export interface OtaRangeLike {
  minAndroidVersionCode?: number;
  maxAndroidVersionCode?: number;
  publishedAt?: string;
  createdAt?: string;
}

export interface EffectiveOtaRange {
  min: number;
  /** 0 means unbounded upper versionCode; any positive integer is inclusive. */
  max: number;
}

/**
 * Extracts [major, minor, patch] from a version string like "1.5.1" or "1.3.0-ota.1".
 * Returns null for "builtin", empty, or unparseable strings.
 */
export function parseSemverCore(raw: unknown): [number, number, number] | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'builtin') return null;
  const match = trimmed.match(/^v?(\d+)\.(\d+)(?:\.(\d+))?/i);
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = match[3] !== undefined ? Number.parseInt(match[3], 10) : 0;
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return null;
  }
  return [major, minor, patch];
}

/**
 * Returns true when both otaVersion and nativeAppVersion contain valid semver cores
 * and otaVersion's [major, minor, patch] is strictly older than nativeAppVersion's.
 * Example: otaVersion="1.3.0-ota.1", nativeAppVersion="1.5.0" -> true.
 * Example: otaVersion="1.5.1-ota.1", nativeAppVersion="1.5.1" -> false.
 */
export function isOtaVersionOlderThanNative(
  otaVersion: unknown,
  nativeAppVersion: unknown
): boolean {
  const ota = parseSemverCore(otaVersion);
  const nat = parseSemverCore(nativeAppVersion);
  if (!ota || !nat) return false;
  if (ota[0] !== nat[0]) return ota[0] < nat[0];
  if (ota[1] !== nat[1]) return ota[1] < nat[1];
  return ota[2] < nat[2];
}

/**
 * Normalizes the configured native bundle baseline versionCode.
 * Any pre-baseline OTA bundle (minAndroidVersionCode < baseline) is
 * automatically capped so it cannot be served to binaries >= baseline.
 */
export function normalizeBaseline(raw: unknown): number {
  const parsed =
    typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE;
  }
  return Math.min(100000, Math.trunc(parsed));
}

/**
 * Computes the effective serving Android versionCode range of a release
 * without mutating its signed metadata (minAndroidVersionCode / maxAndroidVersionCode).
 */
export function effectiveServingRange(
  release: OtaRangeLike,
  baselineVc: number = DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE
): EffectiveOtaRange | null {
  const baseline = normalizeBaseline(baselineVc);
  const min = Math.max(1, Math.trunc(Number(release.minAndroidVersionCode || 1)));
  const signedMaxRaw = Math.trunc(Number(release.maxAndroidVersionCode || 0));
  const signedMax = signedMaxRaw > 0 ? signedMaxRaw : 0;

  if (min < baseline) {
    const baselineCap = baseline - 1;
    const effMax = signedMax > 0 ? Math.min(signedMax, baselineCap) : baselineCap;
    if (min > effMax) {
      return null;
    }
    return { min, max: effMax };
  }

  if (signedMax > 0 && min > signedMax) {
    return null;
  }
  return { min, max: signedMax };
}

export function rangesOverlap(
  minA: number,
  maxA: number,
  minB: number,
  maxB: number
): boolean {
  const effMaxA = maxA > 0 ? maxA : Number.MAX_SAFE_INTEGER;
  const effMaxB = maxB > 0 ? maxB : Number.MAX_SAFE_INTEGER;
  return minA <= effMaxB && minB <= effMaxA;
}

export function effectiveRangesOverlap(
  releaseA: OtaRangeLike,
  releaseB: OtaRangeLike,
  baselineVc: number = DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE
): boolean {
  const rangeA = effectiveServingRange(releaseA, baselineVc);
  const rangeB = effectiveServingRange(releaseB, baselineVc);
  if (!rangeA || !rangeB) {
    return false;
  }
  return rangesOverlap(rangeA.min, rangeA.max, rangeB.min, rangeB.max);
}

export function isServableToNative(
  release: OtaRangeLike,
  nativeVersionCode: number,
  baselineVc: number = DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE
): boolean {
  const vc = Math.trunc(Number(nativeVersionCode));
  if (!Number.isFinite(vc) || vc < 1) {
    return false;
  }
  const range = effectiveServingRange(release, baselineVc);
  if (!range) {
    return false;
  }
  if (vc < range.min) {
    return false;
  }
  if (range.max > 0 && vc > range.max) {
    return false;
  }
  return true;
}

function getReleaseTimestampMs(release: OtaRangeLike): number {
  const raw = release.publishedAt || release.createdAt;
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Selects the highest-priority release from an already-filtered list.
 * Prefers the highest minAndroidVersionCode, then the newest publishedAt/createdAt timestamp.
 */
export function pickPreferredRelease<T extends OtaRangeLike>(
  releases: readonly T[]
): T | undefined {
  if (releases.length === 0) {
    return undefined;
  }
  let best = releases[0];
  let bestMin = Math.max(1, Math.trunc(Number(best.minAndroidVersionCode || 1)));
  let bestTime = getReleaseTimestampMs(best);

  for (let i = 1; i < releases.length; i++) {
    const candidate = releases[i];
    const candMin = Math.max(1, Math.trunc(Number(candidate.minAndroidVersionCode || 1)));
    const candTime = getReleaseTimestampMs(candidate);
    if (candMin > bestMin || (candMin === bestMin && candTime > bestTime)) {
      best = candidate;
      bestMin = candMin;
      bestTime = candTime;
    }
  }
  return best;
}
