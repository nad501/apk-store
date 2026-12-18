/* Rat-Man47 Service Worker */
'use strict';

const CACHE_NAME = 'rat-man47-shell-v1';
const APP_SHELL = [
  './',
  './manifest.json'
];

// Install: cache the basic app shell. Do not cache API/auth responses.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .catch(error => console.warn('Rat-Man47: shell cache skipped', error))
      .then(() => self.skipWaiting())
  );
});

// Activate: remove old Rat-Man47 caches and take control.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith('rat-man47-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Navigation: network first so the user receives the latest app;
// fall back to the cached root when offline.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  // Never cache authentication, Supabase, or dynamic API requests.
  if (
    url.pathname.includes('/auth/') ||
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/realtime/') ||
    url.pathname.includes('/storage/v1/')
  ) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./', copy));
          }
          return response;
        })
        .catch(() => caches.match('./').then(cached => cached || Response.error()))
    );
    return;
  }

  // Cache-first for same-origin static files; update cache in background.
  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
