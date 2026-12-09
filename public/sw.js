const CACHE_NAME = 'goldpulselive-static-shell-v1';
const NOTIFICATION_ICON = '/icon-192.png';
const STATIC_ASSETS = [
  '/offline.html',
  '/site.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/brand/goldpulselive-emblem.svg',
  '/brand/goldpulselive-emblem.png',
  '/brand/goldpulselive-emblem-sm.webp',
];

function isNetworkOnlyPath(pathname) {
  return (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/__/auth/') ||
    pathname.startsWith('/__/firebase/') ||
    pathname.startsWith('/uploads/') ||
    pathname.startsWith('/.well-known/') ||
    pathname.startsWith('/@vite') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname.includes('hot-update')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// ---------------------------------------------------------------------------
// Notification Hub push handling (Unified Hub + Community + App Updates).
// Only real payloads sent by the server are displayed. Payloads without a title
// are ignored, so the worker never fabricates a notification.
// ---------------------------------------------------------------------------
const HUB_TYPES = new Set([
  'SIGNAL_NEW', 'SIGNAL_ACTIVE', 'SIGNAL_TP1', 'SIGNAL_TP2', 'SIGNAL_TP3', 'SIGNAL_SL', 'SIGNAL_EXPIRED', 'SIGNAL_CANCELLED', 'SIGNAL_CLOSED',
  'PRICE_ALERT', 'GOLD_DAILY_REPORT', 'GOLD_PRICE_45M_ALERT', 'CRYPTO_MOVER', 'ARTICLE_PUBLISHED',
  'SYSTEM_ANNOUNCEMENT', 'APP_UPDATE', 'ACCOUNT_SECURITY', 'SUBSCRIPTION_STATUS',
  'COMMUNITY_FRIEND_REQUEST', 'COMMUNITY_FRIEND_ACCEPTED', 'COMMUNITY_FOLLOW', 'COMMUNITY_NEW_FOLLOWER',
  'COMMUNITY_POST_LIKE', 'COMMUNITY_POST_COMMENT', 'COMMUNITY_COMMENT_REPLY',
  'COMMUNITY_DM_MESSAGE', 'COMMUNITY_DM_REQUEST', 'COMMUNITY_DM_REQUEST_ACCEPTED',
]);

function trackHubEvent(event, data) {
  try {
    if (!data || (!data.campaignId && !data.notificationId && !data.id)) {
      return Promise.resolve();
    }
    return fetch('/api/notifications/hub/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        campaignId: data.campaignId || null,
        notificationId: data.notificationId || data.id || null,
        channel: 'web_push',
      }),
    }).catch(() => {});
  } catch (e) {
    return Promise.resolve();
  }
}

function normalizeTargetLink(raw) {
  let link = typeof raw === 'string' && raw.trim() ? raw.trim() : '/';
  if (/^(javascript|data|vbscript|file|blob):/i.test(link) || link.startsWith('//') || link.includes('..')) {
    return '/';
  }
  if (/^https?:\/\//i.test(link)) {
    try {
      const parsed = new URL(link);
      if (parsed.origin === self.location.origin || /(^|\.)goldpulselive\.com$/i.test(parsed.hostname)) {
        link = `${parsed.pathname}${parsed.search}` || '/';
      } else {
        return '/';
      }
    } catch {
      return '/';
    }
  }
  if (!link.startsWith('/')) {
    link = '/' + link;
  }
  return link || '/';
}

self.addEventListener('push', (event) => {
  let payload = null;
  try {
    payload = event.data ? event.data.json() : null;
  } catch (e) {
    payload = null;
  }
  if (!payload || !payload.title) return;

  const type = HUB_TYPES.has(payload.type) ? payload.type : 'SYSTEM_ANNOUNCEMENT';
  const targetLink = normalizeTargetLink(payload.destination || payload.route || payload.link || '/');
  const notifData = {
    link: targetLink,
    destination: targetLink,
    route: targetLink,
    type,
    id: payload.id || null,
    notificationId: payload.notificationId || payload.id || null,
    campaignId: payload.campaignId || null,
  };
  const options = {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_ICON,
    ...(payload.image ? { image: payload.image } : {}),
    tag: payload.id ? type + ':' + payload.id : type,
    dir: payload.dir || 'rtl',
    lang: payload.lang || 'ar',
    data: notifData,
    requireInteraction: type === 'ACCOUNT_SECURITY',
  };
  event.waitUntil(
    self.registration
      .showNotification(payload.title, options)
      .then(() => trackHubEvent('delivered', notifData))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let targetLink = normalizeTargetLink(data.destination || data.route || data.link || '/');
  if (
    data.campaignId &&
    /^\/(ar\/|en\/)?(news|articles|academy|encyclopedia)\//i.test(targetLink.split('?')[0]) &&
    !/[?&]gp_cid=/i.test(targetLink)
  ) {
    targetLink += (targetLink.includes('?') ? '&' : '?') + 'gp_src=push&gp_cid=' + encodeURIComponent(String(data.campaignId));
  }

  event.waitUntil(
    Promise.all([
      trackHubEvent('opened', data),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          if ('focus' in client) {
            client.postMessage({
              type: 'GP_NOTIFICATION_CLICK',
              link: targetLink,
              hubType: data.type,
              id: data.id,
              campaignId: data.campaignId || null,
            });
            return client.focus();
          }
        }
        return self.clients.openWindow(targetLink);
      }),
    ])
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  // The page re-subscribes on next load; tell open clients so they can refresh their subscription.
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      clients.forEach((c) => c.postMessage({ type: 'GP_PUSH_SUBSCRIPTION_CHANGED' }));
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Enforce strict Network-Only for all financial/auth/admin/SSE APIs and dev modules
  if (isNetworkOnlyPath(url.pathname)) {
    return;
  }

  // Document navigations: always revalidate HTML shell so updated Vite chunk hashes are never stale
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' }).catch(async () => {
        const cachedOffline = await caches.match('/offline.html');
        return cachedOffline || Response.error();
      })
    );
    return;
  }

  // Note: Vite content-hashed /assets/*.js & *.css already ship with HTTP Cache-Control: immutable (1 year);
  // let the browser HTTP cache serve them natively without SW CORS/modulepreload interception overhead.

  // Brand static icons/manifest: stale-while-revalidate with bulletproof network fallback
  if (
    url.pathname.startsWith('/assets/goldprice/') ||
    url.pathname === '/site.webmanifest' ||
    url.pathname === '/offline.html' ||
    url.pathname === '/icon-192.png'
  ) {
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then(async (cache) => {
          const cached = await cache.match(request).catch(() => undefined);
          const networkPromise = fetch(request)
            .then((res) => {
              if (res && res.ok) {
                cache.put(request, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached || Response.error());
          return cached || networkPromise;
        })
        .catch(() => fetch(request))
    );
  }
});
