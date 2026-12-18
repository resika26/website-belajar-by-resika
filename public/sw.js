const CACHE_NAME = 'jadwal-utbk-shell-v2';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll([
        OFFLINE_URL,
        '/manifest.webmanifest',
        '/icons/icon.svg',
        '/icons/icon-192.png',
        '/icons/icon-512.png',
        '/icons/apple-touch-icon.png',
      ])
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch (error) {
          const cache = await caches.open(CACHE_NAME);
          const offline = await cache.match(new URL(OFFLINE_URL, self.location.origin).href);
          if (offline) return offline;
          console.error('Offline shell tidak tersedia:', error);
          return new Response('Halaman offline belum tersimpan di perangkat.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload;
  try {
    payload = event.data.json();
  } catch (error) {
    console.error('Payload notifikasi push tidak valid:', error);
    return;
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Jadwal belajar', {
      body: payload.body || 'Ada kegiatan belajar yang akan dimulai.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.tag || `jadwal-${payload.blockId || Date.now()}`,
      renotify: false,
      data: { url: payload.url || '/', blockId: payload.blockId || null },
      actions: [{ action: 'snooze', title: 'Tunda 10 menit' }],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const blockId = event.notification.data && event.notification.data.blockId;
  event.waitUntil(
    (async () => {
      if (event.action === 'snooze' && blockId) {
        try {
          const response = await fetch('/api/push/snooze', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ blockId }),
          });
          if (response.ok) return;
        } catch (error) {
          console.error('Gagal menunda notifikasi:', error);
        }
      }
      const target = new URL(
        (event.notification.data && event.notification.data.url) || '/',
        self.location.origin
      );
      await self.clients.openWindow(target.toString());
    })()
  );
});
