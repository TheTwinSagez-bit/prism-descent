// The game in another page engine, new or old: does it start, are its screens whole, does a run play and draw, do its results come,
// does a challenge open and race, does a finger steer, and does the page stay without an error?
//   ENGINE=webkit|firefox|chromium node tests/engines.js [folder for pictures] [index.html]
// It takes the Playwright that is installed: .github/workflows/webkit.yml runs it in Playwright's own images, WebKit 14 to 17
// (about what an iPhone on iOS 14 to 17 has) and Firefox from 89 on. Those are builds for Linux: not Safari, not a phone.
'use strict';
const PW = require('playwright'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'tests', 'out', 'engines')), FILE = 'file://' + path.resolve(process.argv[3] || path.join(ROOT, 'index.html')); fs.mkdirSync(OUT, { recursive: true });
const E = process.env.ENGINE || 'webkit', FX = E === 'firefox', IOS = process.env.IOS || '15_8';
// (Firefox draws nothing in 3D without a screen: xvfb-run gives it one)
const START = E === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : FX ? { headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } } : {};
const PHONE = { viewport: { width: 390, height: 651 }, hasTouch: true, deviceScaleFactor: 2, ...(FX ? {} : { isMobile: true, userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS ${IOS} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${IOS.replace('_', '.')} Mobile/15E148 Safari/604.1` }) };
let good = 0, bad = 0, n = 0; const errs = [], say = (k, s, v) => { if (k) good++; else bad++; console.log((k ? 'ok   ' : 'FAIL ') + s + (v === undefined ? '' : ': ' + (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 900))); };
const FEATURES = ['color: color-mix(in srgb, red 50%, blue)', 'height: 1dvh', 'width: 1cqw', 'text-wrap: balance', 'backdrop-filter: blur(1px)', '-webkit-backdrop-filter: blur(1px)', 'overscroll-behavior: none', 'accent-color: red'];

(async () => {
  const b = await PW[E].launch(START), v = b.version(); console.log(`${E} ${v}, Playwright ${require('playwright/package.json').version}`);
  const c = await b.newContext(PHONE);
  const page = async (hash = '') => { const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error' && !/Origin null is not allowed/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); }); /* (the manifest beside a page opened from a file) */ await p.goto(FILE + hash); return p; };
  const pic = async (p, name) => { await p.waitForTimeout(900); await p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 55 }).catch((e) => console.log('     no picture: ' + e.message.slice(0, 200))); };
  const boot = async (p, screen) => { let s = {}; for (let i = 0; i < 90; i++) { s = await p.evaluate(() => { const l = document.getElementById('loading'); return { waits: !!l && !l.classList.contains('done'), text: l ? l.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : '', state: typeof Main === 'undefined' ? 'no game' : Main.state, screen: typeof UI === 'undefined' ? '' : UI.current }; }).catch((e) => ({ err: e.message.slice(0, 200) })); if (!s.waits && s.screen === screen) return true; await p.waitForTimeout(500); } console.log('     stays at ' + JSON.stringify(s)); return false; };
  // is the page wider than the window, does a panel or button have no ground, is a button too low for a finger, outside, or its label cut?
  // (a row that scrolls sideways may reach out, and Clear is a plain word)
  const look = (p, name) => p.evaluate((name) => { const o = { name, wide: document.documentElement.scrollWidth - innerWidth, ground: [], low: [], out: [], cut: [] };
    for (const e of document.querySelectorAll('#ui .panel, #ui .btn')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.tabs, .seg')) continue; const s = getComputedStyle(e), t = (e.textContent || e.id || e.className).trim().slice(0, 24);
      if (t !== 'Clear' && s.backgroundImage === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor)) o.ground.push(t); if (r.left < -1 || r.right > innerWidth + 1) o.out.push(t);
      if (e.matches('.btn')) { if (r.height < 43) o.low.push(t + ' ' + Math.round(r.height)); if (e.scrollWidth > e.clientWidth + 2) o.cut.push(t); } } return o; }, name);
  const whole = (o) => !(o.wide > 1 || o.ground.length || o.low.length || o.out.length || o.cut.length);

  const p = await page(); let up = await boot(p, 'menu'); say(up, 'the game starts and shows its menu'); await pic(p, 'menu');
  if (up) {
    console.log('     knows ' + await p.evaluate((L) => L.filter((x) => CSS.supports(...x.split(/: (.*)/).slice(0, 2))).join('; ') + ' | ' + (() => { const g = Render.renderer.getContext(); return g.getParameter(g.VERSION); })(), FEATURES));
    const L = []; for (const s of ['menu', 'modes', 'boards', 'stats', 'achievements', 'howto', 'settings', 'studio', 'themes', 'credits']) { await p.evaluate((s) => UI.show(s), s); await p.waitForTimeout(250); L.push(await look(p, s)); if (['modes', 'howto', 'settings', 'studio', 'themes'].includes(s)) await pic(p, s); }
    say(L.every(whole), 'ten screens are whole', L.filter((o) => !whole(o)));
    // a run in real time. What is drawn is read back inside of the frame that draws it
    await p.evaluate(() => { UI.show('menu'); Save.data.settings.tutorialDone = true; Main.canOffer = () => false; Main.autoPause = () => {}; Main.startRun('classic', { instant: true, seed: 'BLUEFOX7' }); Main.run.invincible = true; Main.autopilot = true; }); await p.waitForTimeout(4000); await pic(p, 'run');
    const run = await p.evaluate(() => new Promise((done) => { const old = Render._render; setTimeout(() => done({ state: 'nothing drawn in 8 s', colours: 0 }), 8000);
      Render._render = function () { const v = old.apply(this, arguments); Render._render = old; const c = Render.canvas, g = Render.renderer.getContext(), px = new Uint8Array(4), seen = new Set(); g.bindFramebuffer(g.FRAMEBUFFER, null); for (let i = 0; i < 64; i++) { g.readPixels(Math.round((i % 8 + 0.5) * c.width / 8), Math.round(((i >> 3) + 0.5) * c.height / 8), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); seen.add([...px].join()); }
        done({ state: Main.state, time: +Main.run.time.toFixed(1), dist: Math.round(Main.run.dist), colours: seen.size, score: UI._hud.score.textContent }); return v; }; }));
    say(run.state === 'playing' && run.dist > 20 && run.colours > 4, 'a run plays, and its course is drawn (colours at 64 points)', run);
    const res = await p.evaluate(() => { for (let i = 0; i < 3600 && Main.run.time < 40; i++) Main.update(1 / 60); Main.autopilot = false; Main.endRun('crash'); for (let i = 0; i < 900 && Main.state !== 'over'; i++) Main.update(1 / 60); return { screen: UI.current, score: Main.lastSummary && Main.lastSummary.score, link: Race.invite(Main.run).split('\n')[1] }; });
    await p.waitForTimeout(400); const at = await look(p, 'results'); await pic(p, 'results'); say(res.screen === 'results' && res.score > 1000 && whole(at), 'its results are whole', { score: res.score, ...at });
    // somebody else opens the challenge of that run, and races
    const q = await page(res.link.slice(res.link.indexOf('?'))); up = await boot(q, 'race'); const words = up ? await q.evaluate(() => UI.root.innerText.replace(/\s+/g, ' ')) : '', first = up ? await look(q, 'race') : {}; await pic(q, 'challenge');
    say(up && /Can you beat your friend\?/.test(words) && /ghost on the same course/.test(words) && whole(first), 'a challenge opens, the ghost has come along', words.slice(0, 200) + ' ' + JSON.stringify(first));
    if (up) {
      await q.evaluate(() => { Main.canOffer = () => false; Main.autoPause = () => {}; }); await q.touchscreen.tap(...await q.evaluate(() => { const r = document.querySelector('#race-go').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })); await q.waitForTimeout(5500);
      const h = await q.evaluate(() => ({ state: Main.state, ghost: !!(Main.run && Main.run.ghost), hud: ['score', 'pb', 'left'].map((k) => UI._hud[k].textContent).join(' | ').replace(/\s+/g, ' ') })); await pic(q, 'race'); say(h.ghost && /Beat /.test(h.hud), 'a tap on Race begins the race', h);
      // a finger at the right: the sphere goes there. (Some engines refuse to make touches by script: events with a list made by hand)
      const f = await q.evaluate(async () => { Main.quitToMenu(); Main.startRun('classic', { instant: true, seed: 'BLUEFOX7' }); Main.run.invincible = true; const el = Render.canvas;
        const at = (type, x) => { const e = new Event(type, { bubbles: true, cancelable: true }), t = { identifier: 1, target: el, clientX: x, clientY: 450, pageX: x, pageY: 450 }, on = type === 'touchend' ? [] : [t]; for (const [k, v] of [['touches', on], ['targetTouches', on], ['changedTouches', [t]]]) Object.defineProperty(e, k, { value: v }); el.dispatchEvent(e); };
        at('touchstart', 195); at('touchmove', 300); const aim = Input.touchAim(); await new Promise((r) => setTimeout(r, 500)); const x = Main.run.st.x; at('touchend', 300); return { aim, x: +x.toFixed(2), after: Input.touchAim() }; }); say(f.aim === 300 && f.x > 0.3 && f.after === null, 'a finger steers', f);
    }
  }
  say(!errs.length, 'no error in the page', [...new Set(errs)].slice(0, 8)); console.log(`engines: ${good} passed, ${bad} failed (${E} ${v})`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('stopped: ' + (e && e.stack || e)); process.exit(1); });
