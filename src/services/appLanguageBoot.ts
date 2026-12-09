import { Capacitor } from '@capacitor/core';
import {
  LANG_EXPLICIT_STORAGE_KEY,
  LANG_STORAGE_KEY,
  resolveInitialLanguage,
  resolveNativePreferredLanguage,
  type AppLanguage,
} from './languagePreference';
import { extractLocaleFromPath } from '../utils/localeUrl';
import type { Language } from '../types';

export function isNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePreferredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'ar';
  try {
    return resolveNativePreferredLanguage({
      storedLanguage: window.localStorage.getItem(LANG_STORAGE_KEY),
      storedExplicit: window.localStorage.getItem(LANG_EXPLICIT_STORAGE_KEY),
    });
  } catch {
    return 'ar';
  }
}

/**
 * Applies language & RTL/LTR direction onto <html> BEFORE React mounts to prevent LTR flash
 * on clean native Android installs. Defaults to Arabic ('ar', 'rtl') unless the user
 * explicitly chose English (`gp_lang_explicit === '1'`).
 */
export function applyNativeLanguagePreferenceBeforeRender(): Language {
  if (typeof window === 'undefined') return 'ar';
  const isNative = isNativeCapacitorApp();
  let storedLanguage: string | null = null;
  let storedExplicit: string | null = null;

  try {
    storedLanguage = window.localStorage.getItem(LANG_STORAGE_KEY);
    storedExplicit = window.localStorage.getItem(LANG_EXPLICIT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }

  const urlLocale = !isNative ? extractLocaleFromPath(window.location.pathname) : null;
  const resolved = resolveInitialLanguage({
    isNativePlatform: isNative,
    urlLocale,
    pathname: window.location.pathname,
    storedLanguage,
    storedExplicit,
    websiteDefault: 'ar',
  });

  if (isNative && storedLanguage === 'en' && storedExplicit !== '1' && storedExplicit !== 'true') {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, 'ar');
    } catch {
      // ignore storage errors
    }
  }

  if (typeof document !== 'undefined') {
    document.documentElement.lang = resolved;
    document.documentElement.dir = resolved === 'ar' ? 'rtl' : 'ltr';
  }
  return resolved;
}
