// Service worker: offline play after the first visit. Network-first for the page so updates arrive.
const CACHE = 'prism-descent-2.5.0';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/icon.svg'];
// (asked from the server, not from the browser's own cache: that one can still hold the old page, which was then the one kept for offline play)
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('prism-descent-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Share links use the same shell. Never cache a separate copy per seed or course.
const paths = new Map(ASSETS.map((asset) => [new URL(asset, self.registration.scope).pathname, asset]));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // The page of a friend's link only goes on to the game (tools/build.js): done here, so a challenge opens without a connection, too.
  if (req.mode === 'navigate' && url.pathname === new URL('race/', self.registration.scope).pathname) {
    e.respondWith(new Response("<!doctype html><script>location.replace('../' + location.search + (location.hash || '#race='));</script>", { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    return;
  }
  const asset = paths.get(url.pathname);
  if (!asset) return;
  const page = asset === './' || asset === './index.html';
  const key = page ? './index.html' : asset;
  const cache = caches.open(CACHE); cache.catch(() => {}); // storage unavailable: every use below has its own fallback (pass CU a-P4-8)
  const network = fetch(req);
  // Keep writes alive after responding. A storage failure must never discard a good response.
  e.waitUntil(network.then((res) => {
    if (res.status !== 200 || res.redirected || url.search || /no-store/.test(res.headers.get('cache-control'))) return; // (no-store: the copy of the page inside the Android app)
    const copy = res.clone();
    return cache.then((c) => c.put(key, copy));
  }).catch(() => {}));
  e.respondWith((async () => {
    let timer;
    const cached = () => cache.then((c) => c.match(key)).catch(() => undefined);
    try {
      if (page) {
        // A cold cache still gets as long as it needs to load from the network.
        const slow = new Promise((resolve) => {
          timer = setTimeout(async () => {
            const hit = await cached();
            if (hit) resolve(hit);
          }, 3500);
        });
        const response = await Promise.race([network, slow]);
        if (response.status >= 400) return (await cached()) || response; // (also "not found" and "too many requests": the game that is here is better than a word about it, 2.4.0)
        return response;
      }
      return await network;
    } catch (err) {
      const hit = await cached();
      if (hit) return hit;
      throw err;
    } finally { clearTimeout(timer); }
  })());
});
