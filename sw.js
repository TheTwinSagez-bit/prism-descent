// Service worker: offline play after the first visit. Network-first for the page so updates arrive.
const CACHE = 'prism-descent-2.5.2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/icon.svg'];
// (asked from the server, not from the browser's own cache: that one can still hold the old page, which was then the one kept for offline play)
// (a filter on a school's or an office's computers, or a hotel's sign-in page, can answer at the game's address, with "200 OK": that page is
// shown, but it never takes the place of a copy of the game. Up to 2.5.0 it did, and offline play was gone until the next good connection)
// (the end of the page belongs to it: one that broke off on its way without the browser's noticing was kept, and the game did not start)
const game = async (res) => { const t = res ? await res.text() : ''; return t.includes("const VERSION = '") && t.includes('</html>'); };
const foreign = async (res, kept) => !(await game(res)) && (await game(kept));
// (a storage that never answers must not hold up a visit: three seconds, then on without it)
const soon = (p) => Promise.race([p, new Promise((f) => setTimeout(f, 3000))]);
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'no-cache' }))).then(() => c.match('./index.html')))
    .then(async (now) => { if (await foreign(now, await caches.match('./index.html').catch(() => undefined))) throw Error('This is not the game'); return self.skipWaiting(); })); // (caches.match: in the oldest cache first, that of the version before. If it throws, that version and its copy stay)
});
self.addEventListener('activate', (e) => {
  e.waitUntil(soon(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('prism-descent-') && k !== CACHE).map((k) => caches.delete(k))))).then(() => self.clients.claim()));
});
// Share links use the same shell. Never cache a separate copy per seed or course.
const paths = new Map(ASSETS.map((asset) => [new URL(asset, self.registration.scope).pathname, asset]));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // The page of a friend's link only goes on to the game (tools/build.js): done here, so a challenge opens without a connection, too.
  if (req.mode === 'navigate' && url.pathname === new URL('race/', self.registration.scope).pathname) {
    e.respondWith(new Response("<!doctype html><script>location.replace('../' + location.search + (/race(=|%3D)./i.test(location.hash) ? location.hash : '#race='));</script>", { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    return;
  }
  const asset = paths.get(url.pathname);
  if (!asset) return;
  const page = asset === './' || asset === './index.html';
  const key = page ? './index.html' : asset;
  const cache = caches.open(CACHE); cache.catch(() => {}); // storage unavailable: every use below has its own fallback (pass CU a-P4-8)
  const network = fetch(req);
  // Keep writes alive after responding. A storage failure must never discard a good response.
  e.waitUntil(network.then(async (res) => {
    if (res.status !== 200 || res.redirected || url.search || /no-store/.test(res.headers.get('cache-control'))) return; // (no-store: the copy of the page inside the Android app)
    const copy = res.clone(), c = await cache; if (page && (await foreign(copy.clone(), await c.match(key).catch(() => undefined)))) return; // (a copy of the copy: the page may have begun to read the answer itself)
    return c.put(key, copy);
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
        if (response.status >= 400) return (await soon(cached())) || response; // (also "not found" and "too many requests": the game that is here is better than a word about it, 2.4.0)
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
