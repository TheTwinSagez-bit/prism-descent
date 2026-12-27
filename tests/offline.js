// Exercise the actual worker under a subdirectory with a slow, failed and offline host.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const assert = require('assert/strict');
const path = require('path');

(async () => {
  let shell = 'Game shell', plain = ''; const asked = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    // /kept/: a host that lets browsers keep its files for ten minutes, as GitHub Pages does
    if (url.pathname.startsWith('/kept/')) {
      asked.push(url.pathname); res.setHeader('Cache-Control', 'max-age=600');
      if (url.pathname === '/kept/sw.js') { res.setHeader('Content-Type', 'application/javascript'); return res.end(fs.readFileSync(path.join(__dirname, '../sw.js'))); }
      res.setHeader('Content-Type', 'text/html'); return res.end(`<title>${shell}</title>`);
    }
    if (url.searchParams.has('seed')) return; // stalled connection
    if (url.searchParams.has('course')) { const n = +url.searchParams.get('course') || 503; res.writeHead(n, { 'Content-Type': 'text/html' }); return res.end(`<title>The host says ${n}</title>`); }
    if (url.pathname === '/play/sw.js') {
      res.setHeader('Content-Type', 'application/javascript');
      return res.end(fs.readFileSync(path.join(__dirname, '../sw.js')));
    }
    res.setHeader('Content-Type', 'text/html'); if (plain) res.setHeader('Cache-Control', plain);
    res.end(`<title>${shell}</title>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
    const page = await browser.newPage();
    const base = 'http://127.0.0.1:' + server.address().port + '/play/';
    await page.goto(base);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    async function open(link) {
      const response = await page.goto(base + link, { timeout: 10000 });
      assert(response.fromServiceWorker());
      assert.equal(await page.title(), 'Game shell');
      assert.equal(page.url(), base + link);
    }
    await open('?seed=slow');
    await open('index.html?course=test');
    // the site says "not found", "not for you" or "too many requests" (2.4.0; before, the player saw that instead of the game)
    for (const status of [403, 404, 429, 500]) await open('?course=' + status);
    // a page that is not to be kept is not kept: the copy inside the Android app, which can be older than the one that is here (2.4.0)
    shell = 'Old copy'; plain = 'no-store'; { const r = await page.goto(base, { timeout: 10000 }); assert(r.fromServiceWorker()); assert.equal(await page.title(), 'Old copy'); } await page.waitForTimeout(300);
    shell = 'Game shell'; plain = ''; await open('?course=503');
    // where no copy is kept (the browser has thrown it away) an error shows what the host has to say, and the next good page is kept again (2.4.0)
    await page.evaluate(async () => { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) await c.delete(r); } });
    { const r = await page.goto(base + '?course=404', { timeout: 10000 }); assert.deepEqual([r.status(), r.fromServiceWorker(), await page.title()], [404, true, 'The host says 404']); } await page.goto(base); await page.waitForTimeout(300);
    await page.context().setOffline(true);
    await open('?seed=offline');
    assert.equal(await page.evaluate(() => fetch('./missing.png').then(() => true, () => false)), false);
    assert.equal(await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0]);
      return (await cache.keys()).some(req => new URL(req.url).search);
    }), false);
    // a new release's worker keeps the page of the server for offline play, not the old one the browser may still hold (2.1.10)
    await page.context().setOffline(false);
    const other = await (await browser.newContext()).newPage(), kept = base.replace('/play/', '/kept/');
    shell = 'Old shell'; await other.goto(kept); await other.goto(kept + 'index.html');
    shell = 'New shell'; asked.length = 0;
    const inBrowser = await other.evaluate(() => fetch('./index.html').then(r => r.text()));
    assert(/Old shell/.test(inBrowser) && !asked.length, 'the browser still holds the old page (or this proves nothing): ' + inBrowser + ' ' + asked);
    const stored = await other.evaluate(async () => {
      await navigator.serviceWorker.register('./sw.js'); await navigator.serviceWorker.ready;
      const cache = await caches.open((await caches.keys())[0]), out = [];
      for (const key of ['./', './index.html']) out.push(await (await cache.match(key)).text());
      return out;
    });
    assert.deepEqual(stored, ['<title>New shell</title>', '<title>New shell</title>']);
    await other.context().setOffline(true); await other.goto(kept); assert.equal(await other.title(), 'New shell');
    console.log('Slow host, 403 to 503 with and without a kept copy, a page not to be kept, offline links, missing assets, cache keys and a new release\'s first copy passed');
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
