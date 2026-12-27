// A challenge on Apple's own ground: the share sheet of the iPhone, what "Copy" puts on the clipboard, Messages (the link in a
// message, its card), a tap on the link there, and the race that opens in Safari. Does the link arrive whole, letter by letter?
// The page is asked as in the other tests here; what lies outside it is tapped by tests/iphone/hand (a small test for Xcode).
//   node tests/iphone/challenge.js               the build of this checkout, from this Mac
//   LIVE=https://…/prism-descent/ node …         the links lead to the published game (its card has the picture then)
// It is Apple's simulator, not a phone, and no message leaves it.
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { start, pick, simulator, sleep, ROOT, sh } = require('./driver');
const OUT = path.join(ROOT, 'tests', 'out', 'iphone'), BOX = '/tmp/pd-hand', LIVE = process.env.LIVE || '', SAFARI = 'com.apple.mobilesafari', MESSAGES = 'com.apple.MobileSMS'; fs.mkdirSync(OUT, { recursive: true });
let good = 0, bad = 0, seen = 0; const say = (k, name, v) => console.log(`${k} ${name}${v === undefined ? '' : ': ' + (typeof v === 'string' ? v : JSON.stringify(v))}`);
const step = async (name, fn) => { const t = Date.now(); try { const v = await fn(); if (v === false || (v && v.bad)) { bad++; say('FAIL', name, v && v.bad); } else { good++; say('ok  ', name, v === undefined || v === true ? `${Math.round((Date.now() - t) / 100) / 10} s` : v); } return v; } catch (e) { bad++; say('FAIL', name, String(e.message).slice(0, 700)); return null; } };
const same = (got, want) => { if (got === want) return `${want.length} characters, all the same`; let i = 0; while (i < got.length && got[i] === want[i]) i++; return { bad: `${got.length} instead of ${want.length} characters, the first other one at ${i}: "${got.slice(Math.max(0, i - 20), i + 40)}" instead of "${want.slice(Math.max(0, i - 20), i + 40)}"` }; };

// Xcode's test in the simulator, and the way to ask it for something. (On a slow Mac Apple's runner gives up now and then before the test
// begins, "Timed out while loading Accessibility": then once more. It is built by then and comes sooner)
async function hand(dev, left = 2) {
  fs.rmSync(BOX, { recursive: true, force: true }); fs.mkdirSync(BOX, { recursive: true }); let said = '', over = null, n = 0;
  const X = spawn('xcodebuild', ['test', '-project', path.join(__dirname, 'hand', 'Hand.xcodeproj'), '-scheme', 'Hand', '-destination', 'id=' + dev.udid, '-derivedDataPath', '/tmp/pd-hand-build', '-parallel-testing-enabled', 'NO', 'CODE_SIGNING_ALLOWED=NO'], { stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [X.stdout, X.stderr]) s.on('data', (d) => { said = (said + d).slice(-20000); }); X.on('exit', (c) => { over = c === null ? 'ended' : c; });
  const t = Date.now(); while (!fs.existsSync(BOX + '/ready')) { if (over !== null || Date.now() - t > 900000) { const why = (said.match(/Failed to initialize for UI testing[^{\n]*|Testing failed:[^{]{0,200}/) || [''])[0]; if (left && over !== null && /initialize for UI testing/.test(why)) { console.log(`     after ${Math.round((Date.now() - t) / 1000)} s: ${why}. Once more`); return hand(dev, left - 1); } console.log(said.split('\n').slice(-60).map((l) => l.slice(0, 400)).join('\n')); throw new Error('the hand did not come: ' + over + ' ' + why); } await sleep(500); }
  console.log(`     the hand is there after ${Math.round((Date.now() - t) / 1000)} s`);
  const ask = async (c, ms = 300000 + 1000 * (c.wait || 10)) => { const i = ++n, t1 = Date.now(), f = `${BOX}/${i}.out`; fs.writeFileSync(`${BOX}/${i}.new`, JSON.stringify(c)); fs.renameSync(`${BOX}/${i}.new`, `${BOX}/${i}.cmd`); while (!fs.existsSync(f)) { if (over !== null) { console.log(said.split('\n').slice(-40).join('\n')); throw new Error('the hand is gone: ' + over); } if (Date.now() - t1 > ms) throw new Error('the hand gave no answer: ' + JSON.stringify(c)); await sleep(50); } return JSON.parse(fs.readFileSync(f, 'utf8')); };
  const tree = async (app, what = '') => { const r = await ask({ app, do: 'tree' }), L = String(r.tree || '').split('\n').filter((l) => /label: '|identifier: '|value: /.test(l)).map((l) => l.replace(/0x[0-9a-f]+, /g, '').trim().slice(0, 230)); console.log(`     what ${app} shows${what}:\n` + L.slice(0, 160).map((l) => '       ' + l).join('\n')); };
  return { ask, tree, async end() { fs.writeFileSync(`${BOX}/${++n}.cmd`, '{"do":"end"}'); for (let i = 0; i < 100 && over === null; i++) await sleep(200); if (over === null) X.kill(); } };
}

// ---- in the page
const READY = "typeof Main !== 'undefined' && Main.booted && Main.state === 'menu' && UI.current && document.getElementById('loading').classList.contains('done')";
// nothing moves and nothing is drawn unless asked for: this machine has no graphics card
const QUIET = (name) => { const S = Save.data.settings; Main.autoPause = () => {}; UI.toast = () => {}; Main.canOffer = () => false; window.__draw = Render._render; Render._render = () => {}; Main.loop = () => {}; Object.assign(S.gfx, GFX_PRESETS.medium, { preset: 'medium' }); Main.applySettings();
  document.head.append(Object.assign(document.createElement('style'), { textContent: '*, *::before, *::after { animation: none !important; transition: none !important; }' }));
  if (name) { S.tutorialDone = true; if (!Online.st) Online.st = { session: null, name: null, phase: 'guest' }; Online.enabled = () => true; Online.whoami = Online.flush = Online.saveSoon = async () => {}; Online.syncMine = async () => false; Online.req = async () => ({ status: 0, data: null }); Online.save = () => {}; Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = name; }
  return [innerWidth, innerHeight]; };
// a run by itself up to second `to`; the last frame is drawn (`end`: then it is over). The first one jumps all the time and is long: its
// link is as long as the game ever makes one
const RIDE = ({ start, to, end }) => { if (start) { Main.startRun('classic', { instant: true, seed: start }); Main.run.invincible = true; } Main.autopilot = true; for (let n = 0; n < 60 * 400 && Main.state !== 'over' && !(Main.state === 'playing' && Main.run.time >= to); n++) { Main.update(1 / 60); if (start && n % 70 === 0) Input.onAction('jump'); } Render._render = window.__draw; Main.update(1 / 60); Render._render = () => {}; UI.updateHud(Main.run, 60); UI.updateHud(Main.run, 60); const score = Scoring.score(Main.run); if (end) { Main.autopilot = false; Main.endRun('crash'); for (let n = 0; n < 900 && Main.state !== 'over'; n++) Main.update(1 / 60); } return { state: Main.state, score, dist: Math.round(Main.run.dist), ghost: !!Main.run.ghost, hud: ['score', 'pb', 'left'].map((k) => UI._hud[k] && UI._hud[k].textContent).join(' | ') }; };

(async () => {
  const D = await start(), dev = pick(process.env.DEVICE || 'iPhone 17e', process.env.IOS) || pick('iPhone 16e'); await simulator(D, dev);
  const P = D.page([], true), pic = async (n) => { await sleep(1500); const f = `c${String(++seen).padStart(2, '0')}-${n}`; if (await D.picture(path.join(OUT, f + '.png'))) return f; };
  // (the first time the Mac gets to see the simulator's clipboard late: empty after 1.5 s, and whole in Messages two minutes later)
  const clip = async () => { let t = ''; for (let i = 0; i < 30 && !t; i++) { t = sh('xcrun', ['simctl', 'pbpaste', dev.udid]).replace(/\n$/, ''); if (!t) await sleep(1000); } return t; }; let H = null, sent = '', link = '';
  await step('the hand (a small Xcode test) is built and in the simulator', async () => { H = await hand(dev); }); if (!H) { await D.close(); process.exit(1); }
  const sheet = () => see(SAFARI, 'Copy', { wait: 90 });
  const tap = async (app, text, o = {}) => { const r = await H.ask(Object.assign({ app, do: 'tap', text }, o)); if (!r.found) { await H.tree(app, ' (no "' + text + '")'); throw new Error('nothing to tap: ' + text); } return r; };
  const see = (app, text, o = {}) => H.ask(Object.assign({ app, do: 'see', text }, o));
  // Safari's and Messages' own first words, where they stand in the way
  const greet = async (app) => { for (const t of ['Continue', 'Not Now', 'OK', 'Close']) { const r = await see(app, t, { kind: 'button', wait: 0.7 }); if (r.found) { await tap(app, t, { kind: 'button' }); await sleep(1200); } } };

  // ---- the first player
  await step('the game in Safari, a run and its results', async () => { await P.open(); await P.until(READY, undefined, 300000); const size = await P.evaluate(QUIET, 'Admin', 60000); if (LIVE) await P.evaluate((l) => { const at = Race.at; Race.at = (c) => at(c).replace(/^http:\/\/localhost:\d+\/p\/\d+\//, l); }, LIVE);
    const r = await P.evaluate(RIDE, { start: 'BLUEFOX7', to: 170, end: true }, 240000); await P.until("UI.current === 'results'"); sent = await P.evaluate(() => Race.invite(Main.run)); link = sent.split('\n')[1]; await pic('results'); return link.length > 850 ? { window: size, score: r.score, link: link.length + ' characters' } : { bad: 'a short link: ' + link.length }; });
  // (a new Safari shows a tip of its own, "View Bookmarks, Share Menu, and Open Tabs": it takes the first tap, wherever that lands)
  await step('Safari’s own tip is closed', async () => { const r = await see(SAFARI, 'View Bookmarks', { by: 'has', wait: 10 }); if (!r.found) return 'there is none'; const c = await see(SAFARI, 'Close', { kind: 'button', wait: 2 }); if (c.found) await tap(SAFARI, 'Close', { kind: 'button' }); else await H.ask({ app: SAFARI, do: 'at', x: 195, y: 700 }); await sleep(1500); return !(await see(SAFARI, 'View Bookmarks', { by: 'has', wait: 1 })).found; });
  let inSheet = false; // (one tap: if it opened nothing, that would be a fault)
  await step('Challenge a friend opens Apple’s share sheet', async () => { await tap(SAFARI, 'Challenge a friend', { kind: 'button' }); const t = Date.now(), r = await sheet(); await pic('share-sheet'); if (!r.found) { await H.tree(SAFARI, ' instead of the sheet'); return { bad: 'no sheet with Copy' }; } inSheet = (await see(SAFARI, 'Messages', { wait: 2 })).found; return `${Math.round((Date.now() - t) / 1000)} s after the tap${inSheet ? '' : ' (without Messages in this simulator)'}`; });
  await step('Copy in the sheet: text and link are whole', async () => { await tap(SAFARI, 'Copy'); await sleep(1500); const r = same(await clip(), sent); if (r.bad) await pic('after-copy'); return r; });

  // ---- Messages. A simulator can send nothing, but its Messages has two conversations with numbers of its own, and what is sent in one of
  // them stands there like any other. (An address of the kind sms: leads to a message for "No Name", which cannot be sent)
  let how = ''; const inMessages = async () => { await H.ask({ app: MESSAGES, do: 'state', wait: 30 }); await sleep(2500); await greet(MESSAGES); };
  const field = (app) => see(app, 'messageBodyField', { by: 'id', wait: 8 }), written = (r) => r.found && /beat it/.test(r.value);
  // sent, when the text has left the field
  const send = async (app) => { const s = await see(app, 'sendButton', { by: 'id', wait: 10 }); await tap(app, s.found ? 'sendButton' : 'Send', s.found ? { by: 'id' } : { kind: 'button' }); for (let i = 0; i < 8; i++) { await sleep(1500); if (!written(await field(app))) return true; } return false; };
  const forget = () => (LIVE ? null : P.evaluate(() => { Save.write = () => true; Save.flush = () => {}; localStorage.clear(); sessionStorage.clear(); return true; }, undefined, 20000).catch((e) => console.log('     (the first player is still known here: ' + e.message + ')'))); // (the friend has never played)
  if (inSheet) await step('out of the sheet into a message', async () => {
    await tap(SAFARI, 'Challenge a friend', { kind: 'button' }); await sheet(); await tap(SAFARI, 'Messages'); await sleep(5000); await greet(SAFARI); await pic('message'); await H.tree(SAFARI, ' with the message');
    const f = await see(SAFARI, 'To:', { by: 'id', wait: 4 }); if (f.found) { await H.ask({ app: SAFARI, do: 'type', by: 'id', text: 'To:', keys: '8885551212\n' }); await sleep(2500); await pic('to'); } const gone = await send(SAFARI); if (!gone) { await H.tree(SAFARI, ' instead of sending'); const c = await see(SAFARI, 'Cancel', { kind: 'button', wait: 2 }); if (c.found) await tap(SAFARI, 'Cancel', { kind: 'button' }); return 'it stands in the message whole, but this simulator does not send it'; } await H.ask({ app: MESSAGES, do: 'activate' }); await inMessages(); how = 'by the sheet'; return true; });
  if (!how) await step('pasted into a conversation, and sent', async () => {
    await H.ask({ app: MESSAGES, do: 'launch' }); await inMessages(); await tap(MESSAGES, '555-1212', { by: 'has', kind: 'cell' }); await sleep(2500); await tap(MESSAGES, 'messageBodyField', { by: 'id' }); await sleep(1500); let menu = { found: false }; for (let i = 0; i < 3 && !menu.found; i++) { await H.ask({ app: MESSAGES, do: 'press', by: 'id', text: 'messageBodyField', secs: 1.3 }); menu = await see(MESSAGES, 'Paste', { wait: 4 }); }
    if (!menu.found) { await pic('no-paste'); await H.tree(MESSAGES, ' (a finger held on the field)'); return { bad: 'no Paste' }; } await tap(MESSAGES, 'Paste'); await sleep(2500); await pic('message'); const r = await field(MESSAGES); if (!written(r)) return { bad: 'not pasted: ' + String(r.value).slice(0, 80) }; // (a link that Messages takes for one becomes a card at once: the field holds the words then, and a sign in place of the link.
    // It did so with the links of 2.5.1; that of the same run in 2.5.0 stood there as text. The tap below shows whether it is the whole link)
    const v = String(r.value), words = sent.split('\n')[0], eq = !v.includes('\ufffc') ? same(v, sent) : v.replace(/[\ufffc\s]+/g, ' ').trim() === words ? `the ${words.length} characters before the link, and a card made of the link` : { bad: 'beside the card: ' + JSON.stringify(v).slice(0, 300) }; if (eq.bad) return eq;
    if (!await send(MESSAGES)) { await pic('not-sent'); await H.tree(MESSAGES, ' (not sent)'); return { bad: 'not sent' }; } how = 'by Copy and Paste'; return eq; });
  await forget(); await step('the message as it stands in the conversation, and its card', async () => { await sleep(12000); await H.tree(MESSAGES, ' after sending'); return pic('sent'); });

  // ---- the friend
  await step('a tap on the link opens the challenge in Safari', async () => {
    const was = P.loads; let hit = null; for (const [text, o] of [['Race my ghost', { by: 'has' }], [new URL(link).hostname, { by: 'has' }], ['race', { by: 'has', kind: 'link' }], ['race=', { by: 'has' }], ['beat it', { by: 'has' }], ['ghost', { by: 'has' }], ['prism', { by: 'has', kind: 'button' }]]) { const r = await see(MESSAGES, text, Object.assign({ wait: 4 }, o)); if (r.found) { hit = r; const [x, y, w, h] = r.frame, a = Math.max(y, 170), b = Math.min(y + h, 540), at = [w > 300 ? 240 : x + w / 2, (a + b) / 2]; /* (a long message is higher than the screen: its middle lies above it, and a finger put there touched nothing) */ await H.ask({ app: MESSAGES, do: 'at', x: at[0], y: at[1] }); console.log('     tapped at ' + at.map(Math.round) + ': ' + JSON.stringify(r).slice(0, 300)); break; } }
    if (!hit) { await D.openUrl(link); console.log('     no link to tap: opened by its address instead'); }
    if (LIVE) { await H.ask({ app: SAFARI, do: 'state', wait: 30 }); const s = await see(SAFARI, 'Can you beat Admin?', { by: 'has', wait: 120 }); await pic('friend'); await H.tree(SAFARI, ' to the friend'); const g = await see(SAFARI, 'Admin’s ghost', { by: 'has', wait: 3 }); return s.found && g.found ? 'Can you beat Admin? … Race Admin’s ghost' : { bad: [s.found, g.found] }; }
    for (let i = 0; i < 240 && P.loads === was; i++) await sleep(250); let by = hit; if (P.loads === was) { by = null; await pic('not-opened'); await H.tree(MESSAGES, ' after the tap'); await D.openUrl(link); for (let i = 0; i < 240 && P.loads === was; i++) await sleep(250); } await P.until(READY, undefined, 300000); await P.evaluate(QUIET, null, 60000); await pic('friend');
    const at = await P.evaluate(() => [location.href, UI.current, UI.root.innerText.replace(/\s+/g, ' ')]), eq = same(at[0], link.replace('/race/', '/')); return !by ? { bad: 'the tap opened nothing; opened by its address: ' + JSON.stringify(eq) } : eq.bad ? eq : at[1] === 'race' ? eq + '; ' + at[2] : { bad: at }; });
  if (!LIVE) {
    await step('Race: the ghost is there', async () => { await tap(SAFARI, 'Race', { kind: 'button' }); await P.until("Main.state === 'countdown' || Main.state === 'playing'", undefined, 20000); const r = await P.evaluate(RIDE, { to: 9 }, 120000); await pic('race'); return r.ghost ? r : { bad: r }; });
    await step('the results of the race', async () => { const r = await P.evaluate(RIDE, { to: 12, end: true }, 120000); await P.until("UI.current === 'results'"); await pic('race-results'); return r.score + ' | ' + await P.evaluate(() => UI.root.innerText.replace(/\s+/g, ' ').slice(0, 160)); });
    await step('Challenge back: Copy in the sheet brings the reply whole', async () => { await greet(SAFARI); await tap(SAFARI, 'Challenge back', { kind: 'button' }); await sheet(); await pic('share-back'); await tap(SAFARI, 'Copy'); await sleep(1500); return same(await clip(), await P.evaluate(() => Race.reply(Race.on))); });
    await step('no error in the page', async () => { const e = await P.evaluate(() => __errs); return e.length ? { bad: e } : true; });
  }
  await H.end(); await D.close(); console.log(`challenge: ${good} ok, ${bad} failed (${dev.name}, iOS ${dev.ios}, simulator${LIVE ? ', links to the published game' : ''}; Messages ${how || 'without a message'})`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('stopped: ' + (e && e.stack || e)); process.exit(1); });
