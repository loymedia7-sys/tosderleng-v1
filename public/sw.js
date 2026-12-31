const CACHE_VERSION = 'v3';
const SHELL_CACHE = `tdl-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `tdl-assets-${CACHE_VERSION}`;
const FONT_CACHE = `tdl-fonts-${CACHE_VERSION}`;

// Persistent user-downloaded caches — NEVER deleted on SW version upgrade
const USER_OFFLINE_CACHES = ['tdl-offline-tiles-v1', 'tdl-offline-photos-v1'];
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE, FONT_CACHE, ...USER_OFFLINE_CACHES]);

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/app-icon-96.png',
  '/app-icon-192.png',
  '/app-icon-512.png',
  '/favicon.ico',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(SHELL_ASSETS.map((url) => cache.add(url)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => !ACTIVE_CACHES.has(k)).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: 'window' }).then((clients) => {
          clients.forEach((client) =>
            client.postMessage({ type: 'SW_ACTIVATED', version: CACHE_VERSION })
          );
        })
      )
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Offline-downloaded map tiles (OpenStreetMap) — Cache-first from user tile cache
  if (url.hostname === 'tile.openstreetmap.org' || url.hostname.endsWith('.tile.openstreetmap.org')) {
    event.respondWith(
      caches.open('tdl-offline-tiles-v1').then((cache) =>
        cache.match(request).then((cached) => cached || fetch(request))
      )
    );
    return;
  }

  // 2. Offline-downloaded destination photos (Cloudinary / images) — Cache-first from user photo cache
  if (url.hostname === 'res.cloudinary.com') {
    event.respondWith(
      caches.open('tdl-offline-photos-v1').then((cache) =>
        cache.match(request).then((cached) => cached || fetch(request))
      )
    );
    return;
  }

  // 3. Google Fonts (Battambang & Plus Jakarta Sans) — Cache-first runtime cache
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Ignore other cross-origin requests (Firestore, Auth, Overpass, etc.)
  if (url.origin !== self.location.origin) return;

  // Never cache API endpoints
  if (url.pathname.startsWith('/api/')) return;

  // 4. SPA Navigation requests — Network-first with offline fallback to cached app shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .open(SHELL_CACHE)
            .then((cache) =>
              cache
                .match('/index.html')
                .then((shell) => shell || cache.match('/'))
            )
        )
    );
    return;
  }

  // 5. Vite hashed static assets (/assets/*) — Cache-first
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // 6. Other same-origin static files — Stale-while-revalidate
  event.respondWith(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.match(request).then((cached) => {
        const network = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
