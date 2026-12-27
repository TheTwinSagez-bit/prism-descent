// The game in Mobile Safari of Apple's iPhone simulator (on a Mac with Xcode; GitHub's Mac runners have it), or, for trying
// this code out, in any browser that OPEN starts. The page is served from here with a small agent in front of the game: it
// fetches pieces of script from this server, runs them in the page and sends back what they return. So a test can look into
// the page without anything installed on the phone. Real touches go through Safari's own WebDriver (safaridriver).
// It is a simulator: Apple's real Safari and page engine, but not a real phone.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), FILE = path.resolve(ROOT, process.env.FILE || 'index.html'), sleep = (ms) => new Promise((f) => setTimeout(f, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const sh = (c, a, ms = 120000, input) => execFileSync(c, a, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 28, timeout: ms, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] }, input === undefined ? {} : { input }));

// what runs in the page before the game's own scripts
const AGENT = `(() => {
  const pid = PID, load = LOAD, ask = window.fetch.bind(window), nap = (ms) => new Promise((f) => setTimeout(f, ms)), wait = window.setTimeout.bind(window), AF = Object.getPrototypeOf(async function () {}).constructor;
  window.__errs = []; addEventListener('error', (e) => { if (e.message) __errs.push(e.message + ' @' + e.lineno); }); addEventListener('unhandledrejection', (e) => __errs.push('promise: ' + ((e.reason && e.reason.message) || e.reason)));
  let seq = 0; (async () => { for (;;) {
    let r = null; try { const a = await ask('/cmd/' + pid + '?after=' + seq + '&load=' + load, { cache: 'no-store' }); if (a.status === 410) return; r = await a.json(); } catch (e) { await new Promise((f) => wait(f, 300)); continue; }
    if (!r || !r.id) continue; seq = r.id; let out;
    try { const v = await new AF(r.body)(); out = { v: v === undefined ? null : v }; } catch (e) { out = { e: String(e) + ' ' + String((e && e.stack) || '').slice(0, 300) }; } // (Safari's stack does not name the error)
    let text; try { text = JSON.stringify(out); } catch (e) { text = JSON.stringify({ e: 'the answer cannot be sent: ' + e }); }
    for (let i = 0; i < 5; i++) { try { await ask('/res/' + pid + '/' + r.id, { method: 'POST', body: text }); break; } catch (e) { await new Promise((f) => wait(f, 200)); } }
  } })();
})();`;

async function start() {
  const pages = new Map(); let n = 0, hits = [];
  // the one-file game, as from a disk: online play is only on with ?online=local, as in the tests that open file://
  const html = (f) => fs.readFileSync(f || FILE, 'utf8').replace("if (!local && location.protocol === 'file:') return false;", 'if (!local) return false;');
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), m = /^\/(p|f|cmd|res)\/(\d+)(?:\/(.*))?$/.exec(u.pathname), P = m && pages.get(+m[2]), no = (c, t = '') => { r.writeHead(c, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); r.end(t); };
    if (!m || !P) { hits.push(u.pathname); return no(404, 'nothing here'); }
    if (m[1] === 'f') { // the game in a frame of the size asked for: every media query and unit in it is that size's, the engine and the typefaces are Safari's
      const [w, h, wide] = P.frame, rest = u.searchParams.get('rest') || ''; r.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      return r.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${w}x${h}</title><meta name="viewport" content="width=${wide || Math.max(390, w)}"><style>html, body { margin: 0; background: #333; -webkit-text-size-adjust: 100%; } iframe { border: 0; display: block; width: ${w}px; height: ${h}px; }</style></head><body><iframe allow="fullscreen; autoplay; web-share; clipboard-write" src="/p/${P.id}/index.html${rest.replace(/"/g, '&quot;')}"></iframe></body></html>`);
    }
    if (m[1] === 'p') {
      const f = m[3] === 'race/' ? 'race/index.html' : m[3] || 'index.html'; hits.push(f);
      if (f === 'index.html') { P.loads++; P.seen = Date.now(); for (const w of [...P.waiting]) { clearTimeout(w.timer); P.waiting.delete(w); w.drop(); } r.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
        const init = P.init.map((x) => `try { ${x} } catch (e) { __errs.push('init: ' + e); }`).join('\n'), clear = P.loads === 1 && P.fresh ? 'try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}\n' : '';
        return r.end(html(P.file).replace(/<head>/i, (h) => h + '<script>' + (AGENT.replace('PID', P.id).replace('LOAD', P.loads) + '\n' + clear + init).replace(/<\/script/gi, '<\\/script') + '</script>')); }
      const file = path.join(ROOT, f); if (!file.startsWith(ROOT) || !/^(manifest\.webmanifest|icons\/|dist\/|race\/index\.html$)/.test(f) || !fs.existsSync(file)) return no(404);
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); return fs.createReadStream(file).pipe(r);
    }
    if (m[1] === 'cmd') { // answered when there is something to do, or after 20 s with nothing
      if (+u.searchParams.get('load') < P.loads) return no(410); // (a page opened before: nothing more for it)
      const after = +u.searchParams.get('after') || 0; P.seen = Date.now();
      const give = () => { const c = P.queue.find((x) => x.id > after); if (!c) return false; r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify({ id: c.id, body: c.body })); return true; };
      if (give()) return; const w = { give, drop: () => no(410) }; w.timer = setTimeout(() => { P.waiting.delete(w); r.writeHead(200, { 'content-type': 'application/json' }); r.end('{}'); }, 20000); P.waiting.add(w); q.on('close', () => { clearTimeout(w.timer); P.waiting.delete(w); }); return;
    }
    let body = ''; q.on('data', (d) => { body += d; }); q.on('end', () => { no(200); const i = P.queue.findIndex((x) => x.id === +m[3]); if (i < 0) return; const [c] = P.queue.splice(i, 1); let o; try { o = JSON.parse(body); } catch (e) { o = { e: 'no answer: ' + e.message }; } if ('e' in o) c.no(new Error(o.e)); else c.yes(o.v); });
  });
  await new Promise((f) => srv.listen(+process.env.PORT || 8200, '127.0.0.1', f));
  const base = `http://localhost:${srv.address().port}`; let cmd = 0;
  const D = { base, hits, sim: null, wd: null, tab: false,
    page(init = [], fresh = true, frame = null) { const P = { id: ++n, init, fresh, frame, loads: 0, queue: [], waiting: new Set(), seen: 0 }; pages.set(P.id, P);
      P.url = (rest = '') => (P.frame ? `${base}/f/${P.id}/?rest=${encodeURIComponent(rest)}` : `${base}/p/${P.id}/index.html${rest}`);
      P.size = async (w, h) => { if (!P.frame) return; P.frame = [w, h]; if (P.loads) await P.run(`frameElement.style.width = '${w}px'; frameElement.style.height = '${h}px'; await new Promise((f) => setTimeout(f, 60));`); };
      // runs the body of an async function in the page
      P.run = (body, ms = 60000) => new Promise((yes, no) => { const c = { id: ++cmd, body, yes, no }, t = setTimeout(() => { const i = P.queue.indexOf(c); if (i >= 0) P.queue.splice(i, 1); no(new Error(`the page gave no answer in ${ms / 1000} s: ` + body.slice(0, 120))); }, ms);
        c.yes = (v) => { clearTimeout(t); yes(v); }; c.no = (e) => { clearTimeout(t); no(e); }; P.queue.push(c); for (const w of [...P.waiting]) if (w.give()) { clearTimeout(w.timer); P.waiting.delete(w); } });
      P.evaluate = (fn, arg, ms = 30000) => P.run(`let f = (${typeof fn === 'function' ? fn : String(fn)}\n); if (typeof f === 'function') f = f(${arg === undefined ? '' : JSON.stringify(arg)}); return await f;`, ms);
      P.until = async (fn, arg, ms = 30000) => { const t = Date.now(); for (;;) { const v = await P.evaluate(fn, arg, ms); if (v) return v; if (Date.now() - t > ms) throw new Error('waited in vain for ' + String(fn).slice(0, 160)); await sleep(60); } };
      P.open = async (rest = '') => { const was = P.loads, last = D.last; D.last = P; if (D.wd) await D.wd.go(P.url(rest)); else if (last && last.loads) { await last.run(`const u = ${JSON.stringify(P.url(rest))}; setTimeout(() => { top.location.href = u; }, 30);`); } else await D.openUrl(P.url(rest));
        let t = Date.now(), again = 0; while (P.loads === was) { if (Date.now() - t > 90000) { if (++again > 3 || D.wd || !D.openUrl) throw new Error('the page was not opened: ' + P.url(rest)); console.log('     (opened once more)'); await D.openUrl(P.url(rest)); t = Date.now(); } await sleep(50); } };
      return P; },
    async close() { if (D.wd) await D.wd.end(); srv.closeAllConnections(); srv.close(); } };
  return D;
}

// ---- Apple's simulator ----
function devices() { const L = JSON.parse(sh('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices, out = []; for (const [rt, ds] of Object.entries(L)) for (const d of ds) if (/^iPhone/.test(d.name)) out.push({ udid: d.udid, name: d.name, ios: (/iOS-([\d-]+)/.exec(rt) || [])[1]?.replace(/-/g, '.') || rt, state: d.state }); return out; }
function pick(want, ios) { const v = (s) => s.split('.').reduce((a, x) => a * 100 + +x, 0), L = devices().filter((d) => (!want || d.name === want) && (!ios || d.ios.startsWith(ios))).sort((a, b) => v(b.ios) - v(a.ios)); return L[0]; }
async function simulator(D, dev) {
  // TURN=1: held sideways. There is no command for it: the Simulator app remembers how each phone was held, so it is told so
  // before it opens, and its own menu is asked as well (turned(), when a page is there to say how it is held)
  if (process.env.TURN) { try { sh('defaults', ['write', 'com.apple.iphonesimulator', 'DevicePreferences', '-dict-add', dev.udid, '<dict><key>SimulatorWindowOrientation</key><string>LandscapeLeft</string><key>SimulatorWindowRotationAngle</key><real>90</real></dict>']); } catch (e) { console.log('not told to be sideways: ' + String(e.stderr || e.message).slice(0, 200)); } }
  const t = Date.now(); if (dev.state !== 'Booted') { try { sh('xcrun', ['simctl', 'boot', dev.udid]); } catch (e) { console.log('boot: ' + String(e.stderr || e.message).slice(0, 300)); } }
  sh('xcrun', ['simctl', 'bootstatus', dev.udid, '-b'], 900000); console.log(`${dev.name}, iOS ${dev.ios}: started in ${Math.round((Date.now() - t) / 1000)} s`);
  if (process.env.TURN) { try { sh('open', ['-a', 'Simulator', '--args', '-CurrentDeviceUDID', dev.udid], 60000); } catch (e) { console.log('the Simulator app: ' + String(e.stderr || e.message).slice(0, 200)); } await sleep(15000); }
  D.turned = async (P) => { const how = () => P.evaluate(() => [innerWidth, innerHeight]); let v = await how(); const ways = [['tell application "Simulator" to activate', 'tell application "System Events" to key code 123 using {command down}'], ['tell application "Simulator" to activate', 'tell application "System Events" to tell process "Simulator" to click menu item "Rotate Left" of menu 1 of menu bar item "Device" of menu bar 1']];
    for (const w of ways) { if (v[0] > v[1]) break; for (const line of w) { try { sh('osascript', ['-e', line], 60000); } catch (e) { console.log('turning: ' + String(e.stderr || e.message).trim().slice(-200)); } await sleep(1500); } await sleep(5000); v = await how(); }
    const safe = await P.evaluate(() => { const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(p); const s = getComputedStyle(p), r = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' '); p.remove(); return r; }); console.log((v[0] > v[1] ? 'held sideways: ' : 'NOT TURNED: ') + v.join(' × ') + ', safe areas ' + safe); return v[0] > v[1]; };
  D.quit = () => { try { sh('xcrun', ['simctl', 'terminate', dev.udid, 'com.apple.mobilesafari'], 60000); } catch (e) { console.log('Safari not closed: ' + String(e.stderr || e.message).trim().slice(-160)); } };
  D.sim = dev; // (a simulator that has just started is busy with itself for a while and refuses: Operation timed out)
  D.openUrl = async (u) => { for (let i = 1; ; i++) try { sh('xcrun', ['simctl', 'openurl', dev.udid, u], 90000); return; } catch (e) { if (i > 9) throw e; console.log(`not opened yet (${i}): ` + String(e.stderr || e.message).split('\n').filter(Boolean).pop()); await sleep(8000); } };
  D.picture = async (file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); try { sh('xcrun', ['simctl', 'io', dev.udid, 'screenshot', '--type=png', file], +process.env.PICTURE_MS || 60000); return true; } catch (e) { console.log('no picture: ' + String(e.stderr || e.message).slice(0, 200)); return false; } };
}
// ---- WebDriver: Safari's own, for real touches ----
async function webdriver(D, caps, port = 4567, prog = ['safaridriver', ['-p', '4567']]) {
  const P = spawn(prog[0], prog[1], { stdio: ['ignore', 'pipe', 'pipe'] }); let said = ''; P.stdout.on('data', (d) => { said += d; }); P.stderr.on('data', (d) => { said += d; });
  const call = async (method, p, body, ms = 60000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(`http://localhost:${port}${p}`, { method, body: body ? JSON.stringify(body) : undefined, headers: { 'content-type': 'application/json' }, signal: c.signal }), o = await r.json(); if (o.value && o.value.error) throw new Error(o.value.error + ': ' + String(o.value.message).slice(0, 400)); return o.value; } finally { clearTimeout(t); } };
  const t0 = Date.now(); let up = false; while (!up && Date.now() - t0 < 180000) { try { await call('GET', '/status', null, 5000); up = true; } catch (e) { if (P.exitCode !== null) break; await sleep(500); } } console.log(`safaridriver ${up ? 'answers' : 'does not answer'} after ${Math.round((Date.now() - t0) / 1000)} s${P.exitCode !== null ? ', ended with ' + P.exitCode : ''}${said ? ': ' + said.slice(0, 300) : ''}`);
  // Safari's driver waits half a minute for Safari and gives up, too short on a slow machine: it is asked again, the third time with Safari closed
  let s; for (let i = 1; !s; i++) try { s = await call('POST', '/session', { capabilities: { alwaysMatch: caps } }, 300000); } catch (e) {
    if (i > 6 || P.exitCode !== null) { P.kill(); throw new Error(e.message + (said ? ' | driver: ' + said.slice(0, 600) : '')); }
    console.log(`no session yet (${i}): ${e.message.slice(0, 200)}`); if (i === 3 && D.quit) D.quit(); await sleep(+process.env.WD_REST || 6000); }
  const at = '/session/' + s.sessionId;
  D.wd = { caps: s.capabilities, call: (m, p, b, ms) => call(m, at + p, b, ms), go: (u) => call('POST', at + '/url', { url: u }, 90000).catch((e) => { console.log('opening: ' + e.message); }), back: () => call('POST', at + '/back', {}),
    // fingers: [[ [x, y], [x, y, ms], … ], …], each a list of places with the time to get there; ms alone (a number) waits
    touch: (fingers) => call('POST', at + '/actions', { actions: fingers.map((F, i) => ({ type: 'pointer', id: 'finger' + i, parameters: { pointerType: 'touch' }, actions: F.flatMap((s2, k) => (typeof s2 === 'number' ? [{ type: 'pause', duration: s2 }] : k === 0 ? [{ type: 'pointerMove', duration: 0, x: Math.round(s2[0]), y: Math.round(s2[1]) }, { type: 'pointerDown', button: 0 }] : [{ type: 'pointerMove', duration: s2[2] || 0, x: Math.round(s2[0]), y: Math.round(s2[1]) }])).concat([{ type: 'pointerUp', button: 0 }]) })) }),
    release: () => call('DELETE', at + '/actions').catch(() => {}), shot: async (f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await call('GET', at + '/screenshot'), 'base64')); },
    end: async () => { await call('DELETE', at, null, 20000).catch(() => {}); P.kill(); } };
  return D.wd;
}
module.exports = { start, devices, pick, simulator, webdriver, sh, sleep, ROOT };
