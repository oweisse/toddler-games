// Service worker: saves every file of the app on the device at install time,
// then serves the app entirely from that saved copy (works in Airplane Mode).
// tools/build-precache.mjs rewrites the VERSION line on every release; that
// change is what makes the iPad notice and download a new version.
const VERSION = '2026-12-18-cfc5cf6';
const CACHE = `tgh-${VERSION}`;

async function fetchWithRetry(url, tries = 3) {
  let err;
  for (let n = 0; n < tries; n++) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) return res;
      err = new Error(`${url}: ${res.status}`);
      if (res.status >= 400 && res.status < 500) break;
    } catch (e) { err = e; }
  }
  throw err;
}

async function openPrevious() {
  const keys = (await caches.keys()).filter((k) => k.startsWith('tgh-') && k !== CACHE).sort();
  for (const key of keys.reverse()) {
    const oldCache = await caches.open(key);
    const meta = await oldCache.match('precache.json');
    if (meta) {
      try { return { cache: oldCache, hashes: (await meta.json()).hashes || null }; } catch {}
    }
  }
  return { cache: null, hashes: null };
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const list = await (await fetchWithRetry(`precache.json?v=${VERSION}`)).json();
    const cache = await caches.open(CACHE);
    const prev = list.hashes ? await openPrevious() : { cache: null, hashes: null };
    // All or nothing: if any file fails, the install fails and the old version keeps running.
    // Files whose content hash matches the previous cache are carried over locally with zero network traffic.
    let i = 0;
    const worker = async () => {
      while (i < list.files.length) {
        const url = list.files[i++];
        if (prev.cache && prev.hashes && list.hashes[url] && prev.hashes[url] === list.hashes[url]) {
          const hit = await prev.cache.match(url);
          if (hit) { await cache.put(url, hit.clone ? hit.clone() : hit); continue; }
        }
        const res = await fetchWithRetry(url);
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
