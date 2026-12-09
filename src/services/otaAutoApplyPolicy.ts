/**
 * Pure policy engine for Silent OTA Auto-Update in GoldPulse Live Capacitor Android.
 *
 * Ensures compatible staged updates apply silently without user prompt while
 * never interrupting active checkout, chart analysis, payments, full-screen ads,
 * or ongoing interactive sessions, and preventing reload loops.
 */

export const BOOT_APPLY_WINDOW_MS = 10_000;
export const RESUME_APPLY_MIN_BACKGROUND_MS = 120_000;
export const MANDATORY_RESUME_MIN_BACKGROUND_MS = 20_000;

export type OtaApplyTrigger = 'boot_state' | 'sync_staged' | 'resume';

export interface OtaAutoApplyInput {
  trigger: OtaApplyTrigger;
  hasStagedUpdate: boolean;
  targetVersion: string | null | undefined;
  activeBundleId?: string | null;
  nativeVersionName?: string | null;
  isRollback?: boolean;
  mandatory?: boolean;
  alreadyAttempted?: boolean;
  isBusy?: boolean;
  userHasInteracted?: boolean;
  elapsedSinceBootMs?: number;
  backgroundDurationMs?: number;
}

export function parseBaseSemver(ver?: string | null): [number, number, number] | null {
  if (!ver) return null;
  const m = ver.trim().match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isSemverLessThan(
  a: [number, number, number],
  b: [number, number, number]
): boolean {
  if (a[0] !== b[0]) return a[0] < b[0];
  if (a[1] !== b[1]) return a[1] < b[1];
  return a[2] < b[2];
}

export interface OtaAutoApplyDecision {
  shouldApply: boolean;
  reason: string;
}

export const OTA_ATTEMPT_STORAGE_PREFIX = 'gp_ota_apply_attempt:';

export function buildOtaAttemptKey(version: string): string {
  return `${OTA_ATTEMPT_STORAGE_PREFIX}${version.trim()}`;
}

/**
 * Decides whether a staged OTA update should be applied immediately.
 * Follows 8 deterministic priority rules:
 * 1. Require a staged update and non-empty target version.
 * 2. Skip if the target version is already the active bundle.
 * 3. Guard against same-session reload loops for the same target version.
 * 4. Defer while critical/full-screen UX is busy (checkout, payment, analysis, full-screen ad).
 * 5. On boot_state, allow immediate silent apply only inside early non-interactive boot window.
 * 6. On sync_staged, allow immediate silent apply only inside early non-interactive boot window;
 *    otherwise defer to resume or next cold launch so active reading/browsing is uninterrupted.
 * 7. On resume, apply after sufficient background time (shorter for mandatory releases).
 * 8. Default defer for any other unrecognized state.
 */
export function decideOtaApply(input: OtaAutoApplyInput): OtaAutoApplyDecision {
  const version = (input.targetVersion || '').trim();
  if (!input.hasStagedUpdate || !version) {
    return { shouldApply: false, reason: 'no_staged_update' };
  }

  if (input.activeBundleId && input.activeBundleId.trim() === version) {
    return { shouldApply: false, reason: 'already_active' };
  }

  if (
    !input.isRollback &&
    version !== 'builtin' &&
    (!input.activeBundleId || input.activeBundleId.trim() === 'builtin') &&
    input.nativeVersionName
  ) {
    const targetSemver = parseBaseSemver(version);
    const nativeSemver = parseBaseSemver(input.nativeVersionName);
    if (targetSemver && nativeSemver && isSemverLessThan(targetSemver, nativeSemver)) {
      return { shouldApply: false, reason: 'older_than_native_builtin' };
    }
  }

  if (input.alreadyAttempted) {
    return { shouldApply: false, reason: 'attempt_guard_active' };
  }

  if (input.isBusy) {
    return { shouldApply: false, reason: 'busy_critical_flow' };
  }

  const elapsedSinceBootMs = Math.max(0, Number(input.elapsedSinceBootMs ?? 0));
  const interacted = Boolean(input.userHasInteracted);

  if (input.trigger === 'boot_state') {
    if (!interacted && elapsedSinceBootMs <= BOOT_APPLY_WINDOW_MS) {
      return { shouldApply: true, reason: 'boot_safe_window' };
    }
    return {
      shouldApply: false,
      reason: interacted ? 'boot_user_interacted' : 'boot_window_expired',
    };
  }

  if (input.trigger === 'sync_staged') {
    if (!interacted && elapsedSinceBootMs <= BOOT_APPLY_WINDOW_MS) {
      return { shouldApply: true, reason: 'early_sync_safe_window' };
    }
    return { shouldApply: false, reason: 'deferred_for_next_launch_or_resume' };
  }

  if (input.trigger === 'resume') {
    const backgroundDurationMs = Math.max(0, Number(input.backgroundDurationMs ?? 0));
    const minBgMs = input.mandatory
      ? MANDATORY_RESUME_MIN_BACKGROUND_MS
      : RESUME_APPLY_MIN_BACKGROUND_MS;
    if (backgroundDurationMs >= minBgMs) {
      return {
        shouldApply: true,
        reason: input.mandatory ? 'resume_mandatory_safe' : 'resume_idle_safe',
      };
    }
    return { shouldApply: false, reason: 'resume_background_too_short' };
  }

  return { shouldApply: false, reason: 'unknown_trigger' };
}
