// The online client (src/online.js) in Node against the mock backend (server/mock.js): two "tabs" share one fake
// localStorage, as two browser tabs of the game would. Covers the pass BV fixes: ?online=local only on a local page
// (BV1), a second tab never erases a sign-in (BV2), queued runs stay with their account (BV3), a run the server keeps
// failing on is given up (BV6), sign-in links only from this device and fixed error text (BV8).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createMock } = require('../server/mock');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const SRC = path.join(__dirname, '..', 'src');
const code = ['util.js', 'online.js'].map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n') + '\n;globalThis.__x = { Online, Store, VERSION };';

const M = createMock({});
let failSubmits = 0, submits = [];
const fetchMock = async (url, o) => {
  const u = new URL(url); if (u.origin !== 'http://localhost:8787') throw new Error('unexpected host ' + u.origin);
  const h = {}; for (const [k, v] of Object.entries(o.headers || {})) h[k.toLowerCase()] = v;
  if (u.pathname === '/functions/v1/submit-daily') {
    submits.push({ auth: h.authorization, body: JSON.parse(o.body) });
    if (failSubmits > 0) { failSubmits--; return { status: 503, text: async () => '{"error":"busy"}' }; }
  }
  const r = M.handle(o.method, u.pathname + u.search, h, o.body || '');
  return { status: r.status, text: async () => r.body || '' };
};

// one shared localStorage; setItem fires 'storage' in the other tabs (as browsers do) unless events are held back
const mem = new Map(), tabs = [];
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
  const ctx = { console: { log() {}, warn() {}, error: console.error }, Math, JSON, Date, setTimeout: opts.timers ? setTimeout : () => 0, clearTimeout,
    URL, URLSearchParams, AbortController, TextEncoder, TextDecoder, location: loc, window: win, localStorage: storage(t),
    history: { replaceState: (s, x, url) => { loc.hash = ''; loc.href = String(url); } }, fetch: fetchMock,
    COURSE_GEN: '1.9', navigator: {}, document: { addEventListener() {} } };
  vm.createContext(ctx); vm.runInContext(code, ctx, { filename: 'client.js' });
  t.O = ctx.__x.Online; t.loc = loc; tabs.push(t);
  t.on = t.O.init(loc.search);
  return t;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 20; i++) await tick(); };
const lastLink = () => M.mail[M.mail.length - 1].link.replace(/^file:\/\/\/game\/index\.html/, 'file:///g/index.html');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const run = (day = today()) => ({ mode: 'daily', dailyKey: day, rec: { inputs: ['*D3', 'AA', 'AA'], full: false }, debugUsed: false });

(async () => {
  // BV1: the test switch is honoured only on a local page
  const web = tab('https://example.github.io/prism-descent/?online=local');
  ok(!web.on && !web.O.enabled(), '?online=local is ignored on the published site');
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
  for (let i = 0; i < 2 && C.O.st.queue.length; i++) { await C.O.flush(); await settle(); }
  ok(submits.length === 3 && C.O.st.queue.length === 1 && C.O.st.queue[0].fails === 3, 'three server errors: still queued: ' + JSON.stringify([submits.length, C.O.st.queue.map((x) => x.fails)]));
  failSubmits = 100; await C.O.flush(); await settle();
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

  console.log(`onlineclient: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
