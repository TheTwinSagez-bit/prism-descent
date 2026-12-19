// Exercise the actual worker under a subdirectory with a slow, failed and offline host.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const assert = require('assert/strict');
const path = require('path');

(async () => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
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
    console.log('Slow host, 503, offline links, missing assets and cache keys passed');
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
