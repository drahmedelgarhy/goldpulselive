/**
 * Pure language preference helpers for GoldPulse Live Web + Native Android app.
 *
 * Rules (Arabic-First Policy):
 * - Arabic ('ar', RTL) is the primary default language on BOTH Website and Native Android App.
 * - On Website (Web): URL locale prefix controls SEO/SSR route language (`/` = Arabic, `/en` = English).
 * - On Native Capacitor App: First install / new install with NO explicit preference MUST default
 *   to Arabic ('ar') without auto-detecting device OS, SIM, IP, or location.
 * - Explicit user/account preferences (stored via `gp_lang_explicit` = '1' or server
 *   `languageExplicit`) are preserved across visits, app restarts, logout, and OTA reloads.
 */

import type { Language } from '../types';

export type AppLanguage = 'ar' | 'en';

export const LANG_STORAGE_KEY = 'goldpulse_lang';
export const LANG_EXPLICIT_STORAGE_KEY = 'gp_lang_explicit';
export const USER_LANG_SYNC_EVENT = 'goldprice:user-language';

export interface ResolveInitialLanguageInput {
  isNativePlatform: boolean;
  urlLocale: Language | null;
  pathname?: string;
  storedLanguage: string | null;
  storedExplicit: string | null;
  websiteDefault?: Language;
}

export function isSearchCrawlerUserAgent(ua?: string): boolean {
  const s = String(ua || (typeof navigator !== 'undefined' ? navigator.userAgent : '')).toLowerCase();
  return /googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|facebookexternalhit|twitterbot|applebot|semrushbot|ahrefsbot|gptbot|oai-searchbot|claudebot|perplexitybot/.test(s);
}

export function normalizeAppLanguage(value: unknown): AppLanguage | null {
  if (value === 'ar' || value === 'en') return value;
  return null;
}

/**
 * Computes initial render language deterministically without device/IP sniffing.
 * - Native Capacitor app: defaults to 'ar' unless the user explicitly chose 'en' or 'ar'.
 * - Website (Web): URL locale controls language (`/` = Arabic, `/en*` = English).
 *   Unprefixed Arabic subpages ALWAYS stay Arabic to preserve SEO canonical parity.
 *   Only on root `/` for a human returning visitor who explicitly saved `'en'`,
 *   returns `'en'` so the provider cleanly syncs URL to `/en`.
 */
export function resolveInitialLanguage(input: ResolveInitialLanguageInput): Language {
  if (input.isNativePlatform) {
    const stored = normalizeAppLanguage(input.storedLanguage);
    const hasExplicitPreference =
      input.storedExplicit === '1' ||
      input.storedExplicit === 'true';
    if (hasExplicitPreference && stored) {
      return stored;
    }
    return 'ar';
  }

  if (input.urlLocale) {
    return input.urlLocale;
  }

  const cleanPath = (input.pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const isRootHome = cleanPath === '/';
  const stored = normalizeAppLanguage(input.storedLanguage);
  const hasExplicit = input.storedExplicit === '1' || input.storedExplicit === 'true';

  if (isRootHome && hasExplicit && stored === 'en' && !isSearchCrawlerUserAgent()) {
    return 'en';
  }

  return input.websiteDefault || 'ar';
}

export interface ResolveNativePreferredLanguageInput {
  storedLanguage: string | null;
  storedExplicit: string | null;
}

export function resolveNativePreferredLanguage(
  input: ResolveNativePreferredLanguageInput
): AppLanguage {
  const stored = normalizeAppLanguage(input.storedLanguage);
  const explicit =
    input.storedExplicit === '1' || input.storedExplicit === 'true';
  return explicit && stored ? stored : 'ar';
}

export interface ResolveServerDefaultLanguageInput {
  requestedLanguage?: unknown;
  isNativeClient?: boolean;
  requestedExplicit?: unknown;
}

/**
 * Determines language & explicitness for newly registered accounts.
 * Both Web and Native clients default to Arabic ('ar') unless the user explicitly chose English.
 */
export function resolveServerNewAccountLanguage(input: ResolveServerDefaultLanguageInput): {
  language: AppLanguage;
  languageExplicit: boolean;
} {
  const reqLang = normalizeAppLanguage(input.requestedLanguage);
  const explicit = Boolean(input.requestedExplicit);
  if (reqLang && (explicit || input.requestedExplicit === undefined)) {
    return {
      language: reqLang,
      languageExplicit: explicit,
    };
  }
  return {
    language: 'ar',
    languageExplicit: false,
  };
}
