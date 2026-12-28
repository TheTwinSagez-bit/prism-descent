// An Android emulator (or a phone with USB debugging) over adb, and the page inside it over DevTools. No dependencies: Node 22 or newer.
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ADB = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb') : 'adb';
const APP = 'io.github.thetwinsagez_bit.prismdescent';
const call = (a, timeout = 90000) => execFileSync(ADB, a, { encoding: 'utf8', maxBuffer: 1 << 26, timeout, stdio: ['ignore', 'pipe', 'pipe'] }).replace(/\r/g, '');
// (adb's own server on this machine ends now and then, and the next command finds the emulator "offline" for a moment. It has not run then: once more)
const adb = (...a) => { try { return call(a); } catch (e) { if (!/device offline/.test(e.message)) throw e; console.log('     (adb had lost the emulator: once more)'); call(['wait-for-device'], 30000); return call(a); } };
const sh = (c) => adb('shell', c);
const quiet = (f, other = '') => { try { return f(); } catch (e) { return other; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 20000, step = 400) => { const end = Date.now() + ms; let v; for (;;) { try { v = await f(); } catch (e) { v = null; } if (v) return v; if (Date.now() > end) return v; await sleep(step); } };

// ---- the page inside: `Page.of('webview')` for the app, `Page.of('chrome')` for the browser ----
class Page {
  static async of(kind, want = (t) => t.type === 'page', ms = 40000) {
    const end = Date.now() + ms; let last = 'no socket';
    while (Date.now() < end) {
      try {
        const names = [...new Set((sh('cat /proc/net/unix').match(/@\S*devtools_remote\S*/g) || []).map((s) => s.slice(1)))], pid = kind === 'webview' ? sh(`pidof ${APP}`).trim().split(' ')[0] : '';
        const name = names.find((n) => (kind === 'webview' ? pid && n === 'webview_devtools_remote_' + pid : /^chrome_devtools_remote/.test(n)));
        if (name) {
          const port = adb('forward', 'tcp:0', 'localabstract:' + name).trim(), list = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(4000) })).json(), t = list.find(want);
          if (t) { const p = new Page(); await p.open(t.webSocketDebuggerUrl.replace(/\/\/[^/]+/, `//127.0.0.1:${port}`)); p.target = t; return p; }
          last = JSON.stringify(list.map((x) => [x.type, x.url]));
        }
      } catch (e) { last = String(e.message).split('\n')[0]; }
      await sleep(500);
    }
    throw new Error('no page: ' + last);
  }
  open(url) {
    this.n = 0; this.wait = new Map(); Page.all.push(this);
    return new Promise((res, rej) => {
      const w = this.w = new WebSocket(url); w.onerror = () => rej(new Error('DevTools refused')); w.onclose = () => { this.gone = true; for (const [, f] of this.wait) f({ error: { message: 'the page is gone' } }); this.wait.clear(); };
      w.onopen = () => { this.send('Runtime.enable').then(() => res(), rej); };
      w.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && this.wait.has(d.id)) { this.wait.get(d.id)(d); this.wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; Page.errors.push((x.exception && x.exception.description) || x.text); } };
    });
  }
  send(method, params = {}) { return new Promise((res, rej) => { if (this.gone) return rej(new Error('the page is gone')); const id = ++this.n, t = setTimeout(() => { this.wait.delete(id); rej(new Error(method + ': no answer')); }, 30000); this.wait.set(id, (d) => { clearTimeout(t); if (d.error) rej(new Error(d.error.message)); else res(d.result); }); this.w.send(JSON.stringify({ id, method, params })); }); }
  // a function (with arguments that can be written as JSON) or an expression, run in the page as if a finger had asked for it
  async ev(f, ...args) {
    const r = await this.send('Runtime.evaluate', { expression: typeof f === 'function' ? `(${f})(...${JSON.stringify(args)})` : f, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value;
  }
  until(f, ms, ...args) { return until(() => this.ev(f, ...args), ms); }
  close() { try { this.w.close(); } catch (e) { /* gone */ } }
  // where an element is on the screen, in the screen's own pixels (the app's page fills the screen)
  at(sel) { return this.ev((s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); /* (at the edge of the screen the phone's own bar can still be in the way) */ const b = e.getBoundingClientRect(), k = devicePixelRatio; return [Math.round((b.left + b.width / 2) * k), Math.round((b.top + b.height / 2) * k)]; }, sel); }
  async tap(sel) { const p = await this.at(sel); if (!p) throw new Error('nothing to tap: ' + sel); await sleep(150); tap(...(await this.at(sel))); await sleep(500); }
}
Page.errors = []; // (of every page in a run of the tests, not of the last one only)
Page.all = []; Page.leave = () => { for (const p of Page.all.splice(0)) p.close(); }; // (nobody looks at the page any more: as long as somebody does, Chromium itself keeps the screen on)
// an entry of the phone's own file list, until the app is in front again. (To that of Android 11 the taps of the tools are no finger, and it leaves them
// alone: then a touch on the emulator's own screen)
const choose = async (re, n) => { for (let i = 0; i < 4 && n; i++) { if (i % 2) await finger(...n.mid); else tap(...n.mid); if (await until(() => front().startsWith(APP), 4000)) return; console.log(`     (no answer to a ${i % 2 ? 'finger' : 'tap'} at ${n.mid}, ${n.cls} in ${n.box})`); await sleep(1500); n = await find(re, 3000); } };
const finger = async (x, y) => { adb('emu', 'event', 'mouse', String(x), String(y), '0', '1'); await sleep(90); adb('emu', 'event', 'mouse', String(x), String(y), '0', '0'); };
// back to the app, whatever is in front of it
const home = async (n = 4) => { while (n-- && !front().startsWith(APP)) { key('KEYCODE_BACK'); await sleep(1200); } };
const tap = (x, y) => sh(`input tap ${x} ${y}`), swipe = (a, b, c, d, ms = 200) => sh(`input swipe ${a} ${b} ${c} ${d} ${ms}`), key = (k) => sh('input keyevent ' + k);

// ---- what is on the screen outside of the page: the texts of the system's own windows ----
function nodes() {
  for (let i = 0; i < 4; i++) {
    const out = quiet(() => adb('exec-out', 'sh', '-c', 'uiautomator dump /data/local/tmp/w.xml >/dev/null 2>&1; cat /data/local/tmp/w.xml; rm -f /data/local/tmp/w.xml'));
    if (!out.includes('<hierarchy')) continue;
    const un = (s) => (s || '').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#10;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
    return (out.match(/<node [^>]*>/g) || []).map((t) => { const g = (k) => un((new RegExp(` ${k}="([^"]*)"`).exec(t) || [])[1]), b = g('bounds').match(/-?\d+/g).map(Number); return { text: g('text'), desc: g('content-desc'), id: g('resource-id'), cls: g('class'), pkg: g('package'), on: g('checked') === 'true', can: g('clickable') === 'true', box: b, mid: [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2)] }; });
  }
  return [];
}
// what belongs to the system or to the browser's own frame, without what is on a page: that has no id of the kind package:id/name, and it is the browser's or the
// app's. (Some of the system's own windows, Play Protect's among them, have no ids either)
const native = () => nodes().filter((n) => /:id\//.test(n.id) || !/^com\.android\.chrome$|prismdescent$/.test(n.pkg));
const texts = (list = nodes()) => list.filter((n) => n.text || n.desc).map((n) => (n.text || `(${n.desc})`).slice(0, 160));
const find = (re, ms = 15000, list = nodes) => until(() => list().find((n) => re.test(n.text) || re.test(n.desc)), ms, 500);
const press = async (re, ms, list = nodes) => { const n = await find(re, ms, list); if (!n) throw new Error(`"${re.source}" is not on the screen: ${texts().join(' | ').slice(0, 500)}`); tap(...n.mid); await sleep(900); return n; };
const front = () => { const o = quiet(() => sh('dumpsys activity activities')), m = /(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*? ([\w.]+)\/(\S+)/.exec(o); return m ? m[1] + '/' + m[2].replace(/[}\s].*/, '') : '?'; };
const api = () => +sh('getprop ro.build.version.sdk').trim();

// ---- pictures: into out/pics and, small, into the log (artifacts are not at hand everywhere) ----
const OUT = path.join(process.cwd(), 'out', 'pics'); let nth = 0;
const screen = (f) => { const get = () => execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27, timeout: 60000 }); let d; try { d = get(); } catch (e) { if (!/device offline/.test(e.message)) throw e; call(['wait-for-device'], 30000); d = get(); } fs.writeFileSync(f, d); return f; };
function shot(name) {
  fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, `${String(++nth).padStart(2, '0')}-${name}.png`);
  try { screen(f); } catch (e) { console.log('no picture ' + name); return; }
  if (!process.env.CI) return; const j = path.join(os.tmpdir(), 'shot.jpg');
  try { execFileSync('convert', [f, '-resize', '540x960>', '-quality', '72', j]); console.log(`PICTURE ${path.basename(f, '.png')}\n${fs.readFileSync(j).toString('base64').replace(/.{1,2000}/g, '$&\n')}END`); } catch (e) { console.log('picture ' + f); }
}

// how much of the uppermost strip of the screen is white, in percent: the phone's clock and signs are, the sky of the game is not
function white() {
  const f = screen(path.join(os.tmpdir(), 'top.png'));
  return +execFileSync('convert', [f, '-colorspace', 'Gray', '-gravity', 'North', '-crop', '100%x4%+0+0', '+repage', '-threshold', '80%', '-format', '%[fx:mean*100]', 'info:'], { encoding: 'utf8' });
}
// the colour of one point of the screen: [red, green, blue]
function dot(x, y) {
  const f = screen(path.join(os.tmpdir(), 'dot.png'));
  return [...execFileSync('convert', [f, '-crop', `1x1+${Math.round(x)}+${Math.round(y)}`, '+repage', '-depth', '8', 'rgb:-'])];
}

// is there anything on the screen at all? The brightest point of it, 0 to 100
function bright() {
  const f = screen(path.join(os.tmpdir(), 'bright.png'));
  return Math.round(+execFileSync('convert', [f, '-alpha', 'off', '-colorspace', 'Gray', '-format', '%[fx:maxima*100]', 'info:'], { encoding: 'utf8' }));
}
// how much of the screen has this colour, in percent
function share(rgb) {
  const f = screen(path.join(os.tmpdir(), 'share.png'));
  return +execFileSync('convert', [f, '-alpha', 'off', '-fuzz', '6%', '-fill', '#ff00ff', '-opaque', `rgb(${rgb.join()})`, '-fuzz', '0', '-fill', 'black', '+opaque', '#ff00ff', '-channel', 'R', '-separate', '-format', '%[fx:mean*100]', 'info:'], { encoding: 'utf8' });
}
// over everything lies the question of the system what to do with another app that did not answer on this slow machine ("Pixel Launcher isn't responding"): closed, and said so. (Ours is not asked about, but ended)
const over = () => {
  const m = /mCurrentFocus=Window\{[^}\n]*Application Not Responding: ([\w.:]+)/.exec(quiet(() => sh('dumpsys window'))); if (!m || m[1].startsWith(APP)) return false;
  const b = nodes().find((n) => /^(Close app|Wait)$/.test(n.text)); if (b) tap(...b.mid); console.log(`     (the system asked about ${m[1]}, which did not answer: ${b ? 'closed' : 'no button to be seen'})`); return true;
};
// A page can say "menu" while the screen is black: the live 2.3.1 did so on an Android 11 that was never updated, and the tests, which only asked the page,
// did not notice. So: has the screen, at the place of a button of the page, the colour that this button has? (upright, one app on the screen)
async function inView(page, sel, ms = 25000) {
  const high = +(/x(\d+)/.exec(sh('wm size').split('\n').filter((l) => /size/.test(l)).pop()) || [])[1]; let is = '', at = null;
  const ok = await until(async () => {
    at = await page.ev((sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(), d = devicePixelRatio; return [(b.left + 9) * d, (b.top + b.height / 2) * d, innerHeight * d, ...(getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).slice(0, 3).map(Number)]; }, sel); if (!at) return false;
    const c = dot(at[0], at[1] + Math.max(0, high - at[2])); is = c.join(); const ok = c.every((v, i) => Math.abs(v - at[3 + i]) <= 14); if (!ok) over(); return ok;
  }, ms, 700);
  return ok ? '' : at ? `${sel} is not in view: the screen has ${is} where the page has ${at.slice(3).join()}; the brightest point of the screen: ${bright()} of 100` : `the page has no ${sel}`;
}

// ---- checks ----
// what the system wrote about the app since the last question: processes that ended, crashes, windows that came and went
let since = ''; const system = () => { const out = quiet(() => adb('logcat', '-d', '-v', 'time', '-s', 'PrismDescent:*', 'AndroidRuntime:E', 'DEBUG:*', 'libc:F', 'ActivityManager:I', 'ActivityTaskManager:I', 'lowmemorykiller:*', 'chromium:E', 'WebViewFactory:*')).split('\n').filter((l) => /^\d/.test(l)), from = since ? out.findIndex((l) => l > since) : 0; if (out.length) since = out[out.length - 1]; return from < 0 ? [] : out.slice(from).filter((l) => /PrismDescent|prismdescent|webview|sandboxed|kill|died|ANR|FATAL|signal|chromium|START u0/i.test(l) && !/Displayed|START u0.*settings/.test(l)); };
// The emulator itself has ended (that happens on GitHub's machines now and then): nothing after that can succeed, and adb would wait a minute and a half for it
// in every check. So the tests stop at once; the workflow then starts an emulator anew
const there = () => /\t(device|offline)\b/.test(quiet(() => execFileSync(ADB, ['devices'], { encoding: 'utf8', timeout: 20000 }), '\tdevice'));
const gone = async () => { for (let i = 0; i < 4; i++) { if (there()) return false; await sleep(5000); } return true; };
let passed = 0, failed = 0, before = null; const bad = [], first = (f) => { before = f; }; // (first: runs before every check)
// why our own process ended, the last times (from Android 11 on the system keeps that)
const ends = (n = 3) => quiet(() => sh('dumpsys activity exit-info ' + APP)).split(/ApplicationExitInfo #\d+:/).slice(1, n + 1).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 330));
// where our own window stood still when the system ended it for not answering
const stuck = () => quiet(() => sh('f=$(ls -t /data/anr/* | head -1); echo $f; grep -m1 -A 40 \'^"main" prio\' $f')).split('\n').slice(0, 42).join('\n     : ');
// Google's own services end in an emulator now and then (they bring themselves up to date after its first start), and Android then ends every app that uses
// their fonts, ours too. It says so in its log, and only then is a check done once more (seen once: Android 13, 2026-12-28, at the very first start)
const taken = (log) => log.find((l) => /Killing \d+:io\.github\.thetwinsagez_bit\.prismdescent\b.*depends on provider com\.google\.android\.gms/.test(l));
async function check(name, fn, again) {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
  const t = Date.now(); let r; try { if (over()) await sleep(1500); if (before) await before(); r = await fn(); } catch (e) { r = 'stopped: ' + String(e.message).slice(0, 700); }
  const probs = r === true || r == null ? [] : [].concat(r).filter(Boolean); if (probs.length && await gone()) await new Promise(() => process.stdout.write(`STOPPED at "${name}" (${passed} passed, ${failed} failed before it): the emulator itself has ended\n`, () => process.exit(1)));
  const log = system(), why = !again && probs.length && taken(log); if (why) { console.log(`     (${name}: Google's own services ended, and Android took the app with them. Once more)\n     | ${why.slice(0, 260)}`); return check(name, fn, true); }
  if (probs.length) { failed++; bad.push(name); } else passed++;
  console.log(`${probs.length ? 'FAIL' : 'ok  '} ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); for (const p of probs) console.log('     ' + p);
  if (probs.length) { shot('failed-' + name.replace(/\W+/g, '-').slice(0, 40)); console.log('     in front: ' + front()); for (const l of log.filter((x) => !/\tat |server_recovery_process/.test(x)).slice(-24)) console.log('     | ' + l.slice(0, 260)); if (log.some((l) => /prismdescent.*(died|crash)|FATAL|signal/.test(l))) for (const e of ends()) console.log('     ended: ' + e); if (log.some((l) => /prismdescent/.test(l) && /ANR|timed out|not responding/.test(l))) console.log('     : ' + stuck()); }
}
// (the end only when all of it has been written: into a pipe, what is long takes a moment, and an exit cut it off)
const done = () => { process.stdout.write([`\nandroid: ${passed} passed, ${failed} failed`, ...bad.map((b) => 'FAILED ' + b), ''].join('\n'), () => process.exit(failed ? 1 : 0)); };
module.exports = { APP, adb, sh, quiet, sleep, until, Page, choose, finger, home, tap, swipe, key, nodes, native, texts, find, press, front, api, shot, white, dot, bright, share, inView, stuck, ends, check, first, done };
