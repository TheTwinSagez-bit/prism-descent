// Live check of the PUBLISHED game (GitHub Pages) against the live Supabase project, in Chromium (1.17.0). Not part of
// the automated suite: it needs the network and makes a throwaway username account, deleted at the end through the
// game's own path. Username and password are read from files (never arguments); the third argument is a folder for a
// phone screenshot:  node tools/public-check.js <user-file> <password-file> <shots-dir>
'use strict';
// Live check of the PUBLIC build (GitHub Pages) against the live Supabase project. Throwaway account, deleted at the end.
const { chromium } = require('playwright'); const fs = require('fs');
const VERSION_EXPECTED = process.env.PUBLIC_VERSION || require('fs').readFileSync(__dirname + '/../src/util.js', 'utf8').match(/VERSION = '([^']+)'/)[1];
const URL0 = 'https://thetwinsagez-bit.github.io/prism-descent/';
const USER = fs.readFileSync(process.argv[2], 'utf8').trim(), PW = fs.readFileSync(process.argv[3], 'utf8').trim();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {}); // no proxy option without a proxy (pass CS b-P4-9)
  const perr = [], reqErr = [];
  const watch = (p) => { p.on('pageerror', (e) => perr.push(e.message)); p.on('requestfailed', (r) => { if (/supabase/.test(r.url())) reqErr.push(r.url() + ' ' + (r.failure() || {}).errorText); }); };
  const boot = async (p) => { await p.goto(URL0 + '?v=' + Date.now()); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.booted && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 60000 }); };
  const play = (p, mode, tag) => p.evaluate(async ([mode, tag]) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    Save.data.settings.tutorialDone = true;
    const rf = Render.frame, ap = Main.autoPause, isr = Input.steer; Render.frame = () => {}; Main.autoPause = () => {};
    const rng = RNG(tag); Main.startRun(mode, { instant: true }); const run = Main.run; let on = true;
    Input.steer = () => on ? clamp(Bot.steer(run.st, run.P, true) + (rng.next() - 0.5) * 0.3, -1, 1) : 1;
    for (let f = 0; f < 900 && !run.over; f++) { Main.paused = false; if (Bot.wantJump(run.st, run.P)) Main.onAction('jump'); Main.update(1 / 60); }
    on = false; let offered = 0; for (let f = 0; f < 1200 && !run.over; f++) { Main.paused = false; if (Main.state === 'revive') { offered++; Main.declineRevive(); continue; } Main.update(1 / 60); } // the revive offer (2.1.2: shown whenever a revive is left) is answered No thanks
    Render.frame = rf; Main.autoPause = ap; Input.steer = isr;
    const at = { offered, screen: UI.current, restart: !!document.querySelector('#res-retry'), menu: !!document.querySelector('#res-menu'), online: !!document.querySelector('#ui .res-online') };
    for (let i = 0; i < 200 && /Loading/.test((document.querySelector('#ui .res-online') || {}).textContent || ''); i++) await sleep(50);
    return Object.assign(at, { score: Main.lastSummary.score, text: (document.querySelector('#ui .res-online') || {}).textContent, pb: (document.querySelector('#ui .res-pbbox') || {}).textContent });
  }, [mode, tag]);
  let p = null; // (outside the try: the cleanup below uses it)
  try {
    // ---------------- desktop, guest
    const c1 = await b.newContext({ viewport: { width: 1280, height: 720 } }); p = await c1.newPage(); watch(p);
    await boot(p);
    const menu = await p.evaluate(() => ({ version: VERSION, online: Online.enabled(), account: (document.querySelector('#nav-account') || {}).textContent, daily: !!document.querySelector('#nav-daily'), board: !!document.querySelector('#nav-online'), guest: /Playing as a guest/.test((document.querySelector('#ui .acct-chip') || {}).textContent || ''), focus: document.activeElement && document.activeElement.id }));
    ok(menu.version === VERSION_EXPECTED && menu.online && menu.account === 'Sign in / Create account' && menu.daily && menu.board && menu.guest, 'public ' + VERSION_EXPECTED + ' menu: ' + JSON.stringify(menu));
    const g = await p.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      document.querySelector('#nav-online').click();
      for (let i = 0; i < 200 && /Loading/.test(document.querySelector('#ui .online-board').textContent); i++) await sleep(50);
      return { screen: UI.current, text: document.querySelector('#ui .online-board').textContent.slice(0, 200), tag: !!document.querySelector('#ui .online-tag'), tabs: [...document.querySelectorAll('#ui .tabs button, #ui .seg button')].map((x) => x.textContent).slice(0, 14) };
    });
    ok(g.screen === 'online' && g.tag && !/unavailable|offline|could not/i.test(g.text), 'guest reads the live online board without an account: ' + JSON.stringify(g));
    await p.evaluate(() => UI.show('menu'));
    // Classic run as a guest
    const r1 = await play(p, 'classic', 'pub-a');
    ok(r1.offered === 1 && r1.screen === 'results' && r1.restart && r1.menu && r1.online && /Personal best/.test(r1.pb) && /Sign in \/ Create account/.test(r1.text), 'guest Classic: revive offer shown and declined, then results: score ' + r1.score + ', personal best, Restart, Main menu, sign-in offer: ' + r1.text.slice(0, 260));
    // create an account from the results
    const c = await p.evaluate(async ([u, pw]) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      [...document.querySelectorAll('#ui .res-online button')].find((x) => /Sign in/.test(x.textContent)).click();
      const at = UI.current;
      [...document.querySelectorAll('#ui button')].find((x) => x.textContent === 'Create account').click();
      document.querySelector('#acct-user').value = u; document.querySelector('#acct-pass').value = pw; document.querySelector('#acct-pass2').value = pw;
      document.querySelector('#acct-submit').click();
      for (let i = 0; i < 300 && UI.current !== 'results'; i++) await sleep(50);
      for (let i = 0; i < 400 && !/Your global rank/.test((document.querySelector('#ui .res-online') || {}).textContent || ''); i++) await sleep(50);
      return { at, back: UI.current, name: Online.st.name, res: Object.assign({}, Online.results.classic), text: ((document.querySelector('#ui .res-online') || {}).textContent || '').slice(0, 400) };
    }, [USER, PW]);
    ok(c.at === 'account' && c.back === 'results' && c.name === USER && c.res.status === 'sent' && c.res.score === r1.score && /Your global rank/.test(c.text) && c.text.includes(USER + ' (you)'),
      'account created from the results on the public site; run verified by the server at its own score and ranked: ' + JSON.stringify({ at: c.at, back: c.back, res: c.res, text: c.text }));
    // Restart at once
    const rs = await p.evaluate(() => { Online.boards = {}; UI.show('results', { run: Main.run, sum: Main.lastSummary }); const t0 = performance.now(); document.querySelector('#res-retry').click(); return { ms: Math.round(performance.now() - t0), state: Main.state }; });
    ok(rs.ms < 200 && ['playing', 'countdown'].includes(rs.state), 'Restart does not wait for the board: ' + JSON.stringify(rs));
    await p.evaluate(() => Main.quitToMenu());
    // Daily, signed in
    const r2 = await play(p, 'daily', 'pub-d');
    const d = await p.evaluate(async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 400 && !/Your global rank/.test((document.querySelector('#ui .res-online') || {}).textContent || ''); i++) await sleep(50); return { res: Object.assign({}, Online.results[localDateKey()] || {}), text: ((document.querySelector('#ui .res-online') || {}).textContent || '').slice(0, 300) }; });
    ok(d.res.status === 'sent' && d.res.score === r2.score && /Your global rank/.test(d.text) && d.text.includes(USER + ' (you)'), 'Daily run verified and ranked on the public site (score ' + r2.score + '): ' + JSON.stringify(d));
    await p.evaluate(() => Main.quitToMenu());
    const chip = await p.evaluate(() => document.querySelector('#ui .acct-chip').textContent);
    ok(chip.includes(USER) && /Signed in/.test(chip), 'menu shows the name and account status: ' + chip);
    // ---------------- second device: phone-sized touch context, fresh profile
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); const q = await c2.newPage(); watch(q);
    await boot(q);
    const mob = await q.evaluate(() => { const vis = (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }; return { account: vis('#nav-account'), daily: vis('#nav-daily'), online: vis('#nav-online'), play: vis('#nav-play') }; });
    ok(mob.account && mob.daily && mob.online && mob.play, 'phone-sized touch view: Sign in, Daily, Online leaderboards and Play on the menu: ' + JSON.stringify(mob));
    const d2 = await q.evaluate(async ([u, pw]) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      Save.data.settings.tutorialDone = true; document.querySelector('#nav-account').click();
      document.querySelector('#acct-user').value = u.toLowerCase(); document.querySelector('#acct-pass').value = pw; document.querySelector('#acct-submit').click();
      for (let i = 0; i < 300 && !(Online.my && Online.my.classic && Online.st.name); i++) await sleep(50);
      for (let i = 0; i < 100 && !/Classic/.test((document.querySelector('#ui .my-scores') || {}).textContent || ''); i++) await sleep(50);
      const mine = ((document.querySelector('#ui .my-scores') || {}).textContent || '').slice(0, 300); UI.show('menu'); return { name: Online.st.name, my: Online.my, mine, chip: document.querySelector('#ui .acct-chip').textContent };
    }, [USER, PW]);
    ok(d2.name === USER && d2.my && d2.my.classic && d2.my.classic.score === r1.score && /Classic/.test(d2.mine) && d2.chip.includes(USER) && /Signed in/.test(d2.chip), 'second device (fresh profile, phone viewport) signs in by username and sees the verified scores: ' + JSON.stringify(d2));
    // phone results screen: Restart on screen, online panel present
    const r3 = await play(q, 'classic', 'pub-m');
    const lay = await q.evaluate(() => { const r = document.querySelector('#res-retry').getBoundingClientRect(); return { restartTop: Math.round(r.top), restartBottom: Math.round(r.bottom), vh: innerHeight, online: !!document.querySelector('#ui .res-online') }; });
    ok(r3.screen === 'results' && lay.online && lay.restartBottom <= lay.vh && lay.restartTop >= 0, 'phone results: Restart on screen and the online panel present: ' + JSON.stringify(lay));
    if (process.argv[4]) await q.screenshot({ path: process.argv[4] + '/pub-phone-results.png' }); // (optional: no stray "undefined" folder)
    await q.evaluate(() => Main.quitToMenu());
    await p.evaluate(() => Main.quitToMenu ? (Main.state !== 'menu' && Main.quitToMenu()) : 0);
    // delete through the game's own path
    const del = await p.evaluate(async () => { try { const r = await Online.deleteAccount(); return { r: r === undefined ? 'done' : r, signedIn: Online.signedIn() }; } catch (e) { return { err: String(e) }; } });
    ok(!del.err && del.r && del.r.ok !== false && !del.signedIn, 'account deleted through the game: ' + JSON.stringify(del));
    ok(perr.length === 0, 'no page errors: ' + JSON.stringify(perr.slice(0, 5)));
    ok(reqErr.length === 0, 'no failed requests to the project (CORS or network): ' + JSON.stringify(reqErr.slice(0, 5)));
  } catch (e) {
    fail++; console.log('FAIL exception ' + e.message);
    // the throwaway account must not stay on the real boards (pass CU b-P4-7, as tools/live-check.js since pass CS)
    if (p) try { const left = await p.evaluate(async () => { if (!Online.signedIn()) return 'not signed in on the page: if the account was already created, it is still there and must be removed by the owner'; const r = await Online.deleteAccount(); return r && r.ok === false ? 'refused ' + JSON.stringify(r) : 'deleted'; }); console.log('     cleanup: ' + left); }
    catch (e2) { console.log('     cleanup failed: ' + e2.message + ' — delete the throwaway account ' + USER + ' by hand'); }
  }
  await b.close();
  console.log(`public: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
