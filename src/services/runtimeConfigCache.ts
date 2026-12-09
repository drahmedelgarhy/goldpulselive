import { resolveApiUrl } from './capacitorRuntimeBridge';

let cachedRuntimeConfig: any = null;
let cachedAtMs = 0;
let inflightPromise: Promise<any> | null = null;
const CACHE_TTL_MS = 60_000;

/**
 * Deduplicates /api/platform/runtime-config across AppConfigProvider, appSettingsService, and App.tsx
 * so startup performs 1 shared HTTP request instead of 3 simultaneous calls.
 */
export async function fetchSharedRuntimeConfig(force = false): Promise<any> {
  if (typeof window === 'undefined') return null;

  const now = Date.now();
  if (!force && cachedRuntimeConfig && now - cachedAtMs < CACHE_TTL_MS) {
    return cachedRuntimeConfig;
  }

  if (!force && inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = fetch(resolveApiUrl('/api/platform/runtime-config'))
    .then(async (res) => {
      if (!res.ok) return cachedRuntimeConfig;
      const json = await res.json().catch(() => null);
      if (json) {
        cachedRuntimeConfig = json;
        cachedAtMs = Date.now();
      }
      return json;
    })
    .catch(() => cachedRuntimeConfig)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function invalidateSharedRuntimeConfig(): void {
  cachedAtMs = 0;
}
