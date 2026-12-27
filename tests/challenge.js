// Challenge a friend (2.5.0) in a browser: a run goes out as a link, a friend opens it from a chat, races the ghost, sends the own run
// back; and what may come between. The site is served over HTTP as on GitHub Pages; pages reach nothing but this machine. The link's own
// format is tested without a browser in tests/race.js. Usage: node tests/challenge.js   (ONLY='<regex>': some of the tests; those from
// "the race" to "the first player opens the reply" follow one another, and later ones use the reply)
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), SITE = path.join(ROOT, '.shots', 'site-race'), OUT = process.env.SHOTS || path.join(ROOT, '.shots');
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'site.js'), SITE], { stdio: 'inherit' });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css' };
let chat = '', down = false; const asked = []; // the link in the message that is open; the server out of reach; what it was asked for
const srv = http.createServer((q, r) => {
  if (down) return q.socket.destroy(); asked.push(q.url);
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u === '/chat') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(`<!doctype html><title>chat</title><link rel="icon" href="data:,"><a id="l" href="${chat.replace(/&/g, '&amp;')}">link</a>`); }
  const f = path.join(SITE, u.replace(/^\/prism-descent\//, '/') + (u.endsWith('/') ? 'index.html' : '')); if (!u.startsWith('/prism-descent/') || !f.startsWith(SITE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
let pass = 0, fail = 0; const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, IGNORE = /GPU stall due to ReadPixels|GL Driver Message|swiftshader|software WebGL|ERR_FAILED/i;
const ok = (v, m) => { if (!v) throw new Error(m || 'assertion failed'); };
async function t(name, fn) {
  if (ONLY && !ONLY.test(name)) return; const t0 = Date.now(); let timer; const to = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timed out')), 120000); });
  try { await Promise.race([fn(), to]); pass++; console.log(`ok   ${name} (${Date.now() - t0} ms)`); } catch (e) { fail++; console.log(`FAIL ${name}: ${e.message.split('\n').slice(0, 6).join(' | ').slice(0, 900)}`); } finally { clearTimeout(timer); }
}

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const HOME = `http://localhost:${srv.address().port}`, B = HOME + '/prism-descent/';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], PHONE = { viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
  const player = async (o = PHONE) => { const c = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, o)); await c.route(/^https?:\/\/(?!localhost)/, (r) => { c.outside = (c.outside || []).concat(r.request().url()); return r.abort(); });
    await c.addInitScript(() => { window.shared = []; window.refuse = ''; Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => { window.shared.push(d); return window.refuse ? Promise.reject(new DOMException('no', window.refuse)) : Promise.resolve(); } }); }); return c; };
  const ready = (p, screen) => p.waitForFunction((s) => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current && (!s || UI.current === s) && document.getElementById('loading').classList.contains('done'), screen, { timeout: 60000 });
  const quick = (p) => p.evaluate(() => { Main.autoPause = () => {}; Render._render = () => {}; }); // (nothing here looks at the 3D picture)
  const open = async (c, url, screen) => { const p = await c.newPage(); p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text()) && !(down && /Failed to load resource/.test(m.text()))) errs.push(m.text()); }); await p.goto(url); await ready(p, screen); await quick(p); return p; };
  const text = (p) => p.evaluate(() => UI.root.innerText.replace(/\s+/g, ' ')), tap = async (p, sel) => { await p.waitForTimeout(650); /* (taps that carry over from the screen before are dropped) */ await p.tap(sel); await p.waitForTimeout(120); };
  // signed in under a name, as far as this page knows
  const as = (p, name) => p.evaluate((n) => { Online.st.session = { access: 'a.e30.c', refresh: 'r', uid: '00000000-0000-4000-8000-000000000001', exp: Date.now() + 864e5 }; Online.st.name = n; }, name);
  // a run in fast motion that rides by itself until second `secs` and then off the side; { on }: the one that is open; { stop }: only to there
  const ride = (p, o) => p.evaluate((o) => {
    if (!o.offer) Main.canOffer = () => false; if (!o.on) { Save.data.settings.tutorialDone = true; Main.startRun(o.mode || 'classic', { seed: o.seed, instant: true }); }
    const pops = [], pop = UI.pop, key = Input.cfg.keys.left[0]; UI.pop = (t, ...a) => { pops.push(t); return pop.call(UI, t, ...a); }; Main.autopilot = true;
    for (let n = 0; n < 60 * 400 && !['over', 'revive'].includes(Main.state); n++) { Main.update(1 / 60); const T = Main.state === 'playing' ? Main.run.time : 0; if (o.stop && T >= o.stop) break; if (o.secs && T >= o.secs) { Main.autopilot = false; Input.down.add(key); } }
    Main.autopilot = false; Input.down.clear(); UI.pop = pop; const r = Main.run; return { state: Main.state, mode: r.mode, seed: r.seed, seeded: r.seeded, unranked: r.unranked, tt: r.timeLimit, score: Scoring.score(r), race: !!r.race, own: !!(r.ghost && r.race && r.ghost === r.race.ghost), pops, hud: ['score', 'pb', 'left', 'mode'].map((k) => UI._hud[k] && UI._hud[k].textContent).join(' | ') };
  }, o);

  // the first player's run, and its link: the later tests use it
  const A = await player(), a = await open(A, B, 'menu'); await as(a, 'Admin'); let msg = '', link = '', his = 0;
  const from = (p, how) => p.evaluate((how) => { const at = Race.at({ seed: Main.run.seed, mode: Main.run.mode, tt: Main.run.timeLimit }); return at + (how ? Race.encode(Main.run, how) : Race.pack(Main.run)); }, how);
  await (async () => { const r = await ride(a, { seed: 'BLUEFOX7', secs: 42 }); his = r.score; link = await from(a); })();

  await t('the results have the button with Main menu, on the first screen; it sends the score and the link, as text alone', async () => {
    const at = await a.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), b = r('#res-challenge'), m = r('#res-menu'), two = ['#res-menu', '#res-challenge'].map((q) => document.querySelector(q)), row = two[0].parentElement.clientWidth; two.forEach((e) => { e.style.flex = 'none'; }); const need = two.reduce((w, e) => w + e.getBoundingClientRect().width, 8); two.forEach((e) => { e.style.flex = ''; }); return [need <= row ? b.top === m.top && b.left > m.right : b.top >= m.bottom, b.bottom < innerHeight, b.height >= 44, `${Math.round(need)} of ${row} px`]; }); ok(at.every(Boolean), 'where: ' + at); // (beside it where both fit on a line, else below: it depends on the typeface)
    await tap(a, '#res-challenge'); const got = await a.evaluate(() => window.shared); ok(got.length === 1 && Object.keys(got[0]).join() === 'text', JSON.stringify(got).slice(0, 200)); msg = got[0].text;
    ok(msg === `I scored ${his.toLocaleString('en-US')} in Prism Descent. Can you beat it?\n${link}`, msg.slice(0, 200)); ok(link.startsWith(B + 'race/?seed=BLUEFOX7&mode=classic#race=1') && msg.length < 1000 && /^[\w:/.?=&#-]+$/.test(link), msg.length + ' ' + link.slice(0, 120));
    // the name in it: the account's own one, none for a player who is signed out or has never chosen one
    const names = await a.evaluate(() => { const n = () => Race.decode(Race.pack(Main.run)).name, out = [n()], s = Online.st.session; Online.st.name = 'player-0a1b2c3d'; out.push(n()); Online.st.name = 'Admin'; Online.st.session = null; out.push(n()); Online.st.session = s; return out.join(); }); ok(names === 'Admin,,', 'the names: ' + names);
  });

  await t('the button: every kind of run a link can bring has it; the Daily, Zen, Practice, Custom, developer runs and a fall at the start have not', async () => {
    const r = await a.evaluate(() => { const out = {}; for (const m of Object.keys(MODES)) { Main.canOffer = () => false; Main.startRun(m, { seed: Scoring && ['daily', 'weekly'].includes(m) ? null : 'BTN', instant: true }); for (let i = 0; i < 240 && Main.state !== 'over'; i++) Main.update(1 / 60); if (Main.state !== 'over') Main.endRun('finish'); out[m] = !!document.getElementById('res-challenge'); }
      Main.startRun('classic', { seed: 'BTN', instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('finish'); out.short = !!document.getElementById('res-challenge');
      Main.startRun('classic', { seed: 'BTN', instant: true }); Main.run.debugUsed = true; for (let i = 0; i < 240; i++) Main.update(1 / 60); Main.endRun('finish'); out.tools = !!document.getElementById('res-challenge'); return out; });
    ok(Object.entries(r).every(([k, v]) => v === ['classic', 'hardcore', 'timetrial', 'rooftop', 'nojump', 'precision'].includes(k)), JSON.stringify(r));
  });

  await t('from a chat, on the first visit ever: the challenge and three lines of help; Back leads to the chat, forward to the challenge', async () => {
    chat = link; const c = await player(), p = await c.newPage(); await p.goto(HOME + '/chat'); const n = await p.evaluate(() => history.length); await p.tap('#l'); await ready(p, 'race'); await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, 'challenge-first.png') });
    const s = await text(p); ok(s === `Prism Descent Classic Can you beat Admin? ${his.toLocaleString('en-US')} points Race Admin’s ghost on the same course. Slide a finger to steer Swipe up to jump Avoid striped shapes Race Main menu`, s);
    ok(await p.evaluate(() => [...UI.root.querySelectorAll('button')].every((b) => b.getBoundingClientRect().bottom <= innerHeight)), 'all of it on the first screen'); ok(await p.evaluate(() => history.length) === n + 1, 'race/ has left an entry');
    ok(p.url() === link.replace('/race/', '/'), p.url().slice(0, 150)); await p.goBack(); await p.waitForTimeout(200); ok(p.url() === HOME + '/chat', p.url()); await p.goForward(); await ready(p, 'race'); await c.close();
  });

  const F = await player(), f = await open(F, link, 'race'); // the friend, for the next tests
  await t('the race: the same course and the friend\'s ghost, no tutorial, nothing of the own settings; the display says what to beat', async () => {
    await f.evaluate(() => { Save.data.settings.gfx.ghost = false; Save.data.settings.unranked = true; Main.lastMode = 'precision'; }); await tap(f, '#race-go'); ok(await f.evaluate(() => Main.state === 'countdown' && UI.current === 'countdown'), 'no How to play in between');
    const r = await ride(f, { on: true, stop: 6 }); ok(r.race && r.own && r.seed === 'BLUEFOX7' && r.seeded && r.unranked === false && r.mode === 'classic', JSON.stringify(r)); ok(r.hud.includes(`Beat ${his.toLocaleString('en-US')}`) && /(m (ahead of|behind)|Level with)\u00a0Admin/.test(r.hud), r.hud);
    const o = await f.evaluate(() => { const g = Render.ghost && Render.ghost.slice(); Main.pause(); return { g: !!g, name: Render.ghostName, mode: Main.lastMode, un: Save.data.settings.unranked, done: Save.data.settings.tutorialDone }; }); ok(o.g && o.name === 'Admin' && o.mode === 'precision' && o.un === true && o.done === true, JSON.stringify(o));
    // the name stands over a ghost near the player, never where the next obstacles appear, and not over the player's own sphere
    const tag = await f.evaluate(() => { const st = Main.run.st, was = Render.ghost, out = [[3, 1.5], [6, 0], [14, 0], [45, 0], [0, 0.5], [-3, 1]].map(([d, x]) => { Render.ghost = [st.s + d, st.x + x, st.h]; Render._updGhost(st); return Render.G.tag.visible ? Math.round(Render.G.tag.material.opacity * 100) : 0; }); Render.ghost = was; return out.join(); }); ok(tag === '100,100,0,0,0,0', 'the name at 3, 6, 14 and 45 m ahead, side by side and 3 m behind: ' + tag);
    // more solid than the ghost of one's own best run, in the colour of the score to beat, with a dark rim; fading behind the player
    const look = await f.evaluate(() => { const st = Main.run.st, was = Render.ghost, G = Render.G, c = Render.colors, at = (d) => { Render.ghost = [st.s + d, st.x, st.h]; Render._updGhost(st); return [G.mesh, G.ring, G.rim].map((m) => (m.visible ? +m.material.opacity.toFixed(2) : 0)).join('/'); }, out = { near: at(6), behind: at(-3.7), col: '#' + G.mesh.material.color.getHexString() === c.hudAccent.toLowerCase() && c.hudAccent.toLowerCase() !== c.ballGlow.toLowerCase(), rim: G.rim.material.color.getHex() === 0 }; Render.ghost = was; return out; }); ok(look.near === '0.5/0.9/0.6' && look.behind === '0.05/0.09/0.06' && look.col && look.rim, 'the ghost: ' + JSON.stringify(look));
    await f.evaluate(() => { [...UI.root.querySelectorAll('button')].find((b) => b.textContent === 'Restart').click(); }); ok(await f.evaluate(() => !!Main.run.race && Main.run.seed === 'BLUEFOX7'), 'Restart on the pause screen is the race again');
  });

  await t('lost: what is missing, Race again first; nothing for the online board', async () => {
    const r = await ride(f, { on: true, secs: 20 }); ok(!r.pops.some((x) => /crashed|beaten/.test(x)), r.pops.join()); const s = await text(f); ok(s.startsWith(`Not this time FINAL SCORE ${r.score.toLocaleString('en-US')} Admin ${his.toLocaleString('en-US')} ${(his - r.score).toLocaleString('en-US')} points short Race again Challenge back Main menu`), s.slice(0, 260));
    ok(!/Online ranking|Same seed|Copy seed link|Challenge a friend/.test(s) && /Seed BLUEFOX7 Races are not on the online leaderboards\./.test(s), s); const heard = (await f.evaluate(() => document.getElementById('res-retry').getAttribute('aria-describedby').split(' ').map((i) => document.getElementById(i).textContent).join(' | '))).replace(/\s/g, ' '); ok(heard.startsWith(`Not this time | ${r.score.toLocaleString('en-US')} | ${(his - r.score).toLocaleString('en-US')} points short`), 'what a screen reader hears of it: ' + heard); ok(await f.evaluate(() => !Online.st.queue.length && document.querySelector('.res-main .primary').id === 'res-retry'), 'queued, or another main button'); await f.screenshot({ path: path.join(OUT, 'challenge-lost.png') });
  });

  let reply = '';
  await t('won: said once when it happens and at the end; Challenge back first, with the own best try', async () => {
    await tap(f, '#res-retry'); const r = await ride(f, { on: true, secs: 58 }); ok(r.pops.filter((x) => x === 'Admin crashed!').length === 1 && r.pops.filter((x) => x === `${his.toLocaleString('en-US')} beaten!`).length === 1, r.pops.join()); ok(r.hud.includes(`${his.toLocaleString('en-US')} beaten!`), r.hud);
    const s = await text(f); ok(s.startsWith(`You beat Admin! FINAL SCORE ${r.score.toLocaleString('en-US')} Admin ${his.toLocaleString('en-US')} ${(r.score - his).toLocaleString('en-US')} points ahead`) && /Challenge back Race again Main menu/.test(s), s.slice(0, 300)); await f.screenshot({ path: path.join(OUT, 'challenge-won.png') });
    await tap(f, '#race-send'); reply = await f.evaluate(() => window.shared.pop().text); ok(reply.startsWith(`I beat your ${his.toLocaleString('en-US')} with ${r.score.toLocaleString('en-US')}. Your turn!\n${B}race/?seed=BLUEFOX7&mode=classic#race=1`), reply.slice(0, 200));
    // a worse try after it: the best one is still the one that goes back
    await tap(f, '#res-retry'); const w = await ride(f, { on: true, secs: 8 }); ok((await text(f)).includes(`points short · Your best here ${r.score.toLocaleString('en-US')}`), (await text(f)).slice(0, 200)); await tap(f, '#race-send'); ok(await f.evaluate(() => window.shared.pop().text) === reply, 'the best try'); ok(w.score < r.score);
  });

  await t('a reload finds the challenge again, with the own best; Main menu cleans the address; beaten, it has no row in the menu', async () => {
    await f.reload(); await ready(f, 'race'); await quick(f); ok(/Can you beat Admin\? [\d,]+ points You did, with [\d,]+\. Race again Challenge back Main menu$/.test(await text(f)), await text(f)); await tap(f, '#race-menu'); await f.waitForTimeout(300); ok(await f.evaluate(() => UI.current === 'menu' && location.search + location.hash === '' && !document.getElementById('nav-race')), f.url().slice(0, 100));
  });

  await t('the first player opens the reply: a friend without a name; left for the menu it waits there in a row; Back from it leads to the menu', async () => {
    const p = await open(A, reply.split('\n')[1], 'race'), s = await text(p); ok(/Can you beat your friend\? [\d,]+ points Race your friend’s ghost on the same course\. Race Main menu$/.test(s), s); await tap(p, '#race-menu'); await p.waitForTimeout(300); ok(/Race your friend · [\d,]+/.test(await text(p)), await text(p));
    ok(await p.evaluate(() => { let e = document.getElementById('nav-race').previousElementSibling; while (e && !e.id) e = e.previousElementSibling; return e && e.id; }) === 'nav-play', 'right under Play'); await tap(p, '#nav-race'); ok(await p.evaluate(() => UI.current) === 'race'); await p.goBack(); await p.waitForTimeout(400); ok(await p.evaluate(() => UI.current) === 'menu', 'Back'); await tap(p, '#nav-race'); await tap(p, '#race-go');
    ok(await p.evaluate(() => Render.ghostName) === 'Friend'); await ride(p, { on: true, secs: 10 }); ok(await p.evaluate(() => { Main.quitToMenu(); const k = Race.last(); return k && k.mine && k.mine.score > 0; }), 'the own try is kept'); await p.close();
  });

  await t('a run after it is a normal one: no challenge, no name, the own mode', async () => {
    const r = await f.evaluate(() => { Main.startRun(Main.lastMode || 'classic', { instant: true }); return [Main.run.race === undefined, Render.ghostName === '', Main.run.seed !== 'BLUEFOX7']; }); ok(r.every(Boolean), r.join()); await f.evaluate(() => Main.quitToMenu());
    const c = await player({ viewport: { width: 1280, height: 720 } }), p = await open(c, B, 'menu'), one = await p.evaluate(() => { window.plays = []; const play = Sound.play; Sound.play = (n, ...a) => { plays.push(n); return play.call(Sound, n, ...a); }; return true; }); await ride(p, { seed: 'OWNGHOST', secs: 15 }); ok(one && await p.evaluate(() => plays.includes('record') && !document.querySelector('.res-rival')), 'the sound of an own best');
    const o = await p.evaluate(() => { Main.restart(true); for (let i = 0; i < 900 && !(Main.state === 'playing' && Main.run.time > 5); i++) Main.update(1 / 60); const st = Main.run.st, G = Render.G, c = Render.colors, at = (d) => { Render.ghost = [st.s + d, st.x, st.h]; Render._updGhost(st); return [G.mesh, G.ring, G.rim].map((m) => (m.visible ? +m.material.opacity.toFixed(2) : 0)).join('/') + (G.tag ? ' name' : ''); }, out = { ghost: !!Main.run.ghost, near: at(6), behind: at(-3.7), col: '#' + G.mesh.material.color.getHexString() === c.ballGlow.toLowerCase() }; UI.updateHud(Main.run, 60); UI.layoutHud && UI.layoutHud(); out.beside = !UI.hudEl.classList.contains('stack') && !UI.hudEl.classList.contains('race') && /ghost/.test(UI._hud.left.textContent); return out; });
    ok(o.ghost && o.near === '0.32/0.55/0' && o.behind === '0.32/0.55/0' && o.col && o.beside, 'the own ghost: ' + JSON.stringify(o)); await c.close();
  });

  await t('at the revive offer: how far it is; the page hidden there and thrown away: the own best is kept, and the saved run is told', async () => {
    const c = await player(), p = await open(c, link, 'race'); await p.evaluate(() => Race.go()); const r = await ride(p, { on: true, secs: 30, offer: true }); ok(r.state === 'revive' && (await text(p)).includes(`${(his - r.score).toLocaleString('en-US')} short of Admin`), await text(p));
    ok(/Keep going\? Classic [\d,]+/.test(await text(p)) && /One revive in this race/.test(await text(p)) && !/[Rr]anked/.test(await text(p)), 'a race is on no leaderboard: ' + await text(p)); ok(await p.evaluate(() => { const c = Main.run.race, was = c.score; c.score = 1; UI.show('revive', { run: Main.run }); const s = UI.root.innerText; c.score = was; UI.show('revive', { run: Main.run }); return /[\d,]+ ahead of Admin/.test(s); }), 'ahead at the offer');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const q = await open(c, link, 'race'); await q.waitForTimeout(300); const s = await text(q);
    ok(s.includes(`Your best here: ${r.score.toLocaleString('en-US')}`) && /Main menu Your last run is saved/.test(s), s); await q.close(); // the first page is still there: revived, the race goes on
    const v = await p.evaluate(async () => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); Save.data.wallet.shards = 500; Save.write(); UI.show('revive', { run: Main.run }); await Main.revive('shards'); return [Main.state, !!Main.run.race]; }); ok(v.join() === 'countdown,true', v.join());
    const w = await ride(p, { on: true, secs: 50 }); ok(w.race && await p.evaluate(() => { const c = Race.decode(Race.on.mine.text); return c.revives === 1 && !c.lost && c.score === Scoring.score(Main.run); }), 'the link of a run with a revive'); await c.close();
  });

  await t('what arrives of a link: cut short, from changed courses, damaged, of a newer version, with things added', async () => {
    const at = link.indexOf('#race='), cases = [
      ['cut', link.slice(0, -30), 'race', /The link was cut short, so there is no ghost\. Same course, same score to beat\./], ['damaged', link.slice(0, at + 12) + link.slice(at + 13), 'menu', /Challenge not loaded The link is incomplete\. Ask your friend to send it again\. You can still play its course: press Play\./],
      ['damaged, without the course', B + link.slice(at, at + 12) + link.slice(at + 13), 'menu', /The link is incomplete\. Ask your friend to send it again\. (?!You can still)/], ['newer', B + '?seed=BLUEFOX7&mode=classic#race=' + await a.evaluate(() => { const v = Race.V; Race.V = 2; const x = '2' + Race.part('abc'); Race.V = v; return x; }), 'menu', /It needs the newest version of the game\. Update in the menu, or open the link again\./],
      ['a messenger\'s own parameters', link.replace('#', '&fbclid=IwAR0abc#') + '?utm=1', 'race', /Race Admin’s ghost/], ['# written as %23', link.replace('#', '%23'), 'race', /Race Admin’s ghost/], ['a sign-in behind it', link + '&access_token=abc&refresh_token=def', 'race', /Race Admin’s ghost/]];
    for (const [name, url, screen, want] of cases) { const c = await player(), p = await open(c, url, screen); await p.waitForTimeout(250); const s = await text(p); ok(want.test(s), name + ': ' + s.slice(0, 420)); ok(await p.evaluate(() => document.querySelectorAll('.toast').length) <= (screen === 'menu' ? 1 : 0), name + ': one notice, not two: ' + s.slice(0, 420)); ok(!/access_token|utm/.test(p.url()), name + ': ' + p.url().slice(0, 200)); await c.close(); }
    const c = await player(); await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { Ghost.gen = () => '99.1'; })); const p = await open(c, link, 'race'); ok(/The courses have changed since then\. No ghost this time, just the score\./.test(await text(p)), await text(p)); await p.evaluate(() => Race.go()); const r = await ride(p, { on: true, stop: 3 }); ok(r.race && !r.own && /Beat/.test(r.hud) && !/Admin/.test(r.hud), JSON.stringify(r)); await c.close();
    // another one on the same course, opened in the same tab: only what stands behind the # is new
    const d = await player(), q = await open(d, link, 'race'); await q.evaluate((x) => { location.hash = 'race=' + x; }, reply.split('#race=')[1]); await q.waitForFunction(() => typeof UI !== 'undefined' && UI.current === 'race' && /Can you beat your friend/.test(UI.root.innerText), null, { timeout: 20000 });
    await quick(q); await tap(q, '#race-menu'); await q.waitForTimeout(300); ok(q.url() === B, 'the menu has the plain address'); await q.evaluate((x) => { location.hash = 'race=' + x; }, link.split('#race=')[1]); await q.waitForFunction(() => typeof UI !== 'undefined' && UI.current === 'race' && /Can you beat Admin/.test(UI.root.innerText), null, { timeout: 20000 }); await d.close();
  });

  await t('a run too long for a link: the ghost ends, and that is said; the score to beat stays', async () => {
    const c = await player(), s = await open(c, B, 'menu'); await as(s, 'Admin'); await ride(s, { seed: 'BLUEFOX7', secs: 42 }); const cut = await from(s, { name: 'Admin', max: 160 }), p = await open(c, cut, 'race'), g = await p.evaluate(() => [Race.on.ghost.cut, Race.on.ghost.n]); ok(g[0], g.join()); await p.evaluate(() => Race.go());
    const r = await ride(p, { on: true, stop: g[1] / 10 + 1 }); ok(r.pops.filter((x) => x === 'The ghost ends here').length === 1 && !r.pops.some((x) => /crashed/.test(x)) && /Beat/.test(r.hud) && !/Admin/.test(r.hud), JSON.stringify(r)); ok(await p.evaluate(() => Render.ghost === null)); await c.close();
  });

  await t('one challenge is kept: the newest, for a week; not one\'s own; a race of an older one leaves it alone; a reset takes it away', async () => {
    const c = await player(), p = await open(c, link, 'race'), other = reply.split('\n')[1], q = await open(c, other, 'race'); await p.evaluate(() => Race.go()); await ride(p, { on: true, secs: 12 }); ok(await p.evaluate((x) => { const k = Race.last(); return k.text === x && !k.mine && !!Race.on.mine; }, other.split('#race=')[1]), 'the older one has changed the newer one');
    ok(await q.evaluate(() => { const k = Store.get(Race.KEY); k.at = Date.now() - 7 * 864e5 + 60e3; Store.set(Race.KEY, k); UI.show('menu'); return !!document.getElementById('nav-race'); }), 'a week, not less'); ok(await q.evaluate(() => { const k = Store.get(Race.KEY); k.at = Date.now() - 7 * 864e5 - 1; Store.set(Race.KEY, k); UI.show('menu'); return Race.last() === null && !document.getElementById('nav-race'); }), 'a week old'); await q.close();
    await p.evaluate(() => { Main.quitToMenu(); Race.wipe(); }); await p.waitForTimeout(400); ok(p.url() === B, 'the address after the race: ' + p.url().slice(0, 120)); await as(p, 'Admin'); await p.evaluate(() => Online.save()); const own = await open(c, link, 'race'); ok(await own.evaluate(() => Online.st.name === 'Admin' && /Can you beat Admin/.test(UI.root.innerText) && !Store.get(Race.KEY)), 'an own link is kept'); await own.close();
    await p.evaluate((x) => { Online.st.name = 'Other'; Race.open(Object.assign(Race.decode(x), { text: x }), true); UI.show('menu'); UI.show('settings', { tab: 'data' }); UI.confirm = async () => true; [...UI.root.querySelectorAll('button')].find((b) => /Reset progress/.test(b.textContent)).click(); }, link.split('#race=')[1]); await p.waitForTimeout(300); ok(await p.evaluate(() => !Store.get(Race.KEY)), 'after a reset'); await c.close();
  });

  await t('a guest\'s own link, opened to look at it: no challenge of a friend, and it does not push one out', async () => {
    const c = await player(), p = await open(c, link, 'race'); await p.evaluate(() => Main.quitToMenu()); await ride(p, { seed: 'MYOWN', secs: 9 }); const mine = await from(p), q = await open(c, mine, 'race'); ok(await q.evaluate(() => !Race.on.name && Race.on.seed === 'MYOWN' && Race.last().name) === 'Admin', 'the friend\'s challenge is gone'); await q.close();
    const d = await player(), f = await open(d, mine, 'race'); ok(await f.evaluate(() => Race.last().seed) === 'MYOWN', 'for anybody else it is one'); await d.close(); await c.close();
  });

  await t('a computer: keys in the help, the link is copied and the button says so; a sheet closed again says nothing, one that is refused copies', async () => {
    const c = await player({ viewport: { width: 1280, height: 720 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await open(c, link, 'race'); ok(/← and → to steer Space to jump Avoid striped shapes/.test(await text(p)), await text(p)); await as(p, 'Zoe'); ok(await p.evaluate(() => { const b = document.activeElement, d = b.id === 'race-go' && b.getAttribute('aria-describedby').split(' ').map((i) => document.getElementById(i).textContent).join(' | '); b.blur(); return d; }) === `Can you beat Admin? | ${his.toLocaleString('en-US')}points`, 'what a screen reader hears first'); await p.keyboard.press('Enter'); await p.waitForFunction(() => Main.state === 'countdown'); /* (no button has the focus) */ await ride(p, { on: true, secs: 14 });
    // (signed in, a run of one's own would go to the online board now; a race does not)
    await p.waitForTimeout(300); ok(!(c.outside || []).some((u) => /\/functions\//.test(u)) && await p.evaluate(() => !Online.st.queue.length && Race.on.mine.name === 'Zoe' && !/Online ranking/.test(UI.root.innerText)), 'sent, or the name is missing: ' + (c.outside || []).join(' '));
    await p.waitForTimeout(650); await p.click('#race-send'); await p.waitForFunction(() => /Link copied/.test(document.getElementById('race-send').textContent)); ok(/^I got [\d,]+ against your [\d,]+\. Rematch\?\nhttp.*#race=1\w+$/.test(await p.evaluate(() => navigator.clipboard.readText())), await p.evaluate(() => navigator.clipboard.readText())); ok(await p.evaluate(() => window.shared.length === 0)); await p.keyboard.press('r'); await p.waitForTimeout(200); ok(await p.evaluate(() => !!Main.run.race && Main.state !== 'over'), 'R'); await c.close();
    const d = await player(Object.assign({ permissions: ['clipboard-read', 'clipboard-write'] }, PHONE)), m = await open(d, B, 'menu'); await ride(m, { seed: 'BTN', secs: 5 }); for (const [why, want] of [['AbortError', 'Challenge a friend'], ['NotAllowedError', 'Link copied']]) { await m.evaluate((w) => { window.refuse = w; }, why); await tap(m, '#res-challenge'); await m.waitForTimeout(200); ok(await m.evaluate(() => document.getElementById('res-challenge').textContent) === want, why); } await d.close();
  });

  await t('in the Android app: it goes out by the phone\'s own sheet, as text alone; a link the phone hands to the app opens the race, from the results at once, over a run after a question', async () => {
    const c = await player(Object.assign({ userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 PrismDescentApp/1' }, PHONE));
    await c.addInitScript(() => { window.sent = []; window.PrismApp = { ready() {}, play() {}, awake() {}, share: (...a) => { sent.push(a); return true; }, save: () => '', textSize: () => 1, keep() {}, kept: () => '', incoming: () => { const s = window.given || ''; window.given = ''; return s; } }; });
    const p = await open(c, B, 'menu'); await as(p, 'Zoe'); const r = await ride(p, { seed: 'BLUEFOX7', secs: 9 }); await tap(p, '#res-challenge'); const got = await p.evaluate(() => [window.sent, window.shared.length, document.getElementById('res-challenge').textContent]);
    ok(got[0].length === 1 && got[0][0].slice(0, 3).join('') === '' && got[0][0][3] === `I scored ${r.score.toLocaleString('en-US')} in Prism Descent. Can you beat it?\n${await from(p)}` && !got[1] && got[2] === 'Challenge a friend', JSON.stringify(got).slice(0, 300));
    const there = async (what) => { await ready(p, 'race'); ok(/Can you beat Admin/.test(await text(p)) && p.url().startsWith(B) && !/\/race\//.test(p.url()), what + ': ' + p.url().slice(0, 100) + ' ' + (await text(p)).slice(0, 200)); };
    await Promise.all([p.waitForNavigation(), p.evaluate((l) => { window.given = l; PrismIncoming(); }, link)]); await there('from the results');
    await p.evaluate((l) => { Main.startRun('classic', { instant: true, seed: 'WAITS' }); Main.pause(); window.given = l; PrismIncoming(); }, link); await p.waitForFunction(() => !!UI.modal); ok(/The run that waits here ends/.test(await text(p)), await text(p)); await p.waitForTimeout(600); await Promise.all([p.waitForNavigation(), p.evaluate(() => { [...document.querySelectorAll('.dialog .btn')].find((b) => /Open it/.test(b.textContent)).click(); })]); await there('over a run'); await c.close();
  });

  await t('the one-file copy sends the public address; the version for children has none of it', async () => {
    const c = await player(), p = await open(c, 'file://' + path.join(SITE, 'dist', 'PrismDescent.html'), 'menu'); await ride(p, { seed: 'BTN', secs: 5 }); ok((await from(p)).startsWith('https://thetwinsagez-bit.github.io/prism-descent/race/?seed=BTN&mode=classic#race=1')); ok(await p.evaluate(() => !!document.getElementById('res-challenge')));
    const s = await open(c, B + 'dist/PrismDescent.html', 'menu'); await ride(s, { seed: 'BTN', secs: 5 }); ok((await from(s)).startsWith('https://thetwinsagez-bit.github.io/prism-descent/race/?seed=BTN'), 'the one-file copy on a server has no race/ beside it'); const how = (p) => p.evaluate(() => { Main.quitToMenu(); UI.show('howto'); return /Challenge a friend/.test(UI.root.innerText); }); ok(await how(s), 'How to play');
    const k = await open(c, B + 'guide/play/' + link.slice(link.indexOf('?')), 'menu'); await ride(k, { seed: 'BTN', secs: 5 }); ok(await k.evaluate(() => window.PD_FAMILY === true && !document.getElementById('res-challenge') && !/hallenge a friend/.test(UI.root.innerText)), 'the version for children'); ok(!(await how(k)), 'How to play for children'); await k.evaluate(() => { Main.startRun('classic', { instant: true }); Main.quitToMenu(); }); await c.close();
  });

  await t('the Rooftop Challenge says where its points are, before the first try and after it; No Jump says nothing of jumping', async () => {
    const c = await player(), p = await open(c, link, 'race'), at = (o, m) => p.evaluate(([o, m]) => { const c = window.first || (window.first = Object.assign({}, Race.on)); Race.open(Object.assign({}, c, o, { mine: m ? { score: 12, text: '' } : null, ph: Ghost.paramHash(Object.assign({}, TRACK_DEFAULTS, MODES[o.mode].params(Save.data.settings, null))) }), false); return UI.root.innerText.replace(/\s+/g, ' '); }, [o, m]);
    ok(/points Race Admin’s ghost\. The points are on the roofs, not on the ground\. Slide a finger/.test(await at({ mode: 'rooftop' })), await at({ mode: 'rooftop' })); ok(/Your best here: 12 The points are on the roofs, not on the ground\. /.test(await at({ mode: 'rooftop' }, true)), await at({ mode: 'rooftop' }, true));
    const n = await at({ mode: 'nojump' }); ok(/Slide a finger to steer Avoid striped shapes/.test(n) && !/jump(?! )|roofs|Swipe/.test(n), n); ok(!/roofs/.test(await at({ mode: 'classic' }, true)), 'the other modes'); await c.close();
  });

  await t('a Time Trial of 30 s that was ridden unranked, for a friend with other settings: its length, its revives; ahead is ahead; the line stands under the score', async () => {
    const c = await player(), s = await open(c, B, 'menu'); await as(s, 'Admin'); await s.evaluate(() => { Save.data.settings.timeTrial = 30; Save.data.settings.unranked = true; }); const h = await ride(s, { seed: 'TT30', mode: 'timetrial' }), l = await from(s); ok(h.tt === 30 && h.unranked && /&mode=timetrial&tt=30#/.test(l), JSON.stringify(h)); await s.close();
    const d = await player({ viewport: { width: 1280, height: 720 } }), p = await open(d, l, 'race'); ok(/Time Trial 30s Can you beat Admin/.test(await text(p)), await text(p)); await p.evaluate(() => { Save.data.settings.timeTrial = 90; Save.data.settings.unranked = false; Race.go(); }); const r = await ride(p, { on: true, stop: 8 }); ok(r.tt === 30 && r.unranked === true && await p.evaluate(() => Main.run.reviveMax) === 3, JSON.stringify(r));
    const g = await p.evaluate(() => { const st = Main.run.st, out = [20, -20, 0].map((d) => { Render.ghost = [st.s + d, st.x, st.h]; UI.updateHud(Main.run, 60); return UI._hud.mode.textContent.replace(/\s/g, ' '); }); return out.concat(UI.hudEl.classList.contains('stack')); }); ok(g.join() === '20 m behind Admin,20 m ahead of Admin,Level with Admin,true', g.join()); await d.close();
  });

  await t('level: no win and no defeat, on the display, at the end, in the answer and in the menu; close is called close; overtaking is said once', async () => {
    const c = await player(), p = await open(c, link, 'race'); await p.evaluate(() => Race.go()); await ride(p, { on: true, stop: 9 });
    const r = await p.evaluate(() => { const R = Main.run, c = R.race, pops = [], pop = UI.pop, score = Scoring.score(R), out = {}, st = R.st; UI.pop = (t, ...a) => { pops.push(t); return pop.call(UI, t, ...a); };
      for (const d of [0.5, -2, 1, 4, 0.5, -1.5, 5, -3]) { Render.ghost = [st.s + d, st.x, st.h]; UI.updateHud(R, 60); } out.passed = pops.filter((x) => x === 'You passed Admin!').length; const first = pops.length; Render.ghost = [st.s + 9, st.x, st.h];
      c.score = score; UI.updateHud(R, 60); out.more = pops.length - first; out.goal = UI._hud.pb.textContent; Main.endRun('crash'); out.text = UI.root.innerText.replace(/\s+/g, ' ').slice(0, 170); out.reply = Race.reply(c).split('\n')[0]; out.beaten = pops.filter((x) => /beaten/.test(x)).length;
      out.title = [0.96, 0.94].map((k) => { c.score = Math.round(score / k); UI.show('results', { run: R, sum: Main.lastSummary }); return document.getElementById('res-title').textContent; }).join(); const k = Store.get(Race.KEY); k.mine = k.text; Store.set(Race.KEY, k); Main.quitToMenu(); out.row = !!document.getElementById('nav-race'); out.score = score.toLocaleString('en-US'); UI.pop = pop; return out; });
    ok(r.passed === 1 && r.more === 0 && r.beaten === 0 && r.goal === `Beat ${r.score}` && r.text.startsWith(`It’s a draw! FINAL SCORE ${r.score} Admin ${r.score} Exactly the same score Race again Challenge back Main menu`) && r.reply === `I got ${r.score}, exactly like you. Rematch?` && r.title === 'So close!,Not this time' && r.row, JSON.stringify(r)); await c.close();
  });

  await t('opened in two pages: the better try counts, whichever it was ridden in', async () => {
    const c = await player(), p = await open(c, link, 'race'), q = await open(c, link, 'race'); await p.evaluate(() => Race.go()); await q.evaluate(() => Race.go()); const good = await ride(q, { on: true, secs: 30 }), less = await ride(p, { on: true, secs: 12 }); ok(less.score < good.score, `${less.score} ${good.score}`);
    ok(await p.evaluate(() => [Race.last().mine.score, Race.on.mine.score].join()) === `${good.score},${good.score}`, 'the kept try: ' + await p.evaluate(() => Race.last().mine.score)); ok((await text(p)).includes(`Your best here ${good.score.toLocaleString('en-US')}`), (await text(p)).slice(0, 200)); await c.close();
  });

  await t('without its ghost a challenge has none: not the own best one under the friend\'s name; what was learnt on the first screen is kept', async () => {
    const c = await player(), p = await open(c, link.slice(0, -30), 'race'); await p.evaluate(() => Race.go()); ok(await p.evaluate(() => { Save.flush(); return JSON.parse(localStorage.getItem(SAVE_KEY)).settings.tutorialDone; }) === true, 'the help was seen'); await ride(p, { on: true, secs: 6 });
    await p.evaluate(() => Main.quitToMenu()); await ride(p, { seed: 'BLUEFOX7', secs: 20 }); ok(await p.evaluate(() => { Main.startRun('classic', { instant: true, seed: 'BLUEFOX7' }); return !!Main.run.ghost; }), 'there is an own ghost on this course'); const r = await p.evaluate(() => { Main.quitToMenu(); Race.open(Race.last(), false); Race.go(); return [!Main.run.ghost, !!Main.run.race, Main.ghostPos() === null]; }); ok(r.every(Boolean), 'it runs along: ' + r); await c.close();
  });

  await t('a link of a newer version waits in the address for the update, and is gone after a run; its course is not offered by itself', async () => {
    const l = B + '?seed=BLUEFOX7&mode=classic#race=' + await a.evaluate(() => { const v = Race.V; Race.V = 2; const x = '2' + Race.part('abc'); Race.V = v; return x; }), c = await player(); await c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (typeof f === 'function' && f.name === 'look') window.looked = ms; return st(f, ms, ...a); }; });
    const p = await open(c, l, 'menu'); await p.evaluate(() => { UI.show('settings'); UI.show('menu'); }); await p.waitForTimeout(300); ok(p.url() === l && await p.evaluate(() => !Main.pendingSeed && window.looked < 1000), p.url().slice(0, 150) + ' ' + await p.evaluate(() => window.looked)); await p.reload(); await ready(p, 'menu'); await quick(p); ok(p.url() === l, 'after a reload');
    await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true }); Main.quitToMenu(); }); await p.waitForTimeout(400); ok(p.url() === B, 'after a run: ' + p.url().slice(0, 150)); const q = await open(c, B, 'menu'); ok(await q.evaluate(() => window.looked) === 4000, 'as ever without a challenge'); await c.close();
  });

  await t('everything behind the # lost on the way: it says so, and its course is there', async () => {
    const c = await player(), p = await open(c, link.slice(0, link.indexOf('#')), 'menu'); await p.waitForTimeout(250); ok(/Challenge not loaded The link is incomplete\. Ask your friend to send it again\. You can still play its course: press Play\./.test(await text(p)), await text(p)); ok(p.url() === B && await p.evaluate(() => { Save.data.settings.tutorialDone = true; document.getElementById('nav-play').click(); return Main.run.seed; }) === 'BLUEFOX7', p.url()); await c.close();
  });

  await t('without a connection, once the game has been opened: the challenge with its ghost', async () => {
    const c = await player(Object.assign({}, PHONE, { serviceWorkers: 'allow' })), p = await open(c, B, 'menu'); await p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((r) => { if (navigator.serviceWorker.controller) r(); else navigator.serviceWorker.addEventListener('controllerchange', r); }))); await p.reload(); await ready(p, 'menu'); await p.waitForTimeout(500);
    down = true; try { const q = await open(c, link, 'race'); ok(/Race Admin’s ghost/.test(await text(q)), await text(q)); const n = await open(c, link.slice(0, link.indexOf('#')), 'menu'); await n.waitForTimeout(250); ok(/Challenge not loaded/.test(await text(n)), await text(n)); } finally { down = false; } await c.close();
  });

  await t('names: none that passes for the game\'s staff, but the developer\'s own; a number in one is no telephone link; a long one is cut over the ghost, and the old one leaves the graphics card', async () => {
    const c = await player(), p = await open(c, link, 'race'), r = await p.evaluate((x) => { const run = { mode: 'classic', seed: 'N', time: 9, dist: 90, bonus: 500, M: { mul: 1 }, P: {}, ghostRec: null }, read = (name) => { const s = Scoring.score; Scoring.score = () => 500; try { return Race.decode(Race.encode(run, { name })).name; } finally { Scoring.score = s; } }, out = { names: ['Admin', 'Moderator', 'Prism Descent Team', 'Supp0rt', 'Zoe', 'Modesty'].map(read).join() };
      out.tel = document.querySelector('meta[name="format-detection"]').content; let gone = 0; const w = (n) => { Render._ghostTag(n); const G = Render.G; G.tag.material.map.addEventListener('dispose', () => gone++); G.tag.material.addEventListener('dispose', () => gone++); return G.tag.material.map.image.width - 24; }; const short = w('Admin'), long = w('WWWWWWWWWWWWWWWWWWWW'); out.w = [short > 60 && short < 330, long > 200 && long <= 330]; Render._ghostTag(''); out.gone = gone; return out; }, link);
    ok(r.names === 'Admin,,,,Zoe,Modesty' && r.tel === 'telephone=no' && r.w.every(Boolean) && r.gone === 4, JSON.stringify(r)); await c.close();
  });

  await t('the name over the ghost passes behind the player\'s own sphere, outline and all; none in a low window with a large display', async () => {
    const c = await player(), p = await c.newPage(); p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); await p.goto(link); await ready(p, 'race'); const r = await p.evaluate(() => { Main.autoPause = () => {}; Main.canOffer = () => false; Main.loop = () => {}; Save.data.settings.gfx.preset = 'low'; Main.applySettings(); Race.go(); Main.autopilot = true; for (let n = 0; n < 900 && !(Main.state === 'playing' && Main.run.time > 6); n++) Main.update(1 / 60); Main.autopilot = false;
      const st = Main.run.st, G = Render.G, S = Render.S, gl = Render.renderer.getContext(), out = {}, k = gl.drawingBufferHeight / Render.H; Render.ghost = [st.s + 4, st.x, st.h]; Render._updGhost(st); G.group.visible = false;
      const v = S.group.position.clone(), far = v.distanceTo(Render.camera.position); v.project(Render.camera); const X = Math.round((v.x + 1) / 2 * gl.drawingBufferWidth), Y = Math.round((v.y + 1) / 2 * gl.drawingBufferHeight), r = PHYS.R / far * Render.camera.projectionMatrix.elements[5] * gl.drawingBufferHeight / 2, n = Math.ceil(r * 2.4);
      const shot = (on) => { G.tag.visible = on; G.tag.material.opacity = 1; G.tag.center.set(0.5, 0.5); G.tag.position.copy(S.group.position); Render.renderer.setRenderTarget(null); Render.renderer.render(Render.scene, Render.camera); const px = new Uint8Array(4 * (2 * n + 1) ** 2); gl.readPixels(X - n, Y - n, 2 * n + 1, 2 * n + 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; }, a = shot(false), b = shot(true);
      let on = 0, inside = 0, beside = 0; for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const i = 4 * ((y + n) * (2 * n + 1) + x + n), d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30, q = Math.hypot(x, y) / r; if (q < 1.05) { inside++; if (d) on++; } else if (q > 1.15 && d) beside++; } out.on = on; out.inside = inside; out.beside = beside; out.k = k;
      const H = Render.H, seen = (h, s) => { Render.H = h; Save.data.settings.access.hudScale = s; Render.ghost = [st.s + 6, st.x, st.h]; Render._updGhost(st); return G.tag.visible; }; out.low = [seen(326, 1), seen(326, 1.25), seen(326, 1.5), seen(651, 1.6)].join(); Render.H = H; Save.data.settings.access.hudScale = 1; return out; });
    ok(r.inside > 200 && r.on === 0 && r.beside > 20, 'pixels of the sphere the name has changed, and beside it: ' + JSON.stringify(r)); ok(r.low === 'true,true,false,true', r.low); await c.close();
  });

  await t('held sideways a race has a line less over the course (metres and seconds are with the results); a run of one\'s own keeps it', async () => {
    const c = await player(Object.assign({}, PHONE, { viewport: { width: 844, height: 390 } })), p = await open(c, link, 'race'), sub = () => p.evaluate(() => [getComputedStyle(UI._hud.sub).display === 'none', UI.hudEl.classList.contains('race')].join()); await p.evaluate(() => Race.go()); await ride(p, { on: true, stop: 4 }); ok(await sub() === 'true,true', 'sideways: ' + await sub()); await p.setViewportSize({ width: 390, height: 651 }); await p.waitForTimeout(200); ok(await sub() === 'false,true', 'upright: ' + await sub());
    await p.setViewportSize({ width: 844, height: 390 }); await p.evaluate(() => { Main.quitToMenu(); Main.startRun('classic', { instant: true }); for (let i = 0; i < 90; i++) Main.update(1 / 60); UI.updateHud(Main.run, 60); }); await p.waitForTimeout(200); ok(await sub() === 'false,false', 'a run of one\'s own: ' + await sub()); await c.close();
  });

  await t('a loaded game says no longer that it loads (to a screen reader)', async () => {
    await a.waitForTimeout(500); ok(await a.evaluate(() => getComputedStyle(document.getElementById('loading')).visibility) === 'hidden');
  });

  await t('a race asks no server for anything', async () => ok(!(F.outside || []).length, (F.outside || []).join(' ')));
  await t('no errors in any page', async () => ok(!errs.length, errs.slice(0, 4).join(' | ')));
  console.log(`challenge: ${pass} passed, ${fail} failed`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
