// Challenge a friend on the PUBLISHED game, in Chromium (2.5.0): the link of a run, the page it leads to and its preview, a friend's
// first visit, the race, the answer, the same link again without a connection. Not part of the automated suite: it needs the network.
// It makes no account and sends no run:  node tools/challenge-check.js [folder for pictures]
//   SITE=http://localhost:8000/prism-descent/ node …   tries another copy (the links then lead there)
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const LIVE = 'https://thetwinsagez-bit.github.io/prism-descent/', SITE = process.env.SITE || LIVE, SHOTS = process.argv[2]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const PHONE = { viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1' };
(async () => {
  const proxy = process.env.HTTPS_PROXY && !/^http:\/\/(localhost|127\.)/.test(SITE) ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {}, b = await chromium.launch(proxy), errs = [], sent = [];
  const player = async () => { const c = await b.newContext(PHONE); await c.addInitScript(() => { window.shared = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.shared.push(d.text); } }); }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('request', (q) => { if (/submit-(run|daily)/.test(q.url())) sent.push(q.url()); }); return { c, p }; };
  const ready = (p, screen) => p.waitForFunction((s) => typeof Main !== 'undefined' && Main.booted && Main.state === 'menu' && UI.current === s && document.getElementById('loading').classList.contains('done'), screen, { timeout: 60000 });
  // a run by itself, without drawing: `secs` seconds, then it is over
  const ride = (p, secs, seed) => p.evaluate(([secs, seed]) => { Save.data.settings.tutorialDone = true; const f = Render.frame, a = Main.autoPause; Main.canOffer = () => false; Render.frame = () => {}; Main.autoPause = () => {}; if (seed) Main.startRun('classic', { instant: true, seed }); Main.run.invincible = true; Main.autopilot = true; for (let n = 0; n < 60 * 400 && Main.run.time < secs; n++) { Main.paused = false; Main.update(1 / 60); } UI.updateHud(Main.run, 60); UI.updateHud(Main.run, 60); const hud = ['score', 'pb', 'left'].map((k) => UI._hud[k] && UI._hud[k].textContent).join(' | ').replace(/\s+/g, ' '), ghost = !!Main.run.ghost; Main.autopilot = false; Main.endRun('crash'); for (let n = 0; n < 900 && Main.state !== 'over'; n++) Main.update(1 / 60); Render.frame = f; Main.autoPause = a; return { score: Main.lastSummary.score, ghost, hud, over: Main.state }; }, [secs, seed]);
  const text = (p) => p.evaluate(() => UI.root.innerText.replace(/\s+/g, ' ')), shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const share = async (p, sel) => { await p.waitForSelector(sel); await p.tap(sel); await p.waitForFunction(() => window.shared.length > 0, null, { timeout: 10000 }); return p.evaluate(() => window.shared.pop()); };
  try {
    // ---- the first player
    const A = await player(); await A.p.goto(SITE + '?v=' + Date.now()); await ready(A.p, 'menu'); const version = await A.p.evaluate(() => VERSION), want = /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/util.js'), 'utf8'))[1]; ok(version === want, `the site serves ${version} (this checkout: ${want})`);
    const a = await ride(A.p, 100, 'BLUEFOX7'), out = await share(A.p, '#res-challenge'), link = out.split('\n')[1]; await shot(A.p, '1-results');
    ok(a.score > 1000 && out.startsWith(`I scored ${a.score.toLocaleString('en-US')} in Prism Descent. Can you beat it?\n`) && link.startsWith(SITE + 'race/?seed=BLUEFOX7&mode=classic#race=') && link.length <= 940, `a run of 100 s goes out with its score as a link of ${link.length} characters: ${out.slice(0, 160)}…`);
    // ---- the page behind the link, as a messenger reads it
    const get = (u) => A.c.request.get(u), page = await get(SITE + 'race/?seed=BLUEFOX7&mode=classic'), html = await page.text(), pic = (/property="og:image" content="([^"]+)"/.exec(html) || [])[1], img = await get(pic);
    ok(page.status() === 200 && html === fs.readFileSync(path.join(ROOT, 'race/index.html'), 'utf8') && /og:title" content="Race my ghost"/.test(html), 'race/ is there, byte for byte the one of this checkout: ' + page.status() + ', ' + html.length + ' bytes');
    ok(img.status() === 200 && /image\/jpeg/.test(img.headers()['content-type']) && (await img.body()).equals(fs.readFileSync(path.join(ROOT, 'icons/preview.jpg'))), 'the picture of its preview: ' + pic + ' ' + img.status() + ', ' + (await img.body()).length + ' bytes');
    // ---- a friend who has never been here
    const B = await player(); await B.p.goto(link); await ready(B.p, 'race'); const first = await text(B.p), at = await B.p.evaluate(() => location.href); await shot(B.p, '2-friend');
    ok(/Can you beat your friend\?/.test(first) && first.includes(a.score.toLocaleString('en-US')) && /ghost on the same course/.test(first) && at === link.replace('/race/', '/'), 'a friend sees whom to beat, and the link has come through whole: ' + first.slice(0, 200));
    await B.p.tap('#race-go'); await B.p.waitForFunction(() => Main.state === 'countdown' || Main.state === 'playing', null, { timeout: 20000 }); await B.p.waitForTimeout(3500); await shot(B.p, '3-race');
    const r = await ride(B.p, 20); const res = await text(B.p); await shot(B.p, '4-results');
    ok(r.ghost && r.hud.includes('Beat ' + a.score.toLocaleString('en-US')) && /(ahead of|behind|Level with) your friend/.test(r.hud), 'the race: the ghost is there, and the display says what there is to beat: ' + r.hud);
    ok(r.score < a.score && /Not this time/.test(res) && res.includes((a.score - r.score).toLocaleString('en-US') + ' points short'), 'its results: ' + res.slice(0, 160));
    const back = await share(B.p, '#race-send'), answer = back.split('\n')[1]; ok(/Rematch\?/.test(back) && answer.startsWith(SITE + 'race/?seed=BLUEFOX7&mode=classic#race='), 'Challenge back: ' + back.slice(0, 140) + '…');
    // ---- the first player opens the answer
    const Q = await A.c.newPage(); Q.on('pageerror', (e) => errs.push(e.message)); await Q.goto(answer); await ready(Q, 'race'); const reply = await text(Q); ok(reply.includes(r.score.toLocaleString('en-US')), 'the answer opens at the first player’s: ' + reply.slice(0, 160));
    // ---- the same link again without a connection (the page has been kept by then)
    const kept = await B.p.evaluate(async () => { const g = await Promise.race([navigator.serviceWorker.ready, new Promise((d) => setTimeout(d, 20000))]); if (!g) return false; for (let i = 0; i < 80; i++) { for (const k of await caches.keys()) if ((await (await caches.open(k)).keys()).length > 3) return true; await new Promise((d) => setTimeout(d, 250)); } return false; });
    const N = await B.c.newPage(); N.on('pageerror', (e) => errs.push(e.message)); await N.goto(SITE + '?v=2'); await ready(N, 'menu'); await B.c.setOffline(true); await N.goto(link); await ready(N, 'race'); ok(kept && (await text(N)).includes(a.score.toLocaleString('en-US')), 'without a connection the link opens the challenge, too'); await B.c.setOffline(false);
    ok(sent.length === 0, 'no run was sent to the leaderboards: ' + sent.length); ok(errs.length === 0, 'no error in any page: ' + JSON.stringify(errs.slice(0, 3)));
  } catch (e) { ok(false, 'stopped: ' + String(e && e.stack || e).slice(0, 700)); }
  await b.close(); console.log(`challenge-check: ${pass} ok, ${fail} failed (${SITE})`); process.exit(fail ? 1 : 0);
})();
