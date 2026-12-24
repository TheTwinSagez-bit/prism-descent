'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { publisher } = require('../tools/publisher');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-pages-'));
const file = (...p) => path.join(root, ...p);
const read = name => fs.readFileSync(file(name), 'utf8');
const types = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let name = new URL(req.url, 'http://localhost').pathname;
  if (name.endsWith('/')) name += 'index.html';
  if (!fs.existsSync(file(name))) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-type', types[path.extname(name)] || 'text/plain');
  fs.createReadStream(file(name)).pipe(res);
});
(async () => {
  let browser;
  try {
    execFileSync(process.execPath, [path.resolve(__dirname, '../tools/site.js'), file('game')]);
    publisher(file('family'));
    const cfg = { base: 'https://prism.example/', publisherId: 'ca-pub-1234567890123456', contact: 'support@example.org' };
    publisher(file('configured'), cfg);
    assert.throws(() => publisher(file('bad'), { publisherId: cfg.publisherId }));
    for (const base of ['http://unsafe.example/', 'https://a.example/sub/', 'https://bad.github.io/', 'https://user:pwd@example.org/'])
      assert.throws(() => publisher(file('bad'), { ...cfg, base }));
    for (const publisherId of ['ca-pub-0000000000000000', 'bad', '"><script>']) assert.throws(() => publisher(file('bad'), { ...cfg, publisherId }));
    assert.equal(read('configured/ads.txt').trim(), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0');
    assert(read('configured/index.html').includes('name="google-adsense-account" content="' + cfg.publisherId + '"'));
    assert(read('configured/support.html').includes('mailto:support@example.org'));
    assert(read('configured/privacy.html').includes('mailto:support@example.org'));
    for (const dir of ['game/guide', 'family']) {
      assert(!read(dir + '/support.html').includes('mailto:'));
      assert(!read(dir + '/privacy.html').includes('mailto:'));
      assert(read(dir + '/index.html').includes('support.html#contact'));
      assert(read(dir + '/index.html').includes('Offline version'));
    }
    assert(read('configured/sitemap.xml').includes('<loc>https://prism.example/scoring.html</loc>'));
    assert(read('configured/robots.txt').includes('Sitemap: https://prism.example/sitemap.xml'));
    for (const dir of ['family', 'game', 'game/guide']) assert(!fs.existsSync(file(dir, 'ads.txt')));
    const license = fs.readFileSync(path.resolve(__dirname, '../vendor/THREE-LICENSE'), 'utf8');
    for (const dir of ['family/play', 'game/guide/play', 'game', 'configured/play']) {
      for (const suffix of ['/index.html', '/dist/PrismDescent.html']) {
        const content = read(dir + suffix);
        assert(content.includes(license));
        assert(!/googlesyndication|google-adsense-account|adsbygoogle/.test(content));
        if (dir !== 'game') assert(!/supabase\.co|sb_publishable_|Ads\.provider/.test(content));
      }
    }
    console.log('Build variants, verification, ads.txt, CSP inputs and licences passed');
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    await ctx.route('**/*', route => {
      const dest = new URL(route.request().url());
      if (dest.origin === url) return route.continue();
      errors.push('unexpected request ' + dest.origin);
      return route.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    page.on('console', m => { if (/Content Security Policy/i.test(m.text())) errors.push(m.text().slice(0, 120)); });
    page.setDefaultTimeout(20000);
    for (const width of [320, 390, 768, 1366]) {
      await page.setViewportSize({width, height: 844});
      for (const name of fs.readdirSync(file('game/guide')).filter(n => n.endsWith('.html'))) {
        await page.goto(url + '/game/guide/' + name);
        const { links, overflow } = await page.evaluate(() => ({
          links: [...document.querySelectorAll('a[href],img[src],script[src],link[rel=stylesheet]')].map(n => n.href || n.src),
          overflow: document.documentElement.scrollWidth - innerWidth,
        }));
        assert(overflow <= 1, name + ' overflow at ' + width);
        assert.equal(await page.locator('h1').count(), 1);
        if (name === 'support.html') {
          const contact = page.locator('#contact');
          const feedback = contact.getByRole('link', { name: 'Send feedback on GitHub' });
          assert.equal(await feedback.getAttribute('href'), 'https://github.com/TheTwinSagez-bit/prism-descent/issues/new');
          assert.match(await contact.textContent(), /GitHub posts are public/);
          assert((await feedback.boundingBox()).height >= 44);
        }
        for (const link of links) if (link.startsWith(url)) {
          const f = new URL(link).pathname;
          assert(fs.existsSync(file(f.endsWith('/') ? f + 'index.html' : f)), f);
        }
        if (process.env.PUBLISHER_SHOTS && ['index.html','scoring.html'].includes(name))
          await page.screenshot({path: '/tmp/prism-' + width + '-' + name + '.png',fullPage:true});
      }
    }
    await page.goto(url + '/configured/scoring.html');
    for (const name of ['Near miss', 'Hurdle', 'Shard']) await page.getByRole('button', {name}).click();
    assert.match(await page.locator('#total').innerText(), /^156 points · ×1.25/);
    await page.locator('#wait').click();
    assert.match(await page.locator('#total').innerText(), /^156 points · ×1.00/);
    await page.locator('#clear').click();
    assert.match(await page.locator('#total').innerText(), /^0 points/);
    console.log('Nine publisher pages, links, four screen sizes and score calculator passed');
    await page.setViewportSize({width: 390, height: 844});
    // Load the online edition with no live backend requests. Preserve its account UI.
    await page.goto(url + '/game/?online=local');
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await page.locator('#nav-account').count(), 1);
    assert.equal(await page.locator('.acct-chip .family-link').innerText(), 'Offline version');
    assert.equal(await page.locator('.acct-chip .family-link').getAttribute('href'), 'guide/play/');
    assert.equal(await page.locator('#menu .site-links a').count(), 5);
    assert.equal(await page.locator('#menu .site-links a').first().getAttribute('href'), 'guide/');
    for (const width of [320, 430, 1280, 390]) {
      await page.setViewportSize({width, height: 844});
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll('#menu .acct-who b, #menu .acct-chip, #menu .site-links')]
          .filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className || n.tagName));
      assert.deepEqual(clipped, [], 'clipped guest details or links at ' + width);
    }
    if (process.env.PUBLISHER_SHOTS) { await page.locator('#loading.done').waitFor({state:'attached'}); await page.waitForTimeout(450); await page.screenshot({path:'/tmp/prism-menu.png'}); }
    await page.evaluate(() => UI.show('account', {tab:'create'}));
    assert.equal(await page.locator('.family-link').innerText(), 'Offline version');
    assert.equal(await page.locator('.family-link').getAttribute('href'), 'guide/play/');
    assert(await page.evaluate(() => document.querySelector('.family-link').getBoundingClientRect().bottom < document.querySelector('#acct-user').getBoundingClientRect().top));
    assert.equal(await page.locator('.site-links a').count(), 2);
    if (process.env.PUBLISHER_SHOTS) { await page.waitForTimeout(350); await page.screenshot({path:'/tmp/prism-signup.png'}); }
    // An offline test backend can expose the account form while external links are hidden.
    for (const tab of ['signin', 'create']) {
      await page.evaluate(tab => {
        window.PD_STANDALONE = true;
        UI.show('account', {tab});
      }, tab);
      assert.equal(await page.locator('.acct .site-links, .acct .family-link').count(), 0);
      assert.doesNotMatch(await page.locator('.acct').textContent(), /\b(null|undefined)\b/);
    }
    await page.evaluate(() => {
      localStorage.setItem('prism-descent-save', 'original copy');
      localStorage.setItem('prism-descent-save-wallet', JSON.stringify({shards: 900}));
    });
    await page.goto(url + '/game/guide/play/?online=local');
    const ready = () => page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu');
    await ready();
    await page.waitForFunction(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return reg?.active && reg.scope.endsWith('/guide/play/');
    });
    // Replace the inherited root controller by reloading under the family scope.
    await page.reload();
    await ready();
    await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/guide/play/sw.js'));
    assert(await page.evaluate(async () => {
      const keys = await caches.keys();
      return keys.some(k => k.startsWith('prism-descent-')) && keys.some(k => k.startsWith('prism-family-'));
    }));
    const manifest = JSON.parse(read('game/guide/play/manifest.webmanifest'));
    assert.equal(manifest.name, 'Prism Descent – Offline version');
    assert.equal(manifest.short_name, 'Prism Offline');
    assert.equal(await page.title(), manifest.name);
    assert.equal(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content'), manifest.short_name);
    assert.match(await page.locator('.ver').innerText(), /Offline version/);
    if (process.env.PUBLISHER_SHOTS) { await page.locator('#loading.done').waitFor({state:'attached'}); await page.waitForTimeout(450); await page.screenshot({path:'/tmp/prism-family.png'}); }
    const family = await page.evaluate(async () => {
      if (Online.enabled() || Ads.enabled() || Ads.canReward() || document.querySelector('#nav-account,#nav-online')) throw Error('Family services enabled');
      const guide = document.querySelector('.site-links a').href;
      if (Save.data.wallet.shards !== 0) throw Error('Shared wallet');
      Save.data.wallet.shards = 60;
      Main.startRun('classic', { skipTutorial: true, instant: true });
      Main.update(1 / 60);
      Main.run.shards = 50;
      Physics._die(Main.run.st, Main.ev, 'crash');
      if (!Main.offerRevive(Main.run) || document.querySelector('#revive-ad') || !document.querySelector('#revive-shards:enabled')) throw Error('Family revive');
      if (!await Main.revive('shards') || Progress.have(Main.run) !== 10 || Main.run.shardDebt !== 40) throw Error('Revive balance');
      Main.endRun('crash');
      if (Save.data.wallet.shards !== 10) throw Error('Banked balance');
      Save.flush();
      return { guide, state: Main.state, keys: Object.keys(localStorage), results: !!document.querySelector('.results:not(.with-online)') };
    });
    assert.equal(family.guide, url + '/game/guide/');
    assert.equal(family.state, 'over');
    assert(family.results);
    assert(family.keys.includes('prism-family-save'));
    assert.equal(await page.evaluate(() => localStorage.getItem('prism-descent-save')), 'original copy');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('prism-descent-save-wallet')).shards), 900);
    assert(!family.keys.some(k => k.startsWith('prism-descent-online')));
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload();
    await ready();
    assert.equal(await page.evaluate(() => Save.data.wallet.shards), 10);
    await ctx.setOffline(false);
    await page.goto(url + '/family/play/dist/PrismDescent.html');
    await ready();
    assert(await page.evaluate(() => PD_STANDALONE && !Online.enabled() && !document.querySelector('.site-links')));
    assert.deepEqual(errors, []);
    console.log('Local run and results, save isolation, offline reload, standalone and no external requests passed');
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    server.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
