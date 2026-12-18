'use strict';
// Online client races between tabs (regression pass CK, reviewer B): the game's own src/online.js in Node against the
// mock backend, several tabs sharing one storage. Each case reproduced a defect of 1.15.2 and fails on it:
//   P2-1  a token refresh that answers after another tab signed in to another account wrote the first account's tokens
//         over the second sign-in, so the second account's runs were sent as the first
//   P2-2  "Delete online account" while the account was not yet known could delete another tab's account
//   P3    a tab that had not yet seen another tab's newly queued run erased it with its next save
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const { createMock } = require(path.join(ROOT, 'server', 'mock'));
const code = ['util.js', 'online.js'].map((f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n;\n') + '\n;globalThis.__x = { Online, Store, VERSION };';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const resp = (status, body) => ({ status, text: async () => JSON.stringify(body) });
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 0)); };
const day = (k = 0) => { const d = new Date(); d.setDate(d.getDate() + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const run = () => ({ mode: 'daily', dailyKey: day(), rec: { inputs: ['*D3', 'AA', 'AA'], full: false }, debugUsed: false });

// one world: a mock server, a shared storage and tabs
function world(mockOpts) {
  const W = { M: createMock(mockOpts || {}), mem: new Map(), tabs: [], deliver: true, hook: null, sent: [] };
  W.fetch = async (url, o) => {
    const u = new URL(url), h = {}; for (const [k, v] of Object.entries(o.headers || {})) h[k.toLowerCase()] = v;
    if (W.hook) { const x = await W.hook(u, o, h); if (x) return x; }
    const r = W.M.handle(o.method, u.pathname + u.search, h, o.body || '');
    if (u.pathname === '/functions/v1/submit-daily' && h.authorization) { const t = W.M.db.tokens.get(h.authorization.slice(7)); const usr = t && W.M.db.users.get(t.uid); W.sent.push({ score: JSON.parse(o.body).clientScore, as: usr && usr.email }); }
    return { status: r.status, text: async () => r.body || '' };
  };
  W.storage = (self) => ({ getItem: (k) => (W.mem.has(k) ? W.mem.get(k) : null), removeItem: (k) => W.mem.delete(k),
    setItem: (k, v) => { W.mem.set(k, String(v)); if (W.deliver) for (const t of W.tabs) if (t !== self) for (const f of t.listeners.storage || []) f({ key: k }); } });
  W.tab = (href) => {
    const u = new URL(href), t = { listeners: {} };
    const win = { addEventListener: (n, f) => { (t.listeners[n] = t.listeners[n] || []).push(f); } };
    const loc = { href: u.href, protocol: u.protocol, hostname: u.hostname, pathname: u.pathname, search: u.search, hash: u.hash };
    const ctx = { console: { log() {}, warn() {}, error: console.error }, Math, JSON, Date, setTimeout: () => 0, clearTimeout, URL, URLSearchParams, AbortController, TextEncoder, TextDecoder,
      location: loc, window: win, localStorage: W.storage(t), history: { replaceState: () => { loc.hash = ''; } }, fetch: W.fetch, COURSE_GEN: '1.9', navigator: {}, document: { addEventListener() {} } };
    vm.createContext(ctx); vm.runInContext(code, ctx); t.O = ctx.__x.Online; W.tabs.push(t); t.on = t.O.init(loc.search); return t;
  };
  W.link = () => W.M.mail[W.M.mail.length - 1].link.replace(/^file:\/\/\/game\/index\.html/, 'file:///g/index.html');
  W.stored = () => JSON.parse(W.mem.get('prism-descent-online'));
  W.email = (tok) => { const t = W.M.db.tokens.get(tok); const usr = t && W.M.db.users.get(t.uid); return usr && usr.email; };
  return W;
}

(async () => {
  // P2-1: tab 1 (A) refreshes its token; while the answer is out, tab 2 signs in as B (its look-up slow) and plays
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    const heldR = [], heldU = []; let holdRefresh = false, bTok = null;
    W.hook = async (u, o, h) => {
      if (u.pathname === '/auth/v1/token' && holdRefresh) await new Promise((r) => heldR.push(r));
      if (u.pathname === '/auth/v1/user' && bTok && h.authorization === 'Bearer ' + bTok) await new Promise((r) => heldU.push(r));
      return null;
    };
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    const uidA = T1.O.uid();
    T1.O.st.session.exp = Date.now() + 10e3; T1.O.save();
    T1.O.st.queue.push({ day: day(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 100, at: 1, uid: uidA, fails: 0 }); T1.O.save();
    holdRefresh = true; const f = T1.O.flush(); await settle();
    await T0.O.requestLink('b@example.com'); const link = W.link(); bTok = /access_token=([^&]+)/.exec(link)[1];
    const T2 = W.tab(link); await settle();
    T2.O.submit(run(), 777); await settle();
    holdRefresh = false; while (heldR.length) heldR.shift()(); await f; await settle();
    const s = W.stored().session;
    ok(s && s.access === bTok, 'CK P2-1: B\'s sign-in is kept after A\'s refresh answers: ' + (s && W.email(s.access)));
    bTok = null; while (heldU.length) heldU.shift()(); await settle();
    T2.O.submit(run(), 888); await settle();
    const s2 = W.stored().session;
    ok(W.email(s2.access) === 'b@example.com' && W.M.db.users.get(s2.uid).email === 'b@example.com', 'CK P2-1: the stored session\'s token and account agree (B)');
    ok(W.sent.length > 0 && W.sent.every((x) => (x.score === 100 ? x.as === 'a@example.com' : x.as === 'b@example.com')), 'CK P2-1: every run is sent as the account that played it: ' + JSON.stringify(W.sent));
  }
  // P2-2: tab 1 signed in as A, its account look-up failing; tab 2 signs in as B (tab 1 misses the event); tab 1 deletes
  for (const known of [false, true]) {
    const W = world();
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com');
    if (!known) W.hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(503, {}) : null);
    const T1 = W.tab(W.link()); await settle(); W.hook = null;
    W.deliver = false;
    await T0.O.requestLink('b@example.com'); T1.O.st.pending = T0.O.st.pending;
    const T2 = W.tab(W.link()); await settle();
    const uidB = T2.O.uid();
    T1.O.st.session.exp = Date.now() - 1; // its token is due for a refresh, which finds B's sign-in stored
    const r = await T1.O.deleteAccount(); await settle();
    ok(r.ok === false && W.M.db.users.has(uidB), `CK P2-2 (A's account ${known ? 'known' : 'not yet known'}): B's account is not deleted: ` + JSON.stringify(r));
  }
  // P3: B queues a run; A has not seen it yet and saves (a flush): the run stays
  {
    const W = world();
    W.hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(200, { id: 'u1' }) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'x' }]) : u.pathname === '/functions/v1/submit-daily' ? Promise.reject(new TypeError('Failed to fetch')) : null);
    W.mem.set('prism-descent-online', JSON.stringify({ session: { access: 'tok', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0,
      queue: [{ day: day(-1), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 5, at: 1, uid: 'u1', fails: 0, retryAt: Date.now() + 600e3 }] }));
    const A = W.tab('http://localhost:8000/?online=local'), B = W.tab('http://localhost:8000/?online=local'); await settle();
    W.deliver = false;
    B.O.submit(run(), 4321); await settle();
    W.deliver = true;
    await A.O.flush(); await settle();
    const q = W.stored().queue.map((x) => x.clientScore).sort((a, b) => a - b);
    ok(q.join() === '5,4321' && B.O.st.queue.length === 2, 'CK P3: a run another tab queued survives this tab\'s save: ' + q);
    // and a run this tab sent is not brought back by another tab's stale copy
    W.deliver = false; A.O.st.queue = A.O.st.queue.filter((x) => x.clientScore !== 5); A.O.save();
    B.O.save(); // B still holds the run A removed
    ok(!W.stored().queue.some((x) => x.clientScore === 5) && W.stored().queue.some((x) => x.clientScore === 4321), 'CK P3: a run removed by another tab is not written back: ' + W.stored().queue.map((x) => x.clientScore));
  }
  console.log(`onlinerace: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
