import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

const DEFAULT_API_ORIGIN = 'https://goldpulselive.com';

let nativeAndroidVersionCodeCached = 0;
let nativeAndroidVersionNameCached = '';
const appUpdateRequiredListeners = new Set<(payload: Record<string, any>) => void>();

export function setNativeAndroidVersionContext(versionCode: number, versionName?: string): void {
  if (Number.isFinite(versionCode) && versionCode > 0) {
    nativeAndroidVersionCodeCached = Math.floor(versionCode);
  }
  if (typeof versionName === 'string' && versionName.trim()) {
    nativeAndroidVersionNameCached = versionName.trim();
  }
}

export function getNativeAndroidVersionContext(): { versionCode: number; versionName: string } {
  return {
    versionCode: nativeAndroidVersionCodeCached,
    versionName: nativeAndroidVersionNameCached,
  };
}

export function onAppUpdateRequiredResponse(
  listener: (payload: Record<string, any>) => void
): () => void {
  appUpdateRequiredListeners.add(listener);
  return () => {
    appUpdateRequiredListeners.delete(listener);
  };
}

function notifyAppUpdateRequired(payload: Record<string, any>): void {
  appUpdateRequiredListeners.forEach((fn) => {
    try {
      fn(payload);
    } catch {
      // ignore listener errors
    }
  });
}

function normalizeOrigin(raw?: string | null): string {
  const candidate = String(raw || '').trim().replace(/\/+$/, '');
  if (!candidate) return DEFAULT_API_ORIGIN;
  try {
    const parsed = new URL(candidate);
    const allowLocalHttpDebug =
      typeof import.meta !== 'undefined' &&
      (import.meta as any).env?.VITE_ALLOW_LOCAL_HTTP_DEBUG === 'true';
    const isLoopbackHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '10.0.2.2';
    if (
      parsed.protocol === 'http:' &&
      (!isLoopbackHost || (Capacitor.isNativePlatform() && !allowLocalHttpDebug))
    ) {
      parsed.protocol = 'https:';
    }
    return parsed.origin;
  } catch {
    return DEFAULT_API_ORIGIN;
  }
}

export function getMobileApiBaseUrl(): string {
  const envBase =
    typeof import.meta !== 'undefined' && (import.meta as any).env
      ? (import.meta as any).env.VITE_MOBILE_API_BASE_URL
      : '';
  return normalizeOrigin(envBase);
}

function shouldProxyToRemoteBackend(pathname: string): boolean {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/uploads' ||
    pathname.startsWith('/uploads/') ||
    pathname === '/ads.txt' ||
    pathname === '/app-ads.txt'
  );
}

function isRemoteDocumentPath(pathname: string): boolean {
  return (
    shouldProxyToRemoteBackend(pathname) ||
    pathname === '/sitemap.xml' ||
    pathname.endsWith('-sitemap.xml') ||
    pathname === '/robots.txt' ||
    pathname.startsWith('/.well-known/')
  );
}

export function resolveApiUrl(rawUrl: string): string {
  if (!rawUrl || typeof window === 'undefined') return rawUrl;
  if (!Capacitor.isNativePlatform()) return rawUrl;

  const base = getMobileApiBaseUrl();
  if (rawUrl.startsWith('/')) {
    const [pathOnly] = rawUrl.split(/[?#]/);
    return shouldProxyToRemoteBackend(pathOnly) ? `${base}${rawUrl}` : rawUrl;
  }

  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin === window.location.origin && shouldProxyToRemoteBackend(parsed.pathname)) {
      return `${base}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Preserve non-URL strings unchanged
  }
  return rawUrl;
}

export function parseGoldPriceDeepLink(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (/^(javascript|data|file|vbscript):/i.test(trimmed)) return null;
  try {
    if (/^goldprice:\/\//i.test(trimmed)) {
      // Examples: goldprice://open/gold-prices/egypt or goldprice://gold-prices/egypt
      const normalized = trimmed
        .replace(/^goldprice:\/\/open\/?/i, 'https://goldpulselive.com/')
        .replace(/^goldprice:\/\//i, 'https://goldpulselive.com/');
      const parsed = new URL(normalized);
      const cleanPathname = (parsed.pathname || '/').replace(/\/{2,}/g, '/');
      if (cleanPathname.includes('..')) return '/';
      return `${cleanPathname.startsWith('/') ? cleanPathname : `/${cleanPathname}`}${parsed.search}`;
    }

    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (host === 'goldpulselive.com' || host === 'www.goldpulselive.com') {
      if (parsed.pathname.startsWith('/__/auth')) {
        return null;
      }
      const cleanPathname = (parsed.pathname || '/').replace(/\/{2,}/g, '/');
      if (cleanPathname.includes('..')) return '/';
      return `${cleanPathname.startsWith('/') ? cleanPathname : `/${cleanPathname}`}${parsed.search}`;
    }
  } catch {
    return null;
  }
  return null;
}

function resolveExternalCustomTabTarget(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (Capacitor.isNativePlatform() && parsed.origin === window.location.origin) {
      return `${getMobileApiBaseUrl()}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Non-http(s) scheme (tel:, mailto:, etc.)
  }
  return null;
}

const SAFE_NON_HTTP_EXTERNAL_SCHEME = /^(mailto|tel|sms):/i;

export async function openExternalUrlInCustomTab(rawUrl: string): Promise<void> {
  if (!rawUrl || typeof window === 'undefined') return;
  const trimmed = rawUrl.trim();
  if (!trimmed || /^(javascript|data|file|intent|vbscript):/i.test(trimmed)) return;

  const httpTarget = resolveExternalCustomTabTarget(trimmed);
  if (httpTarget && Capacitor.isNativePlatform()) {
    await Browser.open({
      url: httpTarget,
      toolbarColor: '#050506',
      presentationStyle: 'fullscreen',
    });
    return;
  }

  if (Capacitor.isNativePlatform()) {
    if (SAFE_NON_HTTP_EXTERNAL_SCHEME.test(trimmed)) {
      window.location.href = trimmed;
    }
  } else if (httpTarget || SAFE_NON_HTTP_EXTERNAL_SCHEME.test(trimmed)) {
    window.open(httpTarget || trimmed, '_blank', 'noopener,noreferrer');
  }
}

function dispatchInternalDeepLink(path: string): void {
  window.dispatchEvent(new CustomEvent('goldprice:native-deeplink', { detail: { path } }));
}

function handleNativeNavigationTarget(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.startsWith('#') || rawUrl.startsWith('javascript:')) return false;

  const deepLinkPath = parseGoldPriceDeepLink(rawUrl);
  if (deepLinkPath) {
    const [pathOnly] = deepLinkPath.split(/[?#]/);
    if (isRemoteDocumentPath(pathOnly)) {
      void openExternalUrlInCustomTab(`${getMobileApiBaseUrl()}${deepLinkPath}`);
    } else {
      dispatchInternalDeepLink(deepLinkPath);
    }
    return true;
  }

  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin === window.location.origin) {
      if (isRemoteDocumentPath(parsed.pathname)) {
        void openExternalUrlInCustomTab(`${getMobileApiBaseUrl()}${parsed.pathname}${parsed.search}${parsed.hash}`);
      } else {
        dispatchInternalDeepLink(`${parsed.pathname}${parsed.search}`);
      }
      return true;
    }

    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      void openExternalUrlInCustomTab(parsed.toString());
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function headersInitToRecord(headersInit?: HeadersInit): Record<string, string> {
  const record: Record<string, string> = {};
  if (!headersInit) return record;
  if (typeof Headers !== 'undefined' && headersInit instanceof Headers) {
    headersInit.forEach((value, key) => {
      record[key] = value;
    });
    return record;
  }
  if (Array.isArray(headersInit)) {
    for (const [key, value] of headersInit) {
      record[String(key)] = String(value);
    }
    return record;
  }
  for (const [key, value] of Object.entries(headersInit)) {
    if (value !== undefined) {
      record[key] = String(value);
    }
  }
  return record;
}

function shouldUseNativeHttpFallback(
  targetUrl: string,
  headersRecord: Record<string, string>,
  init?: RequestInit
): boolean {
  const apiPrefix = `${getMobileApiBaseUrl()}/api`;
  if (targetUrl !== apiPrefix && !targetUrl.startsWith(`${apiPrefix}/`) && !targetUrl.startsWith(`${apiPrefix}?`)) {
    return false;
  }
  if (targetUrl.includes('/stream')) return false;
  const acceptHeader = Object.entries(headersRecord).find(([k]) => k.toLowerCase() === 'accept')?.[1] || '';
  if (acceptHeader.toLowerCase().includes('text/event-stream')) return false;
  const body = init?.body;
  return body === undefined || body === null || typeof body === 'string';
}

function buildFetchResponseFromNative(nativeRes: {
  status: number;
  headers?: Record<string, string>;
  data: any;
}): Response {
  const status = typeof nativeRes.status === 'number' && nativeRes.status >= 200 ? nativeRes.status : 502;
  const responseHeaders = new Headers();
  if (nativeRes.headers) {
    for (const [k, v] of Object.entries(nativeRes.headers)) {
      if (!v || k.toLowerCase() === 'set-cookie' || k.toLowerCase() === 'content-encoding' || k.toLowerCase() === 'content-length') {
        continue;
      }
      try {
        responseHeaders.set(k, String(v));
      } catch {
        // Ignore restricted/invalid header names
      }
    }
  }
  if (!responseHeaders.has('content-type') && typeof nativeRes.data !== 'string') {
    responseHeaders.set('content-type', 'application/json; charset=utf-8');
  }

  // Null body required for HTTP 204/205/304 per Fetch spec
  if (status === 204 || status === 205 || status === 304) {
    return new Response(null, { status, headers: responseHeaders });
  }
  const bodyText =
    typeof nativeRes.data === 'string' ? nativeRes.data : JSON.stringify(nativeRes.data ?? null);
  return new Response(bodyText, { status, headers: responseHeaders });
}

let bridgeInstalled = false;

export function installCapacitorRuntimeBridge(): void {
  if (bridgeInstalled || typeof window === 'undefined') return;
  bridgeInstalled = true;

  if (!Capacitor.isNativePlatform()) {
    // Web runtime remains 100% untouched
    return;
  }

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let rewrittenUrl = '';
    let fetchInput: RequestInfo | URL = input;

    try {
      if (typeof input === 'string') {
        rewrittenUrl = resolveApiUrl(input);
        fetchInput = rewrittenUrl;
      } else if (input instanceof URL) {
        rewrittenUrl = resolveApiUrl(input.toString());
        fetchInput = rewrittenUrl;
      } else if (typeof Request !== 'undefined' && input instanceof Request) {
        rewrittenUrl = resolveApiUrl(input.url);
        fetchInput = rewrittenUrl !== input.url ? new Request(rewrittenUrl, input) : input;
      }
    } catch {
      fetchInput = input;
    }

    let effectiveInit: RequestInit | undefined = init;
    if (
      nativeAndroidVersionCodeCached > 0 &&
      rewrittenUrl &&
      rewrittenUrl.startsWith(`${getMobileApiBaseUrl()}/api`)
    ) {
      const mergedHeaders = headersInitToRecord(init?.headers);
      mergedHeaders['X-GP-Android-VC'] = String(nativeAndroidVersionCodeCached);
      if (nativeAndroidVersionNameCached) {
        mergedHeaders['X-GP-Android-Ver'] = nativeAndroidVersionNameCached;
      }
      effectiveInit = { ...(init || {}), headers: mergedHeaders };
    }

    try {
      const res = await origFetch(fetchInput, effectiveInit);
      if (res.status === 426) {
        void res
          .clone()
          .json()
          .then((data) => {
            if (data && data.code === 'APP_UPDATE_REQUIRED') {
              notifyAppUpdateRequired(data);
            }
          })
          .catch(() => {
            notifyAppUpdateRequired({ code: 'APP_UPDATE_REQUIRED' });
          });
      }
      return res;
    } catch (err) {
      const headersRecord = headersInitToRecord(effectiveInit?.headers);
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (
        err instanceof TypeError &&
        isOnline &&
        rewrittenUrl &&
        !(typeof Request !== 'undefined' && input instanceof Request) &&
        shouldUseNativeHttpFallback(rewrittenUrl, headersRecord, init)
      ) {
        try {
          let payload: any = undefined;
          if (typeof init?.body === 'string') {
            const ct =
              Object.entries(headersRecord).find(([k]) => k.toLowerCase() === 'content-type')?.[1] || '';
            if (ct.toLowerCase().includes('application/json')) {
              try {
                const parsedBody = JSON.parse(init.body);
                payload = typeof parsedBody === 'object' && parsedBody !== null ? parsedBody : init.body;
              } catch {
                payload = init.body;
              }
            } else {
              payload = init.body;
            }
          }

          const nativeRes = await CapacitorHttp.request({
            url: rewrittenUrl,
            method: (init?.method || 'GET').toUpperCase(),
            headers: headersRecord,
            data: payload,
            responseType: 'text',
            connectTimeout: 15000,
            readTimeout: 20000,
          });
          const built = buildFetchResponseFromNative(nativeRes);
          if (built.status === 426) {
            void built
              .clone()
              .json()
              .then((data) => {
                if (data && data.code === 'APP_UPDATE_REQUIRED') {
                  notifyAppUpdateRequired(data);
                }
              })
              .catch(() => {
                notifyAppUpdateRequired({ code: 'APP_UPDATE_REQUIRED' });
              });
          }
          return built;
        } catch {
          // If native HTTP also fails (e.g. actual connectivity drop), surface original TypeError
        }
      }
      throw err;
    }
  };

  if (typeof window.EventSource !== 'undefined') {
    const NativeEventSource = window.EventSource;
    const WrappedEventSource = function (
      this: EventSource,
      url: string | URL,
      eventSourceInitDict?: EventSourceInit
    ) {
      const targetUrl = resolveApiUrl(typeof url === 'string' ? url : url.toString());
      return new NativeEventSource(targetUrl, eventSourceInitDict);
    } as unknown as typeof EventSource;
    WrappedEventSource.prototype = NativeEventSource.prototype;
    Object.defineProperty(WrappedEventSource, 'CONNECTING', { value: NativeEventSource.CONNECTING });
    Object.defineProperty(WrappedEventSource, 'OPEN', { value: NativeEventSource.OPEN });
    Object.defineProperty(WrappedEventSource, 'CLOSED', { value: NativeEventSource.CLOSED });
    window.EventSource = WrappedEventSource;
  }

  const origWindowOpen = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string): Window | null => {
    const raw = url ? String(url) : '';
    if (raw && handleNativeNavigationTarget(raw)) {
      return null;
    }
    return origWindowOpen(url, target, features);
  }) as typeof window.open;

  document.addEventListener(
    'click',
    (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;

      const isExplicitExternalTarget = anchor.getAttribute('target') === '_blank';
      let isSameOrigin = false;
      try {
        const parsed = new URL(href, window.location.origin);
        isSameOrigin = parsed.origin === window.location.origin;
      } catch {
        isSameOrigin = false;
      }

      if (isExplicitExternalTarget || !isSameOrigin || parseGoldPriceDeepLink(href)) {
        if (handleNativeNavigationTarget(href)) {
          event.preventDefault();
        }
      }
    },
    true
  );
}
