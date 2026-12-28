// End-to-end browser test: drives every screen, button and mode in headless Chromium (SwiftShader WebGL).
// Usage: node tests/browser.js [path/to/game.html]   — screenshots go to .shots/
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const OUT = process.env.SHOTS || path.join(__dirname, '..', '.shots');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const results = [];
const LIMIT = Number(process.env.TEST_TIMEOUT || 150000);
const log = (line) => { results.push(line); console.log(line); };
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null; // local debugging: run only matching tests (and boot)
// the long rendered simulations and on-screen pixel measurements (minutes each on the CI runner)
const HEAVY = /mid-ground towers|instant start shows towers|moving platforms: chevrons|warning diamonds on screen|^soak:|^bloom on High/;
// ... and the half of them that CI runs as a job of its own (one job of all took 18 minutes there, 2.1.10)
const HEAVY2 = /instant start shows towers|moving platforms: chevrons|^mid-ground towers \(Ultra|^soak:/;
// CI runs the suite as parallel jobs (v1.15.1's single job reached 55 of its 60 minutes): SHARD=heavy runs the tests
// above (heavy1 and heavy2: its halves), SHARD=rest the others; unset runs everything. "rest" alone took 44 minutes there (2.1.9), so it is divided into
// three blocks of about equal time, in the order of this file: SHARD=rest1, rest2, rest3; block(n) below begins the next one.
// Boot, the tutorial (it leaves the save as the later tests expect it) and the final error check run in every one of them
const SHARD = process.env.SHARD || '';
if (SHARD && !/^(heavy[12]?|rest[123]?)$/.test(SHARD)) { console.log('SHARD must be heavy, heavy1, heavy2, rest, rest1, rest2 or rest3'); process.exit(2); }
let blockNow = 1; const block = (n) => { blockNow = n; };
const inShard = (name) => /^heavy/.test(SHARD) ? HEAVY.test(name) && (SHARD === 'heavy' || (SHARD === 'heavy2') === HEAVY2.test(name)) : !HEAVY.test(name) && (SHARD === 'rest' || SHARD === 'rest' + blockNow || /^tutorial shows/.test(name));
let settle = async () => {}, where = async () => '', running = 'loading'; // (set once the suite's first page is there; the test at work)
async function t(name, fn) {
  if (ONLY && !ONLY.test(name) && !/^boot:/.test(name)) return;
  // boot and the final console-error check run in every shard (each shard is its own browser: pass CK a-P3)
  if (SHARD && !/^boot:|^no console errors overall$/.test(name) && !inShard(name)) return;
  const t0 = Date.now(); running = name;
  // the long rendered simulations (thousands of software-rendered frames) took 50-95 s here and over 150 s on the CI
  // runner, where the first timeout left its script running in the page and the next ones timed out behind it (v1.15.1)
  const lim = HEAVY.test(name) ? Math.max(LIMIT, 600000) : LIMIT; // the diamonds' pixel test also passed 150 s there (CI on 42c5ae4)
  let timer;
  const to = new Promise((_, rej) => { timer = setTimeout(async () => rej(new Error(`timed out after ${lim} ms${await where()}`)), lim); });
  try { await Promise.race([fn(), to]); pass++; log(`ok   ${name} (${Date.now() - t0} ms)`); }
  catch (e) { fail++; log(`FAIL ${name}: ${e.message.split('\n')[0]}`); }
  finally { clearTimeout(timer); }
  const t1 = Date.now(); await settle(); if (Date.now() - t1 > 2000) log(`     (what this test drew took ${Date.now() - t1} ms longer)`);
}
const ok = (v, m) => { if (!v) throw new Error(m || 'assertion failed'); };
// (the last one is Firefox's: three.js makes an empty texture to draw into while the flip of the picture before it is still set)
const IGNORE = /GPU stall due to ReadPixels|GL Driver Message|swiftshader|Automatic fallback to software WebGL|Alpha-premult and y-flip are deprecated for non-DOM-Element uploads/i;

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  // the revive offer (2.1) would stand between a crash and the results in the many tests written before it: it is off in
  // every page of this suite (the page's own Main.offerRevive kept as window.__offerRevive) and the revive tests put it back.
  // Without a graphics card drawing is the processor's work, and every page of the game draws at full speed: with two to four of
  // them open a page took over 30 s to load on the CI runner (e69f1ae). So while a test has pages of its own open the suite's
  // first page runs on at two steps a second and draws nothing, and pages that only share a save (overHttp) draw ten times a
  // second (window.__rest, in ms). Two frames a second were too many (2.1.11): left at High by the test before, the first page
  // made the next one load for 36 s, at Ultra for 52 s, and for 2.5 s when it drew nothing (four cores, Chromium 131)
  const resting = (ms) => { window.__rest = ms; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => window.__rest ? setTimeout(() => raf(f), window.__rest) : raf(f); };
  { const nc = browser.newContext.bind(browser); let first = null, others = 0; const rest = (ms) => Promise.all(first.pages().map((p) => p.evaluate((ms) => { window.__rest = ms; if (typeof Render === 'undefined') return; if (ms && !window.__draws) { window.__draws = Render._render; Render._render = () => {}; } else if (!ms && window.__draws) { Render._render = window.__draws; window.__draws = null; Render.dirty = true; } }, ms).catch(() => {})));
    browser.newContext = async (o) => { const c = await nc(o); await c.addInitScript(() => window.addEventListener('load', () => { if (typeof Main !== 'undefined') { window.__offerRevive = Main.offerRevive; Main.offerRevive = () => false; window.__canOffer = Main.canOffer; Main.canOffer = () => false; } }));
      if (!first) { first = c; await c.addInitScript(resting, 0); return c; }
      c.on('close', () => { if (--others === 0) rest(0); }); if (++others === 1) await rest(500); return c; }; }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  const watch = (p) => {
    p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORE.test(m.text())) errors.push(`during "${running}": ${m.type()}: ${m.text()}`); });
    p.on('pageerror', (e) => errors.push(`during "${running}": pageerror: ${e.message}`));
  };
  watch(page);
  // A test can send thousands of frames to the graphics within a second. Without a graphics card they are drawn for up to a
  // minute afterwards, and whatever comes next waits behind them: a page opened by the next test took 73 s to load, and 1.6 s
  // once the first page had caught up (two cores, Chromium 131; a CI job of 2.1.10 failed by it). So a test begins when the
  // one before it has been drawn: reading one pixel waits for all that was sent before
  settle = () => { let timer; return Promise.race([page.evaluate(() => { const r = typeof Render !== 'undefined' && Render.renderer, g = r && r.getContext(); if (!g || g.isContextLost()) return;
      const at = g.getParameter(g.FRAMEBUFFER_BINDING); if (at) g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); if (at) g.bindFramebuffer(g.FRAMEBUFFER, at); }).catch(() => {}),
    new Promise((f) => { timer = setTimeout(f, 240000); })]).then(() => clearTimeout(timer)); };
  // A test that does not end says what it waits for and where every open page is. One that gives no answer is stuck in a script
  // of its own, or behind the graphics (one save for all pages, once on CI, 2.1.11: the log said "timed out" and nothing else).
  // Which of the two says who is at work in that second (on Linux): the page's own process, or the one that draws
  { const open = new Set(), say = (a) => String(a == null ? '' : a).replace(/\s+/g, ' ').slice(0, 110);
    for (const [o, names] of [[page, ['goto', 'reload', 'evaluate', 'waitForFunction', 'waitForSelector', 'waitForEvent', 'waitForTimeout', 'click', 'tap', 'screenshot', 'close']], [ctx, ['newPage', 'newCDPSession', 'close']]]) { const P = Object.getPrototypeOf(o);
      for (const k of names) { const f = P[k]; if (typeof f === 'function') P[k] = function (...a) { const c = { k, a: say(a[0]), at: Date.now() }, r = f.apply(this, a); open.add(c); const end = () => open.delete(c); Promise.resolve(r).then(end, end); return r; }; } }
    const work = () => { const o = {}; let all = []; try { all = fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d)); } catch (e) { /* not Linux */ }
      for (const d of all) try { const k = /--type=(renderer|gpu-process)/.exec(fs.readFileSync(`/proc/${d}/cmdline`, 'utf8')); if (k) { const s = fs.readFileSync(`/proc/${d}/stat`, 'utf8').replace(/^.*\) /s, '').split(' '); o[k[1] + ' ' + d] = Number(s[11]) + Number(s[12]); } } catch (e) { /* it has just ended */ } return o; };
    where = async () => { const was = work(); await new Promise((f) => setTimeout(f, 1000)); const now = work(), busy = Object.keys(now).filter((k) => k in was && now[k] - was[k] > 20).map((k) => `${k.split(' ')[0]} ${now[k] - was[k]} %`);
      const left = [...open].sort((a, b) => a.at - b.at).slice(-4).map((c) => `${c.k} ${c.a} (for ${Math.round((Date.now() - c.at) / 1000)} s)`);
      const pages = await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p) => Promise.race([p.mainFrame().evaluate(() => [document.readyState, typeof Main !== 'undefined' ? Main.state : 'no game', typeof UI !== 'undefined' ? UI.current : '', Math.round(performance.now() / 1000) + ' s old'].join(' ')).catch(() => 'closed'), new Promise((f) => setTimeout(() => f('no answer'), 5000))])));
      return `; it waits for: ${left.join(' | ') || 'nothing of the browser'}; pages: ${pages.join(' | ')}; at work: ${busy.join(', ') || 'nobody'}`; }; }
  const url = 'file://' + FILE;
  // The same page over http, for tests in which pages share their storage or are started again: from file://, with a second
  // context open, this browser (158) loses the storage of any page, a plain one too, in one of three starts
  const overHttp = async () => { const s = require('http').createServer((q, r) => { const main = q.url.split('?')[0] === '/'; r.writeHead(200, { 'content-type': main ? 'text/html' : /json|manifest/.test(q.url) ? 'application/json' : 'text/plain' }); r.end(main ? fs.readFileSync(FILE) : /json|manifest/.test(q.url) ? '{}' : ''); });
    await new Promise((f) => s.listen(0, '127.0.0.1', f)); return { url: `http://localhost:${s.address().port}/`, close: () => s.close(), ctx: async (o) => { const c = await browser.newContext(o); c.setDefaultNavigationTimeout(90000); await c.addInitScript(() => { delete Navigator.prototype.serviceWorker; }); await c.addInitScript(resting, 100); return c; } }; };
  // Tests about taps and storage: once its menu is up the page draws nothing more. Every simulated step was drawn, in software; on
  // the CI runner that stretched the gaps between taps, and the time until a screen came, to seconds
  const still = () => { Render.frame = () => {}; };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const screen = () => ev(() => UI.current);
  const state = () => ev(() => Main.state);
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  const clickText = async (text, scope = '#ui') => {
    const ok2 = await ev(([text, scope]) => {
      const b = [...document.querySelectorAll(scope + ' button')].find((x) => x.offsetParent !== null && !x.disabled && x.textContent.trim().startsWith(text));
      if (!b) return false; b.click(); return true;
    }, [text, scope]);
    if (!ok2) throw new Error('no button "' + text + '"');
    await wait(120);
  };
  // wait for n more game frames (a slow CI runner may render only a few frames in a fixed wall-clock wait)
  const frames = async (n) => { const f0 = await ev(() => Main.frameNo || 0); await page.waitForFunction(([f, k]) => (Main.frameNo || 0) >= f + k, [f0, n], { timeout: 20000 }); };
  // step the game in fixed 1/60 s frames inside the page until cond (a JS expression) holds: no real-time waits,
  // which a slow CI runner can stall; a headless focus pause is resumed
  // while holdFocus is on, auto-pause is off, so any pause seen here came from game code: that is a failure (pass X)
  const stepUntil = async (cond, max) => {
    const r = await ev(([c, m]) => { const f = new Function('return ' + c); for (let i = 0; i < m && !f(); i++) { if (Main.state === 'paused') { if (window.__autoPause) return 'paused'; Main.resume(); } Main.update(1 / 60); } return f(); }, [cond, max]);
    if (r === 'paused') throw new Error('the run paused unexpectedly while stepping (' + cond + ')');
    return r;
  };
  // input tests: a stray headless blur / visibility event must not pause the run between a key press and its effect
  const holdFocus = (on) => ev((v) => { if (v) { window.__autoPause = window.__autoPause || Main.autoPause; Main.autoPause = () => {}; if (Main.state === 'paused') Main.resume(); } else if (window.__autoPause) { Main.autoPause = window.__autoPause; window.__autoPause = null; } }, on);
  const until = (fn, arg, ms = 5000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
  const toMenu = async () => { await ev(() => { if (Main.state !== 'menu') Main.quitToMenu(); else UI.show('menu'); }); await wait(100); };

  await t('boot: loads, WebGL ok, menu shown', async () => {
    await page.goto(url);
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 15000 });
    // the loading screen fades out 250 ms after boot
    await page.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
    const s = await ev(() => ({ ok: Render.ok, v: VERSION, load: !document.getElementById('loading') || getComputedStyle(document.getElementById('loading')).display === 'none' || document.getElementById('loading').classList.contains('done') }));
    ok(s.ok, 'renderer'); ok(s.load, 'loading screen hidden');
    await wait(600); await shot('01-menu');
  });

  await t('menu: every nav button opens its screen and Esc returns', async () => {
    const ids = ['modes', 'studio', 'themes', 'achievements', 'stats', 'boards', 'settings', 'howto', 'credits'];
    for (const id of ids) {
      await ev((id) => document.getElementById('nav-' + id).click(), id);
      await wait(150);
      const cur = await screen();
      ok(cur === id, `nav-${id} opened ${cur}`);
      await shot('02-' + id);
      await page.keyboard.press('Escape'); await wait(150);
      ok((await screen()) === 'menu', `Esc from ${id} -> ${await screen()}`);
    }
  });

  await t('crawl: every non-destructive button in every screen works without errors', async () => {
    const SKIP = /^(Delete|Reset|Restore|Import|Load|Play|Start|Export|Download|Back|Quit|Main menu|Show the tutorial|Copy|Paste|Share|Screenshot|Fullscreen|Theater|Save as|Rename|Duplicate|Edit)/i;
    const screens = ['modes', 'themes', 'achievements', 'stats', 'boards', 'settings', 'howto', 'credits', 'studio'];
    let clicked = 0;
    for (const sc of screens) {
      const n = await ev((sc) => { UI.show(sc); return document.querySelectorAll('#ui button').length; }, sc);
      for (let i = 0; i < n && i < 140; i++) {
        const label = await ev(([sc, i, skip]) => {
          if (UI.current !== sc) UI.show(sc);
          const b = document.querySelectorAll('#ui button')[i];
          if (!b || b.disabled || b.offsetParent === null) return null;
          const txt = b.textContent.trim();
          if (new RegExp(skip, 'i').test(txt) || b.classList.contains('danger') || /^nav-play/.test(b.id)) return null;
          b.click(); return txt;
        }, [sc, i, SKIP.source]);
        if (label !== null) clicked++;
        await wait(15);
        // dismiss modal dialogs opened by a button (prompt/confirm) without accepting
        await ev(() => { const m = document.querySelector('.modal'); if (m) { const c = [...m.querySelectorAll('button')].find((b) => /cancel|close|no/i.test(b.textContent)); if (c) c.click(); } });
        if (await state() !== 'menu') await toMenu();
      }
    }
    ok(clicked > 100, 'clicked only ' + clicked);
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await toMenu();
  });

  // pass CD b-P4-1/2: a tap that changes nothing (the current colour's swatch, the same hex in capitals, the hue bar on
  // white) is no edit: no "Colour Theorist" count, no undo step, redo kept, and the theme does not become a draft
  await t('studio: taps that change no colour are no edit (pass CD b-P4)', async () => {
    await ev(() => { Studio.tab = 'colors'; UI.show('studio'); Studio.select({ kind: 'color', key: 'trackPrimary' }); Studio.set('#ffffff'); Studio.commit(); Studio.select({ kind: 'color', key: 'trackPrimary' }); Studio.render(); }); await wait(150); // selected while white, as a player would
    const s0 = await ev(() => { Save.data.theme.recent = [Studio.get()]; Studio.refreshPalettes(); Studio.dirty = false; Studio.redo.push(Studio.snapshot()); return { e: Save.data.stats.colorEdits, u: Studio.undo.length, r: Studio.redo.length, c: Studio.get() }; });
    await wait(80);
    const sw = await page.$('#ui [data-pal="recent"] button'); ok(sw, 'a Recent swatch'); if (sw) await sw.click();
    const hex = await page.$('#ui input[data-role="hex"]'); await hex.fill(s0.c.toUpperCase()); await hex.press('Enter');
    const hb = await (await page.$('#ui .hue')).boundingBox(); await page.mouse.click(hb.x + hb.width * 0.3, hb.y + hb.height / 2); await wait(100);
    const s1 = await ev(() => ({ e: Save.data.stats.colorEdits, u: Studio.undo.length, r: Studio.redo.length, c: Studio.get(), d: Studio.dirty }));
    ok(s1.c === s0.c && s1.e === s0.e && s1.u === s0.u && s1.r === s0.r && !s1.d, 'no edit counted, no undo step, redo kept, not a draft: ' + JSON.stringify([s0, s1]));
  });
  // pass CE b-F1/F2: after Undo the picker follows the restored colour (a hue tap on white stays white), and a brightness
  // move or a hue arrow key that leaves the colour unchanged adds no undo step
  await t('studio: the picker follows Undo; sliders and arrow keys that change nothing add no undo step (pass CE b)', async () => {
    await ev(() => { Studio.tab = 'colors'; UI.show('studio'); Studio.lastPush = 0; Studio.select({ kind: 'color', key: 'ballPrimary' }); Studio.record(); Studio.set('#ffffff'); Studio.commit();
      Studio.lastPush = 0; Studio.record(); Studio.set('#ff0000'); Studio.commit(); Studio.render(); Studio.doUndo(); }); await wait(150);
    const s0 = await ev(() => ({ c: Studio.get(), e: Save.data.stats.colorEdits, u: Studio.undo.length, r: Studio.redo.length }));
    const hb = await (await page.$('#ui .hue')).boundingBox(); await page.mouse.click(hb.x + hb.width * 0.3, hb.y + hb.height / 2); await wait(80);
    await ev(() => { const b = document.querySelector('#ui input[aria-label="Brightness"]'); b.value = 20; b.dispatchEvent(new Event('input')); b.dispatchEvent(new Event('change')); });
    await page.focus('#ui .hue'); await page.keyboard.press('ArrowRight'); await wait(80);
    const s1 = await ev(() => ({ c: Studio.get(), e: Save.data.stats.colorEdits, u: Studio.undo.length, r: Studio.redo.length }));
    ok(s0.c === '#ffffff' && s1.c === '#ffffff' && s1.e === s0.e && s1.u === s0.u && s1.r === s0.r, 'unchanged colour, no edit, no undo step, redo kept: ' + JSON.stringify([s0, s1]));
  });
  // pass CF b-F1: on a grey the hue arrow keys leave the colour grey but still move the hue shown (dot, aria value)
  await t('studio: hue arrow keys on a grey show the new hue (pass CF b-F1)', async () => {
    await ev(() => { Studio.tab = 'colors'; UI.show('studio'); Studio.select({ kind: 'color', key: 'ballPrimary' }); Studio.set('#808080'); Studio.commit(); Studio.select({ kind: 'color', key: 'ballPrimary' }); Studio.render(); }); await wait(150);
    const a0 = await ev(() => document.querySelector('#ui .hue').getAttribute('aria-valuenow'));
    await page.focus('#ui .hue'); for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowRight'); await wait(80);
    const a1 = await ev(() => ({ v: document.querySelector('#ui .hue').getAttribute('aria-valuenow'), h: Math.round(Studio.hsv[0]), c: Studio.get() }));
    ok(a1.c === '#808080' && a1.h === 60 && Number(a1.v) === 60 && a0 !== a1.v, 'grey stays grey, the hue shown moves with the keys: ' + JSON.stringify([a0, a1]));
  });
  // pass CG b3/b4/b5: the picker starts from the current theme's colour after a theme change; it follows its gradient
  // stop when a move re-sorts the stops; a sphere-gradient colour does not turn a built-in theme into an "(edited)" draft
  await t('studio: picker follows a theme change and a re-sorted stop; sphere gradient edits leave the theme (pass CG b3–b5)', async () => {
    const r = await ev(() => {
      const out = {}, P = (n) => PRESETS.find((x) => x.name === n);
      Main.setTheme(P('Prism')); Studio.tab = 'colors'; Studio.cat = 'player'; UI.show('studio'); Studio.select({ kind: 'color', key: 'ballPrimary' });
      UI.show('menu'); Main.setTheme(P('Toxic Green')); UI.show('studio');
      out.b3 = { base: Studio.base, now: Studio.get(), hsv: Studio.hsv.map((x) => Math.round(x)), want: Color.hsv(Studio.get()).map((x) => Math.round(x)) };
      Studio.cat = 'env'; Studio.render();
      const g = Studio.draft.gradient, c0 = g[0].c; Studio.select({ kind: 'grad', i: 0 });
      const pos = document.querySelector('#ui input[aria-label="Stop 1 position"]'); pos.value = 0.99; pos.dispatchEvent(new Event('input'));
      out.b4 = { picked: Studio.get(), want: c0, i: Studio.target.i, n: g.length };
      UI.show('menu'); Main.setTheme(P('Prism')); Save.data.theme.current = 'prism'; UI.show('studio');
      const cur0 = Save.data.theme.current, name0 = Main.theme.name;
      if (!Save.data.cosmetics.gradient || !Save.data.cosmetics.gradient.length) Save.data.cosmetics.gradient = [{ c: '#ff0000', p: 0 }, { c: '#0000ff', p: 1 }];
      Studio.select({ kind: 'sgrad', i: 0 }); Studio.set(Save.data.cosmetics.gradient[0].c === '#123456' ? '#654321' : '#123456');
      out.b5 = { cur0, cur: Save.data.theme.current, name0, name: Main.theme.name };
      UI.show('menu'); return out;
    });
    ok(r.b3.base === r.b3.now && r.b3.hsv.join() === r.b3.want.join(), 'the picker starts from the new theme\'s colour: ' + JSON.stringify(r.b3));
    ok(r.b4.picked === r.b4.want && r.b4.i > 0, 'the picker follows its moved stop: ' + JSON.stringify(r.b4));
    ok(r.b5.cur === r.b5.cur0 && r.b5.name === r.b5.name0 && !/edited/.test(r.b5.name), 'a sphere gradient colour leaves the theme as it was: ' + JSON.stringify(r.b5));
  });
  // pass CH b-F2/b-F3: "+ Add stop" keeps the picker on its stop; undoing a sphere-only edit leaves the theme (and another
  // theme's working copy) alone
  await t('studio: Add stop keeps the picked stop; undo of a sphere edit leaves the theme (pass CH b-F2/b-F3)', async () => {
    const r = await ev(() => {
      const out = {}, P = (n) => PRESETS.find((x) => x.name === n);
      UI.show('menu'); Main.setTheme(P('Prism')); Save.data.theme.current = 'prism'; Studio.tab = 'colors'; Studio.cat = 'env'; UI.show('studio');
      const g = Studio.draft.gradient, last = g.length - 1, c = g[last].c; Studio.select({ kind: 'grad', i: last }); Studio.render();
      [...document.querySelectorAll('#ui button')].find((b) => b.textContent === '+ Add stop').click();
      out.f2 = { picked: Studio.get(), want: c, base: Studio.base };
      Studio.doUndo(); Studio.close(); // as Done: its delayed save runs now
      // a working copy of another theme, then a sphere gradient edit on Prism and its undo
      Save.data.theme.draft = Object.assign(Themes.sanitize(P('Blood Moon'), P('Blood Moon')), { id: 'draft', name: 'Blood Moon (edited)' }); Save.data.theme.draft.colors.sky = '#123456';
      Main.setTheme(P('Prism')); Save.data.theme.current = 'prism'; Studio.tab = 'sphere'; UI.show('studio');
      if (!Save.data.cosmetics.gradient || Save.data.cosmetics.gradient.length < 2) Save.data.cosmetics.gradient = [{ c: '#ff0000', p: 0 }, { c: '#0000ff', p: 1 }];
      Studio.lastPush = 0; Studio.select({ kind: 'sgrad', i: 0 }); Studio.record(); Studio.set(Save.data.cosmetics.gradient[0].c === '#224466' ? '#664422' : '#224466'); Studio.commit();
      Studio.doUndo(); Studio.flushPending();
      out.f3 = { cur: Save.data.theme.current, name: Main.theme.name, draft: Save.data.theme.draft && Save.data.theme.draft.name, sky: Save.data.theme.draft && Save.data.theme.draft.colors.sky };
      Save.data.theme.draft = null; UI.show('menu'); return out;
    });
    ok(r.f2.picked === r.f2.want && r.f2.base === r.f2.want, 'the picker stays on its stop after Add stop: ' + JSON.stringify(r.f2));
    ok(r.f3.cur === 'prism' && !/edited/.test(r.f3.name) && r.f3.draft === 'Blood Moon (edited)' && r.f3.sky === '#123456', 'undo of a sphere edit leaves the theme and the other working copy: ' + JSON.stringify(r.f3));
  });
  // pass CJ b-F3/b-F5: undo that takes the picked stop away moves the picker off it; removing another stop keeps the picked
  // one; a sphere stop is not edited once the sphere uses another pattern
  await t('studio: the picker leaves stops that are gone and keeps others (pass CJ b-F3/b-F5)', async () => {
    const r = await ev(() => {
      const out = {}, P = (n) => PRESETS.find((x) => x.name === n), C = Save.data.cosmetics, pat0 = C.pattern;
      UI.show('menu'); Main.setTheme(P('Prism')); Save.data.theme.current = 'prism'; Studio.tab = 'colors'; Studio.cat = 'env'; UI.show('studio');
      const g = Studio.draft.gradient, n0 = g.length;
      Studio.render(); Studio.lastPush = 0; [...document.querySelectorAll('#ui button')].find((b) => b.textContent === '+ Add stop').click();
      const ni = Studio.draft.gradient.length - 1; Studio.select({ kind: 'grad', i: ni }); Studio.render();
      Studio.doUndo(); // the added stop is gone
      out.f3 = { kind: Studio.target.kind, n: Studio.draft.gradient.length, n0, ok: Studio.get() === Studio.base };
      const G = Studio.draft.gradient, c = G[G.length - 1].c; Studio.select({ kind: 'grad', i: G.length - 1 }); Studio.render();
      if (G.length > 2) document.querySelector('#ui button[aria-label="Remove stop 1"]').click();
      out.f5a = { kind: Studio.target.kind, picked: Studio.get(), want: c, i: Studio.target.i, n: Studio.draft.gradient.length };
      Studio.doUndo(); Studio.close();
      if (!C.gradient || C.gradient.length < 2) C.gradient = [{ c: '#ff0000', p: 0 }, { c: '#0000ff', p: 1 }];
      C.pattern = 'gradient'; Studio.tab = 'sphere'; UI.show('studio'); Studio.select({ kind: 'sgrad', i: 1 }); Studio.render();
      C.pattern = PATTERNS.find((m) => m[0] !== 'gradient')[0]; Studio.render();
      out.f5b = { kind: Studio.target.kind, key: Studio.target.key, picker: !!document.querySelector('#ui [data-gbar="sgrad"]') };
      C.pattern = pat0; Studio.close(); UI.show('menu'); return out;
    });
    ok(r.f3.kind === 'color' && r.f3.n === r.f3.n0 && r.f3.ok, 'undo that removes the picked stop moves the picker off it: ' + JSON.stringify(r.f3));
    ok(r.f5a.n < 3 || (r.f5a.kind === 'grad' && r.f5a.picked === r.f5a.want), 'removing another stop keeps the picked one: ' + JSON.stringify(r.f5a));
    ok(r.f5b.kind === 'color' && r.f5b.key === 'ballPrimary' && !r.f5b.picker, 'a sphere stop is not edited under another pattern: ' + JSON.stringify(r.f5b));
  });
  // pass CK b-P3: "Reset everything" (and loading a code) with fewer gradient stops moves the picker off a stop that is gone
  await t('studio: Reset everything moves the picker off a removed stop (pass CK b-P3)', async () => {
    const r = await page.evaluate(async () => {
      const P = (n) => PRESETS.find((x) => x.name === n), conf = UI.confirm; UI.confirm = async () => true;
      try {
        UI.show('menu'); Main.setTheme(P('Prism')); Save.data.theme.current = 'prism'; Studio.tab = 'colors'; Studio.cat = 'env'; UI.show('studio'); Studio.render();
        const add = () => [...document.querySelectorAll('#ui button')].find((b) => b.textContent === '+ Add stop');
        while (Studio.draft.gradient.length < 6 && add() && !add().disabled) { add().click(); }
        const n = Studio.draft.gradient.length; Studio.select({ kind: 'grad', i: n - 1 }); Studio.render();
        [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'Reset everything').click();
        await new Promise((res) => setTimeout(res, 50));
        const out = { n, after: Studio.draft.gradient.length, kind: Studio.target.kind, i: Studio.target.i, real: Studio.get() === Studio.base };
        Studio.doUndo(); Studio.close(); UI.show('menu'); return out;
      } finally { UI.confirm = conf; }
    });
    ok(r.n > r.after && (r.kind !== 'grad' || r.i < r.after) && r.real, 'the picker is on a colour that exists after Reset everything: ' + JSON.stringify(r));
  });
  // pass CL b-P4: a Mac Safari Dock app is a context where a sign-in link cannot finish (not Mac Chrome); no sign-in prompt there
  await t('online: sign-in links blocked in Home Screen / Dock apps, no prompt to sign in there (pass CL b-P4)', async () => {
    const r = await page.evaluate(() => {
      const sa = UI.standalone, d = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent'), mt = Object.getOwnPropertyDescriptor(Navigator.prototype, 'maxTouchPoints');
      const ownR = Online.ownResults, res = Online.results, out = {};
      const as = (ua, touch, standalone) => { Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true }); Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true }); UI.standalone = () => standalone; return UI.linkBlocked(); };
      try {
        const SAF = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
        const CHR = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
        const IPH = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
        out.iphoneApp = !!as(IPH, 5, true); out.iphoneTab = !!as(IPH, 5, false);
        out.macDock = !!as(SAF, 0, true); out.macTab = !!as(SAF, 0, false); out.macChromeApp = !!as(CHR, 0, true);
        as(SAF, 0, true); Online.ownResults = () => {}; Online.results = { d1: { status: 'queued' } };
        out.text = Online.signedIn() ? null : Online.statusText('d1');
      } finally {
        delete navigator.userAgent; delete navigator.maxTouchPoints; if (d) Object.defineProperty(Navigator.prototype, 'userAgent', d); if (mt) Object.defineProperty(Navigator.prototype, 'maxTouchPoints', mt);
        UI.standalone = sa; Online.ownResults = ownR; Online.results = res;
      }
      out.restored = !UI.linkBlocked(); return out;
    });
    ok(r.iphoneApp && !r.iphoneTab && r.macDock && !r.macTab && !r.macChromeApp && r.restored, 'linkBlocked by context: ' + JSON.stringify(r));
    // 1.17: username sign-in works in Home Screen / Dock apps too (only e-mail links cannot come back there): the line asks to sign in
    ok(r.text === null || /Sign in or create an account/.test(r.text), 'a guest is asked to sign in in any context (username accounts): ' + r.text);
  });
  // pass CN b-P3: a Reset that changes nothing leaves a built-in theme as it is (no "(edited)" copy over the existing working
  // copy, no undo step); choosing the material already chosen adds no undo step either (b-P4)
  await t('menu demo keeps its speed at any refresh rate; a damaged large save is backed up whole (pass CO a-P4)', async () => {
    const r = await page.evaluate(() => {
      const rf = Render.frame; Render.frame = () => {};
      try {
        if (Main.run) Main.quitToMenu(); UI.show('menu');
        const ride = (hz) => { Main.demo = null; Main.update(1 / 60); const st = Main.demo.st, s0 = st.s; for (let i = 0; i < hz; i++) Main.update(1 / hz); return st.s - s0; };
        const d60 = ride(60), d144 = ride(144), d360 = ride(360);
        const K = 'prism-descent-save', orig = localStorage.getItem(K), bad = '{' + 'x'.repeat(300000);
        localStorage.setItem(K, bad); Save.load();
        const kept = JSON.parse(localStorage.getItem(K + '-corrupt') || '""').length;
        localStorage.setItem(K, orig); localStorage.removeItem(K + '-corrupt'); Save.load();
        return { d60, d144, d360, kept, want: bad.length };
      } finally { Render.frame = rf; }
    });
    ok(r.d60 > 1 && Math.abs(r.d144 / r.d60 - 1) < 0.1 && Math.abs(r.d360 / r.d60 - 1) < 0.1, 'demo distance per second at 60/144/360 Hz: ' + JSON.stringify(r));
    ok(r.kept === r.want, 'the damaged save is backed up whole: ' + r.kept + ' of ' + r.want);
  });
  await t('studio: a Reset that changes nothing keeps the theme and the working copy (pass CN b-P3)', async () => {
    const r = await page.evaluate(async () => {
      const P = (n) => PRESETS.find((x) => x.name === n), D = Save.data.theme, conf = UI.confirm; UI.confirm = async () => true;
      try {
        UI.show('menu'); Main.setTheme(P('Arctic Ice')); D.current = P('Arctic Ice').id; Studio.tab = 'colors'; Studio.cat = 'env'; UI.show('studio');
        Studio.select({ kind: 'color', key: 'trackPrimary' }); Studio.record(); Studio.set('#123456'); Studio.commit(); Studio.close(); UI.show('menu');
        const draft0 = D.draft && D.draft.name;
        Main.setTheme(P('Prism')); D.current = P('Prism').id; Studio.tab = 'colors'; Studio.cat = 'env'; UI.show('studio'); Studio.render();
        while (Studio.undo.length) Studio.undo.pop(); Studio.redo.length = 0; Studio.lastPush = 0; Studio.updUndo();
        [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'Reset category').click();
        [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'Reset everything').click(); await new Promise((res) => setTimeout(res, 50));
        Studio.flushPending();
        const out = { draft0, cur: D.current, draft: D.draft && D.draft.name, undo: Studio.undo.length };
        Studio.tab = 'sphere'; Studio.render(); const on = document.querySelector('#ui button.on[aria-pressed="true"]'); if (on) on.click(); out.undo2 = Studio.undo.length;
        Studio.close(); UI.show('menu'); return out;
      } finally { UI.confirm = conf; }
    });
    ok(r.cur === 'prism' && r.draft === r.draft0 && /Arctic Ice/.test(r.draft0 || '') && r.undo === 0 && r.undo2 === 0, 'no-op resets change nothing: ' + JSON.stringify(r));
  });
  // pass CL b-P3: the Undo button follows the first edit of a hue key, a square drag and a slider, not only later picker refreshes
  await t('studio: Undo enables on the first hue / square / slider edit (pass CL b-P3)', async () => {
    const r = await page.evaluate(async () => {
      const P = (n) => PRESETS.find((x) => x.name === n), out = {};
      UI.show('menu'); Main.setTheme(P('Prism')); Save.data.theme.current = 'prism'; Studio.tab = 'colors'; Studio.cat = 'env'; UI.show('studio');
      Studio.select({ kind: 'color', key: 'trackPrimary' }); Studio.render(); await new Promise((res) => setTimeout(res, 30));
      const u = () => document.querySelector('#st-undo'), clear = () => { while (Studio.undo.length) Studio.doUndo(); Studio.redo.length = 0; Studio.lastPush = 0; Studio.render(); };
      clear(); out.start = u().disabled;
      const hue = document.querySelector('#ui .hue'); hue.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      out.hue = !u().disabled; clear();
      const sv = Studio.pk.sv, b = sv.getBoundingClientRect(), pe = (type, x, y) => sv.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, button: 0, buttons: 1 }));
      pe('pointerdown', b.left + b.width * 0.2, b.top + b.height * 0.3); pe('pointermove', b.left + b.width * 0.7, b.top + b.height * 0.6); pe('pointerup', b.left + b.width * 0.7, b.top + b.height * 0.6);
      out.square = !u().disabled; clear();
      const rng = document.querySelector('#ui input[type=range]'); rng.value = String(Number(rng.min) + (Number(rng.max) - Number(rng.min)) * 0.37); rng.dispatchEvent(new Event('input', { bubbles: true }));
      out.slider = !u().disabled; clear();
      // pass CM b-P4: Randomise with every colour locked changes nothing and adds no undo step
      const L = Save.data.theme.locks, L0 = L.slice(), keys = Object.keys(Studio.draft.colors); L.splice(0, L.length, ...keys);
      try { Studio.randomize(keys); out.allLocked = u().disabled && Studio.undo.length === 0; } finally { L.splice(0, L.length, ...L0); }
      clear(); Studio.close(); UI.show('menu'); return out;
    });
    ok(r.start && r.hue && r.square && r.slider, 'Undo enables on the first edit of each kind: ' + JSON.stringify(r));
    ok(r.allLocked, 'Randomise with every colour locked adds no undo step (pass CM b-P4): ' + JSON.stringify(r));
  });
  await t('studio: edit colour, undo/redo, presets, gradient, save theme, share code', async () => {
    await ev(() => { Studio.tab = 'colors'; UI.show('studio'); }); await wait(200);
    const r = await ev(() => {
      Studio.lastPush = 0; const before = Studio.get({ kind: 'color', key: 'trackPrimary' });
      Studio.select({ kind: 'color', key: 'trackPrimary' }); Studio.record(); Studio.set('#ff0000'); Studio.commit();
      const mid = Main.theme.colors.trackPrimary;
      Studio.doUndo(); const undone = Studio.get({ kind: 'color', key: 'trackPrimary' });
      Studio.doRedo(); const redone = Studio.get({ kind: 'color', key: 'trackPrimary' });
      return { before, mid, undone, redone };
    });
    ok(r.mid === '#ff0000', 'live apply ' + r.mid);
    ok(r.undone === r.before, 'undo ' + JSON.stringify(r));
    ok(r.redone === '#ff0000', 'redo ' + r.redone);
    // hex field
    const hex = await page.$('#ui input[aria-label*="HEX" i], #ui input.hex');
    ok(hex, 'hex input'); await hex.fill('#12ab34'); await hex.press('Enter'); await wait(100);
    ok((await ev(() => Studio.get())) === '#12ab34', 'hex input applies');
    await shot('03-studio');
    // whole theme randomize keeps contrast-safe hazard
    await ev(() => Studio.randomize(COLOR_KEYS)); await wait(100);
    // save as new theme via theme tab
    const before = await ev(() => Save.data.theme.custom.length);
    await ev(() => { UI.prompt = async () => 'Test Theme'; });
    await clickText('Save & share'); await wait(100);
    await clickText('Save as'); await wait(300);
    const after = await ev(() => Save.data.theme.custom.length);
    ok(after === before + 1, `custom themes ${before}->${after}`);
    const code = await ev(() => Themes.encode(Save.data.theme.custom[Save.data.theme.custom.length - 1]));
    const back = await ev((c) => Themes.decode(c).name, code);
    ok(back === 'Test Theme', 'share code name ' + back);
    await shot('04-studio-share');
    await toMenu();
  });

  await t('themes: apply each preset, contrast stays safe', async () => {
    const r = await ev(() => {
      const bad = [];
      for (const p of PRESETS) { Main.setTheme(p); const c = Main.colors; if (!c || Color.contrast(c.hazard, Color.mix(c.trackPrimary, c.trackSecondary, 0.5)) < 2.4) bad.push(p.name); }
      Main.setTheme(PRESETS[0]); return { n: PRESETS.length, bad };
    });
    ok(r.n >= 26, 'presets ' + r.n); ok(!r.bad.length, 'low contrast: ' + r.bad.join(','));
    await ev(() => UI.show('themes')); await wait(200); await shot('05-themes');
    // import via code box: dispatch the Load code flow programmatically through Themes
    const imported = await ev(() => { const code = Themes.encode(PRESETS[5]); const t = Themes.decode(code); return t.colors.sky === PRESETS[5].colors.sky; });
    ok(imported, 'code import');
    await toMenu();
  });

  await t('tutorial shows on first play, then countdown and run start', async () => {
    await ev(() => { Save.data.settings.tutorialDone = false; });
    await page.keyboard.press('Space'); await wait(200);
    ok((await screen()) === 'tutorial', 'tutorial ' + await screen());
    await shot('06-tutorial');
    await ev(() => document.querySelector('#ui .btn.primary').click()); await wait(150);
    ok(['countdown', 'playing'].includes(await state()), 'state ' + await state());
    await page.waitForFunction(() => Main.state === 'playing', null, { timeout: 30000 });
    ok(await ev(() => Save.data.settings.tutorialDone), 'tutorial remembered');
  });

  await t('play: keyboard steering moves the ball', async () => {
    await ev(() => { Main.run.invincible = true; });
    const x0 = await ev(() => Main.run.st.x);
    // hold each key until the ball has moved (3 s limit) rather than for a fixed time
    await page.keyboard.down('KeyD'); await until((x) => Main.run.st.x > x + 0.2, x0, 3000); await page.keyboard.up('KeyD');
    const x1 = await ev(() => Main.run.st.x);
    ok(x1 > x0 + 0.2, `x ${x0} -> ${x1}`);
    await page.keyboard.down('ArrowLeft'); await until((x) => Main.run.st.x < x - 0.05, x1, 3000); await page.keyboard.up('ArrowLeft');
    ok((await ev(() => Main.run.st.x)) < x1, 'left');
    await shot('07-play');
  });

  await t('jump: Up / W / Space jump in a run, held keys do not repeat, page never scrolls', async () => {
   try {
    await ev(() => {
      Main.startRun('classic', { instant: true, skipTutorial: true }); Main.run.invincible = true;
      window.__kd = []; window.addEventListener('keydown', (e) => window.__kd.push([e.code, e.defaultPrevented]));
    });
    const hops = () => ev(() => Main.run.hops);
    await holdFocus(true);
    const landed = async () => { if (!(await stepUntil('Main.run.st.grounded', 600))) throw new Error('not grounded: ' + await ev(() => JSON.stringify([Main.state, UI.current, Main.run.st.alive, Main.run.st.h]))); };
    for (const key of ['ArrowUp', 'KeyW', 'Space']) {
      await landed(); const h0 = await hops();
      await page.keyboard.press(key); await until((h) => Main.run.hops > h, h0); await frames(3);
      ok((await hops()) === h0 + 1, key + ' jumped'); ok((await state()) === 'playing', key + ' kept playing');
    }
    await landed(); const h1 = await hops();
    // hold Up through a whole jump and landing (counted in game frames), with extra auto-repeat keydowns
    await page.keyboard.down('ArrowUp'); await until((h) => Main.run.hops > h, h1); await frames(60);
    await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowUp'); await frames(60); await page.keyboard.up('ArrowUp');
    ok((await hops()) === h1 + 1, 'held key jumped once: ' + ((await hops()) - h1));
    const kd = await ev(() => window.__kd);
    ok(kd.length >= 5 && kd.every(([c, p]) => p), 'keys default-prevented ' + JSON.stringify(kd.slice(0, 6)));
    ok((await ev(() => [window.scrollY, document.scrollingElement.scrollTop])).every((v) => v === 0), 'no scroll');
    // toggle off: no jumps, keys still swallowed
    // through applySettings, as the Settings screen does: a slow runner's auto-quality step also calls it, and a run left with
    // P.jump = false from the 'off' window never jumped again (the CI-only failure of v1.12.57-v1.12.59)
    await ev(() => { Save.data.settings.controls.manualJump = false; Main.applySettings(); });
    await landed(); const h2 = await hops();
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space'); await frames(6);
    ok((await hops()) === h2, 'disabled'); ok((await state()) === 'playing', 'Space did not restart');
    await ev(() => { Save.data.settings.controls.manualJump = true; Main.applySettings(); });
    ok(await ev(() => Main.run.P.jump === true), 'jump back on in the run');
    await shot('07b-jump');
    // fast fall: hold S in the air -> shorter flight, flagged on landing; the key never scrolls the page
    await ev(() => { window.__lands = []; const h = RunSim.event; window.__realHandle = h; RunSim.event = (run, e, out) => { if (e[0] === 'land') window.__lands.push([e[1], !!e[8]]); return h(run, e, out); }; });
    const flight = async (hold) => {
      await landed(); await ev(() => { window.__lands.length = 0; });
      // hold S from the jump press itself (it only acts in the air): waiting to see the ball airborne can take
      // most of a short hop on a slow runner
      // a headless focus change can pause the run as the key arrives (the press is then not a jump): resume first, and press
      // again if no jump was made (seen once on CI)
      let done = false;
      for (let attempt = 0; attempt < 2 && !done; attempt++) {
        if (attempt) { if (hold) await page.keyboard.up('KeyS'); await landed(); }
        const h0 = await ev(() => { if (Main.state === 'paused') Main.resume(); return Main.run.hops; });
        await page.keyboard.press('ArrowUp');
        if (hold) await page.keyboard.down('KeyS');
        if (!(await stepUntil(`Main.run.hops > ${h0}`, 30))) continue;
        const s0 = await ev(() => Main.run.st.s);
        done = await stepUntil('window.__lands.length > 0', 900); // up to 15 s of game time
        // diagnostics for a CI-only failure (a jump that never landed, v1.13.0 branch): did the run advance, any errors?
        if (!done) console.log('note: no landing after a jump: ' + await ev((a) => JSON.stringify({ ds: Math.round(Main.run.st.s - a), h: Main.run.st.h, vh: Main.run.st.vh, g: Main.run.st.grounded, alive: Main.run.st.alive, err: Log.errors.slice(-5) }), s0));
      }
      if (hold) await page.keyboard.up('KeyS');
      ok(done, 'landed after the jump: ' + await ev(() => JSON.stringify([Main.state, Main.run.st.grounded, Main.run.st.h, Main.run.hops])));
      return ev(() => window.__lands[0]);
    };
    const [n, d] = [await flight(false), await flight(true)];
    ok(!n[1] && d[1], 'fast-fall flag ' + JSON.stringify([n, d]));
    // how much shorter the flight is depends on the terrain under each hop and on real-time key timing on a slow runner;
    // the exact shortening is asserted deterministically in tests/unit.js ('fast fall: shorter air time ...')
    ok((await ev(() => window.scrollY)) === 0 && (await state()) === 'playing', 'no scroll, still playing');
   } finally {
    await holdFocus(false);
    await ev(() => { if (window.__realHandle) { RunSim.event = window.__realHandle; window.__realHandle = null; } window.__lands = []; });
   }
  });

  await t('jump: gamepad A and D-pad up jump; Space still starts from the menu', async () => {
   const realPads = await ev(() => { window.__realPads = navigator.getGamepads; return true; });
   try {
    await ev(() => {
      const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
      window.__pad = pad; navigator.getGamepads = () => [pad]; Input.cfg.gamepad = true;
    });
    await ev(() => { Main.startRun('classic', { instant: true, skipTutorial: true }); Main.run.invincible = true; });
    await holdFocus(true);
    const hops = () => ev(() => Main.run.hops);
    for (const b of [0, 12]) {
      ok(await stepUntil('Main.run.st.grounded', 600), 'grounded before pad button ' + b);
      const h0 = await hops();
      // the gamepad is polled once per frame: hold until the jump registers, then release for a few frames
      await ev((i) => { window.__pad.buttons[i].pressed = true; }, b); await until((h) => Main.run.hops > h, h0);
      await ev((i) => { window.__pad.buttons[i].pressed = false; }, b); await frames(3);
      ok((await hops()) === h0 + 1, 'pad button ' + b);
    }
    await ev(() => { navigator.getGamepads = () => []; }); await holdFocus(false);
    await toMenu(); await page.keyboard.press('Space'); await wait(200);
    ok(['countdown', 'playing', 'tutorial'].includes(await state()) || (await screen()) === 'tutorial', 'Space starts a run: ' + await state());
    await toMenu();
   } finally {
    await holdFocus(false);
    await ev(() => { if (window.__realPads) navigator.getGamepads = window.__realPads; });
   }
  });

  await t('tunnels: ride a rooftop route in the real game (practice, autopilot on the roof)', async () => {
   try {
    await toMenu();
    await ev(() => {
      const p = Save.data.settings.practice; p.segments = ['tunnel']; p.invincible = false; p.checkpoints = false; p.startSpeed = 26;
      Save.data.settings.tutorialDone = true;
      Main.startRun('practice', { skipTutorial: true, instant: true }); Main.autopilot = 'roof';
    });
    await page.waitForFunction(() => Main.run.roofDist > 20 && Main.run.st.tile && Main.run.st.tile.roof, null, { timeout: 60000 })
      .catch(async () => { throw new Error('never rode a roof: ' + await ev(() => JSON.stringify([Main.state, UI.current, Main.run.mode, Main.run.st.s | 0, Main.run.st.alive, Main.run.roofDist]))); });
    await shot('07c-rooftop');
    const r = await ev(() => ({ alive: Main.run.st.alive, rl: Main.run.roofLandings, d: Main.run.roofDist, calls: Render.stats.calls }));
    ok(r.alive, 'alive on the roof');
    // corridor: drive through the inside (invincible: leaving a roof sideways can drop into the void)
    await ev(() => { Main.run.invincible = true; Main.autopilot = true; });
    // freeze the run the moment the sphere is inside a tube, then step the renderer at 60 fps: on slow machines the
    // sphere can cross a whole tunnel in a couple of rendered frames, so wall-clock waits are not reliable here
    await page.waitForFunction(() => { const st = Main.run.st; const inside = st.grounded && Track.ceiling(st.s, st.x, st.h + 0.9) < st.h + PHYS.R + 2.6; /* a roof low enough that the camera must drop (tall split-level tunnels need not) */ if (inside) { window.__inside = Object.assign({}, st); Main.pause(); } return inside; }, null, { timeout: 60000 })
      .catch(async () => { throw new Error('never inside a tunnel: ' + await ev(() => JSON.stringify([Main.state, Main.run.st.s | 0, Main.run.st.x, Main.run.st.h, Main.run.st.alive]))); });
    const cam = await ev(() => {
      const st = window.__inside, ups = []; // snapshot: a slow frame may move the live sphere on before the pause lands
      for (let i = 0; i < 60; i++) { Render.frame(st, { dt: 1 / 60, time: Main.time + i / 60, snap: false, dead: false, showDead: false }); ups.push(Render.camUp); }
      const steps = ups.slice(1).map((u, i) => Math.abs(u - ups[i]));
      return { alive: st.alive, up: Render.camUp, maxStep: Math.max(...steps), ok: Render.ok, lost: Render.lost, tier: Main.autoTier, ceil: Track.ceiling(st.s, st.x, st.h + 0.9), state: Main.state };
    });
    await shot('07d-inside');
    ok(cam.alive && cam.up < 2.3, 'camera lowered inside: ' + JSON.stringify(cam));
    ok(cam.maxStep < 0.2, 'camera eases (no snapping): ' + JSON.stringify(cam));
   } finally {
    // never leak autopilot / practice settings into the following tests, even when this one fails
    await ev(() => { Main.autopilot = false; Save.data.settings.practice.segments = []; Main.startRun('classic', { instant: true, skipTutorial: true }); });
    await page.waitForFunction(() => Main.state === 'playing', null, { timeout: 30000 });
   }
  });

  await t('pause / resume / restart / quit flow', async () => {
    await page.keyboard.press('Escape'); await wait(150);
    ok((await state()) === 'paused' && (await screen()) === 'pause', 'paused');
    const s0 = await ev(() => Main.run.st.s); await wait(300);
    ok((await ev(() => Main.run.st.s)) === s0, 'sim frozen while paused');
    await shot('08-pause');
    await page.keyboard.press('Escape'); await wait(150);
    ok((await state()) === 'playing', 'resumed');
    await page.keyboard.press('KeyR'); await wait(150);
    ok((await state()) === 'playing' && (await ev(() => Main.run.st.s)) < 20, 'restart');
    await ev(() => Main.pause()); await wait(100);
    await ev(() => { UI.confirm = async () => true; });
    await clickText('Main menu'); await wait(200);
    ok((await state()) === 'menu' && (await screen()) === 'menu', 'quit to menu');
  });

  await t('online board on a phone: the score column stays in view with long names (pass BX b-2)', async () => {
    await page.setViewportSize({ width: 375, height: 667 });
    try {
      await page.waitForFunction(() => innerWidth === 375, null, { timeout: 30000 });
      const r = await ev(async () => {
        const real = Online.board, st = Online.st;
        Online.st = st || { session: null, name: '', queue: [] };
        Online.board = async () => Array.from({ length: 5 }, (_, i) => ({ name: 'Abcdefghij Klmnopqr' + i, score: 12345678, dist: 98765, time: 1799 }));
        const host = el('div', { class: 'panel', style: { position: 'fixed', left: '0', top: '0', width: '100%', boxSizing: 'border-box' } }, SCREENS.onlineBoard('2026-12-17'));
        document.body.append(host); await new Promise((res) => setTimeout(res, 50));
        const box = host.querySelector('.scroll'), th = [...host.querySelectorAll('th')].find((x) => x.textContent === 'Score');
        const b = box.getBoundingClientRect(), c = th.getBoundingClientRect();
        const out = { scoreRight: Math.round(c.right), boxRight: Math.round(b.right), sideways: box.scrollWidth - box.clientWidth };
        host.remove(); Online.board = real; Online.st = st; return out;
      });
      ok(r.scoreRight <= r.boxRight && r.sideways <= 1, 'score column inside the visible box, no sideways scroll: ' + JSON.stringify(r));
    } finally { await page.setViewportSize({ width: 1280, height: 720 }); }
  });

  await t('board rows: the score stays in its box and the own row keeps its name and tag, at every width and text size (pass CW b-P3-1, b-P3-2)', async () => {
    const r = await ev(() => {
      const ts0 = Save.data.settings.access.textSize, bad = [];
      const rows = [{ rank: 1, name: 'WWWWWWWWWWWWWWWWWWWW', score: 98765 }, { rank: 2, name: 'Ana', score: 54321 }, { gap: true }, { rank: 31, name: 'Rolling_Rita', score: 30100, me: true }, { rank: 32, name: 'This run', score: 30050, me: true, run: true }];
      for (const ts of [1, 1.25, 1.5]) {
        Save.data.settings.access.textSize = ts; Main.applySettings();
        for (const w of [254, 284, 378, 446, 640]) { // (the 214 px box of a 320 px phone has tighter cells, by viewport: the layout suite covers it)
          const box = el('div', { class: 'res-board', style: { width: w + 'px' } }, SCREENS.boardTable(rows, { short: true }));
          const host = el('div', { class: 'panel', style: { position: 'fixed', left: '0', top: '0', padding: '0' } }, box); document.body.append(host);
          const b = box.getBoundingClientRect(); if (box.scrollWidth > box.clientWidth + 1) bad.push([ts, w, 'sideways', box.scrollWidth - box.clientWidth]);
          for (const tr of box.querySelectorAll('tbody tr:not(.gap)')) {
            const sc = tr.children[2].getBoundingClientRect(), td = tr.children[1].getBoundingClientRect(), n = tr.querySelector('.bname'), g = tr.querySelector('.btag');
            if (sc.right > b.right + 1) bad.push([ts, w, 'score out', Math.round(sc.right - b.right)]);
            if (n.clientWidth < Math.min(n.scrollWidth, 40)) bad.push([ts, w, 'name squeezed', n.textContent, n.clientWidth]);
            if (g) { const q = g.getBoundingClientRect(); if (q.right > sc.left + 1 || q.right > td.right + 1 || g.scrollWidth > g.clientWidth + 1) bad.push([ts, w, 'tag cut', g.textContent, Math.round(q.right - sc.left)]); }
          }
          host.remove();
        }
      }
      // the five-column table: "12,345 m" and the other cells beside the name stay on one line (pass CX b-P3-1)
      Save.data.settings.access.textSize = 1; Main.applySettings();
      for (const w of [720, 1000, 1600]) {
        const box = el('div', { class: 'scroll', style: { width: w + 'px' } }, SCREENS.boardTable(rows.map((r) => Object.assign({ dist: 12345, time: 754.2 }, r))));
        const host = el('div', { class: 'panel', style: { position: 'fixed', left: '0', top: '0', padding: '0' } }, box); document.body.append(host);
        for (const td of box.querySelectorAll('tbody tr:not(.gap) td:not(.bcell), th')) { const fs = parseFloat(getComputedStyle(td).fontSize); if (td.getBoundingClientRect().height > fs * 2 + 12) bad.push([w, 'cell wraps', td.textContent, Math.round(td.getBoundingClientRect().height)]); }
        if (box.scrollWidth > box.clientWidth + 1) bad.push([w, 'sideways', box.scrollWidth - box.clientWidth]);
        host.remove();
      }
      Save.data.settings.access.textSize = ts0; Main.applySettings();
      return bad;
    });
    ok(r.length === 0, 'board rows fit: ' + JSON.stringify(r.slice(0, 8)));
  });

  await t('theme list: Rainbow Rush is third and Midnight Purple fourth; every built-in theme is listed once (owner, 1.17.9)', async () => {
    const r = await ev(() => { UI.show('themes'); const n = [...document.querySelectorAll('#ui .theme-card .nm')].slice(0, PRESETS.length).map((x) => x.textContent); UI.show('menu'); return { first: n.slice(0, 4), n: n.length, uniq: new Set(n).size, all: PRESETS.every((p) => n.includes(p.name)), presets0: PRESETS[0].name }; });
    ok(r.first[0] === 'Prism' && r.first[1] === 'Toxic Green' && r.first[2] === 'Rainbow Rush' && r.first[3] === 'Midnight Purple' && r.uniq === r.n && r.all && r.presets0 === 'Prism', JSON.stringify(r));
  });

  await t('themes: applying one far down the list keeps the list where it was and the focus on that card (pass CX b-P3-3)', async () => {
    const r = await ev(async () => {
      const cur = Main.theme; UI.show('themes');
      const cards = [...document.querySelectorAll('#ui .theme-card')], c = cards[30], b = document.querySelector('#ui .body');
      c.scrollIntoView({ block: 'center' }); const before = b.scrollTop, name = c.querySelector('.nm').textContent; c.click();
      await new Promise((res) => setTimeout(res, 150)); // after UI.show's own delayed focus (change review CY-1)
      const b2 = document.querySelector('#ui .body'), a = document.activeElement;
      const out = { before, after: b2.scrollTop, focus: a && a.classList.contains('sel') && a.querySelector('.nm').textContent === name, applied: Main.theme.name === name };
      Main.setTheme(cur, false); UI.show('menu'); return out;
    });
    ok(r.before > 100 && Math.abs(r.after - r.before) <= 2 && r.focus && r.applied, JSON.stringify(r));
  });

  await t('pop-ups do not outlive their run (pass BV9)', async () => {
    const r = await ev(() => {
      const old = () => [...UI._hud.pops.children].filter((c) => /OLD-RUN/.test(c.textContent)).length;
      Main.startRun('classic', { instant: true, skipTutorial: true }); UI.pop('OLD-RUN 1', true); UI.pop('OLD-RUN 2');
      const during = old(); Main.quitToMenu(); const menu = UI._hud.pops.children.length;
      Main.startRun('classic', { instant: true, skipTutorial: true }); UI.pop('OLD-RUN 3', true);
      Main.restart(false); const restarted = old(); Main.quitToMenu();
      return { during, menu, restarted };
    });
    ok(r.during === 2 && r.menu === 0 && r.restarted === 0, 'cleared on quit and on a new run: ' + JSON.stringify(r));
  });

  await t('blur auto-pauses a run', async () => {
    await holdFocus(false); // in case an earlier input test failed before restoring it
    await ev(() => Main.startRun('classic', { instant: true })); await wait(200);
    await ev(() => window.dispatchEvent(new Event('blur'))); await wait(100);
    ok((await state()) === 'paused', 'state ' + await state());
    await toMenu();
  });

  await t('crash ends run: results screen, record + stats saved, retry / replay seed', async () => {
    const runs0 = await ev(() => Save.data.stats.runs);
    await ev(() => Main.startRun('classic', { instant: true }));
    // steer off the edge
    await page.keyboard.down('KeyA');
    await page.waitForFunction(() => Main.state === 'over', null, { timeout: 45000 }).catch(async () => { throw new Error('no crash: ' + await ev(() => JSON.stringify([Main.state, UI.current, Main.run.mode, Main.run.st.s | 0, Main.run.st.x, Main.run.st.alive]))); });
    await page.keyboard.up('KeyA');
    await wait(200);
    ok((await screen()) === 'results', 'results ' + await screen());
    await shot('09-results');
    const r = await ev(() => ({ runs: Save.data.stats.runs, best: Save.data.records.classic && Save.data.records.classic.best, seed: Main.run.seed, stored: !!localStorage.getItem('prism-descent-save') }));
    ok(r.runs === runs0 + 1, 'runs counted'); ok(r.best > 0, 'record saved'); ok(r.stored, 'persisted to localStorage');
    await clickText('Same seed'); await wait(150);
    ok((await ev(() => Main.run.seed)) === r.seed && (await state()) === 'playing', 'same seed');
    await ev(() => Main.endRun('crash')); await wait(100);
    await page.keyboard.press('Space'); await wait(150);
    ok((await state()) === 'playing' && (await ev(() => Main.run.seed)) !== r.seed, 'space retries with a new seed');
    await toMenu();
  });

  await t('developer tools never affect ranked runs and mark unranked runs', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = true; Main.dbg.slow = true;
      Main.startRun('classic', { instant: true, seed: 'DBGSLOW' }); Main.run.invincible = true; Main.autopilot = true;
      const t0 = Main.run.time; for (let i = 0; i < 60; i++) Main.update(1 / 60);
      const ranked = { dt: Main.run.time - t0, used: Main.run.debugUsed };
      Main.startRun('zen', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      const zen = { used: Main.run.debugUsed };
      Main.debug = false; Main.dbg.slow = false; Main.autopilot = false;
      return { ranked, zen };
    });
    ok(Math.abs(r.ranked.dt - 1) < 0.05 && !r.ranked.used, 'slow motion ignored in Classic: ' + JSON.stringify(r));
    ok(r.zen.used, 'slow motion in Zen marks the run: ' + JSON.stringify(r));
    // pass B: the panel cannot be opened in a paused ranked run; its buttons refuse ranked runs and mark unranked ones; no XP
    const q = await ev(() => {
      Main.startRun('timetrial', { instant: true, seed: 'DBGB' }); Main.pause();
      const openedPaused = (Main.toggleDebug(), Main.debug);
      Main.debug = true; const refused = UI.dbgTouch() === false; Main.debug = false;
      Main.startRun('zen', { instant: true }); Main.run.debugUsed = false;
      const marked = UI.dbgTouch() && Main.run.debugUsed;
      for (let i = 0; i < 120; i++) Main.update(1 / 60); const xp0 = Save.data.progress.xp; Main.endRun('crash'); const xp1 = Save.data.progress.xp;
      return { openedPaused, refused, kept: Main.run.mode === 'zen', marked, xp: xp1 - xp0 };
    });
    ok(!q.openedPaused && q.refused && q.marked && q.xp === 0, 'developer tools in ranked / unranked runs: ' + JSON.stringify(q));
    await toMenu();
  });

  await t('review pass C: restart while dying keeps the run, Esc closes only a dialog, checkpoints keep height', async () => {
    const r = await ev(async () => {
      Save.data.settings.tutorialDone = true; Main.debug = false; delete Save.data.records.hardcore; Save.data.lastRun = null;
      Main.startRun('hardcore', { instant: true, seed: 'DYING1' }); Main.autopilot = true;
      for (let i = 0; i < 240; i++) Main.update(1 / 60);
      Main.autopilot = false; Main.die(Main.run, 'crash', [0, 0, 0]); const dying = Main.state;
      Main.onAction('start'); // Space during the death animation
      const kept = { dying, rec: !!Save.data.records.hardcore, last: Save.data.lastRun && Save.data.lastRun.mode, fresh: Main.run.time < 0.1 };
      // Esc inside a confirmation dialog on the pause menu
      Main.pause(); const before = Main.state + '/' + UI.current; const dlg = document.createElement('div'); let cancelled = false; UI._openModal(dlg, () => { dlg.remove(); cancelled = true; }); const hadModal = !!UI.modal; const esc = (Main.onAction('pause'), { before, hadModal, cancelled, state: Main.state, modal: !!UI.modal }); // UI.confirm is stubbed by an earlier test
      // practice checkpoint saved on a raised surface
      Main.resume(); Save.data.settings.practice.checkpoints = true; Main.startRun('practice', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      Main.run.cps.push({ s: Main.run.st.s + 4, x: 0, h: 0.8, vs: 20, t: 0 }); Main.restartCheckpoint();
      return { kept, esc, h: Main.run.st.h };
    });
    ok(r.kept.dying === 'dying' && r.kept.rec && r.kept.last === 'hardcore' && r.kept.fresh, 'run finished before restarting: ' + JSON.stringify(r.kept));
    ok(r.esc.hadModal && r.esc.cancelled && r.esc.state === 'paused' && !r.esc.modal, 'Esc closed the dialog and stayed paused: ' + JSON.stringify(r.esc));
    ok(Math.abs(r.h - 0.8) < 1e-6, 'checkpoint height restored: ' + r.h);
    await toMenu();
  });

  await t('review pass F: Daily compares with today\'s best; C inside the studio keeps undo', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false;
      Save.data.records.daily = { best: 1e9, dist: 0, time: 0, date: 0, seed: 'OLD' };
      Save.data.daily.date = localDateKey(); Save.data.daily.best = 1;
      Main.startRun('daily', { instant: true }); Main.autopilot = true; for (let i = 0; i < 120; i++) Main.update(1 / 60); Main.autopilot = false;
      const hud = document.querySelector('.hud-left') ? document.querySelector('.hud-left').textContent : '';
      Main.endRun('crash'); const sum = Main.lastSummary;
      const daily = { prev: sum.prevBest, newBest: sum.newBest, hud: /1e9|1,000,000,000/.test(hud) };
      Main.quitToMenu(); UI.show('studio'); Studio.record(); const n = Studio.undo.length; Main.onAction('customize');
      return { daily, undo: [n, Studio.undo.length] };
    });
    ok(r.daily.prev === 1 && r.daily.newBest && !r.daily.hud, 'Daily best is today\'s: ' + JSON.stringify(r.daily));
    ok(r.undo[0] > 0 && r.undo[1] === r.undo[0], 'undo kept: ' + JSON.stringify(r.undo));
    await toMenu();
  });

  await t('review pass G: first Daily of the day, saved motion blur, key holes, pause-menu restarts', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false;
      Save.data.records.daily = { best: 9000, dist: 0, time: 0, date: 0, seed: 'OLD' }; Save.data.daily.date = '2000-01-01'; Save.data.daily.best = 50; delete Save.data.daily.history[localDateKey()]; // (runs of earlier tests today: they count since 2.1.10)
      Main.startRun('daily', { instant: true }); Main.autopilot = true; for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.autopilot = false;
      Main.endRun('crash'); const daily = { newBest: Main.lastSummary.newBest, text: /today's course/.test(document.querySelector('.panel.results').textContent) };
      Main.quitToMenu();
      const G = Save.data.settings.gfx, keep = JSON.stringify(G);
      G.preset = 'custom'; G.motionBlur = true; G.reducedMotion = true; Main.applySettings(); G.reducedMotion = false; Main.applySettings();
      const blur = G.motionBlur; Object.assign(G, JSON.parse(keep)); Main.applySettings();
      const k = Input.cfg.keys; const saved = k.mute; k.mute = [undefined, 'KeyN']; const dup = [...Input.conflicts()]; k.mute = saved;
      const n0 = Save.data.stats.restarts; Main.startRun('classic', { instant: true }); Main.pause(); Main.restart(false); const restarts = Save.data.stats.restarts - n0;
      return { daily, blur, dup, restarts };
    });
    ok(!r.daily.newBest && r.daily.text, 'first Daily of the day: ' + JSON.stringify(r.daily));
    ok(r.blur === true, 'reduced motion did not overwrite the saved motion blur');
    ok(r.dup.length === 0, 'an empty key slot is not a conflict: ' + JSON.stringify(r.dup));
    ok(r.restarts === 1, 'pause-menu restart counted: ' + r.restarts);
    await toMenu();
  });

  await t('review pass H: Custom Same seed keeps its course best; seed links carry the mode; developer restarts uncounted', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; Save.data.settings.custom.seed = '';
      Main.startRun('custom', { instant: true }); const k1 = Main.run.courseKey; Main.endRun('crash');
      Main.restart(true); const k2 = Main.run.courseKey; Main.endRun('crash');
      const linkable = ['classic', 'hardcore', 'timetrial', 'zen', 'custom', 'practice', 'daily'].map((m) => UI.seedLinkable(m));
      Main.startRun('zen', { instant: true }); Main.run.debugUsed = true; const n0 = Save.data.stats.restarts; Main.pause(); Main.restart(false); const dbg = Save.data.stats.restarts - n0;
      return { same: k1 === k2, linkable, dbg };
    });
    ok(r.same, 'Same seed keeps the Custom course key');
    ok(JSON.stringify(r.linkable) === JSON.stringify([true, true, true, false, false, false, false]), 'seed links only where a seed and mode reproduce the course: ' + JSON.stringify(r.linkable));
    ok(r.dbg === 0, 'developer-tool restart not counted: ' + r.dbg);
    await toMenu();
  });

  await t('review pass J: checkpoint after a crash, theater after restore, no XP shown for developer runs', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; Save.data.settings.practice.checkpoints = true; Save.data.settings.practice.invincible = false;
      Main.startRun('practice', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Main.run.cps.push({ s: Main.run.st.s + 10, x: 0, h: 0, vs: 20, t: 0 }); Main.endRun('crash');
      const btn = [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'Restart from checkpoint');
      if (btn) btn.click(); const cp = { btn: !!btn, state: Main.state, over: Main.run.over };
      Save.data.settings.theater = true; Main.applySettings(); Save.data.settings.theater = false; Main.applySettings();
      const theater = document.getElementById('app').classList.contains('theater');
      Main.startRun('zen', { instant: true }); Main.run.debugUsed = true; for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.endRun('finish');
      return { cp, theater, xp: Main.lastSummary.xp };
    });
    ok(r.cp.btn && r.cp.state === 'playing' && !r.cp.over, 'checkpoint from the results screen: ' + JSON.stringify(r.cp));
    ok(!r.theater, 'theater class follows the restored setting');
    ok(r.xp === 0, 'developer run shows no XP: ' + r.xp);
    await toMenu();
  });

  await t('review pass K: jump timings in help text, checkpoint re-finishes earn no extra XP, R hint on results', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; Save.data.settings.practice.checkpoints = true; Save.data.settings.practice.invincible = false;
      Main.startRun('practice', { instant: true }); Main.autopilot = true; for (let i = 0; i < 240; i++) Main.update(1 / 60); Main.autopilot = false;
      Main.run.cps.push({ s: Main.run.st.s, x: 0, h: 0, vs: 20, t: 0 });
      const xp0 = Save.data.progress.xp; Main.endRun('crash'); const first = Main.lastSummary.xp, xp1 = Save.data.progress.xp;
      const hint = document.querySelector('#ui').textContent.includes('R: last checkpoint');
      Main.restartCheckpoint(); Main.endRun('crash'); const second = Main.lastSummary.xp, xp2 = Save.data.progress.xp;
      Main.quitToMenu(); UI.show('howto'); const help = document.querySelector('#ui').textContent;
      return { first, second, gained1: xp1 - xp0, gained2: xp2 - xp1, hint, help50: help.includes(Math.round(PHYS.COYOTE * 1000) + ' ms after rolling off'), help01: help.includes('0.1 s after') };
    });
    ok(r.first > 0 && r.gained1 === r.first, 'first finish earns XP: ' + JSON.stringify(r));
    ok(r.second === 0 && r.gained2 === 0, 're-finishing from the checkpoint earns nothing new: ' + JSON.stringify(r));
    ok(r.hint, 'results hint names R as the checkpoint key');
    ok(r.help50 && !r.help01, 'How to play shows the real coyote time');
    await toMenu();
  });

  await t('review pass L: Mirror World needs inverted steering for the whole run; Fast fall setting applies mid-run', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; const C = Save.data.settings.controls, A = Save.data.progress.achievements;
      delete A.mirror; C.invert = false; C.fastFall = true;
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      C.invert = true; for (let i = 0; i < 10; i++) Main.update(1 / 60); Main.run.dist = 600; Main.endRun('crash');
      const late = !!A.mirror;
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60); Main.run.dist = 600; Main.endRun('crash');
      const whole = !!A.mirror; C.invert = false; delete A.mirror;
      Main.startRun('classic', { instant: true }); Main.pause(); UI.show('settings', { tab: 'controls' });
      const inp = document.querySelector('input[aria-label="Fast fall"]'); if (inp) inp.click();
      const ff = Main.run.P.fastFall; if (inp) inp.click();
      return { late, whole, found: !!inp, ff, ff2: Main.run.P.fastFall };
    });
    ok(!r.late, 'inverting late does not unlock Mirror World');
    ok(r.whole, 'a whole inverted run unlocks it');
    ok(r.found && r.ff === false && r.ff2 === true, 'fast fall follows the setting mid-run: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass M: a Zen catch earns no rooftop bonus; Manual jump turned on mid-run works at once', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; const C = Save.data.settings.controls;
      Main.startRun('zen', { instant: true }); const run = Main.run; run.roofChain = 2;
      const roof = { roof: true, x0: -3, x1: 3, h0: 3 }; const before = [run.roofLandings, run.gapJumps, run.perfects, run.bonus];
      RunSim.event(run, ['land', 0.6, 8, roof, 0, true, true, false, false, true], []); // a catch landing flagged by Physics.recover
      const caught = { chain: run.roofChain, same: JSON.stringify(before) === JSON.stringify([run.roofLandings, run.gapJumps, run.perfects, run.bonus]) };
      RunSim.event(run, ['land', 0.6, 8, roof, 0, true, true, false, false, false], []); const normal = run.roofLandings - before[0];
      C.manualJump = false; Main.startRun('classic', { instant: true }); const off = Main.run.P.jump;
      Main.pause(); UI.show('settings', { tab: 'controls' });
      const inp = document.querySelector('input[aria-label="Manual jump"]'); if (inp) inp.click();
      const on = Main.run.P.jump;
      C.manualJump = false; C.fastFall = false; Main.applySettings(); const afterOff = [Main.run.P.jump, Main.run.P.fastFall];
      C.manualJump = true; C.fastFall = true; Main.applySettings(); const afterOn = [Main.run.P.jump, Main.run.P.fastFall];
      return { caught, normal, off, on, found: !!inp, afterOff, afterOn };
    });
    ok(r.caught.chain === 0 && r.caught.same, 'catch landing: ' + JSON.stringify(r.caught));
    ok(r.normal === 1, 'a real jump onto a roof still scores');
    ok(r.found && r.off === false && r.on === true, 'manual jump follows the setting mid-run: ' + JSON.stringify(r));
    ok(JSON.stringify(r.afterOff) === '[false,false]' && JSON.stringify(r.afterOn) === '[true,true]', 'restore / import (applySettings) updates the live run: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass P: a shared seed is kept for the mode it names; importing mid-run ends the open run', async () => {
    const r = await ev(async () => {
      Save.data.settings.tutorialDone = true; Main.debug = false;
      Main.pendingSeed = 'LINKSEED'; Main.pendingSeedMode = 'hardcore';
      Main.startRun('zen', { instant: true }); const zenSeed = Main.run.seed, kept = Main.pendingSeed;
      Main.startRun('hardcore', { instant: true }); const hcSeed = Main.run.seed, used = Main.pendingSeed;
      Main.quitToMenu();
      const text = Save.exportText();
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60); Main.pause();
      UI.show('settings', { tab: 'data' });
      const conf = UI.confirm; UI.confirm = async () => true;
      document.querySelector('textarea[aria-label="Save data"]').value = text;
      [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'Import pasted data').click();
      await new Promise((res) => setTimeout(res, 50)); UI.confirm = conf;
      return { zenSeed, kept, hcSeed, used, run: !!Main.run, state: Main.state };
    });
    ok(r.zenSeed !== 'LINKSEED' && r.kept === 'LINKSEED', 'Zen leaves the shared seed alone: ' + JSON.stringify(r));
    ok(r.hcSeed === 'LINKSEED' && r.used === null, 'the named mode gets the seed: ' + JSON.stringify(r));
    ok(!r.run && r.state === 'menu', 'import ended the open run: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('Zen policy: adds lifetime time and distance and its own totals, never runs, skill stats, best-ofs or the headline best', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; const S = Save.data.stats;
      const before = { runs: S.runs, dist: S.distance, time: S.time, best: S.bestDistance, longest: S.longestRun, zt: S.zenTime || 0, zd: S.zenDistance || 0, nm: S.nearMisses };
      Main.startRun('zen', { instant: true }); Main.autopilot = true; for (let i = 0; i < 120; i++) Main.update(1 / 60); Main.autopilot = false;
      Main.run.dist = 99999; Main.run.time = 9999; Main.run.nearMisses = 50; Main.endRun('finish');
      const after = { runs: S.runs, dist: S.distance, time: S.time, best: S.bestDistance, longest: S.longestRun, zt: S.zenTime, zd: S.zenDistance, nm: S.nearMisses };
      const zenRec = (Save.data.records.zen || {}).best || 0;
      Main.quitToMenu(); const headline = [...document.querySelectorAll('#ui .stat')].find((d) => /Personal best/.test(d.textContent));
      const shown = headline ? Number(headline.querySelector('b').textContent.replace(/[^0-9]/g, '')) : -1;
      return { before, after, zenRec, shown, t300: !!Save.data.progress.achievements.t300 && !before.t300 };
    });
    const b = r.before, a = r.after;
    ok(a.dist - b.dist === 99999 && a.time - b.time > 9998, 'Zen adds lifetime distance and time: ' + JSON.stringify(r));
    ok(a.zd - b.zd === 99999 && a.zt - b.zt > 9998, 'Zen totals: ' + JSON.stringify(r));
    ok(a.runs === b.runs && a.best === b.best && a.longest === b.longest && a.nm === b.nm, 'runs, best-ofs and skill counters untouched: ' + JSON.stringify(r));
    ok(r.zenRec > 0 && r.shown >= 0 && r.shown !== r.zenRec, 'headline best excludes the Zen record: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass R: Zen pauses itself after ZEN_IDLE s without input and its restarts are not counted', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false;
      Main.startRun('zen', { instant: true }); const run = Main.run;
      for (let i = 0; i < 30; i++) Main.update(1 / 60);
      const early = Main.state;
      run.lastInput = run.time - Main.ZEN_IDLE + 0.2; // as if idle for almost ZEN_IDLE seconds
      for (let i = 0; i < 6; i++) Main.update(1 / 60);
      const stillPlaying = Main.state;
      for (let i = 0; i < 30 && Main.state === 'playing'; i++) Main.update(1 / 60);
      const idle = Main.state, t0 = run.time; for (let i = 0; i < 30; i++) Main.update(1 / 60);
      const frozen = run.time === t0;
      const n0 = Save.data.stats.restarts; Main.restart(false); const counted = Save.data.stats.restarts - n0;
      Main.startRun('classic', { instant: true }); const n1 = Save.data.stats.restarts; Main.pause(); Main.restart(false); const classic = Save.data.stats.restarts - n1;
      return { early, stillPlaying, idle, frozen, counted, classic };
    });
    ok(r.early === 'playing' && r.stillPlaying === 'playing', 'no pause before the limit: ' + JSON.stringify(r));
    ok(r.idle === 'paused' && r.frozen, 'idle Zen pauses and stops the clock: ' + JSON.stringify(r));
    ok(r.counted === 0 && r.classic === 1, 'Zen restarts are not counted, Classic ones are: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('v1.12 weekly: this week\'s course, twist, best, attempts, ghost and history; card and HUD show the twist', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; const W = Save.data.weekly, wk = isoWeekKey(), tw = Modes.weeklyTwist(wk);
      const before = { attempts: W.week === wk ? W.attempts : 0, played: Save.data.stats.weeklyPlayed || 0 };
      UI.show('modes'); const cardText = document.getElementById('ui').textContent;
      Main.startRun('weekly', { instant: true }); const run = Main.run; Main.autopilot = true;
      for (let i = 0; i < 120; i++) Main.update(1 / 60);
      Main.autopilot = false; const hud = UI._hud.left.textContent;
      const seed = run.seed; run.dist = Math.max(run.dist, 300); Main.endRun('finish');
      const after = { week: W.week, best: W.best, attempts: W.attempts, hist: W.history[wk], played: Save.data.stats.weeklyPlayed, ghost: !!(Save.data.ghosts.weekly && Save.data.ghosts.weekly.seed === seed) };
      Main.quitToMenu();
      return { wk, gen: COURSE_GEN, twist: tw.name, seed, before, after, card: cardText.includes(tw.name) && cardText.includes(wk), hud: hud.includes('Weekly: ' + tw.name), linkable: UI.seedLinkable('weekly') };
    });
    ok(r.seed === 'WEEKLY-' + r.wk + '-' + r.gen, 'weekly seed: ' + JSON.stringify(r));
    ok(r.after.week === r.wk && r.after.best > 0 && r.after.attempts === r.before.attempts + 1 && r.after.hist === r.after.best && r.after.played === r.before.played + 1, 'weekly bookkeeping: ' + JSON.stringify(r));
    ok(r.after.ghost, 'this week\'s best is saved as the weekly ghost: ' + JSON.stringify(r));
    ok(r.card && r.hud && r.linkable === false, 'card and HUD show the twist; weekly seeds are not linkable: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass S: a held key does not keep Zen running; resuming gives a fresh idle window', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false;
      Main.startRun('zen', { instant: true }); const run = Main.run;
      const realSteer = Input.steer; Input.steer = () => 1; // a key held down (or stuck) for the whole run
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.lastInput = run.time - Main.ZEN_IDLE + 0.1;
      for (let i = 0; i < 30 && Main.state === 'playing'; i++) Main.update(1 / 60);
      const held = Main.state; Input.steer = realSteer;
      // nearly idle, then pause and resume by hand: it must not pause again a moment later
      Main.resume(); run.inT0 = null; run.lastInput = run.time - Main.ZEN_IDLE + 0.5; Main.pause(); Main.resume();
      for (let i = 0; i < 60; i++) Main.update(1 / 60);
      const afterResume = Main.state;
      return { held, afterResume };
    });
    ok(r.held === 'paused', 'held steering does not count as activity: ' + JSON.stringify(r));
    ok(r.afterResume === 'playing', 'resume resets the idle window: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass T: small stick corrections count as Zen activity; menu preview resets; a crash always vibrates', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false;
      Main.startRun('zen', { instant: true }); const run = Main.run;
      const realSteer = Input.steer; let k = 0; Input.steer = () => 0.15 * Math.sin(k++ / 12); // gentle analogue corrections
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.lastInput = run.time - Main.ZEN_IDLE + 1.5; run.inT0 = null; // 1.5 s of gentle corrections before the limit
      for (let i = 0; i < 240 && Main.state === 'playing'; i++) Main.update(1 / 60);
      const gentle = Main.state; Input.steer = realSteer;
      // preview: a fast run leaves a long draw distance; the menu demo starts again from the preset's
      Render.drawDist = 200; Main.quitToMenu(); Main.update(1 / 60);
      const menuDraw = Render.drawDist, base = Main.gfx.dist;
      // crash right after a landing pulse: the crash pattern still plays
      const C = Save.data.settings.controls, saved = C.haptics, calls = [], real = navigator.vibrate;
      navigator.vibrate = (p) => { calls.push(p); return true; }; C.haptics = 'on'; Haptics.last = 0;
      Haptics.pulse(20); Haptics.pulse([45, 30, 70], true);
      navigator.vibrate = real; C.haptics = saved;
      return { gentle, menuDraw, base, calls };
    });
    ok(r.gentle === 'playing', 'gentle steering keeps Zen running: ' + JSON.stringify(r));
    ok(r.menuDraw <= Math.max(r.base, 40) + 1, 'menu preview restarts from the preset: ' + JSON.stringify(r));
    ok(r.calls.length === 2 && Array.isArray(r.calls[1]), 'the crash pattern is not throttled: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass U: Zen activity is frame-rate independent; a drifting noisy stick is idle, gentle steering is not', async () => {
    const r = await ev(() => {
      // run Main.zenActivity at a given frame rate for 120 s and count idle pauses
      const sim = (fps, steer) => {
        const run = { time: 0, lastInput: 0 }; let pauses = 0;
        for (let i = 0; i < 120 * fps; i++) {
          run.time += 1 / fps;
          if (Main.zenActivity(run, steer(run.time, i), false)) run.lastInput = run.time;
          if (run.time - run.lastInput > Main.ZEN_IDLE) { pauses++; run.lastInput = run.time; run.inT0 = null; }
        }
        return pauses;
      };
      const cases = {
        stuck: (t) => 0.3,
        drift8bit: (t, i) => 0.3 + (i % 2) * 0.0098,
        noise: (t, i) => 0.3 + 0.003 * Math.sin(i * 12.9898) * 1.7,
        gentle015: (t) => 0.15 * Math.sin(2 * Math.PI * t / 4),
        gentle025: (t) => 0.25 * Math.sin(2 * Math.PI * t / 3),
        keyTaps: (t) => (Math.floor(t / 10) % 2 ? 1 : 0), // a key pressed and released every 10 s
      };
      const out = {};
      for (const [k, f] of Object.entries(cases)) out[k] = [60, 120, 144, 240].map((fps) => sim(fps, f));
      return out;
    });
    for (const k of ['stuck', 'drift8bit', 'noise']) ok(r[k].every((n) => n === 3), k + ' input is idle at every frame rate: ' + JSON.stringify(r));
    for (const k of ['gentle015', 'gentle025', 'keyTaps']) ok(r[k].every((n) => n === 0), k + ' counts as activity at every frame rate: ' + JSON.stringify(r));
  });

  await t('review pass V: day/week rollover updates cards in place (focus and screen kept); unchanged graphics settings skip GPU rebuilds', async () => {
    const r = await ev(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const realDay = localDateKey, realWeek = isoWeekKey;
      UI.show('modes'); await wait(100);
      const screen = document.querySelector('#ui .screen');
      screen.querySelectorAll('details').forEach((d) => { d.open = true; });
      const input = screen.querySelector('input[type="text"], input:not([type])');
      if (input) input.focus();
      const focusBefore = document.activeElement;
      localDateKey = () => '2099-01-01'; isoWeekKey = () => '2099-W01';
      await wait(1300);
      const txt = document.getElementById('ui').textContent;
      const modes = { same: document.querySelector('#ui .screen') === screen, focusKept: document.activeElement === focusBefore, focusWasInput: !!input && focusBefore === input,
        day: txt.includes('2099-01-01'), week: txt.includes('2099-W01'), notPlayed: txt.includes('Not played today yet.') && txt.includes('Not played this week yet.') };
      localDateKey = realDay; isoWeekKey = realWeek;
      // main menu: the Daily card and chip follow the new day too
      UI.show('menu'); await wait(100);
      const menu0 = document.querySelector('#ui .screen');
      const playDaily = [...menu0.querySelectorAll('button')].find((x) => x.textContent === 'Play daily'); if (playDaily) playDaily.focus();
      localDateKey = () => '2099-01-02'; await wait(1300);
      const mtxt = document.getElementById('ui').textContent;
      const menu = { same: document.querySelector('#ui .screen') === menu0, card: mtxt.includes('Same course for everyone today'), focus: !!playDaily && document.activeElement === playDaily && playDaily.isConnected };
      localDateKey = realDay;
      // graphics: re-applying unchanged settings does not resize or rebuild the sphere; a scale change does
      Main.applySettings(); // settle
      let resizes = 0; const rz = Render.resize; Render.resize = function () { resizes++; return rz.apply(this, arguments); };
      const geo0 = Render.S.mesh.geometry;
      Main.applySettings(); Main.applySettings();
      const same = { resizes, geoKept: Render.S.mesh.geometry === geo0 };
      const S = Save.data.settings.gfx, saved = JSON.stringify(S); S.preset = 'custom'; S.scale = (S.scale || 1) === 1 ? 0.9 : 1; Main.applySettings();
      const changed = resizes - same.resizes;
      Object.assign(S, JSON.parse(saved)); Main.applySettings(); Render.resize = rz;
      return { modes, menu, same, changed };
    });
    ok(r.modes.same && r.modes.focusKept && r.modes.focusWasInput, 'Modes screen kept, focus kept: ' + JSON.stringify(r));
    ok(r.modes.day && r.modes.week && r.modes.notPlayed, 'Daily and Weekly cards show the new day / week: ' + JSON.stringify(r));
    ok(r.menu.same && r.menu.card && r.menu.focus, 'menu Daily card refreshed in place, Play daily keeps focus: ' + JSON.stringify(r));
    ok(r.same.resizes === 0 && r.same.geoKept && r.changed === 1, 'GPU rebuilds only on real changes: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass X: menu Daily card keeps its grid spacing; a rainbow theme does not redraw a paused game', async () => {
    const r = await ev(() => {
      UI.show('menu');
      const card = [...document.querySelectorAll('#ui .menu-cards .card')].find((c) => /Daily challenge/.test(c.textContent));
      const info = card && card.firstElementChild;
      const out = { contents: !!info && getComputedStyle(info).display === 'contents' };
      // rainbow theme while paused: no colour refreshes
      Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true });
      const T = Main.theme, saved = T.rainbow; T.rainbow = { keys: ['accent'], speed: 1 };
      let calls = 0; const rc = Main.refreshColors; Main.refreshColors = function () { calls++; return rc.apply(this, arguments); };
      Main.pause(); for (let i = 0; i < 30; i++) Main.update(1 / 60); out.paused = calls;
      Main.resume(); calls = 0; for (let i = 0; i < 30; i++) Main.update(1 / 60); out.playing = calls;
      Main.refreshColors = rc; T.rainbow = saved; Main.quitToMenu();
      return out;
    });
    ok(r.contents, 'Daily card text block uses display: contents: ' + JSON.stringify(r));
    ok(r.paused === 0 && r.playing > 0, 'rainbow refresh only while not paused: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass Y: studio from pause keeps rainbow cycling; R only restarts from the pause screen; Practice checkpoint count', async () => {
    const r = await ev(async () => {
      const out = {};
      Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true });
      const T = Main.theme, saved = T.rainbow; T.rainbow = { keys: ['accent'], speed: 1 };
      let calls = 0; const rc = Main.refreshColors; Main.refreshColors = function () { calls++; return rc.apply(this, arguments); };
      Main.pause(); UI.show('studio'); out.studioFrom = Studio.from;
      for (let i = 0; i < 30; i++) Main.update(1 / 60); out.studio = calls;
      Main.refreshColors = rc; T.rainbow = saved;
      // R in the studio / Settings over a paused run: nothing happens
      const run0 = Main.run;
      out.rStudio = Main.onAction('restart'); out.keptStudio = Main.run === run0 && UI.current === 'studio' && Main.state === 'paused';
      UI.show('settings'); out.rSettings = Main.onAction('restart'); out.keptSettings = Main.run === run0 && UI.current === 'settings';
      // R with the quit dialog open on the pause screen: nothing happens
      UI.show('pause'); const dlg = el('div', { role: 'dialog' }); const p = new Promise((res) => UI._openModal(dlg, () => { dlg.remove(); if (UI.modal === dlg) UI.modal = null; res(false); })); // UI.confirm is stubbed by an earlier test
      out.rModal = Main.onAction('restart'); out.keptModal = Main.run === run0 && !!UI.modal;
      UI.closeModal(); await p;
      // R on the pause screen itself still restarts
      Main.onAction('restart'); out.restarted = Main.run !== run0;
      // Practice HUD: no checkpoint label with checkpoints off; starts at 0 with them on
      const P = Save.data.settings.practice, cp = P.checkpoints;
      P.checkpoints = false; Main.startRun('practice', { instant: true }); UI.updateHud(Main.run, 60);
      out.offTxt = [...document.querySelectorAll('.hud-left')].map((n) => n.textContent).join('|');
      P.checkpoints = true; Main.startRun('practice', { instant: true }); UI.updateHud(Main.run, 60);
      out.onTxt = [...document.querySelectorAll('.hud-left')].map((n) => n.textContent).join('|');
      P.checkpoints = cp; Main.quitToMenu();
      return out;
    });
    ok(r.studioFrom === 'pause' && r.studio > 0, 'studio opened from pause keeps cycling rainbow colours: ' + JSON.stringify(r));
    ok(r.rStudio === false && r.keptStudio && r.rSettings === false && r.keptSettings, 'R does not restart from Customise / Settings over a paused run: ' + JSON.stringify(r));
    ok(r.rModal === false && r.keptModal && r.restarted, 'R ignored under the quit dialog, still restarts from the pause screen: ' + JSON.stringify(r));
    ok(!/Checkpoints/.test(r.offTxt) && /Checkpoints 0/.test(r.onTxt), 'Practice shows saved checkpoints only, when enabled: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass Z: moving obstacles drawn on the physics clock; held steering survives a restart; paused effects; save backup', async () => {
    const r = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; UI.show(null);
      // Z1: a run with a countdown, then a pause: the track is drawn at the run's simulation time, not page time
      Main.startRun('classic'); for (let i = 0; i < 120; i++) Main.update(1 / 60);
      Main.pause(); for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.resume();
      const seen = []; const ut = Render.updateTrack; Render.updateTrack = function (a, b, time) { seen.push(time); return ut.apply(this, arguments); };
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      Render.updateTrack = ut;
      out.st = Main.run.st.t; out.drawn = seen[seen.length - 1]; out.page = Main.time;
      // Z3: Customise over a paused run keeps effect time running and the trail intact
      Main.pause(); Main.update(1 / 60);
      const R = Render.R, pts0 = Array.from(R.pts.slice(0, 30)); const n0 = R.n;
      UI.show('studio'); const dts = []; const up = Render._updParticles; Render._updParticles = function (dt) { dts.push(dt); return up.apply(this, arguments); };
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      Render._updParticles = up;
      out.fxDt = dts.length ? Math.max(...dts) : -1; out.trailKept = R.n === n0 && Array.from(R.pts.slice(0, 30)).every((v, i) => v === pts0[i]);
      UI.show('pause'); Main.resume();
      // Z2: a held steering key survives an instant restart
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft' }));
      Main.restart(false); out.steer = Input.steer();
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft', key: 'ArrowLeft' })); out.released = Input.steer();
      Main.quitToMenu();
      // Z4: a save that makes validation throw still keeps a backup copy
      const keep = Store.raw(SAVE_KEY), keepC = Store.raw(SAVE_KEY + '-corrupt'), keepData = Save.data;
      Save.flush && Save.flush();
      const saved = Store.raw(SAVE_KEY);
      const v = Save.validate, le = Log.err; Log.err = () => {}; let first = true; Save.validate = function (o) { if (first) { first = false; throw new Error('boom'); } return v.apply(this, arguments); };
      try { localStorage.removeItem(SAVE_KEY + '-corrupt'); Save.load(); out.status = Save.status; out.backup = Store.get(SAVE_KEY + '-corrupt'); }
      finally { Save.validate = v; Log.err = le; }
      out.backupMatches = !!out.backup && out.backup === saved; out.backup = !!out.backup;
      Save.status = 'ok'; Save.data = keepData; Save.touch();
      if (keepC == null) localStorage.removeItem(SAVE_KEY + '-corrupt'); else localStorage.setItem(SAVE_KEY + '-corrupt', keepC);
      return out;
    });
    ok(Math.abs(r.drawn - r.st) < 1e-9 && r.page - r.st > 1, 'track drawn at the physics time (page time differs by > 1 s): ' + JSON.stringify(r));
    ok(r.fxDt > 0 && r.trailKept, 'Customise over a paused run: effects advance, trail kept: ' + JSON.stringify(r));
    ok(r.steer < 0 && r.released === 0, 'held steering key still steers after an instant restart: ' + JSON.stringify(r));
    ok(r.status === 'recovered' && r.backupMatches, 'validation failure keeps a backup copy: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AA: drawn obstacles match collision geometry (spinner bar angle, hub, slider, moving tile)', async () => {
    const r = await ev(() => {
      const out = { bars: [], hub: null, slider: null, tile: null };
      Save.data.settings.tutorialDone = true; UI.show(null); Main.startRun('practice', { instant: true });
      for (let i = 0; i < 5; i++) Main.update(1 / 60);
      const st = Main.run.st, row = Track.row(Math.floor(st.s / ROW) + 6), O = Render.origin;
      const keepObs = row.obs, keepTiles = row.tiles;
      const W = (s, x, h) => Array.from(Track.world(s, x, h, [0, 0, 0], new Float64Array(9)));
      const col = (m, i, c) => { const a = m.instanceMatrix.array, o = i * 16 + c * 4; return [a[o], a[o + 1], a[o + 2]]; };
      const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
      const draw = (obs, tiles, t) => { row.obs = obs; row.tiles = tiles; Render.updateTrack(row.s0, row.s0 + ROW - 0.01, t); };
      try {
        const sp = { type: 'spinner', x: 0.4, len: 3, th: 0.36, w: 6, d: 6, ht: 1, hb: 0.15, so: ROW / 2, amp: 0, freq: 1.3, ph: 0 };
        const os = row.s0 + sp.so, h = sp.hb + sp.ht / 2;
        for (const t of [0.2, 0.6, 1.1, 1.9, 2.7]) {
          draw([sp], [], t);
          const a = t * sp.freq + sp.ph, e = 1e-3;
          const p0 = W(os, sp.x, h), p1 = W(os + e * Math.sin(a), sp.x + e * Math.cos(a), h);
          const phys = norm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), drawn = norm(col(Render.T.boxes, 0, 0));
          out.bars.push(+Math.abs(phys[0] * drawn[0] + phys[1] * drawn[1] + phys[2] * drawn[2]).toFixed(4));
          out.barLen = +Math.hypot(...col(Render.T.boxes, 0, 0)).toFixed(4); out.reach = sp.len * 2 + sp.th; // capsule tip to tip
        }
        out.hub = { r: +Math.hypot(...col(Render.T.pillars, 0, 0)).toFixed(4), h: +Math.hypot(...col(Render.T.pillars, 0, 1)).toFixed(4), barHalf: sp.th / 2, top: sp.hb + sp.ht };
        const sl = { type: 'slider', x: 0, amp: 1.6, freq: 1.4, ph: 0.3, w: 1.2, d: 0.8, hb: 0, ht: 1.2, so: 2 };
        draw([sl], [], 2.3);
        const c = col(Render.T.boxes, 0, 3), want = W(row.s0 + sl.so, Physics._obsX(sl, 2.3), sl.hb + sl.ht / 2);
        out.slider = +Math.hypot(c[0] + O[0] - want[0], c[1] + O[1] - want[1], c[2] + O[2] - want[2]).toFixed(4);
        const tl = Object.assign({}, keepTiles[0], { mv: 1.5, mf: 1.1, mp: 0.4 });
        draw([], [tl], 1.7);
        const tc = col(Render.T.tiles, 0, 3), hm = (tl.h0 + tl.h1) / 2 - (tl.fall || 0), TH = tl.th || PHYS.THICK;
        const twant = W(row.s0 + ROW / 2, (tl.x0 + tl.x1) / 2 + Track.tileX(tl, 1.7), hm - TH / 2);
        out.tile = +Math.hypot(tc[0] + O[0] - twant[0], tc[1] + O[1] - twant[1], tc[2] + O[2] - twant[2]).toFixed(4);
      } finally { row.obs = keepObs; row.tiles = keepTiles; Main.quitToMenu(); }
      return out;
    });
    ok(r.bars.every((d) => d > 0.999), 'spinner bar drawn along its collision direction at every angle: ' + JSON.stringify(r));
    ok(Math.abs(r.barLen - r.reach) < 1e-3, 'spinner bar drawn as long as it collides (tip to tip): ' + JSON.stringify(r));
    ok(r.hub.r <= r.hub.barHalf + 1e-6 && r.hub.h <= r.hub.top + 1e-6, 'spinner hub no bigger than the colliding bar: ' + JSON.stringify(r));
    ok(r.slider < 1e-6 && r.tile < 1e-6, 'slider and moving tile drawn where they collide: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AD: a Practice checkpoint re-arms hurdles (row hop marker and flight count cleared)', async () => {
    const r = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; UI.show(null);
      const P = Save.data.settings.practice, cp = P.checkpoints; P.checkpoints = true;
      Main.startRun('practice', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      const st = Main.run.st, row = Track.row(Math.floor(st.s / ROW) + 3);
      const o = { type: 'block', x: 0, so: 1, amp: 0, freq: 0, ph: 0, hb: 0, ht: 0.45, w: 1, d: 0.5 };
      row.obs.push(o);
      st.flight = 3; o.over = 3; o.nm = true; row.hurdled = 3; // as after hopping it on flight 3
      out.can = Main.canCheckpoint(); Main.restartCheckpoint();
      out.flight = Main.run.st.flight; out.over = o.over; out.nm = o.nm; out.hurdled = row.hurdled;
      row.obs.splice(row.obs.indexOf(o), 1); P.checkpoints = cp; Main.quitToMenu();
      return out;
    });
    ok(r.can && r.flight === 0 && !r.over && !r.nm && !r.hurdled, 'checkpoint clears hop state so the same hurdle can score again: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AE: Time Trial stops at the limit whatever the frame length; no crash shake / zoom carried into a new run', async () => {
    const r = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; UI.show(null);
      Main.startRun('timetrial', { instant: true }); Main.run.invincible = true;
      for (let i = 0; i < 30; i++) Main.update(1 / 60);
      const run = Main.run, st = run.st;
      run.time = run.timeLimit - 0.004; st.t = run.time; // 4 ms left, then one long 0.2 s frame (a stall)
      const s0 = st.s, v = st.vs; Main.update(0.2);
      out.moved = st.s - s0; out.allowed = v * (0.004 + 1 / 120) + 0.05; out.result = run.result; out.time = run.time; out.limit = run.timeLimit;
      // crash shake and boost zoom do not carry into the next run
      Render.shake = 1; Render.fovKick = 8; Main.restart(false); out.shake = Render.shake; out.fov = Render.fovKick;
      Main.quitToMenu();
      return out;
    });
    ok(r.result === 'time' && r.time === r.limit && r.moved <= r.allowed, 'no distance after the limit in a long last frame: ' + JSON.stringify(r));
    ok(r.shake === 0 && r.fov === 0, 'a new run starts without crash shake or boost zoom: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AF: a new run starts at its own FOV; a checkpoint restore clears crash shake', async () => {
    const r = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; UI.show(null);
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      Render.camera.fov = 110; Render.camera.updateProjectionMatrix(); // as at top speed
      Main.restart(false); Main.update(1 / 60); out.fovAfter = Render.camera.fov;
      Main.update(1 / 60); out.fovNext = Render.camera.fov;
      const P = Save.data.settings.practice, cp = P.checkpoints; P.checkpoints = true;
      Main.startRun('practice', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      Render.shake = 1; Render.fovKick = 8; Main.restartCheckpoint(); out.shake = Render.shake; out.kick = Render.fovKick;
      P.checkpoints = cp; Main.quitToMenu();
      return out;
    });
    ok(r.fovAfter < 100 && Math.abs(r.fovNext - r.fovAfter) < 1, 'FOV snapped to the new run, not eased from 110: ' + JSON.stringify(r));
    ok(r.shake === 0 && r.kick === 0, 'checkpoint restore clears shake and zoom: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review passes AG/AH: a record row describes its own run; the furthest distance (achievements) never goes down', async () => {
    const r = await ev(() => {
      const snap = JSON.stringify(Save.data), sc = Scoring.score, out = {};
      try {
        Save.data.settings.tutorialDone = true; UI.show(null);
        const fin = (dist, score) => { Main.startRun('hardcore', { instant: true }); const run = Main.run; run.dist = dist; Scoring.score = () => score; Progress.finishRun(run); Scoring.score = sc; Main.quitToMenu(); };
        delete Save.data.records.hardcore;
        fin(2900, 5800); out.first = Object.assign({}, Save.data.records.hardcore);
        fin(1500, 6000); out.second = Object.assign({}, Save.data.records.hardcore);
        const ach = ACH.find((a) => a[0] === 'hc3k'); out.hc3k = ach[5](Save.data)[0];
        out.legacy = Save.validate({ records: { zen: { best: 10, dist: 700, time: 1, date: 1, seed: 'x' } } }).records.zen.maxDist;
      } finally { Scoring.score = sc; Save.data = JSON.parse(snap); Save.touch(); }
      return out;
    });
    ok(r.first.dist === 2900 && r.second.best === 6000 && r.second.dist === 1500 && r.second.maxDist === 2900, 'record run keeps its own distance; furthest kept: ' + JSON.stringify(r));
    ok(r.hc3k === 2900 && r.legacy === 700, 'achievement progress uses the furthest distance; old saves migrate: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AH: Customise over a paused run moves the camera; HUD distance in whole metres', async () => {
    const r = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; UI.show(null);
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Main.pause(); Main.update(1 / 60);
      const c0 = Array.from(Render.camPos); UI.show('studio'); UI.studioCam = true;
      for (let i = 0; i < 20; i++) Main.update(1 / 60);
      out.camMoved = Math.hypot(...Render.camPos.map((v, i) => v - c0[i]));
      UI.studioCam = false; UI.show('pause'); Main.resume();
      Main.run.dist = 1234.6; UI.updateHud(Main.run, 60); out.hud = document.querySelector('.hud-score .sub, #hud .sub') ? document.querySelector('.hud-score .sub, #hud .sub').textContent : [...document.querySelectorAll('.hud-score > *')].map((n) => n.textContent).join('|');
      Main.quitToMenu();
      return out;
    });
    ok(r.camMoved > 0.5, 'orbit camera moves in Customise over a paused run: ' + JSON.stringify(r));
    ok(/1,234 m/.test(r.hud) && !/1,235/.test(r.hud), 'HUD shows whole metres like the results: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review passes AI/AJ: screens over a paused run leave the paused camera as it was; no frozen shake; developer runs labelled not recorded', async () => {
    const r = await ev(() => {
      const out = {}, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), g = Render.gfx, gs = [g.shake, g.reducedMotion];
      Save.data.settings.tutorialDone = true; UI.show(null);
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 90; i++) Main.update(1 / 60);
      const cPrev = Array.from(Render.camPos); Main.update(1 / 60); out.step = d(Render.camPos, cPrev); // a normal frame's camera move
      Main.pause(); Main.update(1 / 60);
      const c0 = Array.from(Render.camPos);
      UI.studioCam = true; UI.show('studio'); for (let i = 0; i < 40; i++) Main.update(1 / 60);
      out.orbit = d(Render.camPos, c0);
      Studio.close(); Main.update(1 / 60);
      out.afterClose = d(Render.camPos, c0); out.screen = UI.current;
      UI.show('settings'); for (let i = 0; i < 60; i++) Main.update(1 / 60);
      UI.show('pause'); Main.update(1 / 60); out.afterSettings = d(Render.camPos, c0);
      // shake does not jitter a frozen picture (Settings over a paused run)
      g.shake = true; g.reducedMotion = false;
      const shot = (sh) => { Render.restoreCam(); Render.shake = sh; UI.show('settings'); for (let i = 0; i < 10; i++) Main.update(1 / 60); const p = Render.camera.position; return [p.x, p.y, p.z]; };
      const p1 = shot(0.6); out.shakeLeft = Render.shake; out.shakeDiff = d(p1, shot(0));
      [g.shake, g.reducedMotion] = gs; Render.shake = 0;
      UI.show('studio'); for (let i = 0; i < 40; i++) Main.update(1 / 60);
      UI.show('pause'); Main.resume(); Main.update(1 / 60);
      out.resumeStep = d(Render.camPos, c0); // continues from the paused camera: no lurch
      // a run with developer tools never claims a record: HUD and results
      const run = Main.run, rec = Save.data.records[run.key];
      Save.data.records[run.key] = Object.assign({}, rec || {}, { best: 1 });
      run.dist = 800; UI._hud.cache = {}; UI.updateHud(run, 60); out.pbPlain = UI._hud.pb.textContent;
      run.debugUsed = true; UI.updateHud(run, 60); out.pbDev = UI._hud.pb.textContent;
      if (rec) Save.data.records[run.key] = rec; else delete Save.data.records[run.key];
      Main.endRun('finish'); out.results = document.body.innerText.includes('Developer tools — not recorded.');
      UI.studioCam = false; Main.quitToMenu();
      return out;
    });
    ok(r.orbit > 1 && r.screen === 'pause', 'orbit view moved the camera: ' + JSON.stringify(r));
    ok(r.afterClose < 1e-9 && r.afterSettings < 1e-9, 'back on the pause screen the camera is exactly as paused: ' + JSON.stringify(r));
    ok(r.shakeDiff < 1e-9 && r.shakeLeft === 0.6, 'no shake jitter while time is frozen: ' + JSON.stringify(r));
    ok(r.resumeStep < 2 * r.step + 0.05, 'resuming continues from the paused camera (no lurch): ' + JSON.stringify(r));
    ok(r.pbPlain === 'New best!' && r.pbDev === 'Developer tools — not recorded' && r.results, 'HUD and results label developer runs: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AJ: records and boards keep the run time as every screen shows it', async () => {
    const r = await ev(() => {
      const snap = JSON.stringify(Save.data), out = {};
      try {
        Save.data.settings.tutorialDone = true; UI.show(null);
        delete Save.data.records.classic; Save.data.boards.classic = [];
        Main.startRun('classic', { instant: true }); const run = Main.run; run.dist = 900; run.time = 59.96;
        out.shown = fmtTime(run.time); Progress.finishRun(run); Main.quitToMenu();
        out.rec = fmtTime(Save.data.records.classic.time); out.board = fmtTime(Save.data.boards.classic[0].time);
      } finally { Save.data = JSON.parse(snap); Save.touch(); }
      return out;
    });
    ok(r.shown === '59.9s' && r.rec === r.shown && r.board === r.shown, 'record / board time matches the screens: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AK: unattended Custom pauses itself; frozen frames do not blend motion-blur history; the paused FOV is restored', async () => {
    const r = await ev(() => {
      const out = {}, g = Render.gfx, gs = [g.motionBlur, g.reducedMotion, g.fov];
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      // AK2: Custom pauses after ZEN_IDLE s without input, like Zen
      Main.startRun('custom', { instant: true }); let run = Main.run;
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.lastInput = run.time - Main.ZEN_IDLE + 0.1; for (let i = 0; i < 30 && Main.state === 'playing'; i++) Main.update(1 / 60);
      out.customIdle = Main.state; Main.quitToMenu();
      Main.startRun('classic', { instant: true }); run = Main.run;
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.lastInput = run.time - Main.ZEN_IDLE - 5; for (let i = 0; i < 30 && Main.state === 'playing'; i++) Main.update(1 / 60);
      out.classicIdle = Main.state; // ranked runs end on their own; never auto-paused
      // AK1: motion blur blends while playing, never on the frozen pause picture, nor on a fresh history
      g.motionBlur = true; g.reducedMotion = false;
      for (let i = 0; i < 5; i++) Main.update(1 / 60);
      const mbNow = () => Render._post.comp.uniforms.mb.value;
      out.mbPlay = mbNow();
      Render.fovKick = 8; Main.update(1 / 60);
      Main.pause(); Main.update(1 / 60); out.mbPause = mbNow(); const f0 = Render.camera.fov;
      UI.studioCam = true; UI.show('studio'); for (let i = 0; i < 20; i++) Main.update(1 / 60); out.mbStudio = mbNow();
      Studio.close(); Main.update(1 / 60); out.mbBack = mbNow();
      Render._sizePost(); UI.show(null); Main.resume(); Main.update(1 / 60); out.mbFresh = mbNow(); Main.update(1 / 60); out.mbAfter = mbNow();
      // AK3: the paused FOV comes back after Settings, plus any FOV-setting change made there
      Main.pause(); Main.update(1 / 60); const f1 = Render.camera.fov;
      UI.show('settings'); for (let i = 0; i < 60; i++) Main.update(1 / 60); out.fovMoved = Render.camera.fov - f1;
      UI.show('pause'); Main.update(1 / 60); out.fovBack = Render.camera.fov - f1;
      UI.show('settings'); g.fov += 10; for (let i = 0; i < 5; i++) Main.update(1 / 60);
      UI.show('pause'); Main.update(1 / 60); out.fovSetting = Render.camera.fov - f1;
      out.f0 = f0;
      [g.motionBlur, g.reducedMotion, g.fov] = gs; UI.studioCam = false; Main.quitToMenu();
      return out;
    });
    ok(r.customIdle === 'paused' && r.classicIdle !== 'paused', 'idle auto-pause covers Custom, not ranked modes: ' + JSON.stringify(r));
    ok(r.mbPlay > 0 && r.mbStudio > 0 && r.mbAfter > 0, 'motion blur still blends in motion: ' + JSON.stringify(r));
    ok(r.mbPause === 0 && r.mbBack === 0 && r.mbFresh === 0, 'frozen and fresh-history frames are unblended: ' + JSON.stringify(r));
    ok(Math.abs(r.fovMoved) > 0.5 && Math.abs(r.fovBack) < 1e-9 && Math.abs(r.fovSetting - 10) < 1e-9, 'paused FOV restored (+ setting change): ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AL: paused FOV respects the narrow-screen clamp; pause before a first frame; snapped views unblended; idle pause adds no physics time', async () => {
    const r = await ev(() => {
      const out = {}, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), g = Render.gfx, gs = [g.motionBlur, g.reducedMotion, g.fov], asp0 = Render.camera.aspect;
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      // AL1: portrait window, FOV setting raised in Settings over a paused run: never past the 108° cap
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 20; i++) Main.update(1 / 60);
      Render.camera.aspect = 390 / 844; Render.camera.updateProjectionMatrix();
      for (let i = 0; i < 240; i++) Main.update(1 / 60);
      Main.pause(); Main.update(1 / 60); const f0 = Render.camera.fov;
      UI.show('settings'); g.fov = gs[2] + 28; for (let i = 0; i < 30; i++) Main.update(1 / 60);
      UI.show('pause'); Main.update(1 / 60); out.fovPortrait = [f0, Render.camera.fov];
      g.fov = gs[2]; Render.camera.aspect = asp0; Render.camera.updateProjectionMatrix(); Main.quitToMenu();
      // AL2: a pause before the run's first frame keeps the run's camera, not the menu's
      for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Main.startRun('classic', { instant: true }); Main.pause(); Main.update(1 / 60);
      const c0 = Array.from(Render.camPos);
      UI.show('settings'); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      UI.show('pause'); Main.update(1 / 60); out.firstFrame = d(Render.camPos, c0);
      Main.quitToMenu();
      // AL3: with motion blur, the first frame after a restart does not blend the old picture
      g.motionBlur = true; g.reducedMotion = false;
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 20; i++) Main.update(1 / 60);
      Main.restart(false); Main.update(1 / 60); const mb1 = Render._post.comp.uniforms.mb.value; Main.update(1 / 60);
      out.mb = [mb1, Render._post.comp.uniforms.mb.value];
      [g.motionBlur, g.reducedMotion] = gs; Main.quitToMenu();
      // AL4: the frame that triggers an idle pause adds nothing to the physics accumulator
      Main.startRun('custom', { instant: true }); const run = Main.run; for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.lastInput = run.time - Main.ZEN_IDLE - 1; Main.acc = 0; Main.update(1 / 60);
      out.idle = [Main.state, Main.acc];
      Main.quitToMenu();
      return out;
    });
    ok(r.fovPortrait[1] <= 108 + 1e-6 && Math.abs(r.fovPortrait[1] - r.fovPortrait[0]) < 4, 'portrait paused FOV stays within the clamp: ' + JSON.stringify(r));
    ok(r.firstFrame < 1e-9, 'pause before a first frame restores the run camera: ' + JSON.stringify(r));
    ok(r.mb[0] === 0 && r.mb[1] > 0, 'snapped frame unblended, then blur resumes: ' + JSON.stringify(r));
    ok(r.idle[0] === 'paused' && r.idle[1] === 0, 'idle pause adds no physics time: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AL-b: browser shortcuts are not game keys; the ghost toggle applies mid-run; a lost GPU context pauses; gamepad sliders and sections', async () => {
    const r = await ev(() => {
      const out = {}, G = Save.data.settings.gfx, ghostWas = G.ghost;
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      const key = (code, mods) => { const e = new KeyboardEvent('keydown', Object.assign({ code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true }, mods || {})); window.dispatchEvent(e); return e.defaultPrevented; };
      // AL1: Ctrl / Cmd / Alt + a bound key stays with the browser
      Main.startRun('classic', { instant: true, seed: 'ALTEST1' }); Main.run.invincible = true;
      for (let i = 0; i < 5; i++) Main.update(1 / 60);
      out.ctrlP = [key('KeyP', { ctrlKey: true }), Main.state];
      out.metaR = [key('KeyR', { metaKey: true }), Main.state, Main.run.seed];
      out.altF = key('KeyF', { altKey: true });
      out.plainP = [key('KeyP'), Main.state];
      Main.resume(); for (let i = 0; i < 300 && Main.state !== 'playing'; i++) Main.update(1 / 60);
      // AL3: losing the WebGL context pauses the run instead of letting it go on unseen
      Render.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
      out.lost = [Render.lost, Main.state];
      Render.canvas.dispatchEvent(new Event('webglcontextrestored'));
      out.restored = Render.lost;
      // AL2: store a ghost for this seed, then the toggle shows and hides it during the next run on the seed
      Main.resume(); for (let i = 0; i < 300 && Main.state !== 'playing'; i++) Main.update(1 / 60);
      for (let i = 0; i < 120; i++) Main.update(1 / 60);
      Ghost.save(Main.run, 1); Main.quitToMenu();
      G.ghost = false; Main.startRun('classic', { instant: true, seed: 'ALTEST1' }); Main.run.invincible = true;
      for (let i = 0; i < 10; i++) Main.update(1 / 60);
      out.offAtStart = [!!Main.run.ghost, !!Render.ghost];
      G.ghost = true; Main.update(1 / 60); out.onMidRun = !!Render.ghost;
      G.ghost = false; Main.update(1 / 60); out.offMidRun = !!Render.ghost;
      G.ghost = ghostWas; delete Save.data.ghosts[Main.run.key]; Main.quitToMenu();
      // AL4: left / right on a focused slider change it; collapsed sections are reachable
      UI.show('settings');
      const sl = [...document.querySelectorAll('#ui input[type=range]')].find((x) => x.offsetParent !== null && Number(x.value) < Number(x.max));
      sl.focus(); const v0 = Number(sl.value); UI.padNav(0, 1); out.slUp = Number(sl.value) - v0; out.slFocus = document.activeElement === sl;
      UI.padNav(0, -1); out.slBack = Number(sl.value) - v0;
      UI.show('modes'); document.querySelectorAll('#ui details').forEach((d) => (d.open = false));
      const tags = new Set(); for (let i = 0; i < 150; i++) { UI.padNav(1, 0); tags.add(document.activeElement.tagName); }
      out.summary = tags.has('SUMMARY');
      UI.show('menu');
      return out;
    });
    ok(!r.ctrlP[0] && r.ctrlP[1] === 'playing' && !r.metaR[0] && r.metaR[1] === 'playing' && r.metaR[2] === 'ALTEST1' && !r.altF, 'modified keys are left to the browser: ' + JSON.stringify(r));
    ok(r.plainP[0] && r.plainP[1] === 'paused', 'a plain P still pauses: ' + JSON.stringify(r));
    ok(r.lost[0] === true && r.lost[1] === 'paused' && r.restored === false, 'context loss pauses the run: ' + JSON.stringify(r));
    ok(r.offAtStart[0] && !r.offAtStart[1] && r.onMidRun && !r.offMidRun, 'ghost toggle applies mid-run: ' + JSON.stringify(r));
    ok(r.slUp > 0 && r.slFocus && r.slBack === 0 && r.summary, 'gamepad slider / summary navigation: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AM: unattended Practice pauses itself; resizing on the pause screen keeps the zoom in step with the window', async () => {
    const a = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      Main.startRun('practice', { instant: true }); const run = Main.run; for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.lastInput = run.time - Main.ZEN_IDLE - 1; Main.update(1 / 60); out.practiceIdle = Main.state; Main.quitToMenu();
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 120; i++) Main.update(1 / 60);
      Main.pause(); Main.update(1 / 60); out.f0 = Render.camera.fov; out.t0 = Render.fovTarget(Main.run.st);
      return out;
    });
    await page.setViewportSize({ width: 390, height: 844 });
    // the window has its new size; then the game's own resize handler runs (a headless runner may deliver the event late)
    await page.waitForFunction(() => innerWidth === 390, null, { timeout: 30000 }).catch(async (e) => { await page.setViewportSize({ width: 1280, height: 720 }); throw e; });
    await ev(() => { window.dispatchEvent(new Event('resize')); Main.update(1 / 60); });
    const b = await ev(() => { Main.update(1 / 60); Main.update(1 / 60); const o = { f1: Render.camera.fov, t1: Render.fovTarget(Main.run.st), asp: Render.camera.aspect, screen: UI.current }; return o; });
    await page.setViewportSize({ width: 1280, height: 720 });
    // the window has its new size; then the game's own resize handler runs (a headless runner may deliver the event late)
    await page.waitForFunction(() => innerWidth === 1280, null, { timeout: 30000 });
    await ev(() => { window.dispatchEvent(new Event('resize')); Main.update(1 / 60); });
    const c = await ev(() => { Main.update(1 / 60); Main.update(1 / 60); const o = { f2: Render.camera.fov }; Main.quitToMenu(); return o; });
    const r = Object.assign(a, b, c);
    ok(r.practiceIdle === 'paused', 'idle Practice pauses itself: ' + JSON.stringify(r));
    ok(r.asp < 0.6 && r.screen === 'pause' && Math.abs(r.f1 - (r.f0 + r.t1 - r.t0)) < 1e-6 && r.f1 > r.f0 + 15, 'portrait resize on the pause screen widens the zoom: ' + JSON.stringify(r));
    ok(Math.abs(r.f2 - r.f0) < 1e-6, 'and back to landscape restores it: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AN: modifier keys can be bound; no run starts or resumes without graphics; a checkpoint restore resets the idle window', async () => {
    const r = await ev(() => {
      const out = {}, K = Input.cfg.keys, saved = JSON.stringify(K), rj = Physics.requestJump;
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      const ev2 = (type, code, mods) => window.dispatchEvent(new KeyboardEvent(type, Object.assign({ code, key: code, bubbles: true, cancelable: true }, mods || {})));
      // AN1: fast fall on Left Ctrl, jump on Left Alt (the browser marks the modifier's own keydown as modified)
      K.drop = ['ControlLeft']; K.jump = ['AltLeft'];
      let jumps = 0; Physics.requestJump = (...a) => { jumps++; return rj(...a); };
      try {
        Main.startRun('classic', { instant: true }); Main.run.invincible = true; for (let i = 0; i < 5; i++) Main.update(1 / 60);
        ev2('keydown', 'ControlLeft', { ctrlKey: true }); out.drop = Input.drop();
        ev2('keydown', 'ArrowLeft', { ctrlKey: true }); out.steer = Input.steer(); // steering while the Ctrl fast fall is held
        ev2('keyup', 'ArrowLeft'); ev2('keyup', 'ControlLeft');
        ev2('keydown', 'AltLeft', { altKey: true }); ev2('keyup', 'AltLeft'); out.jumps = jumps;
        out.ctrlR = (ev2('keydown', 'KeyR', { ctrlKey: true }), Main.state); // Ctrl+R still left to the browser
      } finally { Physics.requestJump = rj; Object.assign(K, JSON.parse(saved)); Input.down.clear(); }
      // AN2: graphics lost: resuming, restarting and starting are refused until the context is back
      Render.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
      out.lostPause = Main.state; Main.resume(); out.lostResume = Main.state;
      Main.quitToMenu(); Main.startRun('classic', { instant: true }); out.lostStart = Main.state;
      Render.canvas.dispatchEvent(new Event('webglcontextrestored'));
      Main.startRun('classic', { instant: true }); out.restoredStart = Main.state; Main.quitToMenu();
      // AN3: a Practice checkpoint restore after a hands-off stretch does not auto-pause straight away
      const P = Save.data.settings.practice, cpWas = P.checkpoints; P.checkpoints = true;
      Main.startRun('practice', { instant: true }); const run = Main.run; for (let i = 0; i < 10; i++) Main.update(1 / 60);
      run.cps.push({ s: run.st.s, x: run.st.x, h: 0, vs: run.st.vs });
      run.lastInput = run.time - Main.ZEN_IDLE + 0.3; Main.restartCheckpoint();
      for (let i = 0; i < 60 && Main.state === 'playing'; i++) Main.update(1 / 60);
      out.afterCp = Main.state;
      P.checkpoints = cpWas; Main.quitToMenu();
      return out;
    });
    ok(r.drop === true && r.steer < 0 && r.jumps === 1 && r.ctrlR === 'playing', 'bound modifier keys act; Ctrl+R stays with the browser: ' + JSON.stringify(r));
    ok(r.lostPause === 'paused' && r.lostResume === 'paused' && r.lostStart === 'menu' && r.restoredStart === 'playing', 'no run without graphics: ' + JSON.stringify(r));
    ok(r.afterCp === 'playing', 'checkpoint restore resets the idle window: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AO: releasing Cmd releases held keys; no restart while graphics are lost; developer toggle once per plain press', async () => {
    const r = await ev(() => {
      const out = {}, kev = (type, code, mods) => window.dispatchEvent(new KeyboardEvent(type, Object.assign({ code, key: code, bubbles: true, cancelable: true }, mods || {})));
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      // AO1: macOS sends no keyup for A released while Cmd is held
      Main.startRun('classic', { instant: true }); Main.run.invincible = true; for (let i = 0; i < 5; i++) Main.update(1 / 60);
      kev('keydown', 'MetaLeft', { metaKey: true }); kev('keydown', 'KeyA', { metaKey: true }); out.held = Input.steer();
      kev('keyup', 'MetaLeft'); out.released = [Input.steer(), [...Input.down].join(',')];
      // AO2: Restart while the graphics are lost neither counts nor replaces the run
      Render.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
      const run0 = Main.run, n0 = Save.data.stats.restarts;
      for (let i = 0; i < 3; i++) Main.restart(false);
      out.lostRestart = [Save.data.stats.restarts - n0, Main.run === run0, Main.state];
      Render.canvas.dispatchEvent(new Event('webglcontextrestored')); Main.quitToMenu();
      // AO3: a refused restart during the death animation leaves the run to finish normally
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 5; i++) Main.update(1 / 60);
      Main.state = 'dying'; Main.deadT = 0; Main.run.st.alive = false; Main.run.st.cause = 'wall';
      Render.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
      Main.restart(false); out.dyingOver = Main.run.over;
      Render.canvas.dispatchEvent(new Event('webglcontextrestored'));
      for (let i = 0; i < 120 && Main.state === 'dying'; i++) Main.update(1 / 60);
      out.dyingEnd = [Main.state, UI.current]; Main.quitToMenu();
      // AO4: the developer toggle ignores auto-repeat and modified presses
      const d0 = !!Main.debug;
      const same = () => { const k = !!Main.debug === d0; if (!k) Main.toggleDebug(); return k; };
      kev('keydown', 'Backquote', { repeat: true }); const r1 = same(); kev('keydown', 'Backquote', { ctrlKey: true }); const r2 = same(); kev('keydown', 'Backquote', { altKey: true }); out.devIgnored = r1 && r2 && same();
      kev('keydown', 'Backquote'); out.devPlain = !!Main.debug !== d0; if (!!Main.debug !== d0) Main.toggleDebug();
      return out;
    });
    ok(r.held < 0 && r.released[0] === 0 && r.released[1] === '', 'releasing Cmd releases the held steering key: ' + JSON.stringify(r));
    ok(r.lostRestart[0] === 0 && r.lostRestart[1] && r.lostRestart[2] === 'paused', 'no restart while graphics are lost: ' + JSON.stringify(r));
    ok(r.dyingOver === false && r.dyingEnd[0] === 'over' && r.dyingEnd[1] === 'results', 'a dying run still ends with results: ' + JSON.stringify(r));
    ok(r.devIgnored && r.devPlain, 'developer toggle: plain presses only: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AP: the world keeps moving after a crash; a checkpoint restore keeps the top speed; closing the developer panel resets the route view', async () => {
    const r = await ev(() => {
      const out = {}, ut = Render.updateTrack, times = [];
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      // AP1: moving obstacles and falling tiles run on after death (crash animation, then behind the results)
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Render.updateTrack = (a, b, t) => { times.push(t); return ut(a, b, t); };
      try {
        const run = Main.run; run.st.alive = false; run.st.cause = 'crash'; Main.die(run, 'crash', Track.world(run.st.s, run.st.x, run.st.h, [0, 0, 0]));
        for (let i = 0; i < 150; i++) Main.update(1 / 60);
      } finally { Render.updateTrack = ut; }
      out.state = Main.state; out.n = times.length;
      out.rising = times.length > 100 && times.every((t, i) => i === 0 || t > times[i - 1]);
      out.span = times[times.length - 1] - times[0];
      Main.quitToMenu();
      // AP2: Practice checkpoint restore keeps the run's top speed
      const P = Save.data.settings.practice, cpWas = P.checkpoints; P.checkpoints = true;
      Main.startRun('practice', { instant: true }); const pr = Main.run; for (let i = 0; i < 10; i++) Main.update(1 / 60);
      pr.cps.push({ s: pr.st.s, x: pr.st.x, h: 0, vs: pr.st.vs }); pr.st.maxSpeed = 99.5;
      Main.restartCheckpoint(); out.top = pr.st.maxSpeed;
      // AP3: closing the developer panel also switches the route view off
      Main.toggleDebug(); Main.dbg.corridor = true; Main.toggleDebug(); out.corridor = Main.dbg.corridor;
      P.checkpoints = cpWas; Main.quitToMenu();
      return out;
    });
    ok(r.state === 'over' && r.rising && r.span > 2, 'track clock keeps running through the crash and results: ' + JSON.stringify(r));
    ok(r.top === 99.5, 'checkpoint restore keeps the top speed: ' + JSON.stringify(r));
    ok(r.corridor === false, 'closing the developer panel resets the route view: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AQ: a run that ends alive keeps a still world; the developer panel stays shown on the menu while it is on', async () => {
    const r = await ev(() => {
      const out = {}, ut = Render.updateTrack, times = [];
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null);
      // AQ1: Finish run with the sphere alive: the track clock stays put behind the results
      Main.startRun('zen', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Main.endRun('finish'); out.alive = Main.run.st.alive;
      Render.updateTrack = (a, b, t) => { times.push(t); return ut(a, b, t); };
      try { for (let i = 0; i < 60; i++) Main.update(1 / 60); } finally { Render.updateTrack = ut; }
      out.state = Main.state; out.n = times.length; out.still = times.length > 30 && times.every((t) => t === times[0]);
      Main.quitToMenu();
      // AQ2: open the panel in a Zen run, then go back to the menu: still shown; one press closes it
      Main.startRun('zen', { instant: true }); for (let i = 0; i < 5; i++) Main.update(1 / 60);
      Main.toggleDebug(); out.inRun = [Main.debug, !!UI.dbgEl];
      Main.quitToMenu(); out.onMenu = [Main.debug, !!UI.dbgEl];
      Main.toggleDebug(); out.closed = [Main.debug, !!UI.dbgEl];
      return out;
    });
    ok(r.alive === true && r.state === 'over' && r.still, 'alive end of run: still world: ' + JSON.stringify(r));
    ok(r.inRun.join() === 'true,true' && r.onMenu.join() === 'true,true' && r.closed.join() === 'false,false', 'developer panel state and display stay in step: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AR: ?debug=1 shows the panel; a ranked run hides the tools without losing them; the shadow follows the drawn track after a fall', async () => {
    // AR1: the developer panel is shown on the menu at boot
    await page.goto(url + '?debug=1');
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
    const boot = await ev(() => [Main.debug, !!UI.dbgEl]);
    const r = await ev(() => {
      const out = {};
      Save.data.settings.tutorialDone = true; Main.autopilot = false; UI.show(null);
      // AR2: route view on, then a ranked run: the key only explains; the menu gets the view back
      Main.dbg.corridor = true; Render.T.corr.visible = true;
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 5; i++) Main.update(1 / 60);
      out.inRun = [Main.debug, !!UI.dbgEl, Render.T.corr.visible];
      Main.toggleDebug(); out.afterKey = [Main.debug, !!UI.dbgEl];
      Main.pause(); UI.show('settings', { tab: 'data' }); out.label = /Show developer panel/.test(document.getElementById('ui').textContent);
      Main.quitToMenu(); out.menu = [Main.debug, !!UI.dbgEl, Main.dbg.corridor, Render.T.corr.visible];
      // AR2: Settings button relabels after a click
      UI.show('settings', { tab: 'data' });
      const btn = () => [...document.querySelectorAll('#ui .btn')].find((b) => /developer panel/.test(b.textContent));
      btn().click(); out.relabel = [Main.debug, btn().textContent];
      // AR3: during a fall death the blob shadow is placed on the render clock
      const g = Render.gfx, sh = g.shadows; g.shadows = true; UI.show(null);
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      const run = Main.run, ts = [], surf = Track.surface;
      run.st.alive = false; run.st.cause = 'fall'; Main.die(run, 'fall', Track.world(run.st.s, run.st.x, run.st.h, [0, 0, 0]));
      Track.surface = function (s, x, t, a, h) { if (h != null) ts.push(t); return surf.apply(this, arguments); };
      try { for (let i = 0; i < 30; i++) { Main.update(1 / 60); } } finally { Track.surface = surf; g.shadows = sh; }
      out.ts = ts.length; out.dc = Main.deadClock; out.moved = ts.length > 10 && ts[ts.length - 1] > run.st.t + 0.2;
      Main.quitToMenu(); Main.toggleDebug();
      return out;
    });
    ok(boot.join() === 'true,true', '?debug=1 shows the panel at boot: ' + JSON.stringify(boot));
    ok(r.inRun.join() === 'true,false,false' && r.afterKey.join() === 'true,false' && r.label, 'ranked run hides the tools; the key does not switch them off: ' + JSON.stringify(r));
    ok(r.menu.join() === 'true,true,true,true', 'route button and route view agree on the menu: ' + JSON.stringify(r));
    ok(r.relabel[0] === false && /Show developer panel/.test(r.relabel[1]), 'Settings button relabels: ' + JSON.stringify(r));
    ok(r.moved, 'shadow query uses the render clock after a fall: ' + JSON.stringify(r));
    await page.goto(url);
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
    await toMenu();
  });

  await t('review pass AS: route view agrees on ranked results and stays out of the Studio; no tools without 3D; reopened Practice runs are marked; failed theme copies do not count', async () => {
    const r = await ev(async () => {
      const out = {}, wait = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); };
      Save.data.settings.tutorialDone = true; Main.autopilot = false; UI.show(null);
      // AS2: route view on, ranked run crashes, ` on its results: button and view agree
      if (!Main.debug) Main.toggleDebug(); Main.dbg.corridor = true; Render.T.corr.visible = true;
      Main.startRun('classic', { instant: true }); wait(5);
      const run = Main.run; run.st.alive = false; run.st.cause = 'crash'; Main.die(run, 'crash', Track.world(run.st.s, run.st.x, run.st.h, [0, 0, 0])); wait(150);
      out.state = Main.state; Main.toggleDebug(); out.results = [!!UI.dbgEl, Main.dbg.corridor, Render.T.corr.visible];
      // AS3: the Studio preview never draws the route view; the menu demo does
      Main.quitToMenu(); wait(5); out.menuCount = Render.T.corr.count;
      UI.show('studio'); wait(5); out.studioCount = Render.T.corr.count;
      UI.show('menu'); Main.dbg.corridor = false; Main.toggleDebug();
      // AS4: the developer key does nothing without 3D graphics
      const okWas = Render.ok, T = Render.T; Render.ok = false; Render.T = undefined;
      try { Main.toggleDebug(); Main.toggleDebug(); out.nogl = [Main.debug, !!UI.dbgEl]; } catch (e) { out.nogl = String(e); } finally { Render.ok = okWas; Render.T = T; }
      // AS5: tools used on a crashed Practice run that is then reopened mark it
      const P = Save.data.settings.practice, cpWas = P.checkpoints; P.checkpoints = true;
      Main.startRun('practice', { instant: true }); const pr = Main.run; wait(10);
      pr.cps.push({ s: pr.st.s, x: pr.st.x, h: 0, vs: pr.st.vs }); pr.over = true;
      out.touch = UI.dbgTouch(); out.marked = pr.debugUsed;
      P.checkpoints = cpWas; Main.quitToMenu();
      // AS6: a failed theme copy is not counted as shared
      const copy = window.copyText, D = Save.data, n0 = D.stats.themesShared;
      const th = deepClone(PRESETS[0]); th.id = 'custom-astest'; th.name = 'AS test'; D.theme.custom.push(th);
      window.copyText = async () => false;
      try {
        UI.show('themes'); [...document.querySelectorAll('#ui .btn')].find((b) => b.textContent === 'Share code').click();
        await new Promise((res) => setTimeout(res, 50)); out.failCount = D.stats.themesShared - n0;
        window.copyText = async () => true; [...document.querySelectorAll('#ui .btn')].find((b) => b.textContent === 'Share code').click();
        await new Promise((res) => setTimeout(res, 50)); out.okCount = D.stats.themesShared - n0;
      } finally { window.copyText = copy; D.theme.custom = D.theme.custom.filter((x) => x !== th); D.stats.themesShared = n0; UI.show('menu'); }
      return out;
    });
    ok(r.state === 'over' && r.results.join() === 'true,true,true', 'route view shown with its button on ranked results: ' + JSON.stringify(r));
    ok(r.menuCount > 0 && r.studioCount === 0, 'route view drawn on the menu demo, not in the Studio: ' + JSON.stringify(r));
    ok(Array.isArray(r.nogl) && r.nogl.join() === 'false,false', 'no developer tools without 3D graphics: ' + JSON.stringify(r));
    ok(r.touch === true && r.marked === true, 'a reopenable Practice run is marked when tools are used: ' + JSON.stringify(r));
    ok(r.failCount === 0 && r.okCount === 1, 'only a theme copy that worked counts as shared: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AT: a ghost recorded at 60 Hz is raced at 144 Hz on the same line', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, saved = Save.data.ghosts.classic, rf = Render.frame;
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null);
      Main.autoPause = () => {}; Main.autopilot = true; Render.frame = () => {}; // physics and ghost only: drawing thousands of frames is slow on CI
      try {
        Main.startRun('classic', { seed: 'ATGHOST1', instant: true });
        for (let i = 0; i < 60 * 25 && Main.run.st.alive; i++) { Main.paused = false; Main.update(1 / 60); }
        out.saved = Ghost.save(Main.run, 1e9); Main.quitToMenu();
        Main.startRun('classic', { seed: 'ATGHOST1', instant: true }); out.ghost = !!Main.run.ghost;
        let mx = 0, n = 0;
        for (let i = 0; i < 144 * 22 && Main.run.st.alive; i++) { Main.update(1 / 144); if (Render.ghost) { n++; mx = Math.max(mx, Math.abs(Main.run.st.s - Render.ghost[0])); } }
        out.mx = mx; out.n = n; out.v = Main.run.st.vs;
      } finally { Render.frame = rf; Main.autopilot = false; Main.autoPause = ap; Main.quitToMenu(); if (saved) Save.data.ghosts.classic = saved; else delete Save.data.ghosts.classic; }
      return out;
    });
    ok(r.saved && r.ghost && r.n > 1000 && r.v > 40, 'ghost raced: ' + JSON.stringify(r));
    ok(r.mx < 0.15, 'ghost stays on the recorded line at another frame rate: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AU: the HUD ghost gap uses the ghost of this frame; Time Trial and crash times are on the physics clock at any frame rate', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, saved = Save.data.ghosts.classic, tt = Save.data.settings.timeTrial, rf = Render.frame;
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {}; Main.autopilot = true; Render.frame = () => {};
      try {
        // AU1: race your own ghost at 30 Hz on the same line: the HUD says level, never a frame ahead
        Main.startRun('classic', { seed: 'AUGHOST1', instant: true });
        for (let i = 0; i < 60 * 15 && Main.run.st.alive; i++) Main.update(1 / 60);
        out.saved = Ghost.save(Main.run, 1e9); Main.quitToMenu();
        Main.startRun('classic', { seed: 'AUGHOST1', instant: true }); let notLevel = 0, n = 0;
        for (let i = 0; i < 30 * 12 && Main.run.st.alive; i++) { Main.update(1 / 30); if (i > 30) { n++; if (!/Level with ghost/.test(UI._hud.left.textContent)) notLevel++; } }
        out.hud = [n, notLevel]; Main.quitToMenu();
        // AU2: a 30 s Time Trial ends on the same physics step at 60 and 144 Hz
        Save.data.settings.timeTrial = 30; out.tt = [];
        for (const hz of [60, 144]) {
          Main.startRun('timetrial', { seed: 'AUTT1', instant: true });
          for (let i = 0; i < 12000; i++) { if (Main.run.st.t >= 24 - 1e-9) break; Main.update(1 / 120); } // the same 24 s at 120 Hz, then the last 6 s at hz
          for (let i = 0; i < hz * 7 && Main.state === 'playing'; i++) Main.update(1 / hz);
          out.tt.push([Main.state, Main.run.time, +Main.run.st.t.toFixed(4), +Main.run.dist.toFixed(3)]); Main.quitToMenu();
        }
        // AU3: a crash stops the run clock on the step it happened
        Main.autopilot = false; Main.startRun('classic', { seed: 'AUCRASH', instant: true });
        for (let i = 0; i < 20; i++) Main.update(1 / 60); Main.run.st.x += 40; for (let i = 0; i < 300 && Main.run.st.alive; i++) Main.update(1 / 20);
        out.crash = [Main.run.st.alive, Main.run.time, Main.run.st.t];
      } finally { Render.frame = rf; Main.autopilot = false; Main.autoPause = ap; Save.data.settings.timeTrial = tt; Main.quitToMenu(); if (saved) Save.data.ghosts.classic = saved; else delete Save.data.ghosts.classic; }
      return out;
    });
    ok(r.saved && r.hud[0] > 200 && r.hud[1] === 0, 'HUD ghost gap reads level on the same line at 30 Hz: ' + JSON.stringify(r));
    ok(r.tt.every((x) => x[0] === 'over' && x[1] === 30) && r.tt[0][2] === r.tt[1][2] && r.tt[0][3] === r.tt[1][3], 'Time Trial ends on the same step at 60 and 144 Hz: ' + JSON.stringify(r));
    ok(Math.abs(r.crash[1] - r.crash[2]) < 1e-6, 'run time is the physics time (to the microsecond, pass AV): ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AV: exact run times show exactly; the combo window runs on the physics clock in slow motion', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, rf = Render.frame;
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {}; Main.autopilot = true; Render.frame = () => {};
      try {
        // AV2: 1200 frames at 60 Hz is exactly 20 s of physics: shown as 20.0, not 19.9
        Main.startRun('classic', { seed: 'AVTIME1', instant: true }); Main.run.invincible = true;
        for (let i = 0; i < 1200; i++) Main.update(1 / 60);
        out.time = Main.run.time; out.hud = UI._hud.sub.textContent;
        Main.quitToMenu();
        // AV1: in developer slow motion the 4 s combo window lasts 4 s of game time
        Main.debug = true; Main.dbg.slow = true;
        Main.startRun('zen', { instant: true }); const run = Main.run;
        for (let i = 0; i < 5; i++) Main.update(1 / 60);
        Scoring.bonus(run, 10); const t0 = run.st.t; let i = 0;
        while (run.combo > 0 && i++ < 2000) Main.update(1 / 60);
        out.window = run.st.t - t0;
      } finally { Main.dbg.slow = false; Main.debug = false; UI.debugPanel(false); Render.frame = rf; Main.autopilot = false; Main.autoPause = ap; Main.quitToMenu(); }
      return out;
    });
    ok(r.time === 20 && /20\.0/.test(r.hud), 'an exact 20 s run reads 20.0: ' + JSON.stringify(r));
    ok(Math.abs(r.window - 4) < 0.05, 'combo window is 4 s of game time in slow motion: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AW: countdown shows exact tenths; checkpoint restore replays no crash time; a capped ghost hides; a void fall is not air time', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, rf = Render.frame, tt = Save.data.settings.timeTrial;
      Save.data.settings.tutorialDone = true; Main.debug = false; Main.autopilot = false; UI.show(null); Main.autoPause = () => {}; Render.frame = () => {};
      try {
        // AW1: 30 s Time Trial at 17.6 s elapsed: 12.4 s left
        Save.data.settings.timeTrial = 30; Main.startRun('timetrial', { instant: true }); Main.update(1 / 60);
        Main.run.time = 17.6; UI.updateHud(Main.run, 60); out.timer = UI._hud.timer.textContent; Main.quitToMenu();
        // AW2: a crash leaves unsimulated time; the checkpoint restore drops it
        const P = Save.data.settings.practice, cpWas = P.checkpoints; P.checkpoints = true;
        Main.startRun('practice', { instant: true }); const pr = Main.run; for (let i = 0; i < 10; i++) Main.update(1 / 60);
        pr.cps.push({ s: pr.st.s, x: pr.st.x, h: 0, vs: pr.st.vs }); pr.over = true; Main.acc = 0.058;
        Main.restartCheckpoint(); out.acc = Main.acc; P.checkpoints = cpWas; Main.quitToMenu();
        // AW3: a ghost recorded to the cap is hidden past its end; a shorter finished ghost stays where it ended
        Main.startRun('classic', { instant: true }); const run = Main.run;
        run.ghost = { pts: new Array(Ghost.MAX_SAMPLES * 3).fill(1), n: Ghost.MAX_SAMPLES }; run.st.t = Ghost.MAX_SAMPLES * Ghost.RATE + 5;
        out.capped = Main.ghostPos();
        run.ghost = { pts: [0, 0, 0, 5, 0, 0], n: 2 }; out.short = !!Main.ghostPos();
        run.ghost = null; Main.quitToMenu();
        // AW4: falling into the void adds no air time
        Main.startRun('classic', { seed: 'AWFALL', instant: true }); for (let i = 0; i < 20; i++) Main.update(1 / 60);
        Main.run.airTime = 0; Main.run.st.x += 40; for (let i = 0; i < 300 && Main.run.st.alive; i++) Main.update(1 / 60);
        out.fall = [Main.run.st.alive, Main.run.airTime];
      } finally { Render.frame = rf; Main.autoPause = ap; Save.data.settings.timeTrial = tt; Main.quitToMenu(); }
      return out;
    });
    ok(/12\.4/.test(r.timer), 'countdown shows 12.4 s left at 17.6 s: ' + JSON.stringify(r));
    ok(r.acc === 0, 'checkpoint restore drops the crash frame time: ' + JSON.stringify(r));
    ok(r.capped === null && r.short === true, 'capped ghost hidden past its end, a short one kept: ' + JSON.stringify(r));
    ok(r.fall[0] === false && r.fall[1] === 0, 'a void fall is not air time: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AX: ghost samples are exact under frame jitter and end at the crash; no ghost gap after a crash; slow-motion steering ramp; landed flights add air time', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, rf = Render.frame, saved = Save.data.ghosts.classic;
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {}; Render.frame = () => {};
      try {
        // AX2: record with jittery frames; every sample is the physics state at exactly k * RATE
        Main.autopilot = true; Main.startRun('classic', { seed: 'AXJIT', instant: true });
        const truth = []; let k = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const st = Main.run.st, step = Physics.step;
        Physics.step = function (s) { const v = step.apply(this, arguments); if (s === st) while (k * Ghost.RATE <= s.t + 1e-6) { truth.push([s.s, s.x, s.h]); k++; } return v; };
        try { for (let i = 0; i < 600 && st.alive; i++) Main.update((1 / 30) * (0.85 + 0.3 * rnd())); } finally { Physics.step = step; }
        const P = Main.run.ghostRec.pts; let ex = 0, eh = 0;
        for (let i = 1; i < Math.min(truth.length, P.length / 3); i++) { ex = Math.max(ex, Math.abs(P[i * 3 + 1] - truth[i][1])); eh = Math.max(eh, Math.abs(P[i * 3 + 2] - truth[i][2])); }
        out.jitter = [truth.length, +ex.toFixed(4), +eh.toFixed(4)];
        // AX4 + AX1: crash; the recording ends at the crash position; the HUD shows no ghost gap while dying
        out.air = Main.run.airTime; // AW gap: landed flights over 20 s of autopilot add air time
        Main.run.st.x += 40; let n = 0; while (Main.run.st.alive && n++ < 300) Main.update(1 / 60);
        const R = Main.run.ghostRec, L = R.pts.length; out.end = [Math.abs(R.pts[L - 3] - Main.run.st.deathS) < 3, R.ended];
        Ghost.save(Main.run, 1e9); Main.autopilot = false; Main.quitToMenu();
        Main.startRun('classic', { seed: 'AXJIT', instant: true }); out.ghost = !!Main.run.ghost; for (let i = 0; i < 30; i++) Main.update(1 / 60);
        Main.run.st.x += 40; const gaps = []; for (let i = 0; i < 120; i++) { Main.update(1 / 60); if (!Main.run.st.alive) gaps.push(UI._hud.left.textContent); }
        out.gaps = gaps.filter((t) => /Ghost/.test(t)).length; out.dying = gaps.length; Main.quitToMenu();
        // AX3: in developer slow motion a held key ramps over 0.1 s of game time
        Main.debug = true; Main.dbg.slow = true; Main.startRun('zen', { instant: true }); Main.update(1 / 60);
        const run = Main.run, t0 = run.st.t; Input.down.add('ArrowRight'); let j = 0;
        while (Math.abs(run.steerS) < 0.999 && j++ < 200) Main.update(1 / 60);
        Input.down.delete('ArrowRight'); out.ramp = run.st.t - t0;
      } finally { Input.down.clear(); Main.dbg.slow = false; Main.debug = false; UI.debugPanel(false); Render.frame = rf; Main.autopilot = false; Main.autoPause = ap; Main.quitToMenu(); if (saved) Save.data.ghosts.classic = saved; else delete Save.data.ghosts.classic; }
      return out;
    });
    ok(r.jitter[0] > 100 && r.jitter[1] < 0.01 && r.jitter[2] < 0.01, 'ghost x/h samples exact under frame jitter: ' + JSON.stringify(r));
    ok(r.end[0] && r.end[1], 'a crashed run\'s ghost ends at the crash: ' + JSON.stringify(r));
    ok(r.ghost && r.dying > 10 && r.gaps === 0, 'no ghost gap after a crash: ' + JSON.stringify(r));
    ok(Math.abs(r.ramp - 0.1) < 0.03, 'slow-motion steering ramps over 0.1 s of game time: ' + JSON.stringify(r));
    ok(r.air > 0, 'landed flights add air time: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AY: no ghost after a crash; the combo window counts from its own step; displays round down; open-tunnel ribs clear the highest jump', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, rf = Render.frame, saved = Save.data.ghosts.classic, stats = JSON.stringify(Save.data.stats);
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {};
      try {
        Render.frame = () => {};
        // ghost hidden once crashed
        Main.autopilot = true; Main.startRun('classic', { seed: 'AYG', instant: true }); for (let i = 0; i < 300; i++) Main.update(1 / 60);
        Ghost.save(Main.run, 1e9); Main.quitToMenu();
        Main.startRun('classic', { seed: 'AYG', instant: true }); for (let i = 0; i < 60; i++) Main.update(1 / 60);
        out.before = !!Render.ghost; Main.autopilot = false; Main.run.st.x += 40; let shown = 0, dying = 0;
        for (let i = 0; i < 120; i++) { Main.update(1 / 60); if (!Main.run.st.alive) { dying++; if (Render.ghost) shown++; } }
        out.ghost = [out.before, dying, shown]; Main.quitToMenu();
        // combo: a bonus on step 6 of a 12-step frame keeps 4 s minus the 6 steps after it
        Main.autopilot = true; Main.startRun('zen', { instant: true }); for (let i = 0; i < 5; i++) Main.update(1 / 60);
        const run = Main.run, st = run.st, step = Physics.step; let k = 0;
        Physics.step = function (s) { const v = step.apply(this, arguments); if (s === st && ++k === 6) Scoring.bonus(run, 10); return v; };
        try { Main.update(0.1); } finally { Physics.step = step; }
        out.combo = [k, +run.comboT.toFixed(6), +(4 - (k - 5) * SIM_DT).toFixed(6)]; /* the hook awards it inside step 6, before that step's tick */ Main.autopilot = false; Main.quitToMenu();
        // displays: 319.6 km/h top speed shows 319, not 320 (Reach 320 km/h is still locked)
        Save.data.stats.maxSpeed = 319.6 / KMH; out.stats = UI.statGroups(Save.data.stats, Save.data).flatMap((g) => g[1]).find((row) => row[0] === 'Top speed')[1];
        UI.show('achievements'); out.ach = /319 \/ 320/.test(document.getElementById('ui').textContent); UI.show('menu');
        // ribs: at the track edge the arch is above the highest jump of the course
        Render.frame = rf; const P = Save.data.settings.practice, was = JSON.stringify(P);
        Object.assign(P, { segments: ['opentunnel'], tunnel: null, jumpH: 3, startSpeed: 30, accel: 0, checkpoints: false });
        Main.startRun('practice', { instant: true }); Main.run.invincible = true;
        for (let i = 0; i < 400 && Render.T.ribs.count === 0; i++) Main.update(1 / 30);
        const m = Render.T.ribs.instanceMatrix.array, n = Render.T.ribs.count; let worst = Infinity;
        for (let i = 0; i < n; i++) { const W = Math.hypot(m[i * 16], m[i * 16 + 1], m[i * 16 + 2]), H = Math.hypot(m[i * 16 + 4], m[i * 16 + 5], m[i * 16 + 6]), w = W - 2; worst = Math.min(worst, H * Math.sqrt(1 - (w / W) ** 2) - 0.2); }
        out.ribs = [n, +worst.toFixed(2), Track.P.jumpH + 2 * PHYS.R]; Object.assign(P, JSON.parse(was)); Main.quitToMenu();
      } finally { Render.frame = rf; Main.autopilot = false; Main.autoPause = ap; Object.assign(Save.data.stats, JSON.parse(stats)); if (saved) Save.data.ghosts.classic = saved; else delete Save.data.ghosts.classic; Main.quitToMenu(); }
      return out;
    });
    ok(r.ghost[0] && r.ghost[1] > 10 && r.ghost[2] === 0, 'ghost hidden once the run crashed: ' + JSON.stringify(r));
    ok(r.combo[0] === 12 && r.combo[1] === r.combo[2], 'combo window counted from the step of the bonus: ' + JSON.stringify(r));
    ok(r.stats === '319 km/h' && r.ach, 'speeds and progress round down: ' + JSON.stringify(r));
    ok(r.ribs[0] > 0 && r.ribs[1] > r.ribs[2], 'open-tunnel ribs clear the highest jump at the track edge: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass AZ: open-tunnel ribs allow for ramp launches and are never drawn through the sphere; every speed rounds down; a checkpoint restore clears the combo', async () => {
    const r = await ev(() => {
      const out = {}, ap = Main.autoPause, rf = Render.frame, last = Save.data.lastRun, cp = window.copyText, dl = window.downloadDataURL, P = Save.data.settings.practice, was = JSON.stringify(P), zs = Save.data.settings.zenSpeed;
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {};
      try {
        // ribs: a steep rise before the tunnel raises the arch; a sphere on a leg hides just that rib
        Object.assign(P, { segments: ['opentunnel'], tunnel: null, startSpeed: 30, accel: 0, checkpoints: false });
        Main.startRun('practice', { instant: true }); Main.run.invincible = true;
        for (let i = 0; i < 400 && Render.T.ribs.count === 0; i++) Main.update(1 / 30);
        let ri = -1; for (let i = Track.base; i < Track.base + Track.rows.length; i++) { const q = Track.row(i); if (q && q.tunnel === 2 && i % 2 === 0 && Track.row(i - 5)) { ri = i; break; } }
        const row = Track.row(ri), flat = Render._ribNeed(ri), t5 = Track.row(ri - 5).tiles[0], h1 = t5.h1;
        t5.h1 = t5.h0 + 1.2; const steep = Render._ribNeed(ri); t5.h1 = h1;
        const g = PHYS.GRAV * Track.P.gravity * 0.9, vu = Math.min(40, 0.6 * Track.P.vmax * 1.3) + Physics.jumpSpeed(Track.P);
        out.need = [+flat.toFixed(2), +steep.toFixed(2), +(Math.max(t5.h0, t5.h0 + 1.2) + vu * vu / (2 * g) + 2 * PHYS.R + 0.5).toFixed(2)];
        const sm = row.s0 + ROW / 2;
        Render._ball = null; Render.updateTrack(sm - 0.5, sm + 0.5, Main.run.st.t); /* draw the row once so its arch size is cached, even past the draw distance */
        const w = row._tw, W = w + 2, H = Math.min(W * 3, Math.max(W * 0.85, (row._rn + 0.2) / Math.sqrt(1 - (w / W) ** 2)));
        const count = (ball) => { Render._ball = ball; Render.updateTrack(sm - 0.5, sm + 0.5, Main.run.st.t); return Render.T.ribs.count; };
        out.ribs = [count({ s: sm, x: 0, h: 0 }), /* W, H */ +W.toFixed(2), +H.toFixed(2), count({ s: sm, x: W * Math.cos(0.3), h: H * Math.sin(0.3) - 0.2 - PHYS.R }), count({ s: sm + 3, x: W * Math.cos(0.3), h: H * Math.sin(0.3) - 0.2 - PHYS.R })];
        Main.quitToMenu();
        // checkpoint restore: no combo or rooftop chain survives the crash
        Object.assign(P, JSON.parse(was), { checkpoints: true });
        Main.autopilot = true; Main.startRun('practice', { instant: true }); for (let i = 0; i < 400 && !Main.run.cps.length; i++) Main.update(1 / 30);
        Object.assign(Main.run, { combo: 5, comboT: 3, mult: 2, roofChain: 3, onRoof: true }); Main.restartCheckpoint();
        out.cp = [Main.run.cps.length, Main.run.combo, Main.run.comboT, Main.run.mult, Main.run.roofChain, Main.run.onRoof];
        Main.autopilot = false; Main.quitToMenu();
        // speeds: 319.68 km/h shows 319 on the share card text and the Previous run; the Zen slider label matches the HUD
        let text = ''; window.copyText = (t) => { text = t; return Promise.resolve(true); }; window.downloadDataURL = () => true;
        Render.frame = () => {}; Main.autopilot = true; Main.startRun('classic', { seed: 'AZS', instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
        const ft = CanvasRenderingContext2D.prototype.fillText, drawn = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { drawn.push(String(t)); return ft.call(this, t, ...a); };
        Main.run.day = '2001-02-03'; // the card carries the run's own day, not the day it is shared (pass BM)
        try { UI.shareCard(Main.run, { score: 1, dist: 1, time: 1, maxSpeed: 88.8 }); } finally { CanvasRenderingContext2D.prototype.fillText = ft; }
        out.share = /top speed 319 km\/h/.test(text); out.shareDay = drawn.some((t) => t.includes('2001-02-03'));
        Main.autopilot = false; Main.quitToMenu();
        Save.data.lastRun = { score: 1, dist: 1, time: 1, mode: 'classic', speed: 88.8, date: 0 }; UI.show('stats');
        out.prev = (document.getElementById('ui').textContent.split('Previous run')[1] || '').slice(0, 300);
        Save.data.settings.zenSpeed = 26; UI.show('modes'); out.zen = document.getElementById('ui').textContent.includes(Math.floor(26 * KMH) + ' km/h') && !document.getElementById('ui').textContent.includes(Math.round(26 * KMH) + ' km/h');
        UI.show('menu');
      } finally { Render.frame = rf; Render._ball = null; Main.autopilot = false; Main.autoPause = ap; window.copyText = cp; window.downloadDataURL = dl; Save.data.lastRun = last; Save.data.settings.zenSpeed = zs; Object.assign(P, JSON.parse(was)); Main.quitToMenu(); }
      return out;
    });
    ok(r.need[1] > r.need[0] + 1 && Math.abs(r.need[1] - r.need[2]) < 0.05, 'rib height allows for a jump off a rising ramp before the tunnel: ' + JSON.stringify(r));
    ok(r.ribs[0] === 1 && r.ribs[1] > 0 && r.ribs[2] > 0 && r.ribs[3] === 0 && r.ribs[4] === 1, 'a rib touching the sphere is not drawn, others are: ' + JSON.stringify(r));
    ok(r.cp[0] > 0 && r.cp[1] === 0 && r.cp[2] === 0 && r.cp[3] === 1 && r.cp[4] === 0 && r.cp[5] === false, 'checkpoint restore clears combo and chain: ' + JSON.stringify(r));
    ok(r.share && /(^|[^0-9])319 km\/h\s*Top speed/.test(r.prev) && r.zen, 'share text, Previous run and the Zen slider round speeds down: ' + JSON.stringify(r));
    ok(r.shareDay, 'the share card shows the run\'s own day (pass BM)');
    await toMenu();
  });

  await t('review pass BA: warning diamonds and ribs are not drawn through the sphere or the ghost; seen lists count each entry once; Restore defaults keeps mode setups', async () => {
    const r = await ev(async () => {
      const out = {}, ap = Main.autoPause, rf = Render.frame, P = Save.data.settings.practice, was = JSON.stringify(P), cf = UI.confirm, prog = JSON.stringify(Save.data.progress), set = JSON.stringify(Save.data.settings);
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {};
      try {
        Render.frame = () => {};
        // diamonds: hidden while the sphere or the ghost is inside one, drawn otherwise
        Main.startRun('classic', { seed: 'BAD', instant: true }); Main.update(1 / 60);
        let row = null, o = null; for (let i = Track.base; i < Track.base + Track.rows.length && !o; i++) { const q = Track.row(i); if (q) for (const b of q.obs) if (b.type === 'block' && !b.amp) { row = q; o = b; break; } }
        const os = row.s0 + o.so, y = o.hb + o.ht + 0.65, t0 = Main.run.st.t;
        const warns = (ball, ghost) => { Render._ball = ball; Render.ghost = ghost; Render.updateTrack(row.s0, row.s0 + ROW - 0.01, t0); return Render.T.warns.count; };
        const nObs = row.obs.filter((b) => !b.broken && !b.hit).length;
        out.dia = [nObs, warns(null, null), warns({ s: os, x: o.x, h: y - PHYS.R }, null), warns(null, [os, o.x, y - PHYS.R]), warns({ s: os + 5, x: o.x, h: y - PHYS.R }, null)];
        Main.quitToMenu();
        // ribs: the ghost on a leg hides that rib
        Object.assign(P, { segments: ['opentunnel'], tunnel: null, startSpeed: 30, accel: 0, checkpoints: false });
        Main.startRun('practice', { instant: true }); Main.run.invincible = true;
        for (let i = 0; i < 400 && !Track.rows.some((q) => q.tunnel === 2 && q._tw != null); i++) { Main.update(1 / 30); Render._ball = Main.run.st; Render.ghost = null; Render.updateTrack(Main.run.st.s - 10, Main.run.st.s + 200, Main.run.st.t); }
        const rr = Track.rows.find((q) => q.tunnel === 2 && q.i % 2 === 0 && q._tw != null), sm = rr.s0 + ROW / 2, w = rr._tw, W = w + 2;
        const H = Math.min(W * 3, Math.max(W * 0.85, (rr._rn + 0.2) / Math.sqrt(1 - (w / W) ** 2)));
        const ribs = (ghost) => { Render._ball = null; Render.ghost = ghost; Render.updateTrack(sm - 0.5, sm + 0.5, Main.run.st.t); return Render.T.ribs.count; };
        out.rib = [+W.toFixed(2), +H.toFixed(2), ribs(null), ribs([sm, W * Math.cos(0.3), H * Math.sin(0.3) - 0.2 - PHYS.R])];
        Main.quitToMenu();
        // seen lists: duplicates and unknown modes do not count
        const v = Save.validate(Object.assign(JSON.parse(JSON.stringify(Save.data)), { progress: { xp: 0, achievements: {}, seenThemes: ['a', 'a', 'a', 'a', 'a'], seenModes: Array(11).fill('classic').concat(['nope']) } }));
        const fn = (id) => ACH.find((a) => a[0] === id)[5](v);
        out.seen = [v.progress.seenThemes.length, v.progress.seenModes.length, fn('modes')[0], fn('see5')[0]];
        // Restore defaults keeps the Custom course, Practice setup, Zen speed and Time Trial length
        const S = Save.data.settings; S.custom.seed = 'BA-COURSE'; S.practice.startSpeed = 33; S.zenSpeed = 27; S.timeTrial = 90; S.gfx.ghost = false;
        UI.confirm = () => Promise.resolve(true); UI.show('settings', { tab: 'data' });
        const btn = [...document.querySelectorAll('#ui button')].find((b) => /^Restore de/.test(b.textContent)); btn.click(); await new Promise((res) => setTimeout(res, 50));
        const N = Save.data.settings; out.restore = [!!btn, N.custom.seed, N.practice.startSpeed, N.zenSpeed, N.timeTrial, N.gfx.ghost];
      } finally { Render.frame = rf; Render._ball = null; Render.ghost = null; UI.confirm = cf; Main.autoPause = ap; Save.data.progress = JSON.parse(prog); Save.data.settings = JSON.parse(set); Object.assign(Save.data.settings.practice, JSON.parse(was)); Main.applySettings(); Main.quitToMenu(); }
      return out;
    });
    ok(r.dia[1] === r.dia[0] && r.dia[2] === r.dia[0] - 1 && r.dia[3] === r.dia[0] - 1 && r.dia[4] === r.dia[0], 'a diamond the sphere or ghost is inside is not drawn: ' + JSON.stringify(r));
    ok(r.rib[0] > 0 && r.rib[1] > 0 && r.rib[2] === 1 && r.rib[3] === 0, 'a rib the ghost touches is not drawn: ' + JSON.stringify(r));
    ok(r.seen[0] === 1 && r.seen[1] === 2 && r.seen[2] === 1 && r.seen[3] === 1, 'seen lists count each entry once: ' + JSON.stringify(r));
    ok(r.restore[0] && r.restore[1] === 'BA-COURSE' && r.restore[2] === 33 && r.restore[3] === 27 && r.restore[4] === 90 && r.restore[5] !== false, 'Restore defaults keeps mode setups and resets the rest: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass BB: a diamond tip never pokes into the sphere; Restore defaults restarts Automatic quality; Gravity Wins needs a fall; vs previous run compares the same mode', async () => {
    const r = await ev(async () => {
      const out = {}, ap = Main.autoPause, rf = Render.frame, cf = UI.confirm, prog = JSON.stringify(Save.data.progress), set = JSON.stringify(Save.data.settings), stats = JSON.stringify(Save.data.stats), lr = Save.data.lastRun, recs = JSON.stringify(Save.data.records), boards = JSON.stringify(Save.data.boards);
      const tier = Main.autoTier, scale = Render.autoScale;
      Save.data.settings.tutorialDone = true; Main.debug = false; UI.show(null); Main.autoPause = () => {};
      try {
        Render.frame = () => {};
        // diamond: the sphere just above it, its tip 1 cm inside the sphere: hidden; 3 cm clear: drawn
        Main.startRun('classic', { seed: 'BBD', instant: true }); Main.update(1 / 60);
        let row = null, o = null; for (let i = Track.base; i < Track.base + Track.rows.length && !o; i++) { const q = Track.row(i); if (q) for (const b of q.obs) if (b.type === 'block' && !b.amp) { row = q; o = b; break; } }
        const os = row.s0 + o.so, y = o.hb + o.ht + 0.65, t0 = Main.run.st.t, sc = 0.22 + 0.04 * Math.sin(t0 * 6 + row.i);
        const warns = (dy) => { Render._ball = { s: os, x: o.x, h: y + dy - PHYS.R }; Render.ghost = null; Render.updateTrack(row.s0, row.s0 + ROW - 0.01, t0); return Render.T.warns.count; };
        out.dia = [warns(1.4 * sc + PHYS.R - 0.01), warns(1.4 * sc + PHYS.R + 0.03)];
        Main.quitToMenu();
        // vs previous run: a Practice run is not compared with a Classic one; the next Classic run is
        Save.data.lastRun = { score: 5, dist: 5, time: 5, mode: 'practice', speed: 20, date: 0 };
        const crash = () => { Main.startRun('classic', { seed: 'BBV', instant: true }); Main.update(1 / 60); Main.run.st.x += 40; for (let i = 0; i < 600 && !Main.run.over; i++) Main.update(1 / 60); return Main.lastSummary; };
        const s1 = crash(); Main.quitToMenu(); const s2 = crash(); Main.quitToMenu();
        out.last = [!!s1 && s1.last === null, !!s2 && !!s2.last && s2.last.mode === 'classic'];
        // Gravity Wins: a crash within 3 s does not count, a fall does
        const gw = ACH.find((a) => a[0] === 'quick')[5];
        out.gw = [gw(Save.data, { st: { alive: false, cause: 'wall' }, time: 1, mode: 'classic' })[0], gw(Save.data, { st: { alive: false, cause: 'fall' }, time: 1, mode: 'classic' })[0]];
        // Restore defaults: Automatic starts again from its first tier
        Save.data.settings.gfx.preset = 'auto'; Main.autoTier = 3; Render.autoScale = 0.6; Main.applySettings();
        UI.confirm = () => Promise.resolve(true); UI.show('settings', { tab: 'data' });
        const btn = [...document.querySelectorAll('#ui button')].find((b) => /^Restore de/.test(b.textContent)); btn.click(); await new Promise((res) => setTimeout(res, 50));
        out.auto = [Save.data.settings.gfx.preset, Main.autoTier, Render.autoScale, (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 0];
      } finally {
        Render.frame = rf; Render._ball = null; UI.confirm = cf; Main.autoPause = ap; Save.data.progress = JSON.parse(prog); Save.data.settings = JSON.parse(set); Save.data.stats = JSON.parse(stats); Save.data.lastRun = lr;
        Save.data.records = JSON.parse(recs); Save.data.boards = JSON.parse(boards); Main.autoTier = tier; Render.autoScale = scale; Main.applySettings(); Main.quitToMenu();
      }
      return out;
    });
    ok(r.dia[1] > 0 && r.dia[0] === r.dia[1] - 1, 'a diamond whose tip would touch the sphere is not drawn: ' + JSON.stringify(r));
    ok(r.last[0] && r.last[1], 'vs previous run compares the same mode only: ' + JSON.stringify(r));
    ok(r.gw[0] === 0 && r.gw[1] === 1, 'Gravity Wins needs a fall: ' + JSON.stringify(r));
    ok(r.auto[0] === 'auto' && r.auto[1] === r.auto[3] && r.auto[2] === 1, 'Restore defaults restarts Automatic quality: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass BC: vs previous run needs the same competition; error-screen reset keeps mode setups; a new profile starts a new session; a hidden sphere hides no decorations', async () => {
    const m = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await m.newPage(); watch(p);
    try {
      await p.goto(url);
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
      const r = await p.evaluate(async () => {
        const out = {}; Save.data.settings.tutorialDone = true; Main.autoPause = () => {};
        const rf = Render.frame; Render.frame = () => {};
        const crash = (mode, f) => { Main.startRun(mode, { seed: 'BCV', instant: true }); if (f) f(Main.run); Main.update(1 / 60); Main.run.st.x += 40; for (let i = 0; i < 600 && !Main.run.over; i++) Main.update(1 / 60); const sum = Main.lastSummary; Main.quitToMenu(); return sum; };
        // Time Trial lengths are separate competitions
        Save.data.settings.timeTrial = 180; crash('timetrial'); Save.data.settings.timeTrial = 30;
        const t1 = crash('timetrial'), t2 = crash('timetrial');
        // developer tools on either side: no comparison
        crash('classic'); const d1 = crash('classic', (run) => { run.debugUsed = true; }); const d2 = crash('classic');
        out.cmp = [t1.last === null, !!t2.last, d1.last === null, d2.last === null, Save.data.lastRun.k];
        // a new profile starts a new session (Reset progress)
        const runs0 = Session.runs; UI.confirm = () => Promise.resolve(true); UI.show('settings', { tab: 'data' });
        [...document.querySelectorAll('#ui button')].find((b) => /^Reset progress/.test(b.textContent)).click(); await new Promise((res) => setTimeout(res, 50));
        out.session = [runs0, Session.runs];
        crash('classic'); const runs1 = Session.runs; UI.show('settings', { tab: 'data' });
        document.querySelector('#ui textarea').value = Save.exportText();
        [...document.querySelectorAll('#ui button')].find((b) => /^Import pasted/.test(b.textContent)).click(); await new Promise((res) => setTimeout(res, 50));
        out.session.push(runs1, Session.runs);
        // the shattered sphere after a crash hides no decorations
        Render.frame = rf; Main.startRun('classic', { seed: 'BCB', instant: true }); for (let i = 0; i < 3; i++) Main.update(1 / 60);
        const alive = Render._ball === Main.run.st; Main.run.st.x += 40; let hid = 0, n = 0;
        /* the sphere's spot is kept clear exactly while it is drawn: a shattered one frees it, a fall keeps it */
        for (let i = 0; i < 300; i++) { Main.update(1 / 60); if (!Main.run.st.alive) { n++; if (Render._ball !== (Main.run.st.cause === 'fall' ? Main.run.st : null)) hid++; } }
        Main.quitToMenu(); Main.startRun('classic', { seed: 'BCB', instant: true }); for (let i = 0; i < 3; i++) Main.update(1 / 60);
        { const s = Main.run.st, ev = []; Physics._die(s, ev, 'crash'); Main.die(Main.run, 'crash', [0, 0, 0]); }
        for (let i = 0; i < 20; i++) { Main.update(1 / 60); n++; if (Render._ball !== null) hid++; }
        out.ball = [alive, n, hid]; Main.quitToMenu();
        // error screen: Reset settings and reload keeps the mode setups (the page reloads)
        const S = Save.data.settings; S.custom.seed = 'BC-COURSE'; S.practice.startSpeed = 33; S.zenSpeed = 27; S.timeTrial = 90; S.gfx.ghost = false; Save.write();
        UI.show('error', { msg: 'test' });
        setTimeout(() => [...document.querySelectorAll('#ui button')].find((b) => /^Reset settings and reload/.test(b.textContent)).click(), 10);
        return out;
      });
      await p.waitForEvent('load', { timeout: 30000 });
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
      const after = await p.evaluate(() => { const S = Save.data.settings; return [S.custom.seed, S.practice.startSpeed, S.zenSpeed, S.timeTrial, S.gfx.ghost, S.tutorialDone, UI.current]; });
      ok(r.cmp[0] && r.cmp[1] && r.cmp[2] && r.cmp[3] && r.cmp[4] === 'k:classic', 'vs previous run compares the same competition, no developer-tool runs: ' + JSON.stringify(r));
      ok(r.session[0] > 0 && r.session[1] === 0 && r.session[2] > 0 && r.session[3] === 0, 'Reset progress and Import start a new session: ' + JSON.stringify(r));
      ok(r.ball[0] && r.ball[1] > 30 && r.ball[2] === 0, 'no decoration hidden around a shattered sphere: ' + JSON.stringify(r));
      ok(after[0] === 'BC-COURSE' && after[1] === 33 && after[2] === 27 && after[3] === 90 && after[4] !== false && after[5] === true, 'error-screen reset keeps mode setups and the tutorial: ' + JSON.stringify(after));
    } finally { await m.close(); }
  });

  await t('review pass BD-b: Never hides every touch button; Practice is never compared', async () => {
    const r = await ev(() => {
      const out = {}; Save.data.settings.tutorialDone = true; const ap = Main.autoPause; Main.autoPause = () => {};
      const rf = Render.frame; Render.frame = () => {};
      // Never: no on-screen button on a touch device; Automatic and Always still show the jump / fast-fall buttons
      const C = Save.data.settings.controls, it = Input.isTouch, mode0 = C.touchButtons; Input.isTouch = () => true;
      const shown = {}; for (const md of ['off', 'auto', 'on']) { C.touchButtons = md; UI.touchButtons(); shown[md] = UI.showTouch; }
      C.touchButtons = mode0; Input.isTouch = it; UI.touchButtons();
      out.btn = shown;
      // Practice: never 'vs previous run'; Classic still is
      const crash = (mode) => { Main.startRun(mode, { seed: 'BDV', instant: true }); Main.update(1 / 60); Main.run.st.x += 40; for (let i = 0; i < 600 && !Main.run.over; i++) Main.update(1 / 60); const sum = Main.lastSummary; Main.quitToMenu(); return sum; };
      const p1 = crash('practice'), p2 = crash('practice'); crash('classic'); const c2 = crash('classic');
      out.cmp = [p1.last === null, p2.last === null, !!c2.last];
      Render.frame = rf; Main.autoPause = ap;
      return out;
    });
    ok(r.btn.off === false && r.btn.auto === true && r.btn.on === true, 'Never hides every touch button: ' + JSON.stringify(r.btn));
    ok(r.cmp[0] && r.cmp[1] && r.cmp[2], 'Practice runs are never compared; Classic still is: ' + JSON.stringify(r.cmp));
  });

  await t('leaderboard phase 3: online client against the mock backend (off by default; sign-in link, name, verified submit, board, offline queue, unreachable service, account deletion)', async () => {
    const { createMock } = require('../server/mock');
    const M = createMock();
    // Off by default: no Online tab, no online board, and a Daily run makes no network request at all
    const net = []; const onReq = (rq) => { if (!/^(file|data|blob):/.test(rq.url())) net.push(rq.url()); }; page.on('request', onReq);
    const off = await page.evaluate(() => {
      Save.data.settings.tutorialDone = true; const rf = Render.frame, ap = Main.autoPause; Render.frame = () => {}; Main.autoPause = () => {};
      Main.startRun('daily', { instant: true }); Main.update(1 / 60); Main.run.st.x += 40; for (let i = 0; i < 600 && !Main.run.over; i++) Main.update(1 / 60);
      const line = !!document.querySelector('#ui .online-line'); Main.quitToMenu(); Render.frame = rf; Main.autoPause = ap;
      UI.show('settings', { tab: 'online' }); const tab = [...document.querySelectorAll('#ui button')].some((b) => b.textContent === 'Online') || !!document.querySelector('#ui input[type=email]');
      UI.show('boards', { key: 'daily' }); const board = !!document.querySelector('#ui .online-board'); UI.show('menu');
      return [Online.enabled(), line, tab, board, Object.keys(Online.results).length];
    });
    page.off('request', onReq);
    ok(off.every((v) => !v) && net.length === 0, 'online play is off unless configured; nothing is requested: ' + JSON.stringify([off, net]));

    const m = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    let down = false, failUser = 0; const seen = [];
    await m.route('http://localhost:8787/**', async (route) => {
      const rq = route.request(), u = new URL(rq.url()); seen.push(rq.method() + ' ' + u.pathname);
      if (down) return route.abort('connectionrefused');
      if (failUser && rq.method() === 'GET' && u.pathname === '/auth/v1/user') { failUser--; return route.abort('timedout'); }
      const r = M.handle(rq.method(), u.pathname + u.search, rq.headers(), rq.postData() || '');
      await route.fulfill({ status: r.status, headers: r.headers, body: r.body });
    });
    const perr = []; const wp = (p) => p.on('pageerror', (e) => perr.push(e.message));
    try {
      const p = await m.newPage(); wp(p);
      await p.goto(url + '?online=local');
      try { await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 }); }
      catch (e) { // say why (seen only on CI so far)
        const why = await p.evaluate(() => ({ main: typeof Main !== 'undefined' ? Main.state : 'no Main', ui: typeof UI !== 'undefined' ? UI.current : null, errs: typeof Log !== 'undefined' ? Log.errors : null, title: document.title, body: document.body.innerText.slice(0, 300) })).catch((x) => 'evaluate failed: ' + x.message);
        throw new Error('the game did not reach the menu with ?online=local: ' + JSON.stringify({ why, perr, seen }));
      }
      const a = await p.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        Save.data.settings.tutorialDone = true; UI.show('settings', { tab: 'online' });
        const tab = [...document.querySelectorAll('#ui button')].some((b) => b.textContent === 'Online');
        UI.show('account'); // the e-mail link form lives on the account screen since 1.17, under "Made your account with an email link?"
        const inp = document.querySelector('#ui input[type=email]'); inp.value = 'nope'; const btn = () => [...document.querySelectorAll('#ui button')].find((b) => /sign-in link/.test(b.textContent));
        btn().click(); await sleep(50); const m1 = document.querySelector('#ui .online-msg').textContent;
        inp.value = 'player@example.com'; btn().click(); for (let i = 0; i < 40 && !/Check your email/.test(document.querySelector('#ui .online-msg').textContent); i++) await sleep(50);
        return [Online.enabled(), tab, m1, document.querySelector('#ui .online-msg').textContent, Online.signedIn()];
      });
      ok(a[0] && a[1] && /valid email/.test(a[2]) && /Check your email/.test(a[3]) && !a[4] && M.mail.length === 1, 'sign-in by email link: ' + JSON.stringify(a));
      const link = M.mail[0].link;
      ok(link.startsWith(url + '?online=local#access_token='), 'the link returns to the game: ' + link.slice(0, 90));
      // the link opens the game in a new tab, which takes the session from the fragment and removes it from the address
      const p2 = await m.newPage(); wp(p2); await p.close();
      const cons2 = []; p2.on('console', (c) => cons2.push(c.type() + ': ' + c.text().slice(0, 160)));
      const seen2 = []; p2.on('response', (r) => { if (!/^file:/.test(r.url())) seen2.push(r.request().method() + ' ' + r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 80) + ' ' + r.status()); });
      p2.on('requestfailed', (r) => seen2.push('FAILED ' + r.method() + ' ' + r.url().slice(0, 80) + ' ' + (r.failure() || {}).errorText));
      failUser = 1; // the first look-up of who the session belongs to fails (a slow phone can outlast the timeout): it is retried
      await p2.goto(link);
      try { await p2.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && Online.signedIn() && /^Player-/.test(Online.st.name), null, { timeout: 45000 }); }
      catch (e) { // say why (seen only on CI so far)
        const why = await p2.evaluate(() => ({ main: typeof Main !== 'undefined' ? Main.state : 'no Main', signed: typeof Online !== 'undefined' && Online.signedIn(), name: typeof Online !== 'undefined' ? Online.st.name : null,
          uid: typeof Online !== 'undefined' && Online.st.session ? Online.st.session.uid || null : null, notice: typeof Online !== 'undefined' ? Online.notice : null, lastError: typeof Online !== 'undefined' ? Online.lastError || null : null, href: location.href.replace(/access_token=[^&]+/, 'access_token=…'), errs: typeof Log !== 'undefined' ? Log.errors : null })).catch((x) => String(x));
        const retry = await p2.evaluate(async () => { // repeat the steps by hand to see which one fails
          const o = {}; try { const r = await Online.req('GET', '/auth/v1/user', undefined, true); o.user = [r.status, r.data]; } catch (x) { o.userErr = String(x); }
          try { o.again = await Online.whoami(); o.name = Online.st.name; } catch (x) { o.againErr = String(x); } return o; }).catch((x) => String(x));
        throw new Error('the sign-in link did not sign the new tab in: ' + JSON.stringify({ why, seen2, retry, cons: cons2.slice(-8) }));
      }
      const b = await p2.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const out = { hash: location.hash, search: location.search, toast: /Signed in for online/.test(document.body.textContent) };
        Save.data.settings.tutorialDone = true; UI.show('settings', { tab: 'online' });
        const name = document.querySelector('#ui input[aria-label="Display name"]'); const save = [...document.querySelectorAll('#ui button')].find((x) => x.textContent === 'Save name');
        name.value = 'x'; save.click(); await sleep(50); out.badName = document.querySelector('#ui .online-msg').textContent;
        name.value = 'Tester'; save.click(); for (let i = 0; i < 40 && Online.st.name !== 'Tester'; i++) await sleep(50); out.name = Online.st.name;
        return out;
      });
      ok(b.hash === '' && b.search === '?online=local' && b.toast && /3–20/.test(b.badName) && b.name === 'Tester', 'signed in from the link; the token leaves the address bar; name saved: ' + JSON.stringify(b));
      // a Daily run played normally (bot steering through the input path, then off the edge) is sent and verified
      const play = (tag) => p2.evaluate(async (tag) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const rf = Render.frame, ap = Main.autoPause, isr = Input.steer; Render.frame = () => {}; Main.autoPause = () => {};
        const rng = RNG(tag); Main.startRun('daily', { instant: true }); const run = Main.run; let on = true;
        Input.steer = () => on ? clamp(Bot.steer(run.st, run.P, true) + (rng.next() - 0.5) * 0.3, -1, 1) : 1;
        for (let f = 0; f < 900 && !run.over; f++) { Main.paused = false; if (Bot.wantJump(run.st, run.P)) Main.onAction('jump'); Main.update(1 / 60); }
        on = false; for (let f = 0; f < 1200 && !run.over; f++) Main.update(1 / 60);
        Render.frame = rf; Main.autoPause = ap; Input.steer = isr;
        const day = run.dailyKey, score = Main.lastSummary.score;
        for (let i = 0; i < 60 && Online.results[day] && Online.results[day].status === 'queued' && Online.busy !== 'x'; i++) { await sleep(50); if (!Online.busy && Online.results[day].status === 'queued' && i > 10) break; }
        const line = document.querySelector('#ui .online-line'); const res = Object.assign({}, Online.results[day]);
        const st = JSON.parse(localStorage.getItem('prism-descent-online'));
        return { day, score, over: run.over, alive: run.st.alive, line: line && line.textContent, res, queue: st.queue.length };
      }, tag);
      const r1 = await play('p3-a');
      const row = M.db.scores.size === 1 && [...M.db.scores.values()][0];
      ok(r1.res.status === 'sent' && r1.res.score === r1.score && r1.res.rank === 1 && !r1.res.flagged && row && row.score === r1.score && r1.queue === 0 && /verified/.test(r1.line), 'a finished Daily run is verified by the server at the same score: ' + JSON.stringify([r1, row && row.score]));
      const bd = await p2.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        Main.quitToMenu(); UI.show('online'); for (let i = 0; i < 40 && !document.querySelector('#ui .online-board table'); i++) await sleep(50);
        const t = document.querySelector('#ui .online-board table'); return t ? [...t.querySelectorAll('tbody tr')].map((tr) => tr.textContent) : document.querySelector('#ui .online-board').textContent;
      });
      ok(Array.isArray(bd) && bd.length === 1 && /Tester \(you\)/.test(bd[0]), 'the online board lists the verified run: ' + JSON.stringify(bd));
      // offline: the game plays on, the run waits in the queue, the board says it is unavailable; back online it is sent
      down = true;
      const r2 = await p2.evaluate(() => { Online.results = {}; return 0; }).then(() => play('p3-b'));
      const ub = await p2.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        Main.quitToMenu(); Online.boards = {}; /* past the 30 s board cache */ UI.show('online'); for (let i = 0; i < 60 && !document.querySelector('#ui .online-off'); i++) await sleep(50);
        return [!!document.querySelector('#ui .online-off'), document.querySelectorAll('#ui table').length, Main.state];
      });
      ok(r2.over && r2.res.status === 'queued' && r2.queue === 1 && /waiting to send/.test(r2.line) && ub[0] && ub[2] === 'menu', 'offline: the run waits in the queue and the board says it is unavailable: ' + JSON.stringify([r2, ub]));
      down = false;
      const back = await p2.evaluate(async (day) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        window.dispatchEvent(new Event('online')); for (let i = 0; i < 60 && Online.st.queue.length; i++) await sleep(50);
        return [Online.st.queue.length, Object.assign({}, Online.results[day])];
      }, r2.day);
      const best = Math.max(r1.score, r2.score);
      ok(back[0] === 0 && back[1].status === 'sent' && back[1].score === r2.score && back[1].best === best && [...M.db.scores.values()][0].score === best, 'back online the queued run is sent and verified: ' + JSON.stringify([back, best]));
      // deleting the online account (confirmed) removes it on the server and signs out; local progress stays
      const del = await p2.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const runs = Save.data.stats.runs; UI.confirm = () => Promise.resolve(true); UI.show('settings', { tab: 'online' });
        [...document.querySelectorAll('#ui button')].find((x) => x.textContent === 'Delete online account').click(); for (let i = 0; i < 40 && Online.signedIn(); i++) await sleep(50);
        return [Online.signedIn(), !!document.querySelector('#ui #online-signin'), Save.data.stats.runs === runs];
      });
      ok(!del[0] && del[1] && del[2] && M.db.users.size === 0 && M.db.scores.size === 0, 'account deletion: ' + JSON.stringify(del));
      ok(perr.length === 0 && seen.every((x) => /^(GET|POST|PATCH|OPTIONS) \/(auth|rest|functions)\/v1\//.test(x)), 'no page errors; only the planned API paths: ' + JSON.stringify([perr, [...new Set(seen)]]));
    } finally { await m.close(); }
  });

  await t('1.17 online: menu account line and buttons, guest boards, a Classic run ranked from its results after creating an account, the same scores on a second device, Restart never waits', async () => {
    const { createMock } = require('../server/mock');
    const M = createMock();
    const m = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    let slowBoard = 0; const seen = [];
    await m.route('http://localhost:8787/**', async (route) => {
      const rq = route.request(), u = new URL(rq.url()); seen.push(rq.method() + ' ' + u.pathname + (rq.headers().authorization ? ' (auth)' : ''));
      if (slowBoard && /_board$/.test(u.pathname)) await new Promise((r) => setTimeout(r, slowBoard));
      const r = M.handle(rq.method(), u.pathname + u.search, rq.headers(), rq.postData() || '');
      await route.fulfill({ status: r.status, headers: r.headers, body: r.body });
    });
    const perr = [];
    try {
      const p = await m.newPage(); p.on('pageerror', (e) => perr.push(e.message));
      await p.goto(url + '?online=local');
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
      // patience for a slow test machine: there a request to the mock outlasted the game's own 8 s limit, and the sign-up stayed on
      // the account screen (CI, once, on a runner half as fast as usual). Time-outs are tested elsewhere
      await p.evaluate(() => { Online.TIMEOUT = 60000; });
      const menu = await p.evaluate(() => ({ account: (document.querySelector('#nav-account') || {}).textContent, online: !!document.querySelector('#nav-online'), daily: !!document.querySelector('#nav-daily'),
        records: [...document.querySelectorAll('#ui .nav button')].some((b) => /^Records/.test(b.textContent)), guest: /Playing as a guest/.test(document.querySelector('#ui .acct-chip').textContent) }));
      ok(menu.account === 'Sign in / Create account' && menu.online && menu.daily && menu.records && menu.guest, 'the menu shows Sign in / Create account, Daily Challenge, Online leaderboards and Records: ' + JSON.stringify(menu));
      // a guest opens the online boards: read without signing in
      const g = await p.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        document.querySelector('#nav-online').click();
        for (let i = 0; i < 60 && /Loading/.test(document.querySelector('#ui .online-board').textContent); i++) await sleep(50);
        return { screen: UI.current, text: document.querySelector('#ui .online-board').textContent, tag: !!document.querySelector('#ui .online-tag') };
      });
      ok(g.screen === 'online' && /No verified runs/.test(g.text) && g.tag && seen.some((x) => /^GET \/rest\/v1\/daily_board$/.test(x)), 'a guest reads the online board (no account): ' + JSON.stringify(g));
      // a Classic run played to a crash: the results show at once, with Restart, and the online side asks to sign in
      const play = (tag) => p.evaluate(async (tag) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        Save.data.settings.tutorialDone = true;
        const rf = Render.frame, ap = Main.autoPause, isr = Input.steer; Render.frame = () => {}; Main.autoPause = () => {};
        const rng = RNG(tag); Main.startRun('classic', { instant: true }); const run = Main.run; let on = true;
        Input.steer = () => on ? clamp(Bot.steer(run.st, run.P, true) + (rng.next() - 0.5) * 0.3, -1, 1) : 1;
        for (let f = 0; f < 900 && !run.over; f++) { Main.paused = false; if (Bot.wantJump(run.st, run.P)) Main.onAction('jump'); Main.update(1 / 60); }
        on = false; for (let f = 0; f < 1200 && !run.over; f++) Main.update(1 / 60);
        Render.frame = rf; Main.autoPause = ap; Input.steer = isr;
        const at = { screen: UI.current, retry: !!document.querySelector('#res-retry'), menu: !!document.querySelector('#res-menu'), online: !!document.querySelector('#ui .res-online') };
        for (let i = 0; i < 60 && /Loading/.test(document.querySelector('#ui .res-online').textContent); i++) await sleep(50);
        return Object.assign(at, { score: Main.lastSummary.score, seed: run.seed, text: document.querySelector('#ui .res-online').textContent, pb: (document.querySelector('#ui .res-pbbox') || {}).textContent });
      }, tag);
      const r1 = await play('c-a');
      ok(r1.screen === 'results' && r1.retry && r1.menu && r1.online && /Personal best/.test(r1.pb) && /Sign in \/ Create account/.test(r1.text) && /would place/.test(r1.text) && /not verified/.test(r1.text), 'the results show score, personal best, where the run would place (not verified) and a sign-in for a guest: ' + JSON.stringify(r1));
      // sign in from the results: create an account, come back to the results, the run is verified and ranked
      const c = await p.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        [...document.querySelectorAll('#ui .res-online button')].find((b) => /Sign in/.test(b.textContent)).click();
        const at = UI.current;
        [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'Create account').click();
        document.querySelector('#acct-user').value = 'Racer_17'; document.querySelector('#acct-pass').value = 'secret pass 1'; document.querySelector('#acct-pass2').value = 'secret pass 1';
        document.querySelector('#acct-submit').click();
        for (let i = 0; i < 1200 && UI.current !== 'results'; i++) await sleep(50);
        for (let i = 0; i < 600 && UI.current === 'results' && !/Your global rank/.test((document.querySelector('#ui .res-online') || {}).textContent || ''); i++) await sleep(50);
        return { at, back: UI.current, msg: (document.querySelector('#ui .online-msg') || {}).textContent, name: Online.st.name, res: Object.assign({}, Online.results.classic), text: (document.querySelector('#ui .res-online') || {}).textContent, line: (document.querySelector('#ui .online-line') || {}).textContent };
      });
      const row = [...M.db.modeScores.values()][0];
      ok(c.at === 'account' && c.back === 'results' && c.name === 'Racer_17' && c.res.status === 'sent' && c.res.score === r1.score && row && row.score === r1.score && row.board === 'classic' && /#1Yourglobalrank/.test(c.text.replace(/\s+/g, '')) && !/null/.test(c.text) && /Racer_17/.test(c.text) && /verified/.test(c.line),
        'created an account from the results; the run was verified at its own score and the ranking refreshed: ' + JSON.stringify([c, row && row.score]));
      // the account screen opened from the results: C does not leave it, and a system back gesture returns to the results (pass CP a-F1/F2)
      const bk = await p.evaluate(async () => {
        // (pass CP b-F5) an online event keeps a focused chip button
        const chipBtn = document.querySelector('#ui .res-online .acct-chip button'); chipBtn.focus(); Online.emit();
        const kept = document.activeElement === chipBtn && chipBtn.isConnected;
        chipBtn.click(); const open = UI.current;
        const own = !!document.querySelector('#ui .acct-chip button'); // (b-F4) no Account button on the account screen itself
        const c = Main.onAction('customize'); const afterC = UI.current;
        window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
        await new Promise((r) => setTimeout(r, 50));
        return { open, c, afterC, back: UI.current, state: Main.state, kept, own };
      });
      ok(bk.open === 'account' && bk.afterC === 'account' && bk.back === 'results' && bk.state === 'over', 'account screen over the results: C stays, a back gesture returns to the results: ' + JSON.stringify(bk));
      ok(bk.kept && !bk.own, 'the chip keeps focus through online events; no Account button on the account screen itself: ' + JSON.stringify(bk));
      // Restart never waits for the board: the board answers slowly, Restart is pressed at once
      slowBoard = 3000;
      const rs = await p.evaluate(async () => {
        Online.boards = {}; UI.show('results', { run: Main.run, sum: Main.lastSummary });
        const t0 = performance.now(); document.querySelector('#res-retry').click(); return { ms: performance.now() - t0, state: Main.state, screen: UI.current };
      });
      slowBoard = 0;
      ok(rs.ms < 200 && ['playing', 'countdown'].includes(rs.state), 'Restart starts a run at once while the board is still loading: ' + JSON.stringify(rs));
      await p.evaluate(() => Main.quitToMenu());
      // the account screen over a finished run with no way back (pass CP b-F4): Back leaves the run for the menu, never a menu over it
      const rb = await play('c-b'); const bestC = Math.max(r1.score, rb.score);
      const nb = await p.evaluate(() => { UI.openAccount(null); UI.back(); return { screen: UI.current, state: Main.state }; });
      ok(nb.screen === 'menu' && nb.state === 'menu', 'Back from the account screen with no way back leaves the finished run: ' + JSON.stringify(nb));
      // the same account on a second device (a fresh browser profile): signed in by username, the same verified score
      const m2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await m2.route('http://localhost:8787/**', async (route) => { const rq = route.request(), u = new URL(rq.url()); const r = M.handle(rq.method(), u.pathname + u.search, rq.headers(), rq.postData() || ''); await route.fulfill({ status: r.status, headers: r.headers, body: r.body }); });
      try {
        const q = await m2.newPage(); q.on('pageerror', (e) => perr.push(e.message));
        await q.goto(url + '?online=local');
        await q.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 }); await q.evaluate(() => { Online.TIMEOUT = 60000; });
        const d2 = await q.evaluate(async () => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          Save.data.settings.tutorialDone = true; document.querySelector('#nav-account').click();
          document.querySelector('#acct-user').value = 'racer_17'; document.querySelector('#acct-pass').value = 'secret pass 1'; document.querySelector('#acct-submit').click();
          for (let i = 0; i < 1200 && !(Online.my && Online.my.classic); i++) await sleep(50);
          for (let i = 0; i < 40 && !/Classic/.test((document.querySelector('#ui .my-scores') || {}).textContent || ''); i++) await sleep(50);
          UI.show('menu'); const chip = document.querySelector('#ui .acct-chip').textContent;
          return { my: Online.my.classic, mine: (document.querySelector('#ui .my-scores') || {}).textContent, chip, local: Save.data.records.classic ? Save.data.records.classic.best : 0 };
        });
        ok(d2.my && d2.my.score === bestC && d2.my.rank === 1 && /Racer_17/.test(d2.chip) && /Signed in/.test(d2.chip) && d2.local === 0, 'a second device signed in by username sees the account and its verified score (and keeps its own local records): ' + JSON.stringify(d2));
      } finally { await m2.close(); }
      ok(perr.length === 0, 'no page errors: ' + JSON.stringify(perr));
    } finally { await m.close(); }
  });
  await t('leaderboard phase 2: a Daily run played in the game verifies to the same score and statistics headlessly', async () => {
    const { verify } = require('../server/verify');
    const runs = [];
    for (const [seedTag, endBy] of [['a', 'crash'], ['b', 'quit']]) {
      const r = await ev(([tag, endBy]) => {
        Save.data.settings.tutorialDone = true; const C = Save.data.settings.controls; C.manualJump = true; C.fastFall = true; C.sensitivity = 1;
        const ap = Main.autoPause, rf = Render.frame, idr = Input.drop, isr = Input.steer; Main.autoPause = () => {}; Render.frame = () => {};
        let drop = false; Input.drop = () => drop;
        const rng = RNG('lb-' + tag); Main.startRun('daily', { instant: true }); const run = Main.run;
        // a player-like controller: the bot's steering through the normal input path (so fast fall stays live), with noise
        let steerOn = true; Input.steer = () => steerOn ? clamp(Bot.steer(run.st, run.P, true) + (rng.next() - 0.5) * 0.3, -1, 1) : 1;
        // uneven frames (0 to 5 physics steps each), jumps, fast falls and a mid-run settings change from the pause menu
        for (let f = 0; f < 2400 && Main.state === 'playing'; f++) {
          Main.paused = false;
          if (Bot.wantJump(run.st, run.P) || rng.next() < 0.01) Main.onAction('jump');
          drop = !run.st.grounded && rng.next() < 0.3 ? true : rng.next() < 0.7 ? drop : false;
          if (f === 900) { C.sensitivity = 1.65; C.fastFall = false; Main.run.P.fastFall = false; }
          if (f === 1500) { C.fastFall = true; Main.run.P.fastFall = true; C.manualJump = false; Main.run.P.jump = false; }
          if (f === 1800) { C.manualJump = true; Main.run.P.jump = true; }
          Main.update([1 / 60, 1 / 30, 1 / 144, 1 / 24, 1 / 90][f % 5]);
        }
        if (endBy === 'crash' && Main.state === 'playing') { steerOn = false; for (let i = 0; i < 1200 && Main.state === 'playing'; i++) Main.update(1 / 60); }
        else if (Main.state === 'playing') Main.endRun('quit');
        for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
        const k = ['hops', 'jumps', 'landings', 'perfects', 'nearMisses', 'hurdles', 'gapJumps', 'boosts', 'shards', 'roofLandings', 'bestRoofChain', 'shortcuts', 'fastFalls', 'bestCombo'];
        const out = { day: run.dailyKey, gen: COURSE_GEN, inputs: run.rec.inputs.join(''), score: Scoring.score(run), dist: Math.floor(run.dist), time: run.time, alive: run.st.alive, state: Main.state, stats: k.map((x) => run[x]) };
        Main.autoPause = ap; Render.frame = rf; Input.drop = idr; Input.steer = isr; C.sensitivity = 1; C.fastFall = true; C.manualJump = true; Main.quitToMenu();
        return out;
      }, [seedTag, endBy]);
      const v = verify({ day: r.day, gen: r.gen, inputs: r.inputs, clientScore: r.score });
      runs.push({ r, v });
    }
    for (const { r, v } of runs) {
      const stats = ['hops', 'jumps', 'landings', 'perfects', 'nearMisses', 'hurdles', 'gapJumps', 'boosts', 'shards', 'roofLandings', 'bestRoofChain', 'shortcuts', 'fastFalls', 'bestCombo'].map((k) => v[k]);
      ok(v.ok && v.score === r.score && v.dist === r.dist && v.time === r.time && !v.flagged && JSON.stringify(stats) === JSON.stringify(r.stats), 'verified = played: ' + JSON.stringify({ client: [r.score, r.dist, r.time, r.alive, r.stats], server: v }));
      ok(r.score > 500 && r.stats[0] > 0 && r.stats[12] > 0 && (r.inputs.match(/\*/g) || []).length >= 3, 'the run exercised jumps, fast falls and settings changes: ' + JSON.stringify([r.score, r.stats, (r.inputs.match(/\*/g) || []).length]));
    }
    ok(!runs[0].r.alive && runs[1].r.alive && runs[0].v.ended !== 'quit' && runs[1].v.ended === 'quit', 'a crash and a quit both verify: ' + JSON.stringify(runs.map((x) => [x.r.alive, x.v.ended])));
    // tampering: a changed step, a step after the crash, a forged score claim and another day's course are not accepted as-is
    const R0 = runs[0].r, i = R0.inputs.length >> 1;
    // a third of the steps forced hard left (code '0': steer -20, no buttons), settings tokens ('*' and two characters)
    // kept: one changed step can leave the score unchanged on some days' courses, which is no tampering at all (pass CP CI)
    const flip = (() => { const a = R0.inputs.split(''); for (let j = 0; j < a.length; j++) { if (a[j] === '*') { j += 2; continue; } if (j > a.length * 0.35 && j < a.length * 0.7) a[j] = '0'; } return a.join(''); })();
    void i;
    const t1 = verify({ day: R0.day, gen: R0.gen, inputs: flip, clientScore: R0.score });
    const t2 = verify({ day: R0.day, gen: R0.gen, inputs: R0.inputs + 'D', clientScore: R0.score });
    const t3 = verify({ day: R0.day, gen: R0.gen, inputs: R0.inputs, clientScore: R0.score * 2 });
    const other = new Date(Date.parse(R0.day + 'T12:00:00Z') - 86400e3).toISOString().slice(0, 10);
    const t4 = verify({ day: other, gen: R0.gen, inputs: R0.inputs, clientScore: R0.score });
    ok((!t1.ok || t1.score !== R0.score || t1.flagged) && !t2.ok && t3.ok && t3.flagged && t3.score === R0.score && (!t4.ok || t4.score !== R0.score), 'tampering is caught: ' + JSON.stringify([t1.ok && [t1.score, t1.flagged], t2, [t3.score, t3.flagged], t4.ok && t4.score]));
  });

  await t('v1.11 feel: vibration setting gates pulses; preview distance grows with speed and fits the fog', async () => {
    const r = await ev(() => {
      const C = Save.data.settings.controls, saved = C.haptics, calls = [];
      const real = navigator.vibrate; navigator.vibrate = (p) => { calls.push(p); return true; };
      const out = {};
      C.haptics = 'off'; Haptics.last = 0; out.off = Haptics.pulse(20);
      C.haptics = 'on'; Haptics.last = 0; out.on = Haptics.pulse(20);
      out.rapid = Haptics.pulse(20); // within 60 ms of the last one
      C.haptics = 'auto'; Haptics.last = 0; out.auto = Haptics.pulse(20); out.touch = Input.isTouch();
      out.calls = calls.length; navigator.vibrate = real; C.haptics = saved;
      UI.show('settings', { tab: 'controls' }); out.ui = /Vibration/.test(document.getElementById('ui').textContent);
      // preview: Ultra Low draws 115 m; at 150 u/s it must show at least 1.2 s (180 m), capped at 220 m
      const g0 = Render.gfx; Render.gfx = Object.assign({}, GFX_PRESETS.ultralow);
      out.slow = Render.viewDist(30); out.fast = Render.viewDist(150); out.cap = Render.viewDist(400);
      Render.gfx = g0;
      Save.data.settings.tutorialDone = true; UI.show(null); Main.startRun('classic', { instant: true });
      const st = Main.run.st; Main.run.invincible = true;
      for (let i = 0; i < 90; i++) { st.vs = 150; Main.update(1 / 60); }
      out.base = Main.gfx.dist; out.draw = Render.drawDist; out.fog = Render.U.fogD.value; out.trackEnd = Track.rows.length ? Track.rows[Track.rows.length - 1].s0 - st.s : -1;
      return out;
    });
    ok(r.off === false && r.on === true && r.rapid === false && r.auto === r.touch && r.calls === (r.touch ? 2 : 1), 'vibration gating: ' + JSON.stringify(r));
    ok(r.ui, 'Vibration control shown where supported: ' + JSON.stringify(r));
    ok(r.slow === 115 && r.fast === 180 && r.cap === 220, 'preview distance: ' + JSON.stringify(r));
    ok(r.draw >= Math.max(r.base, 180) - 1 && r.trackEnd >= r.draw, 'drawn track reaches the preview distance: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass Q: Custom card keeps the course best and the speed sliders in step with the rules', async () => {
    const r = await ev(() => {
      const C = Save.data.settings.custom; const saved = JSON.stringify(C);
      C.startSpeed = 20; C.maxSpeed = 30; C.obstacles = 1;
      Save.data.courseBests[CourseCode.key(C)] = { best: 5000, dist: 900, name: '', date: Date.now() };
      UI.show('modes');
      const box = [...document.querySelectorAll('#ui details')].find((d) => d.querySelector('summary') && d.querySelector('summary').textContent === 'Custom rules');
      const set = (label, v) => { const i = box.querySelector(`input[aria-label="${label}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return i; };
      const bestText = () => [...document.querySelectorAll('#ui p.small')].map((p) => p.textContent).find((t) => /on these rules/.test(t)) || '';
      const before = bestText(); set('Obstacle density', 2); const after = bestText(); set('Obstacle density', 1); const back = bestText();
      set('Starting speed', 50); const maxShown = Number(box.querySelector('input[aria-label="Maximum speed"]').value);
      set('Maximum speed', 15); const maxClamped = Number(box.querySelector('input[aria-label="Maximum speed"]').value);
      const out = { before, after, back, maxShown, maxClamped, eff: C.maxSpeed };
      Object.assign(C, JSON.parse(saved)); return out;
    });
    ok(/5,000/.test(r.before) && /No best/.test(r.after) && /5,000/.test(r.back), 'course best follows the rules: ' + JSON.stringify(r));
    ok(r.maxShown === 50 && r.maxClamped === 50 && r.eff === 50, 'speed sliders show the effective values: ' + JSON.stringify(r));
    await toMenu();
  });

  await t('review pass E: leaving Automatic graphics restores full resolution', async () => {
    const r = await ev(() => {
      const G = Save.data.settings.gfx; const prev = G.preset;
      G.preset = 'auto'; Main.applySettings(); Render.autoScale = 0.6;
      G.preset = 'high'; Object.assign(G, GFX_PRESETS.high); Main.applySettings();
      const s = Render.autoScale; G.preset = prev; Main.applySettings(); return s;
    });
    ok(r === 1, 'autoScale after picking High: ' + r);
  });

  await t('review pass D: Zen can be finished and counts, Custom keeps its own best, finished runs stay finished', async () => {
    const r = await ev(() => {
      Save.data.settings.tutorialDone = true; Main.debug = false; delete Save.data.records.zen;
      Main.startRun('zen', { instant: true }); const seen = Save.data.progress.seenModes.includes('zen');
      Main.autopilot = true; for (let i = 0; i < 240; i++) Main.update(1 / 60); Main.autopilot = false;
      Main.pause(); const btn = [...document.querySelectorAll('#app button')].find((b) => b.textContent === 'Finish run');
      if (btn) btn.click();
      const zen = { seen, btn: !!btn, state: Main.state, screen: UI.current, rec: !!Save.data.records.zen };
      // a finished Practice run reopened at its checkpoint is a live run again: the next crash shows results (no soft-lock)
      Save.data.settings.practice.checkpoints = true;
      Main.startRun('practice', { instant: true }); Main.run.cps.push({ s: Main.run.st.s, x: 0, h: 0, vs: 20, t: 0 }); Main.endRun('crash');
      Main.restartCheckpoint(); Main.endRun('crash'); const cp = Main.state + '/' + UI.current;
      // Custom: the results compare with this course's best, not a global Custom record
      Save.data.records.custom = { best: 1e9, dist: 0, time: 0, date: 0, seed: 'X' };
      Main.startRun('custom', { instant: true, seed: 'CUSTOMPB' }); for (let i = 0; i < 60; i++) Main.update(1 / 60);
      delete Save.data.courseBests[Main.run.courseKey]; Main.endRun('crash');
      const custom = { newBest: Main.lastSummary.newBest, prev: Main.lastSummary.prevBest, rec: Save.data.records.custom.best };
      return { zen, cp, custom };
    });
    ok(r.zen.seen && r.zen.btn && r.zen.state === 'over' && r.zen.screen === 'results' && r.zen.rec, 'Zen finish: ' + JSON.stringify(r.zen));
    ok(r.cp === 'over/results', 'reopened checkpoint run ends normally again: ' + r.cp);
    ok(r.custom.newBest && r.custom.prev === 0 && r.custom.rec === 1e9, 'Custom course best: ' + JSON.stringify(r.custom));
    await toMenu();
  });

  await t('ghost race: a record run is replayed as a ghost on the same seed', async () => {
    await ev(() => { Save.data.settings.tutorialDone = true; Save.data.settings.gfx.ghost = true; delete Save.data.ghosts.hardcore; delete Save.data.records.hardcore; Main.autopilot = true; Main.startRun('hardcore', { instant: true, seed: 'E2EGHOST' }); });
    await page.waitForFunction(() => Main.run && Main.run.time > 4, null, { timeout: 240000 });
    const a = await ev(() => { Main.endRun('crash'); const g = Save.data.ghosts.hardcore; return { saved: !!g, seed: g && g.seed }; });
    ok(a.saved && a.seed === 'E2EGHOST', 'ghost saved with the record: ' + JSON.stringify(a));
    await ev(() => { UI.show('menu'); Main.startRun('hardcore', { instant: true, seed: 'E2EGHOST' }); });
    await page.waitForFunction(() => Main.run && Main.run.time > 1.5, null, { timeout: 240000 });
    const b = await ev(() => ({ ghost: !!Main.run.ghost, vis: Render.G.group.visible, hud: document.querySelector('.hud-left').textContent }));
    ok(b.ghost && b.vis && /(ahead of|behind|Level with) ghost/.test(b.hud), 'ghost shown on the same seed: ' + JSON.stringify(b));
    await ev(() => { UI.show('menu'); Main.startRun('hardcore', { instant: true, seed: 'E2EOTHER' }); });
    await page.waitForFunction(() => Main.run && Main.run.time > 0.5, null, { timeout: 240000 });
    const c = await ev(() => ({ ghost: !!Main.run.ghost, vis: Render.G.group.visible }));
    ok(!c.ghost && !c.vis, 'no ghost on another seed: ' + JSON.stringify(c));
    // the Daily keeps a ghost of today's best even when the all-time daily record is out of reach
    await ev(() => { UI.show('menu'); Save.data.records.daily = { best: 1e9, dist: 0, time: 0, date: 0, seed: 'OLD' }; delete Save.data.ghosts.daily; Save.data.daily.best = 0; Save.data.daily.date = localDateKey(); Main.startRun('daily', { instant: true }); });
    await page.waitForFunction(() => Main.run && Main.run.time > 2, null, { timeout: 240000 });
    const d = await ev(() => { Main.endRun('crash'); const g = Save.data.ghosts.daily; return { saved: !!g, seed: g && g.seed, today: Modes.dailySeed() }; });
    ok(d.saved && d.seed === d.today, 'daily ghost saved for today: ' + JSON.stringify(d));
    await ev(() => { Main.autopilot = false; });
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await toMenu();
  });

  block(2);
  await t('every mode starts and plays 4 s on autopilot without errors', async () => {
    await ev(() => { Main.autopilot = true; });
    const order = await ev(() => MODE_ORDER.slice());
    ok(order.length >= 10, 'mode count ' + order.length);
    for (const m of order) {
      await ev((m) => Main.startRun(m, { instant: true }), m);
      await wait(4000);
      // a slow runner draws fewer frames in 4 s (custom reached 39.75 m on CI): the distance is given up to 12 s of wall
      // time; a run that stalls, dies or leaves play still fails (CI flake, 1.15.5)
      await page.waitForFunction(() => !Main.run || Main.state !== 'playing' || Main.run.st.s > 40, null, { timeout: 8000 }).catch(() => {});
      const s = await ev(() => ({ rate: Main.run ? +(Main.run.st.s / Math.max(Main.run.time, 1e-3) / Main.run.P.v0).toFixed(2) : 0, st: Main.state, s: Main.run && Main.run.st.s, alive: Main.run && Main.run.st.alive, mode: Main.run && Main.run.mode }));
      ok(s.mode === m && s.s > 40, `${m}: ${JSON.stringify(s)}`);
      // the run advances at least at its starting speed in game time, whatever the runner's frame rate: a sim that drops or
      // slows steps would still reach 40 m within the wall-time allowance (pass CN a-P4)
      ok(s.rate >= 0.9, `${m} advances in game time at its starting speed: ${JSON.stringify(s)}`);
      ok(s.st === 'playing' && s.alive, `${m} died on autopilot: ${JSON.stringify(s)}`);
      if (m === 'zen') await shot('10-zen');
      if (m === 'nojump') { const j = await ev(() => ({ P: Main.run.P.jump, hidden: document.getElementById('touchpad') ? document.getElementById('touchpad').classList.contains('nojump') : true })); ok(j.P === false && j.hidden, 'No-Jump disables jumping: ' + JSON.stringify(j)); }
    }
    await ev(() => { Main.autopilot = false; });
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await toMenu();
  });

  await t('time trial ends with "Time!"', async () => {
    await ev(() => { Main.autopilot = true; Save.data.settings.timeTrial = 30; Main.startRun('timetrial', { instant: true }); Main.run.time = Main.run.st.t = 28.5; }); // the run clock is the physics clock (pass AU)
    await page.waitForFunction(() => Main.state === 'over', null, { timeout: 8000 });
    ok(await ev(() => Main.run.result === 'time'), 'result');
    await ev(() => { Main.autopilot = false; }); await toMenu();
  });

  await t('daily seed is date based and stable', async () => {
    const r = await ev(() => [Modes.dailySeed(), Modes.dailySeed(), Modes.dailySeed(new Date(Date.now() + 86400000))]);
    ok(r[0] === r[1] && r[0] !== r[2], JSON.stringify(r));
    await ev(() => UI.show('modes')); await wait(100);
    const cd = await ev(() => [...document.querySelectorAll('#ui .tag')].map((x) => x.textContent).find((x) => /Next course in \d+h/.test(x)));
    ok(cd, 'daily countdown shown');
    await toMenu();
  });

  await t('?seed= URL parameter is used for the next run', async () => {
    await page.goto(url + '?seed=HELLO42');
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
    await ev(() => Main.startRun('classic', { instant: true, skipTutorial: true }));
    ok((await ev(() => Main.run.seed)) === 'HELLO42', 'seed');
    ok(!/(seed|mode|tt)=/.test(await ev(() => location.search)), 'seed-link parameters are consumed so a reload does not re-apply them (pass AL-b)');
    await toMenu();
  });

  await t('course codes: ?course= link loads Custom rules; the panel copies and loads codes', async () => {
    const code = await ev(() => CourseCode.encode({ startSpeed: 40, maxSpeed: 80, accel: 2, gravity: 1.5, jumpH: 2, width: 0.8, obstacles: 0.5, jumps: 1.5, moving: 0, seed: 'LINKED1', segments: ['bridge', 'curve'] }, 'Link test'));
    await page.goto(url + '?course=' + code);
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
    const c = await ev(() => Object.assign({}, Save.data.settings.custom));
    ok(c.startSpeed === 40 && c.seed === 'LINKED1' && c.name === 'Link test' && c.segments.join() === 'bridge,curve', JSON.stringify(c));
    ok(!(await ev(() => location.search)).includes('course='), 'the ?course= parameter is consumed so a reload does not overwrite later edits');
    await ev(() => Main.startRun('custom', { instant: true, skipTutorial: true }));
    ok((await ev(() => Main.run.seed + '|' + !!Main.run.courseKey)) === 'LINKED1|true', 'custom run uses the shared seed and has a course key');
    await toMenu();
    // the panel renders inside the Custom card and loading a bad code reports an error without changing the rules
    const r = await ev(() => { UI.show('modes'); document.querySelectorAll('details').forEach((d) => (d.open = true));
      const box = [...document.querySelectorAll('summary')].find((s) => s.textContent === 'Course code'); if (!box) return 'no panel';
      const inp = box.parentElement.querySelector('input[aria-label="Course code to load"]'); inp.value = 'PC1.!!bad';
      [...box.parentElement.querySelectorAll('button')].find((b) => b.textContent === 'Load').click();
      return Save.data.settings.custom.seed; });
    ok(r === 'LINKED1', 'bad code leaves the rules alone: ' + r);
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await ev(() => UI.show('menu'));
  });

  await t('settings: graphics presets apply live, key rebinding detects conflicts', async () => {
    for (const p of ['ultralow', 'low', 'medium', 'high', 'ultra', 'auto']) {
      const r = await ev((p) => { Save.data.settings.gfx.preset = p; Main.applySettings(); return { ok: Render.ok, g: Main.gfx && Main.gfx.dist, dq: Render.U.depthQ.value }; }, p);
      ok(r.ok && r.g > 0, p + ' ' + JSON.stringify(r));
      // refinement A1/D1: the extra lighting/shading is off on Ultra Low (its picture is unchanged) and on elsewhere
      if (p !== 'auto') ok(r.dq === (p === 'ultralow' ? 0 : 1), p + ' lighting depth switch ' + r.dq);
      await wait(150);
    }
    // regression: switching anti-aliasing recreates the WebGL context; 20 switches must not exhaust the
    // browser's context limit or leave the game frozen (Render.lost) — the 1.1 bug
    for (let i = 0; i < 20; i++) { await ev((p) => { Save.data.settings.gfx.preset = p; Main.applySettings(); }, i % 2 ? 'medium' : 'low'); await wait(40); }
    await wait(300);
    const gl = await ev(() => ({ lost: Render.lost, ok: Render.ok, canvases: document.querySelectorAll('canvas#gl').length, ctx: !Render.renderer.getContext().isContextLost() }));
    ok(!gl.lost && gl.ok && gl.ctx && gl.canvases === 1, 'context survives 20 AA switches ' + JSON.stringify(gl));
    await ev(() => { Save.data.settings.gfx.preset = 'auto'; Main.applySettings(); });
    await ev(() => UI.show('settings', { tab: 'graphics' })); await wait(100); await shot('11-settings-gfx');
    await ev(() => UI.show('settings', { tab: 'controls' })); await wait(100); await shot('12-settings-controls');
    const c = await ev(() => { const k = Save.data.settings.controls.keys; const old = k.right[0]; k.right[0] = k.left[0]; const n = Input.conflicts().size; k.right[0] = old; return n; });
    ok(c > 0, 'conflict detected');
    await toMenu();
  });

  // pass CK a-P4: the tile and obstacle shaders know the drawn distance (the edges' fog relief fades out before its end)
  await t('far track edges: the shaders get the drawn distance (pass CK a-P4)', async () => {
    const r = await page.evaluate(() => {
      const out = [];
      for (const preset of ['low', 'high']) {
        Save.data.settings.gfx.preset = preset; Main.applySettings();
        Main.startRun('classic', { instant: true, skipTutorial: true, seed: 'EDGE-FAR' }); Main.run.invincible = true;
        for (let i = 0; i < 120; i++) { if (Main.state === 'paused') Main.resume(); Main.run.st.vs = 40; Main.update(1 / 60); } out.push([Render.U.drawD.value, Render.drawDist]);
        Main.endRun('time');
      }
      Save.data.settings.gfx.preset = 'medium'; Main.applySettings(); return out;
    });
    ok(r.every(([u, d]) => u > 50 && Math.abs(u - d) <= 2.01) && r[1][0] > r[0][0], 'drawD follows the drawn distance on Low and High: ' + JSON.stringify(r));
  });
  // A2 assessment: High's bloom washed the near track out to white (tile detail lost); it now blooms coloured light and
  // screen-blends, so the track keeps its panels while edges and the trail still glow
  await t('bloom on High keeps the track readable: few clipped-white pixels, and bloom still adds glow (A2)', async () => {
    const r = await page.evaluate(async () => {
      const G = Save.data.settings.gfx, p0 = G.preset; Main.setTheme(PRESETS[0], false);
      const shot = async () => { const img = new Image(); img.src = Render.screenshot(); await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; };
      const L0 = Main.loop; Main.loop = () => requestAnimationFrame(Main.loop);
      try {
        G.preset = 'high'; Main.applySettings();
        Main.startRun('classic', { instant: true, skipTutorial: true, seed: 'BASELINE-1' }); Main.autopilot = true; Main.run.invincible = true;
        let n = 0; while (Main.run.st.s < 600 && n++ < 100000) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); }
        const on = await shot(); Render.gfx.bloom = false; const off = await shot(); Render.gfx.bloom = true;
        // the lower half of the picture (the near track)
        let clip = 0, tot = 0, lift = 0;
        for (let y = on.h >> 1; y < on.h; y += 2) for (let x = 0; x < on.w; x += 2) { const o = (y * on.w + x) * 4; tot++;
          if (on.d[o] > 248 && on.d[o + 1] > 248 && on.d[o + 2] > 248) clip++; }
        for (let o = 0; o < on.d.length; o += 16) lift += Math.max(0, on.d[o] + on.d[o + 1] + on.d[o + 2] - off.d[o] - off.d[o + 1] - off.d[o + 2]);
        return { clip: +(clip / tot).toFixed(3), lift: Math.round(lift / (on.d.length / 16)) };
      } finally { Main.loop = L0; Main.autopilot = false; Main.endRun('time'); G.preset = p0; Main.applySettings(); }
    });
    ok(r.clip < 0.05, 'under 5 % of the near track clipped to white on High: ' + JSON.stringify(r));
    ok(r.lift >= 3, 'bloom still brightens the picture on average: ' + JSON.stringify(r));
  });
  await t('lighting depth: the ball light follows the ball and goes out with it (refinement A1)', async () => {
    const r = await ev(() => {
      Save.data.settings.gfx.preset = 'medium'; Main.applySettings(); Save.data.settings.tutorialDone = true;
      Main.startRun('classic', { instant: true, seed: 'LIGHT-1' }); Main.run.invincible = true; Main.autopilot = true;
      for (let i = 0; i < 90; i++) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); }
      const U = Render.U, bp = Render.S.group.position;
      const on = { amt: U.lightAmt.value, d: U.ballP.value.distanceTo(bp), col: U.cBallL.value.getHexString(), glow: Render.colors.ballGlow.replace('#', '').toLowerCase() };
      Main.autopilot = false;
      Save.data.settings.gfx.preset = 'ultralow'; Main.applySettings(); Main.update(1 / 60);
      const off = U.lightAmt.value;
      Save.data.settings.gfx.preset = 'medium'; Main.applySettings();
      return { on, off };
    });
    ok(r.on.amt > 0 && r.on.d < 1e-6, 'ball light on and at the ball ' + JSON.stringify(r.on));
    ok(r.on.col === r.on.glow, 'ball light uses the ball glow colour ' + JSON.stringify(r.on));
    ok(r.off === 0, 'no ball light on Ultra Low: ' + r.off);
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await toMenu();
  });

  await t('pickups: one effect per shard, chains climb, rings clear on restart (refinement C1)', async () => {
    const r = await ev(() => {
      Save.data.settings.gfx.preset = 'medium'; Main.applySettings(); Save.data.settings.tutorialDone = true;
      const pops = []; const pop0 = UI.pop; UI.pop = (t) => { pops.push(String(t)); return pop0.call(UI, t); };
      const snd = []; const play0 = Sound.play; Sound.play = (n, x) => { if (n === 'shard') snd.push(x); return play0.call(Sound, n, x); };
      let items = 0; const pr0 = Main.present; Main.present = (run, it) => { if (it[0] === 'shard') items++; return pr0.call(Main, run, it); };
      let rings = 0; const ring0 = Render.ring; Render.ring = (...a) => { rings++; return ring0.apply(Render, a); };
      const fx0 = Main.shardFx || 0;
      Main.startRun('classic', { instant: true, seed: 'SHARDS-1' }); Main.run.invincible = true; Main.autopilot = true;
      let seenRing = false;
      for (let i = 0; i < 60 * 90 && items < 6; i++) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); if (Render.rings.some((x) => x.t >= 0)) seenRing = true; }
      const shards = Main.run.shards || 0;
      UI.pop = pop0; Sound.play = play0; Main.present = pr0; Render.ring = ring0; Main.autopilot = false; // later tests steer by hand
      const out = { items, fx: (Main.shardFx || 0) - fx0, pops: pops.filter((t) => t.startsWith('Shard')).length, snd: snd.length, chain: Math.max(0, ...snd), rings, seenRing, shards };
      Render.ring(0, 0, 0, '#ffffff');
      Main.startRun('classic', { instant: true, seed: 'SHARDS-1' });
      out.cleared = Render.rings.every((x) => x.t < 0 && !x.mesh.visible);
      // pass BY P3-4: a checkpoint restore ends the shard chain like the combo
      const cp0 = Save.data.settings.practice.checkpoints; Save.data.settings.practice.checkpoints = true;
      Main.startRun('practice', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60);
      Main.run.cps.push({ s: Main.run.st.s + 4, x: 0, h: 0.8, vs: 20, t: 0 });
      Main.run.shardChain = 3; Main.run.shardAt = Main.run.time;
      Main.restartCheckpoint(); out.cp = [Main.run.shardChain, Main.run.shardAt];
      Save.data.settings.practice.checkpoints = cp0;
      return out;
    });
    ok(r.items >= 3 && r.items === r.shards, 'the run took shards, one presentation item each: ' + JSON.stringify(r));
    ok(r.fx === r.items && r.pops === r.items && r.snd === r.items && r.rings === r.items, 'exactly one effect, pop-up and sound per shard ' + JSON.stringify(r));
    ok(r.seenRing, 'a pickup ring was drawn');
    ok(r.cleared, 'a new run starts with no rings');
    ok(r.cp[0] === 0 && r.cp[1] === null, 'a checkpoint restore ends the shard chain ' + JSON.stringify(r.cp));
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await toMenu();
  });

  await t('warning diamonds on screen: two-tone reads at least as well as the flat theme colour (pass CA a-1)', async () => {
    // the theme and Practice setup are put back afterwards: later tests started from Whiteout (pass CK a-P4)
    await page.evaluate(() => { window.__dia0 = { theme: Main.theme, practice: JSON.stringify(Save.data.settings.practice), preset: Save.data.settings.gfx.preset }; });
    for (const [theme, seg] of [['prism', 'slalom'], ['lavender-dusk', 'hurdles'], ['whiteout', 'hurdles']]) {
      const r = await page.evaluate(async ([theme, seg]) => {
        Save.data.settings.gfx.preset = 'medium'; Main.applySettings(); Main.setTheme(PRESET_BY_ID[theme], false);
        Object.assign(Save.data.settings.practice, { segments: [seg], startSpeed: 30, accel: 0, checkpoints: false, invincible: true });
        // stepped, not timed: the shots were taken after 600 ms of real time each, so where they fell (and the run between
        // the two pictures of a shot) depended on the machine's speed; this failed once alone (whiteout 8.02 vs 9.87)
        const L0 = Main.loop; Main.loop = () => requestAnimationFrame(Main.loop); // the page's own frames stop
        const rnd0 = Math.random; let sd = 777; Math.random = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
        Main.startRun('practice', { instant: true, skipTutorial: true, seed: 'DIAMONDS-' + theme }); Main.autopilot = true;
        const wait = () => { for (let k = 0; k < 36; k++) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); } };
        const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const con = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const mat = Render.T.warns.material, two = mat.fragmentShader, flat = two.replace('vL.x * vL.y * vL.z > 0.0', 'true');
        const acc = { two: [], flat: [] };
        try {
        for (let shot = 0; shot < 6; shot++) {
          wait();
          const st = Main.run.st, O = Render.origin, cam = Render.camera, cv = Render.canvas, pts = [];
          for (let i = Math.floor(st.s / 2) + 4; i < Math.floor((st.s + 45) / 2); i++) { const row = Track.row(i); if (!row) continue;
            for (const o of row.obs) { if (o.hit) continue; const w = Track.world(row.s0 + o.so, Physics._obsX(o, st.t), o.hb + o.ht + 0.65, [0, 0, 0]);
              const v = new THREE.Vector3(w[0] - O[0], w[1] - O[1], w[2] - O[2]).project(cam); if (Math.abs(v.x) > 0.9 || Math.abs(v.y) > 0.9 || v.z > 1) continue;
              pts.push([(v.x + 1) / 2 * cv.width, (1 - v.y) / 2 * cv.height, Math.hypot(w[0] - O[0] - cam.position.x, w[1] - O[1] - cam.position.y, w[2] - O[2] - cam.position.z)]); } }
          for (const key of ['two', 'flat']) {
            mat.fragmentShader = key === 'two' ? two : flat; mat.needsUpdate = true;
            const img = new Image(); img.src = Render.screenshot(); await img.decode();
            const c2 = document.createElement('canvas'); c2.width = img.width; c2.height = img.height; const g = c2.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
            const D = g.getImageData(0, 0, c2.width, c2.height).data; // one read per picture (no console warning about repeated reads)
            const px = (xx, yy) => { const o = (Math.min(c2.height - 1, Math.max(0, Math.round(yy))) * c2.width + Math.min(c2.width - 1, Math.max(0, Math.round(xx)))) * 4; return lum(D[o], D[o + 1], D[o + 2]); };
            for (const [x, y, d] of pts) {
              const rpx = 0.22 * cv.height / (2 * Math.tan(cam.fov * Math.PI / 360) * d), off = Math.max(8, rpx * 3), rr = Math.max(1, Math.floor(rpx * 0.6));
              const bg = (px(x - off, y) + px(x + off, y)) / 2; let best = 0;
              for (let k = -rr; k <= rr; k++) best = Math.max(best, con(px(x + k, y), bg), con(px(x, y + k), bg));
              acc[key].push(best);
            }
          }
          mat.fragmentShader = two; mat.needsUpdate = true;
        }
        } finally { Main.loop = L0; Math.random = rnd0; }
        Main.autopilot = false; Main.quitToMenu();
        const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
        return { n: acc.two.length, two: med(acc.two), flat: med(acc.flat), lo2: acc.two.filter((v) => v < 1.5).length, loF: acc.flat.filter((v) => v < 1.5).length };
      }, [theme, seg]);
      ok(r.n >= 8 && r.two >= r.flat * 0.85 && r.two >= 2 && r.lo2 <= r.loF + 1, `${theme}/${seg}: two-tone median ${r.two.toFixed(2)} vs flat ${r.flat.toFixed(2)}, under 1.5:1 ${r.lo2} vs ${r.loF} (n ${r.n})`);
    }
    await page.evaluate(() => { const o = window.__dia0; Main.setTheme(o.theme, false); Save.data.settings.practice = JSON.parse(o.practice); Save.data.settings.gfx.preset = o.preset; Main.applySettings(); delete window.__dia0; });
  });
  // refinement B2 (+ pass CB a-P3-1/P3-2/P4-1): one seeded run per test, each within the time limit
  const midRun = (seed, preset, mode) => page.evaluate(([seed, preset, mode]) => {
    const rowsKey = (n) => { const o = []; for (let i = Track.base; i < Track.base + n; i++) { const r = Track.row(i); if (r) o.push(r.tiles.map((t) => [t.x0, t.x1, t.h0, t.h1, t.kind].map((v) => +(+v).toFixed(3)).join(',')).join(';') + '|' + r.obs.length); } return o.join('/'); };
    Save.data.settings.gfx.preset = preset; Main.applySettings(); Render.midPops = 0;
    Main.startRun(mode, { instant: true, skipTutorial: true, seed }); Main.autopilot = true; Main.cdT = -1e6; if (Main.run) Main.run.invincible = true;
    Track.ensure((Track.base + 300) * ROW); // the same 300 rows with towers on or off (more track exists at the start while they are on)
    const course = rowsKey(300);
    const M = Render.mid, a = M.instanceMatrix.array, O = Render.origin, c = [0, 0, 0], seen = [];
    let near = 1e9, above = -1e9, n = 0, frames = 0;
    for (let f = 0; f < 30 * 20 && Main.run && Main.run.st.alive; f++) {
      Main.paused = false; Main.update(1 / 30); if (f % 30) continue; frames++;
      const pts = [];
      for (let i = Track.base; i < Track.base + Track.rows.length; i++) { const row = Track.row(i); if (!row) continue;
        for (const tl of row.tiles) for (const tx of [tl.x0, tl.x1]) { Track.world(row.s0 + ROW / 2, tx, Math.max(tl.h0, tl.h1), c); pts.push(c[0], c[1], c[2]); } }
      for (let k = 0; k < M.count; k++) {
        const o = k * 16, x = a[o + 12] + O[0], yTop = a[o + 13] + a[o + 5] + O[1], z = a[o + 14] + O[2], w = Math.hypot(a[o], a[o + 2]), d = Math.hypot(a[o + 8], a[o + 10]);
        const rho = Math.hypot(w, d) * 0.5 * 1.45; n++;
        if (f % 150 === 0) seen.push([Math.round(x), Math.round(z)].join(','));
        for (let q = 0; q < pts.length; q += 3) { const hd = Math.hypot(pts[q] - x, pts[q + 2] - z) - rho; if (hd < near) near = hd; if (hd < 20 && yTop - pts[q + 1] > above) above = yTop - pts[q + 1]; }
      }
    }
    const dist = Main.run ? Main.run.st.s : 0, ul = Render.mid.visible ? Render.mid.count : 0; Main.autopilot = false; Main.quitToMenu();
    Save.data.settings.gfx.preset = 'medium'; Main.applySettings();
    return { near, above, n, frames, seen: seen.join(' '), dist, pops: Render.midPops, course, ul };
  }, [seed, preset, mode]);
  const midOk = (k, x) => {
    ok(x.n > x.frames * 3, `${k}: towers are drawn (${x.n} over ${x.frames} samples, ${Math.round(x.dist)} m)`);
    ok(x.near >= 12, `${k}: a tower comes within ${x.near.toFixed(1)} m of the track's edge`);
    ok(x.above <= 0, `${k}: a tower near the track rises ${x.above.toFixed(1)} m above it`);
    ok(x.pops === 0, `${k}: ${x.pops} tower(s) changed or vanished after being drawn`);
  };
  let midA = null;
  await t('mid-ground towers (Medium, Classic): clear of the track, below it, never vanishing in view (refinement B2)', async () => { midA = await midRun('B2-TEST-1', 'medium', 'classic'); midOk('Medium', midA); });
  // pass CC a-1/a-2, CD a-P3-1: no tower pops in. Each tower's visible fraction (1 − max(fog, 1 − fade)) may rise by at
  // most 15 % from one 1/30 s frame to the next, also when it first appears: after a countdown ("Go!" showed towers
  // 90–120 m ahead at once), at the far end of the drawn track on curves, and when the Automatic quality tier climbs
  // from Ultra Low (no towers) mid-run (towers 24–80 m away appeared at once)
  await t('mid-ground towers never pop in: countdown start, end of the drawn track, quality tier climb, hidden and shown again, a pause (pass CC a-1/a-2, CD a-P3-1, CE a-1, CF a-F1)', async () => {
    const r = await page.evaluate(() => {
      const out = [];
      for (const [preset, seed, climb, flip, hold] of [['medium', 'CC-POP-1', false, true, false], ['ultra', 'CC-POP-2', false, false, true], ['auto', 'CC-POP-3', true, false, false]]) {
        const S = Save.data.settings; S.gfx.preset = preset; if (climb) Main.autoTier = 3; Main.applySettings();
        Main.startRun('classic', { skipTutorial: true, seed }); Main.autopilot = true; if (Main.run) Main.run.invincible = true;
        const M = Render.mid, a = M.instanceMatrix.array, W = M.geometry.attributes.iData, prev = new Map();
        const fog = (d) => { const D = Render.U.fogD.value; return Math.min(1, (1 - Math.exp(-D * D * d * d)) * 1.1 + 0.1); };
        let jump = 0, n = 0, cd = 0, at = '';
        for (let f = 0; f < 30 * 25 && Main.run && Main.run.st.alive; f++) {
          if (climb && f === 30 * 8) { Main.autoTier = 2; Render.autoScale = 0.85; Main.applySettings(); } // as Main.measure climbs
          if (flip && f === 30 * 10) { S.gfx.preset = 'ultralow'; Main.applySettings(); } // towers hidden for a second, then shown again (pass CE a-1)
          if (flip && f === 30 * 11) { S.gfx.preset = preset; Main.applySettings(); }
          // paused for 5 s just after the start, while the first towers fade in; the frozen picture is not redrawn (pass CF a-F1)
          if (hold && f === 5) { Main.pause(); for (let k = 0; k < 150; k++) Main.update(1 / 30); Main.resume(); }
          Main.paused = false; if (Main.state === 'paused') Main.resume();
          Main.update(1 / 30); if (Main.state === 'countdown') cd++;
          const O = Render.origin, cam = Render.camera.position, now = new Map();
          for (let k = 0; k < M.count; k++) {
            const o = k * 16, x = a[o + 12] + O[0], y = a[o + 13] + a[o + 5] + O[1], z = a[o + 14] + O[2], key = Math.round(x) + ',' + Math.round(z);
            const rr = Math.max(Math.hypot(a[o], a[o + 2]), Math.hypot(a[o + 8], a[o + 10])) / 2;
            const vis = 1 - Math.max(fog(Math.max(0, Math.hypot(x - cam.x - O[0], y - cam.y - O[1], z - cam.z - O[2]) - rr)), 1 - W.getW(k));
            now.set(key, vis); if (!prev.has(key)) n++;
            const d = vis - (prev.get(key) || 0); if (f >= 2 && d > jump) { jump = d; at = `frame ${f}, ${Main.state}`; } // the first frames are behind the start screen
          }
          prev.clear(); for (const [k, v] of now) prev.set(k, v);
        }
        Main.autopilot = false; Main.quitToMenu(); out.push({ preset, jump, at, n, cd });
      }
      Save.data.settings.gfx.preset = 'medium'; Main.resetAutoTier(); Main.applySettings();
      return out;
    });
    for (const x of r) {
      ok(x.cd > 10 && x.n > 20, `${x.preset}: ran through the countdown (${x.cd} frames) and saw ${x.n} towers appear`);
      ok(x.jump <= 0.15, `${x.preset}: no tower becomes more than 15 % more visible in one frame (worst ${(x.jump * 100).toFixed(0)} %, ${x.at})`);
    }
  });
  // pass CG a-F1/a-F2: an instant start shows the towers in range on its first frame (they faded in 30 m away over the
  // first 0.6 s); ambient motes move with an origin rebase (all of them vanished for 4-5 frames every 400 m)
  await t('instant start shows towers at once; ambient motes survive an origin rebase (pass CG a-F1/a-F2)', async () => {
    const r = await ev(() => {
      const S = Save.data.settings; S.gfx.preset = 'high'; S.tutorialDone = true; Main.applySettings();
      const tw = () => { const W = Render.mid.geometry.attributes.iData.array, n = Render.mid.count; let a = 0; for (let i = 0; i < n; i++) a += W[i * 4 + 3]; return { n, vis: +a.toFixed(1) }; };
      Main.startRun('classic', { instant: true, seed: 'CG-F1' }); Main.run.invincible = true; Main.autopilot = true;
      Main.update(1 / 30); const first = tw();
      for (let i = 0; i < 45; i++) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 30); }
      const later = tw();
      Main.startRun('zen', { instant: true, seed: 'CG-F2' }); Main.run.invincible = true; Main.autopilot = true;
      const O = Render.origin, o0 = O.join(); let rebases = 0, last = o0, minNear = 1e9, zeroRun = 0, worstRun = 0;
      for (let f = 0; f < 1500; f++) {
        if (Main.state === 'paused') Main.resume(); Main.update(1 / 30);
        if (O.join() !== last) { rebases++; last = O.join(); }
        const mp = Render.motesP, c = Render.camera.position; let n = 0;
        for (let i = 0; i < mp.length; i += 3) if (Math.hypot(mp[i] - c.x, mp[i + 1] - c.y, mp[i + 2] - c.z) < 25) n++;
        if (f > 60) { minNear = Math.min(minNear, n); zeroRun = n ? 0 : zeroRun + 1; worstRun = Math.max(worstRun, zeroRun); }
      }
      // then a jump of the camera: back to the menu demo, far from the run (pass CH a-F1: empty for 5+ frames, then all at once)
      Main.quitToMenu ? Main.quitToMenu() : Main.endRun('time'); UI.show('menu');
      let jumpRun = 0, jumpWorst = 0;
      for (let f = 0; f < 20; f++) { Main.update(1 / 30); const mp = Render.motesP, c = Render.camera.position; let n = 0;
        for (let i = 0; i < mp.length; i += 3) if (Math.hypot(mp[i] - c.x, mp[i + 1] - c.y, mp[i + 2] - c.z) < 25) n++;
        jumpRun = n ? 0 : jumpRun + 1; jumpWorst = Math.max(jumpWorst, jumpRun); }
      S.gfx.preset = 'medium'; Main.applySettings();
      return { first, later, rebases, minNear, worstRun, jumpWorst, motes: Render.motesP.length / 3 };
    });
    ok(r.later.n > 0 && r.first.n >= r.later.n * 0.7 && r.first.vis >= r.later.vis * 0.6, 'towers on the first frame of an instant start: ' + JSON.stringify([r.first, r.later]));
    ok(r.rebases >= 1 && r.worstRun === 0 && r.minNear > 5, 'motes near the camera through ' + r.rebases + ' rebases: ' + JSON.stringify(r));
    ok(r.jumpWorst <= 1, 'motes near the camera right after it jumps back to the menu: ' + JSON.stringify(r));
  });
  // refinement D1: moving platforms show chevrons pointing the way they slide (presentation only; replay and score
  // goldens are unchanged). The drawn data carries each platform's real direction, reduced motion stops the scroll,
  // and the chevrons change what is on screen
  await t('moving platforms: chevrons point the way each one slides; still with reduced motion (refinement D1)', async () => {
    const r = await ev(() => {
      const S = Save.data.settings; S.gfx.preset = 'medium'; S.tutorialDone = true; Main.applySettings();
      Main.startRun('classic', { instant: true, seed: 'MOV-1' }); Main.run.invincible = true; Main.autopilot = true; Track._forceSeg = 'moving';
      for (let i = 0; i < 3000; i++) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); if (i % 600 === 599) Track._forceSeg = 'moving';
        const row = Track.row(Math.floor(Main.run.st.s / ROW) + 2); if (i > 300 && row && row.tiles.some((t) => t.mv)) break; }
      const T = Render.T.tiles, A = T.geometry.attributes.iData.array, time = Main.run.time;
      // the direction the chevrons point matches Track.tileVel for every moving tile ahead, at many times
      let wrong = 0, checked = 0; const i0 = Math.floor(Main.run.st.s / ROW) - 5;
      for (let i = i0; i < i0 + 80; i++) { const row = Track.row(i); if (row) for (const t of row.tiles) if (t.mv) for (let k = 0; k < 40; k++) {
        const tt = time + k * 0.137, v = Track.tileVel(t, tt), kd = Render.tileKind(t, tt); checked++; if (Math.abs(v) > 1e-3 && Math.sign(kd - 4) !== Math.sign(v)) wrong++; if (Math.abs(kd - 4) > 0.4001) wrong++; } }
      const kinds = []; for (let i = 0; i < T.count; i++) { const k = A[i * 4 + 2]; if (k > 3.5 && k < 4.5) kinds.push(k - 4); }
      const n = kinds.length;
      const R = Render.renderer, pr = R.getPixelRatio(), w = Math.round(Render.W * pr), h = Math.round(Render.H * pr);
      const RT = new THREE.WebGLRenderTarget(w, h), px = () => { const a = new Uint8Array(w * h * 4); R.setRenderTarget(RT); R.render(Render.scene, Render.camera); R.readRenderTargetPixels(RT, 0, 0, w, h, a); R.setRenderTarget(null); return a; };
      const on = px(), save = A.slice(); for (let i = 0; i < T.count; i++) { const k = A[i * 4 + 2]; if (k > 3.5 && k < 4.5) A[i * 4 + 2] = 4; } T.geometry.attributes.iData.needsUpdate = true;
      const off = px(); A.set(save); T.geometry.attributes.iData.needsUpdate = true; RT.dispose();
      let diff = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) diff++;
      // which way the tips face (pass CJ a-F1: they trailed the motion): one moving tile seen from above, screen up =
      // forward, screen right = +x; chevron pixels only (with minus without); a row 0.5 m off the tile's middle is
      // shifted against the motion relative to the middle row when the tip leads
      const tip = (() => {
        const row = (() => { for (let i = Math.floor(Main.run.st.s / ROW); i < Math.floor(Main.run.st.s / ROW) + 40; i++) { const r = Track.row(i); if (r && r.tiles.some((t) => t.mv)) return r; } return null; })();
        if (!row) return null;
        const tl = row.tiles.find((t) => t.mv); let tt = Main.run.time; for (let k = 0; k < 400 && Math.abs(Track.tileVel(tl, tt)) < 0.8 * tl.mv * tl.mf; k++) tt += 0.01;
        const v = Track.tileVel(tl, tt), cam = Render.camera, O = Render.origin, W = [0, 0, 0], B = new Array(9).fill(0), keep = [cam.position.clone(), cam.quaternion.clone(), cam.fov, cam.aspect];
        Track.world(row.s0 + ROW / 2, Track.tileX(tl, tt) + (tl.x0 + tl.x1) / 2, 0, W, B);
        Render.updateTrack(row.s0 - 10, row.s0 + 40, tt);
        const N = 400, RT = new THREE.WebGLRenderTarget(N, N), vis = [Render.S.group.visible, Render.S.glow.visible];
        Render.S.group.visible = false; Render.S.glow.visible = false;
        cam.position.set(W[0] - O[0] + B[6] * 6, W[1] - O[1] + B[7] * 6, W[2] - O[2] + B[8] * 6); cam.up.set(B[0], B[1], B[2]);
        cam.lookAt(W[0] - O[0], W[1] - O[1], W[2] - O[2]); cam.fov = 40; cam.aspect = 1; cam.updateProjectionMatrix();
        const grab = () => { const a = new Uint8Array(N * N * 4); R.setRenderTarget(RT); R.render(Render.scene, cam); R.readRenderTargetPixels(RT, 0, 0, N, N, a); R.setRenderTarget(null); return a; };
        const A2 = T.geometry.attributes.iData.array, on2 = grab(), sv = A2.slice(); for (let i = 0; i < T.count; i++) { const k = A2[i * 4 + 2]; if (k > 3.5 && k < 4.5) A2[i * 4 + 2] = 4; }
        T.geometry.attributes.iData.needsUpdate = true; const off2 = grab(); A2.set(sv); T.geometry.attributes.iData.needsUpdate = true; RT.dispose();
        cam.up.set(0, 1, 0); cam.position.copy(keep[0]); cam.quaternion.copy(keep[1]); cam.fov = keep[2]; cam.aspect = keep[3]; cam.updateProjectionMatrix();
        Render.S.group.visible = vis[0]; Render.S.glow.visible = vis[1];
        const mpp = 2 * 6 * Math.tan(20 * Math.PI / 180) / N, dy = Math.round(0.5 / mpp); // metres per pixel at the tile; 0.5 m in pixels
        const line = (y) => { const o = []; for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; o.push(Math.abs(on2[i] - off2[i]) + Math.abs(on2[i + 1] - off2[i + 1]) + Math.abs(on2[i + 2] - off2[i + 2])); } return o; };
        const mid = line(N / 2), side = line(N / 2 + dy);
        let best = 0, bs = 0; for (let s = -40; s <= 40; s++) { let c = 0; for (let x = 50; x < N - 50; x++) c += mid[x] * side[x + s]; if (c > best) { best = c; bs = s; } }
        return { v: +v.toFixed(2), shift: bs, expect: Math.round(0.4 / mpp), energy: mid.reduce((a, b) => a + b, 0) };
      })();
      S.gfx.reducedMotion = true; Main.applySettings(); Main.update(1 / 60); const rm = Render.U.mvScroll.value;
      S.gfx.reducedMotion = false; Main.applySettings(); Main.update(1 / 60); const norm = Render.U.mvScroll.value;
      Main.endRun('time');
      return { n, kinds: kinds.slice(0, 8).map((x) => +x.toFixed(2)), checked, wrong, diff, px: w * h, rm, norm, tip };
    });
    ok(r.n >= 3 && r.kinds.some((k) => Math.abs(k) > 0.05) && r.checked > 100 && r.wrong === 0, 'moving tiles drawn with the direction they slide: ' + JSON.stringify(r));
    ok(r.diff > 200, 'the chevrons change what is on screen: ' + r.diff + ' of ' + r.px + ' pixels');
    ok(r.rm === 0 && r.norm === 1, 'chevrons hold still with reduced motion: ' + JSON.stringify([r.rm, r.norm]));
    ok(r.tip && r.tip.energy > 0 && r.tip.shift !== 0 && Math.sign(r.tip.shift) === -Math.sign(r.tip.v), 'the chevron tips lead the motion (seen from above): ' + JSON.stringify(r.tip));
  });
  await t('mid-ground towers (Ultra draw distance, Precision; High, Hardcore) (refinement B2, pass CB a-P3)', async () => { midOk('Ultra/Precision', await midRun('B2-TEST-3', 'ultra', 'precision')); midOk('High/Hardcore', await midRun('B2-TEST-2', 'high', 'hardcore')); });
  await t('mid-ground towers: same per seed, seeded per course, off on Ultra Low, course unchanged by them (refinement B2, pass CB a-P4-1)', async () => {
    const A = midA || await midRun('B2-TEST-1', 'medium', 'classic'), B = await midRun('B2-TEST-1', 'medium', 'classic'), E = await midRun('B2-TEST-1', 'ultralow', 'classic'); // (A by itself where that test did not run)
    ok(A.seen === B.seen && B.seen.length > 0, 'the same seed places the same towers');
    ok(E.ul === 0 && E.n === 0, 'no towers on Ultra Low: ' + E.n);
    ok(A.course === E.course && E.course.length > 1000, 'the course is the same with towers on (Medium) and off (Ultra Low)');
    const first = (seed) => page.evaluate((seed) => { Main.startRun('classic', { instant: true, skipTutorial: true, seed }); const o = []; for (let i = 0; i < 60; i++) { const r = Track.row(i); if (r) for (const p of Render._midPlan(i, r)) o.push(Math.round(p.x)); } Main.quitToMenu(); return o.join(','); }, seed);
    ok((await first('B2-OPEN-1')) !== (await first('B2-OPEN-2')), 'different seeds open with different towers');
  });
  await t('speed streaks start above the eye line or far to the side, never over the track ahead (pass BZ a-1)', async () => {
    const bad = await page.evaluate(() => { const q = [0, 0, 0]; let n = 0; for (let i = 0; i < 4000; i++) { Render._streakSpawn(q, i % 2 === 0); if (!(q[1] >= 1.5 || Math.abs(q[0]) >= 14) || q[2] > -2) n++; } return n; });
    ok(bad === 0, bad + ' of 4000 streaks start over the track');
  });
  // streaks were GL lines, one device pixel wide at any pixel ratio, so a 2x phone screen showed them half as thick
  // and faint; they are ribbons of a fixed CSS width now. Measured as the streaks' added light per CSS pixel area at
  // twice the pixel ratio (Render.autoScale doubles it in this page) against the normal ratio (fails on 764d7b4: 0.64)
  await t('speed streaks are as visible on a high-density screen as on a normal one (backlog: streak visibility)', async () => {
    const r = await ev(() => {
      const G = Save.data.settings.gfx; Save.data.settings.tutorialDone = true; G.preset = 'medium'; Main.applySettings();
      const a0 = Render.autoScale, out = {};
      // pixel ratios 0.6 (a 1x screen on Low), 1 and 2 (whatever the preset's own scale)
      const base = Render.renderer.getPixelRatio();
      // one frozen set of streaks drawn at every pixel ratio: re-running the game per ratio drew a different random set
      // (0.71 and 0.79 once each; a fixed random sequence was not enough on the CI runner), so the ratio is now the only
      // difference: the game is stepped once, then each ratio only refreshes the streaks' width uniforms (dt 0)
      Main.startRun('classic', { instant: true, seed: 'STREAK-W' }); Main.run.invincible = true;
      for (let i = 0; i < 90; i++) { if (Main.state === 'paused') Main.resume(); Main.run.st.vs = 78; Main.update(1 / 60); }
      for (const k of [0.6, 1, 2]) {
        Render.autoScale = a0 * k / base; Render.resize(); Render._updStreaks(Main.run.st, Render.gfx, 0);
        const R = Render.renderer, pr = R.getPixelRatio(), w = Math.round(Render.W * pr), h = Math.round(Render.H * pr);
        const T = new THREE.WebGLRenderTarget(w, h), px = () => { const a = new Uint8Array(w * h * 4); R.setRenderTarget(T); R.render(Render.scene, Render.camera); R.readRenderTargetPixels(T, 0, 0, w, h, a); R.setRenderTarget(null); return a; };
        const on = px(); Render.streaks.mesh.visible = false; const off = px(); Render.streaks.mesh.visible = true; T.dispose();
        let sum = 0; for (let i = 0; i < on.length; i += 4) sum += Math.max(0, on[i] + on[i + 1] + on[i + 2] - off[i] - off[i + 1] - off[i + 2]);
        out[k] = { pr, light: Math.round(sum / (pr * pr)) };
      }
      Render.autoScale = a0; Render.resize(); Main.endRun('time');
      out.ratio = +(out[2].light / Math.max(1, out[1].light)).toFixed(2); out.low = +(out[0.6].light / Math.max(1, out[1].light)).toFixed(2); return out;
    });
    ok(r[1].light > 1000, 'streaks drawn at the normal pixel ratio ' + JSON.stringify(r));
    ok(r.ratio >= 0.85 && r.ratio <= 1.6, 'streak light per CSS pixel area at 2x vs 1x pixel ratio: ' + JSON.stringify(r));
    // and no fainter at a low pixel ratio (1x screen on Low: pass CH a-F2; 0.65 of the normal light without the floor)
    ok(r.low >= 0.85, 'streak light at pixel ratio 0.6 vs 1: ' + JSON.stringify(r));
  });
  await t('speed streaks: only at high speed, never with reduced motion or on Ultra Low (refinement C2)', async () => {
    const r = await ev(() => {
      const G = Save.data.settings.gfx; Save.data.settings.tutorialDone = true;
      const run = (preset, rm, vs) => { G.preset = preset; G.reducedMotion = rm; Main.applySettings();
        Main.startRun('classic', { instant: true, seed: 'STREAK-1' }); Main.run.invincible = true;
        for (let i = 0; i < 90; i++) { if (Main.state === 'paused') Main.resume(); Main.run.st.vs = vs; Main.update(1 / 60); }
        return { vis: Render.streaks.mesh.visible, amt: +Render.streaks.amt.toFixed(2) }; };
      const out = { slow: run('medium', false, 30), fast: run('medium', false, 78), rm: run('medium', true, 78), ul: run('ultralow', false, 78) };
      // pass BY P3-1/P3-2: a run that ends alive keeps a still picture; a new run starts without streaks
      run('medium', false, 78); Main.endRun('time');
      for (let i = 0; i < 60; i++) Main.update(1 / 60);
      out.over = { state: Main.state, vis: Render.streaks.mesh.visible, amt: +Render.streaks.amt.toFixed(2) };
      run('medium', false, 78); Main.startRun('classic', { instant: true, seed: 'STREAK-2' }); Main.update(1 / 60);
      out.restart = { vis: Render.streaks.mesh.visible, amt: Render.streaks.amt };
      G.reducedMotion = false; G.preset = 'medium'; Main.applySettings();
      return out;
    });
    ok(!r.slow.vis && r.fast.vis && r.fast.amt > 0.5, 'streaks off when slow, on when fast ' + JSON.stringify(r));
    ok(!r.rm.vis && !r.ul.vis, 'no streaks with reduced motion or on Ultra Low ' + JSON.stringify(r));
    ok(r.over.state === 'over' && !r.over.vis && r.over.amt < 0.05, 'no streaks behind the results of a run that ended alive ' + JSON.stringify(r.over));
    ok(!r.restart.vis && r.restart.amt < 0.05, 'a new run starts without streaks ' + JSON.stringify(r.restart));
    ok(!errors.length, errors.slice(0, 3).join(' | '));
    await toMenu();
  });

  await t('controls: a remapped key steers, restoring defaults works', async () => {
    await ev(() => { Save.data.settings.controls.keys.right = ['KeyL']; Input.cfg = Save.data.settings.controls; Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true }); Main.run.invincible = true; });
    // hold each key for an amount of *game* time, not wall-clock time: on slow CI runners the first frames
    // after the preset test's renderer rebuilds compile shaders and can outlast a short wall-clock hold
    const gameTime = (t) => page.waitForFunction((t) => Main.run && Main.run.time >= t, t, { timeout: 20000 }).catch(() => {});
    const holdFor = async (key, sec) => { await page.keyboard.down(key); const t = await ev(() => Main.run.time); await gameTime(t + sec); await page.keyboard.up(key); };
    await gameTime((await ev(() => Main.run.time)) + 0.15);
    const x0 = await ev(() => Main.run.st.x);
    await holdFor('KeyD', 0.2);
    const x1 = await ev(() => Main.run.st.x);
    await holdFor('KeyL', 0.3);
    const x2 = await ev(() => Main.run.st.x);
    ok(Math.abs(x1 - x0) < 0.15, `old key still steers ${x0}->${x1}`); ok(x2 > x1 + 0.2, `new key ${x1}->${x2} ` + JSON.stringify(await ev(() => ({ st: Main.state, f: Main.frameNo, s: Main.run.st.s, steer: Main.run.steerS, vis: document.visibilityState, focus: document.hasFocus(), cap: Input.capturing }))));
    await toMenu();
    await ev(() => UI.show('settings', { tab: 'controls' })); await wait(100);
    await clickText('Restore defaults');
    ok(await ev(() => Save.data.settings.controls.keys.right.includes('KeyD')), 'defaults restored');
    await toMenu();
  });

  await t('audio: mute key and volume settings reach the audio graph', async () => {
    await page.mouse.click(5, 5); // a user gesture unlocks Web Audio
    const r0 = await ev(() => { Sound.init(); return { ok: Sound.ok, muted: Save.data.settings.audio.muted }; });
    ok(r0.ok, 'audio context');
    // the gain glides on the audio clock, which can lag right after a long test held the page (CI-style load): wait for it
    const glide = (want) => page.waitForFunction((w) => Math.abs(Sound.master.gain.value - w) < 0.05, want, { timeout: 5000 }).catch(() => {});
    await page.keyboard.press('KeyM'); await wait(300);
    if (await ev(() => Save.data.settings.audio.muted)) await glide(0);
    const g1 = await ev(() => ({ muted: Save.data.settings.audio.muted, gain: Sound.master.gain.value, state: Sound.ctx.state }));
    ok(g1.muted !== r0.muted, 'M toggles mute');
    if (g1.muted) ok(g1.gain < 0.05, 'muted gain ' + g1.gain + ' (audio ' + g1.state + ')');
    await page.keyboard.press('KeyM'); await wait(300);
    await ev(() => { Save.data.settings.audio.master = 0.3; Sound.apply(Save.data.settings.audio); }); await wait(400); await glide(0.3);
    const g2 = await ev(() => Sound.master.gain.value);
    ok(Math.abs(g2 - 0.3) < 0.05, 'master volume ' + g2);
    await ev(() => { Save.data.settings.audio.master = 0.8; Sound.apply(Save.data.settings.audio); });
  });

  await t('fullscreen: menu button enters and leaves fullscreen', async () => {
    // start from the desktop window size whatever an earlier test left (a slow runner can be mid-resize)
    await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForFunction(() => innerWidth === 1280, null, { timeout: 30000 });
    await toMenu();
    const b = await (await page.$('#menu-fullscreen')).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    ok(await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 15000 }).then(() => true, () => false), 'entered fullscreen');
    const b2 = await (await page.$('#menu-fullscreen')).boundingBox();
    await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2);
    ok(await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 15000 }).then(() => true, () => false), 'left fullscreen');
  });

  await t('save: persists across reload, corrupt save recovers with backup', async () => {
    await ev(() => { Save.data.stats.runs = 4242; Save.write(); });
    await page.reload();
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
    ok((await ev(() => Save.data.stats.runs)) === 4242, 'persisted');
    await ev(() => localStorage.setItem('prism-descent-save', '{not json!!'));
    await page.reload();
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
    const r = await ev(() => ({ runs: Save.data.stats.runs, bak: !!localStorage.getItem('prism-descent-save-corrupt'), screen: UI.current }));
    ok(r.runs === 0 && r.bak && r.screen === 'menu', JSON.stringify(r));
    // export / import round trip
    const rt = await ev(() => { Save.data.stats.runs = 7; const txt = Save.exportText(); Save.data.stats.runs = 0; Save.importText(txt); return Save.data.stats.runs; });
    ok(rt === 7, 'export/import ' + rt);
    let threw = await ev(() => { try { Save.importText('garbage'); return false; } catch (e) { return true; } });
    ok(threw, 'bad import rejected');
  });

  await t('achievements & levels unlock and notify', async () => {
    const r = await ev(() => { const n0 = Object.keys(Save.data.progress.achievements).length; Save.data.stats.runs = Math.max(Save.data.stats.runs, 1); Progress.check(); return { n0, n1: Object.keys(Save.data.progress.achievements).length, toasts: document.querySelectorAll('#toasts > *').length, total: ACH.length }; });
    ok(r.total >= 40, 'achievement count ' + r.total);
    ok(r.n1 >= r.n0, JSON.stringify(r));
    await ev(() => UI.show('achievements')); await wait(150); await shot('13-achievements');
    await toMenu();
  });

  await t('keyboard-only navigation: Tab + Enter opens a screen', async () => {
    await ev(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    const id = await ev(() => document.activeElement && document.activeElement.id);
    ok(/^nav-/.test(id || ''), 'focused ' + id);
    await page.keyboard.press('Enter'); await wait(150);
    ok((await screen()) !== 'menu' || (await state()) !== 'menu', 'Enter activated ' + id);
    await toMenu();
  });

  await t('resize + small/large viewports keep the menu usable', async () => {
    for (const [w, h] of [[800, 600], [1366, 768], [1920, 1080], [360, 640]]) {
      await page.setViewportSize({ width: w, height: h }); await wait(200);
      const r = await ev(() => { const b = document.getElementById('nav-play').getBoundingClientRect(); const c = Render.renderer.domElement; return { vis: b.width > 0 && b.bottom <= innerHeight + 1 && b.right <= innerWidth + 1, cw: c.clientWidth, iw: innerWidth }; });
      ok(r.vis, `${w}x${h} play button visible`); ok(Math.abs(r.cw - r.iw) < 2, `${w}x${h} canvas width`);
      await shot(`14-menu-${w}x${h}`);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  // pass CL a-P3: a swipe-down fast fall ends on the physics step the sphere lands, even when it lands and leaves the
  // ground within one frame (it used to last into the next flight). The steps are stubbed: land on the first, leave on the second.
  // pass CM a-P3: also when the sphere lands and leaves within one physics step (a ramp lip): the step ends airborne
  for (const within of [false, true])
  await t('touch: a swipe fast fall ends on the step of landing, not at the next frame (pass CL a-P3' + (within ? ', landing and leaving within one step: pass CM a-P3)' : ')'), async () => {
    const r = await page.evaluate((within) => {
      Main.startRun('classic', { instant: true, skipTutorial: true, seed: 'DROP-STEP' }); Main.run.invincible = true;
      for (let i = 0; i < 30; i++) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); }
      const st = Main.run.st, real = RunSim.step, seen = []; let k = 0;
      Input.touch.pts.set(991, { x: innerWidth / 2, y: innerHeight / 2, aim: innerWidth / 2, t0: 0, vy: 0, vt: 0, hist: [], up: false, dn: true, top: 0, bot: 0, drop: true, lock: 0, blk: 0, ry: 0, pk: 0, rt: 0, sx: 0, sy: 0, st: 0, ban: 0 });
      Input.touch.air = true; st.grounded = false; Main.acc = 0;
      RunSim.step = (run) => { seen.push(run.st.drop); k++; if (within) { if (k === 1) run.airTime += 0.4; run.st.grounded = false; } else run.st.grounded = k === 1; run.st.t += SIM_DT; }; // lands, then rolls off an edge
      try { Main.update(4 * SIM_DT + 1e-6); } finally { RunSim.step = real; Input.touch.pts.delete(991); }
      const out = { seen, grounded: st.grounded }; Main.endRun('time'); return out;
    }, within);
    ok(r.seen.length >= 3 && r.seen[0] === true && r.seen.slice(1).every((x) => x === false), 'fast fall on the first step only, gone from the landing on: ' + JSON.stringify(r));
  });
  await t('mobile: a touch-only device has no gameplay buttons and no button option; finger steering works (owner request 2026-12-17)', async () => {
    const m = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await m.newPage(); watch(p);
    await p.goto(url);
    await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 45000 });
    await p.screenshot({ path: path.join(OUT, '15-mobile-menu.png') });
    await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true }); Main.run.invincible = true; });
    await p.waitForTimeout(300);
    // no button whatever the saved choice or the jump / fast-fall settings, also after a settings change while paused; the
    // On-screen buttons option is not offered; the pause button stays
    const nb = await p.evaluate(() => {
      const c = Save.data.settings.controls, keep = [c.touchButtons, c.manualJump, c.fastFall], out = [];
      const shown = () => [...document.querySelectorAll('#touchpad .tbtn')].filter((b) => b.getBoundingClientRect().width > 0 && getComputedStyle(b).visibility !== 'hidden').length;
      for (const tb of ['auto', 'on', 'off']) for (const mj of [true, false]) { c.touchButtons = tb; c.manualJump = mj; c.fastFall = true; UI.touchButtons(); out.push(shown()); }
      Main.pause(); Main.applySettings(); Main.resume(); out.push(shown());
      [c.touchButtons, c.manualJump, c.fastFall] = keep; UI.touchButtons();
      Main.pause(); UI.show('settings', { tab: 'controls' }); const opt = /On-screen buttons/.test(document.getElementById('ui').innerText);
      const pz = document.querySelector('#hud .hud-pause').getBoundingClientRect(); UI.show('pause'); Main.resume();
      return { out, opt, touchOnly: UI.touchOnly(), saved: c.touchButtons, pause: [Math.round(pz.width), Math.round(pz.height)] };
    });
    ok(nb.touchOnly && nb.out.every((n) => n === 0) && !nb.opt && nb.pause[0] >= 44 && nb.pause[1] >= 44, 'no gameplay buttons or button option on a phone; pause stays: ' + JSON.stringify(nb));
    const x0 = await p.evaluate(() => Main.run.st.x);
    // drag right on the playfield and hold there (drag steering)
    const cdp = await m.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 420, y: 300 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 500, y: 300 }] });
    // hold until the car moves (3 s limit): a fixed wait is too few frames on a slow CI runner
    await p.waitForFunction((x) => Main.run.st.x > x + 0.15, x0, { timeout: 3000 }).catch(() => {});
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const x1 = await p.evaluate(() => Main.run.st.x);
    ok(x1 > x0 + 0.15, `touch steer ${x0} -> ${x1}`);
    // where the jump button was (bottom right): a tap there is just a touch on the playfield, it never jumps
    await p.evaluate(() => { const st = Main.run.st; st.x = Bot.corr(st.s); st.vx = 0; });
    await p.waitForFunction(() => Main.run.st.grounded, null, { timeout: 15000 }).catch(async () => { throw new Error('not grounded ' + await p.evaluate(() => JSON.stringify([Main.state, Main.run.st.alive, Main.run.st.h, Main.run.st.s]))); });
    const h0 = await p.evaluate(() => Main.run.hops), vw = await p.evaluate(() => [innerWidth, innerHeight]);
    await p.touchscreen.tap(vw[0] - 60, vw[1] - 60); await p.waitForTimeout(300);
    ok((await p.evaluate(() => Main.run.hops)) === h0, 'a tap where the jump button was does not jump');
    // touch-only detection (pass BP6): a phone that reports hover still counts; a tablet with a trackpad does not
    const tox = await p.evaluate(() => {
      const mm = window.matchMedia, was = UI.mouse, run = (on, ua, mouse, pts = 5) => { window.matchMedia = (q) => ({ matches: on.some((x) => q === x) }); UI.mouse = !!mouse; for (const [k, v] of [['userAgent', ua], ['maxTouchPoints', pts]]) Object.defineProperty(navigator, k, { get: () => v, configurable: true }); try { return UI.touchOnly(); } finally { window.matchMedia = mm; UI.mouse = was; delete navigator.userAgent; delete navigator.maxTouchPoints; } };
      const A = 'Mozilla/5.0 (Linux; Android 14; SM-S921B) Chrome/140 Mobile', T = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140', I = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18 Safari', c = '(pointer: coarse)', f = '(any-pointer: fine)', n = '(hover: none) and (pointer: coarse)';
      return [run(['(hover: none) and (pointer: coarse)', c], A), run([c], A), run([c, f], I), run([], T), run([c, f], A), run([f], A), run([c, f], T), run([c, f], A, 1), run([f], A, 1), run([c, f], T, 1), run([], T, 1), run([n, c, f], A), run([n, c, f], A, 1), run([n, c, f], T, 1), run([], A, 0, 0), run([f], A, 0, 0), run([n, c], A, 1), run([c], T, 1)];
    });
    // (then seven: Android phones and tablets with a mouse, which some tell of without having one: it counts once it has moved. Then a tablet with a mouse in Chrome 149
    // and newer, for which a finger comes first all the same, a television, which has no touchscreen, and two tablets whose mouse was taken away)
    ok(tox.join() === 'true,true,false,false,true,true,true,false,false,false,false,true,false,false,false,false,true,true', 'touch-only: no-hover phone, hover-reporting phone, iPad with trackpad, computer, Android before and after a mouse has moved, a new Chrome with a mouse, a television, a mouse that is gone: ' + tox.join());
    // a back gesture during a run pauses it and the page stays (pass BP2); a second one, while paused, is the browser's
    const bk = await p.evaluate(async () => {
      const g0 = !!(history.state && history.state.pdRun), u0 = location.href; history.back(); await new Promise((r) => setTimeout(r, 500));
      const r = { g0, state: Main.state, same: location.href === u0, guard: !!(history.state && history.state.pdRun) }; Main.resume(); return r;
    });
    ok(bk.g0 && bk.state === 'paused' && bk.same && bk.guard, 'a back gesture during a run pauses it and stays on the page: ' + JSON.stringify(bk));
    await p.screenshot({ path: path.join(OUT, '16-mobile-play.png') });
    // a back on the pause screen keeps the run paused and guarded; after Resume the next back pauses again (pass BQ1); on the
    // results screen back goes to the menu and the run's entry is gone, so the next back leaves (pass BQ2)
    const bk2 = await p.evaluate(async () => {
      const wait = () => new Promise((r) => setTimeout(r, 400)), g = () => !!(history.state && history.state.pdRun), u0 = location.href, out = {};
      Main.pause(); history.back(); await wait(); out.paused = [Main.state, g()];
      Main.resume(); out.resumed = g(); history.back(); await wait(); out.again = [Main.state, g(), location.href === u0];
      Main.resume(); Main.endRun('finish'); await wait(); history.back(); await wait(); out.results = [Main.state, UI.current, g(), location.href === u0];
      return out;
    });
    // a back during the crash animation: the run still counts and its results show (pass BR1)
    const bk3 = await p.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), runs0 = (Save.data.stats && Save.data.stats.runs) || 0;
      Main.startRun('classic', { instant: true }); await wait(200); const st = Main.run.st; Main.run.invincible = false;
      st.alive = false; st.cause = 'wall'; st.deathS = st.s; st.deathX = st.x; st.deathH = st.h; Main.die(Main.run, 'wall', Track.world(st.s, st.x, st.h, [0, 0, 0]));
      history.back(); await wait(500); for (let i = 0; i < 300 && Main.state === 'dying'; i++) await wait(20);
      return { state: Main.state, screen: UI.current, runs: ((Save.data.stats && Save.data.stats.runs) || 0) - runs0, guard: !!(history.state && history.state.pdRun) };
    });
    ok(bk3.state === 'over' && bk3.screen === 'results' && bk3.runs === 1, 'a back during the crash animation keeps the run, which counts: ' + JSON.stringify(bk3));
    // on a phone the results screen puts notifications inside its panel, not over it (passes BQ7, BR5)
    const inl = await p.evaluate(() => { UI.toast('Level 2 reached', 'Level up'); UI.toast('Unlocked: something', 'Achievement'); UI.toast('New best: 12');
      return [document.querySelectorAll('#ui .panel .inline-toasts .toast').length, document.querySelectorAll('#toasts .toast').length]; });
    ok(inl.join() === '3,0', 'phone results: notifications inside the panel, none floating: ' + inl.join());
    ok(bk2.paused.join() === 'paused,true' && bk2.resumed && bk2.again.join() === 'paused,true,true' && bk2.results.join() === 'menu,menu,false,true', 'back on the pause screen, after Resume, and on the results screen: ' + JSON.stringify(bk2));
    // a reload mid-run: the run's history entry is marked as an ordinary one at start-up, without navigating (passes BR2, BT)
    const u1 = await p.evaluate(() => { Main.quitToMenu(); Main.startRun('classic', { instant: true }); return [!!(history.state && history.state.pdRun), history.length]; });
    await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 45000 });
    await p.waitForTimeout(2500); // a back still on its way from before the reload has arrived by now (pass BT)
    const u2 = await p.evaluate(() => { const r = [!!(history.state && history.state.pdRun), Main.state, /index\.html/.test(location.href)];
      Main.startRun('classic', { instant: true }); r.push(!!(history.state && history.state.pdRun)); Main.quitToMenu(); return r; });
    // the entry is marked, not navigated away from: the page stays, and the next run is guarded again (pass BT)
    ok(u1[0] && !u2[0] && u2[1] === 'menu' && u2[2] && u2[3], 'after a reload mid-run the run\'s history entry is released, the page stays and the next run is guarded: ' + JSON.stringify([u1, u2]));
    // a busy page (a long frame) delivers a release's popstate late: no second back is sent meanwhile (pass BT)
    const bz = await p.evaluate(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      Main.startRun('classic', { instant: true }); await wait(300); const g = !!(history.state && history.state.pdRun);
      Main.quitToMenu(); const t = Date.now(); while (Date.now() - t < 3000) { /* busy */ } Main.startRun('classic', { instant: true }); Main.quitToMenu();
      await wait(1500); Main.startRun('classic', { instant: true }); await wait(300); const g2 = !!(history.state && history.state.pdRun); Main.quitToMenu(); await wait(800);
      return [g, g2, /index\.html/.test(location.href)]; }).catch((e) => ['left the page: ' + e.message]);
    ok(bz.join() === 'true,true,true', 'a busy page never sends a second back, and the next run is guarded: ' + JSON.stringify(bz));
    await m.close();
  });

  // Touch gestures, emulated in Chromium (hasTouch / isMobile device profiles; NOT a real phone, NOT Safari)
  for (const [label, vp] of [['Android Chrome profile (Pixel 5, emulated)', { width: 393, height: 851 }], ['iPhone profile (iPhone 13 viewport, Chromium emulation)', { width: 390, height: 844 }], ['phone landscape (emulated)', { width: 844, height: 390 }]]) {
    await t('touch gestures, ' + label + ': absolute steering (touch left / centre / right, hold, drag, release, re-touch), swipe up jumps once (steering carries on), swipe down only fast-falls, diagonals do neither, no page scroll, state clears', async () => {
      const m = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      const p = await m.newPage(); watch(p);
      try {
        await p.goto(url);
        await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 45000 });
        const cdp = await m.newCDPSession(p);
        const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 0 })) });
        // a vertical swipe as a thumb makes one: six quick move events of the finger CDP holds down, dispatched in the
        // page through the playfield's listeners (one move after a pause is no swipe, and headless CDP dispatch spaces
        // events 40-150 ms apart, slower than any phone; CDP's event timestamps were not honoured on the CI runner)
        const swipe = (x, y0, y1) => p.evaluate(([x, y0, y1]) => {
          const stage = document.getElementById('stage'), id = [...Input.touch.pts.keys()][0];
          for (let k = 1; k <= 6; k++) {
            const tc = new Touch({ identifier: id, target: stage, clientX: x, clientY: y0 + (y1 - y0) * k / 6 });
            stage.dispatchEvent(new TouchEvent('touchmove', { touches: [tc], changedTouches: [tc], cancelable: true, bubbles: true }));
          }
        }, [x, y0, y1]);
        const st = () => p.evaluate(() => ({ aim: Input.touchAim(), raw: Input.steer(), drop: Input.drop(), hops: Main.run.hops, buf: Main.run.st.jumpBuf, gr: Main.run.st.grounded, x: Main.run.st.x, alive: Main.run.st.alive }));
        const ground = () => p.waitForFunction(() => Main.run.st.grounded && Main.run.st.jumpBuf <= 0, null, { timeout: 8000 });
        const { R, D, cx, cy } = await p.evaluate(() => {
          Save.data.settings.tutorialDone = true; const c = Save.data.settings.controls; c.manualJump = true; c.fastFall = true; c.touchButtons = 'auto'; c.touchSens = 1;
          Main.startRun('classic', { instant: true }); Main.run.invincible = true;
          window.__prevented = []; document.addEventListener('touchmove', (e) => window.__prevented.push(e.defaultPrevented));
          return { R: innerWidth * 0.2, D: Input.swipeD(), cx: innerWidth / 2, cy: innerHeight * 0.55 };
        });
        await p.waitForTimeout(200);
        // layout: Automatic on a touch device has no steering arrows; the hint names the gestures
        const lay = await p.evaluate(() => ({ arrows: getComputedStyle(document.querySelector('#touchpad .tleft')).display, hint: touchHint() }));
        ok(lay.arrows === 'none' && lay.hint === 'Slide a finger anywhere to steer • Swipe up to jump • Swipe down in the air to fast-fall.', 'touch layout and hint: ' + JSON.stringify(lay));
        // absolute steering: the sphere goes to the track position under the finger (left, centre, right) and stays there
        // while the finger is held; no teleport (it travels there through the physics); lifting stops touch steering
        const goto = async (fx) => {
          await touch('touchStart', [[fx, cy]]);
          const r0 = await p.evaluate((fx) => ({ xt: Render.touchTarget(Main.run.st, fx), x: Main.run.st.x, aim: Input.touchAim() }), fx);
          const s1 = await p.evaluate(() => Main.run.st.x); // the next frame: not there yet
          await p.waitForFunction((fx) => Math.abs(Main.run.st.x - Render.touchTarget(Main.run.st, fx)) < 0.2, fx, { timeout: 5000 }).catch(() => {});
          await p.waitForTimeout(500); // held: it stays
          const r1 = await p.evaluate((fx) => ({ xt: Render.touchTarget(Main.run.st, fx), x: Main.run.st.x }), fx);
          return { r0, s1, r1 };
        };
        await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; });
        const gL = await goto(cx - R); await touch('touchEnd', []); const gRel = await st();
        const gR = await goto(cx + R); /* a new touch elsewhere: a new target at once */ await touch('touchEnd', []);
        const gC = await goto(cx); await touch('touchEnd', []);
        ok(Math.abs(gL.r0.aim - (cx - R)) < 1 && gL.r0.xt < -0.5 && Math.abs(gL.r1.x - gL.r1.xt) < 0.3 && Math.abs(gL.s1 - gL.r0.x) < 0.5 * Math.abs(gL.r0.xt - gL.r0.x), 'touching left: the sphere travels to the point under the finger and stays: ' + JSON.stringify(gL));
        ok(gR.r0.xt > 0.5 && Math.abs(gR.r1.x - gR.r1.xt) < 0.3 && gC.r0.xt > -0.6 && gC.r0.xt < 0.6 && Math.abs(gC.r1.x - gC.r1.xt) < 0.3, 'touching right, then centre: ' + JSON.stringify([gR, gC]));
        ok(gRel.aim === null && gRel.raw === 0, 'lifting the finger stops touch steering: ' + JSON.stringify(gRel));
        // a drag moves the target with the finger; the sphere follows
        await touch('touchStart', [[cx - R, cy]]); for (let k = 1; k <= 8; k++) await touch('touchMove', [[cx - R + R * 2 * k / 8, cy]]);
        const dg = await st(); await p.waitForFunction((fx) => Math.abs(Main.run.st.x - Render.touchTarget(Main.run.st, fx)) < 0.25, cx + R, { timeout: 5000 }).catch(() => {});
        const dg2 = await p.evaluate((fx) => [Main.run.st.x, Render.touchTarget(Main.run.st, fx)], cx + R);
        ok(Math.abs(dg.aim - (cx + R)) < 1 && Math.abs(dg2[0] - dg2[1]) < 0.25, 'dragging moves the target and the sphere follows: ' + JSON.stringify([dg, dg2]));
        await touch('touchMove', [[cx - R * 0.5, cy]]); // back towards centre (still the same finger)
        await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; }); await ground();
        // swipe up mid-drag: one jump, steering continues with the same finger, holding still does not repeat
        await touch('touchMove', [[cx, cy]]); await ground(); const b0 = await st(); const fx = cx;
        await swipe(fx, cy, cy - D * 1.4);
        await p.waitForFunction((h) => Main.run.hops > h, b0.hops, { timeout: 3000 }).catch(() => {});
        const b1 = await st();
        await touch('touchMove', [[fx + R * 0.5, cy - D * 1.4]]); const b2 = await st();
        await p.waitForTimeout(400); const b3 = await st();
        ok(b1.hops === b0.hops + 1, 'swipe up jumps: ' + JSON.stringify([b0, b1]));
        ok(Math.abs(b1.aim - fx) < 1 && Math.abs(b2.aim - (fx + R * 0.5)) < 1, 'the swipe did not move the aim; steering continues with the same finger: ' + JSON.stringify([b1, b2]));
        ok(b3.hops === b1.hops, 'finger held: no repeated jump: ' + JSON.stringify(b3));
        // continuing upward in the same stroke does not jump again; after moving back down, the next up stroke does
        // (the finger first moves back to its anchor, so the sphere is not steered off the track meanwhile)
        const zx = cx; await touch('touchMove', [[zx, cy - D * 1.4]]);
        await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; });
        await ground(); await swipe(zx, cy - D * 1.4, cy - D * 2.8); await p.waitForTimeout(250); const b4 = await st();
        ok(b4.hops === b1.hops, 'one stroke, one jump: ' + JSON.stringify(b4));
        await touch('touchMove', [[zx, cy - D * 2.0]]); await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; }); await ground(); await p.waitForTimeout(100);
        await swipe(zx, cy - D * 2.0, cy - D * 3.4);
        await p.waitForFunction((h) => Main.run.hops > h, b4.hops, { timeout: 3000 }).catch(() => {});
        ok((await st()).hops === b4.hops + 1, 'a new up stroke after moving down jumps again');
        await touch('touchEnd', []);
        await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; }); await ground();
        // swipe down on the ground: no jump, nothing queued, no fast fall
        await touch('touchStart', [[cx, cy * 0.7]]); const c0 = await st();
        await swipe(cx, cy * 0.7, cy * 0.7 + D * 1.4); const c1 = await st(); await p.waitForTimeout(300); const c2 = await st();
        // (on a slow runner the sphere can leave the ground before the swipe: then a fast fall is right, a jump never is)
        ok(c1.buf <= 0 && c2.hops === c0.hops && (!c1.drop || !c1.gr) && (!c2.drop || !c2.gr), 'swipe down on the ground never jumps or queues a jump, and fast-falls only in the air: ' + JSON.stringify([c0, c1, c2]));
        await touch('touchEnd', []);
        // swipe down in the air: fast fall held while the finger stays down, until the sphere lands
        // (timed from the end of the up swipe: it fires during swipe(), and a loaded runner dispatches its moves late; timed
        // from before it, the down swipe could still fall in the 0.25 s lock)
        await ground(); await touch('touchStart', [[cx, cy]]); await swipe(cx, cy, cy - D * 1.4); const dt0 = Date.now();
        await p.waitForFunction(() => !Main.run.st.grounded, null, { timeout: 3000 }).catch(() => {});
        await p.waitForTimeout(Math.max(0, 280 - (Date.now() - dt0))); // the opposite stroke is ignored for 0.25 s after a swipe
        // (the same thumb's return after a jump swipe never swipes: a fast fall swipe goes on past where the jump began)
        await swipe(cx, cy - D * 1.4, cy + D * 2); const d1 = await st(); const air1 = await p.evaluate(() => Main.run.airTime);
        // 50 ms later the fall is still on, or the sphere has landed since (a landing ends it, also one it leaves again
        // within those frames: since 1.15.5; CI on main for 1.15.5 saw such a short hop)
        await p.waitForTimeout(50); const d2 = await p.evaluate((a) => ({ drop: Input.drop(), stDrop: Main.run.st.drop, gr: Main.run.st.grounded, landed: Main.run.airTime !== a }), air1);
        await ground(); await p.waitForFunction(() => !Input.drop(), null, { timeout: 3000 }).catch(() => {}); const d3 = await st();
        ok(!d1.gr && d1.drop && (d2.drop || d2.gr || d2.landed), 'swipe down in the air fast-falls: ' + JSON.stringify([d1, d2]));
        ok(!d3.drop, 'fast fall ends when the sphere lands (finger still down): ' + JSON.stringify(d3));
        await touch('touchEnd', []);
        // steering and jumping together (owner request 2026-12-17): the steering finger swipes up on its way to a target at
        // the side; the sphere jumps once and keeps travelling toward that target in the air, the target unchanged
        // from here on a flat Practice straight (constant 40 u/s): ramps and bumps of a Classic course throw the sphere into
        // the air at random moments, which only buffers a jump
        await p.evaluate(() => { Object.assign(Save.data.settings.practice, { segments: ['straight'], startSpeed: 40, accel: 0, checkpoints: false }); Main.quitToMenu(); Main.startRun('practice', { instant: true }); Main.run.invincible = true; });
        await p.waitForTimeout(300);
        // (up to three tries: a run of rough ground that throws the sphere into the air before the swipe is a fresh start,
        // not a failure; the jump then only buffers)
        let SJ = null;
        for (let tr = 0; tr < 3; tr++) {
          await ground(); await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; }); await p.waitForTimeout(150); await ground();
          // the finger goes on the side whose target (kept on the track) is farther from the sphere, so there is ground to cover
          const fj = await p.evaluate(([a, b]) => { const s = Main.run.st, d = (f) => Math.abs(Render.touchTarget(s, f) - s.x); return d(a) >= d(b) ? a : b; }, [cx - R, cx + R]);
          const xs = (await st()).x; const xt = await p.evaluate((f) => Render.touchTarget(Main.run.st, f), fj);
          await touch('touchStart', [[fj, cy]]); await p.waitForTimeout(80); const sj0 = await st();
          if (!sj0.gr || !sj0.alive) { await touch('touchEnd', []); continue; }
          await swipe(fj, cy, cy - D * 1.4); const sj1 = await st(); await p.waitForTimeout(220); let sj2 = await st();
          // a loaded runner can run no frame at all in those 220 ms (the sphere had not moved and the jump was still buffered:
          // CI run of 1.17.7): the jump is waited for up to 1.2 s of wall time, as the movement below; still exactly one hop
          for (let i = 0; i < 10 && sj2.hops === sj0.hops && sj2.x === sj0.x; i++) { await p.waitForTimeout(100); sj2 = await st(); }
          const dir = Math.abs(xt - xs) > 0.6 ? Math.sign(xt - xs) : 0;
          // movement is judged over up to 1.2 s of wall time, not a fixed 220 ms: under CPU load the
          // page runs fewer frames, and the check is that steering continues, not how fast (pass BP flake)
          let sj3 = sj2; for (let i = 0; i < 12 && !((sj3.x - sj0.x) * dir > 0.2); i++) { await p.waitForTimeout(100); sj3 = await st(); }
          SJ = { fj, xs, xt, sj0, sj1, sj2, sj3, dir }; break;
        }
        { const { fj, sj0, sj1, sj2, sj3, dir } = SJ || {};
          ok(!!SJ && sj2.hops === sj0.hops + 1 && !sj2.gr && Math.abs(sj1.aim - fj) < 1 && Math.abs(sj2.aim - fj) < 1 && Math.abs(sj3.aim - fj) < 1 && dir !== 0 && (sj3.x - sj0.x) * dir > 0.2, 'a swipe up while steering jumps and steering carries on: ' + JSON.stringify(SJ)); }
        await touch('touchEnd', []);
        // two thumbs (pass BP1): thumb A steers and holds; thumb B touches down elsewhere and swipes up to jump. The sphere
        // jumps and stays on thumb A's line: B's touch never pulls it sideways
        // the stroke is a valid quick swipe only if its gap stays under SWIPE_T; on a stalled runner the 30 ms timer can
        // fire much later, which makes it a slow stroke (rightly not a jump), so such a try is repeated (CI flake, 1.15.4)
        let tt, settle = [];
        for (let tr = 0; tr < 3; tr++) {
        await ground(); await p.evaluate(() => { const s = Main.run.st; s.x = Bot.corr(s.s); s.vx = 0; });
        await touch('touchStart', [[cx, cy, 0]]); await p.waitForTimeout(700); await ground();
        // the measurement starts once the sphere has settled under thumb A: on a slow runner 700 ms was not always enough,
        // and its last travel toward A counted as a pull by B (CI of 2.0.0: 0.63 and 0.67; locally under load at most 0.06)
        // ... and the run is actually being simulated between the two samples (s moved): a page that had not run a frame
        // yet passed the settle check at once, and its first frames' travel toward A was then counted (CI of 2.1.0: 0.625)
        for (let i = 0, last = null; i < 40; i++) { const q = await p.evaluate(() => [Main.run.st.x, Main.run.st.s, Main.state]); settle = [i, q[2]]; if (last != null && q[1] - last[1] > 0.5 && Math.abs(q[0] - last[0]) < 0.01) break; last = q; await p.waitForTimeout(100); }
        tt = await p.evaluate(([bx, by, D]) => new Promise((res) => {
          const stage = document.getElementById('stage'), x0 = Main.run.st.x, h0 = Main.run.hops, g0 = Main.run.st.grounded, ids = [...Input.touch.pts.keys()];
          const a = ids[0], b = 77, ta = new Touch({ identifier: a, target: stage, clientX: Input.touch.pts.get(a).x, clientY: Input.touch.pts.get(a).y });
          const tb = (y) => new Touch({ identifier: b, target: stage, clientX: bx, clientY: y });
          stage.dispatchEvent(new TouchEvent('touchstart', { touches: [ta, tb(by)], changedTouches: [tb(by)], cancelable: true, bubbles: true }));
          // the stroke has a gap in the middle, as a thumb's does: the page runs meanwhile
          // (its first two moves come at once, so B is never resting for SWIPE_T before it moves)
          const mvB = (k) => stage.dispatchEvent(new TouchEvent('touchmove', { touches: [ta, tb(by - D * 1.4 * k / 6)], changedTouches: [tb(by - D * 1.4 * k / 6)], cancelable: true, bubbles: true }));
          const tS = performance.now(); let gap = 0; mvB(1); mvB(2); mvB(3); setTimeout(() => { gap = performance.now() - tS; mvB(4); mvB(5); mvB(6); }, 30); /* one 30 ms gap: CI's slow frames would stretch a frame-spaced stroke past SWIPE_T */
          let mx = 0, other = 0; const t0 = performance.now();
          const f = () => { mx = Math.max(mx, Math.abs(Main.run.st.x - x0)); if (Input.touchAim() !== Input.touch.pts.get(a).aim) other++; if (performance.now() - t0 < 600 || (Main.run.hops === h0 && performance.now() - t0 < 1500)) requestAnimationFrame(f); else {
            const r = { gap: Math.round(gap), slow: gap >= Input.SWIPE_T * 1000 * 0.75, g0, other, mx, hops: Main.run.hops - h0, aimA: Input.touchAim() === Input.touch.pts.get(a).aim, drag: Input.touch.dragId === a };
            stage.dispatchEvent(new TouchEvent('touchend', { touches: [ta], changedTouches: [tb(by - D * 1.4)], cancelable: true, bubbles: true })); res(r); } };
          requestAnimationFrame(f);
        }), [cx - R * 1.5, cy, D]);
        if (!tt.slow) break;
        await touch('touchEnd', []);
        }
        ok(!tt.slow && tt.hops === 1 && tt.other === 0 && tt.mx < 0.6 && tt.aimA && tt.drag, 'two thumbs: a swipe up by the second thumb jumps and does not pull the sphere toward it: ' + JSON.stringify(Object.assign({ settle }, tt)));
        await touch('touchEnd', []);
        // diagonals: a 45-degree stroke up or down steers but neither jumps nor fast-falls
        await ground(); const e0 = await st();
        await touch('touchStart', [[cx, cy]]); await touch('touchMove', [[cx + D * 1.2, cy - D * 1.2]]); await touch('touchMove', [[cx, cy]]);
        await p.waitForFunction(() => !Main.run.st.grounded, null, { timeout: 400 }).catch(() => {});
        // the two strokes stay further apart than the swipe window: within it, the line from the first stroke's corner to
        // the second's end is straight down, a real down swipe (seen on a loaded runner when the sphere left the ground at once)
        await p.waitForTimeout(Math.round(await p.evaluate(() => Input.SWIPE_T) * 1000) + 30);
        await touch('touchMove', [[cx + D * 1.2, cy + D * 1.2]]); const e1 = await st(); await p.waitForTimeout(300); const e2 = await st();
        ok(e2.hops === e0.hops && !e1.drop && e1.buf <= 0, 'diagonal strokes neither jump nor fast-fall: ' + JSON.stringify([e0, e1, e2]));
        // a slow vertical drift is steering noise, not a swipe
        await touch('touchEnd', []); await ground(); const f0 = await st(); await touch('touchStart', [[cx, cy]]);
        for (let k = 1; k <= 10; k++) { await touch('touchMove', [[cx, cy - k * 5]]); await p.waitForTimeout(60); }
        await p.waitForTimeout(200); ok((await st()).hops === f0.hops, 'slow vertical drift does not jump');
        // no page scrolling on the playfield
        const pr = await p.evaluate(() => ({ all: window.__prevented.length > 0 && window.__prevented.every(Boolean), y: scrollY, ta: getComputedStyle(document.getElementById('stage')).touchAction }));
        ok(pr.all && pr.y === 0 && pr.ta === 'none', 'playfield touch moves never scroll: ' + JSON.stringify(pr));
        // interrupted input: pause, blur and touchcancel clear the drag
        await touch('touchMove', [[cx + R * 2, cy]]); const g0 = await st();
        const g1 = await p.evaluate(() => { Main.pause(); const r = { aim: Input.touchAim(), n: Input.touch.pts.size }; Main.resume(); return r; });
        await touch('touchEnd', []); await touch('touchStart', [[cx, cy]]); await touch('touchMove', [[cx - R * 2, cy]]);
        const g2 = await p.evaluate(() => { window.dispatchEvent(new Event('blur')); return { aim: Input.touchAim(), n: Input.touch.pts.size, drop: Input.drop() }; });
        await touch('touchEnd', []); await touch('touchStart', [[cx, cy]]); await touch('touchMove', [[cx + R * 2, cy]]); await touch('touchCancel', []);
        const g3 = await p.evaluate(() => ({ aim: Input.touchAim(), n: Input.touch.pts.size }));
        ok(Math.abs(g0.aim - (cx + R * 2)) < 1 && g1.aim === null && g1.n === 0 && g2.aim === null && g2.n === 0 && g3.aim === null && g3.n === 0, 'pause, blur and cancel clear touch steering: ' + JSON.stringify([g0, g1, g2, g3]));
        // menus still scroll by touch
        await p.evaluate(() => { Main.quitToMenu(); UI.show('settings', { tab: 'controls' }); });
        await p.waitForTimeout(200);
        const box = await p.evaluate(() => { const b = [...document.querySelectorAll('#ui .body, #ui .menu-left')].find((e) => e.scrollHeight > e.clientHeight + 40); if (!b) return null; const r = b.getBoundingClientRect(); b.scrollTop = 0; return { x: r.x + r.width / 2, y: r.y + r.height * 0.7 }; });
        if (box) {
          // (CDP's synthesized scroll gesture does nothing headless; a plain touch drag is what a thumb does)
          const x = Math.round(box.x), y = Math.round(box.y);
          await touch('touchStart', [[x, y]]); for (let k = 1; k <= 10; k++) await touch('touchMove', [[x, y - k * 20]]); await touch('touchEnd', []); await p.waitForTimeout(300);
          const sc = await p.evaluate(() => [...document.querySelectorAll('#ui .body, #ui .menu-left')].reduce((m, e) => Math.max(m, e.scrollTop), 0));
          ok(sc > 20, 'a menu scrolls with a touch drag: ' + sc);
        } else log('     (no overflowing menu at this size: touch-scroll check skipped)');
      } finally { await m.close(); }
    });
  }

  await t('touch gesture edge cases (emulated, explicit timestamps): newest finger steers, lifting it hands back, swipe arcs hold the aim, sparse events, flick returns, settled thumbs, sensitivity, No-Jump hint, canvas swap mid-drag', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await m.newPage(); watch(p);
    try {
      await p.goto(url);
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 45000 }); // (the finger of the last part must not land on the loading screen)
      const r = await p.evaluate(() => {
        const out = {}, acts = [], oa = Input.onAction, C = Save.data.settings.controls;
        Save.data.settings.tutorialDone = true; C.manualJump = true; C.fastFall = true; C.touchSens = 1; Main.autoPause = () => {};
        Main.startRun('classic', { instant: true }); Main.run.invincible = true; const st = Main.run.st;
        Input.onAction = (a) => { acts.push(a); return true; };
        const I = Input, T = Input.touch, R = 60, D = I.swipeD(), cx = 195, cy = 500; let t = 10; const aim = () => I.touchAim();
        const dn = (id, x, y) => I._touchDown(id, x, y, t), mv = (id, x, y, dt = 0.016) => { t += dt; I._touchMove(id, x, y, t); }, up = (id) => I._touchUp(id);
        const stroke = (id, x0, y0, x1, y1, n = 4, dt = 0.016) => { for (let k = 1; k <= n; k++) mv(id, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, dt); };
        try {
          // the newest finger steers at once; lifting it hands the steering back to the finger still down, at its position
          dn(1, cx, cy); stroke(1, cx, cy, cx + 2 * R, cy); const s0 = aim(); dn(2, 60, 700); const s1 = aim();
          mv(2, 90, 700); const s2 = aim(); stroke(1, cx + 2 * R, cy, cx - R, cy, 6); const s3 = aim(); up(2); const s4 = aim(); up(1);
          out.fingers = [s0, s1, s2, s3, s4, aim()];
          // a swipe up with a sideways arc: one jump, and the aim stays where the drag left it
          I.clearTouch(); acts.length = 0; dn(3, cx, cy); stroke(3, cx, cy, cx + 2 * R, cy - 8); const s5 = aim(); /* a slight upward drift while dragging */
          stroke(3, cx + 2 * R, cy - 8, cx + 2 * R - 16, cy - 58, 3); out.arc = [s5, aim(), acts.filter((a) => a === 'jump').length]; up(3);
          // Touch sensitivity sets how firmly the sphere is pulled to the target (same offset, unsaturated)
          { const x0 = st.x, vx0 = st.vx; st.vx = 0; out.sens = [0.3, 1, 2.5].map((g) => +Physics.aimSteer(st, Main.run.P, st.x + 0.3, g).toFixed(3)); st.x = x0; st.vx = vx0; }
          // sparse events: one late move after a pause is not a swipe; the same distance quickly is
          I.clearTouch(); acts.length = 0; dn(5, cx, cy); t += 0.4; mv(5, cx, cy - 40, 0); const sp1 = acts.length; up(5);
          dn(6, cx, cy); mv(6, cx, cy - 20, 0.02); mv(6, cx, cy - 40, 0.02); out.sparse = [sp1, acts.length]; up(6);
          // a flick up and its return: a jump, no fast fall; a flick down in the air and its return: fast fall, no jump
          I.clearTouch(); acts.length = 0; st.grounded = false; st.alive = true;
          dn(7, cx, cy); stroke(7, cx, cy, cx, cy - 50, 3); stroke(7, cx, cy - 50, cx, cy, 3); out.flickUp = [acts.join(), I.touchSwipeDrop()]; up(7);
          acts.length = 0; st.grounded = false; dn(8, cx, cy); stroke(8, cx, cy, cx, cy + 50, 3); const fd = I.touchSwipeDrop(); stroke(8, cx, cy + 50, cx, cy, 3); out.flickDown = [acts.join(), fd]; up(8);
          // a quick down stroke straight after a small upward movement still fast-falls (the stroke starts where it turned)
          acts.length = 0; st.grounded = false; dn(10, cx, cy); stroke(10, cx, cy, cx, cy - 30, 3); stroke(10, cx, cy - 30, cx, cy + 12, 3); out.turn = [acts.join(), I.touchSwipeDrop()]; up(10);
          // a finger whose touchend never arrived is released by the next event that no longer lists it
          I.clearTouch(); dn(11, cx, cy); stroke(11, cx, cy, cx + 2 * R, cy); const s8 = aim();
          const tch = (id, x, y) => new Touch({ identifier: id, target: document.getElementById('stage'), clientX: x, clientY: y });
          const t12 = tch(12, cx, cy); document.getElementById('stage').dispatchEvent(new TouchEvent('touchstart', { touches: [t12], changedTouches: [t12], cancelable: true, bubbles: true }));
          out.prune = [s8, aim(), T.pts.has(11), T.pts.has(12)]; I.clearTouch();
          // BE2: another finger's quick flick jumps and hands the steering straight back; a new finger touching down without a
          // swipe takes the steering
          I.clearTouch(); acts.length = 0; st.grounded = true; dn(22, cx, cy); stroke(22, cx, cy, cx + 2 * R, cy); dn(23, 300, 600);
          stroke(23, 300, 600, 315, 540, 4); const fl1 = [acts.join(), T.dragId, aim()];
          for (let k = 1; k <= 10; k++) mv(23, 315 + k * 2, 540, 0.03); const fl2 = [T.dragId, aim()]; up(23);
          dn(30, 300, 600); t += 0.1; mv(30, 300 + 20, 600 + 25); fl2.push(T.dragId, aim()); up(30);
          out.flick2 = [fl1, fl2, [T.dragId, aim()]];
          // BQ3: three fingers: A steers, B rests, C touches and slides: C steers, and B (older) never takes it back by resting
          const spin = (ms) => { const w = performance.now(); while (performance.now() - w < ms); };
          I.clearTouch(); dn(50, cx, cy); stroke(50, cx, cy, cx + 20, cy); dn(51, 300, 600); dn(52, 100, 600); mv(52, 70, 600); const q3 = [T.dragId];
          spin(220); aim(); q3.push(T.dragId); I.clearTouch();
          // BQ4: a thumb that swiped (jumped) can still take the steering by a clear slide once its swipe is over (rest, no events)
          acts.length = 0; dn(53, cx, cy); dn(54, 300, 600); stroke(54, 300, 600, 300, 540, 4); const q4 = [acts.join(), T.dragId];
          t += 0.4; for (let k = 1; k <= 12; k++) mv(54, 300 + k * 8, 540, 0.03); q4.push(T.dragId, acts.join()); I.clearTouch();
          // BQ5: a quick short upward drift that comes to rest is not a stroke for ever: after SWIPE_T at rest it takes over
          acts.length = 0; dn(55, cx, cy); dn(56, 300, 600); for (let k = 1; k <= 4; k++) mv(56, 300, 600 - 6 * k); const q5 = [T.dragId, acts.length];
          spin(400); aim(); q5.push(T.dragId); I.clearTouch();
          // BR3: the steering finger lifts with two pending fingers down: the newest steers and the older one never takes it
          dn(60, cx, cy); dn(61, 300, 600); dn(62, 100, 600); up(60); const q6 = [T.dragId]; spin(220); aim(); q6.push(T.dragId); I.clearTouch();
          out.multi = [q3, q4, q5, q6];
          // BE3: a down swipe and a slower return never jump (ground or air); after a pause an up swipe jumps again
          const ret = (dist, secs, air) => { I.clearTouch(); acts.length = 0; st.grounded = !air; dn(24, cx, cy); stroke(24, cx, cy, cx, cy + dist, 3); const n = Math.round(secs / 0.016); stroke(24, cx, cy + dist, cx, cy, n); const a = acts.join(); up(24); return a; };
          out.ret = [ret(90, 0.3), ret(120, 0.3), ret(120, 0.4), ret(120, 0.5), ret(120, 0.4, true)];
          /* a return made in one big step, and a short move after a brief pause in the return, do not jump either */
          I.clearTouch(); acts.length = 0; st.grounded = true; dn(31, cx, cy); stroke(31, cx, cy, cx, cy + 60, 3); mv(31, cx, cy + 10); out.ret6 = acts.join(); up(31);
          acts.length = 0; dn(32, cx, cy); stroke(32, cx, cy, cx, cy + 160, 4); stroke(32, cx, cy + 160, cx, cy, 10); t += 0.105; stroke(32, cx, cy, cx, cy - 25, 2); out.ret6 += '|' + acts.join(); up(32);
          /* the steering finger's return after a fast-fall swipe keeps the steering, even drifting sideways */
          I.clearTouch(); st.grounded = false; dn(33, cx, cy); stroke(33, cx, cy, cx + 2 * R, cy); stroke(33, cx + 2 * R, cy, cx + 2 * R, cy + 50, 3); const k0 = aim();
          stroke(33, cx + 2 * R, cy + 50, cx + 2 * R - 15, cy, 6); out.retSteer = [k0, aim()]; up(33); st.grounded = true;
          acts.length = 0; st.grounded = true; dn(25, cx, cy); stroke(25, cx, cy, cx, cy + 90, 3); stroke(25, cx, cy + 90, cx, cy, 19); t += 0.2; stroke(25, cx, cy, cx, cy - 50, 3); out.ret.push(acts.join()); up(25);
          // BE4: repeated samples and one small stray step do not cancel a swipe
          acts.length = 0; dn(26, cx, cy); for (let k = 1; k <= 16; k++) mv(26, cx, cy - 6 * Math.ceil(k / 2), 0.008); const j1 = acts.length; up(26);
          acts.length = 0; dn(27, cx, cy); mv(27, cx, cy - 14); mv(27, cx + 5, cy - 14); mv(27, cx + 5, cy - 28); mv(27, cx + 5, cy - 42); const j2 = acts.length; up(27);
          out.jitter = [j1, j2]; st.grounded = true;
          // BF1: a down swipe's return never jumps, whatever the event timing: a dwell at the turn, one slow frame, a
          // jitter step, 10 Hz events; an up swipe's return in the air never fast-falls
          const rt = (f) => { I.clearTouch(); acts.length = 0; st.grounded = true; dn(40, cx, cy); stroke(40, cx, cy, cx, cy + 100, 5); f(); const a = acts.join(); up(40); return a; };
          const back = (n, dt) => { for (let k = 1; k <= n; k++) mv(40, cx, cy + 100 - 100 * k / n, dt); };
          out.bf1 = [rt(() => { t += 0.09; back(18, 0.016); }), rt(() => { back(6, 0.016); t += 0.12; back(12, 0.016); }),
            rt(() => { mv(40, cx, cy + 90); mv(40, cx, cy + 93); back(16, 0.016); }), rt(() => back(3, 0.1)), rt(() => { t += 0.3; back(18, 0.016); })];
          I.clearTouch(); acts.length = 0; st.grounded = false; dn(41, cx, cy); stroke(41, cx, cy, cx, cy - 100, 5); t += 0.12;
          for (let k = 1; k <= 18; k++) mv(41, cx, cy - 100 + 100 * k / 18); out.bf1.push(acts.join() + ':' + I.touchSwipeDrop()); up(41);
          // ...but a deliberate hold, a turn back, or going on past the start lets the same finger swipe again
          const again = (f) => { I.clearTouch(); acts.length = 0; st.grounded = false; I.touchAirborne(t); dn(42, cx, cy); stroke(42, cx, cy, cx, cy - 60, 3); f(); const r2 = I.touchSwipeDrop(); up(42); return r2; };
          out.bf1b = [again(() => { for (let k = 1; k <= 20; k++) mv(42, cx, cy - 60 + (k % 2), 0.016); stroke(42, cx, cy - 60, cx, cy - 10, 3); }),
            again(() => { stroke(42, cx, cy - 60, cx, cy - 40, 3, 0.05); stroke(42, cx, cy - 40, cx, cy - 50, 2, 0.05); stroke(42, cx, cy - 50, cx, cy, 3); }),
            again(() => stroke(42, cx, cy - 60, cx, cy + 60, 6, 0.04))];
          // BG1: a fast-fall swipe held until landing and then returned (accelerating, after a still or jittery hold, with a
          // slight overshoot) never jumps; nor does a rebound at the turn; a jump swipe's return after a pause never
          // fast-falls in the air; going on a full swipe past the start still swipes
          const acc = (id, x0, y0, y1, secs, hz) => { const n = Math.round(secs * hz); for (let k = 1; k <= n; k++) { const u = k / n; mv(id, x0, y0 + (y1 - y0) * u * u, 1 / hz); } };
          const bg = (hold, back, hz, jit, over) => { I.clearTouch(); acts.length = 0; st.grounded = false; I.touchAirborne(t); dn(50, cx, cy); stroke(50, cx, cy, cx, cy + 80, 4); const d0 = I.touchSwipeDrop();
            for (let k = 1; k <= Math.round(hold * hz); k++) { if (jit) mv(50, cx + (k % 2), cy + 80, 1 / hz); else t += 1 / hz; }
            st.grounded = true; I.touchLanded(t); acc(50, cx, cy + 80, cy - over, back, hz); const a = acts.join(); up(50); return d0 + ':' + a; };
          out.bg1 = [bg(0.2, 0.34, 60, false, 0), bg(0.3, 0.2, 60, true, 0), bg(0.4, 0.6, 120, false, 0), bg(0.3, 0.3, 120, true, 10), bg(0.25, 0.25, 30, false, 5)];
          /* a rebound at the turn of a down flick on the ground, then the return */
          I.clearTouch(); acts.length = 0; st.grounded = true; dn(51, cx, cy); stroke(51, cx, cy, cx, cy + 70, 3); stroke(51, cx, cy + 70, cx, cy + 62, 2, 0.02); stroke(51, cx, cy + 62, cx, cy + 70, 2, 0.02);
          stroke(51, cx, cy + 70, cx, cy, 4); out.bg1.push('reb:' + acts.join()); up(51);
          /* a jump swipe, a pause, and an accelerating return in the air */
          const bj = (pause, hz) => { I.clearTouch(); acts.length = 0; st.grounded = false; I.touchAirborne(t); dn(52, cx, cy); stroke(52, cx, cy, cx, cy - 80, 4); t += pause; acc(52, cx, cy - 80, cy + 5, 0.3, hz); const r2 = acts.join() + ':' + I.touchSwipeDrop(); up(52); return r2; };
          out.bg1.push(bj(0.2, 60), bj(0.4, 120));
          /* a full swipe on past the start still works: jump after a fast fall, fast fall after a jump */
          I.clearTouch(); acts.length = 0; st.grounded = false; dn(53, cx, cy); stroke(53, cx, cy, cx, cy + 80, 4); t += 0.3; st.grounded = true; I.touchLanded(); stroke(53, cx, cy + 80, cx, cy - 60, 8); out.bg1b = [acts.join()]; up(53);
          I.clearTouch(); acts.length = 0; st.grounded = false; dn(54, cx, cy); stroke(54, cx, cy, cx, cy - 80, 4); t += 0.3; stroke(54, cx, cy - 80, cx, cy + 60, 8); out.bg1b.push(acts.join() + ':' + I.touchSwipeDrop()); up(54); st.grounded = true;
          // BH1: a thumb that has settled at a new height (on the ground, still for SETTLE s, sideways steering allowed)
          // makes the opposite swipe again with a normal stroke
          I.clearTouch(); acts.length = 0; st.grounded = false; I.touchAirborne(t); dn(55, cx, cy); stroke(55, cx, cy, cx, cy + 80, 4);
          t += 0.3; st.grounded = true; I.touchLanded(t); t += 0.5; stroke(55, cx, cy + 80, cx + 40, cy + 82, 3); t += 0.05; stroke(55, cx + 40, cy + 82, cx + 40, cy + 82 - 60, 4);
          out.bh1 = [acts.join()]; up(55);
          /* a down swipe on the ground, a 0.5 s hold, then an up swipe jumps */
          I.clearTouch(); acts.length = 0; st.grounded = true; I.touchLanded(t); dn(56, cx, cy); stroke(56, cx, cy, cx, cy + 70, 3); t += 0.5; stroke(56, cx, cy + 70, cx, cy + 10, 4); out.bh1.push(acts.join()); up(56);
          /* a jump swipe, landing, the thumb resting up there, a new take-off: a down swipe fast-falls */
          I.clearTouch(); acts.length = 0; st.grounded = false; I.touchAirborne(t); dn(57, cx, cy); stroke(57, cx, cy, cx, cy - 80, 4); t += 0.6; st.grounded = true; I.touchLanded(t);
          t += 0.6; st.grounded = false; I.touchAirborne(t); t += 0.1; stroke(57, cx, cy - 80, cx, cy - 20, 4); out.bh1.push(acts.join() + ':' + I.touchSwipeDrop()); up(57);
          /* ...but re-centring within SETTLE of landing still never jumps (BG1) */
          I.clearTouch(); acts.length = 0; st.grounded = false; I.touchAirborne(t); dn(58, cx, cy); stroke(58, cx, cy, cx, cy + 80, 4); t += 1.0; st.grounded = true; I.touchLanded(t); t += 0.3;
          stroke(58, cx, cy + 80, cx, cy - 5, 5); out.bh1.push(acts.join()); up(58); st.grounded = true; I.touchLanded(t);
          // BF3: 120 / 240 Hz swipes with +-2 px sideways jitter
          const fast = (hz, px, secs) => { I.clearTouch(); acts.length = 0; dn(47, cx, cy); const n = Math.round(secs * hz); for (let k = 1; k <= n; k++) mv(47, cx + (k % 2 ? 2 : -2), cy - px * k / n, 1 / hz); up(47); return acts.length; };
          out.bf3 = [fast(120, 45, 0.14), fast(120, 60, 0.14), fast(240, 60, 0.1), fast(60, 45, 0.14)];
          // turning the device releases held fingers
          I.clearTouch(); dn(28, cx, cy); stroke(28, cx, cy, cx + 2 * R, cy); const o0 = aim(); window.dispatchEvent(new Event('orientationchange')); out.rot = [o0, aim(), T.pts.size];
          // touchcancel releases everything
          dn(9, cx, cy); stroke(9, cx, cy, cx + 2 * R, cy); const s7 = aim(); I._th.cancel(); out.cancel = [s7, aim(), T.pts.size];
        } finally { Input.onAction = oa; st.grounded = true; I.clearTouch(); }
        Main.quitToMenu();
        // the No-Jump Challenge hint leaves out jumping
        Main.startRun('nojump', { instant: true }); out.hint = touchHint(); Main.quitToMenu();
        // Settings → Controls: the touch line follows the Manual jump toggle at once
        UI.show('settings', { tab: 'controls' }); const line = () => document.querySelector('#ui .touch-hint-set').textContent;
        const h0 = line(); const tg = [...document.querySelectorAll('#ui label.f')].find((l) => /^Manual jump/.test(l.textContent)).querySelector('input');
        tg.click(); const h1 = line(); tg.click(); out.setHint = [h0, h1, line()]; UI.show('menu');
        out.hintNormal = touchHint();
        return out;
      });
      ok(r.fingers.join() === [195 + 120, 195 + 120, 90, 90, 195 - 60, ''].join(), 'a finger added while another steers takes over when it slides; lifting it hands back to the finger still down; lifting all stops: ' + JSON.stringify(r.fingers));
      ok(r.arc[0] === 195 + 120 && r.arc[1] === r.arc[0] && r.arc[2] === 1, 'a swipe with a sideways arc jumps once and keeps the aim: ' + JSON.stringify(r.arc));
      ok(r.sens[0] > 0 && r.sens[0] < r.sens[1] && r.sens[1] < r.sens[2] && r.sens[2] < 1, 'Touch sensitivity sets how firmly the target pulls: ' + JSON.stringify(r.sens));
      ok(r.sparse[0] === 0 && r.sparse[1] === 1, 'a late single move is not a swipe, a quick one is: ' + JSON.stringify(r.sparse));
      ok(r.flickUp[0] === 'jump' && r.flickUp[1] === false, 'flick up and back: one jump, no fast fall: ' + JSON.stringify(r.flickUp));
      ok(r.flickDown[0] === '' && r.flickDown[1] === true, 'flick down and back in the air: fast fall, no jump: ' + JSON.stringify(r.flickDown));
      ok(r.turn[0] === '' && r.turn[1] === true, 'a quick down stroke right after a small upward movement fast-falls: ' + JSON.stringify(r.turn));
      ok(r.prune[0] === 315 && r.prune[1] === 195 && !r.prune[2] && r.prune[3], 'a finger the browser no longer lists is released: ' + JSON.stringify(r.prune));

      ok(JSON.stringify(r.multi) === JSON.stringify([[52, 52], ['jump', 53, 54, 'jump'], [55, 0, 56], [62, 62]]), 'three fingers, a swiped thumb sliding, a drift at rest, a lift with two pending fingers (passes BQ3-BQ5, BR3): ' + JSON.stringify(r.multi));
      ok(r.flick2[0][0] === 'jump' && r.flick2[0][1] === 22 && r.flick2[0][2] === 315 && r.flick2[1].join() === [22, 315, 30, 320].join() && r.flick2[2].join() === [22, 315].join(), 'another finger\'s quick flick jumps and hands the steering back; a new touch without a swipe steers: ' + JSON.stringify(r.flick2));
      ok(r.ret6 === '|' && r.retSteer[0] === 315 && r.retSteer[1] === 315, 'a one-step return or a short move after a brief pause does not jump; the return keeps the aim: ' + JSON.stringify([r.ret6, r.retSteer]));
      ok(r.ret.slice(0, 5).every((a) => a === '') && r.ret[5] === 'jump', 'a down swipe and a slower return never jump; after a pause an up swipe does: ' + JSON.stringify(r.ret));
      ok(r.rot[0] === 315 && r.rot[1] === null && r.rot[2] === 0, 'turning the device releases held fingers: ' + JSON.stringify(r.rot));
      ok(/up to jump/.test(r.setHint[0]) && !/jump/.test(r.setHint[1]) && /up to jump/.test(r.setHint[2]), 'the settings touch line follows the Manual jump toggle: ' + JSON.stringify(r.setHint));
      ok(r.bf1.slice(0, 5).every((a) => a === '') && r.bf1[5] === 'jump:false', 'a swipe\'s return never swipes, whatever the timing (dwell, slow frame, jitter, 10 Hz, air): ' + JSON.stringify(r.bf1));
      ok(r.bf1b[0] === false && r.bf1b[1] === false && r.bf1b[2] === true, 'after a jump swipe the same finger fast-falls only past where the jump began (a hold or a turn back is not enough, pass BG1): ' + JSON.stringify(r.bf1b));
      ok(r.bg1.slice(0, 5).every((a) => a === 'true:') && r.bg1[5] === 'reb:' && r.bg1[6] === 'jump:false' && r.bg1[7] === 'jump:false', 'a fast fall held to landing and returned never jumps; a rebound never swipes; a jump\'s return after a pause never fast-falls: ' + JSON.stringify(r.bg1));
      ok(r.bg1b[0] === 'jump' && r.bg1b[1] === 'jump:true', 'a full swipe on past the start still swipes the other way: ' + JSON.stringify(r.bg1b));
      ok(r.bh1.join('|') === 'jump|jump|jump:true|', 'a settled thumb swipes the other way again; a quick re-centre after landing still never jumps: ' + JSON.stringify(r.bh1));

      ok(r.bf3.every((n) => n === 1), 'jittery swipes at 60, 120 and 240 Hz jump: ' + JSON.stringify(r.bf3));
      ok(r.jitter[0] === 1 && r.jitter[1] === 1, 'repeated samples or one stray step do not cancel a swipe: ' + JSON.stringify(r.jitter));
      ok(r.cancel[0] === 315 && r.cancel[1] === null && r.cancel[2] === 0, 'touchcancel releases everything: ' + JSON.stringify(r.cancel));
      ok(r.hint === 'Slide a finger anywhere to steer • Swipe down in the air to fast-fall.' && r.hintNormal === 'Slide a finger anywhere to steer • Swipe up to jump • Swipe down in the air to fast-fall.', 'No-Jump hint: ' + JSON.stringify([r.hint, r.hintNormal]));
      // a canvas swap mid-drag (Automatic dropping anti-aliasing): the finger still ends cleanly
      const cdp = await m.newCDPSession(p);
      const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
      await p.evaluate(() => { Main.startRun('classic', { instant: true }); Main.run.invincible = true; });
      await touch('touchStart', [[195, 500]]); await touch('touchMove', [[235, 500]]);
      const sw = await p.evaluate(() => { const old = Render.canvas; Render._createRenderer(!Render.aa); Main.rebindCanvas(); return [Input.touchAim(), old !== Render.canvas, old.isConnected, Main.state]; });
      await touch('touchMove', [[155, 500]]); const mid = await p.evaluate(() => Input.touchAim());
      await touch('touchEnd', []); const end = await p.evaluate(() => [Input.touchAim(), Input.touch.pts.size]);
      await p.evaluate(() => Main.quitToMenu());
      ok(sw[0] === 235 && sw[1] && !sw[2] && mid === 155 && end[0] === null && end[1] === 0, 'a canvas swap mid-drag keeps the finger working and releases it on lift: ' + JSON.stringify([sw, mid, end]));
    } finally { await m.close(); }
  });

  await t('absolute touch steering (emulated phones): same at 30 / 60 / 144 fps, no teleport, lethal courses navigated by finger placement in portrait and landscape, a touch-steered Daily run verifies', async () => {
    const { verify } = require('../server/verify');
    // Edge steering can survive the full recording on some courses (e.g. 2026-12-24).
    // Use a repeatable course with a collision, and verify it on the same simulated day.
    const dailyTime = Date.parse('2026-12-22T12:00:00Z');
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      const m = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
      const p = await m.newPage(); watch(p);
      try {
        await p.clock.setFixedTime(dailyTime);
        await p.goto(url);
        await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
        const r = await p.evaluate(() => {
          Save.data.settings.tutorialDone = true; const C = Save.data.settings.controls; C.touchSens = 1; C.manualJump = true; C.fastFall = true;
          const ap = Main.autoPause, rf = Render.frame; Main.autoPause = () => {}; Render.frame = () => {};
          const stage = document.getElementById('stage'), y = innerHeight * 0.75;
          const ev = (type, x) => { const tt = new Touch({ identifier: 1, target: stage, clientX: x, clientY: y }); stage.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [tt], changedTouches: [tt], cancelable: true, bubbles: true })); };
          const frames = (n, dt) => { for (let i = 0; i < n && !Main.run.over; i++) { Main.paused = false; Main.update(dt); } };
          const out = {};
          // the same touch at 30, 60 and 144 fps: the same path (the controller runs every physics step)
          out.fps = [1 / 30, 1 / 60, 1 / 144].map((dt) => { Main.startRun('classic', { instant: true, seed: 'FPS' }); Main.run.invincible = true; frames(Math.round(0.3 / dt), dt); ev('touchstart', innerWidth * 0.3);
            frames(Math.round(0.2 / dt), dt); const a = Main.run.st.x; frames(Math.round(0.8 / dt), dt); const o = [a, Main.run.st.x, Render.touchTarget(Main.run.st, innerWidth * 0.3)]; ev('touchend', 0); Main.quitToMenu(); return o; });
          // no teleport: per-step lateral movement stays within the physics' own speed limit
          Main.startRun('classic', { instant: true, seed: 'TEL' }); Main.run.invincible = true; frames(20, 1 / 60); ev('touchstart', innerWidth * 0.05);
          let maxStep = 0, px = Main.run.st.x; for (let i = 0; i < 60; i++) { frames(1, 1 / 60); const st = Main.run.st; maxStep = Math.max(maxStep, Math.abs(st.x - px) / (1 / 60) / (6 + 0.42 * st.vs)); px = st.x; }
          ev('touchend', 0); Main.quitToMenu(); out.tele = maxStep;
          // a finger beside the track (screen edges) holds the sphere at the track's edge: it never rolls off
          out.edge = [2, innerWidth - 2].map((fx) => { Main.startRun('classic', { instant: true, seed: 'EDGE' }); Main.run.invincible = true; frames(20, 1 / 60); ev('touchstart', fx);
            let minH = 0; for (let i = 0; i < 180; i++) { frames(1, 1 / 60); minH = Math.min(minH, Main.run.st.h); } const o = [+minH.toFixed(2), +Main.run.st.x.toFixed(2)]; ev('touchend', 0); Main.quitToMenu(); return o; });
          // a finger placed over the safe line ahead (inverse of the screen mapping), jumps through the jump action:
          // lethal Classic, Precision (narrow paths) and Rooftop (tunnels, roofs, gaps) for 25 s each
          const solve = (st, x) => { let lo = 0, hi = innerWidth; for (let i = 0; i < 22; i++) { const mm = (lo + hi) / 2; if (Render.touchTarget(st, mm) < x) lo = mm; else hi = mm; } return (lo + hi) / 2; };
          const drive = (mode, secs, opts) => { Main.startRun(mode, Object.assign({ instant: true }, opts)); const run = Main.run, st = run.st, roof = mode === 'rooftop'; let down = false;
            for (let f = 0; f < secs * 60 && !run.over && Main.state === 'playing'; f++) { const c = Bot.corr(st.s + st.vs * 0.22 + 1, roof); if (c != null) { ev(down ? 'touchmove' : 'touchstart', solve(st, c)); down = true; } if (Bot.wantJump(st, run.P)) Main.onAction('jump'); frames(1, 1 / 60); }
            ev('touchend', 0); return run; };
          out.nav = ['classic', 'precision', 'rooftop'].map((mode) => { const run = drive(mode, 25, { seed: 'NAV-' + mode }); const o = [mode, Math.floor(run.st.s), run.st.alive]; Main.quitToMenu(); return o; });
          // A Daily run steered only by touch, then held at the track edge until the crash.
          const run = drive('daily', 20, {}); Main.autopilot = false;
          if (!run.over) { ev('touchstart', innerWidth * 0.5); for (let i = 0; i < 600 && !run.over && Main.state === 'playing'; i++) { run.st.alive && ev('touchmove', run.st.x > 0 ? innerWidth : 0); frames(1, 1 / 60); } ev('touchend', 0); }
          for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
          out.daily = { day: run.dailyKey, gen: COURSE_GEN, inputs: run.rec.inputs.join(''), score: Scoring.score(run), alive: run.st.alive, dist: Math.floor(run.dist) };
          Main.quitToMenu(); Main.autoPause = ap; Render.frame = rf;
          return out;
        });
        const lbl = vp.width < vp.height ? 'portrait' : 'landscape';
        const f = r.fps;
        ok(f.every((o) => Math.abs(o[1] - o[2]) < 0.25) && Math.abs(f[0][1] - f[1][1]) < 0.05 && Math.abs(f[2][1] - f[1][1]) < 0.05 && Math.abs(f[0][0] - f[1][0]) < 0.08 && Math.abs(f[2][0] - f[1][0]) < 0.08, lbl + ': the same touch gives the same path at 30, 60 and 144 fps and reaches its target: ' + JSON.stringify(f));
        ok(r.edge.every((o) => o[0] > -1) && r.edge[0][1] < -2 && r.edge[1][1] > 2, lbl + ': a finger beside the track keeps the sphere at the edge, never off it: ' + JSON.stringify(r.edge));
        ok(r.tele <= 1.0001, lbl + ': the sphere travels to the target within the physics\' lateral speed (no teleport): ' + r.tele);
        ok(r.nav.every((o) => o[2] && o[1] > 600), lbl + ': lethal Classic, Precision and Rooftop navigated by finger placement alone: ' + JSON.stringify(r.nav));
        ok(r.daily.day === '2026-12-22', lbl + ': expected the fixed Daily course, got ' + r.daily.day);
        const v = verify({ day: r.daily.day, gen: r.daily.gen, inputs: r.daily.inputs, clientScore: r.daily.score }, dailyTime);
        ok(v.ok && v.score === r.daily.score && v.dist === r.daily.dist && !v.flagged && !r.daily.alive, lbl + ': a touch-steered Daily run verifies to the same score: ' + JSON.stringify([r.daily.score, r.daily.dist, r.daily.alive, v]));
      } finally { await m.close(); }
    }
  });

  block(3);
  for (const [part, title] of [
    ['a', 'touch mapping (pass BI, emulated phones): the drawn sphere settles under the finger at 30 / 60 / 144 fps, waits at the edge beyond the track; keys restore the desktop camera, the touch camera is reset per run; one clock; the edge clamp on synthetic rows'],
    ['b', 'touch mapping (passes BI, BJ, emulated phones): a finger held beyond the track never steers the sphere off it in lethal modes, Mirror World included'],
    ['c', 'touch mapping (pass BJ, emulated phones): during play the drawn sphere stays near a held finger'],
    ['d', 'touch mapping (passes BM, BN, emulated phones): a finger switching sides mid-run never steers the sphere under a rising tunnel ramp, into a raised lane or off split lanes'],
  ]) await t(title, async () => {
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      const m = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      const p = await m.newPage(); watch(p);
      try {
        await p.goto(url);
        await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
        const r = await p.evaluate((part) => {
          Save.data.settings.tutorialDone = true; const C = Save.data.settings.controls; C.touchSens = 1; C.manualJump = true;
          const ap = Main.autoPause; Main.autoPause = () => {};
          const stage = document.getElementById('stage'), y = innerHeight * 0.75;
          const ev = (type, x) => { const tt = new Touch({ identifier: 1, target: stage, clientX: x, clientY: y }); stage.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [tt], changedTouches: [tt], cancelable: true, bubbles: true })); };
          const frames = (n, dt) => { for (let i = 0; i < n && !Main.run.over; i++) { Main.paused = false; Main.update(dt); } };
          const V = new THREE.Vector3();
          // only the GPU draw is skipped (slow under software GL on CI runners): Render.frame, the camera and its matrices run
          const rr = Render._render; Render._render = () => {};
          const scr = (st) => { Render.camera.updateMatrixWorld(); const q = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]), O = Render.origin; V.set(q[0] - O[0], q[1] - O[1], q[2] - O[2]).project(Render.camera); const rc = Render.renderer.domElement.getBoundingClientRect(); return rc.left + (V.x + 1) / 2 * rc.width; };
          const out = { vis: [] };
          if (part === 'a') {
          // the real camera runs (Render.frame is not stubbed): where is the sphere drawn once the finger is held?
          for (const dt of [1 / 30, 1 / 60, 1 / 144]) for (const f of (dt === 1 / 60 ? [0.03, 0.3, 0.42, 0.5, 0.58, 0.7, 0.97] : [0.03, 0.42, 0.58, 0.97])) {
            Main.startRun('classic', { instant: true, seed: 'VIS' }); Main.run.invincible = true; frames(Math.round(0.5 / dt), dt);
            const fx = innerWidth * f; ev('touchstart', fx); frames(Math.round(3 / dt), dt);
            const st = Main.run.st, lo = Render.touchClamp(st, -99), hi = Render.touchClamp(st, 99), xt = Render.touchTarget(st, fx);
            out.vis.push({ fps: Math.round(1 / dt), f, fx: Math.round(fx), sx: Math.round(scr(st)), x: +st.x.toFixed(2), xt: +xt.toFixed(2), lo: +lo.toFixed(2), hi: +hi.toFixed(2), k: +Render.camK.toFixed(2) });
            ev('touchend', 0); Main.quitToMenu();
          }
          // keys after touch: the full follow camera returns (desktop / keyboard behaviour)
          Main.startRun('classic', { instant: true, seed: 'KEY' }); Main.run.invincible = true; ev('touchstart', innerWidth * 0.3); frames(60, 1 / 60); ev('touchend', 0);
          const k0 = [Render.touchCam, +Render.camK.toFixed(2)]; Input.down.add('ArrowLeft'); frames(10, 1 / 60); Input.down.delete('ArrowLeft'); frames(180, 1 / 60);
          out.keys = [k0, [Render.touchCam, +Render.camK.toFixed(3)]]; Main.quitToMenu();
          // an event time stamp on another time base (epoch milliseconds, as on some older mobile browsers) is replaced by
          // performance.now(), so swipe and settle timing compare like with like (pass BI)
          Main.startRun('classic', { instant: true, seed: 'CLK' }); Main.run.invincible = true;
          { const tt = new Touch({ identifier: 7, target: stage, clientX: 100, clientY: y }), e = new TouchEvent('touchstart', { touches: [tt], changedTouches: [tt], cancelable: true, bubbles: true });
            Object.defineProperty(e, 'timeStamp', { value: Date.now() }); stage.dispatchEvent(e);
            const pt = Input.touch.pts.get(7); out.clock = pt ? +(pt.t0 - performance.now() / 1000).toFixed(3) : null;
            const e2 = new TouchEvent('touchend', { touches: [], changedTouches: [tt], cancelable: true, bubbles: true }); stage.dispatchEvent(e2); }
          Main.quitToMenu();
          // the edge clamp on a synthetic stretch: a moving tile is taken where it will be when the sphere gets there,
          // a narrowing ahead limits the target, a row too narrow for the sphere holds it at the row's middle
          { Main.startRun('classic', { instant: true, seed: 'CLAMP' }); const st = Main.run.st, ra = Track.rowAt, m = PHYS.R + Render.TOUCH_MARGIN;
            const mv = { x0: -2, x1: 2, mv: 1.2, mf: 2, mp: 0.3 }, at = (s) => st.t + (s - st.s) / Math.max(st.vs, 1);
            const s0 = st.s + st.vs * Render.TOUCH_LEAD; // the window starts where the sphere will be once the controller responds (pass BK)
            // synthetic rows are shaped like real ones: a start position and flat tiles at the sphere's height (the clamp only counts
            // tiles the sphere can roll onto, pass BM)
            const synth = (rows) => { rows.forEach((r, i) => { r.s0 = s0 + i * ROW; for (const t of r.tiles) { if (t.h0 == null) t.h0 = st.h; if (t.h1 == null) t.h1 = st.h; } });
              Track.rowAt = (s) => { const i = Math.floor((s - s0) / ROW); return i >= 0 && i < rows.length ? rows[i] : null; }; };
            try {
              synth([{ tiles: [mv] }]);
              const want = 2 + Track.tileX(mv, at(s0)) - m;
              out.clampMv = [+Render.touchClamp(st, 99).toFixed(3), +want.toFixed(3)];
              synth([{ tiles: [{ x0: -4, x1: 4 }] }, { tiles: [{ x0: -4, x1: 4 }] }, { tiles: [{ x0: -1, x1: 4 }] }]);
              out.clampNarrow = [+Render.touchClamp(st, -99).toFixed(3), +(-1 + m).toFixed(3)];
              synth([{ tiles: [{ x0: 1, x1: 1.6 }] }, { tiles: [{ x0: -4, x1: 4 }] }]);
              out.clampMid = +Render.touchClamp(st, -99).toFixed(3);
            } finally { Track.rowAt = ra; }
            Main.quitToMenu(); }
          }
          if (part === 'b') {
          // a finger held beyond either side in lethal modes (narrowings, moving tiles, ramps, tunnels): never a fall
          const rf = Render.frame; Render.frame = () => {};
          out.edge = [];
          for (const mode of ['classic', 'precision', 'rooftop', 'hardcore']) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
            Main.startRun(mode, { instant: true, seed: 'EDGE' + k }); const run = Main.run, st = run.st; frames(10, 1 / 60);
            ev('touchstart', side < 0 ? 1 : innerWidth - 1);
            for (let i = 0; i < 20 * 60 && !run.over && Main.state === 'playing'; i++) { if (Bot.wantJump(st, run.P)) Main.onAction('jump'); frames(1, 1 / 60); }
            ev('touchend', 0); out.edge.push([mode, side, k, Math.floor(st.s), st.alive ? 'alive' : st.cause]); Main.quitToMenu();
          }
          // Mirror World: the finger is mirrored before the target is kept on the track, so held beyond either side it
          // still never steers the sphere off (pass BJ)
          C.invert = true; Input.cfg.invert = true;
          for (const mode of ['classic', 'precision']) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
            Main.startRun(mode, { instant: true, seed: 'MIR' + k }); const run = Main.run, st = run.st; frames(10, 1 / 60);
            ev('touchstart', side < 0 ? 1 : innerWidth - 1);
            for (let i = 0; i < 20 * 60 && !run.over && Main.state === 'playing'; i++) { if (Bot.wantJump(st, run.P)) Main.onAction('jump'); frames(1, 1 / 60); }
            ev('touchend', 0); out.edge.push(['mirror-' + mode, side, k, Math.floor(st.s), st.alive ? 'alive' : st.cause]); Main.quitToMenu();
          }
          Main.startRun('classic', { instant: true, seed: 'MIRD' }); Main.run.invincible = true; ev('touchstart', innerWidth * 0.2); frames(120, 1 / 60);
          out.mirrorX = +Main.run.st.x.toFixed(2); ev('touchend', 0); Main.quitToMenu();
          C.invert = false; Input.cfg.invert = false;
          // at full Hardcore speed (65-90 u/s) a finger held beside the track still never throws the sphere off at zigzags,
          // banks or islands: 120 s, invincible so every fall is counted (pass BK; these seeds fell 15-81 times before)
          out.fast = [];
          for (const seed of ['H8', 'H10']) for (const side of [-1, 1]) {
            Main.startRun('hardcore', { instant: true, seed }); const run = Main.run, st = run.st; run.invincible = true; frames(10, 1 / 60);
            ev('touchstart', side < 0 ? 2 : innerWidth - 2);
            for (let i = 0; i < 120 * 60 && !run.over && Main.state === 'playing'; i++) { if (Bot.wantJump(st, run.P)) Main.onAction('jump'); frames(1, 1 / 60); }
            ev('touchend', 0); out.fast.push([seed, side, Math.floor(st.s), Math.round(st.maxSpeed), run.recovers]); Main.quitToMenu();
          }
          // low gravity at high speed (Practice, gravity 0.4-0.5): the lead must not skip the whole track across a long gap
          // and send the target to the side (pass BL; 60 falls in 8 such runs before)
          { const P0 = Save.data.settings.practice; out.lowG = [];
            for (const g of [0.4, 0.5]) for (const side of [-1, 1]) {
              Save.data.settings.practice = Object.assign({}, P0, { gravity: g, accel: 3 });
              Main.startRun('practice', { instant: true, seed: 'LG' + g }); const run = Main.run, st = run.st; run.invincible = true; frames(10, 1 / 60);
              ev('touchstart', side < 0 ? 2 : innerWidth - 2);
              for (let i = 0; i < 90 * 60 && !run.over && Main.state === 'playing'; i++) { if (Bot.wantJump(st, run.P)) Main.onAction('jump'); Main.run.lastInput = Main.run.time; frames(1, 1 / 60); }
              ev('touchend', 0); out.lowG.push([g, side, Math.floor(st.s), Math.round(st.maxSpeed), run.recovers]); Main.quitToMenu();
            }
            Save.data.settings.practice = P0; }
          // Zen: a finger held perfectly still is idle like a held key, so Zen pauses itself (pass BK)
          Main.startRun('zen', { instant: true, seed: 'ZI' }); ev('touchstart', innerWidth * 0.4);
          for (let i = 0; i < 40 * 60 && Main.state === 'playing'; i++) { Main.update(1 / 60); }
          out.zenIdle = [Main.state, +Main.run.time.toFixed(1)]; ev('touchend', 0); Main.quitToMenu();
          Render.frame = rf;
          }
          if (part === 'd') {
          // the finger switches sides every 1.7 s, so the sphere is often in one lane while a side ramp or roof beside it has
          // already risen: the clamp must only count tiles the sphere can roll onto (pass BM: 3 falls in 16 Classic runs,
          // about 50 in tunnel-only Practice courses before). Invincible, so every fall is counted.
          const rf = Render.frame; Render.frame = () => {}; out.sw = [];
          const swRun = (label, len) => { const run = Main.run, st = run.st; run.invincible = true; frames(10, 1 / 60);
            for (let i = 0; i < len * 60 && !run.over && Main.state === 'playing'; i++) {
              if (i % 102 === 0) { if (i) ev('touchend', 0); ev('touchstart', (i / 102) % 2 ? 2 : innerWidth - 2); }
              if (Bot.wantJump(st, run.P)) Main.onAction('jump'); Main.run.lastInput = Main.run.time; frames(1, 1 / 60); }
            ev('touchend', 0); out.sw.push([label, Math.floor(st.s), run.recovers]); Main.quitToMenu(); };
          Main.startRun('classic', { instant: true, seed: 'RSV6VWAA' }); swRun('classic RSV6VWAA', 60);
          const P0 = Save.data.settings.practice;
          for (const tv of ['standard', 'narrow', 'ramps', 'sloped', 'chain', 'split']) {
            Save.data.settings.practice = Object.assign({}, P0, { segments: ['tunnel'], tunnel: tv, startSpeed: 30, accel: 1, invincible: false });
            Main.startRun('practice', { instant: true, seed: 'SW' + tv }); swRun('practice ' + tv, 30);
          }
          // raised lanes (terraces, elevated blocks) at 40 u/s, lethal: the target never crosses a raised lane's side face while
          // it is still beside the sphere (pass BN: wall crashes in 7-8 of 8 seeds before)
          out.terr = [];
          for (const seg of ['terrace', 'elevated']) for (let k = 0; k < 2; k++) {
            Save.data.settings.practice = Object.assign({}, P0, { segments: [seg], tunnel: '', startSpeed: 40, accel: 0, invincible: false, checkpoints: false });
            Main.startRun('practice', { instant: true, seed: 'TR' + seg + k }); const run = Main.run, st = run.st; frames(10, 1 / 60);
            for (let i = 0; i < 30 * 60 && !run.over && Main.state === 'playing'; i++) {
              if (i % 102 === 0) { if (i) ev('touchend', 0); ev('touchstart', (i / 102) % 2 ? 2 : innerWidth - 2); }
              Main.run.lastInput = Main.run.time; frames(1, 1 / 60); }
            ev('touchend', 0); out.terr.push([seg, k, Math.floor(st.s), st.alive ? 'alive' : st.cause]); Main.quitToMenu();
          }
          // low touch sensitivity: crossing between split lanes keeps the brisk response (pass BN: the stronger damping of
          // 1.12.48 crept over the gaps at sensitivity below 1)
          C.touchSens = 0.5; Input.cfg.touchSens = 0.5;
          for (const seed of ['RSV6VWAA', 'N42F3H8L']) { Main.startRun('classic', { instant: true, seed }); swRun('classic ' + seed + ' touch 0.5', 60); }
          C.touchSens = 1; Input.cfg.touchSens = 1;
          Save.data.settings.practice = P0; Render.frame = rf;
          }
          if (part === 'a') {
          // the touch camera does not outlive the run: the menu demo and the next run start with the full follow camera
          Main.startRun('classic', { instant: true, seed: 'CAM' }); Main.run.invincible = true; ev('touchstart', innerWidth * 0.4); frames(60, 1 / 60); ev('touchend', 0);
          const c0 = [Render.touchCam, +Render.camK.toFixed(2)];
          Main.startRun('classic', { instant: true, seed: 'CAM' }); frames(30, 1 / 60); const c2 = [Render.touchCam, Render.camK]; // a restart, straight from the run
          ev('touchstart', innerWidth * 0.4); frames(60, 1 / 60); ev('touchend', 0); Main.quitToMenu(); const c1 = [Render.touchCam, Render.camK];
          out.camReset = [c0, c1, c2];
          }
          if (part === 'c') {
          // during play (curves, slopes, speed changes) the drawn sphere stays close to a held finger (pass BJ)
          out.drift = [0.4, 0.6].map((f) => { Main.startRun('classic', { instant: true, seed: 'GP' + f }); Main.run.invincible = true; frames(30, 1 / 60);
            const fx = innerWidth * f, e = []; ev('touchstart', fx); frames(120, 1 / 60);
            for (let i = 0; i < 20 * 60 && !Main.run.over; i++) { frames(1, 1 / 60); const st = Main.run.st; if (!st.grounded || !st.alive) continue;
              const lo = Render.touchClamp(st, -99), hi = Render.touchClamp(st, 99), xt = Render.touchTarget(st, fx); if (xt <= lo + 0.05 || xt >= hi - 0.05) continue; e.push(Math.abs(scr(st) - fx)); }
            ev('touchend', 0); Main.quitToMenu(); e.sort((a, b) => a - b); return [e.length, +e[Math.floor(e.length / 2)].toFixed(1), +e[Math.floor(e.length * 0.95)].toFixed(1)]; });
          }
          Main.autoPause = ap; Render._render = rr;
          return out;
        }, part);
        const lbl = vp.width < vp.height ? 'portrait' : 'landscape';
        if (part === 'b') ok(r.fast.every((o) => o[4] === 0 && o[3] >= 65 && o[2] > 6000), lbl + ': at full Hardcore speed a finger held beside the track never throws the sphere off (seed, side, m, top speed, falls): ' + JSON.stringify(r.fast));
        if (part === 'b') ok(r.lowG.every((o) => o[4] === 0 && o[3] >= 75), lbl + ': low gravity at high speed: a finger held beside the track never steers the sphere off (gravity, side, m, top speed, falls): ' + JSON.stringify(r.lowG));
        if (part === 'b') ok(r.zenIdle[0] === 'paused' && r.zenIdle[1] < 32, lbl + ': in Zen a still finger counts as idle (paused at ~30 s): ' + JSON.stringify(r.zenIdle));
        if (part === 'd') ok(r.terr.every((o) => o[3] === 'alive' || (o[3] !== 'wall' && o[3] !== 'fall')), lbl + ': a finger switching sides on terraces and raised lanes never drives the sphere into a lane\'s side or off (segment, run, m, end): ' + JSON.stringify(r.terr));
        if (part === 'd') ok(r.sw.length === 9 && r.sw.every((o) => o[2] === 0 && o[1] > 500), lbl + ': a finger switching sides mid-run never steers the sphere off (run, m, falls): ' + JSON.stringify(r.sw));
        if (part === 'b') ok(r.mirrorX > 1, lbl + ': in Mirror World a finger on the left steers to the right: ' + r.mirrorX);
        if (part === 'a') ok(r.camReset[0][0] === true && r.camReset[1][0] === false && r.camReset[1][1] === 1 && r.camReset[2][0] === false && r.camReset[2][1] === 1, lbl + ': the touch camera is reset for the menu and the next run: ' + JSON.stringify(r.camReset));
        if (part === 'c') ok(r.drift.every((d) => d[0] > 100 && d[1] <= 6 && d[2] <= 30), lbl + ': during 20 s of play the drawn sphere stays near a held finger (count, median px, 95th percentile px): ' + JSON.stringify(r.drift));
        const inside = r.vis.filter((o) => o.xt > o.lo + 0.05 && o.xt < o.hi - 0.05), held = r.vis.filter((o) => !inside.includes(o));
        if (part === 'a') ok(inside.length >= 7 && inside.every((o) => Math.abs(o.sx - o.fx) <= 3 && Math.abs(o.k - 0.3) < 0.02), lbl + ': over the track the sphere is drawn under the finger (within 3 px) at 30 / 60 / 144 fps: ' + JSON.stringify(inside));
        if (part === 'a') ok(held.every((o) => (o.f < 0.5 ? Math.abs(o.x - o.lo) : Math.abs(o.x - o.hi)) < 0.1 && (o.f < 0.5 ? o.sx >= o.fx - 1 : o.sx <= o.fx + 1)), lbl + ': beyond the track the sphere waits at the edge nearest the finger: ' + JSON.stringify(held));
        if (part === 'a') ok(r.keys[0][0] === true && r.keys[0][1] < 0.5 && r.keys[1][0] === false && r.keys[1][1] > 0.99, lbl + ': steering with the keys after touching brings back the full follow camera: ' + JSON.stringify(r.keys));
        if (part === 'a') ok(Math.abs(r.clampMv[0] - r.clampMv[1]) < 1e-3 && Math.abs(r.clampNarrow[0] - r.clampNarrow[1]) < 1e-3 && Math.abs(r.clampMid - 1.3) < 1e-3, lbl + ': the edge clamp follows a moving tile, a narrowing ahead, and holds a too-narrow row at its middle: ' + JSON.stringify([r.clampMv, r.clampNarrow, r.clampMid]));
        if (part === 'a') ok(r.clock !== null && Math.abs(r.clock) < 0.5, lbl + ': touch times use one clock: ' + r.clock);
        const falls = (r.edge || []).filter((o) => o[4] === 'fall');
        if (part === 'b') ok(!falls.length, lbl + ': a finger held beyond the track never steers the sphere off it (lethal Classic, Precision, Rooftop, Hardcore; other crashes are the obstacles\' doing): ' + JSON.stringify(r.edge));
      } finally { await m.close(); }
    }
  });

  await t('touch (pass BK, emulated phone, CDP touch): a tap begun during the death animation does not press a results-screen button', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await m.newPage(); watch(p);
    try {
      await p.goto(url);
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 45000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.loop = () => {}; Main.autoPause = () => {}; window.step = (n) => { for (let i = 0; i < n; i++) { Main.paused = false; Main.update(1 / 60); } }; });
      const cdp = await p.context().newCDPSession(p);
      const pos = await p.evaluate(() => { Main.startRun('classic', { instant: true }); step(20); Physics._die(Main.run.st, Main.ev, 'crash'); Main.die(Main.run, 'crash', [0, 0, 0]); step(40);
        UI.show('results', { run: Main.run, sum: { score: 0, dist: 0, time: 0, maxSpeed: 0, xp: 0, nearMisses: 0, perfects: 0, shards: 0, bestCombo: 0 } });
        const b = [...document.querySelectorAll('#ui button')].find((q) => q.textContent === 'Restart').getBoundingClientRect(); UI.show(null); return [b.left + b.width / 2, b.top + b.height / 2]; });
      const s0 = await p.evaluate(() => Main.state);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pos[0], y: pos[1] }] });
      await p.evaluate(() => step(40)); const s1 = await p.evaluate(() => [Main.state, UI.current]);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(400);
      const s2 = await p.evaluate(() => [Main.state, UI.current]);
      ok(s0 === 'dying' && s1[1] === 'results' && s2[0] === 'over' && s2[1] === 'results', 'the results screen stays up: ' + JSON.stringify([s0, s1, s2]));
    } finally { await m.close(); }
  });

  await t('desktop: clickable on-screen arrows (On-screen buttons: Always) still steer with the mouse; keyboard steering unchanged', async () => {
    await ev(() => { Save.data.settings.tutorialDone = true; Save.data.settings.controls.touchButtons = 'on'; Main.startRun('classic', { instant: true }); Main.run.invincible = true; UI.touchButtons(); });
    await wait(200);
    const vis = await ev(() => ['.tleft', '.tright', '.tjump', '.tdrop'].map((q) => getComputedStyle(document.querySelector('#touchpad ' + q)).display !== 'none'));
    const bx = await ev(() => { const r = document.querySelector('#touchpad .tright').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.move(bx[0], bx[1]); await page.mouse.down(); const s1 = await ev(() => Input.steer()); await page.mouse.up(); const s2 = await ev(() => Input.steer());
    await page.keyboard.down('ArrowLeft'); const k1 = await ev(() => Input.steer()); await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('KeyD'); const k2 = await ev(() => Input.steer()); await page.keyboard.up('KeyD');
    await ev(() => { Save.data.settings.controls.touchButtons = 'auto'; UI.touchButtons(); Main.quitToMenu(); });
    ok(vis.every(Boolean), 'arrows, jump and fast-fall buttons shown: ' + JSON.stringify(vis));
    ok(s1 > 0 && s2 === 0, 'mouse on the right arrow steers right, release stops: ' + JSON.stringify([s1, s2]));
    ok(k1 === -1 && k2 === 1, 'keyboard steering unchanged: ' + JSON.stringify([k1, k2]));
    await toMenu();
  });

  // ---- 2.1: revives, the shard wallet, the Ranked / Unranked switch and the ad adapter
  // plays a run in the page with the real controller: steering hard right until the run crashes, offering a revive
  // (paid as `pay` says) each time it is offered, then the run's recording and score for the server's verifier
  const reviveRun = (mode, unranked, pay, maxRevives = 9) => ev(([mode, unranked, pay, maxRevives]) => {
    Save.data.settings.tutorialDone = true; Save.data.settings.unranked = unranked;
    const ap = Main.autoPause, rf = Render.frame, isr = Input.steer; Main.autoPause = () => {}; Render.frame = () => {};
    Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer;
    Main.startRun(mode, { instant: true }); const run = Main.run;
    let off = false, offers = 0, paid = 0; const states = [];
    Input.steer = () => (off ? 1 : clamp(Bot.steer(run.st, run.P, true), -1, 1));
    for (let f = 0; f < 20000 && Main.run === run && Main.state !== 'over'; f++) {
      Main.paused = false; if (Main.state === 'paused') Main.resume();
      off = f % 600 > 300; // a few seconds on the bot, then off the edge
      if (Main.state === 'revive') {
        offers++; states.push(UI.current + ':' + !!document.querySelector('#revive-shards:not([disabled])') + ':' + !!document.querySelector('#revive-ad'));
        if (pay === 'shards' && offers <= maxRevives && !document.querySelector('#revive-shards').disabled) { document.querySelector('#revive-shards').click(); paid++; } else Main.declineRevive();
        continue;
      }
      Main.update(1 / 60);
    }
    const out = { mode, state: Main.state, screen: UI.current, offers, paid, states, revives: run.revives, max: run.reviveMax, unranked: run.unranked, key: run.key, board: Online.boardOf(run),
      day: run.dailyKey, seed: run.seed, week: run.weekKey, tt: run.timeLimit, inputs: run.rec.inputs.join(''), score: Scoring.score(run), dist: Math.floor(run.dist), time: run.time,
      wallet: Save.data.wallet.shards, sim: SIM_REV, gen: COURSE_GEN, resText: (document.querySelector('#ui .res-kv') || {}).textContent || '' };
    Main.autoPause = ap; Render.frame = rf; Input.steer = isr; Main.offerRevive = () => false; Main.canOffer = () => false; Save.data.settings.unranked = false;
    return out;
  }, [mode, unranked, pay, maxRevives]);

  await t('2.1 revive: a ranked run is revived once for shards, re-plays on the server, and shows it in the results', async () => {
    const { verifyRun } = require('../server/verify');
    await ev(() => { Save.data.wallet.shards = 1000; });
    const r = await reviveRun('classic', false, 'shards');
    ok(r.offers === 1 && r.revives === 1 && r.max === 1 && r.state === 'over' && r.screen === 'results', 'one offer, one revive, then the results: ' + JSON.stringify([r.offers, r.revives, r.max, r.state, r.screen]));
    ok(r.states[0] === 'revive:true:false', 'the offer screen, shards button on, no ad button without an ad provider: ' + r.states[0]);
    ok(r.wallet >= 900 && r.wallet < 1000, 'the ranked revive cost 100 shards (the wallet then gains the run\'s own shards): ' + r.wallet);
    ok((r.inputs.match(/!/g) || []).length === 1 && r.key === 'classic' && r.board === 'classic', 'one revive mark; ranked keys: ' + JSON.stringify([r.key, r.board]));
    ok(/1 of 1\s*Revives/.test(r.resText) && /◆ [\d,]+\s*Shard wallet/.test(r.resText), 'the results list the revive and the wallet: ' + r.resText.slice(0, 200));
    const v = verifyRun({ mode: 'classic', seed: r.seed, gen: r.gen, sim: r.sim, inputs: r.inputs, clientScore: r.score });
    ok(v.ok && v.score === r.score && v.dist === r.dist && v.time === r.time && v.revives === 1 && !v.flagged && v.board === 'classic', 'the server re-plays the revived run to the same score: ' + JSON.stringify([r.score, r.dist, r.time, v]));
    await toMenu();
  });

  await t('2.1 revive: unranked runs (main menu switch) revive three times at 50 / 100 / 200 and go on their own boards', async () => {
    const { verifyRun } = require('../server/verify');
    await toMenu();
    const sw0 = await ev(() => { const b = document.querySelector('#rank-switch'); const r = b.getBoundingClientRect(); return { checked: b.getAttribute('aria-checked'), right: innerWidth - r.right, top: r.top, role: b.getAttribute('role') }; });
    await ev(() => document.querySelector('#rank-switch').click());
    const sw1 = await ev(() => ({ checked: document.querySelector('#rank-switch').getAttribute('aria-checked'), u: Save.data.settings.unranked }));
    ok(sw0.role === 'switch' && sw0.checked === 'true' && sw0.right < 60 && sw0.top < 60 && sw1.checked === 'false' && sw1.u === true, 'the switch sits at the top right and turns unranked on: ' + JSON.stringify([sw0, sw1]));
    await ev(() => document.querySelector('#rank-switch').click());
    await ev(() => { Save.data.wallet.shards = 350; Save.data.daily.history = {}; Save.data.daily.best = 0; Save.data.daily.date = ''; });
    const r = await reviveRun('daily', true, 'shards');
    ok(r.offers >= 3 && r.revives === 3 && r.max === 3 && r.state === 'over', 'three revives on an unranked run: ' + JSON.stringify([r.offers, r.revives, r.max, r.state]));
    ok(r.key === 'u-daily' && r.board === 'u-' + r.day, 'unranked keys: ' + JSON.stringify([r.key, r.board]));
    const after = await ev(() => ({ rec: !!Save.data.records['u-daily'], daily: Save.data.daily.best, hist: Object.keys(Save.data.daily.history).length }));
    ok(after.rec && after.daily === 0 && after.hist === 0, 'an unranked Daily run keeps its own record, not today\'s Daily best: ' + JSON.stringify(after));
    ok(r.wallet < 350 && r.wallet >= 0, 'the three revives cost 350 shards in all (the wallet then gains the run\'s shards): ' + r.wallet);
    const v = verifyRun({ mode: 'daily', day: r.day, gen: r.gen, sim: r.sim, inputs: r.inputs, clientScore: r.score, unranked: true });
    ok(v.ok && v.score === r.score && v.revives === 3 && v.board === 'u-' + r.day && !v.flagged, 'the server re-plays the unranked Daily run onto its unranked board: ' + JSON.stringify([r.score, v]));
    const vr = verifyRun({ mode: 'daily', day: r.day, gen: r.gen, sim: r.sim, inputs: r.inputs, clientScore: r.score });
    ok(!vr.ok, 'the same run is refused on the ranked Daily board (three revives): ' + JSON.stringify(vr));
    await toMenu();
  });

  await t('2.1.4 look: the wallet on the play screen (top left, clear of the score); the offer shows the score, pips, a bar toward the price and what the revive gained', async () => {
    const h = await ev(() => { Save.data.settings.unranked = false; Save.data.wallet.shards = 12345; Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false;
      const box = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom]; }, o = {};
      Main.startRun('classic', { instant: true }); for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.run.shards = 7; UI.updateHud(Main.run, 60);
      o.txt = document.querySelector('.hud-wallet').textContent; o.w = box('.hud-wallet'); o.s = box('.hud-score'); o.p = box('.hud-pause'); o.vw = innerWidth; Main.quitToMenu();
      Main.startRun('practice', { instant: true }); Main.run.shards = 7; UI.updateHud(Main.run, 60); o.prac = document.querySelector('.hud-wallet').textContent; Main.quitToMenu();
      o.big = [99999, 100000, 999999, 1234567, 999999999, 1e9].map((n) => { Save.data.wallet.shards = n; Main.startRun('practice', { instant: true }); UI.updateHud(Main.run, 60); const t = document.querySelector('.hud-wallet').textContent; Main.quitToMenu(); return t; });
      return o; });
    ok(h.big.join() === '◆ 99,999,◆ 100K,◆ 999K,◆ 1.2M,◆ 999.9M,◆ 1B', 'from 100,000 the play-screen wallet is shortened, rounded down: ' + JSON.stringify(h.big));
    ok(h.txt === '◆ 12,352' && h.prac === '◆ 12,345', 'the play screen shows the wallet with this run\'s shards where the run counts, the wallet alone in Practice: ' + JSON.stringify([h.txt, h.prac]));
    ok(h.w[0] >= 0 && h.w[0] < h.vw / 4 && h.w[2] < 80 && h.w[1] <= h.s[0] && h.w[1] <= h.p[0], 'it sits at the top left, clear of the score and the pause button: ' + JSON.stringify([h.w, h.s, h.p]));
    const r = await ev(async () => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; const o = {};
      const crash = (sh, unr, n) => { Save.data.wallet.shards = sh; Save.data.settings.unranked = unr; Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 240; i++) Main.update(1 / 60); run.shards = 0; /* the wallet alone: a run's own shards count too since 2.1.5 */ run.revives = n; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); return run; };
      const q = (s) => document.querySelector(s);
      let run = crash(30, false, 0);
      o.a = [Main.state, q('.rv-score b').textContent === fmtNum(Scoring.score(run)), q('.rv-head .tag').textContent, q('.rv-pips').children.length, q('.rv-pips .on') ? 1 : 0, q('.rv-left').textContent, q('.rv-bar i').style.width, q('#revive-shards').disabled, q('#revive-shards').textContent, getComputedStyle(q('#revive-shards')).borderTopStyle];
      Main.declineRevive(); Main.quitToMenu();
      run = crash(260, true, 1);
      o.b = [Main.state, q('.rv-head .tag').textContent, q('.rv-pips').children.length, document.querySelectorAll('.rv-pips .on').length, q('.rv-left').textContent, !!q('.rv-bar'), q('#revive-shards').disabled, q('#revive-wallet').textContent];
      const at = Scoring.score(run); Main.revive('shards'); for (let i = 0; i < 400 && Main.state !== 'playing'; i++) Main.update(1 / 60);
      o.c = [Main.state, run.crashScore === at]; Main.offerRevive = () => false; Main.canOffer = () => false;
      Main.endRun('crash'); o.res = q('#screen') ? q('#screen').textContent : document.body.textContent; o.want = (Main.lastSummary.score >= at ? '+' : '−') + fmtNum(Math.abs(Main.lastSummary.score - at));
      Save.data.settings.unranked = false; Main.quitToMenu(); return o; });
    ok(r.a[0] === 'revive' && r.a[1] && r.a[2] === 'Ranked' && r.a[3] === 1 && r.a[4] === 1 && /One revive per ranked run/.test(r.a[5]) && r.a[6] === '30%' && r.a[7] === true && /Revive for ◆ 100 shards/.test(r.a[8]) && r.a[9] === 'dashed', 'ranked with 30 shards: score, one pip, a bar at 30% and a locked (dashed) button: ' + JSON.stringify(r.a));
    ok(r.b[0] === 'revive' && r.b[1] === 'Unranked' && r.b[2] === 3 && r.b[3] === 2 && /2 revives left/.test(r.b[4]) && r.b[5] === false && r.b[6] === false && /260 shards/.test(r.b[7]), 'unranked after one revive: three pips, two lit, no bar, the button on: ' + JSON.stringify(r.b));
    ok(r.c[0] === 'playing' && r.c[1] && r.res.includes(r.want) && /Since the revive/.test(r.res), 'the results say what the revive gained (' + r.want + '): ' + JSON.stringify(r.c));
  });

  await t('2.1.6 results on a phone: the personal best stays on one line inside its box and the big score shrinks beside it', async () => {
    const vp = page.viewportSize(); await page.setViewportSize({ width: 390, height: 844 });
    try {
      const r = await ev(() => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false; const out = [];
        for (const bon of [11000, 9999000]) { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.run.bonus = bon; Main.endRun('crash');
          const q = (s) => document.querySelector(s), tx = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g; }, B = q('.res-pbbox').getBoundingClientRect(), pb = q('.res-pbbox b'), big = q('.big-score');
          out.push({ pbLines: tx(pb).getClientRects().length, pbIn: tx(pb).getBoundingClientRect().right <= B.right + 0.5 && tx(q('.res-pbbox .lab').lastChild).getBoundingClientRect().right <= B.right + 0.5, bigLines: tx(big).getClientRects().length, clear: tx(big).getBoundingClientRect().right <= B.left, pb: pb.textContent, big: big.textContent, lab: q('.res-pbbox .lab').textContent });
          Main.quitToMenu(); }
        return out; });
      for (const x of r) ok(x.pbLines === 1 && x.pbIn && x.bigLines === 1 && x.clear && x.lab === 'Personal best' && x.pb === x.big, 'one line each, the best inside its box, the score clear of it: ' + JSON.stringify(x));
    } finally { await page.setViewportSize(vp); await page.waitForTimeout(200); }
  });

  // Digits of 0.753 em, a fifth wider than the style sheet's sizes assume, whatever font this machine draws the game in (a
  // fixed letter-spacing was not enough with an Arial-like fallback: review of the 2.1.7 work). Removed with #wide-test
  const wideDigits = () => {
    if (document.getElementById('wide-test')) return;
    const m = document.createElement('b'); m.className = 'big-score'; m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;letter-spacing:0'; m.textContent = '0123456789'; document.body.append(m); const adv = m.getBoundingClientRect().width / 1000; m.remove();
    const st = document.createElement('style'); st.id = 'wide-test'; st.textContent = '.big-score, .res-pbbox b { letter-spacing: ' + Math.max(0, 0.753 - adv).toFixed(3) + 'em }'; document.head.append(st); window.__digit = adv;
  };
  // a new window size, and the page's own resize listeners have run (CI's runner delivered the event after a fixed 250 ms)
  const resizeTo = async (width, height) => {
    const v = page.viewportSize(); if (v.width === width && v.height === height) return;
    const n = await ev(() => { if (window.__rsz == null) { window.__rsz = 0; window.addEventListener('resize', () => { window.__rsz++; }); } return window.__rsz; });
    await page.setViewportSize({ width, height }); await page.waitForFunction((k) => window.__rsz > k, n, { timeout: 30000 }); await page.waitForTimeout(60);
  };
  await t('2.1.7 results in a wider font: the final score and the best are measured and brought down to one line each, also after the window changes', async () => {
    const vp = page.viewportSize();
    try {
      const out = [];
      for (const [w, h] of [[390, 844], [320, 568], [1280, 720]]) {
        await resizeTo(w, h); await ev(wideDigits);
        out.push(await ev(async (w) => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false; const res = [];
          const q = (s) => document.querySelector(s), tx = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g; };
          const lines = (e) => new Set([...tx(e).getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top))).size;
          const look = (tag) => { const big = q('.big-score'), pb = q('.res-pbbox b'), F = (getComputedStyle(q('.res-final')).display === 'contents' ? q('.res-big') : q('.res-final')).getBoundingClientRect(), B = q('.res-pbbox').getBoundingClientRect(), T = tx(big).getBoundingClientRect(), P = tx(pb).getBoundingClientRect(), R = q('#ui .res-main .btn.primary').getBoundingClientRect();
            const meet = T.right > B.left + 0.5 && T.left < B.right - 0.5 && T.bottom > B.top + 0.5 && T.top < B.bottom - 0.5;
            return { tag, w, bigLines: lines(big), pbLines: lines(pb), bigIn: T.right <= F.right + 0.6 && T.left >= F.left - 0.6, pbIn: P.right <= B.right + 0.6 && P.left >= B.left - 0.6, meet, px: parseFloat(getComputedStyle(big).fontSize), fitted: !!big.style.fontSize, restart: R.bottom <= innerHeight + 0.5 && R.top >= 0 }; };
          for (const bon of [1900, 12345000]) { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.run.bonus = bon; Main.endRun('crash'); res.push(look('score ' + q('.big-score').textContent)); if (bon < 2000) Main.quitToMenu(); } // (the last results screen stays up for the window changes below)
          return res; }, w));
      }
      // the last results screen is still up at 1280: a narrower window and back, without a rebuild
      await resizeTo(360, 640);
      const narrow = await ev(() => { const q = (s) => document.querySelector(s), g = document.createRange(); g.selectNodeContents(q('.big-score')); const T = g.getBoundingClientRect(), F = (getComputedStyle(q('.res-final')).display === 'contents' ? q('.res-big') : q('.res-final')).getBoundingClientRect(), B = q('.res-pbbox').getBoundingClientRect();
        return { in: T.right <= F.right + 0.6, lines: new Set([...g.getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top))).size, clear: !(T.right > B.left + 0.5 && T.left < B.right - 0.5 && T.bottom > B.top + 0.5 && T.top < B.bottom - 0.5), px: parseFloat(getComputedStyle(q('.big-score')).fontSize) }; });
      await resizeTo(1280, 720);
      const wideAgain = await ev(() => { const big = document.querySelector('.big-score'), px = parseFloat(getComputedStyle(big).fontSize); document.getElementById('wide-test').remove(); UI.fitLines(); const plain = { px: parseFloat(getComputedStyle(big).fontSize), fitted: !!big.style.fontSize, digit: window.__digit }; Main.quitToMenu(); return { px, plain }; });
      for (const x of out.flat()) ok(x.bigLines === 1 && x.pbLines === 1 && x.bigIn && x.pbIn && !x.meet && x.px >= 8 && x.restart, 'one line each, inside their boxes, clear of each other, Restart on the first screen: ' + JSON.stringify(x));
      ok(out.flat().some((x) => x.fitted), 'the wider font was measured and brought down somewhere (not left to the style sheet): ' + JSON.stringify(out.flat().map((x) => [x.w, x.tag, x.px, x.fitted])));
      ok(narrow.in && narrow.lines === 1 && narrow.clear, 'still one line inside its box after the window narrowed to 360 px: ' + JSON.stringify(narrow));
      ok(wideAgain.px > narrow.px, 'and larger again once the window is wide again: ' + wideAgain.px + ' > ' + narrow.px);
      ok((!wideAgain.plain.fitted || wideAgain.plain.digit > 0.66) && wideAgain.plain.px >= wideAgain.px, 'in the font the sizes were made for nothing is brought down at 1280 px: ' + JSON.stringify(wideAgain.plain));
    } finally { await ev(() => { const st = document.getElementById('wide-test'); if (st) st.remove(); if (Main.state !== 'menu') Main.quitToMenu(); }); await page.setViewportSize(vp); await page.waitForTimeout(200); }
  });

  await t('2.1.7 results at a large text size on a narrow phone: the score stays the larger number (the best goes under it where it must), "New personal best!" has a row of its own', async () => {
    const vp = page.viewportSize();
    try {
      const out = [];
      for (const [w, h, fs] of [[320, 568, 1.5], [360, 640, 1.5], [390, 844, 1.5], [390, 844, 1], [320, 568, 1]]) {
        await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150);
        out.push(...await ev(({ w, fs }) => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false;
          Save.data.settings.access.textSize = fs; Main.applySettings();
          Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; Main.endRun('crash');
          const q = (s) => document.querySelector('#ui ' + s), tx = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g; };
          const lines = (e) => new Set([...tx(e).getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top))).size;
          const meet = (a, c) => a.right > c.left + 0.5 && a.left < c.right - 0.5 && a.bottom > c.top + 0.5 && a.top < c.bottom - 0.5;
          const res = [];
          for (const [score, pb] of [[999999, 888888], [9999999, 8888888], [123456, 9999999], [11054, 9000], [99999999, 88888888]]) {
            UI.show('results', { run, sum: { score, prevBest: pb, newBest: score > pb, dist: 12345, time: 754, maxSpeed: 60, xp: 1234, level: 12, levelUp: false, nearMisses: 12, perfects: 3, shards: 40, bestCombo: 9, last: { score: 1234 } } });
            const big = q('.big-score'), box = q('.res-pbbox'), pbn = q('.res-pbbox b'), nb = q('.newbest'), T = tx(big).getBoundingClientRect(), B = box.getBoundingClientRect(), P = tx(pbn).getBoundingClientRect(), R = q('.res-main .btn.primary').getBoundingClientRect(), PN = q('.panel').getBoundingClientRect();
            const o = { w, fs, score, bigPx: parseFloat(getComputedStyle(big).fontSize), pbPx: parseFloat(getComputedStyle(pbn).fontSize), bigLines: lines(big), pbLines: lines(pbn), pbIn: P.left >= B.left - 0.6 && P.right <= B.right + 0.6 && B.right <= PN.right + 0.5 && B.left >= PN.left - 0.5, bigIn: T.left >= PN.left - 0.5 && T.right <= PN.right + 0.5,
              meet: meet(T, B), under: B.top >= big.getBoundingClientRect().bottom - 1, restart: R.bottom <= innerHeight + 0.5 };
            if (nb) { const N = nb.getBoundingClientRect(), NT = tx(nb).getBoundingClientRect(); o.pill = { lines: lines(nb), in: NT.left >= N.left - 0.6 && NT.right <= N.right + 0.6 && N.right <= PN.right + 0.5, clear: !meet(N, B) && !meet(N, big.getBoundingClientRect()), below: N.top >= Math.max(B.bottom, big.getBoundingClientRect().bottom) - 1 }; }
            res.push(o);
          }
          Main.quitToMenu(); return res; }, { w, fs }));
      }
      for (const x of out) {
        ok(x.bigLines === 1 && x.pbLines === 1 && x.bigIn && x.pbIn && !x.meet, 'one line each, inside the panel, clear of each other: ' + JSON.stringify(x));
        ok(x.bigPx >= x.pbPx * 1.2, 'the final score is the larger number (' + x.bigPx + ' px, the best ' + x.pbPx + ' px): ' + JSON.stringify(x));
        ok(x.restart, 'Restart on the first screen: ' + JSON.stringify(x));
        if (x.pill) ok(x.pill.lines === 1 && x.pill.in && x.pill.clear && x.pill.below, 'the new-best pill on one line, its text inside it, under both scores: ' + JSON.stringify(x));
      }
      const at = (w, fs, score) => out.find((x) => x.w === w && x.fs === fs && x.score === score);
      ok(at(320, 1.5, 9999999).under && at(320, 1.5, 999999).under, 'a long score at 150 % on a 320 px phone: the best is under the score');
      ok(!at(390, 1, 999999).under && !at(390, 1, 11054).under && !at(320, 1, 11054).under && !at(390, 1.5, 999999).under, 'where there is room they share the row as before');
    } finally { await ev(() => { Save.data.settings.access.textSize = 1; Main.applySettings(); if (Main.state !== 'menu') Main.quitToMenu(); }); await page.setViewportSize(vp); await page.waitForTimeout(200); }
  });

  await t('2.1.7 results details: a tie says so; "Personal best" stays for screen readers on a phone; a tile value stays whole in its tile', async () => {
    const vp = page.viewportSize();
    try {
      await page.setViewportSize({ width: 932, height: 430 }); await page.waitForTimeout(150);
      const r = await ev(() => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false;
        Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; Main.endRun('crash');
        const q = (s) => document.querySelector('#ui ' + s), tx = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g; };
        const sum = { score: 5000, prevBest: 5000, newBest: false, dist: 12345, time: 754, maxSpeed: 60, xp: 1234, level: 12, levelUp: false, nearMisses: 12, perfects: 3, shards: 40, bestCombo: 9, revives: 1 };
        run.reviveMax = 3; run.crashScore = 5000 - 99999; UI.show('results', { run, sum });
        const o = { tie: q('.res-left > .small.muted').textContent };
        const tiles = [...document.querySelectorAll('#ui .res-kv > div')];
        o.tiles = tiles.map((d) => { const b = d.querySelector('b'), R = tx(b).getBoundingClientRect(), D = d.getBoundingClientRect(); return [b.textContent, R.left >= D.left - 0.6 && R.right <= D.right + 0.6]; });
        const gain = q('.kv-gain b'); o.gain = [gain.textContent, new Set([...tx(gain).getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top))).size];
        o.cols = new Set(tiles.map((d) => Math.round(d.getBoundingClientRect().left))).size; o.tileW = Math.round(tiles[0].getBoundingClientRect().width);
        const long = q('.res-pbbox .lab-long'), cs = getComputedStyle(long); o.lab = [q('.res-pbbox .lab').textContent, cs.display, cs.visibility, Math.round(long.getBoundingClientRect().width)];
        Main.quitToMenu(); return o; });
      ok(r.tie.startsWith('Level with your best'), 'a score equal to the best: ' + r.tie);
      ok(r.tiles.length >= 8 && r.tiles.every((x) => x[1]), 'every value inside its tile on a wide phone held sideways: ' + JSON.stringify(r.tiles));
      ok(r.gain[0] === '+99,999' && r.gain[1] === 1, 'the gain since the revive on one line, not broken inside the number: ' + JSON.stringify(r.gain));
      ok(r.cols >= 3 && r.cols <= 5 && r.tileW >= 84, 'as many columns as fit at 84 px or more (six fixed ones were 63 px): ' + r.cols + ' columns of ' + r.tileW + ' px');
      ok(r.lab[0] === 'Personal best' && r.lab[1] !== 'none' && r.lab[2] === 'visible' && r.lab[3] <= 1, '"Personal " is clipped from sight, not removed (display none took it from screen readers too): ' + JSON.stringify(r.lab));
    } finally { await page.setViewportSize(vp); await page.waitForTimeout(200); }
  });

  await t('2.1.7 a notification that leaves the panel less room (a scrollbar beside it), in a wider font: the final score is brought down again', async () => {
    const vp = page.viewportSize();
    try { await resizeTo(390, 844); await ev(wideDigits);
      const r = await ev(() => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false; const o = {}, clear = () => document.querySelectorAll('.toast').forEach((t) => t.remove());
        // stands for the scrollbar that a taller panel gets on a computer (this browser draws none): less room while a notification is in the panel
        const st = document.createElement('style'); st.id = 'narrow-test'; st.textContent = '#ui .panel:has(.inline-toasts .toast) { padding-right: 52px !important }'; document.head.append(st);
        const look = () => { const big = document.querySelector('.big-score'), g = document.createRange(); g.selectNodeContents(big); const T = g.getBoundingClientRect(), box = document.querySelector('.res-big').getBoundingClientRect(), B = document.querySelector('.res-pbbox').getBoundingClientRect();
          return { toasts: document.querySelectorAll('.inline-toasts .toast').length, px: parseFloat(getComputedStyle(big).fontSize), over: +(T.right - box.right).toFixed(1), gap: +(B.left - T.right).toFixed(1), row: Math.abs(T.top - B.top) < 40 }; };
        Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.run.bonus = 12345000; clear(); UI.toast('Shown during the run', 'Before'); Main.endRun('crash'); o.opened = look(); // (one that is showing when the results open moves into the panel)
        clear(); UI.fitLines(); o.none = look(); UI.toast('A notification', 'Now'); o.now = look(); clear(); Main.quitToMenu(); return o; });
      ok(r.opened.toasts >= 1 && r.none.toasts === 0 && r.now.toasts === 1 && r.none.row && r.now.row && r.now.px < r.none.px, 'smaller with a notification in the panel than without: ' + JSON.stringify(r));
      for (const k of ['opened', 'none', 'now']) ok(r[k].over <= 0.6 && r[k].gap >= -0.5, k + ': the score stays in its box, clear of the best: ' + JSON.stringify(r));
    } finally { await ev(() => { for (const id of ['narrow-test', 'wide-test']) { const st = document.getElementById(id); if (st) st.remove(); } document.querySelectorAll('.toast').forEach((t) => t.remove()); if (Main.state !== 'menu') Main.quitToMenu(); }); await resizeTo(vp.width, vp.height); }
  });

  await t('2.1.7 results on a phone: "Final score" is hidden from the eye only, a screen reader still says what the number is', async () => {
    const vp = page.viewportSize();
    try { await resizeTo(390, 844);
      const r = await ev(() => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false; Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('crash');
        const l = document.querySelector('#ui .res-final .lab'), cs = getComputedStyle(l), b = l.getBoundingClientRect(); const o = [l.textContent, cs.display, cs.visibility, Math.round(b.width), Math.round(b.height)]; Main.quitToMenu(); return o; });
      ok(r[0] === 'Final score' && r[1] !== 'none' && r[2] === 'visible' && r[3] <= 1 && r[4] <= 1, 'the label is there, one pixel large: ' + JSON.stringify(r));
    } finally { await ev(() => { if (Main.state !== 'menu') Main.quitToMenu(); }); await resizeTo(vp.width, vp.height); }
  });

  await t('2.1.7 HUD on a small phone at a large HUD scale: the distance and time line is never cut (2.1.11: also with the wallet under the score, where the line gets smaller)', async () => {
    const vp = page.viewportSize(), hs0 = await ev(() => Save.data.settings.access.hudScale), r = [], t2 = [], rec0 = await ev(() => { const r = JSON.stringify(Save.data.records); Save.data.records = {}; return r; });
    try { for (const size of [[320, 568], [280, 600]]) { await resizeTo(...size);
      // the line below it, whatever it says: by itself a little smaller, or on two lines; the line above it does not pay for it
      t2.push(...await ev(() => { Main.autoPause = () => {}; const out = [];
        for (const [hs, font] of [[1], [1.3], [1.6], [1.6, '"DejaVu Sans", Verdana, sans-serif']]) { Save.data.settings.access.hudScale = hs; Main.applySettings(); if (font) document.documentElement.style.setProperty('--font', font); else document.documentElement.style.removeProperty('--font');
          for (const w of [0, 4321]) { let plain = 0; for (const [mode, best, dbg] of [['classic', 0], ['classic', 9999], ['classic', 1234567], ['classic', 12345678], ['nojump', 0], ['rooftop', 0], ['practice', 0], ['classic', 0, 1]]) {
            Save.data.wallet.shards = w; Main.startRun(mode, { instant: true }); const run = Main.run; run.debugUsed = !!dbg; if (best) Save.data.records[run.key] = { best }; else delete Save.data.records[run.key]; UI.updateHud(run, 60);
            const sub = document.querySelector('.hud-score .sub'), pb = document.querySelector('.hud-score .pb'), px = (e) => parseFloat(getComputedStyle(e).fontSize) * hs, lines = Math.round(pb.getBoundingClientRect().height / (px(pb) * 1.2)); plain = plain || px(sub);
            out.push({ at: [innerWidth, hs, w, pb.textContent, font ? 'wide' : ''], cut: pb.scrollWidth > pb.clientWidth || sub.scrollWidth > sub.clientWidth, sub: +(px(sub) / plain).toFixed(3), pb: +px(pb).toFixed(1), lines }); Main.quitToMenu(); } } }
        document.documentElement.style.removeProperty('--font'); Save.data.records = {}; return out; }));
      r.push(...await ev(() => { Main.autoPause = () => {}; const out = [];
        for (const hs of [1, 1.3, 1.6]) { Save.data.settings.access.hudScale = hs; Main.applySettings();
          for (const w of [0, 4321, 99999, 12345678]) for (const [dist, time, bonus] of [[0, 0, 0], [523, 17.4, 900], [4321, 97.3, 40000], [12345, 754.2, 900000]]) {
            Save.data.wallet.shards = w; Main.startRun('classic', { instant: true }); const run = Main.run; run.dist = dist; run.time = time; run.bonus = bonus; run.st.t = time; UI.updateHud(run, 60);
            const sub = document.querySelector('.hud-score .sub'), low = document.querySelector('#hud').classList.contains('wlow'), pb = document.querySelector('.hud-score .pb'); out.push([hs, w, dist, sub.scrollWidth > sub.clientWidth || pb.scrollWidth > pb.clientWidth, low, parseFloat(getComputedStyle(sub).fontSize) * hs]); Main.quitToMenu(); } }
        return out; })); }
      ok(t2.length === 128 && t2.some((x) => x.lines > 1) && t2.some((x) => x.lines === 1), 'texts on one and on two lines were seen: ' + t2.length); const bad2 = t2.filter((x) => x.cut || x.sub !== 1 || x.lines > 2 || x.pb < 10); ok(!bad2.length, 'the line below the distance is cut, tiny, on three lines, or makes the distance smaller: ' + JSON.stringify(bad2));
      const bad = r.filter((x) => x[3]); ok(r.length === 96 && r.some((x) => x[4]) && r.some((x) => !x[4]), 'both places of the wallet were seen: ' + r.filter((x) => x[4]).length + ' of ' + r.length + ' under the score');
      ok(!bad.length, 'cut (HUD scale, wallet, distance): ' + JSON.stringify(bad)); ok(r.every((x) => x[5] >= 13.5), 'and still as large as at the normal scale: ' + JSON.stringify(r.filter((x) => x[5] < 13.5))); ok(r.some((x) => x[5] < 14 * x[0] - 0.1), 'nothing had to get smaller here: this proves nothing');
    } finally { await ev((h) => { document.documentElement.style.removeProperty('--font'); if (Main.state !== 'menu') Main.quitToMenu(); Save.data.settings.access.hudScale = h; Save.data.wallet.shards = 0; Main.applySettings(); }, hs0); await ev((r) => { Save.data.records = JSON.parse(r); }, rec0); await resizeTo(vp.width, vp.height); }
  });

  await t('2.1.7 high contrast on every theme: a notification in the panel, the revive score, the logo word and a switched-on switch are readable; a red button keeps its red edge', async () => {
    const vp = page.viewportSize(), was = await ev(() => Save.data.theme.current);
    try { await resizeTo(390, 844);
      const r = await ev(() => { const out = { n: 0, bad: [], lights: 0, knobs: 0 }, hex = (c) => { const k = c.startsWith('color(') ? 255 : 1; return '#' + c.match(/[\d.]+(?:e-?\d+)?/g).slice(0, 3).map((v) => Math.round(+v * k).toString(16).padStart(2, '0')).join(''); }; // (color(srgb …) counts from 0 to 1: read as 0 to 255 every mixed colour was black, and the notification check below could not fail, 2.1.10)
        const ends = (e) => { const m = getComputedStyle(e).backgroundImage.match(/rgba?\([^)]*\)/g); return m ? m.map(hex) : []; };
        Save.data.settings.access.highContrast = true; Main.applySettings();
        for (const T of PRESETS) { Main.setTheme(T, false); out.n++; if (Color.contrast(T.colors.panel, '#ffffff') < 3) out.lights++;
          const say = (what, c, min) => { if (!(c >= min)) out.bad.push(T.id + ': ' + what + ' ' + c.toFixed(2)); };
          UI.show('menu'); UI.toast('A notification', 'Title ' + T.id); const t = document.querySelector('.inline-toasts .toast');
          if (!t) { out.bad.push(T.id + ': no notification in the panel'); continue; }
          const bg = hex(getComputedStyle(t).backgroundColor); for (const e of [t.querySelector('b'), t.querySelector('span')]) say('notification text', Color.contrast(hex(getComputedStyle(e).color), bg), 4.5);
          for (const c of ends(document.querySelector('#ui .logo .word span'))) say('logo word ' + c, Color.contrast(c, '#000000'), 3);
          if (document.documentElement.classList.contains('dim-accent')) { UI.show('settings', { tab: 'graphics' }); const sw = [...document.querySelectorAll('#ui .switch')].find((x) => x.checked); if (sw) { out.knobs++; say('switch knob', Color.contrast(hex(getComputedStyle(sw, '::after').backgroundColor), hex(getComputedStyle(sw).backgroundColor)), 3); } } }
        // the revive offer's score has the same colours as the logo word; one light theme, the real offer
        Main.setTheme(Main.findTheme('whiteout'), false); Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run;
        Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
        const sc = document.querySelector('#ui .rv-score b'); out.offer = sc ? ends(sc).map((c) => +Color.contrast(c, '#000000').toFixed(1)) : null; Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu();
        UI.show('settings', { tab: 'data' }); const d = document.querySelector('#ui .btn.danger'); out.danger = d ? hex(getComputedStyle(d).borderTopColor) : null; return out; });
      ok(r.n >= 50 && r.lights >= 5 && r.knobs >= 3, 'all presets seen, light ones and dark accents among them: ' + JSON.stringify([r.n, r.lights, r.knobs]));
      ok(!r.bad.length, 'too little contrast: ' + r.bad.slice(0, 12).join('; '));
      ok(r.offer && r.offer.length >= 2 && r.offer.every((c) => c >= 7), 'both ends of the revive score stand out on Whiteout: ' + JSON.stringify(r.offer));
      ok(r.danger === '#ff5a7a', 'the red edge of a dangerous button: ' + r.danger);
    } finally { await ev((id) => { Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); Save.data.settings.access.highContrast = false; Main.applySettings(); Main.setTheme(Main.findTheme(id), false); UI.show('menu'); document.querySelectorAll('.toast').forEach((t) => t.remove()); }, was); await resizeTo(vp.width, vp.height); }
  });

  await t('2.1.7 high contrast with a dark accent (Whiteout): the final score, the headings and Play are light on the black panel; a bright accent stays', async () => {
    try {
      const r = await ev(() => { Main.autoPause = () => {}; Main.offerRevive = () => false; Main.canOffer = () => false; const was = Save.data.theme.current, out = {};
        const hex = (c) => { const m = c.match(/[\d.]+/g).map(Number); return '#' + m.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); };
        const look = () => { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('crash');
          const big = document.querySelector('#ui .big-score'), re = document.querySelector('#ui .res-main .btn.primary'), other = document.querySelector('#ui .res-main .btn:not(.primary)'), panel = document.querySelector('#ui .panel');
          const o = { panel: hex(getComputedStyle(panel).backgroundColor), score: hex(getComputedStyle(big).color), primary: hex(getComputedStyle(re).backgroundColor), label: hex(getComputedStyle(re).color), edge: getComputedStyle(other).borderTopColor, dim: document.documentElement.classList.contains('dim-accent') };
          o.cScore = Color.contrast(o.score, o.panel); o.cPrimary = Color.contrast(o.primary, o.panel); o.cLabel = Color.contrast(o.label, o.primary); Main.quitToMenu(); return o; };
        Save.data.settings.access.highContrast = true; Main.applySettings();
        Main.setTheme(Main.findTheme('whiteout'), false); out.whiteHC = look();
        Main.setTheme(Main.findTheme('prism'), false); out.prismHC = look();
        // an accent of the player's own that cycles through the colours: the same all the way round, white where any of them is too dark (up to 2.1.10 it turned white and back twice in each cycle)
        const time = Main.time, round = (hex2) => { const T = JSON.parse(JSON.stringify(Main.findTheme('prism'))); T.id = 'test-cycle'; T.colors.menuAccent = hex2; T.rainbow = { keys: ['menuAccent'], speed: 1 }; Main.setTheme(T, false); const all = [], own = []; for (let i = 0; i < 40; i++) { Main.time = i * 0.1; Main.refreshColors(); all.push(document.documentElement.classList.contains('dim-accent')); own.push(Color.contrast(Main.colors.menuAccent, '#000000')); } return [all.filter(Boolean).length, Math.min(...own) < 4.5, Math.max(...own) > 4.5]; };
        out.cycle = [round('#c02040'), round('#ff9cf2')]; Main.time = time;
        Save.data.settings.access.highContrast = false; Main.applySettings();
        Main.setTheme(Main.findTheme('whiteout'), false); out.whitePlain = [document.documentElement.classList.contains('hc'), getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()];
        Main.setTheme(Main.findTheme(was), false); return out; });
      ok(r.whiteHC.dim && r.whiteHC.panel === '#000000' && r.whiteHC.cScore >= 7 && r.whiteHC.cPrimary >= 7 && r.whiteHC.cLabel >= 7, 'Whiteout in high contrast: score, Restart and its label stand out: ' + JSON.stringify(r.whiteHC));
      ok(!r.prismHC.dim && r.prismHC.cScore >= 4.5 && r.prismHC.score !== '#ffffff', 'a theme with a bright accent keeps its colour: ' + JSON.stringify(r.prismHC));
      ok(JSON.stringify(r.cycle) === '[[40,true,true],[0,false,true]]', 'an accent that cycles keeps one look through the whole cycle (phases in white, some too dark, some not): ' + JSON.stringify(r.cycle));
      ok(/255, 255, 255/.test(r.whiteHC.edge) && /255, 255, 255/.test(r.prismHC.edge), 'buttons have a light edge on the black panel: ' + r.whiteHC.edge + ' / ' + r.prismHC.edge);
      ok(r.whitePlain[0] === false && r.whitePlain[1].toLowerCase() === '#222222', 'without high contrast Whiteout keeps its dark accent: ' + JSON.stringify(r.whitePlain));
    } finally { await ev(() => { if (Main.state !== 'menu') Main.quitToMenu(); Save.data.settings.access.highContrast = false; Main.applySettings(); Main.setTheme(Main.findTheme('prism'), false); }); }
  });

  await t('2.1.7 the game starts although the save cannot be written while it is loaded (wallet copy restored, or an unreadable save, with the storage full)', async () => {
    const K = 'prism-descent-save', WK = K + '-wallet';
    for (const kind of ['copy', 'corrupt']) {
      const m = await browser.newContext({ viewport: { width: 900, height: 600 } });
      const p = await m.newPage(); const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      try {
        await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
        const save = await p.evaluate(() => { const d = JSON.parse(JSON.stringify(Save.data)); delete d.wallet; d.settings.tutorialDone = true; return JSON.stringify(d); });
        // the next load finds this storage, and every write of the save is refused as a full storage refuses it
        await m.addInitScript(({ K, WK, save, kind }) => {
          // every notification with the state of the game when it came (one lasts 4.2 s: on CI's runner it was gone, and
          // for a player on a slow device it had been behind the loading screen)
          // (read as it is put on the page: an observer is only called when the whole start is over)
          window.__notes = []; { const ap = Element.prototype.append; Element.prototype.append = function (...n) { for (const x of n) if (x && x.classList && x.classList.contains('toast')) window.__notes.push([Main.state, x.textContent]); return ap.apply(this, n); }; }
          const set = Storage.prototype.setItem;
          set.call(localStorage, K, kind === 'corrupt' ? '{"v":3,"settings":{' : save); set.call(localStorage, WK, JSON.stringify({ shards: 777, earned: 900, spent: 123 }));
          Storage.prototype.setItem = function (k, v) { if (k === K) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return set.call(this, k, v); };
        }, { K, WK, save, kind });
        await p.reload();
        try { await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && typeof UI !== 'undefined' && UI.current === 'menu', null, { timeout: 20000 }); } catch (e) { /* reported below */ }
        const r = await p.evaluate(() => ({ state: typeof Main !== 'undefined' ? Main.state : 'no Main', scr: typeof UI !== 'undefined' ? UI.current : null, status: Save.status, full: Save.full, wallet: Save.data && Save.data.wallet, text: document.body.innerText.slice(0, 80), notes: window.__notes }));
        ok(r.state === 'menu' && r.scr === 'menu' && !/failed to start/i.test(r.text) && !errs.length, kind + ': the menu is up, no start-up error: ' + JSON.stringify(r) + ' ' + errs.join(' | '));
        ok(r.wallet && r.wallet.shards === 777 && r.full === true, kind + ': the wallet is back from its copy, the refused write is known: ' + JSON.stringify(r));
        const told = (re) => r.notes.filter((x) => re.test(x[1]));
        ok(told(/can't be saved/).length === 1 && told(/can't be saved/)[0][0] === 'menu', kind + ': the player is told once that the save is not written, when the menu is up: ' + JSON.stringify(r.notes));
        ok(told(/^Save recovered/).length === (kind === 'corrupt' ? 1 : 0), kind + ': and that an unreadable save was reset: ' + JSON.stringify(r.notes));
        // and a run can be played and ended in that state
        const play = await p.evaluate(() => { Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true }); for (let i = 0; i < 60; i++) Main.update(1 / 60); const s = Main.run.st.s; Main.endRun('crash'); return [s > 5, Main.state, UI.current]; });
        ok(play[0] && play[1] === 'over' && play[2] === 'results', kind + ': a run plays and ends: ' + JSON.stringify(play));
      } finally { await m.close(); }
    }
  });

  await t('2.1.7 the page closed while a rewarded ad plays: the run is ended and recorded; a late answer from the ad changes nothing', async () => {
    try {
      const r = await ev(async () => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Save.data.wallet.shards = 0;
        let answer; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((res) => { answer = res; }) });
        const tick = (n = 30) => new Promise((res) => setTimeout(res, n));
        const runs0 = Save.data.stats.runs;
        Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60);
        run.shards = 7; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60);
        const o = { offer: Main.state, canAd: Ads.canReward() };
        const au = Save.data.settings.audio, muted0 = au.muted; au.muted = false;
        const stored = () => JSON.parse(localStorage.getItem('prism-descent-save')).settings.audio.muted;
        const going = Main.revive('ad'); await tick(); o.busy = Main.reviveBusy; o.muteDuring = [au.muted, Save.heldMute, JSON.parse(Save.exportText()).save.settings.audio.muted];
        window.dispatchEvent(new Event('pagehide')); await tick();
        o.after = [Main.state, UI.current, Save.data.stats.runs - runs0, Save.data.wallet.shards, Main.reviveBusy];
        o.saved = [JSON.parse(localStorage.getItem('prism-descent-save')).stats.runs - runs0, stored(), au.muted];
        answer(true); o.revived = await going; await tick();
        o.late = [Main.state, UI.current, run.revives || 0, Save.data.wallet.shards, au.muted, Save.heldMute];
        au.muted = muted0; Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return o; });
      ok(r.offer === 'revive' && r.canAd && r.busy === true, 'the offer is up and the ad is playing: ' + JSON.stringify(r));
      ok(r.muteDuring[0] === true && r.muteDuring[1] === true && r.muteDuring[2] === false, 'the sound is off for the ad, and an export made meanwhile says "not muted": ' + JSON.stringify(r.muteDuring));
      ok(r.after[0] === 'over' && r.after[1] === 'results' && r.after[2] === 1 && r.after[3] === 7 && r.after[4] === false, 'the run is recorded and its shards are in the wallet: ' + JSON.stringify(r.after));
      ok(r.saved[0] === 1 && r.saved[1] === false && r.saved[2] === true, 'the save written as the page closes has the run and is NOT muted (the sound stays off here while the ad may still play): ' + JSON.stringify(r.saved));
      ok(r.revived === false && r.late[0] === 'over' && r.late[1] === 'results' && r.late[2] === 0 && r.late[3] === 7 && r.late[4] === false && r.late[5] === false, 'the ad\'s late answer revives nothing and gives the sound back: ' + JSON.stringify(r.late));
      await toMenu();
    } finally { await ev(() => { Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); }); }
  });
  // reviews of the 2.1.7 work: keys ramp their steering in and out over about 0.1 s, and what was left of it at the crash
  // still steered for the first steps after the countdown of the revive
  await t('2.1.7 a revive starts with the key steering at rest: a key held into the crash and let go does not steer after the countdown', async () => {
    try {
      const r = await ev(() => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Save.data.wallet.shards = 500; Save.data.settings.tutorialDone = true;
        Main.startRun('classic', { instant: true }); const run = Main.run, isr = Input.steer; let held = -1; Input.steer = () => held;
        for (let i = 0; i < 12; i++) Main.update(1 / 60); const o = { atCrash: run.steerS };
        Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); held = 0; for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60);
        o.offer = Main.state; Main.revive('shards'); o.count = [Main.state, run.steerS]; const n = run.rec.inputs.length;
        for (let i = 0; i < 400 && Main.state === 'countdown'; i++) Main.update(1 / 60); for (let i = 0; i < 6; i++) Main.update(1 / 60);
        o.playing = Main.state; const straight = RunRec.enc(0, 0); o.steps = run.rec.inputs.slice(n); o.other = o.steps.filter((c) => c !== straight).length; o.steps = o.steps.length;
        Input.steer = isr; Main.quitToMenu(); return o; });
      ok(r.atCrash < -0.9 && r.offer === 'revive' && r.count[0] === 'countdown', 'a key was held into the crash, and the run is revived: ' + JSON.stringify(r));
      ok(r.playing === 'playing' && r.steps > 5 && r.count[1] === 0 && r.other === 0, 'the run goes on straight ahead: ' + JSON.stringify(r));
    } finally { await ev(() => { Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); }); }
  });
  // review of the last 2.1.7 changes (F5): a reset copies the settings, the held mute with them, and the ad gave the sound
  // back only to the settings it had started with
  await t('2.1.7 progress reset while an ad that was cut off has not answered yet: the sound comes back with the answer, here and in the save', async () => {
    const m = await browser.newContext({ viewport: { width: 900, height: 600 } }), p = await m.newPage();
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 });
      const r = await p.evaluate(async () => { Main.offerRevive = window.__offerRevive || Main.offerRevive; Main.canOffer = window.__canOffer || Main.canOffer; Main.autoPause = () => {};
        Save.data.settings.tutorialDone = true; Save.data.settings.audio.muted = false; Save.data.wallet.shards = 0;
        let answer; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((res) => { answer = res; }) });
        const tick = (n = 30) => new Promise((res) => setTimeout(res, n)), look = () => [Save.data.settings.audio.muted, Save.heldMute, JSON.parse(localStorage.getItem('prism-descent-save')).settings.audio.muted];
        Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60);
        Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60);
        const o = { offer: Main.state }, going = Main.revive('ad'); await tick(); window.dispatchEvent(new Event('pagehide')); await tick(); Main.quitToMenu();
        o.menu = Main.state; Save.reset(); o.held = look(); answer(true); await going; await tick(); Save.write(); o.end = look(); return o; });
      ok(r.offer === 'revive' && r.menu === 'menu' && r.held[1] === true && r.held[2] === false, 'the ad was cut off and progress reset while the mute was held, which is not in the save: ' + JSON.stringify(r));
      ok(r.end.every((x) => x === false), 'the sound is on again after the answer, and the save says so: ' + JSON.stringify(r.end));
    } finally { await m.close(); }
  });
  // review of the 2.1.7 work (reviewer 3, A2): after such a close the page can come back (the browser kept it). A second
  // offer then took a second ad while the first had not answered; the first one's late answer unlocked the offer under
  // the second ad (Esc ended the run during it) and switched the sound on during it
  await t('2.1.7 one rewarded ad at a time: while an earlier ad has not answered, the next offer has no ad button and takes no ad; it is back once the first has answered', async () => {
    try {
      const r = await ev(async () => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Save.data.wallet.shards = 0;
        const au = Save.data.settings.audio, muted0 = au.muted; au.muted = false;
        const answers = []; let calls = 0; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((res) => { calls++; answers.push(res); }) });
        const tick = (n = 30) => new Promise((res) => setTimeout(res, n));
        const crash = () => { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60);
          Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60); return run; };
        const adBtn = () => { const b = document.querySelector('#revive-ad'); return b ? (b.disabled ? 'disabled' : 'on') : 'none'; };
        const o = {};
        const run1 = crash(); o.first = [Main.state, adBtn()]; const going1 = Main.revive('ad'); await tick(); o.playing = [Main.reviveBusy, adBtn(), calls];
        window.dispatchEvent(new Event('pagehide')); await tick(); o.closed = [Main.state, run1.over];
        const run2 = crash(); o.offer2 = [Main.state, adBtn(), Main.reviveBusy, au.muted];
        o.second = [await Main.revive('ad'), calls, Main.reviveBusy, Main.state];
        answers[0](true); o.r1 = await going1; await tick();
        o.late = [run1.revives || 0, run2.revives || 0, Main.state, Main.reviveBusy, adBtn(), au.muted, Save.heldMute];
        const going2 = Main.revive('ad'); await tick(); o.ad2 = [calls, Main.reviveBusy, au.muted, Save.heldMute];
        answers[1](true); o.r2 = await going2; await tick();
        o.end = [run2.revives || 0, Main.state, au.muted, Save.heldMute];
        au.muted = muted0; Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return o; });
      ok(r.first[0] === 'revive' && r.first[1] === 'on' && r.playing[0] === true && r.playing[1] === 'disabled' && r.playing[2] === 1, 'the first offer has the ad button, shown disabled while its ad plays: ' + JSON.stringify([r.first, r.playing]));
      ok(r.closed[0] === 'over' && r.closed[1] === true, 'the page closes during the ad: the run is over: ' + JSON.stringify(r.closed));
      ok(r.offer2[0] === 'revive' && r.offer2[1] === 'none' && r.offer2[2] === false && r.offer2[3] === true, 'the next offer has no ad button while the first ad has not answered (the sound is still off): ' + JSON.stringify(r.offer2));
      ok(r.second[0] === false && r.second[1] === 1 && r.second[2] === false && r.second[3] === 'revive', 'asking for an ad there plays none and locks nothing: ' + JSON.stringify(r.second));
      ok(r.r1 === false && r.late[0] === 0 && r.late[1] === 0 && r.late[2] === 'revive' && r.late[3] === false && r.late[4] === 'on' && r.late[5] === false && r.late[6] === false, 'the first ad answers late: no revive for either run, the offer stays, its ad button is back, the sound is on again: ' + JSON.stringify(r.late));
      ok(r.ad2[0] === 2 && r.ad2[1] === true && r.ad2[2] === true && r.ad2[3] === true && r.r2 === true && r.end[0] === 1 && r.end[1] === 'countdown' && r.end[2] === false && r.end[3] === false, 'the second run then revives with an ad of its own: ' + JSON.stringify([r.ad2, r.r2, r.end]));
      await toMenu();
    } finally { await ev(() => { Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); }); }
  });
  // the second of the crash animation was not covered (known since the review of 2.1.4): a page closed right at the crash
  // lost the run, its record and its shards. And a page hidden for 30 s then, or when an ad failed while it was hidden
  await t('2.1.7 a page closed in the crash animation records the run; hidden for 30 s in the animation, or after an ad failed while hidden, too; a return in time changes nothing', async () => {
    try {
      const r = await ev(async () => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Save.data.wallet.shards = 500;
        const tick = (n = 30) => new Promise((res) => setTimeout(res, n));
        const storedRuns = () => JSON.parse(localStorage.getItem('prism-descent-save')).stats.runs;
        const dying = () => { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60);
          run.shards = 5; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); Main.update(1 / 60); return run; };
        const o = {}; let runs0 = Save.data.stats.runs, w0 = Save.data.wallet.shards;
        let run = dying(); const s0 = Main.state; window.dispatchEvent(new Event('pagehide'));
        o.closed = [s0, Main.state, UI.current, run.over, Save.data.stats.runs - runs0, storedRuns() - runs0, Save.data.wallet.shards - w0];
        // the 30 s timer is taken by hand, the page is "hidden" by an own property
        const st0 = window.setTimeout; let held = null; window.setTimeout = (fn, ms, ...a) => (ms === 30000 ? (held = fn, -1) : st0(fn, ms, ...a));
        const hide = (v) => { Object.defineProperty(document, 'hidden', { get: () => v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
        try {
          runs0 = Save.data.stats.runs; run = dying(); hide(true); o.armed = [Main.state, typeof held];
          const h1 = held; held = null; hide(false); h1(); o.back = [Main.state, run.over, held === null]; // back in time: nothing ends, nothing armed
          hide(true); held(); o.fired = [Main.state, run.over, Save.data.stats.runs - runs0, storedRuns() - runs0];
          hide(false);
          // an ad that fails while the page is hidden
          let answer; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((res) => { answer = res; }) });
          runs0 = Save.data.stats.runs; run = dying(); for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60);
          const going = Main.revive('ad'); await tick(); hide(true); const h2 = held; held = null; h2(); o.busy = [Main.state, run.over, Main.reviveBusy];
          answer(false); await going; await tick(); o.failed = [Main.state, run.over, typeof held];
          if (held) held(); o.ended = [Main.state, run.over, Save.data.stats.runs - runs0];
        } finally { window.setTimeout = st0; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }
        o.hiddenAfter = document.hidden;
        Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return o; });
      ok(r.closed[0] === 'dying' && r.closed[1] === 'over' && r.closed[2] === 'results' && r.closed[3] === true && r.closed[4] === 1 && r.closed[5] === 1 && r.closed[6] === 5, 'closed in the crash animation: the run is recorded and saved, its shards are in the wallet: ' + JSON.stringify(r.closed));
      ok(r.armed[0] === 'dying' && r.armed[1] === 'function' && r.back[0] === 'dying' && r.back[1] === false && r.back[2] === true, 'hidden in the animation arms the 30 s; back in time, the run goes on: ' + JSON.stringify([r.armed, r.back]));
      ok(r.fired[0] === 'over' && r.fired[1] === true && r.fired[2] === 1 && r.fired[3] === 1, 'hidden for 30 s in the animation: recorded: ' + JSON.stringify(r.fired));
      ok(r.busy[0] === 'revive' && r.busy[1] === false && r.busy[2] === true, 'hidden for 30 s while an ad plays: the ad is waited for: ' + JSON.stringify(r.busy));
      ok(r.failed[0] === 'revive' && r.failed[1] === false && r.failed[2] === 'function' && r.ended[0] === 'over' && r.ended[1] === true && r.ended[2] === 1, 'the ad fails while hidden: the 30 s start again, then the run is recorded: ' + JSON.stringify([r.failed, r.ended]));
      ok(r.hiddenAfter === false, 'the page is shown again after the test');
      await toMenu();
    } finally { await ev(() => { Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); }); }
  });

  await t('2.1.7 revive fairness: a crash at a jump (hardcore RV2MC2DX, the Large jump at 6 s), the game\'s own revive for shards, and the run goes on', async () => {
    try {
      const r = await ev(async () => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
        const unr = Save.data.settings.unranked; Save.data.settings.unranked = false; Save.data.wallet.shards = 500;
        Main.startRun('hardcore', { instant: true, seed: 'RV2MC2DX' }); const run = Main.run, st = run.st; Main.autopilot = true;
        const atJump = () => !st.grounded && st.row && (st.row.seg === 'bigjump' || st.row.seg === 'precision');
        for (let k = 0; k < 120 * 12 && st.alive && !(st.t > 3 && atJump()); k++) Main.update(1 / 120);
        const o = { reached: [st.alive, +st.t.toFixed(2), st.row && st.row.seg] };
        const steer0 = window.__steer0 = Bot.steer; Bot.steer = () => -1; // the mistake: full left lock from the launch on, the landing is missed
        for (let k = 0; k < 1200 && st.alive; k++) Main.update(1 / 120);
        Bot.steer = steer0; o.death = st.cause;
        for (let k = 0; k < 900 && Main.state === 'dying'; k++) Main.update(1 / 60);
        o.offer = Main.state; o.ok = await Main.revive('shards'); o.paid = 500 - Save.data.wallet.shards;
        for (let k = 0; k < 900 && Main.state === 'countdown'; k++) Main.update(1 / 60);
        const t0 = st.t, s0 = st.s, row = Track.rowAt(st.s), tile = row && row.tiles.find((t) => st.x >= t.x0 && st.x <= t.x1);
        o.placed = [Main.state, tile ? tile.kind : null, tile ? tile.h1 > tile.h0 : null, +st.vs.toFixed(1), +(Track.speedWindow(st.lastSafe.s)[0]).toFixed(1)];
        for (let k = 0; k < 60 * 6 && st.alive && Main.state === 'playing'; k++) Main.update(1 / 60);
        o.after = [st.alive, +(st.t - t0).toFixed(2), Math.round(st.s - s0), st.cause, Main.state];
        Main.autopilot = false; Save.data.settings.unranked = unr; Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); return o; });
      ok(r.reached[0] && r.reached[1] > 5.5 && r.reached[1] < 7 && r.reached[2] === 'bigjump', 'reached the Large jump: ' + JSON.stringify(r.reached));
      ok(r.offer === 'revive' && r.ok === true && r.paid === 100, 'crashed (' + r.death + '), offered, revived for 100 shards: ' + JSON.stringify([r.offer, r.ok, r.paid]));
      ok(r.placed[0] === 'playing' && r.placed[2] !== true && r.placed[3] >= r.placed[4] * 0.85 - 0.05, 'set down off the launch ramp (the speed floor for later revives is checked in tests/unit.js): ' + JSON.stringify(r.placed));
      ok(r.after[0] === true && r.after[1] >= 5.9 && r.after[2] > 150 && r.after[4] === 'playing', 'the run goes on for the next 6 s (it used to fall again within a second): ' + JSON.stringify(r.after));
      await toMenu();
    } finally { await ev(() => { if (window.__steer0) { Bot.steer = window.__steer0; window.__steer0 = null; } Main.autopilot = false; Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); }); }
  });

  // ---- 2.1.10 (regression review of 2.1.7)
  // two pages of the game in one browser: each wrote the save as it knew it, so the older page took back what the newer had stored
  await t('2.1.10 one save for all pages: a page takes over what another one saved, on coming back, before a run starts and before its own run is booked', async () => {
    // (a page the browser keeps in memory hears no storage event, and one may come late: here none is heard; the next test but two has them)
    const web = await overHttp(), m = await web.ctx({ viewport: { width: 900, height: 600 } }); await m.addInitScript(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true));
    const open = async () => { const p = await m.newPage(); watch(p); await p.goto(web.url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 }); await p.evaluate(still); await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; }); return p; };
    // a run of `mode` with `shards` shards and `bonus` points, booked by the game's own end of a run
    const pages = [], text = () => localStorage.getItem('prism-descent-save'), ride = async (p, mode, shards, bonus) => { const r = await run1(p, mode, shards, bonus), t = await p.evaluate(text); for (const q of pages) if (q !== p) await q.waitForFunction((t) => localStorage.getItem('prism-descent-save') === t, t, { timeout: 15000 }); return r; }; // (what one page stores reaches the other a moment later)
    const run1 = (p, mode, shards, bonus) => p.evaluate(([mode, shards, bonus]) => { Main.startRun(mode, { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.run.shards = shards; Main.run.bonus = bonus; Main.endRun('crash'); const o = [Save.data.wallet.shards, Save.data.stats.runs]; Main.quitToMenu(); return o; }, [mode, shards, bonus]);
    const look = (p) => p.evaluate(() => ({ shards: Save.data.wallet.shards, runs: Save.data.stats.runs, rec: Object.keys(Save.data.records).sort(), shown: (document.querySelector('.rank-bar .wallet') || {}).textContent, stored: JSON.parse(localStorage.getItem('prism-descent-save')).wallet.shards }));
    const sent = (p, what) => p.evaluate((what) => { if (what === 'pageshow') window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); else window.dispatchEvent(new Event(what)); }, what);
    try {
      const A = await open(); await A.evaluate(() => { Save.data.wallet.shards = 10; Save.write(); }); const B = await open(); pages.push(A, B);
      // B plays; A, open all the time, comes to the front: it knows, and shows, the shards and the record
      await ride(B, 'classic', 100, 5000); await sent(A, 'focus'); let a = await look(A);
      ok(a.shards === 110 && a.runs === 1 && a.rec.includes('classic') && /110/.test(a.shown || ''), 'on coming to the front the other page\'s run is known and shown: ' + JSON.stringify(a));
      // Back to a page the browser kept in memory
      await ride(B, 'hardcore', 7, 6000); const old = await A.evaluate(() => Save.data.wallet.shards); await sent(A, 'pageshow'); a = await look(A); ok(old === 110 && a.shards === 117 && a.runs === 2, 'on Back to a kept page: ' + JSON.stringify([old, a]));
      // no event at all: a run started here is still booked on top of the other page's
      await sent(B, 'focus'); await ride(B, 'rooftop', 20, 7000); await ride(A, 'nojump', 3, 100); a = await look(A);
      ok(a.shards === 140 && a.stored === 140 && a.runs === 4 && ['classic', 'hardcore', 'nojump', 'rooftop'].every((k) => a.rec.includes(k)), 'both runs count, nothing is taken back: ' + JSON.stringify(a));
      // a run in progress here while the other page plays, then a revive paid out of the shared wallet
      await sent(B, 'focus'); await A.evaluate(() => { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); });
      await ride(B, 'precision', 50, 8000); a = await A.evaluate(async () => { const o = {}; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; const run = Main.run; run.shards = 1; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60);
        o.paid = await Main.revive('shards'); o.wallet = Save.data.wallet.shards; o.stored = JSON.parse(localStorage.getItem('prism-descent-save')).wallet.shards; Main.offerRevive = () => false; Main.canOffer = () => false; for (let i = 0; i < 400 && Main.state !== 'playing'; i++) Main.update(1 / 60); Main.run.shards = 5; Main.endRun('crash'); o.end = Save.data.wallet.shards; o.runs = Save.data.stats.runs; Main.quitToMenu(); return o; });
      ok(a.paid === true && a.wallet === 90 && a.stored === 90 && a.end === 95 && a.runs === 6, '140 + 50 from the other page, less 100 for the revive, + 5: ' + JSON.stringify(a));
      // what must not be taken over: a damaged save; and a change made here that waits to be written goes first, stored at once when the page loses the focus
      const keep = await A.evaluate(() => { const txt = localStorage.getItem('prism-descent-save'), o = {}; localStorage.setItem('prism-descent-save', txt.slice(0, 500)); window.dispatchEvent(new Event('focus')); o.damaged = Save.data.wallet.shards; localStorage.setItem('prism-descent-save', txt);
        const au = Save.data.settings.audio, v0 = au.music; au.music = 0.123; Save.touch(); window.dispatchEvent(new Event('blur')); o.blur = JSON.parse(localStorage.getItem('prism-descent-save')).settings.audio.music; Save.data.settings.audio.music = v0; Save.write();
        // a page of the 2.0 releases knows no wallet and writes the save without it: the shards come from their own copy
        const s = JSON.parse(localStorage.getItem('prism-descent-save')); delete s.wallet; s.stats.runs = 99; localStorage.setItem('prism-descent-save', JSON.stringify(s)); window.dispatchEvent(new Event('focus')); o.old = [Save.data.stats.runs, Save.data.wallet.shards, JSON.parse(localStorage.getItem('prism-descent-save')).wallet.shards]; return o; });
      ok(keep.damaged === 95 && keep.blur === 0.123 && JSON.stringify(keep.old) === '[99,95,95]', 'a damaged save is ignored, a waiting change is stored on leaving, the wallet survives a 2.0 page\'s write: ' + JSON.stringify(keep));
      // the open screen shows the new save; the results of a run stay as they are
      const scr = await A.evaluate(() => { const o = {}, w = (n) => { const s = JSON.parse(localStorage.getItem('prism-descent-save')); s.wallet.shards = n; localStorage.setItem('prism-descent-save', JSON.stringify(s)); window.dispatchEvent(new Event('focus')); return Save.data.wallet.shards; };
        UI.show('settings', { tab: 'audio' }); const n0 = document.querySelector('#ui .screen'); o.a = [w(500), UI.current, document.querySelector('#ui .screen') !== n0, document.querySelector('#ui .seg .btn.on, #ui .tabs .btn.on').textContent];
        Main.startRun('classic', { instant: true }); Main.endRun('crash'); const n1 = document.querySelector('#ui .screen'); o.b = [w(600), UI.current, document.querySelector('#ui .screen') === n1]; Main.quitToMenu(); return o; });
      ok(scr.a[0] === 500 && scr.a[1] === 'settings' && scr.a[2] && /Audio/.test(scr.a[3]) && scr.b[0] === 600 && scr.b[1] === 'results' && scr.b[2], 'settings are built again on the same tab, the results are left alone: ' + JSON.stringify(scr));
    } finally { await m.close(); web.close(); }
  });
  await t('2.1.10 Automatic quality never shows an empty frame: the picture is drawn after a change of the resolution, in the same tick, also under a frame limit', async () => {
    const r = await ev(() => { const o = {}, m0 = Main.measure, raf = window.requestAnimationFrame, g0 = Main.gfx, tick = (now) => { Main.last = now - 16; Main.loop(now); };
      try { window.requestAnimationFrame = () => 0; UI.show('menu');
        let drawn = 0; const rr = Render.renderer.render; Render.renderer.render = function () { drawn++; return rr.apply(this, arguments); };
        try {
          Main.measure = () => { Main.measure = () => {}; Render.resize(); o.cleared = Render.dirty; drawn = 0; }; // the resolution changes where Automatic quality changes it
          tick(performance.now()); o.auto = [Render.dirty, drawn > 0];
          // a frame limit of 30: the window changes just after a frame. The next tick is too early for the limit, but has to draw
          Main.gfx = Object.assign({}, g0, { fpsLimit: 30 }); const t0 = performance.now(); Main.nextRender = null; tick(t0); Main.lastLimit = 30; Main.nextRender = t0 + 33;
          drawn = 0; tick(t0 + 8); o.early = drawn; Render.resize(); drawn = 0; tick(t0 + 16); o.resized = [Render.dirty, drawn > 0];
          // a colour is dragged for two seconds, a new picture at every refresh: the next one after that is not put off by it
          Render.renderer.render = () => { drawn++; }; o.after = []; for (const [hz, lim] of [[60, 30], [120, 60], [120, 30], [144, 60]]) { Main.gfx = Object.assign({}, g0, { fpsLimit: lim }); let z = performance.now(), n = 0; Main.nextRender = null; for (let i = 0; i < hz * 2; i++) { Render.dirty = true; tick(z += 1000 / hz); }
            Render.dirty = false; const z0 = z; drawn = 0; while (!drawn && z - z0 < 8000) tick(z += 1000 / hz); const first = z - z0; drawn = 0; for (let i = 0; i < hz; i++) tick(z += 1000 / hz); o.after.push([hz, lim, Math.round(first), drawn]); }
        } finally { Render.renderer.render = rr; }
      } finally { window.requestAnimationFrame = raf; Main.measure = m0; Main.gfx = g0; Main.nextRender = null; Main.last = performance.now(); raf(Main.loop); } return o; });
    ok(r.cleared === true && r.auto[0] === false && r.auto[1] === true, 'drawn after the change: ' + JSON.stringify(r));
    for (const [hz, lim, first, n] of r.after) ok(first <= 1000 / lim + 1000 / hz && Math.abs(n - lim) <= 2, `after a drag the picture goes on, at its limit (${lim} at ${hz} Hz): ${JSON.stringify(r.after)}`);
    ok(r.early === 0 && r.resized[0] === false && r.resized[1] === true, 'under a limit of 30 frames an early tick is skipped, but not after a resize: ' + JSON.stringify(r));
  });
  await t('2.1.10 taps that carry over: a double tap does not press what its first tap brought under the finger (No thanks, Main menu), a finger that taps on through a crash buys no revive; two different buttons and Back twice work', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await m.newPage(); watch(p);
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 }); await p.evaluate(still);
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; });
      const at = (q) => p.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, q);
      const under = ([x, y]) => p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y), b = e && e.closest('button'); return b ? b.textContent : ''; }, [x, y]);
      const crash = () => p.evaluate(() => { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); return Main.state; });
      const now = () => p.evaluate(() => [Main.state, UI.current, Save.data.stats.restarts || 0]);
      // both taps as they reach the page from a finger: 150 ms apart by their own time, handed over at once, so that a slow
      // machine handles the second one late but does not stretch the gap. (Firefox and WebKit get theirs by a timer, up to 30 ms late on
      // a busy machine: the two must only be quicker than the half second the game counts as one tap)
      const cdp = await m.newCDPSession(p); await p.evaluate(() => { window.__ts = []; window.addEventListener('mouseup', (e) => window.__ts.push(e.timeStamp), true); });
      const twice = async ([x, y], gap = 0.15) => { const T = Date.now() / 1000, go = (type, dt, clickCount) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount, timestamp: T + dt });
        await p.evaluate(() => { window.__ts = []; }); await Promise.all([go('mousePressed', 0, 1), go('mouseReleased', 0.04, 1), go('mousePressed', gap, 2), go('mouseReleased', gap + 0.04, 2)]); await p.waitForTimeout(80);
        const g = await p.evaluate(() => window.__ts); ok(g.length === 2 && g[1] - g[0] > gap * 1000 - 30 && g[1] - g[0] < 490, `two taps, ${gap * 1000} ms apart: ` + JSON.stringify(g)); };
      const hits = [];
      for (const [text, gap] of [[1, 0.15], [1.25, 0.15], [1, 0.44]]) { await p.evaluate((f) => { Save.data.settings.access.textSize = f; Main.applySettings(); }, text);
        ok(await crash() === 'revive', 'the offer is open'); await p.waitForTimeout(560); const no = await at('#revive-no'); await twice(no, gap); let s = await now(); hits.push(await under(no));
        ok(s[0] === 'over' && s[1] === 'results', `a double tap on No thanks ends on the results (${gap} s): ` + JSON.stringify([s, hits]));
        const menu = await at('#res-menu'); await p.waitForTimeout(560); await twice(menu, gap); s = await now(); hits.push(await under(menu));
        ok(s[0] === 'menu' && s[1] === 'menu', `a double tap on Main menu ends on the menu (${gap} s): ` + JSON.stringify([s, hits])); await p.waitForTimeout(560); }
      ok(hits.some((x) => x), 'there was a button under the second tap (or this test proves nothing): ' + JSON.stringify(hits));
      // a slower second tap at the same place counts, as do two quick taps on different buttons, and Back twice
      await p.evaluate(() => { Save.data.settings.access.textSize = 1; Main.applySettings(); UI.show('menu'); });
      const r = await p.evaluate(async () => { const o = {}, wait = (n) => new Promise((f) => setTimeout(f, n)), tap = (e, xy) => { const b = e.getBoundingClientRect(), [x, y] = xy || [b.left + b.width / 2, b.top + b.height / 2]; e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y, view: window })); return [x, y]; };
        const probe = () => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'probe'; let n = 0; b.onclick = () => n++; document.querySelector('#ui .screen').append(b); return [b, () => n]; };
        const go = [...document.querySelectorAll('#ui button')].find((b) => /Statistics|Settings/.test(b.textContent)); await wait(400);
        let xy = tap(go); let [b, n] = probe(); tap(b, xy); o.quick = n(); await wait(560); tap(b, xy); o.slow = n(); // same place: ignored while quick, taken later
        UI.show('menu'); await wait(400); tap([...document.querySelectorAll('#ui button')].find((x) => /Settings/.test(x.textContent)), [40, 40]); [b, n] = probe(); tap(b, [300, 700]); o.elsewhere = n();
        await wait(400); UI.show('account'); UI.ret = () => UI.show('boards'); const back = () => document.querySelector('#ui .head .btn[aria-label="Back"]'); tap(back(), [340, 60]); const mid = UI.current; tap(back(), [340, 60]); o.back = [mid, UI.current];
        UI.show('settings', { tab: 'data' }); await wait(400); const red = [...document.querySelectorAll('#ui .btn.danger')][0]; xy = tap(red); const dlg = !!UI.modal, yes = UI.modal && [...UI.modal.querySelectorAll('button')].pop(); if (yes) tap(yes, xy); o.dialog = [dlg, !!UI.modal]; UI.closeModal(); // the second tap never confirms a question it cannot have read
        red.click(); o.key = !!UI.modal; UI.closeModal(); return o; });
      ok(r.quick === 0 && r.slow === 1 && r.elsewhere === 1, 'same place and quick: ignored; later, or elsewhere: taken: ' + JSON.stringify(r));
      ok(r.back[0] === 'boards' && r.back[1] === 'menu', 'Back twice goes two levels up: ' + JSON.stringify(r.back));
      ok(r.dialog[0] && r.dialog[1] && r.key, 'a double tap opens the question and does not answer it; the keyboard is not affected: ' + JSON.stringify([r.dialog, r.key]));
      // a finger that taps on four times a second at one spot, from the run through the crash into the offer: nothing is bought
      // while it goes on. After a pause, and once the offer has been up for half a second, the same spot counts; so does a
      // finger that taps on for more than a second and a half: by then the offer has been seen
      const mash = (msAfter) => p.evaluate(async (msAfter) => { Main.quitToMenu(); Save.data.settings.unranked = true; Save.data.wallet.shards = 300; Main.startRun('classic', { instant: true }); const run = Main.run, wait = (n) => new Promise((f) => setTimeout(f, n));
        for (let i = 0; i < 60; i++) Main.update(1 / 60); let xy = [195, 500], taps = 0, gap = 0, lastHit = 0; const hit = () => { const z = performance.now(); if (lastHit) gap = Math.max(gap, z - lastHit); lastHit = z; taps++; const [x, y] = xy, e = document.elementFromPoint(x, y) || document.body, o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window }; e.dispatchEvent(new PointerEvent('pointerdown', { ...o, isPrimary: true, pointerType: 'touch' })); e.dispatchEvent(new MouseEvent('click', { ...o, detail: 1 })); };
        // where the button will be: the offer is opened once and closed again
        Physics._die(run.st, Main.ev, 'crash'); UI.show('revive', { run }); const b = document.querySelector('#revive-shards').getBoundingClientRect(); xy = [b.left + b.width / 2, b.top + b.height / 2]; UI.show(null); await wait(560);
        hit(); await wait(250); hit(); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60);
        const T = performance.now(), log = []; while (performance.now() - T < msAfter && Main.state === 'revive') { await wait(250); hit(); log.push([Math.round(performance.now() - T), Main.state]); }
        const o = { on: Main.state, shards: Save.data.wallet.shards, taps, log, gap }; if (Main.state === 'revive') { await wait(560); hit(); o.after = [Main.state, Save.data.wallet.shards]; } return o; }, msAfter);
      const steady = async (ms) => { for (let i = 0; ; i++) { const q = await mash(ms); if (q.gap < 440 || i > 7) return q; } }; // (a busy machine can stretch the gap between two taps beyond the half second that makes them one series: then it is no such finger, and it is tried again)
      const q = await steady(1100); ok(q.on === 'revive' && q.shards === 300 && q.taps >= 5, 'tapping on through the crash bought a revive: ' + JSON.stringify(q)); ok(q.after[0] === 'countdown' && q.after[1] === 250, 'after a pause the button works: ' + JSON.stringify(q));
      const lng = await steady(4000); ok(lng.on === 'countdown' && lng.log[lng.log.length - 1][0] >= 1400, 'who goes on tapping for longer is taken at their word: ' + JSON.stringify(lng));
      // the first half second of a screen that comes by itself takes no tap, wherever it lands; a mouse and a finger alike
      const early = await p.evaluate(async () => { Main.quitToMenu(); Save.data.wallet.shards = 300; const wait = (n) => new Promise((f) => setTimeout(f, n)), o = [];
        for (const ms of [200, 620]) { await wait(560); Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60);
          const alone = UI.aloneAt === UI.shownAt; UI.shownAt = UI.aloneAt = performance.now() - ms; if (!alone) o.push('not by itself'); const e = document.querySelector('#revive-no'), b = e.getBoundingClientRect(), q = { bubbles: true, cancelable: true, clientX: b.left + 9, clientY: b.top + 9, view: window }; e.dispatchEvent(new PointerEvent('pointerdown', q)); e.dispatchEvent(new MouseEvent('click', { ...q, detail: 1 })); o.push(Main.state); if (Main.state === 'revive') { e.click(); o.push(Main.state); } Main.quitToMenu(); }
        return o; });
      ok(JSON.stringify(early) === '["revive","over","over"]', 'a tap 0.2 s after the offer came is ignored (the keyboard is not), one after 0.6 s counts: ' + JSON.stringify(early));
    } finally { await m.close(); }
  });
  await t('2.1.10 a tap on the text of a switch in the settings switches it, also where a finger has scrolled the menu or steered a run before', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }), p = await m.newPage(); watch(p);
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 45000 }); await p.evaluate(still);
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; window.__up = 0; for (const x of ['pointerup', 'pointercancel']) window.addEventListener(x, () => window.__up++, true); window.__sw = () => [...document.querySelectorAll('#ui label.f')].filter((x) => x.querySelector('input.switch'))[1]; });
      const cdp = await m.newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
      // the tap on the label's text; the browser sends a second click to the switch itself
      const place = () => p.evaluate(() => { UI.show('settings', { tab: 'access' }); const l = __sw().querySelector('.lab'), r = l.getBoundingClientRect(); return [r.x + Math.min(40, r.width / 2), r.y + r.height / 2]; }), on = () => p.evaluate(() => __sw().querySelector('input').checked);
      const drag = async ([x, y], dx, dy) => { const n = await p.evaluate(() => window.__up); await touch('touchStart', [[x, y]]); for (let k = 1; k <= 8; k++) { await touch('touchMove', [[x + dx * k / 8, y + dy * k / 8]]); await p.waitForTimeout(16); } await touch('touchEnd', []); await p.waitForFunction((n) => window.__up > n, n, { timeout: 20000 }); };
      const [x, y] = await place(), got = {};
      for (const how of ['nothing before', 'scrolled', 'steered']) {
        await p.evaluate(() => UI.show('menu')); await p.waitForTimeout(600);
        if (how === 'scrolled') await drag([x + 6, y + 5], 4, -120);
        if (how === 'steered') { await p.evaluate(() => Main.startRun('zen', { instant: true })); await p.waitForTimeout(400); await drag([x + 10, y + 8], 60, 6); await p.evaluate(() => Main.quitToMenu()); }
        await place(); await p.waitForTimeout(700); const a = await on(); await p.touchscreen.tap(x, y); await p.waitForTimeout(300); const b = await on(); await p.waitForTimeout(600); await p.touchscreen.tap(x, y); await p.waitForTimeout(300); got[how] = [a !== b, a === await on()];
      }
      ok(JSON.stringify(got) === JSON.stringify({ 'nothing before': [true, true], scrolled: [true, true], steered: [true, true] }), 'the first tap switches, the second one back: ' + JSON.stringify(got));
    } finally { await m.close(); }
  });
  await t('2.1.10 a slow device: a tap made before the next screen could be seen presses nothing on it (a button elsewhere, the revive offer), quick taps on one screen count; the run\'s own Pause, held across "Go!", pauses', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await m.newPage(); watch(p);
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 }); await p.evaluate(still);
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; window.__taps = []; window.addEventListener('mousedown', (e) => window.__taps.push([e.timeStamp, performance.now()]), true);
        window.__slow = (name, ms) => { const b = SCREENS[name]; SCREENS[name] = (d) => { const e = performance.now() + ms; while (performance.now() < e); return b(d); }; return () => { SCREENS[name] = b; }; }; });
      const cdp = await m.newCDPSession(p), at = (text, sel = '#ui button') => p.evaluate(([text, sel]) => { const b = [...document.querySelectorAll(sel)].find((x) => new RegExp(text).test(x.textContent)), r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [text, sel]);
      // taps with their own times, all handed over at once: the page finds them when it has built the next screen
      const taps = async (list, busy) => { await p.evaluate(() => { __taps = []; }); const T = Date.now() / 1000, work = busy && p.evaluate(busy); if (busy) await p.waitForTimeout(120); const go = (type, [x, y], dt) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, timestamp: T + dt });
        await Promise.all(list.flatMap(([xy, dt]) => [go('mousePressed', xy, dt), go('mouseReleased', xy, dt + 0.04)])); await work; await p.waitForTimeout(100); };
      const st = () => p.evaluate(() => ({ state: Main.state, scr: UI.current, tab: UI.data && UI.data.tab, shards: Save.data.wallet.shards, taps: __taps.map((x) => x.map(Math.round)), shown: Math.round(UI.shownAt) }));
      // "Game modes", and 0.2 s later a tap where the next screen has its first Play: it takes 0.6 s to come
      await p.evaluate(() => UI.show('modes')); const play = await p.evaluate(() => { const b = [...document.querySelectorAll('#ui .card button, #ui button.card')].find((x) => x.getBoundingClientRect().top > 120 && x.getBoundingClientRect().bottom < 800), r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await p.evaluate(() => { UI.show('menu'); window.__undo = __slow('modes', 600); }); await p.waitForTimeout(560); await taps([[await at('Game modes|Modes'), 0], [play, 0.2]]); let s = await st();
      ok(s.taps.length === 2 && s.taps[1][0] < s.shown && s.taps[1][1] >= s.shown, 'the second tap was made before the screen was there and handled after (or this proves nothing): ' + JSON.stringify(s)); ok(s.scr === 'modes' && s.state === 'menu', 'it started a run nobody asked for: ' + JSON.stringify(s));
      await p.waitForTimeout(700); await taps([[play, 0]]); s = await st(); ok(s.state !== 'menu' || s.scr !== 'modes', 'the same place works once the screen has been seen: ' + JSON.stringify(s)); await p.evaluate(() => { __undo(); if (Main.run) Main.quitToMenu(); });
      // two tabs of the settings pressed one after the other, each building the screen again: both count
      await p.evaluate(() => { UI.show('settings', { tab: 'controls' }); window.__undo = __slow('settings', 400); }); await p.waitForTimeout(560); await taps([[await at('^Graphics'), 0], [await at('^Audio'), 0.2]]); s = await st(); await p.evaluate(() => __undo());
      ok(s.scr === 'settings' && s.tab === 'audio' && s.taps[1][0] < s.shown, 'the second tab press counts: ' + JSON.stringify(s));
      // the offer takes 0.7 s to come; a tap of the run lands on its first button
      const b = await p.evaluate(() => { Save.data.settings.unranked = true; Save.data.wallet.shards = 300; window.__crash = () => { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); return Math.round(performance.now()); };
        __crash(); const r = document.querySelector('#revive-shards').getBoundingClientRect(); Main.declineRevive(); Main.quitToMenu(); window.__undo = __slow('revive', 700); return [r.left + r.width / 2, r.top + r.height / 2]; });
      // (until the tap falls into the time the offer is built; one of a try that came after the offer could be seen may buy, so each try is judged by its own wallet)
      const tries = []; let hit = false; for (let i = 0, dt = 0.6; i < 8 && !hit; i++) { await p.waitForTimeout(560); const had = await p.evaluate(() => { Main.quitToMenu(); return (Save.data.wallet.shards = 300); }); await taps([[b, dt]], () => __crash()); s = await st(); if (!s.taps.length) continue;
        const early = s.taps[0][0] < s.shown, off = s.shown - 350 - s.taps[0][0]; tries.push([Math.round(dt * 1000), ...s.taps[0], s.shown, s.state, s.shards]); if (early) ok(s.state === 'revive' && s.shards >= had, 'a tap made before the offer could be seen bought a revive: ' + JSON.stringify([s, tries])); hit = early && Math.abs(off) < 300 && s.taps[0][1] >= s.shown; dt += off / 1000; }
      ok(hit, 'the tap was made while the offer was built (or this proves nothing): ' + JSON.stringify(tries)); await p.evaluate(() => { __undo(); Main.quitToMenu(); });
      const z = await p.evaluate(() => { Main.startRun('classic', {}); const b = document.querySelector('.hud-pause'), r = b.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + 9, clientY: r.top + 9, view: window }; for (let i = 0; i < 50; i++) Main.update(1 / 60); const a = Main.state;
        b.dispatchEvent(new PointerEvent('pointerdown', { ...o, isPrimary: true, pointerType: 'mouse' })); for (let i = 0; i < 400 && Main.state === 'countdown'; i++) Main.update(1 / 60); const c = Main.state; b.dispatchEvent(new MouseEvent('click', { ...o, detail: 1 })); return [a, c, Main.state, UI.current]; });
      ok(JSON.stringify(z) === '["countdown","playing","paused","pause"]', 'Pause, pressed in the countdown and let go in the run: ' + JSON.stringify(z));
    } finally { await m.close(); }
  });
  // an iPhone stops the timers of a hidden page and may throw it away without any event: the run waiting at "Keep going?" was lost
  const parkHelp = () => {
        Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Save.data.wallet.shards = 100; Save.data.settings.unranked = true; Save.write();
        const calls = []; Online.req = async (mt, path) => { calls.push(path); return { status: 0, data: null }; }; Online.whoami = async () => {}; Online.syncMine = async () => false;
        Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester'; Online.st.queue = []; Online.save();
        window.__T = { stored: () => JSON.parse(localStorage.getItem('prism-descent-save')), queue: () => (JSON.parse(localStorage.getItem(Online.KEY)) || {}).queue || [],
          hide: (v) => { Object.defineProperty(document, 'hidden', { get: () => v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); },
          crash: (shards, wait) => { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 90; i++) Main.update(1 / 60); run.shards = shards; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); Main.update(1 / 60); if (wait) for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); return run; },
          sum: (D) => [D.stats.runs, D.wallet.shards, (D.boards['u-classic'] || []).length, D.stats.crashes], sent: () => calls.filter((x) => /submit/.test(x)).length };
  };
  const openGame = async (p, url) => { await p.goto(url + '?online=local'); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 }); await p.evaluate(still); };
  // (the later pages start signed in to the stand-in server, which is not running here)
  const noServer = (x) => x.route('http://localhost:8787/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '[]' }));
  const lastRun = (p) => p.evaluate(() => [...document.querySelectorAll('.toast')].map((e) => e.textContent).filter((x) => /last run/i.test(x)));
  await t('2.1.10 a hidden page that is thrown away keeps its crashed run, at the offer and in the crash animation; back in time the offer goes on, and nothing counts twice', async () => {
    const web = await overHttp(), c = await web.ctx({ viewport: { width: 390, height: 844 } }), m = await c.newPage(); watch(m); let k = null; const open = (p) => openGame(p, web.url);
    try {
      await noServer(c); await open(m); await m.evaluate(parkHelp);
      const r = await m.evaluate(async () => { const T = window.__T, o = {}, toasts = []; const toast = UI.toast; UI.toast = (...a) => { toasts.push(a.join(' | ')); return toast.apply(UI, a); };
        // at the offer: stored as if it had ended, while the page itself changes nothing
        let run = T.crash(7, true); o.offer = [Main.state, ...T.sum(T.stored())]; const live = JSON.stringify(Save.data), ses = JSON.stringify(Session), nt = toasts.length;
        T.hide(true); o.hidden = [Main.state, run.over, ...T.sum(T.stored())]; o.same = [JSON.stringify(Save.data) === live, JSON.stringify(Session) === ses, toasts.length === nt, UI.current];
        const q = T.queue(); o.queue = [q.length, q.length && Math.round((q[0].retryAt - Date.now()) / 1000), T.sent()]; window.__text = localStorage.getItem('prism-descent-save'); o.score = Scoring.score(run);
        // back in time: the page's own save again, and the offer goes on
        T.hide(false); o.back = [Main.state, UI.current, ...T.sum(T.stored()), T.queue().length, JSON.stringify(Save.data) === live, T.sent()];
        T.hide(true); T.hide(false); o.again = [Main.state, ...T.sum(T.stored())];
        await Main.revive('shards'); o.revived = [Main.state, Save.data.wallet.shards];
        for (let i = 0; i < 400 && Main.state === 'countdown'; i++) Main.update(1 / 60);
        for (let i = 0; i < 20; i++) Main.update(1 / 60); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); Main.update(1 / 60);
        // in the crash animation
        o.dying = Main.state; T.hide(true); o.dyingHidden = [Main.state, ...T.sum(T.stored())]; T.hide(false); o.dyingBack = [Main.state, ...T.sum(T.stored())];
        for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); Main.declineRevive(); o.end = [Main.state, UI.current, ...T.sum(Save.data), ...T.sum(T.stored()), Session.runs, T.queue().length, T.queue().some((x) => x.retryAt)];
        // the 30 s are over while hidden (a computer): it ends for good, once
        const st0 = window.setTimeout; let held = null; window.setTimeout = (fn, ms, ...a) => (ms === 30000 ? (held = fn, -1) : st0(fn, ms, ...a));
        try { T.crash(1, true); T.hide(true); held(); } finally { window.setTimeout = st0; } o.timer = [Main.state, ...T.sum(T.stored())]; T.hide(false); o.timerBack = [Main.state, ...T.sum(T.stored()), ...T.sum(Save.data)];
        // closed while hidden: the same
        T.crash(1, true); T.hide(true); window.dispatchEvent(new Event('pagehide')); o.closed = [Main.state, ...T.sum(T.stored()), ...T.sum(Save.data)]; T.hide(false);
        UI.toast = toast; return o; });
      const E = (a, b, m2) => ok(JSON.stringify(a) === JSON.stringify(b), m2 + ': ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b) + ' ' + JSON.stringify(r));
      E(r.offer, ['revive', 0, 100, 0, 0], 'before'); E(r.hidden, ['revive', false, 1, 107, 1, 1], 'hidden at the offer: the stored save holds the run'); E(r.same, [true, true, true, 'revive'], 'the page itself is unchanged and says nothing');
      ok(r.queue[0] === 1 && r.queue[1] > 100 && r.queue[1] <= 120 && r.queue[2] === 0, 'the run waits for the online board, not sent yet: ' + JSON.stringify(r.queue));
      E(r.back, ['revive', 'revive', 0, 100, 0, 0, 0, true, 0], 'back in time'); E(r.again, ['revive', 0, 100, 0, 0], 'twice'); E(r.revived, ['countdown', 50], 'the revive is paid once');
      E(r.dying, 'dying', 'the second crash'); E(r.dyingHidden, ['dying', 1, 57, 1, 1], 'hidden in the animation'); E(r.dyingBack, ['dying', 0, 50, 0, 0], 'back in the animation');
      E(r.end, ['over', 'results', 1, 57, 1, 1, 1, 57, 1, 1, 1, 1, false], 'the run counts once'); E(r.timer, ['over', 2, 58, 2, 2], 'ended after 30 s'); E(r.timerBack, ['over', 2, 58, 2, 2, 2, 58, 2, 2], 'and nothing changes on return'); E(r.closed, ['over', 3, 59, 3, 3, 3, 59, 3, 3], 'closed while hidden');
      // the page is gone without an event: the next one starts from what was stored, and says so once
      k = await web.ctx({ viewport: { width: 390, height: 844 } }); await noServer(k); await k.addInitScript((text) => { if (!localStorage.getItem('prism-descent-save')) localStorage.setItem('prism-descent-save', text); }, await m.evaluate(() => window.__text));
      const g = await k.newPage(); watch(g); await open(g);
      const say = async () => ({ s: await g.evaluate(() => [Save.data.stats.runs, Save.data.wallet.shards, (Save.data.boards['u-classic'] || []).length]), t: await lastRun(g) });
      const g1 = await say(); E(g1.s, [1, 107, 1], 'the next start has the run'); ok(g1.t.length === 1 && g1.t[0].includes('Classic') && g1.t[0].includes(r.score.toLocaleString('en-US')), 'it says so: ' + JSON.stringify([g1, r.score]));
      await g.waitForTimeout(500); await open(g); const g2 = await say(); E(g2.s, [1, 107, 1], 'the second start'); ok(g2.t.length === 0, 'said once: ' + JSON.stringify(g2));
      // opened in the background it is said when the player looks at it (a notice lasts four seconds)
      await g.evaluate(() => localStorage.removeItem('prism-descent-save-told')); await k.addInitScript(() => Object.defineProperty(document, 'hidden', { get: () => !window.__seen, configurable: true }));
      const b = await k.newPage(); watch(b); await open(b); const b1 = await lastRun(b); await b.evaluate(() => { window.__seen = true; document.dispatchEvent(new Event('visibilitychange')); }); const b2 = await lastRun(b); ok(b1.length === 0 && b2.length === 1, 'opened in the background: ' + JSON.stringify([b1, b2]));
      // two runs wait: each is told once, also when the mark of the later one has left the save again (its run went on)
      const g3 = await g.evaluate(() => { const D = Save.data, a = D.parked, say = [], toast = UI.toast, tell = (marks) => { D.parked = marks; const n = say.length; Main.tellParked(); return say.length - n; }; UI.toast = (x, title) => say.push(title); try { return [tell(a), tell(a + ' ' + a.slice(0, -1) + (a.endsWith('0') ? '1' : '0')), tell(a)]; } finally { UI.toast = toast; D.parked = a; } });
      E(g3, [0, 1, 0], 'two runs: told before, told now, not told again');
    } finally { await c.close(); if (k) await k.close(); web.close(); }
  });
  await t('2.1.10 a second page of the game while a crashed run waits in the first: only opened, it ends no offer; used, the run ends where it crashed; each run counts once, whichever page comes back first; the next start announces none of them', async () => {
    const web = await overHttp(), c = await web.ctx({ viewport: { width: 390, height: 844 } }), m = await c.newPage(), n = await c.newPage(); watch(m); watch(n); const open = (p) => openGame(p, web.url), E = (a, b, m2) => ok(JSON.stringify(a) === JSON.stringify(b), m2 + ': ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b));
    try {
      await noServer(c); await open(m); await m.evaluate(parkHelp);
      // it is only looked at: back in the first one, whichever event the browser sends first, the offer goes on. The second one
      // writes nothing into the save: it noted there that it had told of the run, and that ended the offer, or, when the player was
      // back before its start was over, counted the run twice (third and fourth review of 2.1.10)
      await m.evaluate(() => { __T.crash(10, true); }); const text = (p) => p.evaluate(() => localStorage.getItem('prism-descent-save'));
      for (const first of ['focus', 'visibilitychange']) {
        await m.evaluate(() => __T.hide(true)); const was = await text(m); await open(n); const n0 = [await n.evaluate(() => [Save.data.stats.runs, Save.data.wallet.shards]), await lastRun(n)];
        E(n0[0], [1, 110], 'the new tab has the run'); ok(n0[1].length === 1 && !/closed/.test(n0[1][0]), 'and tells of it, without claiming that the game was closed: ' + JSON.stringify(n0));
        await n.waitForTimeout(500); ok(await text(n) === was && await text(m) === was, 'a page that is only opened writes into the save');
        const y = await m.evaluate((first) => { if (first === 'focus') { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); window.dispatchEvent(new Event('focus')); } __T.hide(false); if (first !== 'focus') window.dispatchEvent(new Event('focus')); return [Main.state, UI.current, ...__T.sum(Save.data), ...__T.sum(__T.stored()), __T.stored().parked]; }, first);
        E(y, ['revive', 'revive', 0, 100, 0, 0, 0, 100, 0, 0, ''], `back (${first} first): the offer goes on, the run is not counted yet`);
      }
      // a second page of the game goes on from the stored save while the first is hidden: the run ends where it crashed, once
      await m.evaluate(() => __T.hide(true)); await open(n);
      // (there someone else has signed in meanwhile: for the online board the run is theirs who are signed in when it ends, as every
      // run; it was sent for both: fourth review of 2.1.10)
      const n1 = await n.evaluate(() => { const D = Save.data, w = [D.stats.runs, D.wallet.shards]; Online.req = async () => ({ status: 0, data: null }); Online.st.session = { access: 'x2', refresh: 'y2', exp: Date.now() + 1e9, uid: 'u2', sid: 's2' }; Online._fresh = true; Online.save(); D.wallet.shards += 3; Save.write(); return w; }); E(n1, [1, 110], 'the second page has the run');
      const sees = (p, runs, shards) => p.waitForFunction(([r, w]) => { const D = JSON.parse(localStorage.getItem('prism-descent-save')); return D.stats.runs === r && D.wallet.shards === w; }, [runs, shards], { timeout: 30000 }); // (what one page stores reaches the other a moment later)
      await sees(m, 1, 113); await m.waitForFunction(() => Online.uid() === 'u2', null, { timeout: 30000 });
      const z = await m.evaluate(() => { const sc = Scoring.score(Main.run), who = () => __T.queue().filter((x) => x.clientScore === sc).map((x) => x.uid), w = who(); __T.hide(false); return [Main.state, UI.current, ...__T.sum(Save.data), Main.lastSummary.score === sc, Save.data.parked, __T.stored().parked, w, who()]; });
      E(z, ['over', 'results', 1, 113, 1, 1, true, '', '', ['u1'], ['u2']], 'the first page shows its results and books nothing twice; the run waits to be sent for one player');
      // both pages wait with a crashed run of their own: each counts once, whichever comes back first
      await m.evaluate(() => { __T.crash(10, true); __T.hide(true); }); await sees(n, 2, 123);
      const w1 = await n.evaluate(() => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
        window.__hide = (v) => { Object.defineProperty(document, 'hidden', { get: () => v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
        Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 90; i++) Main.update(1 / 60); run.shards = 20; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state !== 'revive'; i++) Main.update(1 / 60);
        __hide(true); const D = JSON.parse(localStorage.getItem('prism-descent-save')); return [Main.state, Save.data.stats.runs, D.stats.runs, D.wallet.shards]; });
      E(w1, ['revive', 2, 3, 143], 'the second page waits too'); await sees(m, 3, 143);
      const w2 = await m.evaluate(() => { __T.hide(false); return [Main.state, UI.current, ...__T.sum(Save.data), ...__T.sum(__T.stored())]; }); E(w2, ['over', 'results', 3, 143, 3, 3, 3, 143, 3, 3], 'the first page back: its run has been counted');
      { const text = () => localStorage.getItem('prism-descent-save'); let a = 1, b = 2; for (let i = 0; i < 300 && a !== b; i++) { a = await m.evaluate(text); b = await n.evaluate(text); if (a !== b) await n.waitForTimeout(100); } ok(a === b, 'the two pages never hold the same save'); } // (nobody changes tabs faster than that)
      const w3 = await n.evaluate(() => { __hide(false); const x = [Main.state, Save.data.stats.runs, Save.data.wallet.shards]; Main.declineRevive(); const D = JSON.parse(localStorage.getItem('prism-descent-save')); return [...x, Main.state, D.stats.runs, D.wallet.shards]; });
      E(w3, ['revive', 2, 123, 'over', 3, 143], 'the second page back: its offer goes on, and its run counts once');
      // the results of all of them have been seen: the next start has nothing to say (it named the last run as one that had been waiting)
      await open(n); const n3 = await lastRun(n); ok(n3.length === 0, 'the next start announces a run whose results were shown: ' + JSON.stringify(n3));
    } finally { await c.close(); web.close(); }
  });
  // (a random test of 100s of such sequences found every sixth one wrong before; these are its shortest)
  await t('2.1.10 changing between two tabs, in the order the browser tells them (the one the player goes to first): every crashed run counts once, none is lost, and the tabs do not keep answering each other', async () => {
    const web = await overHttp(), c = await web.ctx({ viewport: { width: 390, height: 844 } }), P = [await c.newPage(), await c.newPage()]; P.forEach(watch);
    const E = (x, y, m) => ok(JSON.stringify(x) === JSON.stringify(y), m + ': ' + JSON.stringify(x) + ', expected ' + JSON.stringify(y));
    try {
      for (const p of P) { await p.goto(web.url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 }); await p.evaluate(still);
        await p.evaluate(() => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Save.data.settings.unranked = true; Save.write();
          let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true });
          const text = () => localStorage.getItem('prism-descent-save'), sum = (D) => [D.stats.runs, D.wallet.shards, (D.boards['u-classic'] || []).length];
          window.__T = { come() { window.dispatchEvent(new Event('focus')); hid = false; document.dispatchEvent(new Event('visibilitychange')); }, go() { window.dispatchEvent(new Event('blur')); hid = true; document.dispatchEvent(new Event('visibilitychange')); },
            mine: () => sum(Save.data), stored: () => sum(JSON.parse(text())),
            crash(shards) { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 90; i++) Main.update(1 / 60); run.shards = shards; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state !== 'revive'; i++) Main.update(1 / 60); return Main.state; } }; }); }
      const [m, n] = P;
      const has = (p, v) => p.waitForFunction((x) => JSON.stringify(__T.mine()) === x, JSON.stringify(v), { timeout: 30000 }); // (what one page stores reaches the other a moment later, on a busy machine after more than a second)
      const text = () => localStorage.getItem('prism-descent-save'), same = async () => { for (let i = 0; i < 300; i++) { if (await m.evaluate(text) === await n.evaluate(text)) return; await n.waitForTimeout(100); } throw new Error('the two pages never hold the same save'); }; // (both read anew each time: a page may store again a moment after a change)
      // the player goes from one tab to the other; returned is what the second one shows at that moment (what the first stores on being left changes it again)
      const go = async (from, to) => { await same(); const s = await to.evaluate(() => { __T.come(); return [Main.state, UI.current, ...__T.mine()]; }); await same(); await from.evaluate(() => __T.go()); return s; };
      await n.evaluate(() => __T.go()); await m.evaluate(() => __T.come());
      // a crashed run waits in the first tab; the other one has it without being touched, and nothing it stores then drops it
      E(await m.evaluate(() => __T.crash(5)), 'revive', 'the offer'); await go(m, n); await has(n, [1, 5, 1]);
      E(await n.evaluate(() => { Save.data.settings.audio.music = 0.31; Save.touch(); Save.flush(); return [...__T.stored(), JSON.parse(localStorage.getItem('prism-descent-save')).settings.audio.music]; }), [1, 5, 1, 0.31], 'a setting changed in the other tab keeps the run');
      E(await go(n, m), ['over', 'results', 1, 5, 1], 'back: the run has been counted, and ends where it crashed');
      // both wait with a run of their own, and nothing else was stored: both offers go on, each run counts once
      await m.evaluate(() => { Main.quitToMenu(); __T.crash(10); }); await go(m, n); await has(n, [2, 15, 2]); await n.evaluate(() => __T.crash(20));
      E(await go(n, m), ['revive', 'revive', 1, 5, 1], 'the first tab: its offer goes on'); await has(m, [2, 25, 2]);
      await m.evaluate(() => Main.declineRevive()); E(await m.evaluate(() => [...__T.mine(), ...__T.stored()]), [3, 35, 3, 3, 35, 3], 'its run counts once');
      E(await go(m, n), ['over', 'results', 3, 35, 3], 'the second tab: its run has been counted, once'); await has(m, [3, 35, 3]);
      // a page that takes a save over stores nothing itself, whatever screen is open: two tabs would keep waking each other
      const scr = ['menu', 'modes', 'themes', 'settings', 'stats', 'boards', 'achievements', 'howto', 'studio'], many = await n.evaluate(async (scr) => { Main.quitToMenu(); const bc = [], put = Storage.prototype.setItem; let own = 0; Storage.prototype.setItem = function (k, v) { if (k === 'prism-descent-save') own++; return put.call(this, k, v); };
        for (const x of scr) { if (x === 'studio') Studio.open(); UI.show(x); await new Promise((r) => setTimeout(r, 450)); Save.flush(); own = 0; const D = JSON.parse(localStorage.getItem('prism-descent-save')); D.wallet.shards++; put.call(localStorage, 'prism-descent-save', JSON.stringify(D)); window.dispatchEvent(new StorageEvent('storage', { key: 'prism-descent-save' })); const took = Save.data.wallet.shards === D.wallet.shards && UI.current === x; await new Promise((r) => setTimeout(r, 450)); if (own || !took) bc.push([x, own, took]); }
        Storage.prototype.setItem = put; return bc; }, scr); E(many, [], 'screens that store something when a save is taken over, or do not take it');
      // not in the middle of a run: at its pause
      const mid = await n.evaluate(async () => { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Save.flush(); const D = JSON.parse(localStorage.getItem('prism-descent-save')), had = Save.data; D.wallet.shards += 7; localStorage.setItem('prism-descent-save', JSON.stringify(D)); window.dispatchEvent(new StorageEvent('storage', { key: 'prism-descent-save' }));
        const o = [Main.state, Save.data === had]; Main.pause(); return [...o, Main.state, UI.current, Save.data.wallet.shards === D.wallet.shards]; }); E(mid, ['playing', true, 'paused', 'pause', true], 'a run is not disturbed; its pause takes the save over');
    } finally { await c.close(); web.close(); }
  });
  await t('2.1.10 what another page may store while a crashed run waits: a tab of an older release takes no progress back; a save without the run gets it again; during an ad; an export carries no mark of it', async () => {
    await toMenu(); const r = await ev(async () => { Main.autoPause = () => {}; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; const KEY = 'prism-descent-save', o = {}, tick = (n = 30) => new Promise((f) => setTimeout(f, n)); let hid = false;
      const get = () => JSON.parse(localStorage.getItem(KEY)), put = (s) => { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new StorageEvent('storage', { key: KEY })); }, sum = (D) => [D.stats.runs, D.wallet.shards];
      const hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); }, crash = (shards) => { Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 90; i++) Main.update(1 / 60); run.shards = shards; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state !== 'revive'; i++) Main.update(1 / 60); return Main.state; };
      Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true });
      try {
        Save.data.stats.runs = 30; Save.data.wallet.shards = 350; Save.data.progress.xp = 4000; Save.data.settings.unranked = true; Save.data.parked = ''; UI.show('menu'); Save.write();
        // a tab of 2.1.9, open since the 20th run, stores its save for a setting that was changed there; one that is further on is taken over
        let s = get(); delete s.parked; s.stats.runs = 20; s.wallet.shards = 50; s.progress.xp = 2000; put(s); o.older = [...sum(Save.data), ...sum(get()), get().progress.xp];
        s = get(); delete s.parked; s.stats.runs = 31; s.progress.xp = 4100; put(s); o.further = [...sum(Save.data), Save.data.progress.xp];
        // hidden with a crashed run; another page stores a save made just before it could know of the run
        const before = get(); before.parked = ''; o.crash = crash(10); hide(true); o.parked = sum(get()); s = JSON.parse(JSON.stringify(before)); s.wallet.shards += 3; put(s); o.again = [...sum(get()), Main.state]; hide(false); o.back = [Main.state, ...sum(Save.data), ...sum(get())]; Main.declineRevive(); o.end = sum(get()); Main.quitToMenu();
        // another page changes something and changes it back. This page has taken the change over and is then on its own save
        // again; the settings, the sound and the theme in use were still those of the other one: what the player set from there
        // on did nothing, and what they drew was not stored (fourth review of 2.1.10)
        const mine = Object.assign(deepClone(Main.findTheme('')), { id: 'custom-mine', name: 'Mine' }), th = Save.data.theme.current; delete mine.builtIn; Save.data.theme.custom.push(mine); Save.data.theme.current = mine.id; Main.setTheme(Main.findTheme(mine.id), false);
        const undo = () => { const text = localStorage.getItem(KEY), c = JSON.parse(text); c.settings.audio.music = 0.31; put(c); const mid = Save.data.settings.audio.music; put(JSON.parse(text)); return [mid, localStorage.getItem(KEY) === text]; };
        const points = () => [Input.cfg === Save.data.settings.controls, Sound.cfg === Save.data.settings.audio, Save.data.theme.custom.includes(Main.theme)], all = sum(Save.data);
        crash(4); hide(true); o.undo = undo(); hide(false); o.undone = [Main.state, ...points(), Save.data.settings.audio.music !== 0.31, JSON.stringify(sum(Save.data)) === JSON.stringify(all)]; Main.quitToMenu();
        // changed, changed back and changed again: the last choice stays. (The third save is the text this page had read before: it
        // was taken for one it knew, and the older save was written over it: second look of the fourth review)
        { const m0 = Save.data.settings.audio.music; crash(4); hide(true); undo(); s = get(); s.settings.audio.music = 0.31; put(s); o.redo = [Save.data.settings.audio.music, get().settings.audio.music]; hide(false); o.redo.push(Main.state, Save.data.settings.audio.music, get().settings.audio.music); Main.quitToMenu(); Save.data.settings.audio.music = m0; Save.write(); }
        Save.data.theme.custom = Save.data.theme.custom.filter((x) => x !== mine && x.id !== mine.id); Save.data.theme.current = th; Main.setTheme(Main.findTheme(th), false); Save.write();
        // an ad plays; hidden, another page goes on from the save with the run in it; the ad is watched to its end after that
        let answer; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((f) => { answer = f; }) }); Save.data.settings.audio.muted = false; Save.heldMute = false;
        crash(5); const going = Main.revive('ad'); await tick(); hide(true); s = get(); s.wallet.shards += 7; put(s); o.during = [Main.state, Save.data.settings.audio.muted, get().settings.audio.muted]; hide(false); o.shown = Main.state; answer(true); o.ad = [await going, Main.state, ...sum(Save.data), ...sum(get()), Save.data.settings.audio.muted, Save.heldMute];
        // the same with a change that is undone, and an ad that is not watched to its end: the offer goes on
        Main.quitToMenu(); crash(5); { const go = Main.revive('ad'); await tick(); hide(true); undo(); answer(false); o.cut = [await go, Main.state, UI.current]; hide(false); o.cut.push(Main.state, ...points().slice(0, 2)); }
        // a practice run that another page booked while it waited, and that goes on from its checkpoint: its experience counts once
        Save.data.settings.practice.checkpoints = true; Save.data.settings.practice.invincible = false; Main.quitToMenu(); Main.startRun('practice', { instant: true }); { const run = Main.run; Main.autopilot = true; for (let i = 0; i < 240; i++) Main.update(1 / 60); Main.autopilot = false; run.cps.push({ s: run.st.s, x: 0, h: 0, vs: 20, t: 0 }); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); Main.update(1 / 60); }
        const xp0 = Save.data.progress.xp; o.dying = Main.state; hide(true); s = get(); const got = s.progress.xp - xp0; s.wallet.shards++; put(s); hide(false); const xp1 = Save.data.progress.xp; o.practice = [got > 0, Main.state, xp1 - xp0 === got]; Main.restartCheckpoint(); Main.endRun('crash'); o.practice.push(Main.state, Save.data.progress.xp - xp1);
        Save.data.parked = 'abc'; o.exp = JSON.parse(Save.exportText()).save.parked; Save.data.parked = ''; return o;
      } finally { Ads.use(null); delete document.hidden; Main.offerRevive = () => false; Main.canOffer = () => false; Save.heldMute = false; Save.data.settings.audio.muted = false; Save.write(); } });
    const E = (k, v) => ok(JSON.stringify(r[k]) === JSON.stringify(v), k + ': ' + JSON.stringify(r[k]) + ', expected ' + JSON.stringify(v));
    E('older', [30, 350, 30, 350, 4000]); E('further', [31, 350, 4100]); E('crash', 'revive'); E('parked', [32, 360]); E('again', [32, 363, 'revive']); E('back', ['revive', 31, 353, 31, 353]); E('end', [32, 363]);
    E('during', ['revive', true, false]); E('shown', 'revive'); E('ad', [false, 'over', 34, 379, 34, 379, false, false]); E('undo', [0.31, true]); E('undone', ['revive', true, true, true, true, true]); E('redo', [0.31, 0.31, 'over', 0.31, 0.31]); E('cut', [false, 'revive', 'revive', 'revive', true, true]); E('dying', 'dying'); E('practice', [true, 'over', true, 'over', 0]); E('exp', ''); await toMenu();
  });
  await t('2.1.10 the revive offer names the way back from where the run ended, after a fall as after a crash', async () => {
    const r = await ev(async () => { Main.autoPause = () => {}; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; const o = [];
      try { for (const cause of ['crash', 'fall']) { Save.data.settings.unranked = true; Save.data.wallet.shards = 500; let run; const far = () => run.st.alive && run.st.s - run.st.lastSafe.s > 9 && run.dist > 60; for (let k = 0; k < 40 && !(run && far()); k++) { Main.startRun('classic', { instant: true }); run = Main.run; for (let i = 0; i < 2000 && !far() && run.st.alive; i++) { run.st.safeT = run.dist > 45 ? 1 : run.st.safeT; Main.update(1 / 60); } } // (nobody steers: on some courses it crashes before, and another is taken)
       
        const at = run.dist; Physics._die(run.st, Main.ev, cause); Main.die(run, cause, [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); const text = document.querySelector('#revive-how').textContent, moved = run.st.s - 4 - at; await Main.revive('shards'); o.push({ cause, says: Number(/([\d,]+) m back/.exec(text)[1].replace(/,/g, '')), back: at - run.dist, moved }); Main.quitToMenu(); }
      } finally { Main.offerRevive = () => false; Main.canOffer = () => false; Save.data.settings.unranked = false; } return o; });
    for (const x of r) ok(x.back > 8 && Math.abs(x.says - x.back) <= 0.51, 'says and goes back: ' + JSON.stringify(r)); ok(r[1].moved > 5, 'the falling sphere went on (or this proves nothing): ' + JSON.stringify(r)); await toMenu();
  });
  await t('2.1.10 the sound the player sets while an ad that was cut off has not answered stays (Mute key, Settings, an imported save)', async () => {
    const m = await browser.newContext({ viewport: { width: 900, height: 600 } }), p = await m.newPage(); watch(p);
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 }); await p.evaluate(still);
      const r = await p.evaluate(async () => { Main.offerRevive = window.__offerRevive || Main.offerRevive; Main.canOffer = window.__canOffer || Main.canOffer; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Save.data.settings.audio.muted = false; Save.data.wallet.shards = 0;
        const tick = (n = 30) => new Promise((res) => setTimeout(res, n)), o = {};
        const cut = async (act) => { let answer; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((res) => { answer = res; }) }); Save.data.settings.audio.muted = false; Save.heldMute = false;
          Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60);
          const going = Main.revive('ad'); await tick(); window.dispatchEvent(new Event('pagehide')); await tick(); Main.quitToMenu(); const held = [Save.data.settings.audio.muted, Save.heldMute];
          await act(); answer(true); await going; await tick(); Save.write(); return [held, Save.data.settings.audio.muted, JSON.parse(localStorage.getItem('prism-descent-save')).settings.audio.muted]; };
        o.none = await cut(async () => {});
        o.key = await cut(async () => { Main.onAction('mute'); Main.onAction('mute'); }); // on, then off again: the player wants it off
        o.settings = await cut(async () => { UI.show('settings', { tab: 'audio' }); const sw = document.querySelector('#ui .switch'); sw.click(); sw.click(); UI.show('menu'); });
        o.file = await cut(async () => { const d = JSON.parse(Save.exportText()); d.save.settings.audio.muted = true; Save.importText(JSON.stringify(d)); });
        Ads.use(null); return o; });
      ok(r.none[0][0] === true && r.none[0][1] === true && r.none[1] === false && r.none[2] === false, 'the ad holds the sound off, and it comes back with the answer: ' + JSON.stringify(r.none));
      for (const k of ['key', 'settings', 'file']) ok(r[k][1] === true && r[k][2] === true, `muted by the player (${k}): still muted after the late answer, and saved so: ` + JSON.stringify(r[k]));
    } finally { await m.close(); }
  });
  await t('2.1.10 the graphics are lost while an ad plays: the revived run waits on the pause screen instead of going on blind', async () => {
    try {
      const r = await ev(async () => { Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; let answer; Ads.use({ name: 'test', rewardReady: () => true, rewarded: () => new Promise((res) => { answer = res; }) });
        const tick = (n = 30) => new Promise((res) => setTimeout(res, n)), o = {};
        Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 60; i++) Main.update(1 / 60); Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state !== 'revive'; i++) Main.update(1 / 60);
        const going = Main.revive('ad'); await tick(); Render.lost = true; answer(true); o.ok = await going; o.lost = [Main.state, UI.current, run.revives]; for (let i = 0; i < 300; i++) Main.update(1 / 60); o.still = [Main.state, run.st.alive];
        Render.lost = false; Main.resume(); o.back = Main.state; for (let i = 0; i < 400 && Main.state !== 'playing'; i++) Main.update(1 / 60); o.on = Main.state; return o; });
      ok(r.ok === true && r.lost[0] === 'paused' && r.lost[1] === 'pause' && r.lost[2] === 1 && r.still[0] === 'paused' && r.still[1], 'revived, and waiting: ' + JSON.stringify(r));
      ok(r.back === 'countdown' && r.on === 'playing', 'with the graphics back it goes on through the countdown: ' + JSON.stringify(r));
      await toMenu();
    } finally { await ev(() => { Render.lost = false; Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; if (Main.state !== 'menu') Main.quitToMenu(); }); }
  });
  await t('2.1.10 imports: after Cancel the same file can be chosen again (a save, and a theme)', async () => {
    const m = await browser.newContext({ viewport: { width: 1000, height: 800 } }), p = await m.newPage(); watch(p);
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 });
      const text = await p.evaluate(() => { Save.data.settings.tutorialDone = true; Save.data.wallet.shards = 321; const t = Save.exportText(); Save.data.wallet.shards = 5; Save.write(); UI.show('settings', { tab: 'data' }); return t; });
      const f = { name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(text) }, sel = '#ui input[type=file]';
      const held = () => p.evaluate((q) => { const i = document.querySelector(q); return i ? i.files.length : 0; }, sel);
      await p.setInputFiles(sel, f); await p.waitForFunction(() => !!UI.modal, null, { timeout: 10000 }); await p.evaluate(() => [...UI.modal.querySelectorAll('button')].find((b) => /Cancel/.test(b.textContent)).click());
      const n = await held(); ok(n === 0, 'the field does not hold on to the file (a browser reports no change when the same one is chosen again): ' + n);
      await p.setInputFiles(sel, f); await p.waitForFunction(() => !!UI.modal, null, { timeout: 10000 }); await p.evaluate(() => [...UI.modal.querySelectorAll('button')].pop().click());
      await p.waitForFunction(() => Save.data.wallet.shards === 321, null, { timeout: 10000 });
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
      const theme = await p.evaluate(() => { const t = JSON.stringify(Themes.sanitize(PRESETS[3], PRESETS[3])); UI.show('themes'); return t; });
      await p.setInputFiles(sel, { name: 'theme.json', mimeType: 'application/json', buffer: Buffer.from(theme) }); await p.waitForTimeout(200); ok(await held() === 0, 'the theme field neither');
    } finally { await m.close(); }
  });
  await t('2.1.10 a day or week that comes back (the device\'s clock was on another date in between) keeps its best', async () => {
    const r = await ev(() => { const D = Save.data, o = {}; Main.autoPause = () => {}; const ride = (mode, key, bonus) => { Main.startRun(mode, { instant: true }); const run = Main.run; for (let i = 0; i < 20; i++) Main.update(1 / 60); if (key) run[mode === 'daily' ? 'dailyKey' : 'weekKey'] = key; run.bonus = bonus; Main.endRun('crash'); Main.quitToMenu(); };
      D.daily.history = {}; D.daily.date = ''; D.daily.best = 0; D.weekly.history = {}; D.weekly.week = ''; D.weekly.best = 0;
      ride('daily', null, 9000); const d1 = Save.data.daily.best; ride('daily', '2031-01-02', 100); const d2 = Save.data.daily.best; ride('daily', null, 50); o.daily = [d1, d2, Save.data.daily.best];
      ride('weekly', null, 9000); const w1 = Save.data.weekly.best; ride('weekly', '2031-W05', 100); const w2 = Save.data.weekly.best; ride('weekly', null, 50); o.weekly = [w1, w2, Save.data.weekly.best]; return o; });
    for (const k of ['daily', 'weekly']) ok(r[k][0] >= 9000 && r[k][1] < 1000 && r[k][2] === r[k][0], `${k}: ` + JSON.stringify(r[k]));
    await toMenu();
  });
  await t('2.1.10 every theme: red buttons, the hints in text boxes and the cards of the menu can be read, a switched-off switch and an empty progress bar can be seen; the cards stay black in high contrast', async () => {
    const was = await ev(() => Save.data.theme.current);
    try {
      const r = await ev(() => { const out = { n: 0, light: 0, bad: [], low: {} };
        const px = (c) => { const v = c.match(/[\d.]+(?:e-?\d+)?/g).map(Number), k = c.startsWith('color(') ? 255 : 1; return [v[0] * k, v[1] * k, v[2] * k, v.length > 3 ? v[3] : 1]; };
        const hex = (v) => '#' + v.slice(0, 3).map((x) => Math.round(Math.min(255, x)).toString(16).padStart(2, '0')).join(''), over = (a, b, o = 1) => { const k = a[3] * o; return [0, 1, 2].map((i) => a[i] * k + b[i] * (1 - k)).concat(1); }, rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
        for (const T of PRESETS) { Main.setTheme(T, false); out.n++; const panel = rgb(T.colors.panel); if (Color.contrast(T.colors.text, '#000000') < Color.contrast(T.colors.text, '#ffffff')) out.light++;
          const say = (what, a, b, min) => { const c = Color.contrast(hex(a), hex(b)); out.low[what] = Math.min(out.low[what] || 99, +c.toFixed(2)); if (!(c >= min)) out.bad.push(T.id + ': ' + what + ' ' + c.toFixed(2)); };
          UI.show('settings', { tab: 'data' }); const d = document.querySelector('#ui .btn.danger'), dc = getComputedStyle(d); say('red button', px(dc.color), over(px(dc.backgroundColor), panel), 4.5);
          const ta = document.querySelector('#ui textarea'), box = over(px(getComputedStyle(ta).backgroundColor), panel), ph = getComputedStyle(ta, '::placeholder'); say('hint in a text box', over(px(ph.color), box, +ph.opacity), box, 4.5); say('text in a text box', px(getComputedStyle(ta).color), box, 4.5);
          // a switch that is off: its knob on its track, and one of the two on the panel (white on white on the light themes)
          Save.data.settings.gfx.bloom = false; UI.show('settings', { tab: 'graphics' }); const sw = [...document.querySelectorAll('#ui .switch')].find((x) => !x.checked), tr = over(px(getComputedStyle(sw).backgroundColor), panel), kn = px(getComputedStyle(sw, '::after').backgroundColor);
          say('switched-off switch, knob on track', kn, tr, 3); say('switched-off switch on the panel', Color.contrast(hex(tr), hex(panel)) > Color.contrast(hex(kn), hex(panel)) ? tr : kn, panel, 3);
          for (const k of ['label.f', 'div.f']) say('line between settings (' + k + ')', over(px(getComputedStyle(document.querySelector('#ui ' + k)).borderBottomColor), panel), panel, 1.1);
          Save.data.lastRun = Save.data.lastRun || { mode: 'classic', score: 1234, dist: 500, time: 60 }; UI.show('menu'); say('empty progress bar', over(px(getComputedStyle(document.querySelector('#menu .bar')).backgroundColor), panel), panel, 1.15); const card = document.querySelector('.menu-cards .card'), main = document.querySelector('#menu .menu-wrap .panel:not(.card)') || document.querySelector('#menu .panel:not(.card)');
          const cb = px(getComputedStyle(card).backgroundColor), mb = main ? px(getComputedStyle(main).backgroundColor) : null; if (!(cb[3] >= 0.5) || (mb && Math.abs(cb[3] - mb[3]) > 0.02)) out.bad.push(T.id + ': the card\'s fill ' + JSON.stringify([cb, mb]));
          say('card heading', px(getComputedStyle(card.querySelector('h4')).color), panel, 4.5); const st = document.createElement('span'); st.className = 'streak gold'; st.textContent = '7-day streak'; card.querySelector('h4').append(st); say('streak tag', px(getComputedStyle(st).color), over(px(getComputedStyle(st).backgroundColor), panel), 4.5); }
        Save.data.settings.access.highContrast = true; Main.applySettings(); UI.show('menu'); out.hc = getComputedStyle(document.querySelector('.menu-cards .card')).backgroundColor; return out; });
      ok(r.n >= 50 && r.light >= 8, 'all presets seen, the light ones among them: ' + JSON.stringify([r.n, r.light]));
      ok(!r.bad.length, 'hard to read: ' + r.bad.slice(0, 10).join('; ') + ' lowest ' + JSON.stringify(r.low));
      ok(r.hc === 'rgb(0, 0, 0)', 'high contrast: a black card: ' + r.hc);
    } finally { await ev((id) => { Save.data.settings.access.highContrast = false; Main.applySettings(); Main.setTheme(Main.findTheme(id), false); UI.show('menu'); }, was); }
  });
  await t('2.1.9 Records on a phone: turned upright, the chosen tab is still in view; the player\'s own scrolling is not undone', async () => {
    const m = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }), p = await m.newPage(); watch(p);
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 45000 });
      await p.evaluate(() => { UI.show('boards', { key: 'daily' }); }); await p.waitForTimeout(150);
      const where = () => p.evaluate(() => { const s = document.querySelector('#ui .tabstrip'), on = s.querySelector('.on').getBoundingClientRect(), b = s.getBoundingClientRect(); return { on: s.querySelector('.on').textContent, in: on.left >= b.left - 1 && on.right <= b.right + 1, wide: s.scrollWidth > s.clientWidth, x: Math.round(s.scrollLeft), w: innerWidth }; });
      const turned = (a) => a.w === 390 && a.wide && a.in; await p.setViewportSize({ width: 390, height: 844 }); let a = await where(); for (let i = 0; i < 40 && !turned(a); i++) { await p.waitForTimeout(150); a = await where(); } // (the page hears of the turn with its next picture, on the CI runner later than 150 ms after it)
      ok(/Daily/.test(a.on) && turned(a), 'the chosen tab is in view after turning: ' + JSON.stringify(a));
      const b = await p.evaluate(async () => { const s = document.querySelector('#ui .tabstrip'); s.scrollLeft = 0; window.dispatchEvent(new Event('resize')); await new Promise((f) => setTimeout(f, 60)); return s.scrollLeft; }); // a browser bar that hides changes the height only
      ok(b === 0, 'scrolled away by the player, it stays there when only the height changes: ' + b);
    } finally { await m.close(); }
  });

  await t('2.1.5 shards count as collected: a run\'s own shards pay for its revive; banked at the run\'s end less what was spent; given up when the run is left', async () => {
    const r = await ev(async () => { Save.data.settings.unranked = false; Main.autoPause = () => {}; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; const o = {}, q = (s) => document.querySelector(s);
      const crash = (wallet, shards) => { Save.data.wallet.shards = wallet; Save.data.wallet.spent = 0; Main.startRun('classic', { instant: true }); const run = Main.run; for (let i = 0; i < 240; i++) Main.update(1 / 60); run.shards = shards; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 300 && Main.state === 'dying'; i++) Main.update(1 / 60); return run; };
      // 60 saved + 50 in the run: the revive (100) is affordable; the wallet pays 60, the run 40
      let run = crash(60, 50);
      o.a = [Main.state, q('#revive-shards').disabled, q('#revive-wallet').textContent, Progress.have(run), Progress.canAfford(run)];
      await Main.revive('shards'); for (let i = 0; i < 400 && Main.state !== 'playing'; i++) Main.update(1 / 60);
      const sh = Math.floor(run.shards); UI.updateHud(run, 60);
      o.b = [Main.state, run.revives, Save.data.wallet.shards, run.shardDebt, Save.data.wallet.spent, q('.hud-wallet').textContent === '◆ ' + fmtNum(Math.max(0, sh - 40)), sh];
      Main.offerRevive = () => false; Main.canOffer = () => false; run.shards = sh + 5; const end = Math.floor(run.shards); Main.endRun('crash');
      o.c = [Save.data.wallet.shards, end - 40, Progress.pending(run), Main.lastSummary.wallet]; Main.quitToMenu();
      // 0 saved + 30 in the run: not enough, the offer says 70 are missing and names the run's shards
      Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; run = crash(0, 30);
      o.d = [Main.state, q('#revive-shards').disabled, q('#revive-wallet').textContent, q('.rv-bar i').style.width]; Main.declineRevive(); o.d.push(Save.data.wallet.shards); Main.quitToMenu();
      // 0 saved + 120 in the run: revived out of the run's shards, then the run is left: nothing saved, nothing owed
      run = crash(0, 120); await Main.revive('shards'); for (let i = 0; i < 400 && Main.state !== 'playing'; i++) Main.update(1 / 60);
      o.e = [Main.state, run.revives, run.shardDebt, Save.data.wallet.shards]; Main.pause(); Main.quitToMenu(); o.e.push(Save.data.wallet.shards);
      // Practice: the run's shards never count
      Main.startRun('practice', { instant: true }); Main.run.shards = 500; o.f = [Progress.pending(Main.run), Progress.have(Main.run)]; Main.quitToMenu();
      Main.offerRevive = () => false; Main.canOffer = () => false; return o; });
    ok(r.a[0] === 'revive' && r.a[1] === false && /You have ◆ 110 shards \(◆ 50 from this run\)\./.test(r.a[2]) && r.a[3] === 110 && r.a[4] === true, '60 saved and 50 from the run buy the revive: ' + JSON.stringify(r.a));
    ok(r.b[0] === 'playing' && r.b[1] === 1 && r.b[2] === 0 && r.b[3] === 40 && r.b[4] === 100 && r.b[5], 'the wallet pays first (60), the run the rest (40); the play screen shows what is left: ' + JSON.stringify(r.b));
    ok(r.c[0] === r.c[1] && r.c[2] === 0 && r.c[3] === r.c[0], 'at the end the run\'s shards are saved less the 40 spent: ' + JSON.stringify(r.c));
    ok(r.d[0] === 'revive' && r.d[1] === true && /You have ◆ 30 shards \(◆ 30 from this run\): ◆ 70 more for this revive\. Collect/.test(r.d[2]) && r.d[3] === '30%' && r.d[4] === 30, '30 from the run alone: 70 missing, and No thanks saves the 30: ' + JSON.stringify(r.d));
    ok(r.e[0] === 'playing' && r.e[1] === 1 && r.e[2] === 100 && r.e[3] === 0 && r.e[4] === 0, 'a revive paid from the run, then the run left: the wallet stays at 0: ' + JSON.stringify(r.e));
    ok(r.f[0] === 0 && r.f[1] === 0, 'Practice shards never count: ' + JSON.stringify(r.f));
  });

  await t('2.1 revive: the offer shows with too few shards (button off); No thanks, Esc and R; restart counts the crashed run', async () => {
    await ev(() => { Save.data.wallet.shards = 0; });
    const r0 = await reviveRun('classic', false, 'shards');
    ok(r0.offers === 1 && r0.states[0] === 'revive:false:false' && r0.revives === 0 && r0.state === 'over' && r0.screen === 'results', 'too few shards: the offer still shows (2.1.2), its shards button off and no ad button; No thanks goes on to the results: ' + JSON.stringify([r0.offers, r0.states, r0.state]));
    { const w = await ev(() => { Save.data.wallet.shards = 30; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {}; Main.startRun('classic', { instant: true }); const run = Main.run; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60); const o = [Main.state, document.querySelector('#revive-title').textContent, document.querySelector('#revive-wallet').textContent, document.querySelector('#revive-shards').disabled]; Main.revive('shards'); o.push(Main.state, run.revives, Save.data.wallet.shards); Main.declineRevive(); Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return o; });
      ok(w[0] === 'revive' && /Keep going\?/.test(w[1]) && /70 more/.test(w[2]) && w[3] === true && w[4] === 'revive' && w[5] === 0 && w[6] === 30, 'with 30 of 100 shards the offer says 70 are missing and cannot be bought: ' + JSON.stringify(w)); }
    const esc = await ev(() => {
      Save.data.wallet.shards = 500; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
      Main.startRun('hardcore', { instant: true }); const run = Main.run; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      const s1 = [Main.state, UI.current];
      Main.onAction('pause'); const s2 = [Main.state, UI.current, run.over];
      Main.startRun('rooftop', { instant: true }); const run2 = Main.run; const runs0 = Save.data.stats.runs;
      Physics._die(run2.st, Main.ev, 'fall'); Main.die(run2, 'fall', [0, 0, 0]);
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      const s3 = [Main.state, UI.current];
      Main.onAction('restart'); const s4 = [Main.state, Main.run !== run2, run2.over, Save.data.stats.runs - runs0, Save.data.wallet.shards];
      Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu();
      return { s1, s2, s3, s4 };
    });
    ok(esc.s1[0] === 'revive' && esc.s1[1] === 'revive' && esc.s2[0] === 'over' && esc.s2[1] === 'results' && esc.s2[2], 'Esc on the offer is No thanks: ' + JSON.stringify(esc));
    ok(esc.s3[0] === 'revive' && esc.s4[0] === 'playing' && esc.s4[1] && esc.s4[2] && esc.s4[3] === 1 && esc.s4[4] === 500, 'R restarts from the offer, the crashed run counts and nothing is spent: ' + JSON.stringify(esc));
    await toMenu();
  });

  await t('2.1 revive review fixes: Space on the offer is No thanks, back is No thanks, no offer with under 3 s of a Time Trial, the wallet survives a 2.0 write', async () => {
    const crash = () => ev(() => {
      Save.data.wallet.shards = 500; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
      Main.startRun('hardcore', { instant: true }); const run = Main.run; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      return [Main.state, document.activeElement && document.activeElement.id];
    });
    const z = await ev(() => {
      Save.data.wallet.shards = 500; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
      Main.startRun('hardcore', { instant: true }); const run = Main.run; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      Main.update(1 / 60); const s0 = Main.state; Main.onAction('start');
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      const out = [s0, Main.run === run, Main.state]; Main.declineRevive(); Main.quitToMenu(); return out;
    });
    ok(z[0] === 'dying' && z[1] && z[2] === 'revive', 'Space / Enter while crashing does not skip the revive offer: ' + JSON.stringify(z));
    const a = await crash(); await wait(120);
    a[1] = await ev(async () => { for (let i = 0; i < 40 && document.activeElement === document.body; i++) await new Promise((r) => setTimeout(r, 50)); const x = document.activeElement; return x && x.className; });
    await page.keyboard.press('Space'); await wait(100); await page.keyboard.press('Enter'); await wait(100);
    await page.keyboard.down('Space'); await wait(700); await page.keyboard.up('Space'); await wait(100);
    const a2 = await ev(() => [Main.state, UI.current, Save.data.wallet.shards, Main.run.revives, Main.run.over]);
    await page.keyboard.press('Escape'); await wait(150);
    const a3 = await ev(() => [Main.state, UI.current, Save.data.wallet.shards >= 500, Main.run.revives]);
    ok(a[0] === 'revive' && /revive-panel/.test(a[1]) && a2[0] === 'revive' && a2[1] === 'revive' && a2[2] === 500 && a2[3] === 0 && !a2[4] && a3[0] === 'over' && a3[1] === 'results' && a3[2] && a3[3] === 0,
      'the offer itself has the focus: Space and Enter (pressed or held) neither buy nor decline; Esc is No thanks: ' + JSON.stringify([a, a2, a3]));
    const z0 = await ev(() => {
      Save.data.wallet.shards = 0; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
      Main.startRun('hardcore', { instant: true }); const run = Main.run; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      Main.update(1 / 60); Main.onAction('start'); const out = [Main.run !== run, run.over, Main.state]; Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return out;
    });
    ok(z0[0] && z0[1] && z0[2] === 'playing', 'with an empty wallet Space while crashing restarts at once: ' + JSON.stringify(z0));
    const ph = await ev(() => {
      Save.data.wallet.shards = 500; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
      Main.startRun('hardcore', { instant: true }); const run = Main.run, runs0 = Save.data.stats.runs; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      const s0 = Main.state; window.dispatchEvent(new Event('pagehide'));
      const out = [s0, Main.state, run.over, Save.data.stats.runs - runs0, JSON.parse(localStorage.getItem('prism-descent-save')).stats.runs - runs0];
      Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return out;
    });
    ok(ph[0] === 'revive' && ph[1] === 'over' && ph[2] && ph[3] === 1 && ph[4] === 1, 'leaving the page on the offer records the run: ' + JSON.stringify(ph));
    const sw = await ev(() => {
      Main.quitToMenu(); UI.show('menu'); const b = document.querySelector('#rank-switch'), note = document.querySelector('.rank-note');
      const n0 = note && note.hidden; b.click(); const n1 = note.hidden; b.click(); b.click();
      const titles = [...document.querySelectorAll('#toasts .toast b, .inline-toasts .toast b')].map((x) => x.textContent).filter((x) => / play$/.test(x));
      const unr = Save.data.settings.unranked; b.click(); return [n0, n1, titles, unr, document.querySelector('.rank-note').hidden];
    });
    ok(sw[0] === true && sw[1] === false && sw[2].length === 1 && sw[2][0] === 'Unranked play' && sw[3] === true && sw[4] === true, 'the switch keeps one notice of its own and shows the Daily card note on Unranked: ' + JSON.stringify(sw));
    const cw = await ev(() => {
      Save.data.wallet = { shards: 777, earned: 900, spent: 123 }; Save.write();
      const K = 'prism-descent-save', good = localStorage.getItem(K); localStorage.setItem(K, good.slice(0, 200));
      const w = Save.load().wallet, out = [w.shards, w.earned, w.spent, JSON.parse(localStorage.getItem(K + '-wallet')).shards];
      out.push(JSON.parse(localStorage.getItem(K)).wallet.shards, Save.load().wallet.shards); // the recovered save itself holds the wallet, so a second load with nothing saved in between keeps it (pass 2.1.4-A2)
      const arr = JSON.parse(good); arr.wallet = []; localStorage.setItem(K, JSON.stringify(arr)); out.push(Save.load().wallet.shards); // (a list is no wallet either: 2.1.7)
      localStorage.setItem(K, good); Save.load(); Save.status = 'ok'; return out;
    });
    ok(cw[6] === 777, 'a save whose wallet is a list takes the copy: ' + JSON.stringify(cw));
    ok(cw[0] === 777 && cw[1] === 900 && cw[2] === 123 && cw[3] === 777 && cw[4] === 777 && cw[5] === 777, 'a corrupt save keeps the wallet from its own copy, also over a second load: ' + JSON.stringify(cw));
    await ev(() => Main.quitToMenu());
    const b = await crash();
    const b2 = await ev(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: null })); return [Main.state, UI.current, Main.run.over, Main.run.revives]; });
    ok(b[0] === 'revive' && b2[0] === 'over' && b2[1] === 'results' && b2[2] && b2[3] === 0, 'back on the offer goes on to the results: ' + JSON.stringify([b, b2]));
    const c = await ev(() => {
      Main.quitToMenu(); const tt = Save.data.settings.timeTrial; Save.data.settings.timeTrial = 30;
      Main.startRun('timetrial', { instant: true }); const run = Main.run; run.st.t = 28.5;
      Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      const out = [Main.state, Save.data.wallet.shards >= 500]; Save.data.settings.timeTrial = tt; Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu(); return out;
    });
    ok(c[0] === 'over' && c[1], 'a Time Trial with 1.5 s left offers no revive: ' + JSON.stringify(c));
    const d = await ev(() => {
      Save.data.wallet = { shards: 1234, earned: 1500, spent: 266 }; Save.write();
      const K = 'prism-descent-save', o = JSON.parse(localStorage.getItem(K)); delete o.wallet; localStorage.setItem(K, JSON.stringify(o)); // as a 2.0 page writes it
      const w = Save.load().wallet; return [w.shards, w.earned, w.spent];
    });
    ok(d[0] === 1234 && d[1] === 1500 && d[2] === 266, 'a save written without the wallet gets it back from its own copy: ' + JSON.stringify(d));
    await toMenu();
  });
  await t('2.1 switch layout: clear of the Daily card on wide short screens, and its notification clear of it on 561-760 px screens', async () => {
    const vp = page.viewportSize(), out = [];
    for (const [w, h] of [[780, 520], [1280, 540], [1366, 560], [600, 900], [740, 900]]) {
      await page.setViewportSize({ width: w, height: h }); await ev(() => { Main.quitToMenu(); UI.show('menu'); }); await wait(150);
      out.push([w, h, await ev(() => new Promise((res) => {
        const vis = (e) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0 ? e.getBoundingClientRect() : null;
        const bar = vis(document.querySelector('.rank-bar.float')) ? document.querySelector('.rank-bar.float') : document.querySelector('.rank-bar.inline'), sw = bar.getBoundingClientRect();
        const ov = (c) => Math.max(0, Math.min(sw.right, c.right) - Math.max(sw.left, c.left)) * Math.max(0, Math.min(sw.bottom, c.bottom) - Math.max(sw.top, c.top));
        let card = 0; for (const e of document.querySelectorAll('#ui .menu-right *')) if (!e.children.length && e.textContent.trim()) card += ov(e.getBoundingClientRect());
        const btn = bar.querySelector('.rank-switch'); btn.click();
        setTimeout(() => { let toast = 0; for (const e of document.querySelectorAll('#toasts > *')) toast += ov(e.getBoundingClientRect()); btn.click(); res([Math.round(card), Math.round(toast)]); }, 300);
      }))]);
    }
    await page.setViewportSize(vp); await ev(() => UI.show('menu'));
    ok(out.every((r) => r[2][0] === 0 && r[2][1] === 0), 'no overlap with the Daily card or the notification: ' + JSON.stringify(out));
    await toMenu();
  });
  await t('2.1 ads: a test-only provider (never in the game) gives an ad revive; a skipped ad gives none; no provider shows nothing', async () => {
    const r = await ev(async () => {
      const out = {};
      out.none = [Ads.enabled(), Ads.canReward(), document.querySelector('#ad-top').hidden, document.querySelector('#ad-bottom').hidden];
      let answer = true, calls = 0, mutedDuring = null;
      Ads.use({ name: 'test', rewarded: async () => { calls++; mutedDuring = Save.data.settings.audio.muted; return answer; } });
      Save.data.wallet.shards = 0; Main.offerRevive = window.__offerRevive; Main.canOffer = window.__canOffer; Main.autoPause = () => {};
      Main.startRun('precision', { instant: true }); const run = Main.run; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]);
      for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      out.offer = [Main.state, !!document.querySelector('#revive-ad'), !!document.querySelector('#revive-shards[disabled]')];
      answer = false; await Main.revive('ad'); out.skipped = [Main.state, run.revives, calls, mutedDuring, Save.data.settings.audio.muted];
      answer = true; await Main.revive('ad'); out.watched = [Main.state, run.revives, calls, Save.data.wallet.shards, run.rec.inputs.filter((x) => x === '!').length];
      Ads.use(null); Main.offerRevive = () => false; Main.canOffer = () => false; Main.quitToMenu();
      out.after = [Ads.enabled(), Ads.canReward()];
      return out;
    });
    ok(r.none.join() === 'false,false,true,true', 'no provider: no ads, no reward, empty slots: ' + JSON.stringify(r.none));
    ok(r.offer[0] === 'revive' && r.offer[1] && r.offer[2], 'with a provider and no shards the offer has an ad button: ' + JSON.stringify(r.offer));
    ok(r.skipped[0] === 'revive' && r.skipped[1] === 0 && r.skipped[2] === 1 && r.skipped[3] === true && r.skipped[4] === false, 'a skipped ad: no revive; the sound was off during it and back after: ' + JSON.stringify(r.skipped));
    ok(r.watched[0] === 'countdown' && r.watched[1] === 1 && r.watched[3] === 0 && r.watched[4] === 1, 'a watched ad revives, no shards spent: ' + JSON.stringify(r.watched));
    ok(r.after.join() === 'false,false', 'the provider can be taken away: ' + JSON.stringify(r.after));
    await toMenu();
  });

  await t('2.1 ads: phone banners only on menus, pause and results, moving the screens in; none during a run; none in the download', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await m.newPage(); watch(p);
    try {
      await p.goto(url);
      await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 45000 });
      const r = await p.evaluate(async () => {
        const tick = () => new Promise((res) => setTimeout(res, 50));
        const look = () => { const t = document.querySelector('#ad-top'), b = document.querySelector('#ad-bottom'), u = document.querySelector('#ui').getBoundingClientRect(); return [t.hidden ? 0 : t.offsetHeight, b.hidden ? 0 : b.offsetHeight, Math.round(u.top), Math.round(innerHeight - u.bottom)]; };
        Save.data.settings.tutorialDone = true; Main.autoPause = () => {};
        const out = { before: look() };
        Ads.use({ name: 'test', banner: (slot, el) => { el.textContent = 'test banner ' + slot; return 50; } }); await tick();
        out.menu = look();
        Main.startRun('classic', { instant: true }); await tick(); out.run = look();
        Main.pause(); await tick(); out.pause = look();
        Main.resume(); Main.endRun('quit'); await tick(); out.results = look();
        const btn = [...document.querySelectorAll('#ui button')].find((x) => x.textContent === 'Restart').getBoundingClientRect();
        out.restartClear = btn.top >= 50 && btn.bottom <= innerHeight - 50;
        Main.quitToMenu(); Ads.use(null); await tick(); out.gone = look();
        return out;
      });
      ok(r.before.join() === '0,0,0,0', 'no banners before a provider: ' + JSON.stringify(r.before));
      ok(r.menu.join() === '50,50,50,50' && r.pause.join() === '50,50,50,50' && r.results.join() === '50,50,50,50', 'top and bottom banners on the menu, pause and results, screens moved in: ' + JSON.stringify([r.menu, r.pause, r.results]));
      ok(r.run.join() === '0,0,0,0', 'no banners during a run: ' + JSON.stringify(r.run));
      ok(r.restartClear && r.gone.join() === '0,0,0,0', 'Restart is clear of the banners; they go with the provider: ' + JSON.stringify([r.restartClear, r.gone]));
    } finally { await m.close(); }
    // the offline download never shows ads, whatever an integration passes in
    const d = await ev(() => { const was = window.PD_STANDALONE; window.PD_STANDALONE = true; Ads.use({ name: 'test', rewarded: async () => true, banner: () => 50 }); const r = [Ads.enabled(), Ads.canReward()]; Ads.use(null); window.PD_STANDALONE = was; return r; });
    ok(d.join() === 'false,false', 'the download build ignores a provider: ' + JSON.stringify(d));
  });

  await t('2.1 boards: Ranked / Unranked tabs on the online boards and records; unranked labels; save keeps the wallet', async () => {
    const r = await ev(() => {
      UI.show('boards', { unr: true });
      const rec = [document.querySelector('.rank-tabs .btn.on') && document.querySelector('.rank-tabs .btn.on').textContent, [...document.querySelectorAll('.tabstrip .btn')].map((b) => b.textContent).slice(0, 2).join('|')];
      const lab = [Online.label('u-classic'), Online.label('u-' + localDateKey()), Modes.label('u-timetrial-60'), Online.boardOf({ mode: 'timetrial', timeLimit: 30, unranked: true })];
      const v = Save.validate(JSON.parse(JSON.stringify(Object.assign({}, Save.data, { wallet: { shards: 77.9, earned: -5, spent: 'x' } })))).wallet;
      const old = Save.validate({ v: 3, stats: { shards: 1234 } }).wallet, fresh = Save.validate({}).wallet;
      UI.show('menu');
      return { rec, lab, v, old, fresh };
    });
    ok(r.rec[0] === 'Unranked' && r.rec[1] === 'Classic|Hardcore', 'records open on the unranked side: ' + JSON.stringify(r.rec));
    ok(r.lab[0] === 'Classic · Unranked' && /Daily Challenge · Unranked$/.test(r.lab[1]) && r.lab[2] === 'Time Trial 60s (unranked)' && r.lab[3] === 'u-timetrial-30', 'unranked labels and keys: ' + JSON.stringify(r.lab));
    ok(r.v.shards === 77 && r.v.earned === 0 && r.v.spent === 0, 'the wallet is validated: ' + JSON.stringify(r.v));
    ok(r.old.shards === 300 && r.fresh.shards === 0, 'a save from before the wallet starts with up to 300 shards; a new save with none: ' + JSON.stringify([r.old, r.fresh]));
    await toMenu();
  });

  await t('soak: 60 s autopilot run + 25 quick restarts, no errors, bounded heap', async () => {
    await ev(() => { Save.data.settings.tutorialDone = true; Main.autopilot = true; Main.startRun('classic', { instant: true }); });
    const h0 = await ev(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
    for (let i = 0; i < 12; i++) { await wait(5000); await ev(() => { Main.paused = false; if (Main.state === 'paused') Main.resume(); }); }
    const s = await ev(() => ({ st: Main.state, s: Main.run.st.s, alive: Main.run.st.alive, errs: Log.errors }));
    // the run must have progressed and still be alive; the distance depends on the machine's frame rate (a slow CI runner
    // covered 1336 m in the 60 s), so the bar is set well below a typical run's ~1900 m
    ok(s.alive && s.s > 1000, 'soak run ' + JSON.stringify(s));
    for (let i = 0; i < 25; i++) { await page.keyboard.press('KeyR'); await wait(80); }
    await wait(500);
    const h1 = await ev(() => { if (window.gc) gc(); return performance.memory ? performance.memory.usedJSHeapSize : 0; });
    const counts = await ev(() => ({ geo: Render.renderer.info.memory.geometries, tex: Render.renderer.info.memory.textures }));
    log(`     heap ${(h0 / 1e6).toFixed(1)} MB -> ${(h1 / 1e6).toFixed(1)} MB; GPU geometries ${counts.geo}, textures ${counts.tex}`);
    ok(!h0 || h1 < h0 * 2.5 + 30e6, 'heap growth');
    ok(counts.geo < 200, 'geometry leak ' + counts.geo);
    await ev(() => { Main.autopilot = false; }); await toMenu();
  });

  await t('JS cost per frame (headless, SwiftShader — indicative only)', async () => {
    const r = await ev(() => {
      Main.startRun('classic', { instant: true }); Main.autopilot = true;
      const N = 120; let u = 0, f = 0;
      for (let i = 0; i < N; i++) {
        let a = performance.now(); Main.update(1 / 60); u += performance.now() - a;
      }
      Main.autopilot = false; Main.quitToMenu();
      return { update: u / N };
    });
    log(`     Main.update JS time (simulation + Render.frame command submission; GPU time excluded) avg ${r.update.toFixed(2)} ms/frame`);
  });

  await t('2.2.0 photo mode over a paused run: a finger turns the camera around the sphere, two move it nearer or away; no HUD in the way; the picture reaches the system sheet or a download; the run is as it was', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, acceptDownloads: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; window.__toast = []; UI.toast = (x) => { __toast.push(String(x)); }; Main.startRun('classic', { instant: true, seed: 'PHOTO' }); for (let i = 0; i < 120; i++) Main.update(1 / 60); Main.pause(); });
      await p.waitForFunction(() => Main.state === 'paused' && Main.pauseDrawn >= 2, null, { timeout: 30000 });
      const run = () => p.evaluate(() => JSON.stringify([Main.state, Main.run.st, Main.run.time, Main.run.bonus, Main.run.shards, Main.run.dist])), cam = () => p.evaluate(() => ({ ...Render.photo, pos: [...Render.camPos], mode: Render.camMode, scr: UI.current, hud: getComputedStyle(document.querySelector('.hud-score')).visibility, shots: Save.data.stats.screenshots || 0 }));
      const r0 = await run(), c0 = await cam(), cdp = await m.newCDPSession(p), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
      await p.tap('#pause-photo'); await p.waitForFunction(() => Render.camMode === 'photo', null, { timeout: 20000 }); let c = await cam(); const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), rested = () => p.waitForFunction(() => Render.photo.left < 0.003, null, { timeout: 30000 }); ok(c.scr === 'photo' && c.hud === 'hidden' && c0.hud === 'visible', 'open, without the HUD: ' + JSON.stringify([c.scr, c.hud, c0.hud]));
      await rested(); c = await cam(); const d0 = c.dist, w0 = c.yaw; ok(far(c.pos, c0.pos) < 0.02 && Math.abs(w0) < 0.6 && d0 > 5 && d0 < 12, 'it begins where the paused camera was: ' + JSON.stringify([c, c0.pos]));
      const small = await p.evaluate(() => [...document.querySelectorAll('#photo .btn')].map((b) => b.getBoundingClientRect()).filter((b) => b.height < 44 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth).length); ok(small === 0, small + ' buttons are too small or outside');
      await touch('touchStart', [250, 300]); for (let x = 240; x >= 130; x -= 10) await touch('touchMove', [x, 300 - (250 - x) / 4]); await touch('touchEnd'); c = await cam(); ok(Math.abs(c.yaw - w0 - 0.84) < 0.1 && c.pitch < 0.35 && c.dist === d0, 'one finger turns: ' + JSON.stringify(c));
      await touch('touchStart', [150, 300]); await touch('touchStart', [150, 300], [250, 300]); for (let k = 0; k <= 10; k++) await touch('touchMove', [150 - k * 5, 300], [250 + k * 5, 300]); await touch('touchEnd'); const y1 = c.yaw; c = await cam(); ok(Math.abs(c.dist - d0 / 2) < 0.3 && Math.abs(c.yaw - y1) < 0.05, 'two fingers move it, and do not turn it: ' + JSON.stringify(c));
      for (let n = 0; n < 4; n++) { await touch('touchStart', [380, 100]); for (let k = 1; k <= 6; k++) await touch('touchMove', [380 - k * 62, 100 + k * 80]); await touch('touchEnd'); } c = await cam(); ok(c.yaw === 2.5 && c.pitch === 1.45, 'never past the end of the track behind, nor over the top: ' + JSON.stringify(c));
      // at rest nothing is drawn; a key turns it again
      const drawn = () => p.evaluate(async () => { const f = Render.frame; let n = 0; Render.frame = (...a) => { n++; return f(...a); }; await new Promise((r) => setTimeout(r, 700)); Render.frame = f; return n; });
      await rested(); await p.waitForTimeout(100); const still = await drawn(); await p.focus('#photo .photo-view'); await p.keyboard.press('ArrowLeft'); const again = await drawn(); c = await cam(); ok(still === 0 && again > 0 && c.yaw < 2.5, `drawn at rest: ${still}, after a key: ${again}, ${c.yaw}`);
      // the picture: the system's sheet where there is one, no message when the player closes it, and a download elsewhere
      await p.evaluate(() => { window.__sh = []; navigator.canShare = (d) => !!d.files; navigator.share = async (d) => { __sh.push([d.files[0].name, d.files[0].type, d.files[0].size]); if (__sh.length === 2) throw new DOMException('closed', 'AbortError'); }; });
      for (let n = 1; n <= 2; n++) { await p.tap('#photo-save'); await p.waitForFunction((n) => __sh.length === n, n, { timeout: 20000 }); } const sh = await p.evaluate(() => [__sh, __toast]); c = await cam(); ok(/^prism-descent-.*\.png$/.test(sh[0][0][0]) && sh[0][0][1] === 'image/png' && sh[0][0][2] > 20000 && !sh[1].some((x) => /shared|download|fail/i.test(x)) && c.shots === c0.shots + 1, 'shared: ' + JSON.stringify([sh, c.shots, c0.shots]));
      for (const how of ['refused', 'missing']) { await p.evaluate((how) => { if (how === 'refused') navigator.share = async () => { throw new DOMException('no', 'NotAllowedError'); }; else navigator.canShare = () => false; }, how); await p.tap('#photo-save'); await p.waitForFunction(() => { const i = document.querySelector('.dialog .keep'); return i && i.complete && i.naturalWidth > 300; }, null, { timeout: 20000 }); await p.waitForTimeout(600); // (a tap made before the dialog could be seen presses nothing on it, 2.1.10)
        const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.tap('#picture-load')]); ok(/^prism-descent-.*\.png$/.test(dl.suggestedFilename()), how + ': ' + dl.suggestedFilename());
        const h = await p.evaluate(() => { const i = document.querySelector('.dialog .keep'), r = i.getBoundingClientRect(); i.scrollIntoView(); const q = i.getBoundingClientRect(); return [document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) === i, Math.abs(r.width / r.height - i.naturalWidth / i.naturalHeight) < 0.02, getComputedStyle(i).userSelect, UI.current, i.naturalWidth + 'x' + i.naturalHeight]; }); ok(h.join() === 'true,true,auto,photo,1170x1953', how + ': the picture to hold, in the full resolution of a phone: ' + h);
        const n0 = await p.evaluate(() => Save.data.stats.screenshots); await p.tap('.dialog .btn.primary'); const h1 = await p.evaluate(() => [!UI.modal, UI.current, !document.querySelector('.dialog'), Save.data.stats.screenshots]); ok(h1.join() === ['true', 'photo', 'true', n0 + 1].join(), how + ': Done leads back, and the picture counts now, not under its own dialog: ' + h1 + ' after ' + n0); }
      // an answer that comes when the player is long gone shows no dialog over the run: the download, as elsewhere
      await p.evaluate(() => { navigator.canShare = () => true; navigator.share = () => new Promise((f, no) => { window.__late = () => no(new DOMException('no', 'NotAllowedError')); }); }); await p.tap('#photo-save'); await p.waitForFunction(() => window.__late, null, { timeout: 20000 }); await p.evaluate(() => UI.back());
      { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.evaluate(() => window.__late())]); ok(/\.png$/.test(dl.suggestedFilename()) && await p.evaluate(() => !UI.modal && UI.current === 'pause'), 'a late answer'); } await p.tap('#pause-photo'); await p.waitForFunction(() => Render.camMode === 'photo', null, { timeout: 20000 });
      // Esc and Done lead back to the pause screen, with its picture; the run has not moved
      await p.keyboard.press('Escape'); await p.waitForFunction(() => UI.current === 'pause' && Render.camMode === 'follow', null, { timeout: 20000 }); await p.tap('#pause-photo'); await p.waitForFunction(() => Render.camMode === 'photo', null, { timeout: 20000 }); c = await cam(); ok(Math.abs(c.yaw - w0) < 0.02 && Math.abs(c.dist - d0) < 0.02, 'begins there again: ' + JSON.stringify(c)); await p.tap('#photo-done');
      await p.waitForFunction(() => UI.current === 'pause' && Render.camMode === 'follow' && !Render.dirty, null, { timeout: 20000 }); c = await cam(); ok(c.hud === 'visible' && c.pos.every((x, i) => Math.abs(x - c0.pos[i]) < 1e-6), 'the paused picture is back: ' + JSON.stringify([c.pos, c0.pos])); ok(await run() === r0, 'the run has not changed');
      await p.evaluate(() => { Main.resume(); for (let i = 0; i < 30; i++) Main.update(1 / 60); }); ok(await p.evaluate(() => ['playing', 'countdown'].includes(Main.state) || Main.run.over), 'and goes on'); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // the quality settings draw a phone's screen 351 to 975 px wide; a picture to keep has all of its 1170 (review of our own pictures)
  await t('2.2.0 a picture of a paused run has the full resolution of the screen and looks like it (stars, glow); the screen is as it was afterwards', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; const r = Render._render; Render._render = () => {}; Main.startRun('classic', { instant: true, seed: 'PHOTO' }); Main.run.invincible = true; Main.autopilot = true; for (let i = 0; i < 900; i++) Main.update(1 / 60); Render._render = r; Main.pause(); });
      for (const g of ['ultralow', 'high']) { await p.evaluate((g) => { Save.data.settings.gfx.preset = g; Main.applySettings(); UI.show('pause'); Main.pauseDrawn = 0; Render.dirty = true; }, g); await p.waitForFunction(() => Main.pauseDrawn >= 2 && !Render.dirty, null, { timeout: 60000 });
        const r = await p.evaluate(async () => { const c = Render.canvas, size = () => c.width + 'x' + c.height, was = size(), a = Render.screenshot(), s = Render.screenshot(true), z = Render.screenshot(); // (a, z: as it is on the screen, before and after)
          const img = (u) => new Promise((f) => { const i = new Image(); i.onload = () => f(i); i.src = u; }), A = await img(a), S = await img(s), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }); cv.width = 130; cv.height = 217; x.imageSmoothingQuality = 'high'; const px = (i) => { x.drawImage(i, 0, 0, 130, 217); return x.getImageData(0, 0, 130, 217).data; }, u = px(A), v = px(S); let sum = 0, top = [0, 0]; for (let i = 0; i < u.length; i++) { if (i % 4 === 3) continue; sum += Math.abs(u[i] - v[i]); if (i < 130 * 40 * 4) { top[0] = Math.max(top[0], u[i]); top[1] = Math.max(top[1], v[i]); } }
          return { was, now: size(), same: a === z, sharp: S.width + 'x' + S.height, mean: sum / (u.length * 0.75), top, px: Render.px.value }; });
        ok(r.sharp === '1170x1953' && r.was !== r.sharp && r.now === r.was && r.same && r.px === 1, g + ': ' + JSON.stringify(r)); ok(r.mean < 2.5 && Math.abs(r.top[0] - r.top[1]) < 40, g + ' looks otherwise: ' + JSON.stringify(r)); }
      ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // Pause › Screenshot, and the results' Screenshot and Share results, asked a phone to download a file: it ends in a folder, in an app's own browser nowhere
  await t("2.2.0 on a phone every picture goes to the phone's own sheet (Share results with its text), else it is shown to be held; a computer with a touchscreen downloads it", async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, acceptDownloads: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Object.assign(window, { __toast: [], __sh: [], __copied: [], __no: '' }); UI.toast = (x) => { __toast.push(String(x)); }; window.copyText = async (x) => { __copied.push(x); return true; };
        navigator.canShare = (d) => !!d.files; navigator.share = async (d) => { __sh.push([d.files[0].name, d.text || '']); if (__no) throw new DOMException('no', __no); }; Main.startRun('classic', { instant: true, seed: 'PHOTO' }); for (let i = 0; i < 120; i++) Main.update(1 / 60); Main.pause(); });
      const press = async (name) => { await p.waitForTimeout(600); await p.locator('#ui .btn').filter({ hasText: new RegExp('^' + name + '$') }).tap(); }, now = () => p.evaluate(() => ({ sh: __sh, toast: __toast.filter((x) => /download|copied|copy|fail/i.test(x)), copied: __copied, shots: Save.data.stats.screenshots || 0, dialog: !!document.querySelector('.dialog'), scr: UI.current })), sent = (n) => p.waitForFunction((n) => __sh.length === n, n, { timeout: 20000 });
      const n0 = (await now()).shots; await press('Screenshot'); await sent(1); await p.evaluate(() => { Main.resume(); Main.endRun('crash'); }); await p.waitForFunction(() => UI.current === 'results', null, { timeout: 20000 }); await press('Share results'); await sent(2); await press('Screenshot'); await sent(3); let r = await now();
      ok(/^prism-descent-\d.*\.png$/.test(r.sh[0][0]) && /^prism-descent-result-.*\.png$/.test(r.sh[1][0]) && /^prism-descent-\d.*\.png$/.test(r.sh[2][0]) && !r.sh[0][1] && !r.sh[2][1] && /^Prism Descent — .* points, .* Seed PHOTO\.$/.test(r.sh[1][1]), 'sent: ' + JSON.stringify(r.sh)); ok(!r.toast.length && !r.copied.length && !r.dialog && r.shots === n0 + 2, 'no more is said: ' + JSON.stringify(r));
      // closed by the player, or tapped once more while it is open: nothing else happens
      for (const [i, no] of ['AbortError', 'InvalidStateError'].entries()) { await p.evaluate((no) => { __no = no; UI._sheetAt = performance.now() + 60000; /* (a sheet has just been opened, however slow this machine is) */ }, no); await press('Share results'); await sent(4 + i); await p.waitForTimeout(150); r = await now(); ok(!r.dialog && !r.toast.length && !r.copied.length, no + ': ' + JSON.stringify(r)); }
      // (a sheet the browser still takes for open, long after it was called, is none: every later tap would do nothing)
      await p.evaluate(() => { UI._sheetAt = performance.now() - 5000; }); await press('Share results'); await p.waitForFunction(() => !!document.querySelector('.dialog img'), null, { timeout: 5000 }).catch(() => { throw new Error('a sheet that is long gone: the picture is not shown'); }); await p.evaluate(() => { const b = [...document.querySelectorAll('.dialog .btn')].pop(); b.click(); }); await p.waitForTimeout(600); await p.evaluate(() => { __copied.length = __toast.length = 0; __sh.pop(); });
      // no sheet for pictures: shown, to be held; the text is copied when it is closed
      await p.evaluate(() => { navigator.canShare = () => false; }); const shown = () => p.waitForFunction(() => { const i = document.querySelector('.dialog .keep'); return i && i.complete && i.naturalWidth > 300 ? i.naturalWidth + 'x' + i.naturalHeight : ''; }, null, { timeout: 20000 }).then((h) => h.jsonValue());
      await press('Share results'); let size = await shown(); r = await now(); ok(size === '1200x630' && !r.copied.length && r.scr === 'results', 'the card to hold: ' + size + JSON.stringify(r.copied)); await press('Done'); await p.waitForFunction(() => __toast.some((x) => /copied/.test(x)), null, { timeout: 5000 }); r = await now(); ok(!r.dialog && r.scr === 'results' && r.copied.length === 1 && r.toast.join() === 'Result text copied to the clipboard.', 'its text: ' + JSON.stringify(r));
      await press('Screenshot'); size = await shown(); ok(size === '1170x1953' && (await now()).shots === n0 + 2, 'the picture to hold: ' + size); await press('Done'); r = await now(); ok(!r.dialog && r.scr === 'results' && r.shots === n0 + 3 && r.sh.length === 5, 'counted when closed: ' + JSON.stringify(r));
      // a computer, also one with a touchscreen: a download, as before
      await p.evaluate(() => { UI.touchOnly = () => false; navigator.canShare = () => true; __toast.length = 0; }); let [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), press('Share results')]); ok(/^prism-descent-result-.*\.png$/.test(dl.suggestedFilename()), dl.suggestedFilename()); await p.waitForFunction(() => __toast.length, null, { timeout: 5000 });
      [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), press('Screenshot')]); r = await now(); ok(/^prism-descent-\d.*\.png$/.test(dl.suggestedFilename()) && r.sh.length === 5 && !r.dialog && r.copied.length === 2 && r.toast.join('|') === 'Result card downloaded. Result text copied to the clipboard.|Screenshot download requested', 'downloaded: ' + JSON.stringify([dl.suggestedFilename(), r])); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // another window has saved meanwhile: the menu is built again when the offer is pressed, and its Play button took the focus
  // 30 ms later, behind the question (Enter started a run instead of answering it) or beside "Loading" (review 2.1.11)
  await t('2.2.0 update offer on a keyboard: the focus stays on it, or is on Cancel of its question, also where the menu is built again', async () => {
    const m = await browser.newContext({ viewport: { width: 1000, height: 640 } }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; window.__shows = 0; const s = UI.show; UI.show = (...a) => { __shows++; return s(...a); }; Main.syncSave = () => true; window.__write = Save.write; Save.write = () => false; Newer.get = () => new Promise(() => {}); Newer.version = '99.0.0'; Newer.show(); });
      const press = async () => { await p.keyboard.press('Enter'); await p.waitForTimeout(250); return p.evaluate(() => { const a = document.activeElement; return [a.id || (a === document.body ? 'body' : a.textContent), a.closest('[role="dialog"]') ? 'in the dialog' : UI.modal ? 'behind the dialog' : 'no dialog', Main.state, Newer.busy ? 'loading' : 'not loading', __shows].join(', '); }); };
      await p.focus('#menu-update'); let s = await press(); ok(s === 'Cancel, in the dialog, menu, not loading, 1', 'storage full: ' + s); s = await press(); ok(/no dialog, menu, not loading, 1$/.test(s), 'Enter answers: ' + s);
      await p.evaluate(() => { Save.write = window.__write; }); await p.focus('#menu-update'); s = await press(); ok(s === 'menu-update, no dialog, menu, loading, 2', 'loading: ' + s); s = await press(); ok(s === 'menu-update, no dialog, menu, loading, 2', 'pressed again: ' + s); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // measured without drawing: Render.frame places the camera, and a paused run lets it glide there
  // Checked against the course itself, not with the code that places the camera: thousands of places around the sphere. (Review of
  // 2.2.0: the way up led past the vertical, where the picture turns upside down; a tunnel's wall hid the sphere; now and then
  // the camera stood in a block, a pillar or a ramp.) Natural things in the way, such as a pillar between, are the player's to go round
  await t('2.2.0 photo mode: wherever the player looks from, the camera is in nothing solid and not under the track; a tunnel is see-through when it is in the way; the picture never turns over', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Main.loop = () => {}; Render._render = () => {}; const S = Save.data.settings, V = new THREE.Vector3();
        // what is solid at that place of the track (distance, sideways, height)
        const solid = (s, x, h, t) => { const r = Track.rowAt(s); if (!r) return ''; const f = (s - r.s0) / ROW;
          for (const l of r.tiles) { const o = l.mv ? Track.tileX(l, t) : 0; if (x < l.x0 + o || x > l.x1 + o) continue; const top = l.h0 + (l.h1 - l.h0) * f - (l.fall || 0); if (h < top && h > top - (l.th || PHYS.THICK)) return l.roof ? 'tunnel' : 'floor'; }
          for (const b of r.tubes || []) if (h > b[3] - PHYS.THICK && h < b[2] && (x > b[0] - TUN.WT && x < b[0] || x > b[1] && x < b[1] + TUN.WT)) return 'tunnel';
          for (let i = r.i - 3; i <= r.i + 3; i++) for (const o of (Track.row(i) || { obs: [] }).obs) { if (o.broken || h > o.hb + o.ht || h < o.hb) continue; const d = s - Track.row(i).s0 - o.so, e = x - o.x;
            if (o.type === 'pillar') { if (Math.hypot(d, e) < o.r) return 'pillar'; } else if (o.type === 'spinner') { const a = t * o.freq + o.ph, c = Math.cos(a), n = Math.sin(a), l = clamp(e * c + d * n, -o.len, o.len); if (Math.hypot(e - l * c, d - l * n) < o.th / 2) return 'spinner'; } else if (Math.abs(x - Physics._obsX(o, t)) < o.w / 2 && Math.abs(d) < o.d / 2) return 'block'; }
          return ''; };
        // the place of the track a point in the world is at
        const place = (T, s, x) => { const q = [0, 0, 0], Q = new Float64Array(9); let h = 0; for (let k = 0; k < 8; k++) { Track.world(s, x, 0, q, Q); const d = T.map((v, i) => v - q[i]), on = (i) => d[0] * Q[i] + d[1] * Q[i + 1] + d[2] * Q[i + 2]; h = on(6); s += on(0); x += on(3); } return [s, x, h]; };
        const seen = (P) => { V.set(...P.map((v, i) => v - Render.origin[i])).project(Render.camera); return [V.x * Render.camera.aspect, V.y]; };
        const out = { views: 0, tunnels: 0, low: 9, inside: [], hidden: [], solid: 0, veiled: 0, turned: 0, moved: 0, held: 0, still: [] };
        for (const [mode, seed, first, every, count] of [['classic', 'G1', 120, 70, 9], ['hardcore', 'G2', 100, 60, 9], ['rooftop', 'G2', 262, 70, 6], ['tunnels', 'X', 90, 9, 16]]) {
          const tun = mode === 'tunnels'; if (tun) Object.assign(S.practice, { segments: ['tunnel'], checkpoints: false, startSpeed: 26 });
          Main.quitToMenu(); Main.startRun(tun ? 'practice' : mode, { instant: true, skipTutorial: true, seed }); Main.run.invincible = true; Main.autopilot = mode === 'rooftop' ? 'roof' : true; const st = Main.run.st; let next = first, n = 0;
          for (let i = 0; i < 9000 && n < count; i++) { Main.update(1 / 60); if (st.s < next || tun && Track.ceiling(st.s, st.x, st.h + 0.9) === Infinity) continue; next = st.s + every + (n * 37 % 50); n++; if (tun) out.tunnels++; const t = st.t, ball = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]); Render.camMode = 'photo';
            for (const yaw of [-2.5, -1.6, -0.8, 0, 0.8, 1.6, 2.5]) for (const dist of [2.4, 8, 20]) { let last = null; for (const pitch of [-0.3, 0.1, 0.5, 1, 1.45]) {
              const P = Object.assign(Render.photo, { yaw, pitch: Math.max(Render.photoLow(yaw), pitch), dist }), at = [mode, Math.round(st.s), yaw, pitch, dist].join(' '); Render.frame(st, { snap: true, dt: 0, camDt: 0.02, time: 1, trackT: t }); out.views++; if (P.d < dist - 0.01 || P.up > 0.01) out.moved++;
              const C = [...Render.camPos], q = place(C, st.s - Math.cos(yaw) * P.d, st.x + Math.sin(yaw) * P.d), w = solid(...q, t); out.low = Math.min(out.low, q[2]); if (w && !(w === 'tunnel' && Render.fadeA > 0.9)) out.inside.push(at + ' ' + w);
              let hit = false; for (let k = 0; k < 57 && !hit; k++) hit = solid(...place(C.map((c, i) => c + (ball[i] - c) * k / 60), q[0] + (st.s - q[0]) * k / 60, q[1] + (st.x - q[1]) * k / 60), t) === 'tunnel';
              if (hit && Render.fadeA < 0.9) out.hidden.push(at); if (!hit && tun) out[Render.fadeA < 0.1 ? 'solid' : 'veiled']++; // (see-through within 15 cm of the roof as well)
              // the way of travel on the picture turns a little with the height of the camera, never round
              Render.camera.updateMatrixWorld(); const a = seen(ball), z = seen(ball.map((v, i) => v + [Render._b[0], 0, Render._b[2]][i] * 0.2)), g = Math.atan2(z[0] - a[0], z[1] - a[1]); if (last != null) { const d = Math.abs(g - last); out.turned = Math.max(out.turned, Math.min(d, 2 * Math.PI - d)); } last = pitch >= 0.5 ? g : null; } }
            Render.camMode = 'follow'; } }
        // places where the camera would be in a block or a pillar if it did not keep out of them (a search with that switched off found
        // them; the places above have none): each of them with it switched off, and then as it is
        for (const [mode, seed, where] of [['classic', 'X', [451, 673.6, 683.5, 703.4, 993.8]], ['classic', 'G1', [244.6, 263, 929]], ['precision', 'G3', [440.7, 816.5, 834.6, 843.6]]]) {
          Main.quitToMenu(); Main.startRun(mode, { instant: true, skipTutorial: true, seed }); Main.run.invincible = true; Main.autopilot = true; const st = Main.run.st, w = where.slice();
          for (let i = 0; i < 5000 && w.length; i++) { Main.update(1 / 60); if (st.s < w[0]) continue; w.shift(); const t = st.t, real = Render._photoIn; Render.camMode = 'photo';
            for (let yaw = -2.4; yaw < 2.41; yaw += 0.3) for (const pitch of [0.1, 0.3]) for (const dist of [5, 8]) for (const off of [true, false]) {
              Render._photoIn = off ? () => false : real; const P = Object.assign(Render.photo, { yaw, pitch: Math.max(Render.photoLow(yaw), pitch), dist }); Render.frame(st, { snap: true, dt: 0, camDt: 0.02, time: 1, trackT: t });
              const v = solid(...place([...Render.camPos], st.s - Math.cos(yaw) * P.d, st.x + Math.sin(yaw) * P.d), t); if (/block|pillar|spinner/.test(v)) { if (off) out.held++; else out.still.push([mode, Math.round(st.s), yaw.toFixed(1), pitch, dist, v].join(' ')); } }
            Render._photoIn = real; Render.camMode = 'follow'; } }
        return out; });
      ok(r.held >= 12 && !r.still.length, 'kept out of blocks and pillars: ' + JSON.stringify([r.held, r.still.slice(0, 5)])); ok(r.views > 3500 && r.tunnels > 14 && r.moved > 10, 'too few places: ' + JSON.stringify(r)); ok(!r.inside.length && r.low > 0.4, 'in something, or under the track: ' + JSON.stringify([r.low, r.inside.length, r.inside.slice(0, 5)])); ok(!r.hidden.length && r.solid > 5 * r.veiled && r.solid > 300, 'the tunnel: ' + JSON.stringify([r.hidden.length, r.hidden.slice(0, 5), r.solid, r.veiled])); ok(r.turned < 0.6, 'the picture turns over: ' + r.turned); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  await t('2.2.0 photo mode as the review of it found it: a drag up over the sphere, the phone turned round, the sparks, a theme that changes its colours, the course behind, the buttons of the run', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; const r = Render._render; Render._render = () => {}; Main.startRun('classic', { instant: true, seed: 'X' }); Main.run.invincible = true; Main.autopilot = true; for (let i = 0; i < 720; i++) Main.update(1 / 60); Main.autopilot = false; Render._render = r;
        const q = Track.world(Main.run.st.s, Main.run.st.x, 0.5, [0, 0, 0]); Render.emit(60, ...q, '#ffffff', { life: 3 }); window.__sparks = () => Render.P.life.reduce((n, x) => n + (x > 0), 0); Main.pause(); });
      await p.waitForFunction(() => Main.state === 'paused' && Main.pauseDrawn >= 2 && !Render.dirty, null, { timeout: 30000 }); const s0 = await p.evaluate(() => __sparks()), cdp = await m.newCDPSession(p), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
      const rested = () => p.waitForFunction(() => Render.camMode === 'photo' && Render.photo.left < 0.003 && !Render.dirty, null, { timeout: 30000 }); await p.waitForTimeout(600); await p.tap('#pause-photo'); await rested();
      // (the angle on the picture of the way ahead: 0 is up)
      const way = () => p.evaluate(() => { const c = Render.camera, B = Render._b, v = new THREE.Vector3(), q = Track.world(Main.run.st.s, Main.run.st.x, Main.run.st.h + PHYS.R, [0, 0, 0]), on = (k) => { v.set(q[0] + B[0] * k - Render.origin[0], q[1] + B[1] * k - Render.origin[1], q[2] + B[2] * k - Render.origin[2]).project(c); return [v.x * c.aspect, v.y]; }; c.updateMatrixWorld(); const a = on(0), z = on(0.3); return [Math.round(Math.atan2(z[0] - a[0], z[1] - a[1]) * 57.3), +Render.photo.pitch.toFixed(2)]; });
      const w0 = await way(); await touch('touchStart', [195, 200]); for (let k = 1; k <= 30; k++) await touch('touchMove', [195, 200 + k * 10]); await touch('touchEnd'); await rested(); const w1 = await way(); ok(Math.abs(w0[0]) < 3 && Math.abs(w1[0]) < 3 && w1[1] === 1.45, 'dragged up over the sphere: ' + JSON.stringify([w0, w1]));
      await p.focus('#photo .photo-view'); for (let k = 0; k < 5; k++) await p.keyboard.press('ArrowDown'); await rested(); const w2 = await way(); ok(w2[1] < 1.1 && w2[1] > 0.9 && Math.abs(w2[0]) < 3, 'and down again at once: ' + JSON.stringify(w2));
      const lens = () => p.evaluate(() => [Render.camera.fov, Render.fovTarget(Main.run.st), innerWidth].map((x) => Math.round(x * 10) / 10)); const l = [await lens()];
      for (const [w, h] of [[844, 390], [390, 651]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForFunction((w) => Render.W === w && Render.camMode === 'photo' && !Render.dirty, w, { timeout: 20000 }); await rested(); l.push(await lens()); } ok(l.every((x) => Math.abs(x[0] - x[1]) < 0.2) && Math.abs(l[0][0] - l[1][0]) > 10 && l[2][0] === l[0][0], 'the field of view after a turn of the phone: ' + JSON.stringify(l));
      const n = await p.evaluate(() => [__sparks(), Track.base * ROW, Main.run.st.s]); ok(s0 > 20 && n[0] === s0, `sparks: ${s0}, in photo mode ${n[0]}`); ok(n[2] > 350 && n[1] > 0 && n[2] - n[1] > 300, `the course goes on behind the sphere: from ${n[1]} at ${n[2]} m`);
      // the picture rests with every theme; nothing of the run lies over it, in theater mode either
      const still = await p.evaluate(async () => { const wait = (n) => new Promise((f) => setTimeout(f, n)); Save.data.settings.theater = true; Main.setTheme(Main.findTheme('aurora-borealis')); Main.applySettings(); for (let i = 0; i < 100 && (Render.photo.left >= 0.003 || Render.dirty); i++) await wait(50); await wait(300); const n0 = Render._fn, c0 = JSON.stringify(Render.colors); await wait(900); const vis = (q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return !!r.width && getComputedStyle(e).visibility === 'visible'; };
        const a = [Main.theme.name, Render._fn - n0, JSON.stringify(Render.colors) === c0, vis('.hud-pause')]; UI.back(); await wait(200); a.push(UI.current, vis('.hud-pause')); return a; });
      ok(still.join() === 'Aurora Borealis,0,true,false,pause,true', 'at rest, and theater mode: ' + still); ok(await p.evaluate(() => __sparks()) === s0, 'the sparks of the pause screen'); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
    // a laptop with a touchscreen: its buttons to steer with belong to the run
    const c = await browser.newContext({ viewport: { width: 1100, height: 650 }, hasTouch: true }), q = await c.newPage(); await q.addInitScript(() => { const m = window.matchMedia.bind(window); window.matchMedia = (x) => { const r = m(x), v = /hover: none/.test(x) || x === '(pointer: coarse)' ? false : /pointer: fine/.test(x) ? true : null; return v == null ? r : { matches: v, media: x, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }; }; });
    try {
      await q.goto(url); await q.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 60000 });
      const r = await q.evaluate(async () => { const wait = (n) => new Promise((f) => setTimeout(f, n)), n = () => [...document.querySelectorAll('#touchpad .tbtn')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility === 'visible'; }).length; Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Main.startRun('classic', { instant: true, seed: 'X' }); for (let i = 0; i < 60; i++) Main.update(1 / 60); const out = [UI.touchOnly(), n() > 1]; Main.pause(); UI.show('photo'); await wait(200); out.push(n()); UI.back(); Main.resume(); await wait(100); out.push(n() > 1); return out; });
      ok(r.join() === 'false,true,0,true', 'the buttons to steer with: ' + r);
    } finally { await c.close(); }
  });

  // (second look at 2.2.0: with the least scenery and a far view, the towers behind the sphere took the places of those ahead, which
  // vanished as photo mode opened; the ones behind were pale shapes, their fade-in stood still with the pause; deep in a fall the
  // camera jumped out from under the track, by up to 19 m in one frame)
  await t('2.2.0 photo mode: the towers ahead are the ones of the run, those behind are there at full strength; paused deep in a fall, the camera glides out from under the track', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Main.loop = () => {}; Render._render = () => {}; UI.toast = () => {}; const G = Save.data.settings.gfx, out = { towers: [], fall: [] };
        // every tower drawn: its place, its size, how far it has faded in, how far ahead of the sphere it is
        const towers = () => { const M = Render.mid, a = M.instanceMatrix.array, w = M.geometry.attributes.iData, O = Render.origin, S = Main.run.st, B = new Float64Array(9), c = Track.world(S.s, S.x, S.h, [0, 0, 0], B), all = new Map(); for (let k = 0; k < M.count; k++) { const o = k * 16, x = a[o + 12] + O[0], y = a[o + 13] + O[1], z = a[o + 14] + O[2]; all.set([x, y, z].map((v) => v.toFixed(1)).join(), { w: w.getW(k), size: [w.getX(k), w.getY(k), w.getZ(k)].map((v) => v.toFixed(2)).join(), far: Math.hypot(x - c[0], z - c[2]), ahead: (x - c[0]) * B[0] + (z - c[2]) * B[2] }); } return all; };
        const start = (mode, seed) => { if (Main.run) Main.quitToMenu(); Main.startRun(mode, { instant: true, skipTutorial: true, seed }); Main.run.invincible = true; Main.autopilot = true; };
        for (const [preset, detail, dist] of [['custom', 1, 320], ['custom', 1, 200], ['custom', 3, 320], ['high', 0, 0], ['low', 0, 0]]) { G.preset = preset; if (detail) Object.assign(G, { detail, dist }); Main.applySettings(); start('classic', 'X');
          for (let i = 0; i < 900; i++) Main.update(1 / 60); Main.pause(); for (let i = 0; i < 4; i++) Main.update(1 / 60); const a = towers(); UI.show('photo'); Render.photo.yaw = 2.5; const first = (Main.update(1 / 60), towers()); for (let i = 0; i < 90; i++) Main.update(1 / 60); const b = towers();
          const lost = [...a.keys()].filter((k) => !b.has(k) || !first.has(k)), other = [...a].filter(([k, v]) => b.has(k) && (b.get(k).size !== v.size || Math.abs(b.get(k).w - v.w) > 0.01)), back = [...first.values()].filter((v) => v.ahead < -20 && v.far < Math.min(Render.BEHIND, Render.drawDist) - 60);
          out.towers.push({ at: [preset, detail, dist].join(' '), may: Render.midMax, view: Math.round(Render.drawDist), run: a.size, photo: b.size, lost: lost.length, other: other.length, back: back.length, pale: back.filter((v) => v.w < 0.99).length }); UI.back(); Main.resume(); }
        G.preset = 'high'; Main.applySettings();
        // how high above the track a place in the world is
        const high = (c, s, x) => { const q = [0, 0, 0], Q = new Float64Array(9); let h = 0; for (let k = 0; k < 12; k++) { Track.world(s, x, 0, q, Q); const d = c.map((v, i) => v - q[i]); h = d[0] * Q[6] + d[1] * Q[7] + d[2] * Q[8]; s += d[0] * Q[0] + d[1] * Q[1] + d[2] * Q[2]; x += d[0] * Q[3] + d[1] * Q[4] + d[2] * Q[5]; } return h; };
        // off the side, and paused so far below the track: the camera goes on from where it was, and comes to rest above the track;
        // once out it stays out, also from high above down to the lowest place at once
        for (const low of [-6, -10]) { start('classic', 'X'); const st = Main.run.st; for (let i = 0; i < 3000 && st.s < 165; i++) Main.update(1 / 60); Main.run.invincible = false; Main.autopilot = false; Input.steer = () => 1; for (let i = 0; i < 900 && Main.state === 'playing' && st.h > low; i++) Main.update(1 / 60); const state = Main.state; Main.pause(); for (let i = 0; i < 4; i++) Main.update(1 / 60); let c = [...Render.camPos]; const from = [Main.state, state, +st.h.toFixed(1)], steps = []; UI.show('photo'); for (let i = 0; i < 240; i++) { Main.update(1 / 60); const d = [...Render.camPos]; steps.push(Math.hypot(...d.map((v, k) => v - c[k]))); c = d; }
          const h = high(c, st.s, st.x), P = Render.photo; let under = 9; Object.assign(P, { pitch: 1.3, dist: 20, left: 1 }); for (let i = 0; i < 90; i++) Main.update(1 / 60); const above = high([...Render.camPos], st.s, st.x); Object.assign(P, { pitch: Render.photoLow(P.yaw), left: 1 }); for (let i = 0; i < 90; i++) { Main.update(1 / 60); under = Math.min(under, high([...Render.camPos], st.s, st.x)); }
          const way = steps.reduce((a, b) => a + b, 0); out.fall.push({ above: +above.toFixed(1), under: +under.toFixed(2), from: from.join(), first: +steps[0].toFixed(2), most: +Math.max(...steps).toFixed(2), way: +way.toFixed(2), share: +(Math.max(...steps) / way).toFixed(3), end: +h.toFixed(2), rest: +steps[239].toFixed(4) }); }
        return out; });
      for (const v of r.towers) ok(v.run > 4 && v.photo > v.run && !v.lost && !v.other && (v.back > 1 || v.view < 180) && !v.pale, 'the towers: ' + JSON.stringify(v)); ok(r.towers[0].may === 24 && r.towers[0].photo > 24, 'fewer than may be drawn: ' + JSON.stringify(r.towers[0]));
      for (const v of r.fall) ok(/^paused,playing,/.test(v.from) && v.way > 1 && v.share < 0.25 && v.end > 0.4 && v.rest < 0.001 && v.above > 5 && v.under > 0.13, 'out of a fall: ' + JSON.stringify(v)); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  await t('2.2.0 a picture shown over the results: the back gesture closes it, and the results are still there; Download says that it did something', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, acceptDownloads: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; window.copyText = async () => true; navigator.canShare = () => false; Main.canOffer = () => false; Main.startRun('classic', { instant: true, seed: 'X' }); for (let i = 0; i < 120; i++) Main.update(1 / 60); Main.endRun('crash'); });
      await p.waitForFunction(() => UI.current === 'results', null, { timeout: 20000 });
      for (const name of ['Share results', 'Screenshot']) {
        await p.waitForTimeout(700); await p.locator('#ui .btn').filter({ hasText: new RegExp('^' + name + '$') }).tap(); await p.waitForSelector('.dialog .keep', { timeout: 20000 }); await p.waitForTimeout(600);
        const t0 = await p.textContent('#dlg-msg'), [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.tap('#picture-load')]), t1 = await p.textContent('#dlg-msg'), h = await p.evaluate(async () => { history.back(); await new Promise((f) => setTimeout(f, 500)); return [Main.state, UI.current, !UI.modal, !document.querySelector('.dialog'), !!(history.state && history.state.pdRun)].join(); });
        ok(/\.png$/.test(dl.suggestedFilename()) && t0 === 'Press and hold the picture to save it.' && /^Download requested\. .*hold the picture/.test(t1), name + ': ' + JSON.stringify([t0, t1])); ok(h === 'over,results,true,true,true', name + ', back: ' + h); }
      const out = await p.evaluate(async () => { history.back(); await new Promise((f) => setTimeout(f, 500)); return [Main.state, UI.current].join(); }); ok(out === 'menu,menu', 'the next one leaves the results: ' + out); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  await t("2.2.0 a tunnel's walls are not in one plane with the sides of the floor under them (seen from outside, they flickered)", async () => {
    const r = await page.evaluate(() => { const keep = [Main.loop, Render._render, Render._box, Main.autoPause]; Main.loop = () => {}; Render._render = () => {}; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Object.assign(Save.data.settings.practice, { segments: ['tunnel'], checkpoints: false, startSpeed: 26 });
      const out = { rows: 0, near: 9, at: '' }; let W = [], F = []; Render._box = function (...a) { const [m, , s, x, h, w, ht] = a; if (m === Render.T.walls) W.push([s, x, w, h, ht]); if (m === Render.T.tiles) F.push([s, x, w, h, ht]); return keep[2].apply(this, a); };
      Main.startRun('practice', { instant: true, skipTutorial: true, seed: 'X' }); Main.run.invincible = true; Main.autopilot = true;
      for (let i = 0; i < 1800; i++) { W = []; F = []; Main.update(1 / 60); if (i % 90) continue; for (const [s, x, w, h, ht] of W) { out.rows++; for (const f of F) if (f[0] === s && Math.min(f[3] + f[4] / 2, h + ht / 2) - Math.max(f[3] - f[4] / 2, h - ht / 2) > 0.05) for (const a of [f[1] - f[2] / 2, f[1] + f[2] / 2]) for (const b of [x - w / 2, x + w / 2]) if (Math.sign(a - f[1]) === Math.sign(b - x) && Math.abs(a - b) < out.near) { out.near = Math.abs(a - b); out.at = [s, a, b].join(); } } }
      Main.autopilot = false; Main.quitToMenu(); [Main.loop, Render._render, Render._box, Main.autoPause] = keep; requestAnimationFrame(Main.loop); return out; });
    ok(r.rows > 100 && r.near > 0.015, JSON.stringify(r));
  });

  await t('2.3.0 Online leaderboards: "Your verified best here" is there when the own row is not on the first screen (further down, not on the board, no connection), not while the board loads and not above a row that can be seen; scrolling changes nothing', async () => {
    const out = {}; for (const [w, h] of [[390, 651], [320, 568]]) {
      const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), p = await c.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message)); try { await noServer(c); await p.goto(url + '?online=local'); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
        out[w] = await p.evaluate(async () => { const out = {}, wait = (ms) => new Promise((f) => setTimeout(f, ms)); Main.autoPause = () => {}; UI.toast = () => {}; Render._render = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {}; Save.data.settings.tutorialDone = true;
          Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Me'; Online.ownResults();
          // (free: how far the own row ends above the lower edge of the first screen)
          const look = () => { const e = document.querySelector('#ui .board-head > p'), B = document.querySelector('#ui .wide > .body'), rows = [...document.querySelectorAll('#ui .online-board tbody tr')], me = rows.findIndex((x) => x.classList.contains('me')); return { line: e.offsetParent ? e.textContent : '', rows: rows.length, me, free: me < 0 ? null : Math.round(B.getBoundingClientRect().bottom - (rows[me].getBoundingClientRect().bottom + B.scrollTop - (e.offsetParent ? e.offsetHeight + 10 : 0))) }; };
          const board = (at, n = 12) => Array.from({ length: n }, (_, i) => (i === at ? { name: 'Me', score: 5000, dist: 900, time: 60 } : { name: 'Other' + i, score: i < at ? 9000 - i * 100 : 4000 - i * 100, dist: 800, time: 50 }));
          for (const at of [0, 1, 2, 3, 4, 5, 7, 11, -1]) { Online.my = Object.fromEntries(SCREENS.onlineKeys().map((x) => [x, { score: 5000, rank: at + 1 || 60 }])); Online.myAt = Date.now(); let go; Online.board = () => new Promise((f) => { go = () => f(board(at)); }); UI.show('menu'); UI.show('online', { key: 'classic' }); await wait(30); const loading = look().line; go(); await wait(30); const first = look(), B = document.querySelector('#ui .wide > .body');
            B.scrollTop = 9999; await wait(20); Online.emit(); await wait(20); out['p' + (at + 1)] = Object.assign(first, { loading, stays: look().line === first.line, scrolled: B.scrollTop > 60 }); }
          Online.board = async () => { throw new Error('offline'); }; UI.show('menu'); UI.show('online', { key: 'classic' }); await wait(30); out.offline = look();
          Online.st.session = null; Online.st.name = null; Online.my = {}; Online.board = async () => board(-1); UI.show('menu'); UI.show('online', { key: 'classic' }); await wait(30); out.guest = look(); return out; }); ok(!perr.length, perr.join(' | ')); } finally { await c.close(); }
      const r = out[w]; for (const k of Object.keys(r).filter((x) => /^p/.test(x))) { const x = r[k], sees = x.me >= 0 && x.free >= 0; ok(!x.loading && x.rows === 12 && x.stays && x.scrolled && !!x.line === !sees && (!x.line || new RegExp('5,000 · rank #' + (x.me + 1 || 60) + '$').test(x.line)), `${w}x${h} ${k}: ` + JSON.stringify(r)); }
      ok(/5,000 · rank/.test(r.offline.line) && r.offline.rows === 0 && !r.guest.line && r.guest.rows === 12, `${w}x${h}, no connection, and a guest: ` + JSON.stringify([r.offline, r.guest])); }
    // on the owner's phone the first five are in view, on the smallest one only the first or none
    ok(['p1', 'p5'].every((k) => !out[390][k].line) && ['p8', 'p12', 'p0'].every((k) => out[390][k].line) && ['p3', 'p5', 'p0'].every((k) => out[320][k].line), JSON.stringify(out));
  });

  await t('2.3.0 a Practice run opened again at its checkpoint after its end has the switches of today (another tab may have changed them), a run that goes on too', async () => {
    const r = await ev(() => { const S = Save.data.settings, was = JSON.stringify([S.controls, S.practice]), out = []; S.practice.checkpoints = true; S.controls.manualJump = S.controls.fastFall = true; Main.applySettings(); Main.startRun('practice', { instant: true }); for (let i = 0; i < 10; i++) Main.update(1 / 60); const run = Main.run, P = () => [Main.run === run, run.P.jump, run.P.fastFall].join();
      out.push(P()); run.cps.push({ s: run.st.s + 4, x: 0, h: 0.8, vs: 20, t: 0 }); Main.endRun('crash'); out.push(run.over); S.controls.manualJump = S.controls.fastFall = false; Main.applySettings(); Main.restartCheckpoint(); out.push(run.over, P()); S.controls.manualJump = true; Main.applySettings(); out.push(P());
      Main.quitToMenu(); [S.controls, S.practice] = JSON.parse(was); Main.applySettings(); return out.join(' '); });
    ok(r === 'true,true,true true false true,false,false true,true,false', r);
  });

  await t('2.3.0 Watch replay: the recorded run once more, exactly, in every mode with an online board, with its revives; nothing is counted or sent, and the finished run is as it was', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; window.__sent = 0; const f = Online.submit; Online.submit = (...a) => { __sent++; return f.apply(Online, a); }; window.__draw = Render._render; Render._render = () => {}; window.__loop = Main.loop; Main.loop = () => {}; window.__buzz = 0; window.__drop = null; Haptics.ok = true; Save.data.settings.controls.haptics = 'on'; navigator.vibrate = () => { __buzz++; return true; }; if (window.__canOffer) Main.canOffer = window.__canOffer; if (window.__offerRevive) Main.offerRevive = window.__offerRevive; });
      const ends = []; for (const [mode, unranked, revives] of [['classic', true, 2], ['classic', false, 1], ['hardcore', false, 0], ['timetrial', false, 1], ['daily', false, 0], ['weekly', false, 0], ['rooftop', true, 1], ['nojump', false, 0], ['precision', false, 0]]) {
        const o = await p.evaluate(async ([mode, unranked, revives]) => {
          const S = Save.data.settings; S.unranked = unranked; Save.data.wallet.shards = 5000; Main.startRun(mode, { instant: true, seed: mode === 'daily' || mode === 'weekly' ? undefined : 'FILM-' + mode }); let left = revives, die = 500, atEnd = null;
          const val = (r) => [r.st.s, r.st.x, r.st.h, r.st.vs, r.st.t, r.time, r.dist, r.bonus, Scoring.score(r), r.shards, r.nearMisses, r.perfects, r.landings, r.hops, r.hurdles, r.revives, r.roofDist, r.bestCombo, r.maxAir, r.st.maxSpeed, r.st.cause, r.st.alive].join();
          for (let n = 0; Main.state !== 'over' && n < 9000; n++) {
            if (Main.state === 'playing') { Main.autopilot = --die > 0 ? 'roof' : false; if (n % 97 === 0) { Physics.requestJump(Main.run.st); Main.run.rec.jump = true; } if (n === 200) S.controls.sensitivity = 1.35; }
            if (n === 0) { __drop = Input.drop; Input.drop = () => true; } // (from the moment on that nobody steers)
            // (what the run was at its crash: a sphere that fell goes on falling meanwhile)
            if (Main.state === 'dying') { if (!atEnd) atEnd = val(Main.run); } else if (Main.state === 'playing') atEnd = null;
            if (Main.state === 'revive') { if (left-- > 0) { await Main.revive('shards'); die = 400; Main.state = 'playing'; UI.show(null); } else Main.declineRevive(); } else Main.update(1 / 60);
          }
          Main.autopilot = false; Input.drop = __drop; S.controls.sensitivity = 1; const run = Main.run, sum = Main.lastSummary, rows = Track.rows, st = run.st, inputs = run.rec.inputs.length, sent = __sent; if (Main.state !== 'over') return [mode, 'did not end'];
          // today's switches are not those of the run, also when the settings are applied again meanwhile (another tab, the automatic quality)
          S.controls.manualJump = S.controls.fastFall = false; Main.applySettings();
          const buzz = __buzz; Main.update(1 / 60); const save = JSON.stringify(Save.data), cam = [...Render.camPos]; Replay.open(run, sum); const W = Replay.on; W.speed = 4; let last = null, n = 0, rv = 0, far = 0; const dist = () => { const st = W.run.st, q = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]); return Math.hypot(...q.map((v, i) => v - Render.camPos[i])); };
          while (!W.end && n++ < 9000) { const a = W.run.st.alive; if (n === 60) Main.applySettings(); Main.update(1 / 60); if (a && !W.run.st.alive) last = val(W.run); if (W.run.revives > rv) { rv = W.run.revives; far = Math.max(far, Math.abs(dist() - W.run.st.vs * Render.followLag - 7.08)); } /* (it waits as far behind as it will ride, 2.3.1) */ }
          Main.update(1 / 60); const sums = (r) => [r.time, r.dist, Scoring.score(r)].join(), end = sums(W.run) === sums(run) && Number(document.querySelector('#hud .sc').textContent.replace(/\D/g, '')) === Scoring.score(run);
          const shown = W.run.st.alive ? val(W.run) : last, ended = W.end; W.to = 0; Main.update(0.0001); const zero = [W.k, W.run.time]; W.to = W.n; Main.update(0.0001); const quiet = val(W.run), hit = W.run.st.hitObs, broken = !hit || !!hit.broken; W.to = Math.floor(W.n / 2); Main.update(0.0001); const half = val(W.run); W.to = W.n; Main.update(0.0001); W.to = Math.floor(W.n / 2); Main.update(0.0001); const again = val(W.run);
          const over = W.run.over && !W.run.rec && Main.state === 'replay'; UI.back(); const back = [Main.state, UI.current, Main.run === run, Track.rows === rows, run.st === st, run.rec.inputs.length === inputs, !Replay.on].join(), kept = JSON.stringify(Save.data) === save && __sent === sent && __buzz === buzz; S.controls.manualJump = S.controls.fastFall = true; Main.applySettings(); Main.update(1 / 60);
          const d = Math.max(...cam.map((v, i) => Math.abs(v - Render.camPos[i]))), live = atEnd || val(run);
          return [mode, unranked, run.revives, +run.time.toFixed(1), { shown: shown === live, quiet: quiet === live, half: half === again && half !== live, zero: zero.join() === '0,0', ended, end, over, back: back === 'over,results,true,true,true,true,true', kept, cam: d < 1e-6, behind: far < 0.8, broken }, [live, shown, quiet, back, d, far], run.st.cause, !!hit];
        }, [mode, unranked, revives]);
        ok(o[4] && Object.values(o[4]).every(Boolean) && o[2] === revives, JSON.stringify(o)); ends.push(o[6] === 'fall' ? 'fall' : o[7] ? 'hit' : 'other');
      }
      ok(['fall', 'hit'].every((x) => ends.filter((y) => y === x).length > 1), 'the runs end by falls and by crashes: ' + ends);
      // only where there is a recording: zen, practice and custom runs have none
      const none = await p.evaluate(() => ['zen', 'practice', 'custom'].map((mode) => { Main.quitToMenu(); Main.startRun(mode, { instant: true, skipTutorial: true, seed: 'N-1' }); for (let i = 0; i < 200; i++) Main.update(1 / 60); const run = Main.run; Main.endRun('quit'); return [Main.state, UI.current, !!document.querySelector('#res-replay'), Replay.can(run)].join(); }));
      ok(none.every((x) => x === 'over,results,false,false'), JSON.stringify(none)); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });
  await t('2.3.0 the replay screen: play and pause, speed, the slider, the camera under a finger, the picture; no ad and no other display in the way; Done, Esc and the back gesture lead to the results', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && UI.current === 'menu', null, { timeout: 60000 });
      await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; const r = Render._render; Render._render = () => {}; Main.startRun('classic', { instant: true, seed: 'PHOTO' }); Main.autopilot = 'roof'; for (let i = 0; i < 1500 && Main.state === 'playing'; i++) Main.update(1 / 60); Main.autopilot = false; for (let i = 0; i < 3000 && Main.state !== 'over'; i++) Main.update(1 / 60); Render._render = r; });
      await p.waitForFunction(() => UI.current === 'results' && document.querySelector('#res-replay')); await p.waitForTimeout(700); await p.locator('#res-replay').scrollIntoViewIfNeeded(); const bt = await p.locator('#res-replay').boundingBox(), cx = bt.x + bt.width / 2, cy = bt.y + bt.height / 2;
      await p.touchscreen.tap(cx, cy); await p.waitForTimeout(120); await p.touchscreen.tap(cx, cy); /* (a double tap opens it once and does not hold it) */ await p.waitForFunction(() => UI.current === 'replay' && Replay.on.k > 5, null, { timeout: 30000 }); await p.waitForTimeout(600); ok(await p.evaluate(() => !Replay.on.still), 'a double tap on Watch replay holds it');
      const on = () => p.evaluate(() => { const W = Replay.on; return { still: W.still, drag: W.drag, cam: W.cam, k: W.k, n: W.n, end: W.end, speed: W.speed, mode: Render.camMode, yaw: Render.photo.yaw, play: document.querySelector('#replay-play').textContent, place: Number(document.querySelector('#replay-place').value), time: document.querySelector('.replay-time').textContent, view: !document.querySelector('#replay-view').hidden, state: Main.state }; });
      const scr = await p.evaluate(() => ({ score: getComputedStyle(document.querySelector('.hud-score')).visibility, wallet: getComputedStyle(document.querySelector('.hud-left')).visibility, pause: getComputedStyle(document.querySelector('.hud-right')).visibility, speedo: getComputedStyle(document.querySelector('.speedo')).display, ad: Ads.bannerTime(), small: [...document.querySelectorAll('#replay .btn:not([hidden]), #replay-place')].map((b) => [b.id, b.getBoundingClientRect()]).filter(([, b]) => b.height < 43.5 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth).map((x) => x[0]) }));
      ok(scr.score === 'visible' && scr.wallet === 'hidden' && scr.pause === 'hidden' && scr.speedo === 'none' && scr.ad === false && !scr.small.length, 'the screen: ' + JSON.stringify(scr));
      // Pause: it stands still, and once the picture is drawn nothing more is; Play goes on from there
      await p.tap('#replay-play'); await p.waitForFunction(() => Replay.on.still && Main.pauseDrawn >= 2, null, { timeout: 30000 }); let a = await on(); ok(a.play === 'Play' && a.mode === 'follow' && !a.view, 'paused: ' + JSON.stringify(a));
      const drawn = await p.evaluate(async () => { const f = Render.frame; let n = 0; Render.frame = (...x) => { n++; return f(...x); }; await new Promise((r) => setTimeout(r, 500)); Render.frame = f; return n; }); let b = await on(); ok(b.k === a.k && drawn === 0, `it stands still: ${a.k}/${b.k}, drawn ${drawn}`);
      // a tap on the picture does the same, and turns nothing
      await p.touchscreen.tap(195, 200); await p.waitForFunction((k) => Replay.on.k > k + 5, a.k, { timeout: 30000 }); b = await on(); await p.waitForTimeout(600); await p.touchscreen.tap(195, 200); await p.waitForFunction(() => Replay.on.still, null, { timeout: 20000 }); const b2 = await on(); ok(!b.still && b.play === 'Pause' && b2.play === 'Play' && !b2.cam && b2.speed === 1, 'a tap on the picture: ' + JSON.stringify([b, b2]));
      // the slider: to a place ahead, and back; it stays paused there
      const slide = (f) => p.evaluate((f) => { const i = document.querySelector('#replay-place'); i.value = Math.round(Replay.on.n * f); i.dispatchEvent(new Event('input', { bubbles: true })); const label = document.querySelector('.replay-time').textContent; return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => { i.dispatchEvent(new Event('change', { bubbles: true })); res(label); }))); }, f);
      const label = await slide(0.75); await p.waitForFunction(() => Replay.on.to == null && !Replay.on.drag, null, { timeout: 20000 }); b = await on(); ok(Math.abs(b.k / b.n - 0.75) < 0.01 && b.still && Math.abs(b.place - b.k) <= 12 && label === b.time, 'ahead: ' + JSON.stringify([label, b])); const at = await p.evaluate(() => JSON.stringify([Main.run.st.s, Main.run.st.x, Main.run.time]));
      await slide(0.2); await p.waitForFunction(() => Replay.on.to == null, null, { timeout: 20000 }); b = await on(); ok(Math.abs(b.k / b.n - 0.2) < 0.01 && b.still, 'back: ' + JSON.stringify(b)); await slide(0.75); await p.waitForFunction(() => Replay.on.to == null, null, { timeout: 20000 }); ok(await p.evaluate(() => JSON.stringify([Main.run.st.s, Main.run.st.x, Main.run.time])) === at, 'the same place is the same moment'); { const t = await p.evaluate(() => { const st = Main.run.st, q = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]); return [Render.R.n, Render.R.mesh.visible, Math.hypot(...q.map((x, i) => x - Render.R.pts[i])) < 1]; }); ok(t[0] > 40 && t[1] && t[2], 'with the trail that belongs to it: ' + JSON.stringify(t)); }
      // a finger turns the camera; "Camera behind" takes it back
      const cdp = await m.newCDPSession(p), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }); await touch('touchStart', [250, 260]); for (let x = 240; x >= 130; x -= 10) await touch('touchMove', [x, 260]); await touch('touchEnd');
      await p.waitForFunction(() => Render.camMode === 'photo', null, { timeout: 20000 }); b = await on(); ok(b.cam && b.view && b.yaw > 0.4 && b.still, 'turned: ' + JSON.stringify(b)); await p.waitForTimeout(600); await p.tap('#replay-play'); await p.waitForFunction((k) => Replay.on.k > k + 10, b.k, { timeout: 30000 }); b = await on(); ok(!b.still && b.play === 'Pause' && b.mode === 'photo', 'it goes on with the camera where it is: ' + JSON.stringify(b));
      await p.tap('#replay-view'); await p.waitForFunction(() => Render.camMode === 'follow', null, { timeout: 20000 }); b = await on(); ok(!b.cam && !b.view, 'behind the sphere again: ' + JSON.stringify(b));
      // four speeds in turn, the last one slower than the run
      const sp = []; for (let i = 0; i < 4; i++) { await p.waitForTimeout(560); await p.tap('#replay-speed'); sp.push(await p.evaluate(() => [Replay.on.speed, document.querySelector('#replay-speed').textContent].join())); } ok(sp.join(' ') === '2,2× 4,4× 0.5,½× 1,1×', 'speeds: ' + sp.join(' '));
      // Save picture holds it (the picture may open the phone's sheet) and saves what is on the screen
      await p.evaluate(() => { window.__sh = []; navigator.canShare = (d) => !!d.files; navigator.share = async (d) => { __sh.push([d.files[0].type, d.files[0].size]); }; }); await slide(0.5); await p.tap('#replay-save'); await p.waitForFunction(() => __sh.length === 1, null, { timeout: 20000 }); b = await on(); const sh = await p.evaluate(() => __sh); ok(b.still && b.play === 'Play' && sh[0][0] === 'image/png' && sh[0][1] > 20000, 'the picture: ' + JSON.stringify([sh, b]));
      // the end, and once more
      await slide(1); await p.waitForFunction(() => Replay.on.end, null, { timeout: 20000 }); b = await on(); ok(b.play === 'Again' && b.k === b.n && b.time.split(' / ')[0] === b.time.split(' / ')[1], 'the end: ' + JSON.stringify(b)); await p.waitForTimeout(600); await p.tap('#replay-play'); await p.waitForFunction(() => !Replay.on.end && Replay.on.k > 5 && Replay.on.k < Replay.on.n / 2, null, { timeout: 30000 });
      // Space and P stop it; on a button Space presses the button. R does not start a run here
      await p.focus('#replay .photo-view'); await p.keyboard.press('Space'); a = await on(); await p.keyboard.press('p'); b = await on(); await p.focus('#replay-speed'); await p.keyboard.press('Space'); const c = await on(); await p.keyboard.press('r'); const d = await on(); ok(a.still && !b.still && !c.still && c.speed === 2 && d.state === 'replay' && d.n === a.n, 'keys: ' + JSON.stringify([a, b, c, d]));
      // Done, Esc and the back gesture: each to the results of the run, from where the run can be watched again
      for (const how of ['done', 'esc', 'back']) {
        if (how === 'done') await p.tap('#replay-done'); else if (how === 'esc') await p.keyboard.press('Escape'); else await p.evaluate(() => history.back());
        await p.waitForFunction(() => UI.current === 'results' && Main.state === 'over' && !Replay.on, null, { timeout: 20000 }); const r = await p.evaluate(() => [document.querySelector('#app').classList.contains('replay'), document.querySelector('#hud').hidden, Main.run.over && !!Main.run.rec].join()); ok(r === 'false,true,true', how + ': ' + r); if (how === 'back') break;
        await p.waitForTimeout(700); await p.tap('#res-replay'); await p.waitForFunction(() => UI.current === 'replay' && Replay.on.k > 3, null, { timeout: 30000 }); await p.waitForTimeout(600);
      }
      // a restart from the results is an ordinary run
      await p.waitForTimeout(600); await p.evaluate(() => { Main.restart(false); }); ok(await p.evaluate(() => ['countdown', 'playing'].includes(Main.state) && !Replay.on && !!Main.run.rec && !Main.run.over), 'a new run'); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  await t('2.3.0 a replay keeps the sphere in the middle of what its controls leave free, from every side and at full speed; a held moment stands still, sparks and shards too, while the camera turns; a saved picture is centred as ever', async () => {
    for (const [w, h] of [[390, 651], [568, 320]]) {
      const m = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
      try {
        await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
        const r = await p.evaluate(() => {
          Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; let drawn = 0; Render._render = () => { drawn++; }; Main.loop = () => {}; const go = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); };
          Main.startRun('hardcore', { instant: true, seed: 'PHOTO' }); Main.autopilot = true; for (let i = 0; i < 3600 && Main.state === 'playing'; i++) Main.update(1 / 60); Main.autopilot = false; for (let i = 0; i < 6000 && Main.state !== 'over'; i++) Main.update(1 / 60);
          const run = Main.run, out = { far: 0, top: 0, views: 0 }, v = new THREE.Vector3(), free = () => document.querySelector('#replay .photo-bar').getBoundingClientRect().top / innerHeight;
          const at = () => { const st = Main.run.st, q = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]), O = Render.origin; Render.camera.updateMatrixWorld(); v.set(q[0] - O[0], q[1] - O[1], q[2] - O[2]).project(Render.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
          Replay.open(run, Main.lastSummary); const W = Replay.on;
          // the camera of the run: the sphere is above the controls
          W.to = Math.round(W.n * 0.6); go(60); out.behind = [at()[1], free()];
          for (const yaw of [0, 1.2, 2.4]) for (const speed of [0.5, 1, 4]) { W.to = Math.round(W.n * 0.6); go(1); W.cam = true; Render.photoStart(Main.run.st); Object.assign(Render.photo, { yaw, pitch: 0.35, dist: 7, left: 1 }); W.speed = speed; go(60);
            for (let i = 0; i < 60 && Main.run.st.alive; i++) { go(1); const a = at(); out.views++; out.top = Math.max(out.top, Main.run.st.vs); out.far = Math.max(out.far, Math.abs(a[0] - 0.5), Math.abs(a[1] - free() / 2)); } }
          // the largest score display: neither its number nor the line under it lies on the sphere (on a small phone held sideways it did)
          const A = Save.data.settings.access; A.textSize = A.hudScale = 1.5; Main.applySettings(); out.on = []; for (const cam of [false, true]) { W.still = true; W.cam = false; W.to = Math.round(W.n * 0.6); go(2); if (cam) { Replay.turn(); Object.assign(Render.photo, { yaw: 0.9, left: 1 }); go(60); } const a = at(), x = a[0] * innerWidth, y = a[1] * innerHeight; for (const q of ['.sc', '.sub']) { const g = document.createRange(); g.selectNodeContents(document.querySelector('#hud ' + q)); const b = g.getBoundingClientRect(), t = q === '.sc' ? b.height * 0.16 : 0; /* (a number is lower than its line) */ if (!(b.width > 20)) out.on.push('no ' + q); if (b.left < x + 6 && b.right > x - 6 && b.top + t < y + 6 && b.bottom - t > y - 6) out.on.push([cam, q, Math.round(x), Math.round(y), Math.round(b.top), Math.round(b.bottom)].join()); } }
          A.textSize = A.hudScale = 1; Main.applySettings(); W.cam = true; W.still = false;
          // held in the middle of the crash: the camera turns, nothing else moves; afterwards it goes on to the end
          W.speed = 1; W.to = W.n - 30; go(1); for (let i = 0; i < 200 && Main.run.st.alive; i++) go(1); go(8); Replay.toggle(); const still = () => JSON.stringify([[...Render.P.pos], [...Render.F.p], Render.F.live, Main.deadT, W.k]), a = still(), c0 = [...Render.camPos], alive = Render.P.life.reduce((n, x) => n + (x > 0), 0);
          Render.photo.yaw = -1.5; Render.photo.left = 1; go(40); out.held = [still() === a, alive > 5, Render.F.live > 5, Math.hypot(...c0.map((x, i) => x - Render.camPos[i])) > 1, W.end]; Replay.toggle(); go(120); out.after = [still() !== a, W.end];
          // the picture: without the controls it is centred; the screen gets its own view back at once
          const cam = Render.camera, view = () => JSON.stringify(cam.view && cam.view.enabled ? [cam.view.offsetY > 10] : []), f = Render.canvas.toDataURL; let shot = null; Render.canvas.toDataURL = function (...x) { shot = view(); drawn = 0; return f.apply(this, x); }; const before = view(); Render.screenshot(true); delete Render.canvas.toDataURL; out.view = [before, shot, view(), drawn > 0].join(); Replay.close(); go(1); out.left = view(); return out;
        });
        ok(r.views > 300 && r.top > 80 && r.far < 0.01, `${w}x${h}, the sphere: ` + JSON.stringify(r)); ok(r.behind[0] < r.behind[1] - 0.05 && r.behind[0] > 0.2, `${w}x${h}, with the camera of the run: ` + JSON.stringify(r.behind)); ok(!r.on.length, `${w}x${h}, the score lies on the sphere: ` + r.on);
        ok(r.held.join() === 'true,true,true,true,false' && r.after.join() === 'true,true', `${w}x${h}, held: ` + JSON.stringify([r.held, r.after])); ok(r.view === '[true],[],[true],true' && r.left === '[]', `${w}x${h}, the picture: ` + JSON.stringify([r.view, r.left])); ok(!perr.length, perr.join(' | '));
      } finally { await m.close(); }
    }
  });

  // (the slider stopped up to 11 steps before the end; the camera stood 7 m behind the sphere where the run had 10 to 14; a
  // held replay went on being drawn in a theme that changes its colours, and Start on a gamepad left it)
  await t('2.3.0 a replay as the review of it found it: the slider reaches the end; at every place the camera stands where it stood in the run, and "Camera behind" puts it there; nothing of another place stays in the picture; held means still; Start on a gamepad holds it; its texts are readable in every theme', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(async () => {
        Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; Render._render = () => {}; Main.loop = () => {}; const go = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); }, out = {}, $ = (q) => document.querySelector(q);
        // a run through tunnels, with a revive
        if (window.__canOffer) Main.canOffer = window.__canOffer; if (window.__offerRevive) Main.offerRevive = window.__offerRevive; Save.data.settings.unranked = true; Save.data.wallet.shards = 9000; Main.startRun('classic', { instant: true, seed: 'T19' }); let left = 1, die = 1200, under = 0;
        for (let n = 0; Main.state !== 'over' && n < 9000; n++) { if (Main.state === 'playing') Main.autopilot = --die > 0; if (Main.state === 'revive') { if (left-- > 0) { await Main.revive('shards'); die = 700; Main.state = 'playing'; UI.show(null); } else Main.declineRevive(); } else Main.update(1 / 60); }
        Main.autopilot = false; const run = Main.run, sum = Main.lastSummary;
        Render.lost = true; Replay.open(run, sum); out.lost = [Main.state, Replay.on].join(); Render.lost = false; Replay.open(run, sum); const W = Replay.on, place = $('#replay-place');
        const slide = (v) => { place.value = v; place.dispatchEvent(new Event('input')); go(1); place.dispatchEvent(new Event('change')); go(1); }, look = () => [...Render.camPos, ...Render.camLook, Render.camUp, Render.lookH, Render.fadeA * 5, Render.camera.fov, Render.drawDist];
        W.still = true; slide(place.max); out.end = [W.n % 12 > 0, W.k === W.n, W.end, W.run.st.alive, $('#replay-play').textContent, $('.replay-time').textContent.split(' / ').map((x, i, a) => x === a[0]).join('+'), place.value === place.max].join(); go(2);
        // from the start to the end in one go: where the camera is at every picture
        const was = new Map(); Replay.toggle(); go(1); while (!W.end) { go(1); if (W.run.st.alive) { was.set(W.k, look()); if (Render.camUp < 2) under++; } } out.under = under; out.jumps = out.behind = 0; out.off = out.back = 0; const off = () => { const w = was.get(W.k); return w ? Math.max(...look().map((v, i) => Math.abs(v - w[i]))) : -1; };
        W.still = true; const at = Array.from({ length: 48 }, (_, i) => 12 * Math.floor(((i * 29) % 48 + 0.5) / 48 * W.n / 12)); for (const k of [24, 0, 120, ...at]) { slide(k); const d = W.run.st.alive ? off() : -1; if (d >= 0) { out.jumps++; out.off = Math.max(out.off, d); } }
        // the player's camera for a second and a half, then the one of the run: from motion, held, and with the slider moved meanwhile
        for (let i = 0; i < 12; i++) { W.still = true; slide(at[i * 3] % (W.n - 600)); Replay.turn(); $('#replay-view').hidden = false; Object.assign(Render.photo, { yaw: 1.2, dist: 5, left: 1 }); W.still = false; go(90); if (i % 3) { W.still = true; go(20); } if (i % 3 === 2) slide(at[i * 3 + 1] % (W.n - 300)); const turned = Math.hypot(...look().slice(0, 3).map((v, j) => v - (was.get(W.k) || look())[j])); $('#replay-view').click(); W.still = true; go(2); const d = W.run.st.alive && turned > 1 ? off() : -1; if (d >= 0) { out.behind++; out.back = Math.max(out.back, d); } }
        // the unseen camera of the run keeps up at four times the speed on a slow device; the slider moved only a little while the player's camera shows
        const fast = (turned) => { W.still = true; slide(at[20]); W.still = false; W.speed = 4; if (turned) Replay.turn(); for (let i = 0; i < 12; i++) Main.update(1 / 30); if (turned) Replay.behind(); W.still = true; go(1); W.speed = 1; return [W.k, ...look()]; }, f1 = fast(false), f2 = fast(true); out.fast = [f1[0] === f2[0] && f1[0] > at[20] + 150, Math.max(...f1.map((v, i) => Math.abs(v - f2[i]))) < 0.1].join();
        out.near = 0; for (const k of [at[3], at[11], at[25]]) { W.still = true; slide(k); Replay.turn(); Object.assign(Render.photo, { yaw: 1.2, dist: 5, left: 1 }); W.still = false; go(60); W.still = true; slide(W.k - W.k % 12 + 24); Replay.behind(); go(1); const d = W.run.st.alive ? off() : -1; if (d < 0) out.near = 99; out.near = Math.max(out.near, d); }
        // the sparks and pop-ups of one place are not in the picture of another
        const q = Track.world(W.run.st.s, W.run.st.x, W.run.st.h, [0, 0, 0]), sparks = () => Render.P.life.reduce((n, x) => n + (x > 0), 0), pops = () => $('#hud .pops') ? $('#hud .pops').childElementCount : document.querySelectorAll('#hud .pop').length; Render.emit(30, ...q, Render.colors.trail, { spread: 1, up: 1, life: 5, size: 0.2, grav: 0 }); UI.pop('A'); const had = [sparks() > 20, pops()]; slide(at[5]); out.left = [...had, sparks(), pops()].join();
        // held: nothing is drawn, whatever the theme; playing: its colours go on
        const count = (o, k, n) => { const f = o[k]; let c = 0; o[k] = (...x) => { c++; return f(...x); }; go(n); o[k] = f; return c; }; Main.setTheme(PRESETS.find((t) => t.rainbow && t.rainbow.keys.length), false); go(5); const still = count(Render, 'frame', 60); W.still = false; out.colours = [still, count(Main, 'refreshColors', 30) > 3].join(); W.still = true;
        // white on the dark ground under them, in every theme
        Replay.turn(); $('#replay-view').hidden = false; out.dim = PRESETS.filter((t) => { Main.setTheme(t, false); return ['#replay-view', '.photo-hint', '.replay-time'].some((x) => getComputedStyle($('#replay ' + x)).color !== 'rgb(255, 255, 255)'); }).map((t) => t.id).join();
        // another tab saves: the screen under the player's finger stays
        const node = $('#replay'); Main._stale = true; Main.comeBack(); Main._stale = false; out.same = node === $('#replay');
        // a gamepad: Start holds it and lets it go on, B leaves it
        const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }, press = (i) => { pad.buttons[i].pressed = true; go(1); pad.buttons[i].pressed = false; go(1); }; Save.data.settings.controls.gamepad = true; navigator.getGamepads = () => [pad]; W.still = false; go(1); press(9); const a = [Main.state, W.still]; press(9); const b = [Main.state, W.still]; press(1); out.pad = [...a, ...b, Main.state, UI.current, Main.run === run].join();
        // opened, and before its first picture the slider is moved, or the camera turned: the camera does not come from where the run ended
        const far = () => { const st = Main.run.st, q = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]); return Math.hypot(...q.map((v, i) => v - Render.camPos[i])); }; out.early = []; for (const how of ['slider', 'turn', 'both']) { Replay.open(run, sum); const V = Replay.on, from = far(); if (how !== 'slider') Replay.turn(); if (how !== 'turn') V.to = 12; /* (a small step: over a long one the camera would catch up) */ go(1); out.early.push(from > 300, far() < 16); if (how !== 'slider') { Replay.behind(); go(1); out.early.push(far() < 16); } Replay.close(); go(1); } out.early = out.early.join(); return out;
      });
      const j = JSON.stringify(r); ok(r.end === 'true,true,true,false,Again,true+true,true', 'the end of the slider: ' + j); ok(r.jumps > 40 && r.under > 20 && r.off < 0.1, 'the camera at a place: ' + j); ok(r.behind >= 9 && r.back < 0.1, 'the camera behind again: ' + j); ok(r.fast === 'true,true' && r.near < 0.1, 'at four times the speed, and after a small move of the slider: ' + j); ok(r.early === 'true,true,true,true,true,true,true,true', 'before the first picture: ' + j);
      ok(r.left === 'true,1,0,0', 'left of another place: ' + j); ok(r.colours === '0,true', 'held in a theme that changes its colours: ' + j); ok(r.dim === '', 'hard to read: ' + r.dim); ok(r.pad === 'replay,true,replay,false,over,results,true', 'the gamepad: ' + j); ok(r.lost === 'over,' && r.same, 'no graphics; another tab: ' + j); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // How much the way of the camera beside the sphere changes from one frame to the next, against the camera of the run itself (whose
  // roughest moments are the sphere's landings). Tied to the track under the sphere it swung into curves and banks at once and dodged blocks
  await t('2.3.0 the camera the player has turned goes along with a replay as steadily as the one of the run: into curves and banks, over edges, past blocks', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; Main.canOffer = () => false; Render._render = () => {}; Main.loop = () => {}; const go = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); };
        Main.startRun('hardcore', { instant: true, seed: 'PHOTO' }); Main.autopilot = true; for (let i = 0; i < 1700 && Main.state === 'playing'; i++) go(1); Main.autopilot = false; for (let i = 0; i < 6000 && Main.state !== 'over'; i++) go(1);
        Replay.open(Main.run, Main.lastSummary); const W = Replay.on, out = [];
        for (const [yaw, pitch] of [[null], [0, 0.12], [0.5, 0.12], [-1.6, 0.12], [0.5, 0.35], [2.4, 0.35]]) {
          W.to = 60; W.still = W.end = W.cam = false; go(1); if (yaw != null) { W.cam = true; Render.photoStart(Main.run.st); Object.assign(Render.photo, { yaw, pitch, dist: 7 }); } go(60); let d0 = null, v0 = null; const c = [];
          for (let i = 0; i < 1400 && Main.run.st.alive; i++) { go(1); const st = Main.run.st, q = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]), d = q.map((v, k) => Render.camPos[k] - v); if (d0) { const v = d.map((x, k) => x - d0[k]); if (v0) c.push(Math.hypot(...v.map((x, k) => x - v0[k]))); v0 = v; } d0 = d; }
          c.sort((a, b) => a - b); out.push([yaw, pitch, c.length, +c[Math.floor(c.length * 0.99)].toFixed(3), +c[c.length - 1].toFixed(3)]); }
        return out; });
      const run = r[0]; ok(r.length === 6 && r.every((x) => x[2] > 1000), 'too few frames: ' + JSON.stringify(r)); ok(r.slice(1).every((x) => x[3] <= run[3] && x[4] <= run[4] + 0.05), 'yaw, pitch, frames, 99 %, most: ' + JSON.stringify(r)); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  await t('2.3.0 a replay and what happens meanwhile: the leaderboard verifies the run, the page is hidden, the browser takes the graphics away; the phone stays awake while a replay plays, and only then', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await noServer(m); await p.goto(url + '?online=local'); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(async () => {
        const wait = (n) => new Promise((f) => setTimeout(f, n)), until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await wait(50); return !!f(); }, out = {}, locks = []; Save.data.settings.tutorialDone = true; UI.toast = () => {};
        Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { const l = new EventTarget(); l.held = true; l.release = async () => { if (!l.held) return; l.held = false; l.dispatchEvent(new Event('release')); }; locks.push(l); return l; } } });
        const held = () => locks.filter((l) => l.held).length, hide = (v) => { Object.defineProperty(document, 'hidden', { get: () => v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
        // a stand-in for the service, which answers when it is told to
        let answer = null; Online.whoami = async () => {}; Online.syncMine = async () => false; Online.standing = async () => null; Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester';
        Online.authed = (mt, path) => (/submit-run/.test(path) ? new Promise((f) => { answer = () => f({ status: 200, data: { ok: true, score: Main.lastSummary.score, best: Main.lastSummary.score, rank: 1 } }); }) : Promise.resolve({ status: 200, data: [] }));
        const draw = Render._render; Render._render = () => {}; Main.canOffer = () => false; Main.startRun('classic', { instant: true }); Main.autopilot = true; for (let i = 0; i < 420; i++) Main.update(1 / 60); Main.autopilot = false; Main.endRun('crash'); Render._render = draw;
        const run = Main.run, line = () => document.querySelector('#ui .online-line').textContent; await until(() => answer); out.before = [Main.state, UI.current, Online.st.queue.length, /verified/i.test(line()), held()];
        Replay.open(run, Main.lastSummary); const W = Replay.on; await wait(0); out.open = [Main.state, held(), !!W.lock]; answer(); await until(() => !Online.st.queue.length); const n = run.rec.inputs.length;
        out.answered = [Main.state, UI.current, Replay.on === W, W.run.rec === null, Online.st.queue.length, held()];
        // hidden: it is held, and the browser takes the lock back; seen again it is still held, and the phone may go dark; it asks again when it goes on, once
        W.still = false; hide(true); locks[0].release(); await wait(0); out.hidden = [W.still, held(), W.lock]; hide(false); await wait(0); hide(false); await wait(120); out.seen = [Main.state, W.still, held(), W.lock]; Replay.toggle(); out.goes = [await until(() => held() === 1), W.lock === locks[locks.length - 1], locks.length];
        W.still = true; out.rests = [await until(() => held() === 0), W.lock]; W.still = false; out.again = [await until(() => held() === 1), locks.length]; W.to = W.n; out.ends = [await until(() => W.end && held() === 0), W.lock, Main.state]; Replay.toggle(); out.anew = [await until(() => !W.end && held() === 1), locks.length];
        // the browser takes its time: an answer that comes when the replay is held again keeps nothing awake; the last of several quick changes counts
        W.still = true; await until(() => held() === 0); const now = navigator.wakeLock.request, asked = []; navigator.wakeLock.request = () => new Promise((f) => { asked.push(async () => f(await now())); }); const turn = async (still) => { W.still = still; const w = !still; await until(() => W.wake === w); }; await turn(false); await turn(true); await asked[0](); await wait(20); out.late = [asked.length, held(), W.lock]; await turn(false); await turn(true); await turn(false); await asked[2](); await asked[1](); await wait(20); out.quick = [asked.length, held(), !!W.lock]; navigator.wakeLock.request = now;
        // the graphics are lost: held, no error; and the picture is back when they are
        W.still = false; const x = Render.renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); out.lost = [await until(() => Render.lost), W.still, Main.state]; await wait(100); x.restoreContext(); out.restored = [await until(() => !Render.lost), await until(() => Main.pauseDrawn >= 2 && !Render.dirty), W.still];
        const k = W.k; W.still = false; out.on = [await until(() => W.k > k + 20 || W.end), !Render.lost];
        UI.back(); await wait(0); out.closed = [Main.state, UI.current, Main.run === run, run.rec.inputs.length === n, held(), Replay.on]; out.line = line(); return out;
      });
      const j = JSON.stringify(r); ok(r.before.join() === 'over,results,1,false,0', 'before: ' + j); ok(r.open.join() === 'replay,1,true' && r.answered.join() === 'replay,replay,true,true,0,1', 'the answer: ' + j);
      ok(r.hidden.join() === 'true,0,' && r.seen.join() === 'replay,true,0,' && r.goes.join() === 'true,true,2', 'hidden and seen again: ' + j); ok(r.rests.join() === 'true,' && r.again.join() === 'true,3' && r.ends.join() === 'true,,replay' && r.anew.join() === 'true,4', 'it may go dark while the replay is held, and at its end: ' + j); ok(r.late.join() === '1,0,' && r.quick.join() === '3,1,true', 'late answers: ' + j); ok(r.lost.join() === 'true,true,replay' && r.restored.join() === 'true,true,true' && r.on.join() === 'true,true', 'the graphics: ' + j);
      ok(r.closed.join() === 'over,results,true,true,0,' && /verified/i.test(r.line), 'the results afterwards: ' + j); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // The card of Share results had a track drawn by hand, the same for every run
  await t('2.3.1 the card of Share results shows the run itself, a moment before its end; the picture on the screen stays as it is, to the pixel', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 60000 });
      const r = await p.evaluate(async () => {
        const S = Save.data.settings, out = {}, frame = Render.frame, draw = Render._render, cards = [], seen = []; S.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; Main.canOffer = () => false; Main.loop = () => {}; window.copyText = async () => true; UI.give = (n, u) => { cards.push(u); };
        const go = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); }, over = () => { for (let i = 0; i < 6000 && Main.state !== 'over'; i++) go(1); };
        const play = (q, seed, sec, end) => { Object.assign(S.gfx, GFX_PRESETS[q], { preset: q }); Main.applySettings(); Render._render = () => {}; Main.quitToMenu(); Main.startRun('classic', { instant: true, seed }); Main.autopilot = true; for (let i = 0; i < sec * 60 && Main.state === 'playing'; i++) go(1); Main.autopilot = false;
          if (end === 'quit') { Main.pause(); Main.endRun('quit'); } else { const steer = Input.steer; if (end === 'fall') Input.steer = () => 1; over(); Input.steer = steer; } Render._render = draw; };
        // the screen's picture of one and the same moment (all: with the far towers that would come in one after the other)
        const grab = (all) => { if (all) Render._midFresh = true; const g = Render.renderer.getContext(), st = Main.run.st, fall = st.cause === 'fall', w = g.drawingBufferWidth, h = g.drawingBufferHeight, px = new Uint8Array(w * h * 4); for (let i = 0; i < 2; i++) frame.call(Render, st, { dt: 0, time: 5, trackT: st.t + (Main.deadClock || 0), dead: !st.alive, hideBall: !st.alive && !fall, showDead: fall }); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return px; };
        const same = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
        // the moment that is drawn, and where the ghost (recorded on its own) was at that time; a run that was ended is drawn at its end
        const card = () => { const run = Main.run, st = run.st, G = run.ghostRec, a = grab(true); seen.length = 0; const broken = st.hitObs ? st.hitObs.broken : null;
          Render.frame = (s2, view, d) => { const g = [0, 0, 0]; Ghost.at({ pts: G.pts, n: G.pts.length / 3, endT: G.endT }, s2.t, g); seen.push({ back: +(st.t - s2.t).toFixed(2), off: st.alive ? Math.abs(st.s - s2.s) : Math.max(Math.abs(g[0] - s2.s), Math.abs(g[1] - s2.x), Math.abs(g[2] - s2.h)), h: s2.h, ground: s2.grounded, alive: s2.alive, whole: st.hitObs ? !st.hitObs.broken : null, beside: !!d }); return frame.call(Render, s2, view, d); };
          // while it is drawn: nothing that flies about after the crash, and a trail without a jump in it
          const inIt = {}; Render._render = (o) => { if (o) { const R = Render.R; inIt.debris = [Render.P.points, Render.F.mesh, Render.streaks.mesh, ...Render.rings.map((q) => q.mesh)].filter((q) => q.visible).length; inIt.trail = R.n; inIt.jump = 0; for (let i = 1; i < R.n; i++) inIt.jump = Math.max(inIt.jump, Math.hypot(...[0, 1, 2].map((q) => R.pts[i * 3 + q] - R.pts[i * 3 - 3 + q]))); } return draw.call(Render, o); };
          try { cards.length = 0; UI.shareCard(run, Main.lastSummary); } finally { Render.frame = frame; Render._render = draw; } const b = grab();
          return { cause: st.cause, frames: seen.length, ...seen[0], ...inIt, after: st.hitObs ? st.hitObs.broken === broken : null, changed: same(a, b), cards: cards.length }; };
        play('low', 'CARD', 12, 'crash'); out.first = card();
        play('high', 'S2', 20, 'crash'); out.high = card();
        // the sphere is there, right of the middle, and its trail behind it
        const T = Main.theme, was = { ...T.colors }, prot = S.access.contrastProtect; S.access.contrastProtect = false; Object.assign(T.colors, { ballPrimary: '#00ff00', ballSecondary: '#00ff00', ballOutline: '#00ff00', ballGrid: '#00ff00', ballGlow: '#00ff00' }); Main.refreshColors();
        const pic = Render.moment(Main.run, 1200, 630), g = pic.getContext('2d'), green = (x, y) => { const d = g.getImageData(x - 20, y - 20, 40, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 1.4 * d[i] && d[i + 1] > 1.4 * d[i + 2]) n++; return Math.round(n / 16); }; out.sphere = [pic.width, pic.height, green(840, 300), green(360, 300)];
        T.colors = was; S.access.contrastProtect = prot; Main.refreshColors();
        // a replay was watched in between: the course was built anew for it, and the card is the same as before
        Replay.open(Main.run, Main.lastSummary); Replay.on.still = false; Replay.on.to = 300; go(20); UI.back(); go(2); out.watched = card(); out.same = out.watched.back === out.high.back && out.watched.off === out.high.off && Main.state === 'over';
        // a roof between the camera and the sphere is left out, and lightning: the one lay over the picture like a net
        play('medium', 'CARD', 12, 'fall'); Render._flash = 0.8; const inFrame = []; Render._render = (o) => { if (o) inFrame.push(Render.photoThin, Render.SKU.flash.value, Render.fadeA); return draw.call(Render, o); }; Render.moment(Main.run, 1200, 630); Render._render = draw; out.clear = [...inFrame, Render._flash, Render.photoThin]; Render._flash = 0;
        out.fall = card(); out.fall.end = Main.run.st.h; play('medium', 'S3', 9, 'quit'); out.quit = card();
        // after a revive: nothing from before the crash
        Main.canOffer = () => true; Main.offerRevive = window.__offerRevive; Save.data.wallet.shards = 1000; Save.write(); Render._render = () => {}; Main.quitToMenu(); Main.startRun('classic', { instant: true, seed: 'S2' }); Main.autopilot = true; go(600); Main.autopilot = false; for (let i = 0; i < 6000 && Main.state !== 'revive'; i++) go(1); const t0 = Main.run.st.t; out.revived = [Main.state, await Main.revive('shards'), Main.state]; Main.canOffer = () => false; for (let i = 0; i < 600 && Main.state !== 'playing'; i++) go(1); go(12); Main.pause(); Main.endRun('quit'); Render._render = draw;
        out.revive = card(); out.revive.since = Main.run.st.t - out.revive.back >= t0 - 0.02;
        // nothing to draw with: a card all the same
        const tail = Main.run.tail; Main.run.tail = null; cards.length = 0; UI.shareCard(Main.run, Main.lastSummary); Main.run.tail = tail; Render.lost = true; UI.shareCard(Main.run, Main.lastSummary); Render.lost = false; const size = await Promise.all(cards.map((u) => new Promise((f) => { const i = new Image(); i.onload = () => f(i.naturalWidth + 'x' + i.naturalHeight); i.src = u; }))); out.without = size;
        out.errors = Log.errors.slice(-2); return out; });
      const j = JSON.stringify(r); for (const k of ['first', 'high', 'watched', 'fall', 'quit', 'revive']) { const x = r[k]; ok(x.frames === 1 && x.beside && x.alive && x.cards === 1 && x.off < 0.4, k + ': the moment: ' + j); ok(x.changed === 0, k + ': the screen changed: ' + j); ok(x.debris === 0 && x.trail > 5 && x.jump < 4, k + ': what is in the picture: ' + j); }
      ok(r.high.cause === 'crash' && r.high.whole === true && r.high.after === true && r.high.back >= 0.44 && r.high.back <= 0.47, 'before the crash: ' + j); ok(r.fall.cause === 'fall' && r.fall.ground && r.fall.h > r.fall.end + 2, 'before the fall: ' + j); ok(r.quit.back <= 0.01 && r.revive.back <= 0.01 && r.revived.join() === 'revive,true,countdown' && r.revive.since, 'a run that was ended: ' + j);
      ok(r.sphere[0] === 1200 && r.sphere[1] === 630 && r.sphere[2] > 80 && r.sphere[3] < 5, 'the sphere: ' + j); ok(r.same, 'after a replay: ' + j); ok(r.clear.join() === '1,0,1,0.8,0.92', 'a roof in the way, lightning: ' + j); ok(r.without.join() === '1200x630,1200x630', 'without a picture: ' + j); ok(!r.errors.length && !perr.length, perr.join(' | ') + j);
    } finally { await m.close(); }
  });

  // light themes: the score in the accent colour had a contrast of 1.9 against the panel
  await t('2.3.1 every text on the card of Share results can be read, in every theme', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message));
    try {
      await p.goto(url); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        const S = Save.data.settings, draw = Render._render, FT = CanvasRenderingContext2D.prototype.fillText, FD = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font'), low = []; S.tutorialDone = true; Object.assign(S.gfx, GFX_PRESETS.low, { preset: 'low' }); Main.applySettings(); Main.autoPause = () => {}; UI.toast = () => {}; Main.canOffer = () => false; Main.loop = () => {}; window.copyText = async () => true; UI.give = () => {}; Render._render = () => {};
        Main.startRun('classic', { instant: true, seed: 'CON' }); Main.autopilot = true; for (let i = 0; i < 840 && Main.state === 'playing'; i++) Main.update(1 / 60); Main.autopilot = false; for (let i = 0; i < 6000 && Main.state !== 'over'; i++) Main.update(1 / 60); Render._render = draw;
        const lum = (q) => q.reduce((n, v, i) => { v /= 255; return n + [0.2126, 0.7152, 0.0722][i] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0), themes = PRESETS.filter((P, i) => i % 10 === 0 || Color.contrast(P.colors.menuAccent, P.colors.panel) < 4.6 || /sea-glass|tropical-sunset/.test(P.id)); let n = 0;
        // (in the typeface of this machine and in a wide one: its lines reach further over the picture. One run failed on CI only)
        for (const P of themes) for (const face of ['system-ui, sans-serif', '"DejaVu Sans", Verdana, sans-serif']) { Main.setTheme(P, false); const lines = []; let g = null; Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', { configurable: true, get: FD.get, set(v) { FD.set.call(this, v.replace('system-ui, sans-serif', face)); } }); CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { g = this; lines.push([String(t), x, y, this.measureText(t).width, +/(\d+)px/.exec(this.font)[1], this.fillStyle, this.globalAlpha]); };
          try { UI.shareCard(Main.run, Main.lastSummary); } finally { CanvasRenderingContext2D.prototype.fillText = FT; Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', FD); }
          for (const [t, x, y, w, px, color, a] of lines) { n++; const im = g.getImageData(Math.floor(x), Math.floor(y - px * 0.72), Math.ceil(w), Math.ceil(px * 0.72)).data, C = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)), k = []; for (let i = 0; i < im.length; i += 16) { const bg = [im[i], im[i + 1], im[i + 2]], A = lum(C.map((v, q) => v * a + bg[q] * (1 - a))), B = lum(bg); k.push((Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05)); } k.sort((q, z) => q - z);
            const c = k[Math.floor(k.length * 0.05)]; if (c < (px >= 28 ? 4 : 4.5)) low.push(P.id + ' "' + t + '" ' + c.toFixed(1)); } }
        return { themes: themes.length, n, low }; });
      ok(r.themes >= 12 && r.n >= r.themes * 22, 'looked at: ' + JSON.stringify(r)); ok(!r.low.length, 'hard to read: ' + r.low.join(', ')); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); }
  });

  // ---- 2.3.1: what the two audits of 2.3.0 found -------------------------------------------------------------------------
  // a page of its own with the menu up and nothing drawn; an error in it fails the test. (Beside the options of a context: `at` another address, `lend` a script that runs before the page's)
  const PHONE = { viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1280, height: 720 } };
  const own = async ({ at = url, lend: before, ...o }, q, fn) => { const m = await browser.newContext(o), p = await m.newPage(), perr = []; p.on('pageerror', (e) => perr.push(e.message)); if (before) await m.addInitScript(before);
    try {
      await p.goto(at + q); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 60000 });
      await p.addStyleTag({ content: '.screen { animation: none !important; }' }); // (a new screen slides in for 0.22 s: what is measured in that time stands elsewhere on a slow machine)
      await p.evaluate(() => { const S = Save.data.settings; S.tutorialDone = true; window.__frame = Render.frame; Render.frame = () => {}; Main.autoPause = () => {}; Main.canOffer = () => false; Online.req = async () => ({ status: 0, data: null });
        window.said = []; UI.toast = (text, head) => said.push([head, text].filter(Boolean).join(': ')); window.nap = (ms) => new Promise((f) => setTimeout(f, ms)); window.copyText = async () => true;
        window.press = (t, s = '#ui') => { const b = [...document.querySelectorAll(s + ' button')].find((x) => x.offsetParent !== null && x.textContent.trim().startsWith(t)); if (!b) throw new Error('no button "' + t + '"'); b.click(); return b; };
        window.list = () => document.querySelector('#ui .wide > .body'); window.inView = (e) => { const q = e.getBoundingClientRect(), b = (e.closest('.wide > .body, .studio .side .body') || document.documentElement).getBoundingClientRect(); return q.height > 0 && q.top >= Math.max(0, b.top) - 1 && q.bottom <= Math.min(innerHeight, b.bottom) + 1; };
        window.run = (mode, o, n = 60) => { Main.startRun(mode, Object.assign({ instant: true, seed: 'AUDIT' }, o)); for (let i = 0; i < n; i++) Main.update(1 / 60); return Main.run; }; });
      await fn(p, m); ok(!perr.length, perr.join(' | '));
    } finally { await m.close(); } };

  // Up to 2.5.0: what How to play is opened for stood in its smallest and palest letters, the price of a revive was torn from its sign, the HEX field ended
  // 40 px before the square below it, and somebody new who filled in the form that was open was told "Wrong username or password." and no more
  await t('2.5.1 How to play on a phone shows the gestures one by one in full letters; a price stays in one piece; the HEX field is as wide as the square; a refused sign-in says where an account is made', () => own(PHONE, '?online=local', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, R = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.right].map(Math.round).join(); }, look = () => { UI.show('howto'); const u = document.querySelector('#ui .race-help'), P = [...document.querySelectorAll('#ui p')]; return { gestures: u ? [...u.children].map((e) => e.textContent) : [], full: !!u && [...u.children].every((e) => parseFloat(getComputedStyle(e).fontSize) === parseFloat(getComputedStyle(P[0]).fontSize) && getComputedStyle(e).opacity === '1' && e.querySelector('svg path').getAttribute('d').length > 10), small: P.find((e) => /Gamepad/.test(e.textContent)).textContent, prices: (P.map((e) => e.textContent).join(' ').match(/◆[^)]*/g) || []).join(' | ') }; };
      out.phone = look(); Save.data.settings.controls.fastFall = false; Save.data.settings.controls.manualJump = false; out.less = look().gestures; Save.data.settings.controls.fastFall = Save.data.settings.controls.manualJump = true; const only = UI.touchOnly; UI.touchOnly = () => false; out.keys = look(); UI.touchOnly = only;
      UI.show('menu'); Studio.tab = 'colors'; Studio.cat = 'player'; UI.show('studio'); await nap(80); document.querySelector('.sw').click(); await nap(80); out.hex = ['[data-role=hex]', '.sv', '.hue'].map((s) => R(document.querySelector('.picker ' + s)));
      const say = async (tab, answer) => { Online.req = async () => answer; UI.show('account', { tab }); await nap(40); for (const i of ['user', 'pass', 'pass2']) { const e = document.querySelector('#acct-' + i); if (e) e.value = i === 'user' ? 'Somebody' : 'a password'; } document.querySelector('#acct-submit').click(); await nap(80); return document.querySelector('#ui .acct-form .online-msg').textContent; };
      out.wrong = await say('signin', { status: 400, data: {} }); out.busy = await say('signin', { status: 429, data: {} }); out.taken = await say('create', { status: 409, data: {} }); return out; }), j = JSON.stringify(r);
    ok(r.phone.gestures.join() === 'Slide a finger anywhere to steer,Swipe up to jump,Swipe down in the air to fast-fall' && r.phone.full && r.phone.small === 'Gamepad: stick or D-pad to steer, A or D-pad up to jump.', 'on a phone: ' + j); ok(r.less.join() === 'Slide a finger anywhere to steer', 'with jump and fast fall switched off: ' + j);
    ok(!r.keys.gestures.length && /^Touch: Slide a finger anywhere to steer • Swipe up to jump • .*fast-fall\. Gamepad: stick/.test(r.keys.small), 'on a computer: ' + j); ok(/^◆\u00a0\d+ \| ◆\u00a0\d+\u00a0\/\u00a0\d+\u00a0\/\u00a0\d+$/.test(r.phone.prices), 'the prices: ' + JSON.stringify(r.phone.prices)); ok(new Set(r.hex).size === 1, 'the HEX field, the square and the hue: ' + j);
    ok(r.wrong === 'Wrong username or password. No account yet? Choose Create account above.' && !/No account yet/.test(r.busy + r.taken) && r.busy.length > 10 && r.taken.length > 10, 'the answers: ' + j);
  }));

  // On a phone "Create account" with a mistake in the form seemed to do nothing: the answer stood below the edge
  await t('2.3.1 an answer stands where it can be seen: the account form; Copy seed link says it on the button and moves nothing', () => own(PHONE, '?online=local', async (p) => {
    const r = await p.evaluate(async () => { const out = {};
      for (const tab of ['create', 'signin']) { UI.show('account', { tab }); await nap(60); const b = [...document.querySelectorAll('#ui .acct-form .btn.primary')].pop(); b.click(); await nap(60); const m = document.querySelector('#ui .acct-form .online-msg'); out[tab] = [m.textContent.length > 10, inView(m), m.classList.contains('bad')]; }
      run('classic'); Main.endRun('crash'); await nap(900); const all = () => [...document.querySelectorAll('#ui button')].map((b) => { const q = b.getBoundingClientRect(); return [q.left, q.top, q.width]; }).flat(), same = () => { const now = all(); return now.length === was.length && now.every((v, i) => Math.abs(v - was[i]) < 0.1); }, b = document.getElementById('res-seed'), name = b.textContent, was = all(); // (a tenth of a pixel: rounding it hid a move of nearly one, or showed one that was none)
      said.length = 0; b.click(); await nap(60); out.seed = [name, b.textContent, same(), said.length]; b.click(); await nap(60); out.twice = b.textContent; await nap(2100); out.after = [b.textContent, same()];
      // (at other letter widths too: on CI's typeface the answer made the button wider by most of a pixel)
      out.moved = [0.01, 0.03, 0.05, 0.07].map((ls) => { b.style.letterSpacing = ls + 'px'; const a = all(); UI.said(b, 'Link copied'); const z = all(); clearTimeout(b._back); b.textContent = b._was; b.style.minWidth = ''; b._was = null; return Math.round(Math.max(...a.map((v, i) => Math.abs(v - z[i]))) * 10) / 10; }); return out; }), j = JSON.stringify(r);
    ok(r.create.join() === 'true,true,true' && r.signin.join() === 'true,true,true', 'the account form: ' + j); ok(r.seed.join() === 'Copy seed link,Link copied,true,0' && r.twice === 'Link copied' && r.after.join() === 'Copy seed link,true' && r.moved.join() === '0,0,0,0', 'the seed link: ' + j);
  }));

  // There is one working copy of unsaved colours: the first change to another built-in theme wrote over it
  await t('2.3.1 colours of one\'s own are not lost by changing another theme, and stand under Your themes until they are saved', () => own(DESK, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, T = Save.data.theme, sky = (t) => t && t.colors.sky, kept = () => said.filter((s) => /^Your earlier colours/.test(s)).length;
      const edit = (id, ...hex) => { Main.setTheme(PRESET_BY_ID[id]); UI.show('studio'); for (const h of hex) { Studio.select({ kind: 'color', key: 'sky' }); Studio.record(); Studio.set(h); Studio.commit(); Studio.flushPending(); } Studio.close(); };
      const card = () => document.querySelector('#ui [data-own=draft]'), on = (t) => [...card().querySelectorAll('button')].find((b) => b.textContent === t).click();
      edit('prism', '#123456'); out.first = [sky(T.draft), T.custom.length, kept()];
      Main.setTheme(PRESET_BY_ID['toxic-green']); UI.show('themes'); out.card = [!!card(), !!card() && /Not saved yet/.test(card().textContent)]; on('Apply'); out.apply = [Main.theme.id, sky(Main.theme)];
      edit('toxic-green', '#654321', '#765432'); out.second = [sky(T.draft), T.custom.map(sky).join(), kept()]; // (two changes, one theme kept)
      edit('prism', '#123456'); out.third = [sky(T.draft), T.custom.map(sky).join(), kept()]; // (the green one is kept, the first is there already)
      UI.prompt = async () => 'Mine'; UI.show('themes'); on('Save…'); await nap(50); out.saved = [T.draft, T.custom[T.custom.length - 1].name, sky(T.custom[T.custom.length - 1]), Main.theme.name, !!card()];
      edit('blood-moon', '#112233'); UI.confirm = async () => true; UI.show('themes'); on('Discard'); await nap(50); out.discard = [T.draft, Main.theme.id, !!card(), T.custom.length]; return out; }), j = JSON.stringify(r);
    ok(r.first.join() === '#123456,0,0' && r.card.join() === 'true,true' && r.apply.join() === 'draft,#123456', 'kept and shown: ' + j); ok(r.second.join() === '#765432,#123456,1' && r.third.join() === '#123456,#123456,#765432,2', 'another theme changed: ' + j);
    ok(r.saved.join() === ',Mine,#123456,Mine,false' && r.discard.join() === ',blood-moon,false,3', 'saved, discarded: ' + j);
  }));

  // The cards said "Ranked" with the ranked record while the switch in the main menu was on Unranked
  await t('2.3.1 Game modes shows what Play would start: the tag, the record and what does not count follow the switch; Race starts the kind of run the record is of', () => own(DESK, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, D = Save.data, S = D.settings, rec = (best, seed) => ({ best, dist: 900, time: 40, date: Date.now(), seed });
      Object.assign(D.records, { classic: rec(5000, 'AAAA'), 'u-classic': rec(700, 'BBBB'), 'u-timetrial-90': rec(800, 'CCCC'), daily: rec(3, 'DDDD') });
      const look = (u) => { S.unranked = u; UI.show('modes'); const c = [...document.querySelectorAll('.modes-grid > .card')].find((x) => x.querySelector('h3').textContent === 'Classic'); return [c.querySelector('.tag').textContent, /5,000/.test(c.textContent), /\b700\b/.test(c.textContent), document.querySelectorAll('#ui .rank-note').length].join(); };
      out.ranked = look(false); out.unranked = look(true); S.unranked = false; const row = (t) => [...document.querySelectorAll('#ui tbody tr')].find((x) => x.textContent.startsWith(t)), race = (t) => { const b = row(t).querySelector('button'); said.length = 0; b.click(); const q = Main.run; const a = [q.mode, q.timeLimit || 0, !!q.unranked, q.seed, S.unranked, said.length].join(); Main.quitToMenu(); return a; };
      UI.show('stats'); out.tt = race('Time Trial 90s'); UI.show('stats'); out.classic = race('Classic4'.slice(0, 7)); UI.show('stats'); out.daily = !!row('Daily').querySelector('button');
      D.boards['u-classic'] = [{ score: 700, dist: 900, time: 40, speed: 200, date: Date.now(), seed: 'BBBB' }]; UI.show('boards', { unr: true }); document.querySelector('#ui tbody button').click(); out.board = [Main.run.mode, !!Main.run.unranked, Main.run.seed].join(); return out; }), j = JSON.stringify(r);
    ok(r.ranked === 'Ranked,true,false,0' && r.unranked === 'Unranked,false,true,2', 'the cards: ' + j); ok(r.tt === 'timetrial,90,true,CCCC,true,1' && r.classic === 'classic,0,false,AAAA,false,1' && r.board === 'classic,true,BBBB' && !r.daily, 'race: ' + j);
  }));

  // A theme applied, a duration chosen, a theme renamed: each time the list jumped to its top and the open sections closed
  await t('2.3.1 a choice in a list leaves the list, its open sections and the focus where they are', () => own(DESK, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {};
      UI.show('themes'); await nap(60); out.focus = document.activeElement.classList.contains('sel'); const cards = () => [...document.querySelectorAll('#ui .theme-card')], c = cards()[34], id = c.getAttribute('aria-label'); list().scrollTop += c.getBoundingClientRect().top - list().getBoundingClientRect().top - 90; const at = list().scrollTop; c.focus(); c.click(); await nap(60);
      out.theme = [at > 300, Math.abs(list().scrollTop - at) < 2, document.activeElement === cards()[34], cards()[34].classList.contains('sel')]; UI.show('themes'); await nap(60); out.chosen = [document.activeElement.getAttribute('aria-label') === id, inView(document.activeElement)];
      UI.show('modes'); await nap(60); const D = () => [...document.querySelectorAll('#ui details')], b = () => [...document.querySelectorAll('#ui .seg .btn')].find((x) => x.textContent === '90 s'); D()[0].open = true; list().scrollTop += b().getBoundingClientRect().top - list().getBoundingClientRect().top - 60; const y = list().scrollTop; b().focus(); b().click(); await nap(60);
      out.modes = [y > 20, Math.abs(list().scrollTop - y) < 2, D()[0].open, D().filter((d) => d.open).length, document.activeElement === b(), Save.data.settings.timeTrial, b().classList.contains('on')];
      Save.data.theme.custom = Array.from({ length: 12 }, (_, i) => Object.assign(deepClone(PRESETS[i]), { id: 'custom-' + i, name: 'Own ' + i, builtIn: false })); UI.show('themes'); await nap(60); const own9 = (t) => [...document.querySelector('#ui [data-own=custom-9]').querySelectorAll('button')].find((x) => x.textContent === t); list().scrollTop += own9('Rename').getBoundingClientRect().top - list().getBoundingClientRect().top - 200; const z = list().scrollTop;
      own9('Rename').focus(); own9('Rename').click(); await nap(50); UI.modal.querySelector('input').value = 'Renamed'; UI.modal.querySelector('.btn.primary').click(); await nap(80); /* (the list is built again behind the dialog's answer, which takes longer on a busy machine) */ for (let i = 0; i < 60 && document.activeElement !== own9('Rename'); i++) await nap(50); out.renamed = [Save.data.theme.custom[9].name, z > 500, Math.abs(list().scrollTop - z) < 2, document.activeElement === own9('Rename')];
      document.activeElement.blur(); own9('Duplicate').click(); await nap(80); out.nofocus = Math.abs(list().scrollTop - z) < 2; /* (Safari gives a clicked button no focus) */ own9('Delete').focus(); own9('Delete').click(); await nap(50); UI.modal.querySelector('.btn.danger').click(); await nap(80); out.deleted = [Save.data.theme.custom.length, Math.abs(list().scrollTop - z) < 2]; return out; }), j = JSON.stringify(r);
    ok(r.focus && r.theme.join() === 'true,true,true,true' && r.chosen.join() === 'true,true', 'Themes: ' + j); ok(r.modes.join() === 'true,true,true,1,true,90,true', 'Game modes: ' + j); ok(r.renamed.join() === 'Renamed,true,true,true' && r.nofocus && r.deleted.join() === '12,true', 'after a dialog: ' + j);
  }));

  // A finger that scrolls Settings and begins on a slider moved it: the sound off, the picture coarse, without a word
  await t('2.3.1 scrolling with a finger that begins on a slider leaves the slider as it was; a finger along it still moves it', () => own(PHONE, '', async (p, m) => {
    const cdp = await m.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 0 }] });
    const at = await p.evaluate(async () => { UI.show('settings', { tab: 'graphics' }); await nap(80); const s = [...document.querySelectorAll('#ui input[type=range]')][1]; list().scrollTop += s.getBoundingClientRect().top - list().getBoundingClientRect().top - 260; await nap(60); window.S1 = s; window.mark = () => document.querySelector('#gfx-preset .btn.on').textContent; window.before = [s.value, JSON.stringify(Save.data.settings.gfx), mark()]; const q = s.getBoundingClientRect(); return { x: q.left, y: q.top + q.height / 2, w: q.width, v: (s.value - s.min) / (s.max - s.min), top: list().scrollTop }; });
    const x = at.x + at.w * (at.v < 0.5 ? 0.9 : 0.1); await touch('touchStart', x, at.y); for (let i = 1; i <= 12; i++) { await touch('touchMove', x + i % 2, at.y - i * 14); await p.waitForTimeout(16); } await touch('touchEnd'); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const q = S1.getBoundingClientRect(); return { top: list().scrollTop, same: S1.value === before[0] && JSON.stringify(Save.data.settings.gfx) === before[1] && mark() === before[2], value: S1.value, was: before[0], x: q.left, y: q.top + q.height / 2 }; }); ok(r.top > at.top + 60, 'the list was scrolled: ' + JSON.stringify([at, r])); ok(r.same, 'the slider: ' + JSON.stringify(r));
    const mid = r.x + at.w * at.v; await touch('touchStart', mid, r.y); for (let i = 1; i <= 8; i++) { await touch('touchMove', mid + (at.v < 0.5 ? 1 : -1) * i * at.w * 0.05, r.y); await p.waitForTimeout(16); } await touch('touchEnd'); await p.waitForTimeout(150); const v = await p.evaluate(() => S1.value); ok(v !== r.was, 'a finger along it: ' + v + ' from ' + r.was);
    // (the starting speed pushes the maximum speed up: both go back)
    const two = await p.evaluate(async () => { Object.assign(Save.data.settings.custom, { startSpeed: 20, maxSpeed: 25 }); UI.show('modes'); await nap(80); const d = [...document.querySelectorAll('#ui details')].find((x) => x.querySelector('summary').textContent === 'Custom rules'); d.open = true; await nap(40); window.pair = [...d.querySelectorAll('input[type=range]')].slice(0, 2); const f = pair[0]; list().scrollTop += f.getBoundingClientRect().top - list().getBoundingClientRect().top - 260; await nap(60); const q = f.getBoundingClientRect(); return { x: q.left + q.width * 0.85, y: q.top + q.height / 2, top: list().scrollTop }; });
    await p.waitForTimeout(600); await touch('touchStart', two.x, two.y); for (let i = 1; i <= 12; i++) { await touch('touchMove', two.x + i % 2, two.y - i * 14); await p.waitForTimeout(16); } await touch('touchEnd'); await p.waitForTimeout(300);
    const s2 = await p.evaluate(() => ({ top: list().scrollTop, shown: pair.map((x) => x.value), kept: [Save.data.settings.custom.startSpeed, Save.data.settings.custom.maxSpeed] })); ok(s2.top > two.top + 60 && s2.shown.join() === '20,25' && s2.kept.join() === '20,25', 'two sliders: ' + JSON.stringify([two, s2]));
  }));

  // The system's Back in a screen of the main menu left the game
  await t('2.3.1 Back of the system leads from a screen of the menu to the menu, and only from there out of the game', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, g = () => !!(history.state && history.state.pdRun), back = async () => { history.back(); await nap(160); }, now = () => [UI.current, g(), !!UI.modal].join();
      out.start = now(); for (const s of ['boards', 'settings', 'themes']) { UI.show(s); await nap(20); out[s] = now(); await back(); out[s + 'Back'] = now(); }
      UI.show('modes'); UI.show('stats'); await back(); out.two = now(); UI.show('boards'); await nap(20); UI.back(); await nap(160); out.button = now();
      UI.show('settings', { tab: 'data' }); UI.confirm('Sure?', 'Yes'); await nap(20); out.question = now(); await back(); out.answered = now(); await back(); out.menu = now();
      UI.show('boards'); await nap(20); UI.back(); UI.show('stats'); await nap(200); out.quick = now(); await back(); out.quickBack = now(); // (the next screen is open before the browser has gone back)
      UI.show('modes'); await nap(20); press('Play Classic'); await nap(60); out.run = [Main.state === 'menu', g()].join(); Main.quitToMenu(); await nap(160); out.end = now(); return out; }), j = JSON.stringify(r), menu = 'menu,false,false';
    ok([r.start, r.boardsBack, r.settingsBack, r.themesBack, r.two, r.button, r.menu, r.quickBack, r.end].every((x) => x === menu), 'the menu: ' + j); ok(r.boards === 'boards,true,false' && r.settings === 'settings,true,false' && r.themes === 'themes,true,false' && r.quick === 'stats,true,false', 'the screens: ' + j);
    ok(r.question === 'settings,true,true' && r.answered === 'settings,true,false' && r.run === 'false,true', 'a question, a run: ' + j);
  }));

  // Resume let a phone's player go on at over 200 km/h at once, with the thumb still on the button
  await t('2.3.1 after a pause a phone counts 3-2-1 before the run goes on, with its three tones, and the camera and the trail as they were; with keys it goes on at once', async () => {
    const go = () => { const tones = [], play = Sound.play; Sound.play = (k, ...a) => { tones.push(k); return play.call(Sound, k, ...a); }; Render._render = () => {}; Render.frame = window.__frame; const far = () => { const st = Main.run.st, w = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]), c = Render.camPos; return Math.hypot(c[0] - w[0], c[1] - w[1], c[2] - w[2]); }; const tail = () => { const R = Render.R; let d = 0; for (let i = 3; i < R.n * 3; i++) d += Math.abs(R.pts[i] - R.pts[i - 3]); return d; }; let near = 99, d0 = 0, t1 = 0, short = 99;
      const q = run('classic', { seed: 'RESUME' }, 240), t0 = q.time, n0 = q.rec.inputs.length; d0 = far(); t1 = tail(); tones.length = 0; Main.pause(); Main.update(1 / 60); Main.resume(); const first = Main.state; let n = 0; while (Main.state === 'countdown' && n < 600) { if (n === 20) { Main.pause(); Main.update(1 / 60); Main.resume(); } /* (a second pause in the middle of it) */ Main.update(1 / 60); n++; near = Math.min(near, far() / d0); short = Math.min(short, tail() / t1); } Sound.play = play; return { tones: tones.filter((k) => k === 'count' || k === 'go').join(), near: +near.toFixed(3), trail: [+t1.toFixed(1), +short.toFixed(3)], first, held: n, moved: +(q.time - t0).toFixed(2), then: Main.state, inputs: q.rec.inputs.length - n0, count: !!document.querySelector('#ui .count') || n > 0 }; };
    let a = null, b = null; await own(PHONE, '', async (p) => { a = await p.evaluate(go); }); await own(DESK, '', async (p) => { b = await p.evaluate(go); }); const j = JSON.stringify([a, b]);
    ok(a.first === 'countdown' && a.held > 70 && a.held < 300 && a.moved < 0.06 && a.then === 'playing', 'the phone: ' + j); ok(b.first === 'playing' && b.held === 0, 'the computer: ' + j); ok(a.tones === 'count,count,count,count,go' && b.tones === '', 'the tones: ' + j); ok(a.near > 0.97, 'the camera ran up to the sphere: ' + j); ok(a.trail[0] > 5 && a.trail[1] > 0.95, 'the trail shrank: ' + j);
  });

  await t('2.3.1 the line about the ghost says where the player is; a row of shards counts up on one line; a low screen has two lines at most', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(() => { const out = {}, q = run('classic', { seed: 'GHOSTLINE' }, 120), H = UI._hud, line = (d) => { q.ghost = { pts: new Float32Array(9), n: 3, score: 1, dist: 1, endT: null }; Render.ghost = [q.st.s + d, 0, 0]; UI.updateHud(q, 60); return H.left.textContent; };
      out.behind = line(12); out.ahead = line(-19); out.level = line(0); q.ghost = null; UI.clearPops(); const P = H.pops, all = () => [...P.children].map((e) => e.textContent).join('|');
      for (let i = 1; i <= 5; i++) UI.pop(i > 1 ? `Shard ×${i} +25` : 'Shard +25', false, 'shard'); out.shards = all(); UI.pop('Near miss +63'); UI.pop('Shard ×6 +25', false, 'shard'); out.place = all(); const e = P.children[0]; UI.pop('Perfect landing +169'); const last = P.lastChild; out.lines = Math.round(last.getBoundingClientRect().height / parseFloat(getComputedStyle(last).fontSize) * 10) / 10;
      for (let i = 0; i < 6; i++) UI.pop('Line ' + i); out.high = P.children.length; Render.H = 390; for (let i = 0; i < 6; i++) UI.pop('Line ' + i); out.low = P.children.length; return out; }), j = JSON.stringify(r);
    ok(/^12 m behind ghost/.test(r.behind) && /^19 m ahead of ghost/.test(r.ahead) && /^Level with ghost/.test(r.level), 'the ghost: ' + j); ok(r.shards === 'Shard ×5 +25' && r.place === 'Shard ×6 +25|Near miss +63' && r.high === 4 && r.low === 2, 'pop-ups: ' + j); ok(r.lines < 2, 'on one line: ' + j);
  }));

  // Pop-ups, "Best", the timer and the 3-2-1 were drawn in the theme's accent, in 14 of the 50 themes nearly the colour of the sky; the
  // speed and the combo lay on a course of the same colour; notes in gold and answers in light red on the light panels
  await t('2.3.1 every text over the sky, on the course and on the panels can be read in all 50 themes, and buttons in own colours', () => own(PHONE, '?online=local', async (p) => {
    const r = await p.evaluate(() => { const low = [], own = { hud: 0, speedo: 0 }, hex = (s) => { const m = s.match(/[\d.]+/g).map(Number), k = /srgb/.test(s) ? 255 : 1; return '#' + m.slice(0, 3).map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join(''); }, col = (e) => hex(getComputedStyle(e).color), K = Color.contrast, H = UI._hud;
      const q = run('timetrial', { seed: 'READ' }, 60); UI.clearPops(); UI.pop('Near miss +63'); q.combo = 5; q.mult = 2; q.comboT = 3; UI.updateHud(q, 60); const pop = H.pops.lastChild, box = document.createElement('div'); box.className = 'panel'; box.innerHTML = '<p class="small rank-note">a</p><p class="online-msg bad">b</p>'; UI.root.append(box); let n = 0; const pale = [], tiles = document.createElement('div'); tiles.className = 'panel'; tiles.innerHTML = '<div class="stat"></div><div class="kv"><div></div></div><div class="card"></div><div class="ach"></div><div class="sw"></div><div class="acct-chip"></div><div class="res-online"></div><div class="picker"></div><div class="res-stat"></div>'; UI.root.append(tiles);
      const dark = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number); return m.length > 3 ? m[3] : 1; }, grounds = () => [...tiles.querySelectorAll('div:not(.kv)')].map(dark);
      for (const t of PRESETS) { Main.setTheme(t, false); const c = t.colors, mid = Color.mix(c.sky, c.horizon, 0.5), cyc = (k) => t.rainbow && t.rainbow.keys.includes(k), note = (k, v, min) => { n++; if (v < min) low.push(`${t.id} ${k} ${v.toFixed(1)}`); };
        for (const [k, e] of [['pop-up', pop], ['best', H.pb], ['timer', H.timer]]) { const x = col(e); if (x !== hex(getComputedStyle(H.score).color) && !cyc('hudAccent')) note(k, Math.min(K(x, c.horizon), K(x, mid)), 3.2); if (k === 'pop-up' && x === c.hudAccent) own.hud++; }
        for (const [k, e, key] of [['speed', H.v, 'speedo'], ['combo', H.combo, 'hudAccent']]) { const x = col(e); if (!cyc(key)) for (const tr of ['trackPrimary', 'trackSecondary', 'boost']) note(k, K(x, Color.mix(c[tr], '#000000', 0.53)), x === '#ffffff' ? 4.2 : 2.6); if (k === 'speed' && x === c.speedo) own.speedo++; }
        for (const e of box.children) note(e.className, K(col(e), c.panel), 4.5);
        if (K(c.text, '#000000') < K(c.text, '#ffffff')) { pale.push(t.id); if (Math.max(...grounds()) > 0.11) low.push(`${t.id}: dirty grey boxes ${grounds()}`); document.documentElement.classList.add('hc'); if (Math.min(...grounds()) < 0.19) low.push(t.id + ': high contrast'); document.documentElement.classList.remove('hc'); } else if (Math.abs(Math.min(...grounds()) - 0.2) > 0.01) low.push(`${t.id}: boxes ${grounds()}`); }
      const w = getComputedStyle(H.speedo).backgroundColor, T = deepClone(PRESETS[0]); T.id = 'custom-x'; T.builtIn = false; box.innerHTML = '<button class="btn">x</button>'; for (const [btn, text] of [['#f5f3ff', '#ffffff'], ['#101010', '#202020'], ['#ffd23b', '#ffffff']]) { T.colors.button = btn; T.colors.text = text; Main.setTheme(T, false); n++; const v = K(col(box.firstChild), btn); if (v < 3) low.push(`a button in ${btn} ${v.toFixed(1)}`); }
      return { n, low, own, ground: w, pale: pale.length }; }), j = JSON.stringify(r);
    ok(r.pale === 10, 'themes with light panels: ' + j); ok(r.n > 450 && !r.low.length, 'hard to read: ' + j); ok(r.own.hud >= 28 && r.own.speedo >= 30, 'the themes keep their colours where these can be read: ' + j); ok(/0\.5/.test(r.ground), 'the dark ground: ' + j);
  }));

  await t('2.3.1 the results, the card and the shared text say how the run was played; the line under the score says nothing twice', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, S = Save.data.settings, texts = [], given = [], FT = CanvasRenderingContext2D.prototype.fillText; Render.moment = () => null; UI.give = (n, u, x) => { given.push(String(x)); }; const line = () => document.getElementById('res-line').textContent.trim(), end = async (score) => { Main.run.bonus = score; Main.endRun('crash'); await nap(40); return line(); };
      S.unranked = true; S.timeTrial = 30; run('timetrial'); Main.run.revives = 1; await end(500); out.tag = document.querySelector('#ui .results .tag').textContent; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { texts.push(String(t)); return FT.call(this, t, ...a); }; try { UI.shareCard(Main.run, Object.assign(Main.lastSummary, { revives: 1 })); } finally { CanvasRenderingContext2D.prototype.fillText = FT; } await nap(30); out.card = texts.join(' | '); out.text = given.join(' ');
      S.unranked = false; run('hardcore'); out.first = await end(9000); run('hardcore'); out.worse = await end(4000); run('hardcore'); out.third = await end(5000); run('daily', { seed: undefined }); out.daily = await end(700); run('custom'); out.custom = await end(700); return out; }), j = JSON.stringify(r), numbers = (s) => s.match(/[\d,]{3,}/g) || [];
    ok(r.tag === 'Time Trial 30s · Unranked', 'the tag: ' + j); ok(/Time Trial 30s · Unranked · 1 revive/.test(r.card), 'the card: ' + j); ok(r.first === 'Your first record for this mode' && r.daily === 'Your first run on today\'s course' && r.custom === 'Your first run with these rules', 'a first run: ' + j);
    ok(/short of your best$/.test(r.worse) && numbers(r.worse).length === 1, 'one number once: ' + j); ok(/short of your best · \+[\d,]+ vs previous run$/.test(r.third), 'two numbers: ' + j);
  }));

  // After a fall the picture behind the results is empty: Screenshot saved just that
  await t('2.3.1 Screenshot on the results is a picture of the run: the sphere in the middle, as large as the screen, and the screen stays as it is', () => own(Object.assign({ deviceScaleFactor: 2 }, PHONE), '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, given = []; Render.frame = window.__frame; UI.give = (n, u) => given.push(u); Save.data.settings.access.contrastProtect = false; Main.loop = () => {}; const T = deepClone(PRESETS[0]); for (const k of ['ballPrimary', 'ballSecondary', 'ballOutline', 'ballGrid', 'ballGlow']) T.colors[k] = '#00ff00'; for (const k of ['jumpFx', 'landFx', 'particles', 'boost', 'trail', 'trail2']) T.colors[k] = '#303030'; Main.setTheme(T, false);
      const draw = Render._render; Render._render = () => {}; run('classic', { seed: 'FALLS' }, 0); Main.autopilot = true; for (let i = 0; i < 900; i++) Main.update(1 / 60); Main.autopilot = false; const steer = Input.steer; Input.steer = () => 1; for (let i = 0; i < 6000 && Main.state !== 'over'; i++) Main.update(1 / 60); Input.steer = steer; Render._render = draw; out.state = [Main.state, Main.run.st.cause];
      const st = Main.run.st, was = [st.s, st.h, st.t, Render.camera.fov, Render.camera.aspect].join(); press('Screenshot'); await nap(50); out.kept = [st.s, st.h, st.t, Render.camera.fov, Render.camera.aspect].join() === was; const im = new Image(); im.src = given[0]; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, sx = 0, sy = 0; for (let y = 0; y < c.height; y += 3) for (let x = 0; x < c.width; x += 3) { const i = (y * c.width + x) * 4; if (d[i + 1] > 1.5 * d[i] && d[i + 1] > 1.5 * d[i + 2] && d[i + 1] > 60) { n++; sx += x; sy += y; } }
      out.size = [im.width / innerWidth, im.height / innerHeight].map((v) => +v.toFixed(2)); out.sphere = [n, +(sx / n / c.width).toFixed(2), +(sy / n / c.height).toFixed(2)]; return out; }), j = JSON.stringify(r);
    ok(r.state.join() === 'over,fall' && r.kept, 'after the fall: ' + j); ok(r.size[0] >= 2 && Math.abs(r.size[0] - r.size[1]) < 0.03, 'as large as the screen: ' + j); ok(r.sphere[0] > 150 && Math.abs(r.sphere[1] - 0.5) < 0.1 && r.sphere[2] > 0.35 && r.sphere[2] < 0.85, 'the sphere: ' + j);
  }));

  // Enter on a link or on a section that opens started a run; a list without buttons could not be scrolled with a gamepad
  await t('2.3.1 keys and gamepad: Enter on a section or a link starts no run, the list of achievements scrolls, a colour chosen leads to its square, a key slot keeps the focus', () => own(DESK, '', async (p) => {
    const st = () => p.evaluate(() => [Main.state, UI.current].join()), out = {};
    await p.evaluate(async () => { UI.show('modes'); await nap(60); document.querySelector('#ui summary').focus(); }); await p.keyboard.press('Enter'); out.summary = [await st(), await p.evaluate(() => document.querySelector('#ui details').open)].join();
    await p.evaluate(async () => { UI.show('credits'); await nap(60); const a = document.createElement('a'); a.href = '#x'; a.textContent = 'link'; a.onclick = (e) => e.preventDefault(); list().append(a); a.focus(); }); await p.keyboard.press('Enter'); out.link = await st();
    Object.assign(out, await p.evaluate(async () => { const o = {}; UI.show('achievements'); await nap(60); const b = [...document.querySelectorAll('#ui .screen button')].pop(); b.focus(); const y0 = list().scrollTop; for (let i = 0; i < 40; i++) UI.padNav(1, 0); /* (more presses than the list is long: it stays at its end) */ o.ach = [list().scrollHeight - list().clientHeight > 200, list().scrollTop > list().scrollHeight - list().clientHeight - 3]; for (let i = 0; i < 40; i++) UI.padNav(-1, 0); o.achTop = list().scrollTop <= y0 + 1;
      Studio.tab = 'colors'; Studio.cat = 'player'; UI.show('studio'); await nap(60); const body = () => document.querySelector('.studio .side .body'), rows = () => [...body().querySelectorAll('[role=button], .crow, .color-row')].filter((e) => e.querySelector('.lockbtn')); o.rows = rows().length; const row = rows().pop(); body().scrollTop = 9999; row.focus(); row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await nap(40); o.hex = [document.activeElement.dataset.role, inView(document.activeElement), body().scrollTop]; const tg = JSON.stringify(Studio.target), other = rows()[0]; const lock = other.querySelector('.lockbtn'), n = Save.data.theme.locks.length; lock.focus(); lock.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); lock.click(); await nap(40); o.lock = [JSON.stringify(Studio.target) === tg, Save.data.theme.locks.length !== n];
      UI.show('settings', { tab: 'controls' }); await nap(60); const slots = () => [...document.querySelectorAll('#ui [aria-label*=" key "]')]; slots()[0].focus(); slots()[0].click(); slots()[2].focus(); slots()[2].click(); o.waiting = slots().filter((b) => /Press a key/.test(b.textContent)).length; const label = slots()[2].getAttribute('aria-label').split(':')[0], cap = Input.capturing; cap('KeyJ'); await nap(60); o.slot = [document.activeElement.getAttribute('aria-label') || '', label]; return o; }));
    const j = JSON.stringify(out); ok(out.summary === 'menu,modes,true' && out.link === 'menu,credits', 'Enter: ' + j); ok(out.ach.join() === 'true,true' && out.achTop, 'the list: ' + j); ok(out.rows > 3 && out.hex.slice(0, 2).join() === 'hex,true' && out.hex[2] <= 8 && out.lock.join() === 'true,true', 'the studio: ' + j); /* (0, or 8 where the typeface makes the colour picker taller than the list: it begins 8 px below the list's edge then) */ ok(out.waiting === 1 && out.slot[0].startsWith(out.slot[1]) && /J$/.test(out.slot[0]), 'the key slots: ' + j);
  }));

  // Seen in Mobile Safari, in Apple's simulator: Undo and Redo were hair-thin hooks there (the characters of another typeface), and
  // a list was 40 px tall: Safari sets the least height of a list itself (40 px, or 15 where the page gives it a height). Held
  // sideways it enlarged long lines of text by itself; that only its simulator can show (tests/iphone), here is that the rule is there
  await t('2.3.1 as an iPhone shows it: Undo and Redo are drawn, a list is as tall as a finger needs, text keeps its size', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}; UI.show('studio'); await nap(60); o.arrows = ['#st-undo', '#st-redo'].map((q) => { const b = document.querySelector(q), s = b.querySelector('svg path'); return [b.textContent.trim(), !!s && s.getTotalLength() > 20 && parseFloat(getComputedStyle(s).strokeWidth) >= 2, Math.round(b.getBoundingClientRect().width), b.getAttribute('aria-label')].join(); });
      UI.show('modes'); await nap(60); document.querySelectorAll('#modes details').forEach((d) => { d.open = true; }); o.lists = [...document.querySelectorAll('#modes select')].map((e) => { const own = getComputedStyle(e).height; e.style.minHeight = '0'; const auto = (e.style.height = 'auto', e.getBoundingClientRect().height); e.style.height = ''; const h = e.getBoundingClientRect().height; e.style.minHeight = ''; return [Math.round(h), Math.round(auto), own]; });
      // (WebKit as Playwright builds it for Linux does not know that property; Safari on an iPhone does)
      o.size = !CSS.supports('-webkit-text-size-adjust', '100%') ? '100%' : [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((x) => x instanceof CSSSupportsRule && /-webkit-touch-callout/.test(x.conditionText)).flatMap((x) => [...x.cssRules]).filter((x) => x.selectorText === 'html').map((x) => x.style.webkitTextSizeAdjust).join(); return o; });
    ok(r.arrows.join('|') === ',true,44,Undo|,true,44,Redo', 'the arrows: ' + JSON.stringify(r)); ok(r.lists.length > 0 && r.lists.every((x) => x[0] >= 44), 'lists without the least height from the page: ' + JSON.stringify(r)); ok(r.size === '100%', 'the size of letters: ' + JSON.stringify(r));
  }));

  // Another tab of the studio opened in its middle, where the last one had been scrolled to; Refresh gave no sign and sent a
  // request for every tap; that a run is unranked stood only in the results
  await t('2.3.1 a tab of the studio opens at its top; Refresh answers and asks once; Unranked is said while playing, in the pause and with the last run', () => own(PHONE, '?online=local', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, body = () => document.querySelector('.studio .side .body');
      UI.show('studio'); await nap(50); press('Sphere', '.studio'); await nap(30); body().scrollTop = 200; const was = body().scrollTop; Studio.render(); await nap(30); out.keeps = [was > 20, body().scrollTop === was]; press('Colours', '.studio'); await nap(50); out.top = body().scrollTop; Studio.close();
      let asked = 0; Online.req = async (m, path) => { asked++; await nap(120); return { status: 200, data: /leaderboard/.test(path) || /rpc|rest/.test(path) ? [] : null }; }; UI.show('online'); await nap(500); const b = [...document.querySelectorAll('#ui button')].find((x) => x.textContent === 'Refresh'); asked = 0; for (let i = 0; i < 5; i++) b.click(); out.busy = b.getAttribute('aria-disabled') === 'true' && getComputedStyle(b).opacity < 0.6; await nap(60); const first = asked; await nap(500); out.refresh = [first, asked, b.textContent, b.getAttribute('aria-disabled')]; await nap(2200); out.again = b.textContent;
      Save.data.settings.unranked = true; run('timetrial', { instant: true }); UI.updateHud(Main.run, 60); out.hud = UI.hudEl.textContent.replace(/\s+/g, ' '); Main.pause(); out.pause = document.querySelector('.pause-panel').textContent.replace(/\s+/g, ' ').slice(0, 60); Main.resume(); await nap(30); for (let i = 0; i < 120; i++) Main.update(1 / 60); Main.endRun('crash'); await nap(50); Main.quitToMenu(); await nap(50); out.last = [...document.querySelectorAll('#menu .card')].map((c) => c.textContent.replace(/\s+/g, ' ')).find((x) => /Last run/i.test(x));
      Save.data.settings.unranked = false; run('classic'); UI.updateHud(Main.run, 60); out.ranked = UI.hudEl.textContent; return out; }), j = JSON.stringify(r);
    ok(r.keeps.join() === 'true,true' && r.top === 0, 'the studio: ' + j); ok(r.busy === true && r.refresh[0] === r.refresh[1] && r.refresh[0] >= 1 && r.refresh[2] === 'Updated' && !r.refresh[3] && r.again === 'Refresh', 'Refresh: ' + j);
    ok(/Time Trial 60s · Unranked/.test(r.hud) && /^Paused Unranked\s*Time Trial 60s/.test(r.pause) && /Time Trial 60s \(unranked\)/.test(r.last) && !/nranked/.test(r.ranked), 'Unranked: ' + j);
  }));

  // The rank of a run, once the service has checked it, stood 310 px below the first screen of a phone; on a computer the notices covered it
  await t('2.3.1 the rank online stands in the line under the score where the ranking lies below it, and moves nothing; on a computer no notice covers it', async () => {
    for (const [name, o] of [['phone', PHONE], ['1280x720', DESK], ['1366x768', { viewport: { width: 1366, height: 768 } }]]) await own(o, '?online=local', async (p) => {
      const r = await p.evaluate(async () => { const out = {}, R = (e) => e.getBoundingClientRect(); Online.whoami = Online.flush = async () => {}; Online.syncMine = async () => false; Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester';
        const top = Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, name: i === 1 ? 'Tester' : 'Player ' + (i + 1), score: 9000 - i * 100, dist: 900, time: 41, me: i === 1 })); let go; const wait = new Promise((f) => { go = f; }); Online.standing = async () => { await wait; return { mine: { verified: true, rank: 2, score: window.best || Main.lastSummary.score }, would: 0, next: { gap: 100, name: 'Player 1' }, top, near: [] }; };
        Save.data.records.classic = { best: 5, dist: 5, time: 5, date: 1, seed: 'A' }; Save.data.lastRun = { mode: 'classic', score: 7, dist: 5, time: 5, speed: 40, k: 'k:classic', date: 1 };
        document.head.append(Object.assign(document.createElement('style'), { textContent: '* { animation: none !important; transition: none !important; }' })); run('classic', { seed: undefined }); Main.endRun('crash'); await nap(500); const line = document.getElementById('res-line'), again = [...document.querySelectorAll('#ui .res-main .btn')][0], y = R(again).top, h = line.offsetHeight; out.before = line.textContent; go(); await nap(150);
        out.line = line.textContent; out.stays = [Math.abs(R(again).top - y) < 0.6, line.offsetHeight === h]; const stats = document.querySelector('#ui .res-stats'), panel = document.querySelector('#ui .res-online'); out.below = R(panel).top > R(line).bottom && R(stats).top > innerHeight - 40; out.rank = stats.textContent;
        document.getElementById('toasts').replaceChildren(); const T = UI.toast; delete UI.toast; const box = document.getElementById('toasts'); for (let i = 0; i < 3; i++) box.append(Object.assign(document.createElement('div'), { className: 'toast', innerHTML: '<b>Achievement</b><span>Unlocked: Fifty kilometres in one sitting</span>' })); UI.toast = T; await nap(30);
        const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, ts = [...box.children].map(R).filter((q) => q.height); out.notices = ts.length; out.covered = [stats, ...document.querySelectorAll('#ui .res-on-head, #ui .res-board th, #ui .res-main .btn, #ui .res-score')].filter((e) => ts.some((q) => hit(q, R(e)))).map((e) => e.className || e.textContent);
        Main.quitToMenu(); window.best = 987654; run('classic', { seed: undefined }); Main.endRun('crash'); await nap(300); out.below2 = document.getElementById('res-line').textContent; return out; }), j = name + ' ' + JSON.stringify(r);
      ok(r.stays.join() === 'true,true' && r.notices >= 1 && !r.covered.length && /#2/.test(r.rank), j); ok(name === 'phone' ? r.below && / · #2 online$/.test(r.line) && !/online/.test(r.before) : !r.below && r.line === r.before, 'the line: ' + j); ok(!/online/.test(r.below2) && r.below2.length > 3, 'after a run below the best the rank would be that of another run: ' + j);
    });
  });

  await t('2.3.1 texts: the introduction names each key once; an empty or a wrong paste is answered before anything is asked; a library of 60 themes is read whole', () => own(DESK, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, T = Save.data.theme; let asked = 0; UI.confirm = async () => { asked++; return false; }; UI.show('tutorial'); out.steer = [...document.querySelectorAll('#ui .card')][0].textContent;
      UI.show('settings', { tab: 'data' }); said.length = 0; press('Import pasted'); await nap(30); out.empty = [asked, said.join()]; const paste = async (t) => { UI.show('themes'); document.querySelector('#ui textarea').value = t; said.length = 0; press('Import', '#ui .body .row:last-child, #ui .body'); await nap(40); return said.join(); };
      const imp = [...document.querySelectorAll('#ui button')].length; UI.show('themes'); const go = async (t) => { UI.show('themes'); const a = document.querySelector('#ui textarea'); a.value = t; a.dispatchEvent(new Event('input', { bubbles: true })); said.length = 0; let b = a.nextElementSibling; while (b && !(b.matches('button') || b.querySelector('button'))) b = b.nextElementSibling; (b.matches('button') ? b : b.querySelector('button')).click(); await nap(60); return said.join(); };
      out.none = await go('  '); out.course = await go('PC1.abc'); out.wrong = await go('hello'); const many = Array.from({ length: 60 }, (_, i) => { const t = deepClone(PRESETS[i % 50]); t.name = 'T' + i; return t; }); T.custom.length = 0; out.many = await go(JSON.stringify({ themes: many })); out.count = [T.custom.length, new Set(T.custom.map((t) => t.name)).size]; out.reset = 0; UI.confirm = async (x) => { out.reset = /shards/.test(x); return false; }; UI.show('settings', { tab: 'data' }); press('Reset'); await nap(20); return out; }), j = JSON.stringify(r);
    ok(/Hold (← \/ → or A \/ D|A \/ D or ← \/ →) \(or use a gamepad\)/.test(r.steer), 'the introduction: ' + j); ok(r.empty[0] === 0 && /Paste/.test(r.empty[1]), 'an empty import: ' + j); ok(/Paste a theme/.test(r.none) && /course code/.test(r.course) && /neither a theme code/.test(r.wrong), 'a wrong paste: ' + j); ok(r.count.join() === '60,60', '60 themes: ' + j); ok(r.reset === true, 'Reset names the shards: ' + j);
  }));

  // ---- 2.3.1: what its own review found, and the faults it put in that no test above noticed ----
  // The HEX field, which has the focus after a colour was chosen, stood still while the square was dragged; letters changed their colour twice
  // in every turn of a theme whose colours cycle; a theme changed and changed back stood in the list as "Not saved yet"
  await t('2.3.1 the colour fields follow the square; letters keep one colour through a turn of the colours; colours changed back are no theme of one\'s own', () => own(DESK, '', async (p) => {
    const q = await p.evaluate(async () => { Main.setTheme(PRESET_BY_ID.prism); Studio.tab = 'colors'; Studio.cat = 'player'; UI.show('studio'); await nap(80); const w = [...document.querySelectorAll('.sw')].pop(); w.focus(); w.click(); await nap(80); const b = document.querySelector('.picker .sv').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, on: document.activeElement.dataset.role }; });
    await p.mouse.move(q.x + q.w * 0.2, q.y + q.h * 0.2); await p.mouse.down(); const look = () => p.evaluate(() => [Studio.get(), document.querySelector('.picker [data-role=hex]').value, Color.hex(...[0, 1, 2].map((i) => Number(document.querySelector(`.picker [data-role=rgb${i}]`).value)))]); const a = await look(); await p.mouse.move(q.x + q.w * 0.8, q.y + q.h * 0.4); const b = await look(); await p.mouse.up(); const c = await look();
    ok(q.on === 'hex' && a[0] !== b[0] && [a, b, c].every((x) => x[0] === x[1] && x[0] === x[2]), 'the fields: ' + JSON.stringify([q.on, a, b, c]));
    const r = await p.evaluate(async () => { const out = {}, S = document.documentElement.style, g = (k) => S.getPropertyValue(k).trim(); Studio.doUndo(); Studio.close(); const D = Save.data.theme; out.plain = [!!D.draft && Studio.plain(D.draft)]; UI.show('themes'); await nap(60); out.plain.push(!document.querySelector('#ui [data-own]'), document.querySelector('#ui .theme-card.sel').getAttribute('aria-label'), !/\(1\)/.test(document.getElementById('to-mine').textContent)); D.draft = null;
      const kind = () => { const c = Main.colors, near = (k) => Color.contrast(g(k), '#000000') < Color.contrast(g(k), '#ffffff'); return [g('--hud') === c.hudAccent, g('--speedo') === c.speedo, g('--combo') === c.hudAccent, near('--on-btn'), near('--on-accent'), near('--text'), g('--tile'), g('--pill'), document.documentElement.classList.contains('dim-accent')].join(); };
      out.turn = [['aurora-borealis'], ['prism', 'button'], ['prism', 'panel'], ['prism', 'menuAccent'], ['midnight-purple', 'horizon'], ['prism', 'sky', 'horizon', 'trackPrimary', 'button', 'panel', 'menuAccent', 'score', 'text']].map(([id, ...keys]) => { const t = deepClone(PRESET_BY_ID[id]); if (keys.length) t.rainbow = { keys, speed: 0.6 }; Main.setTheme(t, false); const seen = new Set(), sky = new Set(); for (let i = 0; i < 90; i++) { Main.time = i / 90 * 4 / t.rainbow.speed; Main.refreshColors(); seen.add(kind()); sky.add(Main.colors.horizon + Main.colors.button + Main.colors.panel + Main.colors.menuAccent); } return [id, seen.size, sky.size > 20].join(' '); }); return out; }), j = JSON.stringify(r);
    ok(r.plain.join() === 'true,true,Apply Prism,true', 'changed back: ' + j); ok(r.turn.every((x) => / 1 true$/.test(x)), 'letters that change: ' + j);
  }));
  // Refresh lost the keyboard's place, and in a wider typeface its answer pushed the board down; in the settings a guest's focus went to a button that is not shown
  await t('2.3.1 Refresh keeps the focus and its size in any typeface; Settings, Online begins on the button a guest can see', () => own(DESK, '?online=local', async (p) => {
    const w = await p.evaluate(async () => { const st = document.createElement('style'); st.textContent = '* { font-family: "DejaVu Sans", Verdana, sans-serif !important; transition: none !important; }'; document.head.append(st); Online.req = async () => { await nap(60); return { status: 200, data: [] }; }; UI.show('online'); await nap(300); window.B = [...document.querySelectorAll('#ui button')].find((x) => x.textContent === 'Refresh'); B.focus(); window.at = () => [B.getBoundingClientRect().width, document.querySelector('#ui .board-head').getBoundingClientRect().height]; return at(); });
    await p.keyboard.press('Enter'); await p.waitForTimeout(400); const r = await p.evaluate(async () => { const o = { text: B.textContent, at: at(), focus: document.activeElement === B, whole: B.scrollWidth <= B.clientWidth }; return o; });
    ok(r.text === 'Updated' && r.focus && r.whole && r.at.every((v, i) => Math.abs(v - w[i]) < 0.1), JSON.stringify([w, r]));
    const f = await p.evaluate(async () => { UI.show('settings', { tab: 'online' }); await nap(80); const e = document.activeElement; return [e.textContent, e.getClientRects().length > 0]; }); ok(/^Sign in/.test(f[0]) && f[1], 'the focus of a guest: ' + JSON.stringify(f));
  }));
  await t('2.3.1 Enter on a link of the main menu starts no run; at the end of a list a gamepad stays there; a dialog keeps the focus; an empty filter says so', () => own(DESK, '', async (p) => {
    const st = () => p.evaluate(() => [Main.state, UI.current].join()), out = {};
    await p.evaluate(async () => { await nap(60); const a = document.createElement('a'); a.href = '#x'; a.textContent = 'link'; a.onclick = (e) => e.preventDefault(); document.querySelector('#menu .menu-left').append(a); a.focus(); }); await p.keyboard.press('Enter'); await p.waitForTimeout(60); out.link = await st();
    Object.assign(out, await p.evaluate(async () => { const o = {}; UI.show('achievements'); await nap(60); [...document.querySelectorAll('#ui .screen button')].pop().focus(); let y = 0; o.down = true; for (let i = 0; i < 60; i++) { UI.padNav(1, 0); if (list().scrollTop < y) o.down = false; y = list().scrollTop; }
      Save.data.progress.achievements = {}; UI.show('achievements'); press('Unlocked'); await nap(20); o.empty = /None unlocked yet/.test(list().textContent);
      UI.show('settings', { tab: 'data' }); const q = UI.confirm('Really?', 'Yes'); await nap(120); o.dialog = !!UI.modal && UI.modal.contains(document.activeElement); UI.closeModal(); return o; }));
    ok(out.link === 'menu,menu' && out.down && out.empty && out.dialog, JSON.stringify(out));
  }));
  await t('2.3.1 a tap on a colour far down brings its square into view; the lit tab is the one shown; the note on readability says what is not fixed', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}; Studio.tab = 'colors'; Studio.cat = 'player'; UI.show('studio'); await nap(80); const b = document.querySelector('.studio .side .body'); b.scrollTop = 9999; const was = b.scrollTop; [...document.querySelectorAll('.sw')].pop().click(); await nap(60); o.square = [was > 300, inView(document.querySelector('.picker .sv'))];
      press('Sphere', '.studio .side'); await nap(40); document.querySelector('.studio .side .body .btn.sm').click(); await nap(40); o.lit = [Studio.tab, [...document.querySelectorAll('.studio .tabs .btn.on, .studio .side > .seg .btn.on')].map((x) => x.textContent).join()];
      const t = deepClone(PRESETS[0]); t.id = 'custom-1'; t.builtIn = false; t.colors.score = t.colors.sky; Save.data.theme.custom = [t]; Main.setTheme(t); UI.show('studio'); await nap(40); o.note = document.querySelector('.studio .warn').textContent; return o; }), j = JSON.stringify(r);
    ok(r.square.join() === 'true,true' && r.lit.join() === 'colors,Colours' && /does not change the colour of the score/.test(r.note), j);
  }));
  await t('2.3.1 own colours are kept once, and not kept where they are those of the theme; the last change stands in the list at once', () => own(DESK, '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, T = Save.data.theme; const edit = async (base, hex, undo) => { if (base) Main.setTheme(base); UI.show('studio'); await nap(20); Studio.select({ kind: 'color', key: 'sky' }); Studio.record(); Studio.set(hex); Studio.commit(); if (undo) Studio.doUndo(); Studio.flushPending(); Studio.close(); };
      { const now = performance.now; performance.now = () => 50; /* (a page opened a moment ago: the first change had no undo step in its first 0.7 s) */ await edit(PRESETS[0], '#123456', true); performance.now = now; } await edit(PRESETS[3], '#654321'); o.undone = T.custom.length; /* nothing was changed in the first */
      T.custom = []; T.draft = null; await edit(PRESETS[0], '#123456'); await edit(PRESETS[3], '#654321'); await edit(PRESETS[0], '#123456'); await edit(PRESETS[4], '#222222'); o.once = T.custom.map((t) => t.colors.sky).join(); /* the first colours twice in a row of changes: one theme */
      T.custom = []; T.draft = null; await edit(PRESETS[0], '#123456'); UI.show('themes'); Main.setTheme(PRESETS[3]); UI.show('studio'); Studio.close(); Main.setTheme(T.draft); await edit(null, '#333333'); o.same = T.custom.length; /* the working copy changed further is not kept as well */
      T.custom = []; T.draft = null; Main.setTheme(PRESETS[0]); UI.show('studio'); await nap(20); Studio.select({ kind: 'color', key: 'sky' }); Studio.record(); Studio.set('#445566'); Studio.commit(); UI.show('themes'); o.shown = !!document.querySelector('#ui [data-own=draft]'); said.length = 0; const c = document.querySelector('.themes-grid .theme-card'); c.click(); await nap(20); o.say = said.join(); return o; }), j = JSON.stringify(r);
    ok(r.undone === 0 && r.once === '#123456,#654321' && r.same === 0 && r.shown && /kept under Your themes/.test(r.say), j);
  }));
  await t('2.3.1 the shards of a real run count up on one line; the pictures of a run leave nothing behind', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}; const draw = Render._render; Render._render = () => {}; Render.frame = window.__frame; Main.loop = () => {}; run('classic', { seed: 'RES1' }, 0); Main.autopilot = true; let most = 0, n = 0; for (let i = 0; i < 60 * 30 && Main.state === 'playing'; i++) { Main.update(1 / 60); const s = [...UI._hud.pops.children].filter((c) => /^Shard/.test(c.textContent)).length; most = Math.max(most, s); } o.lines = most; o.shards = Main.run.shards; Render._render = draw; Main.update(1 / 60); const m = () => Render.renderer.info.memory.textures; Render.moment(Main.run, 300, 160); const a = m(); for (let i = 0; i < 3; i++) Render.moment(Main.run, 300, 160); o.left = m() - a; return o; }), j = JSON.stringify(r);
    ok(r.shards >= 3 && r.lines === 1, 'the shards: ' + j); ok(r.left === 0, 'pictures: ' + j);
  }));
  await t('2.3.1 high contrast in every theme: the letters of the buttons; over a light sky the wallet and the shadow of the score', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const low = [], hex = (s) => { const m = s.match(/[\d.]+(?:e-?\d+)?/g).map(Number), k = /srgb/.test(s) ? 255 : 1; return '#' + m.slice(0, 3).map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join(''); }, S = document.documentElement.style; let n = 0;
      for (const t of PRESETS) { Save.data.settings.access.highContrast = true; Main.setTheme(t, false); Main.applySettings(); UI.show('stats'); const b = document.querySelector('#ui .panel .btn:not(.primary)'), s = getComputedStyle(b), k = Color.contrast(hex(s.color), hex(s.backgroundColor)); n++; if (k < 4.5) low.push(`${t.id} button ${k.toFixed(1)}`);
        const c = t.colors, day = Color.contrast(c.score, '#000000') < Color.contrast(c.score, '#ffffff'); if (!day) continue; const a = parseInt(S.getPropertyValue('--pill').trim().slice(4), 16) / 15, w = Color.contrast('#ffd34d', Color.mix(c.sky, '#000000', a)); if (w < 4.5) low.push(`${t.id} wallet ${w.toFixed(1)}`); if (!/^#fff/.test(S.getPropertyValue('--shade').trim())) low.push(t.id + ' dark shadow'); } return { n, low }; }), j = JSON.stringify(r);
    ok(r.n === 50 && !r.low.length, j);
  }));
  await t('2.3.1 Refresh without a connection does not say Updated; an account deleted is answered; a guest sees Sign in once', () => own(PHONE, '?online=local', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, st = document.createElement('style'); st.textContent = '* { animation: none !important; transition: none !important; }'; document.head.append(st); Online.board = async () => { throw new Error('offline'); }; UI.show('online'); await nap(300); const b = press('Refresh'); await nap(200); o.offline = b.textContent;
      UI.show('settings', { tab: 'online' }); await nap(60); o.guest = [...document.querySelectorAll('#ui button')].filter((x) => x.offsetParent && /^Sign in/.test(x.textContent)).length;
      Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester'; const del = Online.deleteAccount; Online.deleteAccount = async () => { Online.st.session = null; Online.st.name = ''; Online.emit(); await nap(20); return { ok: true, msg: 'It is deleted.' }; }; UI.confirm = async () => true; UI.show('account'); await nap(60); said.length = 0; press('Delete online account'); await nap(120); o.deleted = said.join() || (/It is deleted/.test(document.querySelector('#ui').innerText) ? 'on the screen' : ''); Online.deleteAccount = del; return o; }), j = JSON.stringify(r);
    ok(r.offline === 'Refresh' && r.guest === 1 && /deleted/.test(r.deleted), j);
  }));
  // (340 px: #2 has room beside the distance to the best, #12,345 has not)
  await t('2.3.1 the rank under the score never moves Restart, also where the line has no room for it', () => own({ viewport: { width: 340, height: 651 }, isMobile: true, hasTouch: true }, '?online=local', async (p) => {
    const r = await p.evaluate(async () => { const st = document.createElement('style'); st.textContent = '* { animation: none !important; transition: none !important; }'; document.head.append(st); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester'; const out = []; for (const [fs, rank, best] of [1, 1.5].flatMap((f) => [2, 123, 12345, 1234567].flatMap((k) => [12, 12345, 1234567].map((b) => [f, k, b])))) { Save.data.settings.access.textSize = fs; Main.applySettings(); Save.data.records.classic = { best, dist: 5, time: 5, date: 1, seed: 'A' }; Save.data.lastRun = null; let go; const wait = new Promise((f) => { go = f; }); Online.standing = async () => { await wait; return { mine: { verified: true, rank, score: Main.lastSummary.score }, would: 0, next: null, top: [], near: [] }; }; run('classic', { seed: undefined }); Main.endRun('crash'); await nap(80); const e = document.querySelector('#ui .res-main .btn'), y = e.getBoundingClientRect().top; go(); await nap(80); out.push([/online/.test(document.getElementById('res-line').textContent), Math.round(e.getBoundingClientRect().top - y)].join()); Main.quitToMenu(); } return out; }), j = JSON.stringify(r);
    ok(r.length === 24 && r.every((x) => /,-?0$/.test(x)) && r.some((x) => /^true/.test(x)) && r.some((x) => /^false/.test(x)), j); // (which of them have the room depends on the typeface)
  }));
  await t('2.3.1 held sideways Play of the first modes and the first player of a board are in view; a section shows its triangle; no field under 16 px on touch; no button alone in the last row of the menu', async () => {
    await own({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, '?online=local', async (p) => { const r = await p.evaluate(async () => { const o = {}; UI.show('modes'); await nap(80); const v = list().getBoundingClientRect(), P = [...document.querySelectorAll('#ui .btn.primary')].filter((x) => /^Play/.test(x.textContent)).slice(0, 2).map((x) => x.getBoundingClientRect()); o.play = P.every((q) => q.bottom <= Math.min(v.bottom, innerHeight) + 1); o.triangle = [...document.querySelectorAll('#ui summary')].every((s) => getComputedStyle(s, '::before').content === '""');
        Online.board = async () => Array.from({ length: 20 }, (_, i) => ({ name: 'player_' + i, score: 90000 - i * 100, dist: 9000 - i, time: 300 })); UI.show('online'); await nap(200); const q = [...document.querySelectorAll('#ui tr')].find((x) => /player_0/.test(x.textContent)).getBoundingClientRect(); o.first = q.bottom <= innerHeight; UI.show('themes'); await nap(40); o.field = parseFloat(getComputedStyle(document.querySelector('#ui textarea')).fontSize); return o; }), j = JSON.stringify(r); ok(r.play && r.first && r.triangle && r.field >= 16, j); });
    await own(DESK, '?online=local', async (p) => { const r = await p.evaluate(async () => { UI.show('menu'); await nap(60); const rows = {}; for (const b of document.querySelectorAll('.nav .btn:not(.play)')) { const y = Math.round(b.getBoundingClientRect().top); rows[y] = (rows[y] || 0) + 1; } return Object.values(rows); }); ok(Math.min(...r) >= 2, 'buttons a row: ' + r); });
  });

  // ---- 2.3.1: what the reviewer who played the candidate found ----
  // The digit of the 3-2-1 stood over the sphere and the hint over the course ahead. And after a pause or a revive the picture was not the one the
  // run goes on in: a finger put on the sphere steered it away at Go
  await t('2.3.1 the 3-2-1 leaves the sphere and the course free; after a pause and a revive a finger put on the sphere keeps it where it is', async () => {
    for (const [w, h] of [[390, 651], [320, 568], [844, 390], [568, 320]]) await own({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }, '', async (p) => {
      const r = await p.evaluate(async () => { Render._render = () => {}; Render.frame = window.__frame; Main.offerRevive = window.__offerRevive; Save.data.settings.unranked = true; Save.data.wallet.shards = 900; const st = document.createElement('style'); st.textContent = '.count { animation: none !important; }'; document.head.append(st);
        const v = new THREE.Vector3(), at = () => { const q = Main.run.st, w = Track.world(q.s, q.x, q.h + PHYS.R, [0, 0, 0]), O = Render.origin, C = Render.camera, px = (d) => { v.set(w[0] - O[0], w[1] - O[1], w[2] - O[2]); if (d) v.add(new THREE.Vector3(0, 1, 0).applyQuaternion(C.quaternion).multiplyScalar(PHYS.R)); v.project(C); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, m = px(); return { x: m[0], top: px(1)[1], far: Math.hypot(Render.camPos[0] - w[0], Render.camPos[1] - w[1], Render.camPos[2] - w[2]) }; };
        const look = () => { const s = at(), c = document.querySelector('.count').getBoundingClientRect(), H = document.querySelector('.touch-hint'), h = H && H.getClientRects().length ? H.getBoundingClientRect() : null; return { free: Math.round(s.top - Math.max(c.bottom, h ? h.bottom : 0)), size: Math.round(c.height), hint: !!h, two: !!h && h.height > 1.9 * parseFloat(getComputedStyle(H).fontSize), off: +(Render.touchTarget(Main.run.st, s.x, false) - Main.run.st.x).toFixed(2), far: +s.far.toFixed(2) }; }, on = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); }, go = () => { let n = 0; while (Main.state === 'countdown' && n++ < 300) Main.update(1 / 60); };
        const out = {}; Main.canOffer = () => true; Main.startRun('classic', { seed: 'SIDE2' }); on(30); await nap(40); out.start = look(); go(); Main.autopilot = true; on(200); Render.touchCam = true; on(90); Main.autopilot = false; for (let i = 0; i < 60; i++) { Main.run.st.x = 1.6; on(1); }
        Main.pause(); Main.update(1 / 60); Main.resume(); on(20); await nap(40); out.pause = look(); go(); on(12); out.after = +at().far.toFixed(2);
        Main.run.st.x = 40; for (let i = 0; i < 900 && Main.state !== 'revive'; i++) Main.update(1 / 60); out.offer = Main.state; await Main.revive('shards'); on(20); await nap(40); out.revive = look(); go(); on(12); out.after2 = +at().far.toFixed(2); return out; }), j = `${w}x${h} ` + JSON.stringify(r);
      ok([r.start, r.pause, r.revive].every((x) => x.free >= 0 && x.size >= (x.two ? 30 : 40)), 'over the sphere, or too small: ' + j); // (a hint of two lines leaves less: the smallest phone in the widest typeface) ok(r.start.hint && !r.pause.hint && !r.revive.hint, 'the hint: ' + j); ok(Math.abs(r.pause.off) < 0.15 && Math.abs(r.revive.off) < 0.15, 'a finger on the sphere: ' + j); ok(r.offer === 'revive' && Math.abs(r.pause.far - r.after) < 0.4 && Math.abs(r.revive.far - r.after2) < 0.4, 'the camera: ' + j);
    });
  });
  await t('2.3.1 Customisation: Chase view works from the menu too; on a phone nothing of the run lies over the preview; a colour chosen with the mouse leaves Esc free', async () => {
    await own(PHONE, '', async (p) => {
      const r = await p.evaluate(async () => { Render._render = () => {}; Render.frame = window.__frame; const out = {}, on = (n) => { for (let i = 0; i < n; i++) Main.update(1 / 60); }, shown = (q) => [...document.querySelectorAll(q)].some((e) => getComputedStyle(e).visibility === 'visible' && e.getClientRects().length), v = new THREE.Vector3();
        const cam = () => [...document.querySelectorAll('#studio .hint .btn')][0], at = (st) => { const w = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]), O = Render.origin; v.set(w[0] - O[0], w[1] - O[1], w[2] - O[2]).project(Render.camera); return Math.round((1 - v.y) / 2 * innerHeight); }, strip = () => document.querySelector('#studio .view').getBoundingClientRect().height;
        UI.show('studio'); on(20); out.menu = [Render.camMode]; cam().click(); on(90); out.menu.push(Render.camMode, at(Main.demo.st) > 20 && at(Main.demo.st) < strip() - 20, cam().textContent); cam().click(); Studio.close();
        run('classic', {}, 240); Main.pause(); on(2); out.pause = [shown('#hud .hud-score .sc'), shown('.hud-pause')]; UI.show('studio'); on(2); out.studio = [shown('#hud .hud-score .sc'), shown('.hud-wallet'), shown('.hud-pause')]; cam().click(); on(90); out.chase = [at(Main.run.st), strip()]; cam().click(); UI.back(); on(2); out.back = [UI.current, shown('#hud .hud-score .sc'), shown('.hud-pause')]; return out; }), j = JSON.stringify(r);
      ok(r.menu.join() === 'showcase,follow,true,Orbit view', 'from the menu: ' + j); ok(r.pause.join() === 'true,true' && r.studio.join() === 'false,false,false' && r.back.join() === 'pause,true,true', 'the display: ' + j); ok(r.chase[0] > 20 && r.chase[0] < r.chase[1] - 20, 'from a pause: ' + j);
    });
    await own(DESK, '', async (p) => { const q = await p.evaluate(async () => { UI.show('studio'); await nap(80); const e = [...document.querySelectorAll('#studio .sw')][3]; UI.into(e); const b = e.getBoundingClientRect(); return [b.left + 40, b.top + b.height / 2, b.bottom < innerHeight]; }); ok(q[2], 'the colour is not in view'); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(120); const f = await p.evaluate(() => (document.activeElement.dataset || {}).role || ''); await p.keyboard.press('Escape'); await p.waitForTimeout(120); const s = await p.evaluate(() => UI.current); ok(f !== 'hex' && s === 'menu', JSON.stringify([f, s])); });
  });
  await t('2.3.1 what is under the finger stays there: Ranked and Unranked in Records, the slider for the text size; the name of the mode is whole beside the ghost or not there', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, D = Save.data; run('classic', { seed: undefined }); Main.endRun('crash'); Main.quitToMenu(); const tab = (i) => [...document.querySelectorAll('.rank-tabs .btn')][i], y = () => Math.round(tab(1).getBoundingClientRect().top); UI.show('boards', { unr: false }); await nap(60); out.rec = [y(), document.querySelectorAll('.rec-table').length]; tab(1).click(); await nap(60); out.rec.push(y(), document.querySelectorAll('.rec-table').length);
      UI.show('settings', { tab: 'access' }); await nap(60); const s = () => document.querySelector('#ui input[aria-label="Text size"]'), L = list(); L.scrollTop += s().getBoundingClientRect().top - L.getBoundingClientRect().top - 330; await nap(30); out.size = [Math.round(s().getBoundingClientRect().top)]; for (const v of [1.1, 1.3, 1.5]) { s().value = v; s().dispatchEvent(new Event('input', { bubbles: true })); await nap(20); out.size.push(Math.round(s().getBoundingClientRect().top)); } out.scale = D.settings.access.textSize; D.settings.access.textSize = 1; Main.applySettings();
      out.line = []; const q = run('daily', {}, 60), H = UI._hud; q.ghost = { pts: new Float32Array(9), n: 3, score: 1, dist: 1, endT: null }; Main.ghostPos = () => Render.ghost; for (const d of [0, 3, 12, 123, 1234567, 3]) { Render.ghost = [q.st.s + d, 0, 0]; UI.updateHud(q, 60); UI.updateHud(q, 60); const e = [H.left, H.mode].find((n) => n.getClientRects().length), m = e.querySelector('.m'); out.line.push([e.textContent, !m || m.scrollWidth <= m.clientWidth]); } return out; }), j = JSON.stringify(r);
    ok(r.rec[0] === r.rec[2] && r.rec[1] === 1 && r.rec[3] === 0, 'Records: ' + j); ok(r.scale === 1.5 && r.size.every((y) => Math.abs(y - r.size[0]) < 6), 'the slider: ' + j); ok(r.line.every((x) => x[1]) && /^Level with ghost(\u00a0· Daily challenge)?$/.test(r.line[0][0]) && r.line[4][0] === '1,234,567 m behind ghost' && r.line[5][0] === '3 m behind ghost', 'the line: ' + j);
  }));
  await t('2.3.1 the account screen begins at its top once signed in; signed out again it is the form to sign in, with nothing of the last answer; the keyboard keeps a place; a new name is on the board at once', () => own(PHONE, '?online=local', async (p) => {
    const r = await p.evaluate(async () => { const out = {}, L = () => document.querySelector('#ui .body').scrollTop, form = () => [document.querySelectorAll('.acct-form input').length, (document.querySelector('.acct-form .online-msg') || {}).textContent]; let name = 'RiverStone'; const S = { on: false };
      Online.signedIn = () => S.on; Online.uid = () => (S.on ? 'u1' : ''); Online.syncMine = () => {}; Online.createAccount = async () => { S.on = true; Online.st.name = name; Online.emit(); return { ok: true, msg: 'Account created. You are signed in.' }; };
      UI.show('account', { tab: 'create' }); await nap(60); document.querySelector('#ui .body').scrollTop = 60; out.before = [L(), form()[0]]; for (const [k, v] of [['user', name], ['pass', 'x'], ['pass2', 'x']]) document.getElementById('acct-' + k).value = v; document.getElementById('acct-pass2').focus(); document.getElementById('acct-submit').click(); await nap(120); out.made = [L(), !!document.querySelector('#ui .acct-chip'), form()[0], document.activeElement.textContent];
      S.on = false; Online.emit(); await nap(60); out.gone = [L(), ...form()];
      S.on = true; Online.emit(); Online.boards = { classic: { rows: [{ me: true, name }], at: Date.now() } }; Online.authed = async (m, u, b) => ({ status: 200, data: [b] }); out.saved = [(await Online.setName('Marble Queen')).ok, Online.st.name, Object.keys(Online.boards).length]; return out; }), j = JSON.stringify(r);
    ok(r.before[0] > 0 && r.before[1] === 3, 'the form: ' + j); ok(r.made.join() === '0,true,0,← Back', 'signed in: ' + j); ok(r.gone.join() === '0,2,', 'signed out: ' + j); ok(r.saved.join() === 'true,Marble Queen,0', 'the name: ' + j);
  }));

  // ---- 2.3.1: what was left of the 50 findings when a reviewer checked them again ----
  // The list was built, then the chips of the recent colours filled in, and the note on readability came and went: the next tap at the same
  // place met another button (Randomise player for Randomise everything), and the second Enter on a lock changed every colour
  await t('2.3.1 Customisation: what is pressed stays under the finger, and a second Enter meets the same control', async () => {
    const start = (p) => p.evaluate(async () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '* { overflow-anchor: none !important; transition: none !important; }' })); Save.data.theme.recent = ['#112233', '#223344', '#334455']; Save.data.theme.favorites = ['#ff8800', '#00ff88']; Studio.tab = 'colors'; Studio.cat = 'player'; UI.show('studio'); await nap(120); });
    await own(PHONE, '', async (p) => { await start(p); const r = await p.evaluate(async () => { const find = (n) => [...document.querySelectorAll('#studio .side .body .btn')].find((b) => b.textContent === n), body = document.querySelector('#studio .side .body'); find('Randomise everything').scrollIntoView({ block: 'center' }); const q = find('Randomise everything').getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, hits = [], notes = new Set(); for (let i = 0; i < 30; i++) { const e = document.elementFromPoint(x, y).closest('button'); hits.push(e && e.textContent); if (!e) break; e.click(); await nap(5); const w = body.querySelector('.warn'); notes.add(w ? w.textContent.length : 0); } return { hits: [...new Set(hits)], n: hits.length, notes: notes.size }; }); ok(r.hits.join() === 'Randomise everything' && r.n === 30 && r.notes > 1, JSON.stringify(r)); });
    await own(DESK, '', async (p) => { await start(p); const at = (s) => p.evaluate((s) => { const e = document.querySelector('#studio .side .body ' + s); e.focus(); return document.activeElement === e; }, s), is = () => p.evaluate(() => { const e = document.activeElement; return (e.getAttribute('aria-label') || e.textContent).trim(); });
      const out = []; await at('[data-key=ballOutline] .lockbtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(40); out.push(await is()); await p.keyboard.press('Enter'); await p.waitForTimeout(40); out.push(await is(), await p.evaluate(() => Save.data.theme.locks.length)); await at('[data-pal=recent] button:nth-child(3)'); const c = await is(); await p.keyboard.press('Enter'); await p.waitForTimeout(40); out.push(await is() === c, await p.evaluate(() => Studio.get()));
      ok(out.join() === 'Unlock Sphere outline,Lock Sphere outline,0,true,#334455', JSON.stringify([out, c])); });
  });
  await t('2.3.1 colours of one\'s own stay when an unchanged theme is saved, have names of their own, and are missed with a word where there is no room', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const D = Save.data.theme, out = {}, edit = (id, c) => { Main.setTheme(PRESET_BY_ID[id]); UI.show('studio'); Studio.select({ kind: 'color', key: 'ballPrimary' }); Studio.set(c); Studio.persist(); Studio.dirty = false; Studio.close(); };
      UI.prompt = async () => 'Mine'; edit('prism', '#123456'); Main.setTheme(PRESET_BY_ID.vapor || PRESETS[1]); UI.show('studio'); const c = await Studio.saveAs(Studio.draft); out.saved = [!!c, !!D.draft && D.draft.colors.ballPrimary, D.custom.map((x) => x.name).join()]; Studio.fresh = false; Studio.dirty = false; Studio.close();
      edit(PRESETS[1].id, '#222222'); edit('prism', '#333333'); edit(PRESETS[1].id, '#444444'); edit('prism', '#555555'); out.names = D.custom.map((x) => x.name); out.unique = new Set(out.names).size === out.names.length;
      while (D.custom.length < MAX_THEMES) D.custom.push(Object.assign(deepClone(PRESETS[2]), { id: 'custom-x' + D.custom.length, name: 'Own ' + D.custom.length, builtIn: false })); said.length = 0; edit(PRESETS[1].id, '#666666'); out.full = [D.custom.length, said.join()]; return out; }), j = JSON.stringify(r);
    ok(r.saved[0] && r.saved[1] === '#123456' && r.saved[2] === 'Mine', 'the working copy: ' + j); ok(r.unique && r.names.length === 5, 'the names: ' + j); ok(r.full[0] === 200 && /no room/.test(r.full[1]), 'the full library: ' + j);
  }));
  await t('2.3.1 while playing: Unranked stands before the best, the last ten seconds have a ground of their own; hints name the player\'s own keys; the note on readability promises nothing for the score', () => own(DESK, '', async (p) => {
    const r = await p.evaluate(async () => { const S = Save.data, out = {}, H = () => UI._hud, line = () => { UI.updateHud(Main.run, 60); UI.updateHud(Main.run, 60); return [H().pb.textContent, H().left.textContent].filter(Boolean).join(' | '); };
      S.settings.unranked = true; run('daily', { seed: undefined }); out.daily = line(); run('weekly', { seed: undefined }); out.weekly = line(); S.records[run('classic', { seed: undefined }).key] = { best: 987654, dist: 5, time: 5, date: 1, seed: 'A' }; out.classic = line(); S.settings.unranked = false;
      const q = run('timetrial', {}), rgb = (c) => c.match(/[\d.]+/g).map(Number), hex = (v) => '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); const least = () => { UI.updateHud(q, 60); const c = getComputedStyle(H().timer), f = rgb(c.color), b = rgb(c.backgroundColor), a = b.length > 3 ? b[3] : 1; return Math.min(...[0, 128, 255].map((g) => Color.contrast(hex(f), hex(b.slice(0, 3).map((x) => x * a + g * (1 - a)))))); }; q.time = q.timeLimit - 5; out.clock = [+least().toFixed(1), H().timer.className]; Main.quitToMenu();
      const K = S.settings.controls.keys; K.drop = ['KeyF']; K.jump = ['Space']; K.start = ['Space', 'Enter']; UI.show('settings', { tab: 'controls' }); await nap(30); out.hints = [...document.querySelectorAll('#ui .small')].map((e) => e.textContent).filter((x) => /Jump with|Hold/.test(x)); UI.show('tutorial', {}); await nap(30); out.intro = document.querySelector('#ui .tut').textContent.match(/Press [^(]*? to hop/)[0]; K.start = ['KeyN']; K.customize = ['KeyB']; K.fullscreen = ['', '']; K.pause = ['KeyQ']; UI.show('menu'); await nap(30); out.menu = [...['play', 'studio'].map((x) => document.querySelector(`#nav-${x} .key`).textContent), (document.getElementById('menu-fullscreen') || {}).title]; const q2 = run('classic'); UI.show('revive', { run: q2 }); await nap(30); out.offer = document.getElementById('revive-keys').textContent; Main.quitToMenu();
      UI.show('themes'); await nap(30); said.length = 0; document.querySelector('#ui textarea').value = '{"name": "x"'; press('Import code / JSON'); out.json = said.join();
      S.settings.access.contrastProtect = false; const t = deepClone(PRESETS[0]); t.id = 'custom-1'; t.builtIn = false; t.colors.score = t.colors.sky; S.theme.custom = [t]; Main.setTheme(t); Studio.tab = 'colors'; UI.show('studio'); await nap(40); out.note = document.querySelector('.studio .warn').textContent; return out; }), j = JSON.stringify(r);
    ok(/Daily challenge · Unranked$/.test(r.daily) && /^Weekly: .* · Unranked$/.test(r.weekly) && r.classic === 'Unranked best 987,654', 'Unranked: ' + j); ok(/low/.test(r.clock[1]) && r.clock[0] >= 3.5, 'the clock: ' + j);
    ok(r.hints.some((x) => /Jump with Space \/ Enter during a run/.test(x)) && r.hints.some((x) => /^Hold F in the air/.test(x)) && r.intro === 'Press Space to hop' && r.menu[0] === 'N' && r.menu[1] === 'B' && (!r.menu[2] || r.menu[2] === 'Fullscreen') && r.offer === 'Tab chooses a button · Q: no thanks · R: restart', 'the keys: ' + j); ok(/That is not valid JSON/.test(r.json) && !/file/.test(r.json), 'the import: ' + j); ok(/^Readability: The score/.test(r.note) && !/fix/.test(r.note), 'the note: ' + j);
  }));
  await t('2.3.1 Online leaderboards held sideways: the first players are in view, with the browser\'s bar and signed in too; the account stands below them, and above them again once the phone is turned', () => own({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, '?online=local', async (p) => {
    await p.evaluate(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: '* { animation: none !important; }' })); Online.whoami = Online.flush = async () => {}; Online.syncMine = async () => false; Online.st.name = 'Tester'; Online.board = async () => Array.from({ length: 50 }, (_, i) => ({ name: 'Player ' + (i + 1), score: 9000 - i, dist: 900, time: 41 })); Online.mineAt = () => (Online.signedIn() ? 30 : -1); Online.bestAt = () => (Online.signedIn() ? { score: 3417, rank: 31 } : null); });
    const look = () => p.evaluate(async () => { await nap(120); const L = list().getBoundingClientRect(), whole = (e) => { const t = document.createRange(); t.selectNodeContents(e); const k = t.getBoundingClientRect(); return k.top >= L.top - 1 && k.bottom <= L.bottom + 1; }, y = (q) => document.querySelector('#ui ' + q).getBoundingClientRect(), m = document.querySelector('#ui .board-head p'); return { see: [...document.querySelectorAll('#ui tbody tr')].filter((x) => whole(x.cells[1])).length, below: y('.acct-chip').top > y('.online-board').top, best: !m || m.hidden || m.getBoundingClientRect().right <= y('.board-head .btn').left, /* (Safari counts a negative margin as width and puts the modes below the switch: this engine does not) */ beside: y('.tabstrip').top < y('.rank-tabs').bottom && ['marginLeft', 'marginRight'].every((k) => parseFloat(getComputedStyle(document.querySelector('#ui .tabstrip'))[k]) >= 0) }; });
    const out = []; for (const signed of [false, true]) { await p.evaluate((on) => { Online.st.session = on ? { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' } : null; }, signed); for (const [w, h] of [[844, 390], [844, 340], [667, 375]]) { await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => UI.show('online', { key: 'classic' })); out.push(Object.assign({ at: `${w}x${h}${signed ? ' signed in' : ''}` }, await look())); } }
    await p.setViewportSize({ width: 390, height: 651 }); await p.waitForFunction(() => document.querySelector('#ui .acct-chip').getBoundingClientRect().top < document.querySelector('#ui .online-board').getBoundingClientRect().top, null, { timeout: 10000 }).catch(() => {}); /* (it moves with the next picture that is drawn: on a busy machine that took more than a quarter of a second) */ const up = await look(); ok(out.every((x) => x.see >= 1 && x.below && x.best && x.beside) && out[0].see >= 2, JSON.stringify(out)); ok(!up.below && up.see >= 3, 'turned: ' + JSON.stringify(up));
  }));
  await t('2.5.0 the badge of an achievement keeps clear of its words, also at the largest text on the smallest phone', () => own({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, '', async (p) => {
    const r = await p.evaluate(async () => { Save.data.settings.access.textSize = 1.5; Main.applySettings(); run('classic', {}, 30); Main.endRun('finish'); for (const a of ACH) UI.toastAch(a); await nap(60); // (the longest names are among them)
      return [...document.querySelectorAll('.toast')].filter((e) => e.querySelector('svg') && e.offsetWidth).map((e) => { const i = e.querySelector('svg').getBoundingClientRect(), w = e.querySelector('b').getBoundingClientRect(), b = e.getBoundingClientRect(); return [Math.round(w.left - i.right), Math.round(b.right - w.right)]; }); });
    ok(r.length && r.every(([gap, end]) => gap >= 8 && end >= 0), JSON.stringify(r)); }));

  // ---- 2.4.0: the Android app ---------------------------------------------------------------------------------------------
  const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36';
  const served = async (fn) => { const web = await overHttp(); try { await fn(web.url); } finally { web.close(); } }; // (the app is offered on the game's own page only, not in a copy on the disk)
  // what the app lends to its page (class Bridge in android/…/MainActivity.java), as the page sees it. What it keeps outlives the page's own storage
  const lend = () => { const say = (k, r) => (...a) => { calls.push([k, ...a]); return r; }, S = sessionStorage; window.calls = [];
    window.PrismApp = { ready: say('ready'), play: say('play'), awake: say('awake'), share: say('share', true), textSize: () => +(S.getItem('app-text') || 1), keep: (n, x) => { calls.push(['keep', n]); S.setItem('app-' + n, x); }, kept: (n) => S.getItem('app-' + n) || '',
      save: (n, type, d) => { calls.push(['save', n, type, d]); return window.__place !== undefined ? window.__place : /^image/.test(type) ? 'Pictures/Prism Descent' : 'Download'; }, incoming: () => { const s = S.getItem('app-in') || ''; S.removeItem('app-in'); return s; } };
    for (const k of (S.getItem('app-without') || '').split(' ')) if (k) window.PrismApp[k] = undefined; for (const k of (S.getItem('app-fails') || '').split(' ')) if (k) window.PrismApp[k] = () => { throw new Error('Java exception was raised during method invocation'); }; };
  const INAPP = Object.assign({ userAgent: ANDROID.replace('K)', 'K; wv)') + ' PrismDescentApp/1', lend }, PHONE);

  await t('2.4.0 the Android app is offered on Android phones and tablets only, as the last thing in the menu; a tap opens the page with the steps, and Back leads back', () => served(async (at) => {
    await own(Object.assign({ userAgent: ANDROID, at }, PHONE), '', async (p) => {
      const r = await p.evaluate(async () => { const o = { who: {} }, W = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', set = (ua, n) => { for (const [k, v] of [['userAgent', ua], ['maxTouchPoints', n]]) Object.defineProperty(navigator, k, { value: v, configurable: true }); }, real = navigator.userAgent;
        const m = () => document.getElementById('menu'), card = () => m().querySelector('.app-card'); UI.show('menu'); await nap(60);
        { const c = card(), rest = [...m().querySelectorAll('button, a, h1, h4, p, .card, .menu-stats')].filter((e) => e.offsetParent && !c.contains(e) && !e.contains(c)); o.below = rest.filter((e) => e.getBoundingClientRect().bottom > c.getBoundingClientRect().top).map((e) => e.textContent.slice(0, 30)); m().scrollTop = 1e6; const b = c.getBoundingClientRect(); o.whole = b.top >= 0 && b.bottom <= innerHeight; o.button = document.getElementById('menu-app').textContent; }
        for (const [n, ua, touches = 5] of [['Android phone', real], ['Samsung browser', real.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/')], ['Firefox', 'Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0'], ['tablet', 'Mozilla/5.0 (X11; Linux x86_64) ' + W], ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'], ['iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'],
          ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + W], ['Chromebook', 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ' + W], ['headset', 'Mozilla/5.0 (Linux; Android 14; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/40.0 Chrome/136.0.0.0 Safari/537.36'], ['television', 'Mozilla/5.0 (Linux; Android 14; TV) ' + W, 0]]) { set(ua, touches); UI.show('menu'); o.who[n] = !!card(); }
        set(real, 5); UI.show('settings', { tab: 'data' }); o.settings = !!document.getElementById('data-app'); document.getElementById('data-app').click(); await nap(60); o.from = [UI.current]; UI.back(); await nap(60); o.from.push(UI.current, !!document.getElementById('data-app')); UI.back(); await nap(60); o.from.push(UI.current); /* (and after another tab has saved: the page is built again) */ UI.show('settings', { tab: 'data' }); document.getElementById('data-app').click(); await nap(60); Main._stale = true; Main.comeBack(); await nap(60); o.from.push(UI.current); UI.back(); await nap(60); o.from.push(UI.current); UI.show('menu'); await nap(60); document.getElementById('menu-app').click(); await nap(200); o.open = UI.current;
        const L = document.getElementById('app-load'); o.load = [new URL(L.href).pathname, L.download, L.textContent]; o.steps = [...document.querySelectorAll('#ui ol.steps > li')].map((e) => e.querySelector('b').textContent); o.scan = document.querySelectorAll('#ui ol.steps > li')[3].innerText.replace(/\s+/g, ' '); o.note = !!document.querySelector('.app-note'); o.bring = !!document.getElementById('app-bring'); history.back(); await nap(250); o.back = UI.current;
        set(real.replace('K)', 'SM-S921B; wv)'), 5); UI.show('android'); o.wv = (document.querySelector('.app-note') || {}).textContent; { const real = window.copyText, b = document.querySelector('.app-note .btn'); window.copyText = async (t) => { o.copied = t.replace(/^https?:\/\/[^/]+/, ''); return true; }; b.click(); await nap(60); o.copied += ' ' + b.textContent; window.copyText = real; } set(o.iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1', 5); UI.show('android'); o.other = (document.querySelector('.app-note') || {}).textContent; set(o.iphone + ' Instagram 300.0.0', 5); UI.show('android'); o.insta = document.querySelector('.app-note').textContent === o.other;
        // what only an Android browser can do is offered there alone; and its menu looks as it does in that browser
        const xp = Save.data.progress.xp; Save.data.progress.xp = 500; const what = (ua, n = 5) => { set(ua, n); UI.show('android'); const t = document.getElementById('ui').textContent; return [!!document.getElementById('app-bring'), /Without a file/.test(t), (t.match(/\(⋮\)/g) || []).length, (t.match(/\(≡\)/g) || []).length].join(); };
        o.only = [what(o.iphone), what('Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + W, 0), what(real), what(real.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/'))]; set(real, 5);
        { const S = UI.standalone; UI.standalone = () => true; UI.show('android'); o.home = /Without a file/.test(document.getElementById('ui').textContent); UI.standalone = S; } { const { enabled, signedIn } = Online; Online.enabled = () => true; o.account = [true, false].map((v) => { Online.signedIn = () => v; UI.show('android'); return /Your account is not sent: sign in again in the app\./.test(document.getElementById('ui').textContent); }); Object.assign(Online, { enabled, signedIn }); }
        Save.data.progress.xp = xp; UI.show('menu'); return o; }), j = JSON.stringify(r); ok(r.only.join(' ') === 'false,false,1,0 false,false,1,0 true,true,2,0 true,true,0,2', 'on an iPhone, a computer, in Chrome, in Samsung\'s browser: ' + j); ok(r.insta, 'an iPhone inside another app is told to change the browser: ' + j);
      ok(!r.below.length && r.whole && r.button === 'Get the app', 'the card: ' + j); ok(JSON.stringify(Object.entries(r.who).filter(([, v]) => v).map(([k]) => k)) === '["Android phone","Samsung browser","Firefox","tablet"]', 'offered to: ' + j);
      ok(r.settings && r.open === 'android' && r.load.join() === '/app/PrismDescent.apk,PrismDescent.apk,Download the app' && r.steps.join() === 'Download,Open,Allow,Install,Play' && /Tap Install\. .*tap Scan app, then Install\. .*tap More details, not “Got it”, then Install anyway\.$/.test(r.scan) && !r.note && !r.bring && r.back === 'menu', 'the page: ' + j); ok(/inside another app/.test(r.wv) && /for Android phones and tablets/.test(r.other) && r.copied === '/?android Copied', 'the notes: ' + j); ok(r.from.join() === 'android,settings,true,menu,android,settings', 'from Settings and back: ' + j); ok(r.home === false, 'a game that is on the Home screen is told to go there: ' + j); ok(r.account.join() === 'true,false', 'signed in: the progress goes without the account: ' + j);
    });
    for (const [q, note] of [['?android', false], ['?android=missing', true]]) await own(Object.assign({ userAgent: ANDROID, at }, PHONE, { q }), '', async (p) => { await p.goto(at + q); await p.waitForFunction(() => typeof Main !== 'undefined' && UI.current === 'android', null, { timeout: 60000 }); const s = await p.evaluate(async () => { const o = [location.search, /not installed yet/.test(document.getElementById('ui').textContent)]; UI.back(); await new Promise((f) => setTimeout(f, 200)); UI.show('android'); return [...o, UI.current, /not installed yet/.test(document.getElementById('ui').textContent)]; }); ok(s.join() === ['', note, 'android', false].join(), q + ': ' + s);
      // (Back leads to the entry before: that one kept the address, and every reload opened the page again, with "not installed yet")
      await p.goto(at + q); await p.waitForFunction(() => typeof Main !== 'undefined' && UI.current === 'android', null, { timeout: 60000 }); await p.evaluate(() => { history.back(); }); await p.waitForFunction(() => UI.current === 'menu', null, { timeout: 5000 }); const behind = await p.evaluate(() => location.search); await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current, null, { timeout: 60000 }); const then = await p.evaluate(() => UI.current); ok(behind === '' && then === 'menu', q + ', back and a reload: ' + [behind, then]); });
    await own(Object.assign({ userAgent: ANDROID.replace('Linux; Android 10; K', 'X11; Linux x86_64').replace('Mobile ', ''), at }, DESK, { hasTouch: true }), '', async (p) => { const s = await p.evaluate(() => { const o = [navigator.maxTouchPoints > 0, App.offer()], as = (...yes) => { window.matchMedia = (q) => ({ matches: yes.includes(q) }); return [App.offer(), UI.touchOnly()]; }; /* (it has a mouse, a tablet a pen: this browser cannot pretend either) */ return [...o, ...as('(pointer: fine)', '(any-pointer: coarse)', '(any-pointer: fine)', '(hover: hover)'), ...as('(pointer: coarse)', '(any-pointer: fine)', '(hover: hover)')]; }); ok(s.join() === 'true,true,false,false,true,true', 'a computer with Linux, a touchscreen and a mouse; a tablet with a pen, whose mouse has not moved: ' + s); });
    await own(Object.assign({ userAgent: ANDROID }, PHONE), '', async (p) => { ok(!(await p.evaluate(() => App.offer())), 'offered in a copy on the disk'); });
    // the one-file copy on a web server of somebody: there is no file to download beside it
    { const m = await browser.newContext(Object.assign({ userAgent: ANDROID }, PHONE)), p = await m.newPage(), one = fs.readFileSync(path.join(path.dirname(FILE), 'dist', 'PrismDescent.html'), 'utf8'); try { await p.route((u) => u.href === at, (r) => r.fulfill({ contentType: 'text/html', body: one })); await p.goto(at); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 }); const s = await p.evaluate(() => [!!window.PD_STANDALONE, App.android(), App.offer(), !!document.querySelector('.app-card')]); ok(s.join() === 'true,true,false,false', 'offered in the one-file copy on a web server: ' + s); } finally { await m.close(); } }
    // small things of the page: no connection, the browser's own way, the address for somebody's Android phone
    await own(Object.assign({ userAgent: ANDROID, at }, PHONE), '', async (p) => { const r = await p.evaluate(async () => { const o = {}, copy = window.copyText; UI.show('android'); Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); let stopped = null; document.addEventListener('click', (e) => { stopped = e.defaultPrevented; e.preventDefault(); }, { once: true }); const k = said.length; document.getElementById('app-load').click(); o.off = [stopped, said.slice(k).join()]; Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
        let n = 0; const by = () => [...document.querySelectorAll('#ui button')].find((e) => e.textContent === 'Install from the browser'); o.none = !!by(); UI.installEvt = { prompt() { n++; } }; UI.show('settings', { tab: 'data' }); o.beside = !!by(); UI.show('android'); { const F = UI.fullscreen; let left = 0; UI.fullscreen = () => { left++; }; document.addEventListener('click', (e) => e.preventDefault(), { once: true }); document.getElementById('app-load').click(); Object.defineProperty(document, 'fullscreenElement', { value: document.body, configurable: true }); document.addEventListener('click', (e) => e.preventDefault(), { once: true }); document.getElementById('app-load').click(); delete document.fullscreenElement; UI.fullscreen = F; o.left = left; } UI.show('android'); by().click(); o.own = n; UI.installEvt = null; Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1', configurable: true }); UI.show('android'); window.copyText = async (t) => { o.copied = t.replace(/^https?:\/\/[^/]+/, ''); return true; }; [...document.querySelectorAll('#ui .app-note button')].pop().click(); await nap(60); window.copyText = copy; return o; }), j = JSON.stringify(r);
      ok(r.off[0] === true && /needs a connection/.test(r.off[1]) && !r.none && r.beside && r.left === 1 && r.own === 1 && r.copied === '/?android', 'small things of the page: ' + j); });
  }));

  await t('2.4.0 the progress goes from the browser to the app in a link: the whole save, without the ghosts where it would be too long, and not at all where that does not help', () => served((at) => own(Object.assign({ userAgent: ANDROID, at }, PHONE), '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, D = Save.data; D.progress.xp = 24500; D.wallet.shards = 909; D.records.classic = { best: 45210, dist: 5210, time: 131, speed: 60, date: 1, seed: 'Ä' }; D.records.practice = { best: 999999, dist: 1, time: 1, speed: 1, date: 1, seed: '' };
      const tapped = async () => { const a = document.getElementById('app-bring'), short = a.getAttribute('href'); let l = ''; document.addEventListener('click', (e) => { l = a.href; e.preventDefault(); }, { once: true }); a.click(); await nap(20); return [l, short, a.getAttribute('href')]; };
      o.sum = App.sum(D).replace(/\u00a0/g, ' '); UI.show('android'); await nap(300); const a = document.getElementById('app-bring'), [link, ...idle] = await tapped(); o.idle = idle.join(); o.says = document.getElementById('ui').textContent.replace(/\u00a0/g, ' ').includes('Level 45 · best 45,210 · 909 shards'); o.form = /^intent:\/\/bring\?d=[\w-]+#Intent;scheme=prismdescent;package=io\.github\.thetwinsagez_bit\.prismdescent;S\.browser_fallback_url=([^;]+);end$/.exec(link); o.form = o.form && decodeURIComponent(o.form[1]); o.on = !a.hasAttribute('aria-disabled');
      const read = async (l) => JSON.parse(await App.unpack(/d=([\w-]+)/.exec(l)[1])); { const x = await read(link); o.same = JSON.stringify(x) === Save.exportText(); }
      const text = Save.exportText, noise = Array.from(crypto.getRandomValues(new Uint8Array(60000)), (b) => String.fromCharCode(33 + b % 90)).join('').repeat(1), long = Array.from({ length: 5 }, (_, i) => Array.from(crypto.getRandomValues(new Uint8Array(60000)), (b) => String.fromCharCode(33 + b % 90)).join('')).join('') + noise;
      Save.exportText = () => { const x = JSON.parse(text()); x.save.ghosts = { classic: long }; return JSON.stringify(x); }; { const l = await App.link(), x = await read(l); o.long = [l.length <= 180000, JSON.stringify(x.save.ghosts), x.save.wallet.shards]; }
      Save.exportText = () => JSON.stringify({ format: 'prism-descent-save', save: { much: long } }); o.much = await App.link(); UI.show('android'); for (let i = 0; i < 100 && document.getElementById('app-bring'); i++) await nap(50); o.instead = [!document.getElementById('app-bring'), /Copy save data/.test(document.getElementById('ui').textContent)]; Save.exportText = text;
      const plain = await (async () => { const C = window.CompressionStream; window.CompressionStream = undefined; try { return await App.pack('{"a":"ü"}'); } finally { window.CompressionStream = C; } })(); o.plain = [plain[0], await App.unpack(plain)]; const bad = async (d) => { try { await App.unpack(d); return 'read'; } catch (e) { return 'no'; } }; o.bad = [await bad('zAAAA'), await bad('x1'), await bad(await App.pack('0'.repeat(9e6)))];
      // a run that waits would be gone with the page: first the run, then the progress
      Main.startRun('classic', { instant: true, seed: 'X' }); await nap(100); Main.pause(); UI.show('settings', { tab: 'data' }); document.getElementById('data-app').click(); await nap(100); o.waits = [Main.state, !!document.getElementById('app-bring'), /Finish your run first/.test(document.getElementById('ui').textContent)]; Main.quitToMenu(); UI.show('android'); await nap(200); o.waits.push(!!document.getElementById('app-bring')); return o; }), j = JSON.stringify(r).slice(0, 900); ok(r.waits.join() === 'paused,false,true,true', 'with a run that waits: ' + r.waits);
    ok(r.sum === 'Level 45 · best 45,210 · 909 shards' && r.says && r.on && r.form === at + '?android=missing' && r.same && r.idle === '#,#', 'the link, on the page for the tap alone: ' + j); ok(r.long.join() === 'true,{},909' && r.much === '' && r.instead.join() === 'true,true', 'a long one: ' + j); ok(r.plain.join() === 'j,{"a":"ü"}' && r.bad.join() === 'no,no,no', 'reading: ' + j);
  })));

  await t('2.4.0 in the app: no offer and no Fullscreen, its own words in Settings; the phone\'s sheet, its photos and Downloads; the edges during a run, the screen during a replay', () => served((at) => own(Object.assign({ at }, INAPP), '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, of = (k) => calls.filter((c) => c[0] === k), txt = () => document.getElementById('ui').textContent; UI.show('menu'); o.menu = [App.inside, of('ready').length, !!document.querySelector('.app-card'), UI.canFullscreen(), /Fullscreen/.test(txt()), UI.standalone()];
      UI.show('settings', { tab: 'data' }); o.data = [/saved automatically in this app\./.test(txt()), /This is the Android app/.test(txt()), /standalone HTML/.test(txt()), !!document.getElementById('data-app')]; UI.show('settings', { tab: 'gfx' }); o.gfx = /Fullscreen/.test(txt());
      Ads.use({ name: 'x', rewarded: () => Promise.resolve(true), banner: () => 50 }); o.ads = Ads.enabled(); // (no ad's frame may see PrismApp)
      UI.show('account'); o.link = [/cannot sign the app in/.test(UI.linkBlocked() || ''), [...document.querySelectorAll('#ui button')].some((e) => /sign-in link/i.test(e.textContent))];
      Save.data.theme.custom = [Object.assign(deepClone(PRESETS[0]), { id: 'custom-u', name: 'Grün 🌈', builtIn: false })]; UI.show('settings', { tab: 'data' }); press('Download save'); { const c = of('save').pop(), x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c[3]), (q) => q.charCodeAt(0)))); o.file = [/^prism-descent-save-[\d-]+\.json$/.test(c[1]), c[2], x.save.theme.custom[0].name, said.slice(-1)[0]]; }
      const n = of('play').length, told = async (k) => { for (let i = 0; i < 100 && of('play').length < n + k; i++) await nap(50); await nap(60); }; /* (with the next picture, which can take a slow machine a while) */ run('classic'); await told(1); o.play = [of('play').slice(n).map((c) => c[1]).join()]; Main.pause(); await told(2); o.play.push(of('play').slice(n).map((c) => c[1]).join()); Main.resume(); await nap(100); const R = Main.run; Main.state = 'playing'; for (let i = 0; i < 90; i++) Main.update(1 / 60);
      Main.takeScreenshot(); await nap(100); { const c = of('save').pop(); o.shot = [c[2], c[3].slice(0, 5), said.slice(-6).reverse().find((x) => /^Saved/.test(x))]; } window.__place = 'ask'; { const k = said.length; Main.takeScreenshot(); await nap(100); o.ask = said.length - k; } window.__place = ''; { const k = said.length; Main.takeScreenshot(); await nap(100); o.failed = said.slice(k).join('|'); } window.__place = undefined;
      Main.endRun('crash'); await nap(100); UI.shareCard(R, Main.lastSummary); for (let i = 0; i < 40 && !of('share').length; i++) await nap(50); { const c = of('share').pop() || []; o.share = [/\.png$/.test(c[1]), c[2], (c[3] || '').slice(0, 5), /^Prism Descent — Classic: /.test(c[4])]; }
      const b = [...document.querySelectorAll('#ui button')].find((x) => /Watch replay/.test(x.textContent)); const last = () => String((of('play').pop() || [])[1]), edges = async (want) => { for (let i = 0; i < 100 && last() !== want; i++) await nap(50); return last(); }; o.edges = [last()]; let locks = 0; if (navigator.wakeLock) navigator.wakeLock.request = () => { locks++; return Promise.reject(new Error('no')); }; if (b) b.click(); await nap(300); o.replay = [Main.state, of('awake').map((c) => c[1]).join()]; o.edges.push(await edges('true')); UI.back(); await nap(100); o.replay.push(of('awake').map((c) => c[1]).join()); o.locks = [!!navigator.wakeLock, locks].join(); o.edges.push(await edges('false'));
      // (a finger that turns the camera begins at the edge as often as one that steers: photo mode, too)
      run('classic'); await edges('true'); Main.pause(); o.edges.push(await edges('false')); document.getElementById('pause-photo').click(); await nap(60); o.edges.push(UI.current, await edges('true')); UI.back(); o.edges.push(await edges('false'), UI.current); Main.quitToMenu(); return o; }), j = JSON.stringify(r);
    ok(r.menu.join() === '1,1,false,false,false,true' && r.data.join() === 'true,true,false,false' && !r.gfx && r.ads === false && r.link.join() === 'true,false', 'the words, no ads, no sign-in link: ' + j); ok(r.file.join() === 'true,application/json,Grün 🌈,Saved in Downloads' && r.shot.join() === 'image/png,iVBOR,Saved in Pictures › Prism Descent' && r.ask === 0 && /blocked|not/i.test(r.failed), 'files: ' + j);
    ok(r.play[0] === 'true' && r.play[1] === 'true,false' && r.share.join() === 'true,image/png,iVBOR,true', 'the run, the sheet: ' + j); ok(r.replay[0] === 'replay' && /true$/.test(r.replay[1]) && /false$/.test(r.replay[2]), 'the replay: ' + j); ok(r.edges.join() === 'false,true,false,false,photo,true,false,pause', 'the edges in a replay and in photo mode: ' + j); ok(r.locks === 'true,0', 'the browser is asked to keep the screen on, too: ' + j);
    // (also not the frame of a provider that was there before the game started: a portal's lines stand after the game's own. The same page in a browser shows it, so the test is one)
    const page0 = fs.readFileSync(FILE, 'utf8'), ad = '<script>window.__ad = 0; Ads.use({ name: "x", rewarded: () => Promise.resolve(true), banner(slot, el) { window.__ad++; el.append(document.createElement("iframe")); return 50; } });<' + '/script>';
    for (const [who, want] of [[INAPP, 'false,false,0,0'], [Object.assign({ userAgent: ANDROID }, PHONE), 'true,true,2,2']]) { const m = await browser.newContext((({ lend, ...x }) => x)(who)), q = await m.newPage(); if (who.lend) await m.addInitScript(who.lend); try { await q.route((u) => u.href === at, (x) => x.fulfill({ contentType: 'text/html', body: page0.replace('<script>/* main.js */', () => ad + '<script>/* main.js */') })); await q.goto(at); await q.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), null, { timeout: 60000 }); await q.waitForTimeout(300); const s = await q.evaluate(() => { Ads.update(); return [Ads.enabled(), Ads.canReward(), window.__ad, document.querySelectorAll('iframe').length].join(); }); ok(s === want, 'a provider that was there first, ' + (who.lend ? 'in the app: ' : 'in a browser: ') + s); } finally { await m.close(); } }
  })));

  await t('2.4.0 in the app the save is kept at once and comes back where the page\'s own storage is behind or empty; the phone\'s large letters count at the first start', () => served((at) => own(Object.assign({ at }, INAPP), '', async (p) => {
    const again = async (fn) => { await p.evaluate(fn); await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 }); return p.evaluate(() => [Save.data.wallet.shards, App.n, Save.status]); }, out = {};
    out.kept = await p.evaluate(() => { Save.data.wallet.shards = 77; Save.write(); const k = sessionStorage.getItem('app-save'), i = k.indexOf(' '); return [+k.slice(0, i) === App.n, JSON.parse(k.slice(i + 1)).wallet.shards, localStorage.getItem(SAVE_KEY + '-n') === String(App.n)]; });
    out.empty = await again(() => { addEventListener('pagehide', () => localStorage.clear()); }); // (a new phone, or a web view that lost its storage)
    out.behind = await again(() => { Save.data.wallet.shards = 80; Save.write(); addEventListener('pagehide', () => { const o = JSON.parse(localStorage.getItem(SAVE_KEY)); o.wallet.shards = 1; localStorage.setItem(SAVE_KEY, JSON.stringify(o)); localStorage.setItem(SAVE_KEY + '-n', String(App.n - 2)); }); });
    out.ahead = await again(() => { Save.data.wallet.shards = 90; Save.write(); addEventListener('pagehide', () => { const k = sessionStorage.getItem('app-save'); sessionStorage.setItem('app-save', '1 ' + k.slice(k.indexOf(' ') + 1).replace('"shards":90', '"shards":2')); }); });
    out.broken = await again(() => { Save.data.wallet.shards = 91; Save.write(); addEventListener('pagehide', () => { sessionStorage.setItem('app-save', '99999 {"v":'); }); });
    out.damaged = await again(() => { Save.data.wallet.shards = 94; Save.write(); addEventListener('pagehide', () => { localStorage.setItem(SAVE_KEY, localStorage.getItem(SAVE_KEY).slice(0, 200)); }); }); // (the count says that both are the same)
    // no room for a save that grew: the page's own stays behind, and the app's copy is the one that is used, for as long as there is none
    out.full = [await again(() => { Save.data.wallet.shards = 95; Save.write(); const L = localStorage; L.setItem('fill', ''); let n = 4e6; while (n > 40) try { L.setItem('fill', L.getItem('fill') + 'x'.repeat(n)); } catch (e) { n = n >> 1; } Save.data.wallet.shards = 96; Save.data.theme.custom = Array.from({ length: 6 }, (_, i) => Object.assign(deepClone(PRESETS[0]), { id: 'custom-f' + i, name: 'Full ' + i, builtIn: false })); sessionStorage.setItem('wrote', String(Save.write())); }), await p.evaluate(() => { const o = [sessionStorage.getItem('wrote'), JSON.parse(localStorage.getItem(SAVE_KEY)).wallet.shards, /storage (is unavailable|off)/i.test(document.getElementById('app').textContent)]; UI.show('settings', { tab: 'data' }); o.push(/saved automatically in this app\./.test(document.getElementById('ui').textContent)); return o; })]; // (and no word that nothing is kept)
    out.more = [(await again(() => { Save.data.wallet.shards = 97; Save.write(); }))[0], (await again(() => { localStorage.removeItem('fill'); }))[0], await p.evaluate(() => { Save.write(); return [Save.status, JSON.parse(localStorage.getItem(SAVE_KEY)).wallet.shards, Save.data.theme.custom.length]; })];
    // (the copy of the page inside the app is older than the save: on a new phone, at a first start without a connection)
    await again(() => { Save.data.wallet.shards = 92; Save.write(); addEventListener('pagehide', () => { const k = sessionStorage.getItem('app-save'), o = JSON.parse(k.slice(k.indexOf(' ') + 1)); o.v = 9; o.friends = { ana: 1 }; o.wallet.gems = 3; o.settings.access.later = 'x'; o.settings.controls.keys.later = 5; o.settings.controls.keys.jump = ['KeyJ']; o.progress.achievements.later = 5; o.records.bad = 'no record'; localStorage.clear(); sessionStorage.setItem('app-save', '500 ' + JSON.stringify(o)); }); });
    out.later = await p.evaluate(() => { Save.data.settings.timeTrial = 90; Save.write(); const own = JSON.parse(localStorage.getItem(SAVE_KEY)), kept = JSON.parse(sessionStorage.getItem('app-save').replace(/^\d+ /, '')), of = (o) => [o.v, JSON.stringify(o.friends), o.wallet.gems, o.wallet.shards, o.settings.access.later, o.progress.achievements.later, o.settings.timeTrial, 'bad' in o.records, o.settings.controls.keys.jump, 'later' in o.settings.controls.keys].join(); UI.show('settings', { tab: 'controls' }); const at = UI.current; UI.show('menu'); return [App.n, of(own), of(kept), at]; }); // (an unknown action among the keys stopped the settings)
    out.text = []; for (const [size, first] of [['1.3', true], ['1.3', false], ['2', true], ['0.85', true]]) { await p.evaluate(([size, first]) => { sessionStorage.setItem('app-text', size); if (first) addEventListener('pagehide', () => { localStorage.clear(); sessionStorage.removeItem('app-save'); }); else { Save.data.settings.access.textSize = 1; Save.write(); } }, [size, first]); await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && UI.current === 'menu', null, { timeout: 60000 }); out.text.push(await p.evaluate(() => Save.data.settings.access.textSize)); }
    const j = JSON.stringify(out); ok(out.kept.join() === 'true,77,true' && out.empty[0] === 77 && out.empty[2] === 'ok' && out.behind[0] === 80 && out.ahead[0] === 90 && out.broken[0] === 91 && out.damaged[0] === 94 && out.damaged[2] === 'ok', 'the save: ' + j); ok(out.full[0][0] === 96 && out.full[1].join() === 'false,95,false,true' && out.more.join() === '97,97,ok,97,6', 'no room in the storage of the page: ' + j); ok(out.later.join('|') === '501|9,{"ana":1},3,92,x,5,90,false,KeyJ,false|9,{"ana":1},3,92,x,5,90,false,KeyJ,false|settings', 'a save of a later version: ' + j); ok(out.text.join() === '1.3,1,1.5,1', 'the letters: ' + j);
  })));

  await t('2.4.0 in the app: a newer file is offered as an update, with the steps of one; what the app does not know or cannot do does not stop the game', () => served((at) => own(Object.assign({ at }, INAPP), '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, card = () => document.querySelector('#menu .app-card'); UI.show('menu'); o.none = !!card(); App.BRIDGE = App.inside + 1; UI.show('menu'); await nap(60); const c = card(); o.card = [c.textContent, c === document.querySelector('#menu .panel, #menu').querySelectorAll('.card')[document.querySelectorAll('#menu .card').length - 1]]; document.getElementById('menu-app').click(); await nap(150);
      const L = document.getElementById('app-load'), U = document.getElementById('ui').textContent; o.plain = !L.hasAttribute('download'); o.page = [UI.current, new URL(L.href).pathname, /How to update it/.test(U), /Your progress stays/.test(U), /among your apps/.test(U), !!document.getElementById('app-bring'), !!document.querySelector('.app-note')]; o.steps = [...document.querySelectorAll('#ui ol.steps > li')].map((e) => e.querySelector('b').textContent).join(); o.tap = [...document.querySelectorAll('#ui ol.steps > li')][3].textContent.slice(0, 18); return o; }), j = JSON.stringify(r);
    ok(!r.none && /newer version of this app.*Update the app$/.test(r.card[0]) && r.card[1], 'the card: ' + j); ok(r.page.join() === 'android,/app/PrismDescent.apk,true,true,false,false,false' && r.steps === 'Download,Open,Allow,Update,Play' && /Tap Update/.test(r.tap), 'the page: ' + j); ok(r.plain, 'the web view would load the file itself, and says nothing where that fails');
    const all = 'ready play awake share save textSize keep kept incoming'; for (const how of ['app-without', 'app-fails']) {
      await p.evaluate(([how, all]) => { sessionStorage.removeItem('app-without'); sessionStorage.removeItem('app-fails'); sessionStorage.setItem(how, all); }, [how, all]); await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 });
      const s = await p.evaluate(async () => { const nap = (ms) => new Promise((f) => setTimeout(f, ms)), o = []; Save.data.settings.tutorialDone = true; Save.data.wallet.shards = 33; o.push(Save.write(), JSON.parse(localStorage.getItem(SAVE_KEY)).wallet.shards, Save.data.settings.access.textSize); Main.startRun('classic', { instant: true, seed: 'APP' }); Main.run.invincible = true; for (let i = 0; i < 100 && !(Main.state === 'playing' && Main.run.time > 0.2); i++) await nap(50); o.push(Main.state, Main.run.time > 0.2); Main.takeScreenshot(); await nap(60); Main.endRun('crash'); await nap(100); UI.shareCard(Main.run, Main.lastSummary); await nap(400); PrismIncoming(); App.awake(true); UI.show('menu'); await nap(100); return [...o, UI.current].join(); });
      ok(s === 'true,33,1,playing,true,menu', how + ': ' + s); }
  })));

  await t('2.4.0 in the app Back goes one step back from everywhere and is left to the phone on the menu alone; no entry is added to the history', () => served((at) => own(Object.assign({ at }, INAPP), '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, n = history.length, B = async () => { const x = PrismBack(); await nap(60); return [x, Main.state, UI.current, !!UI.modal].join(' '); }; UI.show('menu'); o.menu = await B(); UI.show('settings', { tab: 'data' }); UI.confirm('Sure?', 'Yes'); o.question = await B(); o.settings = await B(); UI.show('android'); o.page = await B();
      run('classic'); o.run = await B(); UI.show('settings'); o.fromPause = await B(); o.pause = await B(); Main.resume(); Main.state = 'playing'; Main.endRun('crash'); await nap(60); UI.openAccount(() => UI.show('results', { run: Main.run, sum: Main.lastSummary })); await nap(60); o.account = await B(); o.results = await B(); o.after = await B(); o.added = history.length - n; return o; }), j = JSON.stringify(r);
    ok(r.menu === 'false menu menu false' && r.question === 'true menu settings false' && r.settings === 'true menu menu false' && r.page === 'true menu menu false' && r.run === 'true paused pause false' && r.fromPause === 'true paused pause false' && r.pause === 'true paused pause false', 'Back: ' + j); ok(r.account === 'true over results false' && r.results === 'true menu menu false' && r.after === 'false menu menu false' && r.added === 0, 'Back at the end: ' + j);
  })));

  await t('2.4.0 in the app what the browser hands over is asked about first, then taken; a link to the game waits for the run; nonsense is answered', () => served((at) => own(Object.assign({ at }, INAPP), '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, box = () => (document.querySelector('.dialog') || {}).textContent, hand = (s) => { sessionStorage.setItem('app-in', s); PrismIncoming(); }, until = async (f) => { for (let i = 0; i < 60 && !f(); i++) await nap(50); return f(); }, D = Save.data;
      D.wallet.shards = 909; D.progress.xp = 24500; const l = 'prismdescent://bring?d=' + await App.pack(Save.exportText()); D.wallet.shards = 5; D.progress.xp = 100; Save.write();
      const red = () => [...document.querySelectorAll('.dialog .btn')].pop().className.replace(/\bbtn\b/, '').trim(); hand(l); o.asks = (await until(box) || '').replace(/\u00a0/g, ' '); o.red = [red()]; document.querySelector('.dialog .btn').click(); await nap(100); o.no = Save.data.wallet.shards;
      { const D = Save.data, R = D.records; D.wallet.shards = 0; D.progress.xp = 0; D.records = {}; hand(l); await until(box); o.red.push(red()); document.querySelector('.dialog .btn').click(); await nap(100); D.wallet.shards = 5; D.progress.xp = 100; D.records = R; } hand(l); await until(box); [...document.querySelectorAll('.dialog .btn')].pop().click(); await until(() => Save.data.wallet.shards === 909); o.yes = [Save.data.wallet.shards, Save.data.progress.xp, UI.current, said.slice(-1)[0]];
      for (const s of ['prismdescent://bring?d=zAAAA', 'prismdescent://bring?d=' + await App.pack('{"format":"else"}'), 'prismdescent://bring?d=' + await App.pack('{"format":"prism-descent-save","save":null}'), 'prismdescent://bring?d=' + await App.pack('{"format":"prism-descent-save","save":[1]}')]) { const k = said.length; hand(s); await until(() => said.length > k); (o.bad = o.bad || []).push(said.slice(k).join('|') + !!box()); } { const k = said.length; hand('prismdescent://other?x=1'); await nap(200); o.other = [said.length - k, !!box()]; }
      run('classic'); hand(l); await nap(900); o.during = [Main.state, !!box()]; Main.pause(); const ends = async () => { const a = /too: .* shards\. The run that waits here ends\./.test((await until(box) || 'The run').replace(/\u00a0/g, ' ')); UI.closeModal(); return a; }; o.then = await ends(); Main.quitToMenu();
      { const offer = [Main.offerRevive, Main.canOffer]; Main.offerRevive = window.__offerRevive; Main.canOffer = () => true; const w = run('classic'), st = w.st; st.alive = false; st.cause = 'wall'; st.deathS = st.s; st.deathX = st.x; st.deathH = st.h; Main.die(w, 'wall', Track.world(st.s, st.x, st.h, [0, 0, 0])); await until(() => Main.state === 'revive'); await nap(600); hand(l); o.says = [Main.state, await ends()]; [Main.offerRevive, Main.canOffer] = offer; Main.quitToMenu();
        run('classic'); Main.endRun('crash'); await until(() => UI.current === 'results'); await nap(600); hand(l); o.says.push(UI.current, await ends()); [...document.querySelectorAll('#ui button')].find((b) => /Watch replay/.test(b.textContent)).click(); await until(() => Main.state === 'replay'); await nap(600); hand(l); o.says.push(Main.state, await ends()); Main.quitToMenu(); }
      run('classic'); Main.state = 'dying'; Main.deadT = -60; hand(l); await nap(900); o.crash = [Main.state, !!box()]; Main.quitToMenu(); o.crash.push(/The run that waits/.test(await until(box) || 'The run that waits')); UI.closeModal(); return o; }), j = JSON.stringify(r);
    ok(/browser\? Level 45 · 909 shards\. It replaces everything in this app, settings and themes, too: Level \d · 5 shards\./.test(r.asks) && r.no === 5 && r.yes.join() === '909,24500,menu,Your progress from the browser is here.', 'the progress: ' + j); ok(r.bad.length === 4 && r.bad.every((x) => /could not be read/.test(x) && /false$/.test(x)) && r.other.join() === '0,false' && r.during.join() === 'playing,false' && r.then, 'the rest: ' + j); ok(r.says.join() === 'revive,true,results,false,replay,false', 'is there a run that waits: ' + r.says); ok(!/run that waits/.test(r.asks) && r.crash.join() === 'dying,false,false' && r.red.join() === 'danger,primary', 'the button, and the second of a crash: ' + j);
    // what comes with the progress is there at once: its theme, its letters, its shards in the menu
    const s = await p.evaluate(async () => { const o = JSON.parse(Save.exportText()), id = PRESETS.find((x) => x.id !== Main.theme.id && x.id !== o.save.theme.current).id; o.save.wallet = { shards: 808, earned: 808, spent: 0 }; o.save.theme.current = id; o.save.settings.access.textSize = 1.5; const l = 'prismdescent://bring?d=' + await App.pack(JSON.stringify(o)); UI.show('menu'); sessionStorage.setItem('app-in', l); PrismIncoming(); for (let i = 0; i < 60 && !document.querySelector('.dialog'); i++) await nap(50); [...document.querySelectorAll('.dialog .btn')].pop().click(); for (let i = 0; i < 60 && Save.data.wallet.shards !== 808; i++) await nap(50); await nap(100);
      return [Main.theme.id === id, getComputedStyle(document.documentElement).getPropertyValue('--fs').trim(), /808/.test(document.getElementById('menu').textContent)]; }); ok(s.join() === 'true,1.5,true', 'taken over, the theme, the letters and the menu: ' + s);
    // a finger that was busy with something else when the question came does not answer it; a moment later it does. The phone's large letters stay
    await p.evaluate(async () => { Save.data.wallet.shards = 5; Save.data.settings.access.textSize = 1; const l = 'prismdescent://bring?d=' + await App.pack(Save.exportText().replace('"shards":5', '"shards":606')); Save.data.settings.access.textSize = 1.3; Main.applySettings(); Save.write(); UI.show('menu'); window.__l = l; });
    const tapAt = async (ms) => { const box = await p.evaluate(async () => { if (UI.modal) UI.closeModal(); await new Promise((f) => setTimeout(f, 700)); sessionStorage.setItem('app-in', __l); PrismIncoming(); for (let i = 0; i < 100 && !document.querySelector('.dialog'); i++) await new Promise((f) => setTimeout(f, 10)); const b = [...document.querySelectorAll('.dialog .btn')].pop().getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await p.waitForTimeout(ms); await p.touchscreen.tap(...box); await p.waitForTimeout(250); return p.evaluate(() => [Save.data.wallet.shards, !!UI.modal, Save.data.settings.access.textSize].join()); };
    const early = await tapAt(60), late = await tapAt(900); ok(early === '5,true,1.3' && late === '606,false,1.3', 'a tap at once, and one later: ' + [early, late].join(' | '));
    // a link to the game: a run that waits in a pause is asked about; one that is over is not, nor a replay of it
    let loads = 0; p.on('load', () => loads++); const link = (how) => p.evaluate(([u, how]) => { run('classic'); if (how === 'over') { Main.endRun('crash'); UI.show('results', { run: Main.run, sum: Main.lastSummary }); } else Main.pause(); sessionStorage.setItem('app-in', u + '?seed=ABC'); setTimeout(PrismIncoming, 50); return Main.state; }, [at, how]);
    const was = [await link('paused')]; await p.waitForFunction(() => document.querySelector('.dialog'), null, { timeout: 5000 }); was.push(/Open the link/.test(await p.evaluate(() => document.querySelector('.dialog').textContent)), loads); await p.evaluate(() => { UI.closeModal(); Main.quitToMenu(); });
    was.push(await link('over')); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && Main.pendingSeed === 'ABC', null, { timeout: 20000 }).catch(() => {}); was.push(loads);
    was.push(await p.evaluate((u) => { Main.autoPause = () => {}; Render._render = () => {}; Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true, seed: 'PHOTO' }); Main.autopilot = 'roof'; for (let i = 0; i < 600 && Main.state === 'playing'; i++) Main.update(1 / 60); Main.autopilot = false; for (let i = 0; i < 3000 && Main.state !== 'over'; i++) Main.update(1 / 60); Replay.open(Main.run, Main.lastSummary); sessionStorage.setItem('app-in', u + '?seed=ABD'); setTimeout(PrismIncoming, 50); return Main.state; }, at));
    await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done') && Main.pendingSeed === 'ABD', null, { timeout: 20000 }).catch(() => {}); was.push(loads); ok(was.join() === 'paused,true,0,over,1,replay,2', 'a link to the game: ' + was);
  })));

  await t('2.4.0 a save made by hand: a theme that names a rainbow colour half a million times costs nothing, a record under an endless name does not stop Statistics', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(async () => { const o = {}, [K1, K2] = COLOR_KEYS, keys = Array.from({ length: 550000 }, () => K1), T = Object.assign(deepClone(PRESETS[0]), { id: 'custom-r', name: 'R', builtIn: false }); T.rainbow = Object.assign({}, T.rainbow, { keys: [...keys, K2] }); const c = Themes.sanitize(T); o.keys = c.rainbow.keys.join() === K1 + ',' + K2; const save = JSON.parse(Save.exportText()); save.save.theme.custom = [T]; save.save.theme.current = 'custom-r'; save.save.records = { classic: { best: 10, dist: 1, time: 1, speed: 1, date: 1, seed: '' }, ['u-'.repeat(50000) + 'endless']: { best: 5, dist: 1, time: 1, speed: 1, date: 1, seed: '' } };
      const at = performance.now(); Main.takeSave(JSON.stringify(save)); UI.show('menu'); await nap(50); o.ms = Math.round(performance.now() - at); UI.show('stats'); await nap(50); o.stats = [UI.current, document.querySelectorAll('#ui .rec-table tbody tr').length]; return o; }), j = JSON.stringify(r);
    ok(r.keys === true && r.ms < 2500 && r.stats.join() === 'stats,1', j);
  }));

  await t('2.4.0 a browser too old for the game says so instead of loading for ever; one that cannot mix colours still has grounds under its text', () => served(async (at) => {
    const page0 = fs.readFileSync(FILE, 'utf8'), out = {}; // (built pages only)
    for (const [ua, want] of [[ANDROID, /Chrome and "Android System WebView" in the Play Store/], ['Mozilla/5.0 (iPhone; CPU iPhone OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1', /iOS in the Settings/], ['Mozilla/5.0 (Linux; Android 9; SAMSUNG SM-A505F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/12.1 Chrome/79.0.3945.136 Mobile Safari/537.36', /update it, or open this page in an up-to-date Chrome/], ['Mozilla/5.0 (Android 9; Mobile; rv:68.0) Gecko/68.0 Firefox/68.0', /update it, or open this page in an up-to-date Chrome/]]) for (const part of ['/* ui.js */', '/* main.js */']) {
      const m = await browser.newContext(Object.assign({ userAgent: ua }, PHONE)), p = await m.newPage(); try { await p.route((u) => u.href === at, (r) => r.fulfill({ contentType: 'text/html', body: page0.replace(part, part + ' let a ??? 1;') })); await p.goto(at); await p.waitForFunction(() => /too old/.test(document.getElementById('load-txt').textContent), null, { timeout: 10000 }).catch(() => {}); const s = await p.evaluate(() => { const e = document.getElementById('load-txt'), b = e.getBoundingClientRect(); return [e.textContent, !document.getElementById('loading').classList.contains('done'), b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight]; }); ok(want.test(s[0]) && /too old/.test(s[0]) && s[1] && s[2], part + ' ' + JSON.stringify(s)); } finally { await m.close(); } }
    const rules = await ev(() => { let mix = 0, second = 0; const go = (list) => { for (const r of list) { if (r.cssText.includes('color-mix(') && r.style) mix++; if (r.conditionText && /^not \(color: ?color-mix/.test(r.conditionText)) { second++; continue; } if (r.cssRules) go(r.cssRules); } }; go(document.styleSheets[0].cssRules); return [mix, second]; }); ok(rules[0] > 20 && rules[1] >= rules[0], 'rules with a mixed colour, and second ones: ' + rules);
    await own(Object.assign({ at, lend: () => {} }, PHONE), '', async (p) => { await p.route((u) => u.href === at, (r) => r.fulfill({ contentType: 'text/html', body: page0.split('color-mix(').join('kolor-mix(') })); await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && UI.current === 'menu' && Main.state === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(async () => { const bad = [], alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c), v = m ? m[1].split(/[ ,/]+/) : []; return v.length > 3 ? +v[3] : v.length ? 1 : 0; }; let n = 0; Save.data.settings.tutorialDone = true; Main.canOffer = () => false; const look = (s) => { for (const e of document.querySelectorAll('#ui .panel, #ui .btn:not(.ghost), .dialog')) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; n++; const c = getComputedStyle(e); if (alpha(c.backgroundColor) < 0.5) bad.push(s + ': ' + (e.id || e.className) + ' ' + c.backgroundColor); } };
        for (const s of ['menu', 'modes', 'themes', 'studio', 'settings', 'howto', 'stats', 'boards', 'achievements', 'android']) { UI.show(s); await new Promise((f) => setTimeout(f, 30)); look(s); if (s === 'studio') UI.back(); } Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.pause(); look('pause'); Main.resume(); Main.state = 'playing'; Main.endRun('crash'); look('results'); return { n, bad }; });
      ok(r.n > 80 && !r.bad.length, `without a ground (of ${r.n}): ` + r.bad.slice(0, 8).join(' | ')); });
    // one without `inset` and without replaceChildren (both from 2020): the screens fill the window, and the menu and the modes are not empty
    await own(Object.assign({ at, lend: () => { delete Element.prototype.replaceChildren; } }, PHONE), '', async (p) => { await p.route((u) => u.href === at, (r) => r.fulfill({ contentType: 'text/html', body: page0.replace(/([\s{;"])inset:/g, '$1xinset:') })); await p.reload(); await p.waitForFunction(() => typeof Main !== 'undefined' && UI.current === 'menu' && Main.state === 'menu', null, { timeout: 60000 });
      const r = await p.evaluate(() => { const q = document.getElementById('ui').getBoundingClientRect(), m = () => { const b = document.querySelector('#ui .screen').getBoundingClientRect(); return [b.width === innerWidth, b.height === innerHeight].join('+'); }, o = [q.width === innerWidth, q.height === innerHeight]; UI.show('menu'); o.push(document.querySelectorAll('#menu .btn').length > 5, m()); UI.show('modes'); o.push(document.querySelectorAll('#ui .card').length > 5, m()); return o; }); ok(r.join() === 'true,true,true,true+true,true,true+true', 'without inset and replaceChildren: ' + r); });
  }));
  await t('2.4.0 a phone that tells of a mouse it does not have: no names of keys, no buttons to play with; Back pauses the run, with a real mouse, too', () => {
    // (what Samsung's phones answer in browsers older than Chrome 149, and in much older ones, where the touchscreen itself passes for a mouse. The styles are asked
    // of a computer here: only the game's own answer can hide the names of the keys)
    const own0 = "window.__still = true; window.addEventListener('pointermove', (e) => { if (window.__still) e.stopImmediatePropagation(); }, true);"; // (now and then Chromium itself tells a page that loads of a mouse at 0,0: that is not the test's)
    const some = () => { window.ontouchstart = null; Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); const m = window.matchMedia.bind(window); window.matchMedia = (x) => { const v = x === '(pointer: coarse)' || /any-pointer: fine/.test(x) ? true : /hover: none|pointer: fine/.test(x) ? false : null; return v == null ? m(x) : { matches: v, media: x, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }; }; };
    const old = () => { window.ontouchstart = null; Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); };
    // (the last one: a tablet with a mouse of its own in Chrome 149 and newer. There the styles, too, are told of a finger only. And its mouse can be taken away)
    const real = () => { const m = window.matchMedia.bind(window), on = []; let there = true; window.__there = (v) => { there = v; on.forEach((f) => f()); }; window.matchMedia = (x) => (/any-pointer: fine/.test(x) ? { get matches() { return there; }, media: x, addEventListener(_, f) { on.push(f); }, removeEventListener() {}, addListener() {}, removeListener() {} } : m(x)); };
    const all = async () => { for (const f of [some, old, real]) await own(Object.assign({ userAgent: ANDROID, lend: `${own0} (${f})()` }, DESK, f === real ? { hasTouch: true } : {}), '', async (p) => {
      const look = () => p.evaluate(async () => { const seen = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').length;
        UI.show('menu'); await nap(100); const out = [UI.touchOnly(), seen('#menu .key')]; UI.show('howto'); await nap(100); out.push(seen('.kbd-only')); UI.show('menu');
        Main.startRun('classic', { instant: true, seed: 'X' }); await nap(300); out.push(seen('#touchpad .tbtn'), !!(history.state && history.state.pdRun)); Main.pause(); Main.resume(); out.push(Main.state); Main.quitToMenu(); await nap(700); return out; });
      const a = await look(); ok(a.join() === 'true,0,0,0,true,countdown', 'without a mouse: ' + a);
      // fingers that tap and draw, and a pen above the screen, are no mouse
      await p.evaluate(() => { window.__still = false; window.__kinds = {}; document.addEventListener('pointermove', (e) => { __kinds[e.pointerType] = (__kinds[e.pointerType] || 0) + 1; window.__last = [e.screenX, e.screenY]; }); Main.startRun('classic', { instant: true, seed: 'X' }); Main.run.invincible = true; });
      const c = await p.context().newCDPSession(p), touch = (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) }); for (const y of [500, 300]) { await touch('touchStart', [600, y]); for (let i = 1; i < 6; i++) await touch('touchMove', [600 + i * 30, y - i * 9]); await touch('touchEnd'); }
      const pen = await p.evaluate(() => { for (let i = 0; i < 4; i++) document.body.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'pen', screenX: 100 + i * 20, screenY: 90, bubbles: true })); const out = [UI.touchOnly(), __kinds.touch > 3, __kinds.pen, __kinds.mouse || 0]; Main.quitToMenu(); return out; }); ok(pen.join() === 'true,true,4,0', 'after fingers and a pen: ' + pen);
      await p.mouse.move(300, 200); const still = await p.evaluate(() => { document.body.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', screenX: __last[0], screenY: __last[1], bubbles: true })); return [UI.touchOnly(), __kinds.mouse]; }); ok(still.join() === 'true,2', 'a mouse that has not moved counts already: ' + still); await p.mouse.move(320, 240); const b = await look(); ok(b[0] === false && b[1] > 0 && b[2] > 0 && b[3] > 0 && b[4] === true && b[5] === 'playing', 'once a mouse has moved: ' + b);
      const back = await p.evaluate(async () => { Main.startRun('classic', { instant: true, seed: 'X' }); Main.run.invincible = true; await nap(300); history.back(); await nap(500); const out = [UI.touchOnly(), Main.state, UI.current]; Main.quitToMenu(); await nap(700); return out; }); ok(back.join() === 'false,paused,pause', 'Back during a run with a mouse in use: ' + back);
      if (f !== real) return; const gone = await p.evaluate(() => { UI.show('menu'); __there(false); return document.getElementById('app').classList.contains('fingers'); }), d = await look(), e = await p.evaluate(() => { UI.show('menu'); __there(true); return document.getElementById('app').classList.contains('fingers'); }); ok(gone && d.join() === 'true,0,0,0,true,countdown' && !e, 'the mouse is taken away, and comes back: ' + [gone, d, e]);
    }); };
    return all();
  });
  await t('2.4.0 a laptop that is folded into a tablet and back: the names of the keys go and come with it', () => own(DESK, '', async (p) => {
    const c = await p.context().newCDPSession(p), names = () => p.evaluate(() => [matchMedia('(pointer: coarse)').matches, [...document.querySelectorAll('#menu .key')].filter((e) => e.getClientRects().length).length > 0].join());
    const fold = async (on) => { await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: on }); await c.send('Emulation.setTouchEmulationEnabled', { enabled: on, maxTouchPoints: on ? 10 : 1 }); /* (the page hears of it with its next picture, which takes a moment here and there) */ await p.waitForFunction((on) => matchMedia('(pointer: coarse)').matches === on && document.getElementById('app').classList.contains('fingers') === on, on, { timeout: 8000 }).catch(() => {}); return names(); };
    const r = [await names(), await fold(true), await fold(false)]; ok(r.join(' ') === 'false,true true,false false,true', r.join(' '));
  }));
  await t('2.4.0 a laptop with a touchscreen that is folded during a run: its buttons on the screen go and come at once, and the run goes on', () => {
    const hinge = () => { const m = window.matchMedia.bind(window), on = []; let flat = false; window.__fold = (v) => { flat = v; on.forEach((f) => f()); }; window.matchMedia = (x) => (/pointer|hover/.test(x) ? { get matches() { return flat ? /coarse|hover: none/.test(x) : !/coarse|hover: none/.test(x); }, media: x, addEventListener(_, f) { on.push(f); }, removeEventListener() {}, addListener() {}, removeListener() {} } : m(x)); };
    return own(Object.assign({ hasTouch: true, lend: hinge }, DESK), '', async (p) => {
      const r = await p.evaluate(async () => { const o = [], see = () => o.push([UI.touchOnly(), document.getElementById('touchpad').hidden ? 0 : [...document.querySelectorAll('#touchpad .tbtn')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').length, Main.state].join()); Main.startRun('classic', { instant: true, seed: 'X' }); Main.run.invincible = true; Main.autopilot = true; await nap(200); see(); __fold(true); see(); __fold(false); see(); Main.quitToMenu(); return o; });
      ok(r.join(' ') === 'false,4,playing true,0,playing false,4,playing', 'open, folded, open again: ' + r.join(' ')); });
  });
  await t('2.4.0 a touchscreen and a keyboard: Space opens the first explanation, and Space or Enter goes on from there', async () => {
    for (const key of ['Space', 'Enter']) await own(Object.assign({ hasTouch: true }, DESK), '', async (p) => {
      await p.evaluate(() => { Save.data.settings.tutorialDone = false; UI.show('menu'); }); await p.waitForTimeout(100); await p.keyboard.press('Space'); await p.waitForTimeout(150); const a = await p.evaluate(() => [UI.current, document.activeElement === document.body, Main.state]); ok(a.join() === 'tutorial,true,menu', 'after Space in the menu: ' + a);
      await p.keyboard.press(key); await p.waitForTimeout(150); const b = await p.evaluate(() => [['countdown', 'playing'].includes(Main.state), Save.data.settings.tutorialDone]); ok(b.join() === 'true,true', key + ' on the explanation: ' + b); });
    await own(Object.assign({ hasTouch: true }, DESK), '', async (p) => { const r = await p.evaluate(async () => { const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }, frames = async (n) => { while (n--) await new Promise(requestAnimationFrame); }, a = async (f) => { pad.buttons[0].pressed = true; for (let i = 0; i < 100 && !f(); i++) await frames(1); pad.buttons[0].pressed = false; await frames(3); return !!f(); };
      navigator.getGamepads = () => [pad]; Save.data.settings.controls.gamepad = true; Save.data.settings.tutorialDone = false; UI.show('menu'); await nap(700); await frames(3); const o = [await a(() => UI.current === 'tutorial'), Main.state]; await nap(700); o.push(await a(() => ['countdown', 'playing'].includes(Main.state)), Save.data.settings.tutorialDone); return o; }); ok(r.join() === 'true,menu,true,true', 'button A of a gamepad in the menu, then on the explanation: ' + r); });
  });
  await t('2.4.0 the Offline version, which has no app: a run, its results, its replay and Back work without what stands in src/app.js', () => own(PHONE, '', async (p) => {
    const page1 = require('../tools/build').edition(true).make(false); await p.route((u) => u.href.startsWith('http://family.test/'), (r) => r.fulfill({ contentType: 'text/html', body: page1 })); await p.goto('http://family.test/'); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current, null, { timeout: 60000 });
    const r = await p.evaluate(async () => { const nap = (ms) => new Promise((f) => setTimeout(f, ms)), o = [!!window.PD_FAMILY]; Save.data.settings.tutorialDone = true; Main.canOffer = () => false; UI.show('settings', { tab: 'data' }); o.push(!!document.getElementById('data-app')); Main.startRun('classic', { instant: true, seed: 'FAMILY' }); for (let i = 0; i < 90; i++) Main.update(1 / 60); Main.endRun('crash'); await nap(300); const b = [...document.querySelectorAll('#ui button')].find((e) => /Watch replay/.test(e.textContent)); if (b) b.click(); await nap(300); o.push(Main.state); UI.back(); await nap(100); o.push(UI.current); Main.goBack(); await nap(100); o.push(UI.current); return o; });
    ok(r.join() === 'true,false,replay,results,menu', r.join());
  }));

  // its glow is drawn after its outline and lights such a sphere from inside. The other way round the back of the outline hid it (a draft of 2.5.1: darker in 26 themes)
  await t('2.5.1 a sphere of glass or of wire shows the glow inside it', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(() => { Render.frame = window.__frame; Object.assign(Save.data.settings.gfx, GFX_PRESETS.medium, { preset: 'medium', ghost: false }); Main.applySettings(); Main.setTheme(PRESET_BY_ID.monochrome, false); const draw = Render._render, up = Main.update; Main.startRun('classic', { instant: true, seed: 'RIM' }); Main.update = () => {}; Render._render = () => {}; Main.autopilot = true; for (let i = 0; i < 300; i++) up.call(Main, 1 / 60); Render._render = draw; const st = Main.run.st, out = {};
      for (const m of ['glass', 'wire']) { Render.applyCosmetics(Object.assign({}, COSMETIC_DEFAULT, { material: m, trail: 'none' })); out[m] = [true, false].map((on) => { Render.gfx.glow = on; Render.frame(st, { dt: 0, time: 100, still: true, trackT: st.t }); const e = Render.renderer.domElement, v = Render.S.group.position.clone().project(Render.camera), g = Object.assign(document.createElement('canvas'), { width: 9, height: 9 }).getContext('2d'); g.drawImage(e, Math.round((v.x + 1) / 2 * e.width) - 4, Math.round((1 - v.y) / 2 * e.height) - 4, 9, 9, 0, 0, 9, 9); const d = g.getImageData(0, 0, 9, 9).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return Math.round(s / 81); }); } return out; });
    ok(r.glass[0] - r.glass[1] > 30 && r.wire[0] - r.wire[1] > 30, 'the middle of the sphere with the glow, and without it: ' + JSON.stringify(r)); }));

  // the glow lay over the own shadow and lit it beside the sphere (2.5.1). With no ghost about, the orders of 2.5.0 give the right picture: outline and glow, then the shadow
  await t('2.5.2 the own shadow is as dark beside the sphere as ever: without a ghost the picture is that of 2.5.0, pixel for pixel', () => own(PHONE, '', async (p) => {
    const r = await p.evaluate(() => { Render.frame = window.__frame; Object.assign(Save.data.settings.gfx, GFX_PRESETS.medium, { preset: 'medium', ghost: false }); Main.applySettings(); const draw = Render._render, up = Main.update; Main.startRun('classic', { instant: true, seed: 'RIM' }); Main.update = () => {}; Render._render = () => {}; Main.autopilot = true; for (let i = 0; i < 150; i++) up.call(Main, 1 / 60); Render._render = draw;
      const st = Main.run.st, S = Render.S, gl = Render.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, now = [S.outline.renderOrder, S.glow.renderOrder, S.shadow.renderOrder], out = [];
      const shot = (o) => { [S.outline.renderOrder, S.glow.renderOrder, S.shadow.renderOrder] = o; Render._render(); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }, differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 2) n++; return n; };
      for (const id of ['prism', 'cotton-candy', 'monochrome']) for (const material of ['solid', 'glass']) { Main.setTheme(PRESET_BY_ID[id], false); Render.applyCosmetics(Object.assign({}, COSMETIC_DEFAULT, { material })); Render.frame(st, { dt: 0, time: 100, still: true, trackT: st.t }); const a = shot(now), was = shot([0, 0, 1]); out.push([id, material, differ(a, was), differ(shot([3, 3.5, 1]), was)]); } return out; });
    ok(r.length === 6 && r.every((x) => x[2] === 0), 'pixels that differ from the picture of 2.5.0: ' + JSON.stringify(r)); ok(r.every((x) => x[3] > 100), 'the picture of 2.5.1 differs: ' + JSON.stringify(r)); }));

  // two fingers zoom the page in a menu. In a run every finger steers, and the page stayed zoomed in, up to 2.5.1
  await t('2.5.2 a menu zoomed in with two fingers: a run, a resumed run, photo mode and a replay begin at the page’s own size, and nothing else loses its zoom', () => own(PHONE, '', async (p, m) => {
    const cdp = await m.newCDPSession(p), scale = () => p.evaluate(() => Math.round(visualViewport.scale * 1000) / 1000), got = {};
    const apart = async (y = 330) => { const pts = (d) => [{ x: 195 - d, y, id: 0 }, { x: 195 + d, y: y - 10, id: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(30) }); for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(30 + 5 * i) }); await p.waitForTimeout(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250); };
    const go = async (what, before, then) => { await p.evaluate(before); await p.waitForTimeout(150); await apart(); const a = await scale(); await p.evaluate(then); let b = 0; for (let i = 0; i < 40 && b !== 1; i++) { await p.waitForTimeout(50); b = await scale(); } await p.waitForTimeout(200); got[what] = [a, b, await scale(), await p.evaluate(() => document.querySelector('meta[name=viewport]').content)]; };
    await go('run', () => UI.show('menu'), () => { Main.startRun('classic', { seed: 'AUDIT' }); });
    await go('resumed', () => { Main.pause(); }, () => Main.resume());
    // (as the 3-2-1 begins, not when it is over; and in both ways: Safari's, with the zoom as the least and the greatest scale for a moment, and Chromium's)
    await p.evaluate(() => { Main.pause(); }); await p.waitForTimeout(150); await apart(); const zoomed = await scale(), now = await p.evaluate(() => { const o = new MutationObserver(() => {}); o.observe(document.querySelector('meta[name=viewport]'), { attributes: true, attributeOldValue: true }); Main.resume(); return [UI.current, Math.round(visualViewport.width), ...o.takeRecords().map((r) => r.oldValue)]; }), k = (/minimum-scale=(\S+), maximum-scale=(\S+)$/.exec(now[3]) || []).slice(1).map(Number);
    ok(zoomed > 1.3 && now[0] === 'countdown' && now[1] === 390 && now.length === 4 && k.length === 2 && k[0] === k[1] && Math.abs(k[0] - zoomed) < 0.01, 'as the 3-2-1 begins: ' + JSON.stringify([zoomed, now])); await p.waitForTimeout(300);
    // a zoom that comes from elsewhere in a run is taken back, too; a zoomed pause is left alone
    const comes = async () => { await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 }); await p.waitForTimeout(700); return scale(); }; await p.waitForFunction(() => Main.state === 'playing' && !UI.current); await p.waitForTimeout(150); const inRun = await comes(); await p.evaluate(() => { Main.pause(); }); await p.waitForTimeout(150); const inPause = await comes(); ok(inRun === 1 && inPause === 2, 'a zoom from elsewhere, in the run and on the pause: ' + [inRun, inPause]);
    await go('photo', () => { Main.pause(); }, () => UI.show('photo'));
    // two fingers on the bar of photo mode (and of a replay, below) zoom nothing. The picture to keep, a dialog over them, can be zoomed, and behind it the page has its own size again
    await p.evaluate(() => { window.__zooms = 0; visualViewport.addEventListener('resize', () => { __zooms++; }); }); const bar = async (s) => { const y = await p.evaluate((s) => { __zooms = 0; const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; }, s); await apart(y); return p.evaluate(() => __zooms); }, bars = [await bar('#photo .photo-bar')];
    const picture = async () => { await p.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 390, height: 651 }); c.getContext('2d').fillRect(0, 0, 390, 651); UI.picture(c.toDataURL(), () => true, () => {}); }); await p.waitForTimeout(150); await apart(); const a = await scale(); await p.waitForTimeout(200); const b = await scale(); await p.evaluate(() => { [...document.querySelectorAll('[role=dialog] button')].pop().click(); }); await p.waitForTimeout(300); return [a, b, await scale(), await p.evaluate(() => UI.current)]; }, kept = [await picture()];
    await go('replay', () => { UI.show('pause'); Main.resume(); Main.state = 'playing'; Main.run.invincible = true; for (let i = 0; i < 90; i++) Main.update(1 / 60); Main.endRun('crash'); }, () => Replay.open(Main.run, Main.lastSummary));
    bars.push(await bar('#replay .photo-bar')); kept.push(await picture()); ok(bars.join() === '0,0' && kept.every(([a, b, c]) => a > 1.3 && b === a && c === 1) && kept.map((x) => x[3]).join() === 'photo,replay', 'zooms from the bars, and the picture to keep (zoomed, a moment later, behind it): ' + JSON.stringify([bars, kept]));
    // the browser's history brings the zoom of the menu back with the menu's entry: Back in a run, and a run started while the entry is still on its way
    const back = () => new Promise((f) => { addEventListener('popstate', () => setTimeout(f, 60), { once: true }); history.back(); });
    await p.evaluate(() => { UI.back(); Main.quitToMenu(); }); await p.waitForFunction(() => !Main.skipping()); await p.evaluate(() => { UI.show('menu'); }); await p.waitForTimeout(300); const left = await scale();
    await go('Back in a run', () => { UI.show('menu'); }, () => { Main.startRun('classic', { instant: true, seed: 'AUDIT' }); }); await p.evaluate(back); let b = 0; for (let i = 0; i < 40 && b !== 1; i++) { await p.waitForTimeout(50); b = await scale(); } await p.waitForTimeout(900); const paused = [await scale(), await p.evaluate(() => Main.state + ' ' + UI.current)];
    await p.evaluate(() => { Main.quitToMenu(); Main.startRun('classic', { instant: true, seed: 'AUDIT' }); }); await p.waitForTimeout(1200); const quick = [await scale(), await p.evaluate(() => Main.state + ' ' + Main.skipping())];
    ok(paused.join() === '1,paused pause' && quick.join() === '1,playing false', 'after Back in a run, and in a run started right behind the menu: ' + JSON.stringify({ paused, quick, left }));
    const meta = 'width=device-width, initial-scale=1, viewport-fit=cover', all = Object.values(got);
    ok(all.length === 5 && all.every(([a, b, c, w]) => a > 1.3 && b === 1 && c === 1 && w === meta), 'scale zoomed, soon after and later: ' + JSON.stringify(got)); }));

  // the score in large digits had the accent colour in every theme: 1.7:1 to 2.9:1 on the panels of seven of the ten light ones, up to 2.4.0
  await t('2.5.0 every theme: the large score of the results, of the revive offer and of a challenge can be read; in high contrast it is as it was', () => own(PHONE, '', async (p) => {
    const ids = await p.evaluate(() => { Main.autoPause = () => {}; Main.canOffer = () => false; UI.toast = () => {}; Save.data.settings.tutorialDone = true; Object.assign(Save.data.settings.gfx, GFX_PRESETS.low, { preset: 'low' }); Main.applySettings(); Main.startRun('classic', { instant: true, seed: 'BIG' }); for (let i = 0; i < 90; i++) Main.update(1 / 60); Main.endRun('crash');
      return PRESETS.filter((P, i) => i % 10 === 0 || Color.contrast(P.colors.menuAccent, P.colors.panel) < 4.6).map((P) => P.id); }), low = []; let text = 0; await p.waitForFunction(() => UI.current === 'results'); await p.waitForTimeout(500);
    // (a panel that lets most of the picture through, too: Interface opacity at its lowest)
    for (const [id, alpha] of [...ids.map((id) => [id]), ...['citrus-pop', 'cotton-candy', 'sea-glass', 'snowfield', 'whiteout', 'prism'].map((id) => [id, 0.35])]) {
      const at = await p.evaluate(async ([id, alpha]) => { const T = PRESETS.find((P) => P.id === id); Main.setTheme(alpha ? Object.assign(JSON.parse(JSON.stringify(T)), { id: 'x-' + id, uiAlpha: alpha }) : T, false); await nap(120); const s = document.querySelector('.big-score').getBoundingClientRect(), q = document.querySelector('.big-score').closest('.panel').getBoundingClientRect(); return { x: q.left + 4, y: s.top + s.height / 2 - 4, width: 8, height: 8 }; }, [id, alpha]), png = (await p.screenshot({ clip: at })).toString('base64');
      const r = await p.evaluate(async (png) => { const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const g = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }).getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data, m = [0, 1, 2].map((j) => { let n = 0; for (let i = j; i < d.length; i += 4) n += d[i]; return n / d.length * 4; }), hex = (a) => '#' + a.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), rgb = (s) => s.match(/[\d.]+/g).map(Number), big = document.querySelector('.big-score'), col = getComputedStyle(big).color;
        const more = document.createElement('div'); more.innerHTML = '<div class="race-score"><b>1</b></div><div class="rv-score"><b>1</b></div><i style="color:var(--accent)">1</i>'; big.closest('.panel').append(more); const [race, rv, plain] = ['.race-score b', '.rv-score b', 'i'].map((x) => getComputedStyle(more.querySelector(x))), same = race.color === col && rv.backgroundImage.includes(col), accent = plain.color; more.remove();
        return { c: +Color.contrast(hex(rgb(col)), hex(m)).toFixed(2), same, text: col !== accent, was: +Color.contrast(hex(rgb(accent)), hex(m)).toFixed(2) }; }, png);
      if (r.c < 2.95 || !r.same) low.push(`${id}${alpha ? ' at 35 %' : ''} ${r.c}${r.same ? '' : ', not everywhere'}`); if (r.text) text++; if (r.text && r.was > 4) low.push(`${id}: the accent colour could be read (${r.was}) and is gone`); }
    ok(ids.length >= 12 && text >= 6, `${ids.length} themes, ${text} in the colour of the text`); ok(!low.length, 'hard to read: ' + low.join(', '));
    const hc = await p.evaluate(() => { Save.data.settings.access.highContrast = true; Main.applySettings(); const big = document.querySelector('.big-score'), i = document.createElement('i'), out = []; i.style.color = 'var(--accent)'; big.closest('.panel').append(i); for (const T of PRESETS) { Main.setTheme(T, false); if (getComputedStyle(big).color !== getComputedStyle(i).color) out.push(T.id); } i.remove(); Save.data.settings.access.highContrast = false; Main.applySettings(); return out; }); ok(!hc.length, 'high contrast: ' + hc.join(', '));
  }));

  await t('no console errors overall', async () => { ok(!errors.length, errors.slice(0, 5).join(' | ')); });

  await browser.close();
  console.log(`browser: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
