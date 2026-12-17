// Service worker: saves every file of the app on the device at install time,
// then serves the app entirely from that saved copy (works in Airplane Mode).
// tools/build-precache.mjs rewrites the VERSION line on every release; that
// change is what makes the iPad notice and download a new version.
const VERSION = '2026-12-17-8829286';
const CACHE = `tgh-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const list = await (await fetch(`precache.json?v=${VERSION}`, { cache: 'no-store' })).json();
    const cache = await caches.open(CACHE);
    // All or nothing: if any file fails, the install fails and the old version keeps running.
    let i = 0;
    const worker = async () => {
      while (i < list.files.length) {
        const url = list.files[i++];
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`${url}: ${res.status}`);
        await cache.put(url, res);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    await cache.put('precache.json', new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('tgh-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => { if (event.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') return (await cache.match('index.html')) || fetch(req);
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || fetch(req);
  })());
});
