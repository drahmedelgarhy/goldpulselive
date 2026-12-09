import { APP_CONFIG } from '../config/appConfig';
import {
  buildLocalizedPath,
  extractLocaleFromPath,
  isLocaleCode,
  stripLocalePrefix,
} from './localeUrl';
import type { Language } from '../types';

export interface SeoOptions {
  title: string;
  description: string;
  canonicalUrl?: string;
  ogImage?: string;
  ogType?: string;
  keywords?: string[];
  schemas?: object[];
  /** Supports single JSON-LD object or array alongside `schemas`. */
  jsonLd?: object | object[];
  /** Optional explicit list of translated locales for single-language articles (defaults to ['ar', 'en']). */
  availableLangs?: string[];
  /** When true adds <meta name="robots" content="noindex,nofollow">; removed when false/undefined. */
  noIndex?: boolean;
  /** Current language (defaults to the /{lang} URL prefix, then html lang). */
  lang?: string;
}

const BASE = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');

/**
 * Normalizes any URL or path into an absolute canonical URL without query params,
 * fragments, duplicate slashes, or trailing slashes (except root `/`).
 */
export const normalizeCanonicalUrl = (urlOrPath: string): string => {
  const raw = (urlOrPath || '/').trim();
  let pathname = '/';
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      pathname = u.pathname || '/';
    } catch {
      pathname = '/';
    }
  } else {
    pathname = raw.split('?')[0].split('#')[0] || '/';
  }
  pathname = pathname.replace(/\/{2,}/g, '/');
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, '');
  return `${BASE}${pathname}`;
};

export interface HreflangBuildOptions {
  currentLang?: string;
  availableLangs?: string[];
}

/**
 * Builds absolute reciprocal hreflang alternates (`ar`, `en`, and `x-default` by default,
 * plus self-referencing `currentLang` if viewing a secondary UI shell locale, or restricted
 * to `availableLangs` for single-language editorial articles).
 */
export const buildHreflangAlternates = (
  urlOrPath: string,
  opts?: HreflangBuildOptions
): { hreflang: string; href: string }[] => {
  let cleanPathname = urlOrPath || '/';
  if (/^https?:\/\//i.test(cleanPathname)) {
    try {
      const u = new URL(cleanPathname);
      cleanPathname = u.pathname || '/';
    } catch {
      cleanPathname = '/';
    }
  } else {
    cleanPathname = cleanPathname.split('?')[0].split('#')[0] || '/';
  }

  const unprefixed = stripLocalePrefix(cleanPathname);
  // Only expose verified complete bilingual alternates ('ar', 'en') in hreflang tags.
  // Incomplete UI-shell prefixes stay noindex and point canonical/x-default to complete versions.
  const rawLangs = (
    opts?.availableLangs && opts.availableLangs.length > 0
      ? opts.availableLangs
      : ['ar', 'en']
  ).filter((code) => code === 'ar' || code === 'en');
  if (rawLangs.length === 0) {
    rawLangs.push('ar', 'en');
  }

  const uniqueLangs = Array.from(new Set(rawLangs.filter((c) => isLocaleCode(c)))) as Language[];
  const effectiveLangs: Language[] = uniqueLangs.length > 0 ? uniqueLangs : ['ar', 'en'];

  const list: { hreflang: string; href: string }[] = effectiveLangs.map((code) => ({
    hreflang: code,
    href: BASE + buildLocalizedPath(unprefixed, code),
  }));

  const defaultTargetLang: Language = effectiveLangs.includes('ar')
    ? 'ar'
    : effectiveLangs[0] || 'ar';

  list.push({
    hreflang: 'x-default',
    href: BASE + buildLocalizedPath(unprefixed, defaultTargetLang),
  });

  return list;
};

const stripInnerSchemaContext = (item: object): object => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const copy = { ...(item as Record<string, unknown>) };
  if ('@context' in copy) {
    delete copy['@context'];
  }
  return copy;
};

const toAbsoluteMediaUrl = (rawUrl?: string): string => {
  if (!rawUrl || !rawUrl.trim()) return `${BASE}/og-goldpulselive.png`;
  const trimmed = rawUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${BASE}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
};

export const updateHeadMetaData = (options: SeoOptions) => {
  if (typeof document === 'undefined') return;

  // Title — prevent duplicate "| نبض الذهب مباشر | نبض الذهب مباشر" or "| أسعار الذهب" suffixing
  const rawTitle = (options.title || '').trim();
  const officialSiteName = APP_CONFIG.OFFICIAL_SITE_NAME || 'نبض الذهب مباشر | GoldPulse Live';
  const hasBrandAlready = /نبض\s*الذهب|\b(goldpulse|gold\s*pulse|goldprice)\b/i.test(rawTitle);
  const fullTitle =
    !rawTitle
      ? officialSiteName
      : hasBrandAlready
        ? rawTitle
        : `${rawTitle} | نبض الذهب مباشر`;
  document.title = fullTitle;

  const setMetaTag = (selector: string, attrName: string, attrVal: string, content: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  // Standard Meta
  setMetaTag('meta[name="description"]', 'name', 'description', options.description);

  if (options.keywords && options.keywords.length > 0) {
    setMetaTag('meta[name="keywords"]', 'name', 'keywords', options.keywords.join(', '));
  }

  // Locale (enforce governance: only 'ar' and 'en' are complete indexable languages)
  const pathLang =
    typeof window !== 'undefined' ? extractLocaleFromPath(window.location.pathname) : null;
  const lang = options.lang || pathLang || document.documentElement.lang || 'ar';
  const isCompleteLocale = lang === 'ar' || lang === 'en';
  const ogLocale = lang === 'ar' ? 'ar_AR' : lang === 'en' ? 'en_US' : String(lang);

  // Robots (noindex support + incomplete UI-shell locale governance)
  if (options.noIndex) {
    setMetaTag('meta[name="robots"]', 'name', 'robots', 'noindex,nofollow');
  } else if (!isCompleteLocale) {
    setMetaTag('meta[name="robots"]', 'name', 'robots', 'noindex, follow');
  } else {
    setMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
  }

  // Open Graph Tags
  const rawCanonical = options.canonicalUrl || '';
  const normalizedInputCanonical = rawCanonical ? normalizeCanonicalUrl(rawCanonical) : '';
  const governedCanonical =
    normalizedInputCanonical && !isCompleteLocale
      ? normalizeCanonicalUrl(stripLocalePrefix(new URL(normalizedInputCanonical).pathname))
      : normalizedInputCanonical;
  const ogUrl = governedCanonical || `${BASE}/`;
  const ogImg = toAbsoluteMediaUrl(options.ogImage);
  const ogTp = options.ogType || 'website';

  setMetaTag('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', options.description);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', ogUrl);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImg);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', ogTp);
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', officialSiteName);
  setMetaTag('meta[property="og:locale"]', 'property', 'og:locale', ogLocale);

  // Twitter Card Tags
  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', options.description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImg);

  // Canonical Link + Reciprocal Hreflang Alternates (only complete indexable languages 'ar' & 'en')
  if (governedCanonical && !options.noIndex && isCompleteLocale) {
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', governedCanonical);

    const alternates = buildHreflangAlternates(governedCanonical, {
      currentLang: String(lang),
      availableLangs: options.availableLangs,
    });
    const wanted = new Set(alternates.map((a) => a.hreflang));
    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => {
      if (!wanted.has(el.getAttribute('hreflang') || '')) el.parentNode?.removeChild(el);
    });
    alternates.forEach(({ hreflang, href }) => {
      let altEl = document.querySelector(`link[rel="alternate"][hreflang="${hreflang}"]`);
      if (!altEl) {
        altEl = document.createElement('link');
        altEl.setAttribute('rel', 'alternate');
        altEl.setAttribute('hreflang', hreflang);
        document.head.appendChild(altEl);
      }
      altEl.setAttribute('href', href);
    });
  } else if (options.noIndex || !isCompleteLocale) {
    document.querySelectorAll('link[rel="canonical"]').forEach((el) => {
      el.parentNode?.removeChild(el);
    });
    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => {
      el.parentNode?.removeChild(el);
    });
  }

  // Merge both `schemas` and `jsonLd` into unified Schema.org @graph
  const mergedSchemas: object[] = [];
  if (Array.isArray(options.schemas)) {
    for (const s of options.schemas) {
      if (s && typeof s === 'object') mergedSchemas.push(stripInnerSchemaContext(s));
    }
  }
  if (options.jsonLd) {
    const extra = Array.isArray(options.jsonLd) ? options.jsonLd : [options.jsonLd];
    for (const s of extra) {
      if (s && typeof s === 'object') mergedSchemas.push(stripInnerSchemaContext(s));
    }
  }

  let scriptTag = document.querySelector('script[id="seo-structured-data"]');
  if (options.noIndex) {
    document.querySelectorAll('head script[type="application/ld+json"]').forEach((el) => {
      el.parentNode?.removeChild(el);
    });
  } else if (mergedSchemas.length > 0) {
    // Only replace server-injected JSON-LD when client explicitly provides schemas;
    // otherwise preserve SSR Organization/WebSite/Breadcrumb/Article JSON-LD!
    document.querySelectorAll('head script[type="application/ld+json"]:not([id="seo-structured-data"])').forEach((el) => {
      el.parentNode?.removeChild(el);
    });
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.setAttribute('id', 'seo-structured-data');
      scriptTag.setAttribute('type', 'application/ld+json');
      document.head.appendChild(scriptTag);
    }
    scriptTag.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': mergedSchemas,
    });
  }
};
