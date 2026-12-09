/* GeStock Pro — Service Worker PWA (Network-First, sans jamais cacher les API ni Supabase) */
const CACHE_NAME = 'gestock-pro-shell-v3';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Ne jamais mettre en cache les appels API, Supabase ou la config Cloud
  if (
    url.hostname.endsWith('.supabase.co') ||
    url.pathname.includes('/api/') ||
    url.pathname.endsWith('/cloud-config.json')
  ) {
    return;
  }

  // Stratégie Network-First : toujours frais en ligne, fallback cache si hors-ligne
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
