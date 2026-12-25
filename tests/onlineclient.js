// The online client (src/online.js) in Node against the mock backend (server/mock.js): two "tabs" share one fake
// localStorage, as two browser tabs of the game would. Covers the pass BV fixes: ?online=local only on a local page
// (BV1), a second tab never erases a sign-in (BV2), queued runs stay with their account (BV3), a run the server keeps
// failing on is given up (BV6), sign-in links only from this device and fixed error text (BV8); and pass BW: the link
// marker is cleared once used (F1), one tab sends at a time (F2), failure counts survive another tab's write (F3), a
// refused refresh never erases another tab's newer session (F4), a refresh that only failed keeps the session (F5).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createMock } = require('../server/mock');
let pass = 0, fail = 0, finished = false;
// an awaited request that never answers empties the event loop: Node would exit quietly with code 0
process.on('exit', () => { if (!finished) { console.log('FAIL the test stopped before the end (a request never answered?)'); process.exitCode = 1; } });
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const SRC = path.join(__dirname, '..', 'src');
// the shipped ONLINE_CONFIG (the live project) is replaced: a tab gets the config it is given (opts.cfg), else none
const shipped = /^const ONLINE_CONFIG = (\{[^\n]*\});$/m.exec(fs.readFileSync(path.join(SRC, 'online.js'), 'utf8'));
const code = ['util.js', 'online.js'].map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n').replace(/^const ONLINE_CONFIG = \{[^\n]*\};$/m, "const ONLINE_CONFIG = globalThis.__cfg || { url: '', anonKey: '' };") + '\n;globalThis.__x = { Online, Store, VERSION };';

const M = createMock({});
let failSubmits = 0, submits = [], hook = null; // hook(url, init) may answer a request itself
const fetchMock = async (url, o) => {
  const u = new URL(url); if (u.origin !== 'http://localhost:8787') throw new Error('unexpected host ' + u.origin);
  const h = {}; for (const [k, v] of Object.entries(o.headers || {})) h[k.toLowerCase()] = v;
  if (hook) { const x = await hook(u, o, h); if (x) return x; }
  if (u.pathname === '/functions/v1/submit-daily') {
    submits.push({ auth: h.authorization, body: JSON.parse(o.body) });
    if (failSubmits > 0) { failSubmits--; return { status: 500, text: async () => '{"error":"server error"}' }; } // the function's own failure
  }
  const r = M.handle(o.method, u.pathname + u.search, h, o.body || '');
  return { status: r.status, text: async () => r.body || '' };
};

// one shared localStorage; setItem fires 'storage' in the other tabs (as browsers do) unless events are held back
const mem = new Map(), tabs = [], allTabs = [];
// earlier cases' tabs can still hold a wait timer (a 30 s retry): silence them all before a timed case
const quiet = () => { for (const t of allTabs) { t.listeners = {}; clearTimeout(t.O._wakeT); t.O._wakeT = null; clearTimeout(t.O._whoT); } };
let deliver = true;
const storage = (self) => ({
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); if (deliver) for (const t of tabs) if (t !== self) for (const f of t.listeners.storage || []) f({ key: k }); },
  removeItem: (k) => { mem.delete(k); },
});
function tab(href, opts = {}) {
  const u = new URL(href), t = { listeners: {} };
  const win = { addEventListener: (n, f) => { (t.listeners[n] = t.listeners[n] || []).push(f); } };
  const loc = { href: u.href, protocol: u.protocol, hostname: u.hostname, pathname: u.pathname, search: u.search, hash: u.hash };
  const ctx = { atob: (s) => Buffer.from(s, 'base64').toString('binary'), console: { log() {}, warn() {}, error: console.error }, Math, JSON, Date, setTimeout: opts.timers === 'fast' ? (f, d) => setTimeout(f, (Number(d) || 0) / 400) : opts.timers ? setTimeout : () => 0, clearTimeout,
    URL, URLSearchParams, AbortController, TextEncoder, TextDecoder, location: loc, window: win, localStorage: storage(t),
    history: { replaceState: (s, x, url) => { loc.hash = ''; loc.href = String(url); } }, fetch: fetchMock,
    COURSE_GEN: '1.9', navigator: {}, document: { addEventListener() {} } };
  if (opts.cfg) ctx.__cfg = opts.cfg;
  if (opts.sim !== undefined) ctx.SIM_REV = opts.sim; // the build's game-logic revision (pass CG b1)
  if (opts.globals) Object.assign(ctx, opts.globals); // stand-ins for the page's own objects (UI, Main)
  vm.createContext(ctx); vm.runInContext(code, ctx, { filename: 'client.js' });
  t.O = ctx.__x.Online; t.loc = loc; tabs.push(t); allTabs.push(t);
  t.on = t.O.init(loc.search);
  return t;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 20; i++) await tick(); };
const lastLink = () => M.mail[M.mail.length - 1].link.replace(/^file:\/\/\/game\/index\.html/, 'file:///g/index.html');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// time passes: the waits a failed send set are over (the client backs off after every failure: pass BX b-1)
const due = (t) => { for (const x of t.O.st.queue) x.retryAt = 0; };
const run = (day = today()) => ({ mode: 'daily', dailyKey: day, rec: { inputs: ['*D3', 'AA', 'AA'], full: false }, debugUsed: false });

(async () => {
  // BV1: the test switch is honoured only on a local page
  const web = tab('https://example.github.io/prism-descent/?online=local');
  ok(!web.on && !web.O.enabled(), '?online=local is ignored on the published site');
  // the shipped configuration: the live project's URL and a publishable key (public by design, never a secret key)
  {
    // shipped either off (both empty) or as a Supabase project URL with a publishable key (never a secret key)
    const sc = shipped && Function('return ' + shipped[1])();
    ok(sc && ((sc.url === '' && sc.anonKey === '') || (/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(sc.url) && /^sb_publishable_/.test(sc.anonKey))), 'shipped ONLINE_CONFIG: ' + (shipped && shipped[1]));
    const cfg = { url: 'https://example-ref.supabase.co', anonKey: 'sb_publishable_test' };
    const site = tab('https://example.github.io/prism-descent/?online=local', { cfg });
    ok(site.on && site.O.api.url === cfg.url && !site.O.api.local, 'the published site talks to the configured project, ?online=local or not');
    const file = tab('file:///g/index.html', { cfg });
    ok(!file.on, 'the one-file copy opened from disk stays offline even when configured');
    site.listeners = {}; file.listeners = {};
  }
  const lh = tab('http://localhost:8000/index.html?online=local');
  ok(lh.on && lh.O.enabled(), '?online=local works on localhost');
  ok(!tab('file:///g/index.html').on, 'off with no parameter (empty ONLINE_CONFIG)');
  tabs.length = 0; mem.clear();

  // BV8: a sign-in link this device did not ask for is ignored; error text from the address is not shown
  M.handle('POST', '/auth/v1/otp?redirect_to=' + encodeURIComponent('file:///game/index.html?online=local'), { apikey: 'local', 'content-type': 'application/json' }, JSON.stringify({ email: 'x@example.com' }));
  const foreign = tab(lastLink());
  ok(foreign.on && !foreign.O.signedIn() && /ignored/.test(foreign.O.notice) && foreign.loc.hash === '', 'a link not requested here is ignored (and leaves the address bar): ' + foreign.O.notice);
  const errTab = tab('file:///g/index.html?online=local#error=access_denied&error_description=Call%20evil.example%20now');
  ok(!/evil/.test(errTab.O.notice) && /expired or was already used/.test(errTab.O.notice), 'error text from the address is not shown: ' + errTab.O.notice);
  tabs.length = 0; mem.clear();

  // BV2: tab A asks for a link; the link opens tab B, which signs in; A follows, and A's later writes keep the session
  const A = tab('file:///g/index.html?online=local');
  ok((await A.O.requestLink('p1@example.com')).ok, 'tab A asks for a link');
  const B = tab(lastLink());
  await settle();
  ok(B.O.signedIn() && B.O.uid(), 'tab B signs in from the link');
  ok(A.O.signedIn(), 'tab A follows the sign-in (storage event)');
  const uid1 = B.O.uid();
  // the same, with the storage event lost (or A busy): A's own write must not erase B's session
  B.O.signOut(); await settle();
  ok(!A.O.signedIn() && !B.O.signedIn(), 'sign-out reaches the other tab');
  ok((await A.O.requestLink('p1@example.com')).ok, 'tab A asks again');
  deliver = false;
  const B2 = tab(lastLink()); await settle();
  ok(B2.O.signedIn() && !A.O.signedIn(), 'B2 signed in; A has not heard of it');
  failSubmits = 100; A.O.submit(run(), 1000); await settle();
  deliver = true;
  ok(JSON.parse(mem.get(A.O.KEY)).session, 'a run finished in tab A keeps the stored sign-in (BV2)');
  ok(A.O.signedIn(), 'and tab A adopts it');
  failSubmits = 0; submits = [];
  tabs.length = 0;
  { const d = JSON.parse(mem.get('prism-descent-online')); d.queue = []; mem.set('prism-descent-online', JSON.stringify(d)); } // the run left by tab A

  // BV3 + BV6 in one fresh tab: queue entries keep their account; repeated server errors give a run up
  const C = tab('file:///g/index.html?online=local');
  await settle();
  ok(C.O.signedIn() && C.O.uid() === uid1, 'signed in from storage');
  failSubmits = 3; submits = [];
  C.O.submit(run(), 1200); await settle();
  for (let i = 0; i < 2 && C.O.st.queue.length; i++) { due(C); await C.O.flush(); await settle(); }
  ok(submits.length === 3 && C.O.st.queue.length === 1 && C.O.st.queue[0].fails === 3, 'three server errors: still queued: ' + JSON.stringify([submits.length, C.O.st.queue.map((x) => x.fails)]));
  failSubmits = 100; due(C); await C.O.flush(); await settle();
  ok(C.O.st.queue.length === 0 && C.O.results[today()].status === 'rejected' && /could not check/.test(C.O.results[today()].reason), 'the fourth gives the run up (BV6): ' + JSON.stringify(C.O.results[today()]));
  failSubmits = 100; submits = [];
  C.O.submit(run(), 1500); await settle();
  ok(C.O.st.queue.length === 1 && C.O.st.queue[0].uid === uid1, 'a queued run remembers its account');
  await C.O.signOut(); await settle();
  ok(Object.keys(C.O.results).length === 0, 'sign-out clears the results lines (BV3)');
  failSubmits = 0; submits = [];
  ok((await C.O.requestLink('p2@example.com')).ok, 'second player asks for a link');
  const D = tab(lastLink()); await settle();
  ok(D.O.signedIn() && D.O.uid() && D.O.uid() !== uid1, 'second player signed in');
  await D.O.flush(); await settle();
  ok(submits.length === 0 && D.O.st.queue.length === 1, 'the first player\'s queued run is not sent by the second (BV3): ' + submits.length);
  D.O.submit(run(), 900); await settle();
  ok(submits.length === 1 && D.O.st.queue.length === 1 && D.O.st.queue[0].uid === uid1, 'the second player\'s own run is sent; the first one\'s stays: ' + JSON.stringify(D.O.st.queue.map((x) => x.uid === uid1)));

  // ---- pass BW
  tabs.length = 0; mem.clear(); hook = null; failSubmits = 0; submits = []; deliver = true;
  const resp = (status, body) => ({ status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  // F1: the marker is cleared by the sign-in it allowed, so a later foreign link is ignored
  const E = tab('file:///g/index.html?online=local');
  ok((await E.O.requestLink('p3@example.com')).ok, 'F1: a link asked for');
  const F = tab(lastLink()); await settle();
  ok(F.O.signedIn() && !JSON.parse(mem.get(F.O.KEY)).pending, 'F1: signed in; the stored marker is cleared: ' + JSON.parse(mem.get(F.O.KEY)).pending);
  await F.O.signOut(); await settle();
  M.handle('POST', '/auth/v1/otp?redirect_to=' + encodeURIComponent('file:///game/index.html?online=local'), { apikey: 'local', 'content-type': 'application/json' }, JSON.stringify({ email: 'attacker@example.com' }));
  const F2 = tab(lastLink()); await settle();
  ok(!F2.O.signedIn() && /ignored/.test(F2.O.notice), 'F1: a later foreign link is ignored: ' + F2.O.notice);
  tabs.length = 0; mem.clear();

  // F2 + F3: two signed-in tabs; while tab G sends, tab H's flush does nothing, and a write by H does not reset G's count
  const G0 = tab('file:///g/index.html?online=local');
  ok((await G0.O.requestLink('p4@example.com')).ok, 'F2: a link asked for');
  const G = tab(lastLink()); await settle();
  const H = tab('file:///g/index.html?online=local'); await settle();
  ok(G.O.signedIn() && H.O.signedIn(), 'F2: both tabs signed in');
  const waiting = [], release = () => { while (waiting.length) waiting.shift()(); }; submits = [];
  hook = async (u, o) => { if (u.pathname !== '/functions/v1/submit-daily') return null; submits.push(1); await new Promise((r) => waiting.push(r)); H.O.save(); return resp(500, { error: 'server error' }); };
  G.O.submit(run(), 1700); await settle();
  await Promise.race([H.O.flush(), settle()]); await settle(); // (does not wait for a request it should not have made)
  ok(submits.length === 1, 'F2: the other tab does not send the same run while it is out: ' + submits.length);
  release(); await settle();
  const stored = () => JSON.parse(mem.get(G.O.KEY)).queue.map((x) => x.fails);
  ok(JSON.stringify(stored()) === '[1]', 'F3: first server error counted: ' + JSON.stringify(stored()));
  due(G); const p2 = G.O.flush(); await settle(); release(); await p2; await settle();
  ok(JSON.stringify(stored()) === '[2]' && JSON.stringify(G.O.st.queue.map((x) => x.fails)) === '[2]', 'F3: counted again although another tab wrote during the request: ' + JSON.stringify(stored()));
  ok(!mem.get(G.O.LOCK), 'F2: the send lock is released');
  hook = null;

  // F4: tab H holds an old session; tab G stores a newer one unseen; H's refresh is refused: G's session survives
  deliver = false;
  G.O.setSession({ access_token: 'newer-access', refresh_token: 'newer-refresh', expires_in: 3600, user: { id: G.O.uid() } });
  hook = async (u, o, h) => (u.pathname === '/auth/v1/user' ? resp(h.authorization === 'Bearer newer-access' ? 200 : 401, { id: G.O.uid() }) : u.pathname === '/auth/v1/token' ? resp(400, { error: 'invalid_grant' }) : null);
  await H.O.authed('GET', '/auth/v1/user'); await settle();
  ok(JSON.parse(mem.get(G.O.KEY)).session && JSON.parse(mem.get(G.O.KEY)).session.access === 'newer-access' && H.O.st.session && H.O.st.session.access === 'newer-access', 'F4: the newer session is kept and adopted');
  // F5: the refresh only fails (no answer): the session is kept
  hook = async (u) => { if (u.pathname === '/auth/v1/user') return resp(401, {}); if (u.pathname === '/auth/v1/token') throw new Error('timeout'); return null; };
  await H.O.authed('GET', '/auth/v1/user'); await settle();
  ok(H.O.signedIn() && JSON.parse(mem.get(G.O.KEY)).session, 'F5: a refresh that timed out keeps the session');
  // a refused refresh of the session that is still stored does sign out
  hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(401, {}) : u.pathname === '/auth/v1/token' ? resp(400, { error: 'invalid_grant' }) : null);
  await H.O.authed('GET', '/auth/v1/user'); await settle();
  ok(!H.O.signedIn() && !JSON.parse(mem.get(G.O.KEY)).session, 'a refused refresh of the stored session signs out');
  hook = null; deliver = true;

  // ---- pass BX b-1: two tabs with real timers, the server answering 429 (then no network): no request loop
  for (const mode of ['429', 'net']) {
    tabs.length = 0; mem.clear(); deliver = true; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'tok', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }] }));
    hook = async (u) => {
      if (u.pathname === '/auth/v1/user') return resp(200, { id: 'u1' });
      if (u.pathname === '/rest/v1/profiles') return resp(200, [{ display_name: 'x' }]);
      if (u.pathname === '/functions/v1/submit-daily') { submits.push(1); if (mode === 'net') throw new TypeError('Failed to fetch'); return resp(429, { error: 'too many submissions' }); }
      return null;
    };
    tab('file:///g/index.html?online=local', { timers: true }); tab('file:///g/index.html?online=local', { timers: true });
    await new Promise((r) => setTimeout(r, 4000));
    const q = JSON.parse(mem.get('prism-descent-online')).queue;
    ok(submits.length >= 1 && submits.length <= 2 && q.length === 1 && Number(q[0].retryAt) > Date.now() + 20e3, `BX b-1 (${mode}): two tabs make ${submits.length} request(s) in 4 s, then wait: ` + JSON.stringify(q.map((x) => [x.tries, Math.round((x.retryAt - Date.now()) / 1000)])));
    for (const t of tabs) { t.listeners = {}; } // the open tabs' storage listeners go quiet before the next case
  }
  hook = null;
  // ---- pass BY b-1: a run left waiting after a failed send is retried when its wait ends, with nothing else happening
  for (const mode of ['net', '503', '429']) {
    tabs.length = 0; mem.clear(); deliver = true; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'tok', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }] }));
    hook = async (u) => {
      if (u.pathname === '/auth/v1/user') return resp(200, { id: 'u1' });
      if (u.pathname === '/rest/v1/profiles') return resp(200, [{ display_name: 'x' }]);
      if (u.pathname === '/functions/v1/submit-daily') { submits.push(1); if (submits.length === 1) { if (mode === 'net') throw new TypeError('Failed to fetch'); return resp(Number(mode), { error: 'x' }); } return resp(200, { ok: true, score: 5, best: 5, rank: 1 }); }
      return null;
    };
    const R = tab('file:///g/index.html?online=local', { timers: true }); R.O.backoff = () => 400;
    await new Promise((r) => setTimeout(r, 3500));
    const q = JSON.parse(mem.get('prism-descent-online')).queue;
    ok(submits.length === 2 && q.length === 0 && R.O.results[today()] && R.O.results[today()].status === 'sent', `BY b-1 (${mode}): retried by itself after the wait: ${submits.length} request(s), queue ${q.length}, ` + JSON.stringify(R.O.results[today()]));
    clearTimeout(R.O._wakeT); for (const t of tabs) { t.listeners = {}; }
  }
  hook = null;
  // ---- pass BZ b-1: another account's run left waiting does not wake this tab over and over
  {
    tabs.length = 0; mem.clear(); deliver = true; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'tok', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u2', fails: 1, retryAt: Date.now() - 1000 }] }));
    hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(200, { id: 'u1' }) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'x' }]) : u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(200, { ok: true })) : null);
    const R = tab('file:///g/index.html?online=local', { timers: true }); let flushes = 0; const f0 = R.O.flush; R.O.flush = (...a) => { flushes++; return f0.apply(R.O, a); };
    await new Promise((r) => setTimeout(r, 3000));
    ok(flushes <= 3 && submits.length === 0, `BZ b-1: another account's waiting run: ${flushes} flush(es), ${submits.length} send(s) in 3 s`);
    clearTimeout(R.O._wakeT); for (const t of tabs) { t.listeners = {}; }
  }
  // ---- pass BZ b-2/b-3: a refresh takes only the stored session (not the stored queue); "too many requests" keeps the session
  {
    tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'tok', refresh: 'ref', exp: Date.now() - 1, uid: 'u1' }, name: 'x', pending: 0, queue: [] }));
    const R = tab('file:///g/index.html?online=local');
    const d = JSON.parse(mem.get('prism-descent-online')); d.session = { access: 'tok2', refresh: 'ref2', exp: Date.now() + 3e6, uid: 'u1' };
    d.queue = [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }]; mem.set('prism-descent-online', JSON.stringify(d));
    hook = async (u) => (u.pathname === '/auth/v1/token' ? resp(500, {}) : null);
    const res = await R.O.refresh();
    ok(res === 'ok' && R.O.st.session.access === 'tok2' && R.O.st.queue.length === 0, 'BZ b-2: refresh adopts the rotated session only: ' + res + ' ' + R.O.st.queue.length);
    R.O.st.session.exp = Date.now() - 1;
    hook = async (u) => (u.pathname === '/auth/v1/token' ? resp(429, { error: 'rate limited' }) : null);
    const r2 = await R.O.refresh();
    ok(r2 !== 'refused' && R.O.signedIn(), 'BZ b-3: a 429 on refresh keeps the session: ' + r2);
    hook = async (u) => (u.pathname === '/auth/v1/token' ? resp(400, { error: 'invalid_grant' }) : null);
    ok((await R.O.refresh()) === 'refused' && !R.O.signedIn(), 'a refused refresh still signs out');
    hook = null; deliver = true; for (const t of tabs) { t.listeners = {}; }
  }
  // ---- pass CA b-1/b-2/b-3: a 401 that makes the tab adopt another account's stored session never sends the run with
  // it; a 401 after a refresh that only failed backs off (a timer, not a reload) and the account look-up keeps trying
  {
    tabs.length = 0; mem.clear(); deliver = false; submits = [];
    const runA = { day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'uA', fails: 0 };
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accA', refresh: 'refA', exp: Date.now() + 3e6, uid: 'uA' }, name: 'A', pending: 0, queue: [runA] }));
    const R = tab('file:///g/index.html?online=local');
    const d = JSON.parse(mem.get('prism-descent-online')); d.session = { access: 'accB', refresh: 'refB', exp: Date.now() + 3e6, uid: 'uB' }; d.name = 'B'; mem.set('prism-descent-online', JSON.stringify(d));
    const auths = [];
    hook = async (u, o, h) => { if (u.pathname === '/functions/v1/submit-daily') { auths.push(h.authorization); return resp(h.authorization === 'Bearer accA' ? 401 : 200, { ok: true, score: 5 }); } return null; };
    await R.O.flush(); await settle();
    ok(!auths.includes('Bearer accB') && R.O.st.queue.some((x) => x.uid === 'uA'), 'CA b-1: the run is never sent with the adopted account: ' + JSON.stringify(auths));
    ok(R.O.st.name === 'B', 'CA b-1: the adopted account brings its name: ' + R.O.st.name);
    for (const t of tabs) { t.listeners = {}; }
  }
  {
    tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'old', refresh: 'ref', exp: Date.now() - 1000, uid: 'u1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }] }));
    let users = 0;
    hook = async (u) => (u.pathname === '/auth/v1/token' ? resp(429, { error: 'rate' }) : u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(401, {})) : u.pathname === '/auth/v1/user' ? (users++, resp(401, {})) : null);
    const R = tab('file:///g/index.html?online=local');
    await R.O.flush(); await settle();
    const q = R.O.st.queue;
    ok(R.O.signedIn() && q.length === 1 && Number(q[0].retryAt) > Date.now(), 'CA b-2: a 401 after a failed refresh waits with a timer: ' + JSON.stringify(q.map((x) => x.retryAt)));
    users = 0; let later = 0; const R2 = tab('file:///g/index.html?online=local', { timers: true }); R2.O.st.session.uid = '';
    const origT = setTimeout; const r0 = await R2.O.whoami(); // first try fails: a retry is scheduled (not given up)
    await new Promise((r) => origT(r, 2600));
    ok(r0 === false && users >= 2, 'CA b-3: the account look-up keeps trying after a failed refresh: ' + users + ' look-ups');
    hook = null; for (const t of tabs) { t.listeners = {}; } R2.O.st.session = null; // ends its retries
  }
  deliver = true;
  // ---- pass CB b: L1 a reload with a run waiting and the account unknown looks the account up and sends; L2 a look-up's
  // answer is not applied to a different sign-in; L3 a send lock held by another tab is looked at again when it ends;
  // L4 a rename that changed no row is not reported as saved; L6 a run played before the account was known is kept for it
  {
    tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accA', refresh: 'refA', exp: Date.now() + 3e6, uid: '', sid: 's1' }, name: '', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'uA', fails: 0 }] }));
    hook = async (u, o, h) => (u.pathname === '/auth/v1/user' ? resp(200, { id: 'uA' }) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'A' }]) : u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(200, { ok: true, score: 5, best: 5, rank: 1 })) : null);
    const R = tab('file:///g/index.html?online=local', { timers: true });
    await new Promise((r) => setTimeout(r, 2500));
    ok(R.O.uid() === 'uA' && submits.length === 1 && R.O.st.queue.length === 0, `CB L1: looked up and sent after a reload: uid ${R.O.uid()}, ${submits.length} send(s), queue ${R.O.st.queue.length}`);
    clearTimeout(R.O._wakeT); for (const t of tabs) { t.listeners = {}; }
  }
  {
    tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accA', refresh: 'refA', exp: Date.now() + 3e6, uid: '', sid: 's1' }, name: '', pending: 0, queue: [] }));
    const R = tab('file:///g/index.html?online=local');
    let swapped = false;
    hook = async (u, o, h) => {
      if (u.pathname === '/auth/v1/user') { if (!swapped) { swapped = true; R.O.st.session = { access: 'accB', refresh: 'refB', exp: Date.now() + 3e6, uid: '', sid: 's2' }; } return resp(200, { id: h.authorization === 'Bearer accB' ? 'uB' : 'uA' }); }
      if (u.pathname === '/rest/v1/profiles') return resp(200, [{ display_name: h.authorization === 'Bearer accB' ? 'B' : 'A' }]);
      return null;
    };
    await R.O.whoami(); await settle();
    ok(R.O.st.session.access === 'accB' && R.O.uid() === 'uB' && R.O.st.name === 'B', `CB L2: another sign-in during the look-up keeps its own account: ${R.O.uid()} / ${R.O.st.name}`);
    // L4: the server matched no row
    hook = async (u) => (u.pathname === '/rest/v1/profiles' ? resp(200, []) : null);
    const nm = await R.O.setName('Someone');
    ok(!nm.ok && R.O.st.name === 'B', 'CB L4: a rename that changed no row is not reported as saved: ' + nm.msg);
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  {
    tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }] }));
    mem.set('prism-descent-online-lock', JSON.stringify({ id: 'another-tab', until: Date.now() + 2300 }));
    hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(200, { id: 'u1' }) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'x' }]) : u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(200, { ok: true, score: 5, best: 5, rank: 1 })) : null);
    const R = tab('file:///g/index.html?online=local', { timers: true });
    await R.O.flush();
    ok(submits.length === 0, 'CB L3: not sent while another tab holds the send lock');
    await new Promise((r) => setTimeout(r, 3300));
    ok(submits.length === 1 && R.O.st.queue.length === 0, `CB L3: sent once the other tab's lock ended: ${submits.length} send(s)`);
    clearTimeout(R.O._wakeT); for (const t of tabs) { t.listeners = {}; }
  }
  {
    tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: '', sid: 's9' }, name: '', pending: 0, queue: [] }));
    let answer = false;
    hook = async (u) => (u.pathname === '/auth/v1/user' ? (answer ? resp(200, { id: 'u9' }) : resp(503, {})) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'n' }]) : u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(200, { ok: true, score: 5 })) : null);
    const R = tab('file:///g/index.html?online=local');
    R.O.submit(run(), 5); await settle();
    const e = R.O.st.queue[0];
    ok(e && e.uid === '' && e.sid === 's9', 'CB L6: a run played before the account is known is marked with its sign-in: ' + JSON.stringify(e));
    R.O.st.session = { access: 'acc2', refresh: 'ref2', exp: Date.now() + 3e6, uid: 'other', sid: 's10' };
    ok(!R.O.mine(e), 'CB L6: another sign-in does not take it');
    R.O.st.session = { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: '', sid: 's9' }; R.O._who = false; answer = true;
    await R.O.whoami(); await settle();
    ok(submits.length === 1 && R.O.st.queue.length === 0, 'CB L6: sent for its own account once known: ' + submits.length);
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CC b-P2: signing out with an expired access token signs out the refreshed session, and revokes it
  {
    tabs.length = 0; mem.clear(); deliver = false; hook = null;
    const A = tab('file:///g/index.html?online=local'); await A.O.requestLink('out@example.com');
    const B = tab(lastLink()); await settle();
    ok(B.O.signedIn() && B.O.uid(), 'CC P2: signed in');
    B.O.st.session.exp = Date.now() - 1000; B.O.save();
    await B.O.signOut(); await settle();
    const st = JSON.parse(mem.get('prism-descent-online'));
    ok(!B.O.signedIn() && !st.session, 'CC P2: signed out after signing out with an expired token: ' + B.O.signedIn());
    const ref = M.handle('POST', '/auth/v1/token?grant_type=refresh_token', { apikey: 'local', 'content-type': 'application/json' }, JSON.stringify({ refresh_token: 'none' }));
    ok(ref.status === 400, 'CC P2: (mock) an unknown refresh token is refused');
    for (const t of tabs) { t.listeners = {}; }
  }
  // pass CC b-P2 mock gap: logout revokes the sign-in's refresh token, as GoTrue does with scope=local
  {
    const J = { apikey: 'local', 'content-type': 'application/json' };
    M.handle('POST', '/auth/v1/otp?redirect_to=x', J, JSON.stringify({ email: 'rev@example.com' }));
    const p = new URLSearchParams(M.mail[M.mail.length - 1].link.split('#')[1]);
    M.handle('POST', '/auth/v1/logout?scope=local', Object.assign({ authorization: 'Bearer ' + p.get('access_token') }, J), '');
    const r = M.handle('POST', '/auth/v1/token?grant_type=refresh_token', J, JSON.stringify({ refresh_token: p.get('refresh_token') }));
    ok(r.status === 400, 'CC P2: (mock) the refresh token no longer works after logout: ' + r.status);
  }
  // pass CC b-3: a storage event with no news keeps the "look again when the other tab's lock ends" timer
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }] }));
    mem.set('prism-descent-online-lock', JSON.stringify({ id: 'another-tab', until: Date.now() + 2600 }));
    hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(200, { ok: true, score: 5, best: 5, rank: 1 })) : null);
    const R = tab('file:///g/index.html?online=local', { timers: true });
    await new Promise((r) => setTimeout(r, 1800)); // after the start-up flush (1.5 s), which found the lock held
    ok(submits.length === 0, 'CC 3: not sent while another tab holds the send lock');
    for (const f of R.listeners.storage || []) f({ key: 'prism-descent-online' }); // another tab wrote, with nothing new
    await new Promise((r) => setTimeout(r, 1800));
    ok(submits.length === 1 && R.O.st.queue.length === 0, `CC 3: sent once the lock ended despite a storage event: ${submits.length} send(s)`);
    clearTimeout(R.O._wakeT); hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CC b-5: the network coming back restarts a look-up that waits to retry
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: '', sid: 's5' }, name: '', pending: 0, queue: [] }));
    let up = false;
    hook = async (u) => (u.pathname === '/auth/v1/user' ? (up ? resp(200, { id: 'u5' }) : Promise.reject(new Error('offline'))) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'n5' }]) : null);
    const R = tab('file:///g/index.html?online=local', { timers: true });
    await R.O.whoami(); await settle();
    ok(!R.O.uid() && R.O._whoT, 'CC 5: a failed look-up waits to retry');
    up = true; for (const f of R.listeners.online || []) f({}); await settle();
    ok(R.O.uid() === 'u5', 'CC 5: the look-up runs again when the network returns: ' + R.O.uid());
    clearTimeout(R.O._whoT); hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CC b-6: a signed-out run never replaces a sign-in's waiting run of the same day (both have no account yet)
  {
    tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: '', sid: 's6' }, name: '', pending: 0, queue: [] }));
    hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(503, {}) : null);
    const R = tab('file:///g/index.html?online=local');
    R.O.submit(run(), 5); await settle();
    R.O.st.session = null;
    R.O.submit(run(), 9); await settle();
    ok(R.O.st.queue.length === 2 && R.O.st.queue.some((x) => x.sid === 's6' && x.clientScore === 5), 'CC 6: both runs kept: ' + JSON.stringify(R.O.st.queue.map((x) => [x.sid, x.clientScore])));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CC b-P4: a session saved before 1.15 (no sid) gets the same sid in every tab
  {
    tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'refOld', exp: Date.now() + 3e6, uid: '' }, name: '', pending: 0, queue: [] }));
    const R1 = tab('file:///g/index.html?online=local'), R2 = tab('file:///g/index.html?online=local');
    ok(R1.O.st.session.sid && R1.O.st.session.sid === R2.O.st.session.sid, 'CC P4: one sid for an old session across tabs: ' + R1.O.st.session.sid + ' / ' + R2.O.st.session.sid);
    for (const t of tabs) { t.listeners = {}; }
  }
  // pass CD b-L1: another account's result for the day does not stop this account's run (an account switch in another tab)
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accA', refresh: 'refA', exp: Date.now() + 3e6, uid: 'uA', sid: 'sA' }, name: 'A', pending: 0, queue: [] }));
    hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(200, { ok: true, score: submits.length === 1 ? 5000 : 3000, best: submits.length === 1 ? 5000 : 3000, rank: 1 })) : null);
    const X = tab('file:///g/index.html?online=local');
    X.O.submit(run(), 5000); await settle();
    ok(X.O.results[today()] && X.O.results[today()].status === 'sent', 'CD L1: account A sent its run');
    const d = JSON.parse(mem.get('prism-descent-online')); d.session = { access: 'accB', refresh: 'refB', exp: Date.now() + 3e6, uid: 'uB', sid: 'sB' }; d.name = 'B'; mem.set('prism-descent-online', JSON.stringify(d));
    X.O.load(); // another tab signed B in
    X.O.submit(run(), 3000); await settle();
    ok(submits.length === 2 && X.O.results[today()].status === 'sent' && X.O.results[today()].score === 3000, 'CD L1: account B\'s run is sent, not hidden behind A\'s best: ' + submits.length + ' ' + JSON.stringify(X.O.results[today()]));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CD b-L2: an outage (503 with retry: true) never gives a run up; a server error while checking it still does
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [] }));
    hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(503, { error: 'service unavailable', retry: true })) : null);
    const R = tab('file:///g/index.html?online=local');
    R.O.submit(run(), 5); await settle();
    for (let k = 0; k < 8; k++) { due(R); await R.O.flush(); }
    ok(submits.length === 9 && R.O.st.queue.length === 1 && R.O.results[today()].status === 'queued', `CD L2: still waiting after ${submits.length} outage answers: queue ${R.O.st.queue.length}, ${R.O.results[today()].status}`);
    hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(500, { error: 'server error' })) : null);
    for (let k = 0; k < 6; k++) { due(R); await R.O.flush(); }
    ok(R.O.st.queue.length === 0 && R.O.results[today()].status === 'rejected', 'CD L2: repeated server errors still give the run up: ' + R.O.results[today()].status);
    // pass CO b-2: the platform's own error answers (gateway pages, a boot error during a redeploy) are outages too; the
    // resource-limit answer (546) is about this run and counts
    submits = [];
    hook = async (u) => (u.pathname !== '/functions/v1/submit-daily' ? null : (submits.push(1), [{ status: 502, text: async () => '<html>Bad Gateway</html>' }, resp(503, { message: 'Service Unavailable' }), resp(504, {}), resp(500, { msg: 'boot error' })][submits.length % 4]));
    R.O.submit(run(), 6); await settle();
    for (let k = 0; k < 8; k++) { due(R); await R.O.flush(); }
    ok(submits.length === 9 && R.O.st.queue.length === 1 && R.O.st.queue[0].fails === 0 && R.O.results[today()].status === 'queued', `CO b-2: still waiting after ${submits.length} platform errors: ` + JSON.stringify([R.O.st.queue.map((x) => x.fails), R.O.results[today()]]));
    hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (submits.push(1), resp(546, { code: 'WORKER_LIMIT' })) : null);
    for (let k = 0; k < 6; k++) { due(R); await R.O.flush(); }
    ok(R.O.st.queue.length === 0 && R.O.results[today()].status === 'rejected', 'CO b-2: the resource-limit answer still gives the run up: ' + R.O.results[today()].status);
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CD b-L3: signing out from a tab whose copy of the session is older (it missed a storage event) still signs out
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc1', refresh: 'ref1', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [] }));
    const R = tab('file:///g/index.html?online=local');
    const d = JSON.parse(mem.get('prism-descent-online')); d.session = { access: 'acc2', refresh: 'ref2', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }; mem.set('prism-descent-online', JSON.stringify(d)); // another tab refreshed it
    hook = async (u) => (u.pathname === '/auth/v1/logout' ? resp(204) : null);
    const gone = await R.O.signOut();
    ok(gone && !R.O.signedIn() && !JSON.parse(mem.get('prism-descent-online')).session, 'CD L3: signed out although this tab\'s copy was older: ' + R.O.signedIn());
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc1', refresh: 'ref1', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [] }));
    const R2 = tab('file:///g/index.html?online=local');
    const d2 = JSON.parse(mem.get('prism-descent-online')); d2.session = { access: 'accB', refresh: 'refB', exp: Date.now() + 3e6, uid: 'uB', sid: 'sB' }; mem.set('prism-descent-online', JSON.stringify(d2)); // another tab signed in afresh
    const gone2 = await R2.O.signOut();
    ok(gone2 === false && R2.O.uid() === 'uB', 'CD L3: a new sign-in from another tab is kept, and sign-out says so: ' + gone2 + ' ' + R2.O.uid());
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CE b-L1: an answer for account A that arrives after another tab signed B in is not written into B's results
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false; submits = [];
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accA', refresh: 'refA', exp: Date.now() + 3e6, uid: 'uA', sid: 'sA' }, name: 'A', pending: 0, queue: [] }));
    let X;
    hook = async (u, o, h) => {
      if (u.pathname !== '/functions/v1/submit-daily') return null;
      submits.push(h.authorization);
      if (h.authorization === 'Bearer accA') { // B signs in from another tab while A's request is out; this tab redraws its results line
        const s = JSON.parse(mem.get('prism-descent-online')); s.session = { access: 'accB', refresh: 'refB', exp: Date.now() + 3e6, uid: 'uB', sid: 'sB' }; s.name = 'B'; mem.set('prism-descent-online', JSON.stringify(s));
        X.O.load(); X.O.statusText(today());
        return resp(200, { ok: true, score: 5000, best: 5000, rank: 1 });
      }
      return resp(200, { ok: true, score: 3000, best: 3000, rank: 2 });
    };
    X = tab('file:///g/index.html?online=local');
    X.O.submit(run(), 5000); await settle();
    X.O.submit(run(), 3000); await settle();
    ok(submits.length === 2 && submits[1] === 'Bearer accB' && X.O.results[today()].status === 'sent' && X.O.results[today()].score === 3000, 'CE L1: B\'s run is sent although A\'s answer arrived after B signed in: ' + JSON.stringify(submits) + ' ' + JSON.stringify(X.O.results[today()]));
    // pass CE b-L3: the rank of a run below the player's best is said with the best
    X.O.results[today()] = { status: 'sent', run: 244, score: 244, best: 45678, rank: 1 };
    ok(X.O.statusText(today()) === 'Online: verified 244 · your best today 45,678, rank 1', 'CE L3: ' + X.O.statusText(today()));
    X.O.results[today()] = { status: 'sent', run: 5000, score: 5000, best: 5000, rank: 3 };
    ok(X.O.statusText(today()) === 'Online: verified 5,000 · rank 3 today', 'CE L3: ' + X.O.statusText(today()));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CF b-F3: a profile look-up that keeps failing is asked again three times with growing waits, then left alone
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = false;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accF3', refresh: 'refF3', exp: Date.now() + 3e6, uid: '', sid: 'sF3' }, name: '', pending: 0, queue: [] }));
    let users = 0, profiles = 0; // counted for this tab's token only (an earlier case's tab may still have a start-up timer)
    hook = async (u, o, h) => (h.authorization !== 'Bearer accF3' ? null : u.pathname === '/auth/v1/user' ? (users++, resp(200, { id: 'u1' })) : u.pathname === '/rest/v1/profiles' ? (profiles++, resp(503, { message: 'PGRST000' })) : null);
    const R = tab('file:///g/index.html?online=local', { timers: 'fast' }); // 400 times faster: 2 s here is over 13 minutes
    await new Promise((r) => setTimeout(r, 2000));
    ok(R.O.uid() === 'u1' && users === 1 && profiles === 4, `CF F3: one account look-up and 4 name look-ups in 13 minutes, then none: ${users} / ${profiles}`);
    clearTimeout(R.O._nameT); hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CF b-F4: a run just sent is not sent again when another tab writes during the next request of the same flush
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true; submits = [];
    const y = new Date(); y.setDate(y.getDate() - 1); const yd = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0,
      queue: [{ day: yd, gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }, { day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 7, at: 2, uid: 'u1', fails: 0 }] }));
    let B;
    hook = async (u, o) => { if (u.pathname !== '/functions/v1/submit-daily') return null; const b = JSON.parse(o.body); submits.push(b.day); if (submits.length === 2) B.O.save(); return resp(200, { ok: true, score: b.clientScore, best: b.clientScore, rank: 1 }); };
    const A = tab('file:///g/index.html?online=local'); B = tab('file:///g/index.html?online=local');
    await A.O.flush(); await settle();
    ok(submits.length === 2 && submits[0] !== submits[1] && JSON.parse(mem.get('prism-descent-online')).queue.length === 0, 'CF F4: two runs, two sends: ' + JSON.stringify(submits));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CG b1: the page sends its game-logic revision; a server on other logic answers 409 with its version. A server
  // behind the page keeps the run waiting (30 min); a page behind the server drops it and asks for a reload
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true; submits = []; hook = null;
    const REV = require('../server/verify').loadGame().SIM_REV;
    const sess = () => mem.set('prism-descent-online', JSON.stringify({ session: { access: M.db ? 'x' : 'x', refresh: 'r', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [] }));
    // the real mock server, the same revision: verified
    const P = tab('file:///g/index.html?online=local'); await P.O.requestLink('cg1@example.com'); const S = tab(lastLink(), { sim: REV }); await settle();
    S.O.submit(run(), 10); await settle(); await S.O.flush(); await settle();
    ok(submits.length >= 1 && submits[submits.length - 1].body.sim === REV && S.O.results[today()].status === 'sent', 'CG b1: the revision is sent, and the same one is accepted: ' + JSON.stringify(S.O.results[today()]));
    // the real mock server, another revision, the page not newer: dropped, reload
    const T = tab('file:///g/index.html?online=local', { sim: 'other' }); await settle();
    T.O.st.queue = []; T.O.submit(run(), 20); await settle(); await T.O.flush(); await settle();
    ok(T.O.st.queue.length === 0 && T.O.results[today()].status === 'rejected' && T.O.results[today()].reload && /reload/.test(T.O.statusText(today())), 'CG b1: a page behind the server is told to reload: ' + T.O.statusText(today()));
    // a server behind the page: kept, waiting 30 min, said so
    quiet(); tabs.length = 0; mem.clear(); sess(); let n = 0;
    hook = async (u, o) => (u.pathname === '/functions/v1/submit-daily' ? (n++, resp(409, { error: 'update', message: 'm', version: '1.0.0' })) : u.pathname === '/auth/v1/user' ? resp(200, { id: 'u1' }) : null);
    const U = tab('file:///g/index.html?online=local', { sim: 'newer' }); await settle();
    U.O.submit(run(), 30); await settle(); await U.O.flush(); await settle();
    const q = U.O.st.queue[0];
    ok(n >= 1 && U.O.st.queue.length === 1 && q.retryAt - Date.now() > 29 * 60e3 && !q.fails && /update/.test(U.O.statusText(today())), 'CG b1: a run for a server behind the page is kept for 30 min: ' + JSON.stringify([n, q, U.O.statusText(today())]));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CG b7: a better run queued while the first send is out; the send fails: the new run gets the wait (and a timer)
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [] }));
    let V;
    let sent = 0; hook = async (u) => { if (u.pathname !== '/functions/v1/submit-daily') return null; if (++sent === 1) { await new Promise((r) => setTimeout(r, 5)); V.O.submit(run(), 200); } return resp(0, {}); }; // played a moment later
    V = tab('file:///g/index.html?online=local');
    V.O.submit(run(), 100); await new Promise((r) => setTimeout(r, 30)); await settle(); // the submit's own flush only: nothing else wakes the queue
    const q = V.O.st.queue;
    ok(sent === 1 && q.length === 1 && q[0].clientScore === 200 && q[0].retryAt > Date.now(), 'CG b7: the replacing run carries the wait: ' + JSON.stringify([sent, q]));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CG b8: a run below the verified best is not sent, whatever the last answer was ('below' here)
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [] }));
    const W = tab('file:///g/index.html?online=local'); await settle();
    W.O.ownResults(); W.O.results[today()] = { status: 'below', run: 4000, score: 5000, best: 5000, rank: 2 };
    W.O.submit(run(), 3000);
    ok(W.O.st.queue.length === 0 && W.O.results[today()].status === 'below', 'CG b8: a second run below the best is not queued: ' + JSON.stringify([W.O.st.queue.length, W.O.results[today()]]));
    for (const t of tabs) { t.listeners = {}; }
  }
  // pass CG b9: deleting the account removes its runs, not runs played signed out
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc9', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's9' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0, retryAt: Date.now() + 9e5 }, { day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 6, at: 2, uid: '', sid: '', fails: 0, retryAt: Date.now() + 9e5 },
        { day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 7, at: 3, uid: '', sid: 's9', fails: 0, retryAt: Date.now() + 9e5 }] }));
    hook = async (u, o, h) => (u.pathname === '/functions/v1/delete-account' && h.authorization === 'Bearer acc9' ? resp(200, { ok: true }) : null);
    const D = tab('file:///g/index.html?online=local'); await settle();
    const r = await D.O.deleteAccount();
    ok(r && r.ok !== false && D.O.st.queue.length === 1 && D.O.st.queue[0].at === 2, 'CG b9: account deletion keeps runs played signed out: ' + JSON.stringify([r, D.O.st.queue.map((x) => x.at)]));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CH b-F1: a lower run on new game logic replaces a waiting higher run from an older version (which an updated
  // server would refuse); the refusal of an older version's run says so instead of asking for a reload
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', sim: 'oldrev', version: '1.0.0', inputs: '*D3AA', clientScore: 2000, at: 1, uid: 'u1', fails: 0, retryAt: Date.now() + 9e5 }] }));
    let phase = 1; hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (phase === 1 ? resp(503, { error: 'down', retry: true }) : resp(409, { error: 'update', message: 'm', version: '9.0.0' })) : null);
    const N = tab('file:///g/index.html?online=local', { sim: 'newrev' }); await settle();
    N.O.submit(run(), 1500); await settle();
    const q = N.O.st.queue;
    // both wait: the new version's run is not kept from the queue by the older one, and the older (better) run is not
    // replaced by a lower one, since a server still on the older logic accepts only it (pass CJ b-F2)
    ok(q.length === 2 && q.some((x) => x.clientScore === 1500 && x.sim === 'newrev') && q.some((x) => x.clientScore === 2000 && x.sim === 'oldrev'), 'CH F1/CJ F2: runs on different game logic both wait: ' + JSON.stringify(q.map((x) => [x.clientScore, x.sim])));
    N.O.submit(run(), 1400); await settle();
    ok(N.O.st.queue.length === 2 && N.O.st.queue.some((x) => x.clientScore === 1500) && N.O.results[today()].status === 'kept', 'CJ F2: a lower run on the same logic is still kept out: ' + JSON.stringify([N.O.st.queue.map((x) => [x.clientScore, x.sim]), N.O.results[today()]]));
    phase = 2; N.O.st.queue = [{ day: today(), gen: '1.9', sim: 'oldrev', version: '1.0.0', inputs: '*D3AA', clientScore: 2000, at: 5, uid: 'u1', fails: 0 }]; N.O.results = {}; N.O.ownResults();
    await N.O.flush(); await settle();
    ok(!/reload/.test(N.O.statusText(today())) && /older version/.test(N.O.statusText(today())), 'CH F1: an older version\'s run is not a reason to reload: ' + N.O.statusText(today()));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CJ b-F1: another tab signs in to another account while the deletion request is out: that sign-in and its runs stay
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'accA', refresh: 'ref', exp: Date.now() + 3e6, uid: 'uA', sid: 'sA' }, name: 'a', pending: 0,
      queue: [{ day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'uA', fails: 0, retryAt: Date.now() + 9e5 }, { day: today(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 6, at: 2, uid: 'uB', fails: 0, retryAt: Date.now() + 9e5 }] }));
    let D;
    hook = async (u, o, h) => {
      if (u.pathname !== '/functions/v1/delete-account') return null;
      D.O.st.session = { access: 'accB', refresh: 'ref', exp: Date.now() + 3e6, uid: 'uB', sid: 'sB' }; D.O.st.name = 'b'; // stored by another tab meanwhile
      return resp(200, { ok: true });
    };
    D = tab('file:///g/index.html?online=local'); await settle();
    const r = await D.O.deleteAccount();
    ok(r && r.ok !== false && D.O.st.session && D.O.st.session.uid === 'uB' && D.O.st.queue.length === 1 && D.O.st.queue[0].uid === 'uB', 'CJ F1: the other account\'s sign-in and runs stay: ' + JSON.stringify([r, D.O.st.session, D.O.st.queue.map((x) => x.uid)]));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  // pass CJ b-F4: an older version's run refused by the server does not overwrite the result shown for another run
  {
    quiet(); tabs.length = 0; mem.clear(); deliver = true;
    mem.set('prism-descent-online', JSON.stringify({ session: { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0,
      queue: [{ day: today(), gen: '1.9', sim: 'oldrev', version: '1.0.0', inputs: '*D3AA', clientScore: 2000, at: 5, uid: 'u1', fails: 0 }] }));
    hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? resp(409, { error: 'update', message: 'm', version: '9.0.0' }) : null);
    const F = tab('file:///g/index.html?online=local', { sim: 'newrev' });
    F.O.ownResults(); F.O.results[today()] = { status: 'sent', run: 1500, score: 1500, best: 1500, rank: 3 };
    await settle(); await F.O.flush(); await settle();
    ok(F.O.st.queue.length === 0 && F.O.results[today()].status === 'sent' && F.O.results[today()].run === 1500, 'CJ F4: the other run\'s result stays: ' + JSON.stringify([F.O.st.queue.length, F.O.results[today()]]));
    hook = null; for (const t of tabs) { t.listeners = {}; }
  }
  deliver = true;
  // the headers: a publishable key (not a JWT) travels only in apikey; a signed-in request carries the player's token;
  // a legacy anon key (a JWT) is still also sent as the bearer
  {
    const K = tab('http://localhost:8000/index.html?online=local'), seen = [], keep = K.O.api.key, sess = K.O.st.session;
    hook = async (u, o, h) => { seen.push([h.apikey, h.authorization]); return resp(200, []); };
    K.O.api.key = 'sb_publishable_test'; K.O.st.session = null;
    await K.O.req('GET', '/rest/v1/daily_board?select=score');
    K.O.st.session = { access: 'accK', refresh: 'r', exp: Date.now() + 3e6, uid: 'uK', sid: 'sK' };
    await K.O.req('GET', '/rest/v1/profiles?select=display_name', undefined, true);
    await K.O.req('GET', '/rest/v1/daily_board?select=score');
    K.O.api.key = 'eyJhbGciOiJIUzI1NiJ9.e30.x'; K.O.st.session = null;
    await K.O.req('GET', '/rest/v1/daily_board?select=score');
    ok(JSON.stringify(seen) === JSON.stringify([['sb_publishable_test', undefined], ['sb_publishable_test', 'Bearer accK'], ['sb_publishable_test', undefined], ['eyJhbGciOiJIUzI1NiJ9.e30.x', 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.x']]), 'request headers: ' + JSON.stringify(seen));
    K.O.api.key = keep; K.O.st.session = sess; hook = null; K.listeners = {};
  }
  // Supabase's mailer refusals get their own messages (built-in mailer: team addresses only, small hourly limit)
  {
    const K = tab('http://localhost:8000/index.html?online=local'), out = [];
    for (const [st, body] of [[400, { code: 400, error_code: 'email_address_not_authorized', msg: 'Email address not authorized' }], [429, { code: 429, error_code: 'over_email_send_rate_limit' }], [429, {}], [500, {}]]) {
      hook = async (u) => (u.pathname === '/auth/v1/otp' ? resp(st, body) : null);
      out.push((await K.O.requestLink('someone@example.com')).msg);
    }
    ok(/not open to this address/.test(out[0]) && /in an hour/.test(out[1]) && /in a minute/.test(out[2]) && /refused/.test(out[3]), 'mailer refusals: ' + JSON.stringify(out));
    hook = null; K.listeners = {};
  }
  ok(G.O.backoff(1) === 30e3 && G.O.backoff(3) === 120e3 && G.O.backoff(20) === 1800e3, 'backoff: 30 s doubling, at most 30 min');

  // ---- 1.17: username accounts, every ranked mode's board, where a score stands, the account's own scores
  {
    tabs.length = 0; mem.clear(); deliver = true; hook = null; const sent = [];
    const U = tab('http://localhost:8000/index.html?online=local');
    ok(!(await U.O.createAccount('a b', 'longenough')).ok && !(await U.O.createAccount('fine_name', 'short')).ok, 'username / password rules are checked before any request');
    const c = await U.O.createAccount('Tester_9', 'a fine password'); await settle();
    ok(c.ok && U.O.signedIn() && U.O.uid() && U.O.st.name === 'Tester_9', 'create account signs in and names the player: ' + c.msg + ' / ' + U.O.st.name);
    ok((await U.O.createAccount('tester_9', 'a fine password')).msg.includes('taken'), 'a taken username says so');
    await U.O.signOut(); ok(!U.O.signedIn(), 'signed out');
    ok(!(await U.O.signIn('Tester_9', 'wrong password')).ok && !U.O.signedIn(), 'a wrong password does not sign in');
    // a guest's Classic run waits on this device, then goes to submit-run once signed in
    hook = async (u, o) => { if (u.pathname === '/functions/v1/submit-run') sent.push(JSON.parse(o.body)); return null; };
    const run = { mode: 'classic', day: today(), seed: 'ABCDEFGH', competitive: true, rec: { inputs: ['*D3', 'A', 'A'], full: false } };
    ok(U.O.eligible(run) && U.O.boardOf(run) === 'classic' && U.O.submit(run, 77), 'a Classic run is eligible and queued while signed out');
    ok(U.O.statusText('classic').includes('Sign in'), 'the results line asks a guest to sign in: ' + U.O.statusText('classic'));
    ok(!U.O.eligible(Object.assign({}, run, { seeded: true })) && U.O.boardOf({ mode: 'zen' }) === null && U.O.boardOf({ mode: 'timetrial', timeLimit: 60 }) === 'timetrial-60' && U.O.boardOf({ mode: 'weekly', weekKey: '2026-W51' }) === 'weekly-2026-W51', 'board keys; chosen-course runs and unranked modes are not sent');
    const si = await U.O.signIn('TESTER_9', 'a fine password'); await settle(); await settle();
    ok(si.ok && sent.length === 1 && sent[0].mode === 'classic' && sent[0].seed === 'ABCDEFGH' && sent[0].clientScore === 77 && !('day' in sent[0]), 'signing in sends the waiting run to submit-run: ' + JSON.stringify(sent.map((x) => x.mode)));
    // an unranked Daily run (2.1) goes to submit-run with its day and the unranked flag, keyed 'u-<day>'; an unranked Classic run 'u-classic'
    sent.length = 0;
    const ud = { mode: 'daily', dailyKey: today(), unranked: true, competitive: true, rec: { inputs: ['*D3', 'A', 'A'], full: false } };
    const uc = Object.assign({}, run, { unranked: true });
    ok(U.O.boardOf(ud) === 'u-' + today() && U.O.boardOf(uc) === 'u-classic' && U.O.submit(ud, 5) && U.O.submit(uc, 6), 'unranked runs are queued under their own boards');
    for (let i = 0; i < 6 && sent.length < 2; i++) await settle();
    const sd = sent.find((x) => x.mode === 'daily'), sc = sent.find((x) => x.mode === 'classic');
    ok(sd && sd.unranked === true && sd.day === today() && sc && sc.unranked === true && !('day' in sc), 'both go to submit-run marked unranked (the Daily one with its day): ' + JSON.stringify(sent.map((x) => [x.mode, x.unranked, x.day])));
    ok(U.O.results['u-' + today()] && U.O.results['u-classic'] && U.O.label('u-' + today()) === "Today's Daily Challenge · Unranked", 'their answers are kept under the unranked boards: ' + JSON.stringify(Object.keys(U.O.results)));
    // the mock re-plays the three-step recording: a crash-free short run is still verified (or refused with a reason); either way the result is keyed by board
    ok(U.O.results.classic && ['sent', 'rejected'].includes(U.O.results.classic.status), 'the answer is kept under its board: ' + JSON.stringify(U.O.results.classic));
    // standing: rows from the board only; a guest's run "would place", with the points to the next row
    hook = async (u) => (u.pathname === '/rest/v1/mode_board' && /score=gt/.test(u.search) ? resp(200, [{ display_name: 'P51', score: 120 }]) : u.pathname === '/rest/v1/mode_board' ? resp(200, Array.from({ length: 12 }, (_, i) => ({ display_name: 'P' + (i + 1), score: 1000 - i * 50, dist: 1, time_s: 1 }))) : null);
    await U.O.signOut();
    const g = await U.O.standing('hardcore', 830, true);
    ok(g.top.length === 10 && g.would === 5 && g.next && g.next.name === 'P4' && g.next.gap === 21 && g.near.some((r) => r.run && r.score === 830) && !g.mine, 'a guest sees where the run would place and the points to the next player: ' + JSON.stringify({ would: g.would, next: g.next }));
    U.O.boards = {};
    const low = await U.O.standing('hardcore', 10, true);
    ok(low.would === 13 && low.next.name === 'P12', 'a score below every row places after them: ' + JSON.stringify({ would: low.would, next: low.next }));
    hook = null;
    // a signed-in player's verified bests come from my_scores (the same on every device)
    await U.O.signIn('Tester_9', 'a fine password'); await settle();
    const other = tab('http://localhost:8000/index.html?online=local');
    await other.O.signIn('tester_9', 'a fine password'); await settle(); await other.O.syncMine();
    ok(JSON.stringify(other.O.my) === JSON.stringify(U.O.my), 'two sign-ins of one account see the same verified scores: ' + JSON.stringify(other.O.my));
    // pass CQ: a name the server would refuse is refused first; the game-wide limit is told apart; an unknown name still
    // finds the player's own row; a guest's waiting run stays shown as waiting after signing in
    ok(/staff/.test((await U.O.createAccount('The_Admin', 'a fine password')).msg) && /staff/.test((await U.O.setName('Moderator')).msg), 'staff-like names are refused');
    // an account made before the name was reserved still signs in: the creation rules are not applied at sign-in (pass CR b-P2)
    { let sent = 0; hook = async (u) => (u.pathname === '/auth/v1/token' ? (sent++, resp(400, { error: 'invalid_grant' })) : null);
      const old = await U.O.signIn('Admin', 'pw'), dev = await U.O.signIn('TheTwinSagez', 'whatever it was'); hook = null;
      ok(sent === 2 && /Wrong username or password/.test(old.msg) && /Wrong/.test(dev.msg) && /Type your password/.test((await U.O.signIn('Admin', '')).msg) && /Adm1n|staff/.test((await U.O.createAccount('Adm1n', 'a fine password')).msg), 'a now-reserved username still reaches the server at sign-in: ' + JSON.stringify([sent, old.msg])); }
    hook = async (u) => (u.pathname === '/functions/v1/create-account' ? resp(429, { error: 'busy', message: 'x' }) : null);
    const busy = (await U.O.createAccount('Some_one', 'a fine password')).msg;
    hook = async (u) => (u.pathname === '/functions/v1/create-account' ? resp(429, { error: 'too many new accounts', message: 'x' }) : null);
    const net = (await U.O.createAccount('Some_one', 'a fine password')).msg;
    ok(/last hour/.test(busy) && /this network/.test(net), 'the two sign-up limits are told apart: ' + JSON.stringify([busy, net]));
    hook = async (u) => (u.pathname === '/rest/v1/mode_board' ? resp(200, Array.from({ length: 12 }, (_, i) => ({ display_name: 'P' + (i + 1), score: 1000 - i * 50, dist: 1, time_s: 1 }))) : null);
    const nm = U.O.st.name; U.O.st.name = ''; U.O.boards = {}; U.O.my = Object.assign({}, U.O.my, { hardcore: { score: 900, rank: 3 } });
    const un = await U.O.standing('hardcore', 10, true); U.O.st.name = nm;
    ok(un.top[2].me && un.mine && un.mine.rank === 3 && !un.near.some((r) => r.me && r.name !== 'P3'), 'with the name unknown the own row is still found: ' + JSON.stringify(un.near));
    // pass CS: the own row is the one holding the verified best, never just a row with the remembered name
    { const B = (rows) => { hook = async (u) => (u.pathname === '/rest/v1/mode_board' ? resp(200, rows.map(([n, s]) => ({ display_name: n, score: s, dist: 1, time_s: 1 }))) : u.pathname === '/rest/v1/rpc/my_scores' ? resp(500, {}) : null); U.O.boards = {}; };
      const keepMy = U.O.my, keepName = U.O.st.name; U.O.results = {}; U.O.myAt = Date.now();
      // another player took the name this account gave up on another device; this account's row is under its new name
      U.O.st.name = 'Ann'; B([['Zed', 900], ['Bob', 700], ['Ann', 500]]); U.O.my = { hardcore: { score: 900, rank: 1 } };
      const a = await U.O.standing('hardcore', 10, true);
      // the verified best is stale (improved on another device): no second row, and nobody else's row is marked
      B([['X', 1000], ['Ann', 900], ['Y', 800]]); U.O.my = { hardcore: { score: 700, rank: 3 } };
      const b = await U.O.standing('hardcore', 10, true);
      // no verified score on this board: a row with the remembered name is not this player's
      B([['Ann', 500], ['Bob', 300]]); U.O.my = {};
      const c = await U.O.standing('hardcore', 10, true);
      // a tie that cannot be told apart, name unknown: unmarked, and no made-up second row
      U.O.st.name = ''; B([['P1', 500], ['P2', 400], ['P3', 400], ['P4', 300]]); U.O.my = { hardcore: { score: 400, rank: 2 } };
      const d = await U.O.standing('hardcore', 10, true);
      // a run the server refused has no "would place"
      U.O.st.name = keepName; B([['P1', 500]]); U.O.my = {}; U.O.results = { hardcore: { status: 'rejected', run: 600 } };
      const e = await U.O.standing('hardcore', 600, true);
      U.O.results = {}; U.O.my = keepMy; hook = null; U.O.boards = {};
      ok(a.top[0].me && !a.top[2].me && a.mine.rank === 1 && a.mine.score === 900, 'a row that only has the old name is not marked; the verified row is: ' + JSON.stringify(a.top.map((r) => r.me)));
      ok(!b.top.some((r) => r.me) && b.mine.score === 700 && b.near.filter((r) => r.me).length <= 1, 'a stale verified best marks nobody else: ' + JSON.stringify(b.near));
      ok(!c.top.some((r) => r.me) && !c.mine, 'no verified score here: a same-named row is not "you": ' + JSON.stringify(c.mine));
      ok(!d.top.some((r) => r.me) && !d.near.some((r) => r.me) && d.mine.score === 400, 'an untellable tie is left unmarked with no second row: ' + JSON.stringify(d.near));
      ok(e.would === null, 'a refused run is not said to place: ' + JSON.stringify(e.would)); }
    // the display name is read again with the verified bests (renamed on another device), and the sign-in username is known
    { const before = U.O.st.name; U.O.st.name = 'Old Name'; await U.O.syncMine();
      const tok = U.O.st.session.access, b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
      U.O.st.session.access = b64({ alg: 'ES256' }) + '.' + b64({ sub: 'x', email: 'tester_9@players.prism-descent.invalid' }) + '.sig'; const ln = U.O.loginName();
      U.O.st.session.access = b64({ alg: 'ES256' }) + '.' + b64({ sub: 'x', email: 'someone@example.com' }) + '.sig'; const ln2 = U.O.loginName();
      U.O.st.session.access = tok;
      ok(U.O.st.name === before && ln === 'tester_9' && ln2 === '' && U.O.loginName() === '', 'syncMine refreshes the name; the sign-in username comes from the token: ' + JSON.stringify([U.O.st.name, before, ln, ln2, U.O.loginName()])); }
    ok((await U.O.setName(U.O.st.name)).ok, 'saving the unchanged name is fine');
    // pass CT b: the best this page knows is the higher of the server's answer to a run sent here and my_scores, also after
    // a later lower run; a refused run gets no row
    { const keepR = U.O.results, keepM = U.O.my, nm = U.O.st.name;
      U.O.my = { classic: { score: 100, rank: 5 } }; U.O.results = { classic: { status: 'below', run: 300, best: 900, rank: 1 } };
      const b1 = U.O.bestAt('classic'), rows = [{ name: nm, score: 900 }, { name: 'Zed', score: 100 }];
      ok(b1.score === 900 && U.O.mineAt(rows, 'classic') === 0, 'CT b-P3-1: a stale my_scores does not hide the best the server just confirmed: ' + JSON.stringify(b1));
      { const keepAt = U.O.myAt; U.O.results = { classic: { status: 'sent', run: 900, score: 900, best: 900, rank: 1, at: 1000 } };
        U.O.my = { classic: { score: 900, rank: 56 } }; U.O.myAt = 2000; const later = U.O.bestAt('classic').rank;
        U.O.myAt = 500; const earlier = U.O.bestAt('classic').rank; U.O.myAt = 2000; const line = U.O.statusText('classic');
        U.O.myAt = keepAt; U.O.results = { classic: { status: 'below', run: 300, best: 900, rank: 1 } };
        ok(later === 56 && earlier === 1 && /rank 56/.test(line), 'CU b-P2-2: at an equal best the later read gives the rank: ' + JSON.stringify([later, earlier, line])); }
      U.O.my = { classic: { score: 950, rank: 1 } };
      ok(U.O.bestAt('classic').score === 950, 'CT b-P3-1: a higher my_scores (another device) wins');
      U.O.my = {}; U.O.results = { classic: { status: 'rejected', run: 830, reason: 'x' } };
      const rj = await U.O.standing('classic', 830, false);
      ok(rj.would === null && rj.refused && !rj.near.length && !rj.next, 'CT b-P4-2: a refused run gets no row and no gap: ' + JSON.stringify(rj.near));
      U.O.results = keepR; U.O.my = keepM; }
    // a sync asked for while one is running is run again after it (CT b-P3-1)
    { let n = 0; const req = U.O.req; U.O.req = async function (m, path) { if (/my_scores/.test(path)) n++; return req.apply(this, arguments); };
      const p1 = U.O.syncMine(); U.O.syncMine(); await p1; await settle(); U.O.req = req;
      ok(n === 2, 'CT b-P3-1: a sync asked for during a sync follows it: ' + n); }
    // a rename made while the name is being re-read is not undone by the older answer (CT b-P3-2)
    { const old = U.O.st.name, req = U.O.req; let hold = null, release;
      U.O.req = async function (m, path) { const r = await req.apply(this, arguments); if (m === 'GET' && /profiles/.test(path) && !hold) { hold = new Promise((f) => { release = f; }); await hold; } return r; };
      const s1 = U.O.syncMine(); while (!hold) await new Promise((f) => setTimeout(f, 5));
      const rn = await U.O.setName('Renamed 9'); release(); await s1; await settle(); U.O.req = req;
      ok(rn.ok && U.O.st.name === 'Renamed 9', 'CT b-P3-2: the older name answer does not undo a rename: ' + U.O.st.name);
      ok(!(await U.O.setName('._-')).ok && /letter or digit/.test(U.O.checkUser('___', 'a fine password')), 'CT b-P4-5: a name needs a letter or digit');
      await U.O.setName(old); }
    hook = null;
    await U.O.signOut(); U.O.results = { classic: { status: 'queued', run: 5 }, hardcore: { status: 'below', run: 1 } };
    await U.O.signIn('Tester_9', 'a fine password');
    ok(U.O.results.classic && U.O.results.classic.status === 'queued' && !U.O.results.hardcore, 'a guest run waiting to be sent stays shown after signing in: ' + JSON.stringify(U.O.results));
    { const line = U.O.statusText('classic'); ok(U.O.results.classic && /sending|waiting to send/.test(line), 'CV b-P3-1: and its status line is still there once the results are looked at: ' + JSON.stringify(line)); }
    await settle();
    await U.O.deleteAccount(); hook = null; for (const t of tabs) t.listeners = {};
  }

  // pass CS b-P4-10: waiting guest runs keep under the size cap; the oldest goes first, never the newest
  { const G = tab('http://localhost:8000/index.html?online=local'); G.O.QUEUE_CHARS = 250;
    const mk = (mode, n) => ({ mode, day: today(), seed: 'ABCDEFGH', competitive: true, rec: { inputs: ['*D3'].concat(new Array(n).fill('A')), full: false } });
    G.O.submit(mk('classic', 100), 5); await new Promise((r) => setTimeout(r, 5)); G.O.submit(mk('hardcore', 100), 6); await new Promise((r) => setTimeout(r, 5)); G.O.submit(mk('rooftop', 100), 7);
    const left = G.O.st.queue.map((x) => x.board);
    ok(JSON.stringify(left) === JSON.stringify(['hardcore', 'rooftop']) && !G.O.results.classic && G.O.results.rooftop.status === 'queued', 'waiting runs are capped in size, oldest first: ' + JSON.stringify(left)); }

  // ---- 2.1.10: a waiting run is kept as long as the player was told, sent also after the device's clock was wrong, and
  // when it has to be given up the player hears why
  await (async () => {
  const dayAt = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const weekAt = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(12, 0, 0, 0); const t = new Date(d); t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7)); const j4 = new Date(t.getFullYear(), 0, 4); return `${t.getFullYear()}-W${String(1 + Math.round(((t - j4) / 864e5 - 3 + ((j4.getDay() + 6) % 7)) / 7)).padStart(2, '0')}`; };
  const DAY_MS = 864e5, session = { access: 'acc', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' };
  const waiting = (o) => Object.assign({ day: today(), gen: '1.9', sim: 'rev', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0 }, o);
  const start = (queue, opts, ses = session) => { quiet(); tabs.length = 0; mem.clear(); deliver = true; mem.set('prism-descent-online', JSON.stringify({ session: ses, name: 'x', pending: 0, queue })); return tab('file:///g/index.html?online=local', Object.assign({ sim: 'rev' }, opts)); };
  const page = () => { const P = { said: [], playing: false }; P.globals = { UI: { current: 'menu', toast: (m, t) => P.said.push([t, m]) }, Main: { state: 'menu', run: null, playing: () => P.playing, lastSummary: null } }; return P; };
  const told = () => new Promise((r) => setTimeout(r, 60)); // (timers run 400 times faster in these tabs)
  {
    // the send lock and a run's wait, both set while the clock was three days ahead: over, so the run goes out now
    let sent = 0; hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? (sent++, resp(200, { ok: true, score: 5, best: 5, rank: 1 })) : null);
    let C = start([waiting({ retryAt: Date.now() + 3 * DAY_MS })]); mem.set(C.O.LOCK, JSON.stringify({ id: 'another-page', until: Date.now() + 3 * DAY_MS }));
    await settle(); await C.O.flush(); await settle();
    ok(sent === 1 && !C.O.st.queue.length, '2.1.10: a lock and a wait that end three days from now do not hold a run back: ' + JSON.stringify([sent, C.O.st.queue]));
    // a real lock and a real wait still count
    sent = 0; C = start([waiting({ retryAt: Date.now() + 20 * 60e3 })]); await settle(); await C.O.flush(); await settle(); const w1 = sent;
    C = start([waiting()]); quiet(); C.O.busy = false; mem.set(C.O.LOCK, JSON.stringify({ id: 'another-page', until: Date.now() + 30e3 })); sent = 0; await C.O.flush(); await settle();
    ok(w1 === 0 && sent === 0 && C.O.st.queue.length === 1, 'a wait of 20 minutes and another tab\'s lock of 30 s are kept to: ' + JSON.stringify([w1, sent]));
    // two pages that hold the same run: the wait from the wrong clock is not taken over when their queues are merged
    C = start([waiting({ retryAt: Date.now() + 3 * DAY_MS, tries: 2 })], {}, null); C.O.st.queue[0].retryAt = 0; C.O.save();
    ok(C.O.st.queue[0].retryAt === 0 && C.O.st.queue[0].tries === 2, 'merged without the wrong wait: ' + JSON.stringify(C.O.st.queue[0]));
    hook = null;
  }
  {
    // a guest's runs: those on a free course wait as long as it takes, a Daily or Weekly run until its day or week is over
    const P = page(), old = (n, o) => waiting(Object.assign({ uid: '', day: dayAt(-n), at: Date.now() - n * DAY_MS }, o));
    const C = start([old(40, { board: 'classic', mode: 'classic', seed: 'ABCDEFGH', clientScore: 1 }), old(8, { board: 'u-timetrial-60', mode: 'timetrial', tt: 60, seed: 'ABCDEFGH', unranked: true, clientScore: 2 }),
      old(1, { clientScore: 3 }), old(2, { clientScore: 4 }), old(1, { board: 'weekly-' + weekAt(-1), mode: 'weekly', week: weekAt(-1), clientScore: 6 }), old(8, { board: 'weekly-' + weekAt(-8), mode: 'weekly', week: weekAt(-8), clientScore: 7 })],
    { globals: P.globals, timers: 'fast' }, null);
    await settle(); C.O.expire(); await told();
    ok(JSON.stringify(C.O.st.queue.map((x) => x.clientScore)) === '[1,2,3,6]', '2.1.10: a guest\'s Classic run waits longer than a week; Daily and Weekly runs until theirs is over: ' + JSON.stringify(C.O.st.queue.map((x) => [x.clientScore, x.day, x.board])));
    ok(!P.said.length, 'a guest was told how long a Daily or Weekly run waits: no notice: ' + JSON.stringify(P.said));
    // and it is sent, 40 days later, once somebody signs in
    let got = []; hook = async (u, o) => (/submit-/.test(u.pathname) ? (got.push(JSON.parse(o.body).clientScore), resp(200, { ok: true, score: 1, best: 1, rank: 1 })) : null);
    C.O.st.session = Object.assign({}, session); C.O.ownResults(); await C.O.flush(); await settle();
    ok(got.includes(1) && got.includes(2) && !C.O.st.queue.length, 'sent after signing in: ' + JSON.stringify(got)); hook = null;
  }
  {
    // given up: said once for all of them, with the reason, short, and not over a run in progress
    let P = page(), C = start([waiting({ day: dayAt(-3) })], { globals: P.globals, timers: 'fast' }); await settle(); await told();
    ok(!C.O.st.queue.length && P.said.length === 1 && P.said[0][1] === 'A waiting run could not be ranked: its day is over.', '2.1.10: a signed-in player\'s Daily run that waited too long: ' + JSON.stringify(P.said));
    P = page(); P.playing = true; C = start([waiting({ day: dayAt(-3) }), waiting({ day: dayAt(-4), at: 2 }), waiting({ day: dayAt(-4), at: 3, uid: 'someone-else' })], { globals: P.globals, timers: 'fast' }); await settle(); await told(); const during = P.said.length;
    P.playing = false; await told();
    ok(during === 0 && P.said.length === 1 && P.said[0][1] === '2 waiting runs could not be ranked: their day is over.', 'two at once, after the run in progress, and none for another account\'s run: ' + JSON.stringify([during, P.said]));
    // the server's refusals
    const refuse = async (answer, q) => { P = page(); hook = async (u) => (/submit-/.test(u.pathname) ? answer : null); C = start(q || [waiting({ version: '1.0.0', sim: 'old' })], { globals: P.globals, timers: 'fast' }); await settle(); await C.O.flush(); await settle(); await told(); return P.said.map((x) => x[1]).join(' | '); };
    const upd = resp(409, { error: 'update', message: 'm', version: '9.0.0' });
    let s = await refuse(upd); ok(s === 'A waiting run could not be ranked: it is from an older version of the game.' && !C.O.st.queue.length, 'an older version\'s run the server does not take: ' + s);
    s = await refuse(resp(422, { error: 'week closed' }), [waiting({ board: 'weekly-' + weekAt(0), mode: 'weekly', week: weekAt(0) })]); ok(s === 'A waiting run could not be ranked: its week is over.', 'a Weekly run answered "week closed": ' + s);
    s = await refuse(resp(422, { error: 'bad inputs' })); ok(s === 'A waiting run could not be ranked: the server did not accept it.', 'any other refusal: ' + s);
    s = await refuse(resp(200, { ok: true, score: 5, best: 5, rank: 1 })); ok(s === '', 'a run that was ranked needs no notice: ' + s);
    // the run on the results screen: the screen says it itself
    P = page(); Object.assign(P.globals.UI, { current: 'results' }); Object.assign(P.globals.Main, { run: { mode: 'daily', dailyKey: today() }, lastSummary: { score: 5 } }); hook = async (u) => (/submit-/.test(u.pathname) ? resp(422, { error: 'bad inputs' }) : null);
    C = start([waiting()], { globals: P.globals, timers: 'fast' }); await settle(); await C.O.flush(); await settle(); await told();
    ok(!C.O.st.queue.length && !P.said.length && /did not accept/.test(C.O.statusText(today())), 'the run on the results screen: no second notice: ' + JSON.stringify([P.said, C.O.statusText(today())]));
    hook = null; for (const t of tabs) t.listeners = {};
  }
  {
    // two tabs that store within the same few milliseconds: the later write is made without the other tab's newest run. It
    // is put back, unless it has been taken out of the list; and what this tab took out does not come back that way
    const KEY = 'prism-descent-online', older = (C, queue, more) => { mem.set(KEY, JSON.stringify(Object.assign({ session, name: 'x', pending: 0, queue }, more))); for (const f of C.listeners.storage || []) f({ key: KEY }); };
    const scores = (C) => JSON.stringify([C.O.st.queue.map((x) => x.clientScore), JSON.parse(mem.get(KEY)).queue.map((x) => x.clientScore)]);
    hook = async (u) => (/submit-/.test(u.pathname) ? resp(503, 'busy') : null); let C = start([waiting()]); await settle(); C.O.submit(run(), 9); await settle(); const s0 = scores(C);
    older(C, [waiting()]); const s1 = scores(C); ok(s0 === '[[9],[9]]' && s1 === '[[9],[9]]', '2.1.10: the newest run, gone from the other tab\'s copy: ' + JSON.stringify([s0, s1]));
    const e = C.O.st.queue[0]; older(C, [], { done: [C.O.qid(e)] }); ok(scores(C) === '[[],[]]', '2.1.10: sent by the other tab, it is not put back: ' + scores(C));
    C = start([]); await settle(); C.O.submit(run(), 9); await settle(); C.O._just.t -= 5000; older(C, []); ok(scores(C) === '[[],[]]', 'nor when it was queued a while ago (a release without that record sent it): ' + scores(C));
    C = start([]); await settle(); C.O.submit(run(), 9); await settle(); older(C, [waiting({ clientScore: 12, at: 7 })]); ok(scores(C) === '[[12],[12]]', 'a better one of the same board stays: ' + scores(C));
    let sent = 0; hook = async (u) => (/submit-/.test(u.pathname) ? (sent++, resp(200, { ok: true, score: 9, best: 9, rank: 1 })) : null); C = start([]); await settle(); C.O.submit(run(), 9); const q = JSON.parse(mem.get(KEY)).queue; await settle();
    ok(sent === 1 && q.length === 1 && !C.O.st.queue.length, 'sent: ' + JSON.stringify([sent, q.length])); older(C, q); C.O.save(); await C.O.flush(); await settle(); ok(sent === 1 && scores(C) === '[[],[]]', '2.1.10: a run this tab has sent does not come back from an older copy: ' + JSON.stringify([sent, scores(C)]));
    // a crashed run is held for the online board while its page is hidden; someone else signs in in another tab; the run goes on:
    // the line of the results screen that comes back is not the other player's
    hook = async (u) => (/submit-/.test(u.pathname) ? resp(503, 'busy') : null); const line = { status: 'sent', run: 50000, score: 50000, best: 50000, rank: 1 };
    C = start([]); await settle(); C.O.results = { [today()]: line }; let h = C.O.hold(run(), 60000); C.O.release(h); ok(C.O.results[today()] === line && !C.O.st.queue.length, 'the same player: the line is back: ' + JSON.stringify(C.O.results));
    h = C.O.hold(run(), 60000); mem.set(KEY, JSON.stringify({ session: Object.assign({}, session, { access: 'acc2', refresh: 'ref2', uid: 'u2', sid: 's2' }), name: 'ben', pending: 0, queue: JSON.parse(mem.get(KEY)).queue })); for (const f of C.listeners.storage) f({ key: KEY }); C.O.release(h);
    C.O.submit(run(), 1012); ok((C.O.results[today()] || {}).status === 'queued' && C.O.st.queue.some((x) => x.uid === 'u2' && x.clientScore === 1012), '2.1.10: another player\'s best does not keep this one\'s run back: ' + JSON.stringify([C.O.results, C.O.st.queue.map((x) => [x.uid, x.clientScore])]));
    // hidden and closed at once: the held run is taken out and ends for good within the same millisecond. The final one was
    // mistaken for the one taken out, and never sent (third review of 2.1.10)
    { await settle(); C = start([]); await settle(); const real = Date.now, T = real(); let a; Date.now = () => T; try { C.O.release(C.O.hold(run(), 900)); C.O.submit(run(), 900); a = scores(C); } finally { Date.now = real; }
      ok(a === '[[900],[900]]', '2.1.10: a run that ends in the millisecond it was released waits to be sent: ' + a); }
    // the same score on another board in the same millisecond is another run; and what a held run had replaced comes back once
    { await settle(); C = start([]); await settle(); const real = Date.now, T = real(); let a; Date.now = () => T; try { C.O.submit({ mode: 'classic', day: today(), seed: 'ABCDEFGH', competitive: true, rec: { inputs: ['*D3', 'A', 'A'], full: false } }, 900); const n = C.O.st.queue.length; C.O.release(C.O.hold(run(), 900)); a = [n, C.O.st.queue.map((x) => x.board || 'daily')]; } finally { Date.now = real; }
      ok(JSON.stringify(a) === '[1,["classic"]]', '2.1.10: a run of another board is taken out with the held one: ' + JSON.stringify(a));
      await settle(); C = start([waiting({ clientScore: 500, inputs: '*D3AB' })]); await settle(); const h = C.O.hold(run(), 900), held = scores(C); C.O.release(h); C.O.release(h); ok(held === '[[500,900],[500,900]]' && scores(C) === '[[500],[500]]', 'a held run stands beside the one that waits, and taken out twice leaves it there: ' + JSON.stringify([held, scores(C)])); }
    // two pages wait with a crashed run of one board each, and the lesser one ends for good. It waits to be sent: the better
    // one is only held, and may go on to end lower, or under another account (that run was never sent, up to 2.1.10)
    { await settle(); C = start([]); await settle(); const h = C.O.hold(run(), 2598); C.O.submit(run(), 1686); const both = scores(C), st = C.O.results[today()].status; C.O.release(h);
      ok(both === '[[2598,1686],[2598,1686]]' && st === 'queued' && scores(C) === '[[1686],[1686]]', 'a run that has ended waits beside a better one that is only held: ' + JSON.stringify([both, st, scores(C)]));
      C.O.hold(run(), 900); C.O.submit(run(), 2000); ok(scores(C) === '[[2000],[2000]]', 'a better one takes the place of both: ' + scores(C)); const none = C.O.hold(run(), 1999); ok(none === null && scores(C) === '[[2000],[2000]]', 'nothing is held that is no better than a waiting one: ' + JSON.stringify([none, scores(C)])); }
    // a held run beside a run that has ended: what is told of the one, and the wait after a failed send, are not the held one's
    { await settle(); C = start([]); await settle(); C.O.hold(run(), 900); C.O.submit(run(), 500); await settle(); const line = (C.O.results[today()] || {}).status, e = C.O.st.queue.find((x) => x.clientScore === 500); older(C, C.O.st.queue.filter((x) => x !== e), { done: [C.O.qid(e)] });
      ok(line === 'queued' && !C.O.results[today()] && scores(C) === '[[900],[900]]', 'sent by the other tab, the run that has ended waits here no longer: ' + JSON.stringify([line, C.O.results, scores(C)]));
      const was = hook; let n = 0; hook = async (u) => { if (!/submit-/.test(u.pathname)) return null; if (++n === 1) { await new Promise((f) => setTimeout(f, 5)); C.O.submit(run(), 600); } return resp(503, 'busy'); };
      C = start([]); await settle(); const h = C.O.hold(run(), 900), until = h.retryAt; C.O.submit(run(), 500); await new Promise((f) => setTimeout(f, 40)); await settle(); hook = was; const w = Object.fromEntries(C.O.st.queue.map((x) => [x.clientScore, x.retryAt]));
      ok(n === 1 && w[900] === until && w[600] > Date.now() && Object.keys(w).length === 2, 'the wait after a failed send goes to the run that took the place of the sent one: ' + JSON.stringify([n, until, w])); }
    // another page has booked the held run, and this one ends with it: it goes out now, not after the two minutes, and is not
    // called worse than itself
    for (const one of [true, false]) { await settle(); C = start([]); await settle(); const real = Date.now, T = real(); let held; Date.now = one ? () => T : real; try { C.O.hold(run(), 900); held = C.O.st.queue[0].retryAt > real() + 100e3; if (!one) await new Promise((f) => setTimeout(f, 5)); C.O.submit(run(), 900); } finally { Date.now = real; } // (within one millisecond, and later)
    ok(held && scores(C) === '[[900],[900]]' && !(C.O.st.queue[0].retryAt > Date.now() + 60e3) && C.O.results[today()].status === 'queued', '2.1.10: a held run booked by another page: ' + JSON.stringify([one, held, scores(C), C.O.st.queue.map((x) => x.retryAt - Date.now()), C.O.results])); }
    // two tabs have each queued a run of one board: a third is measured against the better of them, wherever it stands in the list
    await settle(); C = start([waiting({ clientScore: 50, at: 3 }), waiting({ clientScore: 700, at: 4, inputs: '*D3AB' })]); await settle(); C.O.submit(run(), 300);
    ok(C.O.st.queue.some((x) => x.clientScore === 700) && C.O.results[today()].status === 'kept', '2.1.10: the better of two waiting runs is not replaced: ' + JSON.stringify([scores(C), C.O.results]));
    // an earlier run of the board is answered while the page is hidden: that answer stays when the held run goes on
    await settle(); C = start([]); await settle(); C.O.results = { [today()]: { status: 'queued', run: 5 } }; h = C.O.hold(run(), 900); const news = { status: 'sent', run: 5, score: 5, best: 5, rank: 3 }; C.O.results[today()] = news; C.O.release(h);
    ok(C.O.results[today()] === news, '2.1.10: a newer answer about the board is not put back: ' + JSON.stringify(C.O.results));
    // another page has queued a run this one has not heard of (it was asleep): it stays when the run held here goes on
    hook = async (u) => (/submit-/.test(u.pathname) ? resp(503, 'busy') : null); await settle(); C = start([]); await settle();
    { const d = JSON.parse(mem.get(KEY)); d.queue.push(waiting({ board: 'hardcore', mode: 'hardcore', seed: 'ABCDEFGH', clientScore: 2741, at: 9 })); mem.set(KEY, JSON.stringify(d)); C.O.release(C.O.hold(run(), 900)); ok(scores(C) === '[[2741],[2741]]', '2.1.10: another page\'s waiting run is not taken out with the held one: ' + scores(C)); }
    // a better run of the board is queued in the very millisecond of the one that is being sent: the answer takes only that one out
    { let posts = []; hook = async (u, o) => { if (!/submit-/.test(u.pathname)) return null; const x = JSON.parse(o.body); posts.push(x.clientScore); await new Promise((f) => setTimeout(f, 20)); return resp(200, { ok: true, score: x.clientScore, best: x.clientScore, rank: 1 }); };
      await settle(); C = start([]); await settle(); const real = Date.now, T = real(); Date.now = () => T; try { C.O.submit(run(), 900); C.O.submit(run(), 950); } finally { Date.now = real; } for (let i = 0; i < 40 && posts.length < 2; i++) await settle(); await settle();
      ok(JSON.stringify(posts) === '[900,950]' && scores(C) === '[[],[]]', '2.1.10: two runs of one board queued in the same millisecond are both sent: ' + JSON.stringify([posts, scores(C)])); }
    hook = null; for (const t of tabs) t.listeners = {};
  }
  })();
  finished = true;
  console.log(`onlineclient: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
