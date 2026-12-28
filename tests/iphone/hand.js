// A finger outside the page: a small test for Xcode (tests/iphone/hand) that runs in the simulator beside the browser and does what
// command files say. It taps in Apple's own share sheet and in Messages, and it draws whole fingers on the game, several at once and
// on any path, with what XCTest makes its own taps of: Safari takes them for a person's. (The fingers of Safari's WebDriver, used here
// up to 2.5.1, reach a page as touches but never become a click, never scroll a list and never bring up the keyboard.)
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { sleep } = require('./driver');
const BOX = '/tmp/pd-hand', SAFARI = 'com.apple.mobilesafari';

// a finger as the page sees it: [[x, y], 300, [x, y, 200], …] comes down there, rests for 300 ms, goes to the next place within
// 200 ms and lifts at the end; a number in front of all: it comes down that much later. Out come places on the screen with their
// second, one every 16 ms (`to` says where on the screen a place on the page is, see place())
function path_(finger, to) {
  const out = []; let t = 0, x = 0, y = 0; const put = () => { const [a, b] = to(x, y); out.push([Math.round(a * 100) / 100, Math.round(b * 100) / 100, Math.round(t) / 1000]); };
  for (const s of finger) {
    if (typeof s === 'number') { t += s; if (out.length) put(); continue; }
    const [x1, y1, ms = 0] = s; if (!out.length) { x = x1; y = y1; put(); continue; }
    const n = Math.max(1, Math.round(ms / 16)), x0 = x, y0 = y, t0 = t; for (let i = 1; i <= n; i++) { x = x0 + (x1 - x0) * i / n; y = y0 + (y1 - y0) * i / n; t = t0 + ms * i / n; put(); }
  }
  return out;
}

// Xcode's test in the simulator, and the way to ask it for something. (On a slow Mac Apple's runner gives up now and then before the test
// begins, "Timed out while loading Accessibility": then once more. It is built by then and comes sooner)
async function hand(dev, left = 2) {
  fs.rmSync(BOX, { recursive: true, force: true }); fs.mkdirSync(BOX, { recursive: true }); let said = '', over = null, n = 0;
  const X = spawn('xcodebuild', ['test', '-project', path.join(__dirname, 'hand', 'Hand.xcodeproj'), '-scheme', 'Hand', '-destination', 'id=' + dev.udid, '-derivedDataPath', '/tmp/pd-hand-build', '-parallel-testing-enabled', 'NO', 'CODE_SIGNING_ALLOWED=NO'], { stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [X.stdout, X.stderr]) s.on('data', (d) => { said = (said + d).slice(-20000); }); X.on('exit', (c) => { over = c === null ? 'ended' : c; });
  const t = Date.now(); while (!fs.existsSync(BOX + '/ready')) { if (over !== null || Date.now() - t > 900000) { const why = (said.match(/Failed to initialize for UI testing[^{\n]*|Testing failed:[^{]{0,200}/) || [''])[0]; if (left && over !== null && /initialize for UI testing/.test(why)) { console.log(`     after ${Math.round((Date.now() - t) / 1000)} s: ${why}. Once more`); return hand(dev, left - 1); } console.log(said.split('\n').slice(-60).map((l) => l.slice(0, 400)).join('\n')); throw new Error('the hand did not come: ' + over + ' ' + why); } await sleep(500); }
  console.log(`     the hand is there after ${Math.round((Date.now() - t) / 1000)} s`);
  const ask = async (c, ms = 150000 + 1000 * (c.wait || 10)) => { const i = ++n, t1 = Date.now(), f = `${BOX}/${i}.out`; fs.writeFileSync(`${BOX}/${i}.new`, JSON.stringify(c)); fs.renameSync(`${BOX}/${i}.new`, `${BOX}/${i}.cmd`); while (!fs.existsSync(f)) { if (over !== null) { console.log(said.split('\n').slice(-40).join('\n')); throw new Error('the hand is gone: ' + over); } if (Date.now() - t1 > ms) throw new Error('the hand gave no answer: ' + JSON.stringify(c).slice(0, 300)); await sleep(50); } return JSON.parse(fs.readFileSync(f, 'utf8')); };
  const tree = async (app, what = '') => { const r = await ask({ app, do: 'tree' }), L = String(r.tree || '').split('\n').filter((l) => /label: '|identifier: '|value: /.test(l)).map((l) => l.replace(/0x[0-9a-f]+, /g, '').trim().slice(0, 230)); console.log(`     what ${app} shows${what}:\n` + L.slice(0, 160).map((l) => '       ' + l).join('\n')); };
  const screen = (x, y) => [x, y], H = { ask, tree, screen, page: screen, turned: 1, lost: 0,
    see: (app, text, o = {}) => ask(Object.assign({ app, do: 'see', text }, o)),
    // fingers on the page, in its own points (where the page begins on the screen: place())
    touch: async (fingers, page = H.page) => { let r; try { r = await ask({ app: SAFARI, do: 'touch', fingers: fingers.map((f) => path_(f, page)), turned: H.turned }); } catch (e) { r = { error: e.message }; } if (!r.error) { H.lost = 0; return; }
      const e = new Error('the fingers: ' + r.error.slice(0, 400)); if (++H.lost > 2) { e.over = true; const a = await ask({ do: 'able' }).catch(() => ({})); console.log('     what XCTest can do here:\n' + String(a.able || 'no answer').split('\n').map((l) => '       ' + l.slice(0, 1500)).join('\n')); } throw e; },
    // two taps on a sheet of glass over the page say where it begins on the screen and how it lies there (with the phone held sideways
    // the places are still counted as on the upright one, whatever way round it is said to be); a third one has to land where it is put
    place: async (P, turned = 1) => { H.turned = turned; await P.evaluate(() => { const d = document.createElement('div'); d.id = 'glass'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none'; window.__seen = []; d.addEventListener('pointerdown', (e) => { __seen.push([e.clientX, e.clientY, e.pointerType]); }); document.body.append(d); });
      const A = [120, 230], B = [230, 310], C = [300, 90], seen = async (at, to) => { await H.touch([[at, 60]], to); await sleep(400); }, off = () => P.evaluate(() => { const g = document.getElementById('glass'); if (g) g.remove(); return __seen; }); await seen(A, screen); await seen(B, screen); const s = await P.evaluate(() => __seen);
      const turn = s.length === 2 && [[1, 0, 0, 1], [0, 1, -1, 0], [0, -1, 1, 0], [-1, 0, 0, -1]].find(([a, b, c, d]) => Math.abs(s[1][0] - s[0][0] - a * (B[0] - A[0]) - b * (B[1] - A[1])) <= 1.5 && Math.abs(s[1][1] - s[0][1] - c * (B[0] - A[0]) - d * (B[1] - A[1])) <= 1.5); if (!turn) { await off(); return { bad: { tapped: [A, B], seen: s } }; }
      const [a, b, c, d] = turn, ox = s[0][0] - a * A[0] - b * A[1], oy = s[0][1] - c * A[0] - d * A[1]; H.page = (x, y) => [a * (x - ox) + c * (y - oy), b * (x - ox) + d * (y - oy)]; await seen(C, H.page); const e = (await off())[2];
      if (!e || Math.abs(e[0] - C[0]) > 1.5 || Math.abs(e[1] - C[1]) > 1.5) return { bad: { put: C, seen: e } }; return `the page begins at ${H.page(0, 0).map((v) => Math.round(v * 10) / 10).join(', ')}${a === 1 ? '' : ' of the upright phone'}; a finger is a ${s[0][2]}`; },
    // a picture of the screen (simctl's own did not come while this test was running on a slow Mac, and cost two and a half minutes each)
    picture: async (file) => { if (H.blind) return false; const r = await ask({ do: 'picture' }, 60000).catch((e) => ({ error: e.message })); if (r.error) { H.blind = true; console.log('no picture, and none any more: ' + r.error.slice(0, 200)); return false; } fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(BOX + '/picture.png', file); return true; },
    // a new Safari shows a tip of its own, "View Bookmarks, Share Menu, and Open Tabs": it takes the first tap, wherever that lands. (Closed
    // with a finger: XCTest's own tap waits a minute for a page to come to rest that never does)
    tip: async (wait = 10) => { const r = await H.see(SAFARI, 'View Bookmarks', { by: 'has', wait }); if (!r.found) return 'there is none'; const c = await H.see(SAFARI, 'Close', { kind: 'button', wait: 2 }), f = c.frame; await H.touch([[f && f[2] > 0 ? [f[0] + f[2] / 2, f[1] + f[3] / 2] : [195, 700], 70]], screen); await sleep(1500); return !(await H.see(SAFARI, 'View Bookmarks', { by: 'has', wait: 1 })).found; },
    async end() { fs.writeFileSync(`${BOX}/${++n}.cmd`, '{"do":"end"}'); for (let i = 0; i < 100 && over === null; i++) await sleep(200); if (over === null) X.kill(); } };
  return H;
}
module.exports = { hand, path: path_, SAFARI };
