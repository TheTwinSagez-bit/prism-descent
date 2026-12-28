// Deployment test: assembles the GitHub Pages site, serves it over HTTP and checks what a real visitor
// (or a Google Sites embed) would hit: relative assets, service worker + offline reload, cross-origin
// sandboxed iframes, blocked storage, portrait phones and the standalone download.
// Usage: node tests/deploy.js
'use strict';
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, '.shots', 'site');
const OUT = process.env.SHOTS || path.join(ROOT, '.shots');
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'site.js'), SITE], { stdio: 'inherit' });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const hits = [];
function serve(dir, extra = {}) {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    hits.push(u);
    if (extra[u]) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(extra[u]); }
    let f = path.join(dir, u.endsWith('/') ? u + 'index.html' : u);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

let pass = 0, fail = 0;
const IGNORE = /GPU stall due to ReadPixels|GL Driver Message|swiftshader|Automatic fallback to software WebGL/i;
async function t(name, fn) {
  const t0 = Date.now();
  let timer; const to = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timed out')), 120000); });
  try { await Promise.race([fn(), to]); pass++; console.log(`ok   ${name} (${Date.now() - t0} ms)`); }
  catch (e) { fail++; console.log(`FAIL ${name}: ${e.message.replace(/\x1b\[\d+m/g, '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 14).join(' | ').slice(0, 1500)}`); } // (with what a tap was waiting for)
  finally { clearTimeout(timer); }
}
const ok = (v, m) => { if (!v) throw new Error(m || 'assertion failed'); };
const ready = "typeof Main !== 'undefined' && Main.booted && Main.state === 'menu' && UI.current === 'menu'";
// waits for what an async function in the page answers. page.waitForFunction takes its promise for "yes" at once: such a wait checks nothing
const until = async (p, fn, arg, what, ms = 30000) => { for (const end = Date.now() + ms; !(await p.evaluate(fn, arg)); await new Promise((f) => setTimeout(f, 50))) if (Date.now() > end) throw new Error(what); };

(async () => {
  const site = await serve(SITE);
  const SITE_URL = `http://127.0.0.1:${site.address().port}/`;
  const sitesSandbox = 'allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox allow-downloads allow-modals';
  const frame = (sandbox) => `<!doctype html><title>host</title><link rel="icon" href="data:,"><body style="margin:0;background:#fff">
    <p>Host page (simulated Google Sites)</p>
    <iframe id="g" src="${SITE_URL}" ${sandbox ? `sandbox="${sandbox}"` : ''} allow="fullscreen; autoplay; gamepad" allowfullscreen style="width:960px;height:540px;border:0"></iframe><div style="height:2400px">tall host content (so stray keys could scroll it)</div>`;
  // a second server = a different origin, like sites.google.com embedding github.io
  const host = await serve(SITE, { '/sites.html': frame(sitesSandbox), '/strict.html': frame('allow-scripts'), '/plain.html': frame('') });
  const HOST_URL = `http://127.0.0.1:${host.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const watch = (p, tag) => {
    p.on('console', (m) => { if ((m.type() === 'error') && !IGNORE.test(m.text())) errs.push(`${tag} ${m.type()}: ${m.text()}`); });
    p.on('pageerror', (e) => errs.push(`${tag} pageerror: ${e.message}`));
  };

  await t('site: all files present, relative paths only', async () => {
    const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
    ok(refs.every((u) => !/^(https?:)?\/\//.test(u) && !u.startsWith('/')), 'absolute reference: ' + refs.filter((u) => /^(https?:)?\/\//.test(u) || u.startsWith('/')).join(', '));
    for (const u of refs) ok(fs.existsSync(path.join(SITE, u)), 'missing ' + u);
    // (the picture of the link preview has to be a whole address; it is the site's own, and the game loads nothing from it: see 2.3.1 below)
    ok(!/https?:\/\/(?!www\.w3\.org)[a-z0-9.-]+\//i.test(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<meta property="og:image" content="https:\/\/thetwinsagez-bit\.github\.io\/prism-descent\/[a-z0-9./-]+">/, '').replace(/xmlns(:\w+)?="[^"]*"/g, '').match(/<head[\s\S]*?<\/head>/)[0]), 'external URL in <head>');
  });

  // the Android app (2.4.0). That the file is what android/ builds to is compared where the Android SDK is (.github/workflows/android.yml)
  await t('Android app: the file is signed with the owner\'s key, asks for nothing, and is what the page says of it', async () => {
    const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), A = require('../tools/android').facts(path.join(SITE, 'app', 'PrismDescent.apk')), app = read('src/app.js'), man = read('android/AndroidManifest.xml'), java = read('android/java/io/github/thetwinsagez_bit/prismdescent/MainActivity.java'), of = (re, s) => (re.exec(s) || [])[1], j = JSON.stringify(Object.assign({}, A, { files: Object.keys(A.files).length }));
    ok(A.intact, 'the file is not as it was signed: no phone would install it: ' + j); ok(/^[0-9a-f]{64}$/.test(A.certificate) && read('android/README.md').includes(A.certificate), 'signed with another key than the one in android/README.md: ' + j);
    { const b = Buffer.from(fs.readFileSync(path.join(SITE, 'app', 'PrismDescent.apk'))), bad = [0.3, 0.6, 0.999].map((k) => { const c = Buffer.from(b); c[Math.floor(c.length * k)] ^= 1; try { return require('../tools/android').intact(c); } catch (e) { return false; } }); ok(!bad.some(Boolean), 'a changed file is not noticed: ' + bad); }
    ok(A.package === of(/ID: '([^']+)'/, app) && A.package === of(/package="([^"]+)"/, man) && String(A.versionCode) === of(/versionCode="(\d+)"/, man) && A.versionName === of(/versionName="([^"]+)"/, man) && A.minSdk === 26 && !A.debuggable, 'another app or version than android/ describes: ' + j); ok(!A.game, 'declared as a game: from Android 15 on it is held at 60 pictures a second');
    { const own = fs.readFileSync(path.join(SITE, 'guide', 'privacy.html'), 'utf8'); ok(/The Android app .*backup/.test(own) && /clear the app’s storage/.test(own), 'the privacy page does not say what the app keeps'); ok(/A challenge link carries one run: its course, path, score, time, day and revives, whether it was ranked, and your display name if you are signed in\. It goes only to the people you send it to\. The last challenge you opened stays in your browser for about a week, with your best run on it\. The game also keeps short codes there to recognise the links you sent\./.test(own), 'the privacy page says nothing of a challenge link, or of what stays of it'); }
    ok(A.permissions.join() === 'android.permission.INTERNET,android.permission.VIBRATE', 'it asks for ' + A.permissions); ok((A.bytes / 1e6).toFixed(1) + ' MB' === of(/SIZE: '([^']+)'/, app), 'its size: ' + j);
    { const n = [A.bridge, A.versionCode, of(/BRIDGE: (\d+)/, app), of(/int BRIDGE = (\d+)/, java)].map(Number); ok(n[0] > 0 && n.every((x) => x === n[0]), 'one number, in the file, in its manifest, in the page that offers it, and in the source: ' + n); } ok(/^\d+\.\d+\.\d+$/.test(A.page || '') && A.files['classes.dex'], 'no page or no program in it: ' + j);
  });
  await t('Android app: offered on the game\'s own page alone, not in another site\'s frame nor in the offline version; the file is there under its address', async () => {
    const c = await browser.newContext({ viewport: { width: 412, height: 784 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' }), p = await c.newPage(), seen = {};
    await p.goto(SITE_URL); await p.waitForFunction(ready, null, { timeout: 20000 }); seen.game = await p.evaluate(async () => { const a = document.querySelector('.app-card .btn'); a.click(); const l = document.getElementById('app-load'), r = await fetch(l.href), b = new Uint8Array(await r.arrayBuffer()); return [App.offer(), r.status, String.fromCharCode(b[0], b[1]), b.length > 1e5]; });
    await p.goto(HOST_URL + 'plain.html'); const f = await (await p.waitForSelector('#g')).contentFrame(); await f.waitForFunction(ready, null, { timeout: 20000 }); seen.frame = await f.evaluate(() => [App.offer(), !!document.querySelector('.app-card')]);
    await p.goto(SITE_URL + 'guide/play/'); await p.waitForFunction(ready, null, { timeout: 20000, polling: 200 }); seen.family = await p.evaluate(() => [App.offer(), !!document.querySelector('.app-card'), /PrismDescent\.apk/.test(document.documentElement.innerHTML)]); await c.close();
    ok(seen.game.join() === 'true,200,PK,true' && seen.frame.join() === 'false,false' && seen.family.join() === 'false,false,false', JSON.stringify(seen));
  });

  let ctx, page;
  await t('HTTP: boots from the site URL, manifest + icons load, no errors', async () => {
    ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    page = await ctx.newPage(); watch(page, 'site');
    const bad = [];
    page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    await page.goto(SITE_URL);
    await page.waitForFunction(ready, null, { timeout: 20000 });
    const man = await page.evaluate(async () => { const r = await fetch(document.querySelector('link[rel=manifest]').href); const j = await r.json(); return Promise.all(j.icons.map((i) => fetch(new URL(i.src, r.url)).then((x) => x.status))); });
    ok(man.every((s) => s === 200), 'icons ' + man.join(','));
    ok(!bad.length, bad.join(' | '));
    await page.screenshot({ path: path.join(OUT, 'deploy-site.png') });
  });

  await t('HTTP: a run can be played (Space → countdown → playing, steering moves)', async () => {
    await page.evaluate(() => { Save.data.settings.tutorialDone = true; });
    await page.keyboard.press('Space');
    await page.waitForFunction(() => Main.state === 'playing', null, { timeout: 8000 });
    await page.evaluate(() => { Main.run.invincible = true; });
    const x0 = await page.evaluate(() => Main.run.st.x);
    // hold the key until the car has moved (wall-clock frame rate varies a lot on shared CI runners)
    await page.keyboard.down('KeyD');
    const moved = await page.waitForFunction(x => Main.run.st.x > x + 0.2, x0, { timeout: 3000 }).then(() => true, () => false);
    await page.keyboard.up('KeyD');
    ok(moved, 'steer');
  });

  await t('PWA: service worker installs and the game reloads offline', async () => {
    await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true), null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForFunction(ready, null, { timeout: 20000 });
    ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'page controlled by SW');
    // progress lives in localStorage, which the service worker never touches: a marker survives the offline reload
    await page.evaluate(() => { Save.data.stats.runs = (Save.data.stats.runs || 0) + 4242; Save.touch(); Save.flush(); });
    const runs = await page.evaluate(() => Save.data.stats.runs);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForFunction(ready, null, { timeout: 20000 });
    ok(await page.evaluate(() => Render.ok), 'renders offline');
    ok((await page.evaluate(() => Save.data.stats.runs)) === runs, 'save kept across the offline reload');
    const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
    ok(!/localStorage|indexedDB/.test(sw), 'the service worker never touches saved progress');
    await ctx.setOffline(false);
    await ctx.close();
  });

  for (const [file, label, storage] of [['sites.html', 'Google-Sites-style sandboxed iframe (cross-origin)', true], ['plain.html', 'plain cross-origin iframe', true], ['strict.html', 'strict sandbox (scripts only, storage blocked)', false]]) {
    await t(`embed: ${label} boots, takes keyboard focus on click, steers, pauses on blur`, async () => {
      const c = await browser.newContext({ viewport: { width: 1100, height: 700 } });
      const p = await c.newPage(); watch(p, file);
      await p.goto(HOST_URL + file);
      const f = await (await p.waitForSelector('#g')).contentFrame();
      await f.waitForFunction(ready, null, { timeout: 20000 });
      const info = await f.evaluate(() => ({ store: Store.ok, embedded: window.top !== window, gl: Render.ok }));
      ok(info.gl && info.embedded, JSON.stringify(info));
      ok(info.store === storage, 'storage available: ' + info.store);
      await f.evaluate(() => { Save.data.settings.tutorialDone = true; });
      // the player clicks into the embed, then plays with the keyboard
      await p.mouse.click(700, 400);
      await p.keyboard.press('Space');
      await f.waitForFunction(() => Main.state === 'playing', null, { timeout: 8000 });
      await f.evaluate(() => { Main.run.invincible = true; });
      const x0 = await f.evaluate(() => Main.run.st.x);
      await p.keyboard.down('ArrowRight');
      const moved = await f.waitForFunction(x => Main.run.st.x > x + 0.2, x0, { timeout: 3000 }).then(() => true, () => false);
      await p.keyboard.up('ArrowRight');
      ok(moved, 'steer in iframe');
      // manual jump inside the embed: Space and ArrowUp jump, and neither scrolls the (tall) host page
      for (const key of ['Space', 'ArrowUp']) {
        await f.waitForFunction(() => Main.run.st.grounded, null, { timeout: 30000 }).catch(async () => { throw new Error(key + ' never grounded: ' + await f.evaluate(() => JSON.stringify([Main.state, Main.run.st.s | 0, Main.run.st.x, Main.run.st.h, Main.run.st.alive, Main.run.hops]))); });
        // recentre on the safe corridor first: a jump keeps sideways momentum, and the steering test above drifted right
        const h0 = await f.evaluate(() => { const st = Main.run.st; st.x = Bot.corr(st.s); st.vx = 0; return Main.run.hops || 0; });
        await p.keyboard.down(key); await p.waitForTimeout(120); await p.keyboard.up(key);
        // the press is applied on the next physics step, which a slow runner may not have reached yet
        await f.waitForFunction((h) => (Main.run.hops || 0) > h, h0, { timeout: 5000 }).catch(() => {});
        ok((await f.evaluate(() => Main.run.hops || 0)) === h0 + 1, key + ' jumps once in iframe');
      }
      ok((await f.evaluate(() => Main.state)) === 'playing', 'still playing after jumps');
      // host page must not scroll from arrow keys / Space while playing
      ok((await p.evaluate(() => scrollY)) === 0, 'host scrolled');
      await f.evaluate(() => window.dispatchEvent(new Event('blur')));
      ok((await f.evaluate(() => Main.state)) === 'paused', 'auto-pause on blur');
      // fullscreen request must not throw inside the frame
      await f.evaluate(() => UI.fullscreen()); await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(OUT, `deploy-${file.replace('.html', '')}.png`) });
      await c.close();
    });
  }

  await t('portrait phone (390×844, touch): menu fits, run playable, touch steers', async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await c.newPage(); watch(p, 'portrait');
    await p.goto(SITE_URL); await p.waitForFunction(ready, null, { timeout: 20000 });
    const fit = await p.evaluate(() => { const b = document.getElementById('nav-play').getBoundingClientRect(); return b.width > 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; });
    ok(fit, 'play button visible');
    await p.screenshot({ path: path.join(OUT, 'deploy-portrait-menu.png') });
    await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true }); Main.run.invincible = true; });
    await p.waitForTimeout(300);
    const x0 = await p.evaluate(() => Main.run.st.x);
    const cdp = await c.newCDPSession(p);
    // drag steering: touch down, slide right and hold
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 600 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 290, y: 600 }] });
    await p.waitForTimeout(300);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    ok((await p.evaluate(() => Main.run.st.x)) > x0 + 0.15, 'touch steer');
    const hud = await p.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length);
    ok(hud === 0, hud + ' HUD elements overflow');
    await p.screenshot({ path: path.join(OUT, 'deploy-portrait-play.png') });
    await c.close();
  });

  // refinement E1 (emulated: a Chromium page with an iPhone Safari user agent — not a real iPhone)
  const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  await t('iPhone Safari (emulated): home-screen meta, Add to Home Screen hint, no fullscreen button; hint hidden once installed', async () => {
    const meta = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
    for (const m of ['apple-mobile-web-app-capable" content="yes"', 'apple-mobile-web-app-status-bar-style" content="black-translucent"', 'apple-mobile-web-app-title" content="Prism Descent"']) ok(meta.includes(m), 'missing meta ' + m);
    ok(meta.includes('viewport-fit=cover'), 'viewport covers the notch area (the layout pads safe areas)');
    for (const standalone of [false, true]) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: IOS_UA });
      if (standalone) await c.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }));
      const p = await c.newPage(); watch(p, 'ios' + (standalone ? '-app' : ''));
      // Safari has no fullscreen API on iPhone
      await p.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });
      await p.goto(SITE_URL); await p.waitForFunction(ready, null, { timeout: 20000 });
      const r = await p.evaluate(() => { UI.show('settings', { tab: 'data' });
        return { ios: UI.iosBrowser(), sa: UI.standalone(), hint: !!document.getElementById('ios-install'), state: !!document.getElementById('install-state'),
          fs: [...document.querySelectorAll('button')].some((b) => /fullscreen/i.test(b.textContent)) }; });
      if (!standalone) ok(r.ios && !r.sa && r.hint && !r.state, 'browser tab shows the hint ' + JSON.stringify(r));
      else ok(!r.ios && r.sa && !r.hint && r.state, 'installed app hides the hint ' + JSON.stringify(r));
      ok(!r.fs, 'no fullscreen button on iPhone ' + JSON.stringify(r));
      await p.evaluate(() => UI.show('menu'));
      ok(!(await p.evaluate(() => !!document.getElementById('menu-fullscreen'))), 'no fullscreen button in the menu');
      if (!standalone) await p.screenshot({ path: path.join(OUT, 'deploy-ios-menu.png') });
      await c.close();
    }
  });

  await t('iPhone hint only in Safari itself (pass BY b-2/b-3): not Chrome on iOS, an in-app browser, an embed, the one-file copy; fullscreen is not "installed"', async () => {
    const CRIOS = IOS_UA.replace('Version/17.5 Mobile/15E148 Safari/604.1', 'CriOS/126.0 Mobile/15E148 Safari/604.1');
    const INAPP = IOS_UA.replace('Safari/604.1', 'Safari/604.1 Instagram 300.0');
    const cases = [['Chrome on iOS', CRIOS, SITE_URL], ['in-app browser', INAPP, SITE_URL], ['one-file copy', IOS_UA, SITE_URL + 'dist/PrismDescent.html']];
    for (const [name, ua, url] of cases) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: ua });
      const p = await c.newPage(); watch(p, 'ios-' + name);
      await p.goto(url); await p.waitForFunction(ready, null, { timeout: 20000 });
      const r = await p.evaluate(() => ({ ios: UI.iosBrowser(), sa: UI.standalone() }));
      ok(!r.ios && !r.sa, name + ': no hint ' + JSON.stringify(r));
      await c.close();
    }
    // inside a cross-origin embed on an iPhone
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: IOS_UA });
    const p = await c.newPage(); watch(p, 'ios-embed');
    await p.goto(HOST_URL + 'sites.html');
    const f = await (await p.waitForSelector('#g')).contentFrame(); await f.waitForFunction(ready, null, { timeout: 20000 });
    ok(!(await f.evaluate(() => UI.iosBrowser())), 'embed: no hint');
    await c.close();
    // element fullscreen in an ordinary desktop tab is not an installed app
    const d = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const q = await d.newPage(); watch(q, 'fullscreen');
    await q.goto(SITE_URL); await q.waitForFunction(ready, null, { timeout: 20000 });
    await q.click('#menu-fullscreen').catch(() => {}); await q.waitForTimeout(300);
    const fsr = await q.evaluate(() => ({ fs: !!document.fullscreenElement, sa: UI.standalone() }));
    ok(!fsr.sa, 'fullscreen tab is not "installed" ' + JSON.stringify(fsr));
    await d.close();
  });

  await t('standalone download (dist/PrismDescent.html) runs from file:// with no network', async () => {
    const c = await browser.newContext({ viewport: { width: 1024, height: 600 } });
    await c.route('**/*', (r) => (r.request().url().startsWith('file:') || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
    const p = await c.newPage(); watch(p, 'standalone');
    await p.goto('file://' + path.join(SITE, 'dist', 'PrismDescent.html'));
    await p.waitForFunction(ready, null, { timeout: 20000 });
    ok(await p.evaluate(() => Render.ok && !!window.PD_STANDALONE), 'standalone flag');
    await c.close();
  });

  // 2.1.11: a page that stays open keeps its version for days (an app's browser on a phone). Its menu asks the site which one
  // is published, offers a newer one, and starts again only when that one has arrived
  await t('2.1.11 a page that stayed open offers the newer published version in its menu, where nothing moves; updating keeps the save, and asks where the browser could not store it; without a connection the game goes on; the offline versions never ask', async () => {
    const page0 = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), sw0 = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8'), V = /const VERSION = '([\d.]+)'/.exec(page0)[1], NEW = '99.0.0'; let live = V, down = false, slow = 0; const asked = [];
    const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; asked.push(u); if (down) return r.destroy();
      if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'max-age=600' }); return r.end(sw0.replace('prism-descent-' + V, 'prism-descent-' + live)); }
      if (u === '/' || u === '/index.html') { const s = page0.replace(`VERSION = '${V}'`, `VERSION = '${live}'`); return setTimeout(() => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'max-age=600' }); r.end(s); }, slow); }
      const f = path.join(SITE, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
    await new Promise((f) => srv.listen(0, '127.0.0.1', f));
    const c = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await c.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    await c.addInitScript(() => { for (const k of ['requestFullscreen', 'webkitRequestFullscreen']) Object.defineProperty(Element.prototype, k, { value: undefined, configurable: true }); }); // (as on an iPhone: there is no Fullscreen button beside it)
    try {
      const up = () => p.waitForFunction(ready, null, { timeout: 30000 }), st = () => p.evaluate(() => { const b = document.querySelector('#menu-update'), v = document.querySelector('#menu .ver'); return { v: VERSION, shown: !b.hidden && b.getBoundingClientRect().height > 24, text: b.textContent, busy: Newer.busy || b.getAttribute('aria-busy') === 'true', ver: getComputedStyle(v).visibility === 'visible', mark: window.__mark || 0, play: Math.round(document.querySelector('#nav-play').getBoundingClientRect().top - document.querySelector('#menu').getBoundingClientRect().top) }; }); // (within the menu, which glides in for a moment)
      const look = () => p.evaluate(() => { Newer.next = 0; return Newer.look(); }), n = () => asked.filter((u) => u === '/sw.js').length;
      await p.goto(`http://127.0.0.1:${srv.address().port}/`); await up(); await p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((f) => (navigator.serviceWorker.controller ? f() : navigator.serviceWorker.addEventListener('controllerchange', f)))));
      await p.evaluate(() => { window.__mark = 1; Save.data.settings.tutorialDone = true; Save.data.wallet.shards = 77; Save.write(); });
      await look(); let s = await st(); const play = s.play; ok(!s.shown && s.ver, 'the same version: nothing is offered ' + JSON.stringify(s));
      live = '1.0.0'; await look(); s = await st(); ok(!s.shown, 'an older one (a copy of the site that is still to be renewed): nothing ' + JSON.stringify(s));
      live = NEW; let a = n(); await p.evaluate(() => Newer.look()); s = await st(); ok(!s.shown && n() === a, 'asked again within ten minutes');
      await p.evaluate(() => { Main.autoPause = () => {}; Main.startRun('classic', { instant: true }); }); a = n(); await look(); ok(n() === a, 'asked during a run'); await p.evaluate(() => Main.quitToMenu());
      await p.waitForFunction(() => !document.querySelector('#menu-update').hidden, null, { timeout: 10000 }); s = await st(); ok(s.shown && !s.ver && s.text === 'Update to version ' + NEW && s.mark === 1, 'offered when the menu opens: ' + JSON.stringify(s)); ok(s.play === play, `Play moved from ${play} to ${s.play} px`);
      // the version is withdrawn before anybody took it: no longer offered. Then it comes again
      live = V; await look(); s = await st(); ok(!s.shown && s.ver && s.play === play, 'a withdrawn version is still on offer ' + JSON.stringify(s)); live = NEW; await look(); s = await st(); ok(s.shown && s.play === play, 'offered again ' + JSON.stringify(s));
      await p.evaluate(() => { UI.show('settings'); UI.show('menu'); }); s = await st(); ok(s.shown, 'and still there after another screen');
      await p.evaluate(() => { Main.pendingSeed = 5; UI.show('menu'); }); s = await st(); ok(!s.shown, 'not while a shared seed waits for Play'); await p.evaluate(() => { Main.pendingSeed = null; UI.show('menu'); });
      // no connection: the copy kept for offline play answers, which is the old version. The game stays, and says so
      down = true; await p.click('#menu-update'); await p.waitForFunction(() => !Newer.busy && /could not be loaded/.test(document.body.textContent), null, { timeout: 30000 }); s = await st(); ok(s.shown && !s.busy && s.text === 'Update to version ' + NEW && s.v === V && s.mark === 1, 'the game goes on without a connection ' + JSON.stringify(s)); down = false; await p.waitForTimeout(50);
      // the browser stores nothing more (its room is used up): this page holds the only copy, and says so before it goes
      const ask = () => p.evaluate(() => { const d = document.querySelector('.dialog'); return d ? d.textContent : ''; }); a = asked.length;
      await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; Save.data.wallet.shards = 1234; Save.write(); });
      await p.click('#menu-update'); await p.waitForSelector('.dialog', { timeout: 5000 }); let q0 = await ask(); ok(/could not store/.test(q0) && /Settings → Data/.test(q0), 'the question: ' + q0); await p.click('.dialog .btn:not(.danger)'); await p.waitForTimeout(300); s = await st(); ok(s.v === V && s.mark === 1 && !s.busy && !asked.slice(a).some((u) => u !== '/sw.js') && !(await ask()), 'Cancel: nothing is loaded ' + JSON.stringify([s, asked.slice(a)]));
      // a run that waits to be sent and is stored nowhere counts as well; with room again both are stored, and nothing is asked
      await p.evaluate(() => { Storage.prototype.setItem = window.__set; Online._unsaved = [{ mode: 'classic' }]; const s0 = Online.save; Online.save = () => { Online.save = s0; }; }); await p.click('#menu-update'); await p.waitForSelector('.dialog', { timeout: 5000 });
      await p.waitForTimeout(600); await p.click('.dialog .btn:not(.danger)'); // (Cancel again at the same place within half a second is a double tap, which belongs to the first question: it left this one open)
      await p.evaluate(() => { Online._unsaved = null; }); ok(await p.evaluate(() => Newer.kept() && JSON.parse(localStorage.getItem(SAVE_KEY)).wallet.shards === 1234), 'stored as soon as there is room'); 
      // another window has saved since, unseen by this one: its save is taken over, the menu shows it, and its switch works on it
      down = true; await p.evaluate(() => { document.getElementById('toasts').textContent = ''; const d = JSON.parse(localStorage.getItem(SAVE_KEY)); d.wallet.shards = 4321; d.settings.unranked = true; localStorage.setItem(SAVE_KEY, JSON.stringify(d)); }); await p.click('#menu-update'); await p.waitForFunction(() => !Newer.busy && /could not be loaded/.test(document.body.textContent), null, { timeout: 30000 }); down = false;
      const o = await p.evaluate(() => { const sw = document.querySelector('#rank-switch-inline'), out = [sw.getAttribute('aria-checked'), document.querySelector('#menu .wallet').textContent, Save.data.wallet.shards]; sw.click(); out.push(sw.getAttribute('aria-checked'), Save.data.settings.unranked); Save.flush(); const d = JSON.parse(localStorage.getItem(SAVE_KEY)); out.push(d.settings.unranked, d.wallet.shards); return out.join(' '); }); ok(o === 'false ◆ 4,321 4321 true false false 4321', 'the save of another window: ' + o); await p.evaluate(() => { Save.data.wallet.shards = 77; Save.write(); });
      // a slow one: the kept copy answers after 3.5 s, and is the new one as soon as that has arrived
      slow = 4500; await Promise.all([p.waitForNavigation({ timeout: 40000 }), p.click('#menu-update')]); await up(); s = await st(); const w = await p.evaluate(() => Save.data.wallet.shards);
      ok(s.v === NEW && !s.shown && s.mark === 0 && w === 77, 'updated, with the save: ' + JSON.stringify(s) + ' ' + w); ok(!perr.length, perr.join(' | '));
      // the offline version for children and the downloaded file ask nobody
      for (const u of [SITE_URL + 'guide/play/', 'file://' + path.join(SITE, 'dist', 'PrismDescent.html')]) { const q = await c.newPage(); await q.goto(u); await q.waitForFunction(ready, null, { timeout: 30000 }); const x = await q.evaluate(async () => { UI.show('menu'); await Newer.look(); return [Newer.next, document.querySelector('#menu-update').hidden]; }); ok(x[0] === 0 && x[1], u + ' asked ' + JSON.stringify(x)); await q.close(); }
    } finally { await c.close(); srv.closeAllConnections(); srv.close(); }
  });

  // A filter on a school's computers, or a hotel's sign-in page, answers at the game's address with a page of its own and "200 OK". It was kept in
  // place of the game: without a connection that page opened, until the next good visit (up to 2.5.0)
  await t('2.5.1 somebody else\'s page at the game\'s address is shown, but never kept in place of the game, neither on a visit nor when a new version is installed; a new version of the game is kept', async () => {
    const page0 = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), sw0 = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8'), V = /const VERSION = '([\d.]+)'/.exec(page0)[1], WIFI = '<!doctype html><title>Hotel WiFi</title><p>Please sign in'; let live = V, portal = false, half = false, down = false;
    const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], send = (type, body) => { r.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' }); r.end(body); }; if (down) return r.destroy();
      if (u === '/sw.js') return send('text/javascript', sw0.replace('prism-descent-' + V, 'prism-descent-' + live)); if (u === '/' || u === '/index.html') return portal ? send('text/html', WIFI) : send('text/html; charset=utf-8', page0.replace(`VERSION = '${V}'`, `VERSION = '${live}'`).slice(0, half ? page0.length * 0.7 : undefined));
      const f = path.join(SITE, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } send(TYPES[path.extname(f)] || 'application/octet-stream', fs.readFileSync(f)); });
    await new Promise((f) => srv.listen(0, '127.0.0.1', f)); const c = await browser.newContext(), p = await c.newPage(), HOME = `http://127.0.0.1:${srv.address().port}/`;
    try {
      const go = async (what, want) => { await p.goto(HOME); if (want === 'Hotel WiFi') { ok(await p.title() === want, what + ': ' + await p.title()); return; } await p.waitForFunction(ready, null, { timeout: 30000 }).catch(async () => { throw new Error(what + ': ' + await p.title()); }); const v = await p.evaluate(() => VERSION); ok(v === want, what + ': version ' + v); };
      const kept = (v) => until(p, async (v) => { const c = await caches.open('prism-descent-' + v), r = await c.match('./index.html'); return !!r && (await r.text()).includes(`const VERSION = '${v}'`); }, v, 'the page of ' + v + ' was not kept');
      await go('the first visit', V); await p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((f) => (navigator.serviceWorker.controller ? f() : navigator.serviceWorker.addEventListener('controllerchange', f))))); await kept(V);
      portal = true; await go('the filter', 'Hotel WiFi'); await p.waitForTimeout(300); down = true; await go('then without a connection', V); down = false; portal = false;
      // the page breaks off on its way, and nothing says so: what came has the game's mark in it, but no end
      half = true; await p.goto(HOME); ok(await p.evaluate(() => document.documentElement.outerHTML.includes("const VERSION = '") && typeof Main === 'undefined'), 'half a page'); await p.waitForTimeout(500); half = false; down = true; await go('half a page, then without a connection', V); down = false; portal = true;
      // a new version is out, but its page does not get through: its service worker is not installed, and the one that is there goes on
      live = '99.0.0'; const how = await p.evaluate(async () => { const g = await navigator.serviceWorker.getRegistration(); await g.update().catch(() => {}); for (let i = 0; i < 100 && (g.installing || g.waiting); i++) await new Promise((f) => setTimeout(f, 50)); return [!!g.active, !!g.installing, !!g.waiting].join(); }); ok(how === 'true,false,false', 'the service worker: ' + how); down = true; await go('an update behind the filter, then without a connection', V); down = false;
      portal = false; await go('a good connection again', '99.0.0'); await until(p, async () => (await caches.keys()).join() === 'prism-descent-99.0.0', null, 'the new worker has not taken over'); await kept('99.0.0'); down = true; await go('the new version without a connection', '99.0.0');
    } finally { await c.close(); srv.closeAllConnections(); srv.close(); }
  });

  // The page uses up the site's answer while the worker still waits for the browser's storage: a copy taken only then fails, and nothing is kept
  await t('2.5.1 a visit keeps the page for offline play also where the browser\'s storage answers later than the site', async () => {
    const late = 'const open0 = caches.open.bind(caches); caches.open = (n) => new Promise((f) => setTimeout(() => open0(n).then(f), 500));\n';
    const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(SITE, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(u === '/sw.js' ? late + fs.readFileSync(f, 'utf8') : fs.readFileSync(f)); });
    await new Promise((f) => srv.listen(0, '127.0.0.1', f)); const c = await browser.newContext(), p = await c.newPage(), HOME = `http://127.0.0.1:${srv.address().port}/`;
    try {
      await p.goto(HOME); await p.waitForFunction(ready, null, { timeout: 30000 }); await p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((f) => (navigator.serviceWorker.controller ? f() : navigator.serviceWorker.addEventListener('controllerchange', f)))));
      const gone = await p.evaluate(async () => { let n = 0; for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (/\/(index\.html)?$/.test(new URL(r.url).pathname)) n += await c.delete(r); } return n; }); ok(gone === 2, 'thrown away: ' + gone);
      const r = await p.goto(HOME); ok(r.fromServiceWorker(), 'the worker answered'); await until(p, async () => { for (const k of await caches.keys()) { const r = await (await caches.open(k)).match('./index.html'); if (r && (await r.text()).includes("const VERSION = '")) return true; } return false; }, null, 'the page was not kept');
    } finally { await c.close(); srv.closeAllConnections(); srv.close(); }
  });

  // A storage that never answers kept the worker from starting its work, and the browser holds every visit back until then; and where the site had only
  // an error to show, that did not come either. (No browser is known to do this by itself)
  await t('2.5.2 a browser\'s storage that never answers holds no visit up', async () => {
    let first = '', broken = false; const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(SITE, u === '/' ? 'index.html' : u); if (broken && u === '/') { r.writeHead(503, { 'content-type': 'text/html' }); return r.end('<!doctype html><title>Come back later</title>'); } if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(u === '/sw.js' ? first + fs.readFileSync(f, 'utf8') : fs.readFileSync(f)); });
    await new Promise((f) => srv.listen(0, '127.0.0.1', f)); const HOME = `http://127.0.0.1:${srv.address().port}/`, a = await browser.newContext(), b = await browser.newContext();
    try {
      first = 'caches.keys = () => new Promise(() => {});\n'; const p = await a.newPage(); await p.goto(HOME); await p.waitForFunction(ready, null, { timeout: 30000 }); await until(p, async () => { const g = await navigator.serviceWorker.getRegistration(); return !!g && !g.installing && !g.waiting && !!g.active; }, null, 'the worker was not installed');
      await p.goto(HOME, { timeout: 15000 }); await p.waitForFunction(ready, null, { timeout: 15000 }); await a.close(); // (its menu went on being drawn, without a graphics card: the next page took eleven seconds beside it in Chromium 131, and once more than fifteen)
      first = 'let dead = false; const open0 = caches.open.bind(caches); caches.open = (n) => (dead ? new Promise(() => {}) : open0(n)); self.addEventListener("message", () => { dead = true; });\n'; const q = await b.newPage(); await q.goto(HOME); await q.waitForFunction(ready, null, { timeout: 30000 }); await q.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((f) => (navigator.serviceWorker.controller ? f() : navigator.serviceWorker.addEventListener('controllerchange', f))))); await q.evaluate(() => navigator.serviceWorker.controller.postMessage('now'));
      broken = true; await q.goto(HOME, { timeout: 15000 }); ok(await q.title() === 'Come back later', 'the site’s own answer: ' + await q.title()); broken = false; await q.goto(HOME, { timeout: 15000 }); await q.waitForFunction(ready, null, { timeout: 15000 });
    } finally { await a.close().catch(() => {}); await b.close(); srv.closeAllConnections(); srv.close(); }
  });

  // A friend's challenge from a newer version waits in the address: the page gets that version by itself, once
  await t('2.5.1 a challenge that needs a newer version: the page loads it without a tap and keeps the challenge; where the old page comes again it does not go round in circles, and the button is there', async () => {
    const page0 = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), sw0 = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8'), V = /const VERSION = '([\d.]+)'/.exec(page0)[1], NEW = '99.0.0'; let stuck = false, first = true, pages = 0;
    const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(sw0.replace('prism-descent-' + V, 'prism-descent-' + NEW)); }
      if (u === '/') { const nav = q.headers['sec-fetch-mode'] === 'navigate', old = nav && (first || stuck); if (nav) { first = false; pages++; } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return r.end(old ? page0 : page0.replace(`VERSION = '${V}'`, `VERSION = '${NEW}'`)); }
      const f = path.join(SITE, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
    await new Promise((f) => srv.listen(0, '127.0.0.1', f)); const c = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), HOME = `http://127.0.0.1:${srv.address().port}/`;
    try {
      const p = await c.newPage(); await p.goto(HOME); await p.waitForFunction(ready, null, { timeout: 30000 }); const text = await p.evaluate(() => { const v = Race.V; Race.V = 2; const x = '2' + Race.part('abc'); Race.V = v; return x; }); await p.close();
      for (stuck of [false, true]) { first = true; pages = 0; const q = await c.newPage(); await q.goto(HOME + '?seed=BLUEFOX7&mode=classic#race=' + text); const want = stuck ? V : NEW;
        await q.waitForFunction((want) => typeof Main !== 'undefined' && Main.state === 'menu' && VERSION === want && performance.getEntriesByType('navigation')[0].type === 'reload' && document.getElementById('loading').classList.contains('done'), want, { timeout: 40000 }).catch(async () => { throw new Error(`${stuck ? 'the old page again' : 'the new version'}: ${pages} pages, ` + await q.evaluate(() => VERSION + ' ' + performance.getEntriesByType('navigation')[0].type)); });
        await q.waitForTimeout(1500); const s = await q.evaluate(() => ({ button: !document.querySelector('#menu-update').hidden, busy: Newer.busy, hash: location.hash.slice(0, 7), said: /It needs the newest version/.test(document.body.textContent) })), j = JSON.stringify(s) + ' ' + pages + ' pages';
        ok(pages === 2 && s.button === stuck && !s.busy && s.hash === '#race=2' && s.said, (stuck ? 'the old page came again: ' : 'updated: ') + j); await q.close(); }
    } finally { await c.close(); srv.closeAllConnections(); srv.close(); }
  });

  // A link to the game showed no more than its address where it was sent to: no title, no text, no picture
  await t('2.3.1 a link to the game has a title, a text and a picture where it is sent to; the versions without a network have none of it', async () => {
    const page = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), of = (html) => Object.fromEntries([...html.matchAll(/<meta (?:property|name)="((?:og|twitter):[a-z_:]+)" content="([^"]*)">/g)].map((m) => [m[1], m[2]])), o = of(page), j = JSON.stringify(o);
    ok(o['og:type'] === 'website' && o['og:site_name'] && o['og:title'] && o['og:description'].length > 40 && o['og:description'].length < 160 && o['twitter:card'] === 'summary_large_image' && o['og:image:alt'], 'the tags: ' + j);
    ok(page.indexOf('og:title') < 4096, 'near the top, for those that read no further: ' + page.indexOf('og:title')); ok(!('og:url' in o) && !/rel="canonical"/.test(page), 'no address in it: some would send that one instead of the link with the course: ' + j);
    const base = 'https://thetwinsagez-bit.github.io/prism-descent/'; ok(o['og:image'].startsWith(base), 'a whole address: ' + j); const f = path.join(SITE, o['og:image'].slice(base.length)); ok(fs.existsSync(f), 'the picture is on the site: ' + f);
    const d = fs.readFileSync(f); let size = ''; for (let i = 2; i < d.length - 9 && d[0] === 0xff && d[1] === 0xd8;) { if (d[i] !== 0xff) break; const k = d[i + 1]; if (k >= 0xc0 && k <= 0xc3) { size = d.readUInt16BE(i + 7) + 'x' + d.readUInt16BE(i + 5); break; } i += 2 + d.readUInt16BE(i + 2); }
    ok(size === o['og:image:width'] + 'x' + o['og:image:height'] && d.length < 6e5, 'its size: ' + size + ' ' + d.length + ' ' + j);
    for (const u of ['dist/PrismDescent.html', 'guide/play/index.html']) ok(!/(og|twitter):/.test(fs.readFileSync(path.join(SITE, u), 'utf8').slice(0, 20000)), u);
  });

  await t('2.5.0 race/, where a friend\'s challenge leads: a small page with a preview of its own that hands the whole link on to the game and leaves no entry behind, also where the game was opened before, and without a connection then', async () => {
    const f = fs.readFileSync(path.join(SITE, 'race/index.html'), 'utf8'), g = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), tag = (html, n) => (new RegExp(`<meta (?:property|name)="${n}" content="([^"]*)">`).exec(html) || [])[1];
    ok(f.length < 4096 && tag(f, 'og:title') === 'Race my ghost' && /^Same course, same start\./.test(tag(f, 'og:description')) && tag(f, 'og:description').length < 100, f.slice(0, 900)); for (const n of ['og:site_name', 'og:type', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card']) ok(tag(f, n) && tag(f, n) === tag(g, n), n + ' as on the game\'s page: ' + tag(f, n));
    ok(!/og:url|canonical|http-equiv/.test(f), 'no other address in it, no refresh'); ok(f.match(/https?:\/\/[^"]*/g).every((u) => u.startsWith('https://thetwinsagez-bit.github.io/prism-descent/')), 'only the site\'s own address');
    const c = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await c.newPage(); watch(p, 'race'); await p.goto(SITE_URL); await p.waitForFunction(ready, null, { timeout: 20000 }); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    const n = await p.evaluate(() => history.length), q = '?seed=FGR2C&mode=classic#race=10VpJl90nOR3bTZI4FUTY7fEF9njU6MDG5Xst23aslHI2z7mfa8BghMaC0V2UanIZYlRtrYobLoIXo4KLJTCF9boeCkCAGiyIu0qysPjcOVXf37pliXpmt1RXDr3wHqIiNMSlDVulL7RqbBbkTK2qW0yzFhsUG77mT9oAuOX1pA2xidMrtPHAMT6Q8Fr3XPdsklk017Y5PAjFABMdMv2PdPYPB9zHhuq7GBzYilbTfq9bMmJU2NPoaN1yEkRDqDNii3HLPWmxI', plain = (u) => u.replace(/#.*/, (h) => h.replace(/-/g, '')); // (a link that 2.5.0 has sent: its text has no hyphens yet, the address in the browser has them)
    await p.goto(SITE_URL + 'race/' + q); await p.waitForFunction(() => typeof UI !== 'undefined' && UI.current === 'race', null, { timeout: 20000 }); const now = p.url(); ok(plain(now) === SITE_URL + q && /#race=\w+-\w{60}-/.test(now), now.slice(0, 200)); ok(await p.evaluate(() => history.length) === n + 1, 'an entry of its own'); ok(/2,266/.test(await p.evaluate(() => UI.root.innerText)), 'the challenge');
    // without a connection, too: the game's own copy answers for race/ (which is not kept itself)
    await p.goto('about:blank'); await c.setOffline(true); await p.goto(now.replace(SITE_URL, SITE_URL + 'race/')); await p.waitForFunction(() => typeof UI !== 'undefined' && UI.current === 'race', null, { timeout: 20000 }); ok(p.url() === now && /2,266/.test(await p.evaluate(() => UI.root.innerText)), 'without a connection: ' + p.url().slice(0, 120)); await c.setOffline(false);
    ok(!(await p.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat())).some((u) => /race|seed/.test(u)), 'kept in the offline copy'); await c.close();
  });

  await t('no console errors in any context', async () => { ok(!errs.length, errs.slice(0, 4).join(' | ')); });

  await browser.close(); site.close(); host.close();
  console.log(`deploy: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
