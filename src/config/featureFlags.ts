/**
 * Centralized GoldPulse Live Feature Flags Facade
 * ------------------------------------------
 * Single Source of Truth lives on the Backend (`GET /api/public/feature-flags`).
 * Never relies on build-time Vite constants or stale local flags.
 * Completely independent from GoldPulse Live Chart Analyst (`/chart-analyst`).
 */
import {
  remoteFeatureFlagsService,
  useAiAssistantEnabled,
  useRemoteFeatureFlags,
} from '../services/remoteFeatureFlagsService';

export function isAiAssistantEnabled(): boolean {
  return remoteFeatureFlagsService.isAiAssistantEnabled();
}

export { remoteFeatureFlagsService, useAiAssistantEnabled, useRemoteFeatureFlags };
