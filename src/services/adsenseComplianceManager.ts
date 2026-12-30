import { consentManagerService } from './consentManagerService';
import { nativeMobileService } from './nativeMobileService';
import { extractLocaleFromPath, stripLocalePrefix } from '../utils/localeUrl';

export const ADSENSE_PUBLISHER_CLIENT = 'ca-pub-6585513721433011';
const ADSENSE_SCRIPT_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_CLIENT}`;
const ADSENSE_SCRIPT_ID = 'goldprice-adsense-script';

const BLOCKED_ROUTE_PREFIXES = [
  '/admin',
  '/dashboard',
  '/profile',
  '/settings',
  '/checkout',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/buy-tokens',
  '/tokens',
  '/buy-credits',
  '/delete-account',
  '/preview/',
  '/watchlist',
  '/portfolio',
  '/ai-chart-analyst',
  '/chart-analyst',
  '/app',
];

const SAGHA_BLOCKED_SEGMENTS = new Set([
  'sell',
  'my-account',
  'edit-listing',
  'register-shop',
  'search',
  'workspace',
  'subscribe',
  'my-listings',
  'merchant',
  'dashboard',
  'admin',
  'onboarding',
  'auth',
  'upgrade',
]);

class AdsenseComplianceManager {
  private currentEligible = false;
  private scriptInjected = false;
  private listeners: Set<() => void> = new Set();

  constructor() {
    consentManagerService.subscribe(() => {
      if (typeof window !== 'undefined') {
        this.maybeInjectScript();
        this.notify();
      }
    });
  }

  public isRouteEligible(pathname: string, statusCode = 200): boolean {
    if (nativeMobileService.isNativeCapacitor()) return false;
    if (statusCode === 404) return false;

    const locale = extractLocaleFromPath(pathname || '/');
    if (locale !== null && locale !== 'ar' && locale !== 'en') {
      return false;
    }

    const clean = stripLocalePrefix(pathname || '/').split('?')[0].split('#')[0].toLowerCase() || '/';
    if (BLOCKED_ROUTE_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(prefix))) {
      return false;
    }

    if (clean.startsWith('/al-sagha/')) {
      const seg = clean.slice('/al-sagha/'.length).split('/')[0] || '';
      if (SAGHA_BLOCKED_SEGMENTS.has(seg)) return false;
    }

    if (
      clean === '/community/requests' ||
      clean.startsWith('/community/requests/') ||
      clean === '/community/settings' ||
      clean.startsWith('/community/settings/')
    ) {
      return false;
    }

    return true;
  }

  public canRenderAds(pathname?: string, statusCode = 200): boolean {
    if (nativeMobileService.isNativeCapacitor()) return false;
    const targetPath =
      pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
    const norm = (raw: string) =>
      stripLocalePrefix(String(raw || '/').split('?')[0].split('#')[0])
        .toLowerCase()
        .replace(/\/+$/, '') || '/';
    const ssrInit = typeof window !== 'undefined' ? (window as any).__GP_SSR_INIT__ : null;
    const ssrStatus =
      ssrInit && norm(ssrInit.cleanPath) === norm(targetPath)
        ? Number(ssrInit.statusCode || 200)
        : 200;
    const effectiveStatus = statusCode === 404 || ssrStatus === 404 ? 404 : 200;
    if (!this.isRouteEligible(targetPath, effectiveStatus)) return false;
    return true;
  }

  public syncRoute(pathname: string, statusCode = 200): boolean {
    const eligible = this.canRenderAds(pathname, statusCode);
    this.currentEligible = eligible;
    if (eligible) {
      this.maybeInjectScript();
    } else {
      this.removeInjectedScriptOnRestrictedRoute();
    }
    this.notify();
    return eligible;
  }

  private maybeInjectScript(): void {
    if (typeof document === 'undefined' || !this.currentEligible) return;
    if (nativeMobileService.isNativeCapacitor()) return;
    if (
      document.getElementById(ADSENSE_SCRIPT_ID) ||
      document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]') ||
      this.scriptInjected
    ) {
      this.scriptInjected = true;
      return;
    }

    // Consent Mode v2 default-denied governs ad personalization and cookies;
    // do not block loading adsbygoogle.js on eligible web routes so Google AdSense
    // verification and Mediapartners-Google can crawl cleanly.
    const script = document.createElement('script');
    script.id = ADSENSE_SCRIPT_ID;
    script.async = true;
    script.src = ADSENSE_SCRIPT_SRC;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
    this.scriptInjected = true;
  }

  private removeInjectedScriptOnRestrictedRoute(): void {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(ADSENSE_SCRIPT_ID);
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
    this.scriptInjected = false;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
  }
}

export const adsenseComplianceManager = new AdsenseComplianceManager();
export default adsenseComplianceManager;
