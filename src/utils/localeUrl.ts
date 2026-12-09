import type { Language } from '../types';

/** All 14 supported locale codes (ar is RTL, all others LTR). */
export const LOCALE_CODES: Language[] = [
  'ar', 'en', 'fr', 'de', 'es', 'pt', 'it', 'tr', 'ru', 'zh', 'ja', 'ko', 'hi', 'id',
];

export const DEFAULT_LOCALE: Language = 'ar';

export const isLocaleCode = (value: string | undefined | null): value is Language =>
  !!value && (LOCALE_CODES as string[]).includes(value);

const splitPath = (input: string) => {
  const raw = input || '/';
  const match = raw.match(/^([^?#]*)(.*)$/);
  const pathname = (match?.[1] || '/') || '/';
  const suffix = match?.[2] || '';
  return { pathname: pathname.startsWith('/') ? pathname : `/${pathname}`, suffix };
};

/** Returns the normalized app base prefix without trailing slash ('' on root '/', '/goldpulselive' on GH Pages). */
export function getAppBasePrefix(): string {
  const raw =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.BASE_URL
      ? String((import.meta as any).env.BASE_URL).trim()
      : '/';
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned === '' || cleaned === '/' ? '' : cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

/** Strips the configured Vite BASE_URL prefix from a path when hosted under a subpath. */
export function stripBasePath(input: string): string {
  const basePrefix = getAppBasePrefix();
  const { pathname, suffix } = splitPath(input);
  if (basePrefix && (pathname === basePrefix || pathname.startsWith(`${basePrefix}/`))) {
    const rest = pathname.slice(basePrefix.length) || '/';
    return `${rest.startsWith('/') ? rest : `/${rest}`}${suffix}`;
  }
  return `${pathname}${suffix}`;
}

/** Prefixes a root-relative path with the Vite BASE_URL prefix when hosted under a subpath. */
export function withBasePath(input: string): string {
  const basePrefix = getAppBasePrefix();
  if (!basePrefix || !input.startsWith('/')) return input;
  const { pathname, suffix } = splitPath(input);
  if (pathname === basePrefix || pathname.startsWith(`${basePrefix}/`)) {
    return `${pathname}${suffix}`;
  }
  const prefixed = pathname === '/' ? `${basePrefix}/` : `${basePrefix}${pathname}`;
  return `${prefixed}${suffix}`;
}

/** Returns the locale found as the first path segment, or null for unprefixed routes. */
export function extractLocaleFromPath(path: string): Language | null {
  const { pathname } = splitPath(stripBasePath(path));
  const first = pathname.split('/').filter(Boolean)[0];
  return isLocaleCode(first) ? first : null;
}

/** Removes a leading /{lang} segment. `/en/gold-prices/egypt` -> `/gold-prices/egypt`; `/en` -> `/`. */
export function stripLocalePrefix(path: string): string {
  const { pathname, suffix } = splitPath(stripBasePath(path));
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length > 0 && isLocaleCode(segments[0])) segments.shift();
  const stripped = '/' + segments.join('/');
  const trailing = pathname.length > 1 && pathname.endsWith('/') && segments.length > 0 ? '/' : '';
  return stripped + trailing + suffix;
}

/**
 * Builds the localized path for a language. The default language (ar) keeps the
 * unprefixed canonical URL so existing URLs never break.
 */
export function buildLocalizedPath(path: string, lang: Language): string {
  const { pathname, suffix } = splitPath(stripLocalePrefix(path));
  if (!isLocaleCode(lang) || lang === DEFAULT_LOCALE) return pathname + suffix;
  const base = pathname === '/' ? '' : pathname;
  return `/${lang}${base}${suffix}`;
}

/** Switches the language of the current URL (path + optional search/hash). */
export function switchLocaleUrl(currentPath: string, targetLang: Language): string {
  return buildLocalizedPath(currentPath, targetLang);
}
