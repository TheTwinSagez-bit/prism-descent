// Exercise the actual worker under a subdirectory with a slow, failed and offline host.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const assert = require('assert/strict');
const path = require('path');

(async () => {
  let shell = 'Game shell'; const asked = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    // /kept/: a host that lets browsers keep its files for ten minutes, as GitHub Pages does
    if (url.pathname.startsWith('/kept/')) {
      asked.push(url.pathname); res.setHeader('Cache-Control', 'max-age=600');
      if (url.pathname === '/kept/sw.js') { res.setHeader('Content-Type', 'application/javascript'); return res.end(fs.readFileSync(path.join(__dirname, '../sw.js'))); }
      res.setHeader('Content-Type', 'text/html'); return res.end(`<title>${shell}</title>`);
    }
    if (url.searchParams.has('seed')) return; // stalled connection
    if (url.searchParams.has('course')) { res.writeHead(503); return res.end(); }
    if (url.pathname === '/play/sw.js') {
      res.setHeader('Content-Type', 'application/javascript');
      return res.end(fs.readFileSync(path.join(__dirname, '../sw.js')));
    }
    res.setHeader('Content-Type', 'text/html');
    res.end('<title>Game shell</title>');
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
    console.log('Slow host, 503, offline links, missing assets, cache keys and a new release\'s first copy passed');
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
