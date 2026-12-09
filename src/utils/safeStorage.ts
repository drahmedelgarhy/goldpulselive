/**
 * Safe LocalStorage Utilities to prevent Storage Quota Exceeded exceptions
 */

const HEAVY_KEYS_TO_PRUNE = [
  'goldpulse_ai_analyst_history_v2',
  'goldpulse_ai_analysis_history_v2',
  'goldpulse_ai_analyst_history',
  'goldpulse_ai_logs',
  'goldpulse_chat_messages',
  'goldpulse_chat_messages_v1',
  'goldpulse_admin_notifications',
  'goldpulse_system_logs',
  'goldpulse_market_cache',
  'goldpulse_news_cache'
];

export function safeSetLocalStorage(key: string, value: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;

  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err: unknown) {
    console.warn(`LocalStorage quota warning for key "${key}". Attempting cleanup...`, err);

    // Prune heavy legacy items from localStorage to free up space
    for (const heavyKey of HEAVY_KEYS_TO_PRUNE) {
      if (heavyKey !== key) {
        try {
          localStorage.removeItem(heavyKey);
        } catch (_) {
          // ignore
        }
      }
    }

    // Try again after cleanup
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (secondErr) {
      console.warn(`Failed to set localStorage key "${key}" even after pruning:`, secondErr);
      return false;
    }
  }
}

export function safeGetLocalStorage(key: string): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.error(`Error reading key "${key}" from localStorage:`, e);
    return null;
  }
}

export function safeRemoveLocalStorage(key: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error(`Error removing key "${key}" from localStorage:`, e);
  }
}

/**
 * On App Launch, aggressively purge heavy AI analysis history keys from LocalStorage
 * because they belong strictly in IndexedDB / Server DB.
 */
export function cleanupLegacyLocalStorageKeys(): void {
  for (const heavyKey of HEAVY_KEYS_TO_PRUNE) {
    safeRemoveLocalStorage(heavyKey);
  }
}
