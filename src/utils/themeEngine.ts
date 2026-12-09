import { ThemeMode, ThemePreference } from '../types';
import { safeGetLocalStorage, safeSetLocalStorage } from './safeStorage';

export const THEME_STORAGE_KEY = 'goldpulselive_theme_preference';
export const LEGACY_THEME_STORAGE_KEY = 'goldpulse_theme';

export function isValidThemePreference(val: unknown): val is ThemePreference {
  return val === 'light' || val === 'dark' || val === 'auto';
}

export function getCairoHour(date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const hourStr = parts.find((p) => p.type === 'hour')?.value;
    if (hourStr !== undefined) {
      const parsed = Number.parseInt(hourStr, 10);
      if (Number.isFinite(parsed)) {
        return parsed === 24 ? 0 : parsed;
      }
    }
  } catch {
    // Fallback if ICU timezone data is restricted
  }
  return (date.getUTCHours() + 2) % 24;
}

export function getCairoFormattedTime(date: Date = new Date(), locale = 'ar-EG'): string {
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    const h = String(getCairoHour(date)).padStart(2, '0');
    const m = String(date.getUTCMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

export function resolveAutoCairoTheme(date: Date = new Date()): ThemeMode {
  const hour = getCairoHour(date);
  return hour >= 6 && hour <= 20 ? 'light' : 'dark';
}

/**
 * Pure White & Radiant Gold ('light') is the official default identity of GoldPulse Live (نبض الذهب مباشر).
 */
export function getStoredThemePreference(): ThemePreference {
  const saved = safeGetLocalStorage(THEME_STORAGE_KEY);
  if (isValidThemePreference(saved)) return saved;
  return 'light';
}

export function saveThemePreference(pref: ThemePreference): void {
  if (!isValidThemePreference(pref)) return;
  safeSetLocalStorage(THEME_STORAGE_KEY, pref);
  if (pref === 'light' || pref === 'dark') {
    safeSetLocalStorage(LEGACY_THEME_STORAGE_KEY, pref);
  } else {
    safeSetLocalStorage(LEGACY_THEME_STORAGE_KEY, 'auto');
  }
}

export function resolveThemePreference(pref: ThemePreference, date: Date = new Date()): ThemeMode {
  if (pref === 'light') return 'light';
  if (pref === 'dark') return 'dark';
  return resolveAutoCairoTheme(date);
}

export function applyResolvedThemeToDocument(pref: ThemePreference, resolved: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  root.dataset.theme = resolved;
  root.dataset.themePreference = pref;
  root.style.colorScheme = resolved;

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', resolved === 'light' ? '#FFFFFF' : '#12100C');
  }
}
