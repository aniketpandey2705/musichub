// Minimal Service Worker so Chrome/Android & Safari recognize Audixel as an installable PWA
self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  // Pass-through network requests (never intercept /stream/ audio range requests)
  if (event.request.url.includes('/stream/')) return
  event.respondWith(fetch(event.request))
})
