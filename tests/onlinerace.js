'use strict';
// Online client races between tabs (regression pass CK, reviewer B): the game's own src/online.js in Node against the
// mock backend, several tabs sharing one storage. Each case reproduced a defect of 1.15.2 and fails on it:
//   P2-1  a token refresh that answers after another tab signed in to another account wrote the first account's tokens
//         over the second sign-in, so the second account's runs were sent as the first
//   P2-2  "Delete online account" while the account was not yet known could delete another tab's account
//   P3    a tab that had not yet seen another tab's newly queued run erased it with its next save
// and pass CL, reviewer B (each fails on 1.15.3):
//   P2    a tab whose storage event had not arrived yet saved its in-memory sign-in over another tab's newer one (after a
//         refresh, an account look-up or a deletion), so the newer account's runs were sent as the older one
//   P3    a run queued before the account was known stayed unsent forever once the player signed in again
//   P4    merging a run both tabs hold kept a stale copy's retry counters
// and pass CM, reviewer B (each fails on 1.15.4):
//   P3-1  a stale copy of the same sign-in (same sid) saved over another tab's refreshed tokens: signed out at the next refresh
//   P3-2  a run that could not be stored (storage full) counted as removed by another tab at the next save, and vanished
//   P3-3  a run played before the account was known was sent as the next player to sign in, even after a sign-out
// and pass CN, reviewer B (each fails on 1.15.5):
//   P3    a run that could not be stored (storage full) was erased by another tab's write (its storage event reloads)
//   P3    a run played before the account was known was sent as the next player after the server refused the sign-in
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
    setItem: (k, v) => { if (W.full && W.full(k, String(v))) throw new Error('QuotaExceededError'); W.mem.set(k, String(v)); if (W.deliver) for (const t of W.tabs) if (t !== self) for (const f of t.listeners.storage || []) f({ key: k }); } });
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
  // CL P2: T1 (A) finishes a refresh or an account look-up after T2 signed in as B, before T1 saw the storage event
  for (const mode of ['refresh', 'whoami']) {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    const held = []; let hold = false;
    W.hook = async (u) => { if (hold && (mode === 'refresh' ? u.pathname === '/auth/v1/token' : u.pathname === '/rest/v1/profiles')) await new Promise((r) => held.push(r)); return null; };
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com');
    let T1;
    if (mode === 'refresh') {
      T1 = W.tab(W.link()); await settle(); T1.O.st.session.exp = Date.now() + 10e3; T1.O.save();
      T1.O.st.queue.push({ day: day(), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 100, at: 1, uid: T1.O.uid(), fails: 0 }); T1.O.save();
      hold = true; T1.O.flush(); await settle();
    } else { hold = true; T1 = W.tab(W.link()); await settle(); }
    W.deliver = false;
    hold = false; await T0.O.requestLink('b@example.com'); T1.O.st.pending = T0.O.st.pending; hold = true;
    const T2 = W.tab(W.link()); hold = false; await settle();
    while (held.length) held.shift()(); await settle();
    ok(W.email(W.stored().session.access) === 'b@example.com', `CL P2 (${mode}): B's newer sign-in stays stored after A's tab answers late`);
    W.deliver = true; T2.O.submit(run(), 999); await settle(); T2.O.submit(run(), 1234); await settle();
    const bs = W.sent.filter((x) => x.score !== 100);
    ok(bs.length > 0 && bs.every((x) => x.as === 'b@example.com'), `CL P2 (${mode}): B's runs are sent as B: ` + JSON.stringify(W.sent));
  }
  // CL P2 (deletion): T1 deletes A while T2's sign-in as B has not reached it; B stays signed in
  {
    const W = world();
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    W.deliver = false;
    await T0.O.requestLink('b@example.com'); T1.O.st.pending = T0.O.st.pending;
    const T2 = W.tab(W.link()); await settle();
    await T1.O.deleteAccount(); await settle();
    const st = W.stored().session;
    ok(st && W.email(st.access) === 'b@example.com', 'CL P2 (deletion): another tab\'s newer sign-in is not signed out: ' + (st && W.email(st.access)));
  }
  // CL P3: a run queued while the account look-up failed is sent once the player signs in again
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    let down = true;
    W.hook = async (u) => (down && u.pathname === '/auth/v1/user' ? resp(503, {}) : null);
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    T1.O.submit(run(), 500); await settle();
    const sidOnly = W.stored().queue.some((x) => x.clientScore === 500 && !x.uid && x.sid);
    down = false;
    await T0.O.requestLink('a@example.com'); const T2 = W.tab(W.link()); await settle(); await settle();
    for (const t of [T1, T2]) await t.O.flush(); await settle();
    ok(sidOnly && W.sent.some((x) => x.score === 500 && x.as === 'a@example.com') && !W.stored().queue.some((x) => x.clientScore === 500), 'CL P3: the stranded run is sent after signing in again: ' + JSON.stringify(W.sent));
  }
  // CL P4: a stale copy of a run does not bring back older retry counters
  {
    const W = world();
    W.hook = async (u) => (u.pathname === '/auth/v1/user' ? resp(200, { id: 'u1' }) : u.pathname === '/rest/v1/profiles' ? resp(200, [{ display_name: 'x' }]) : null);
    const R = { day: day(-1), gen: '1.9', version: 'v', inputs: '*D3AA', clientScore: 200, at: 7, uid: 'u1', fails: 0 };
    W.mem.set('prism-descent-online', JSON.stringify({ session: { access: 'tok', refresh: 'ref', exp: Date.now() + 3e6, uid: 'u1', sid: 's1' }, name: 'x', pending: 0, queue: [R] }));
    const A = W.tab('http://localhost:8000/?online=local'), B = W.tab('http://localhost:8000/?online=local'); await settle();
    W.deliver = false;
    const ra = A.O.st.queue.find((x) => x.clientScore === 200); ra.fails = 3; ra.retryAt = Date.now() + 900e3; A.O.save();
    B.O.save(); // B's copy still says fails 0
    const q = W.stored().queue.find((x) => x.clientScore === 200);
    ok(q && q.fails === 3 && q.retryAt >= ra.retryAt, 'CL P4: the merged run keeps the newer retry counters: ' + JSON.stringify(q));
  }
  // CM P3-1: T2 refreshes the shared sign-in while T1's account look-up is out; T1's look-up must not write the used tokens back
  {
    const W = world();
    const held = []; let hold = false;
    W.hook = async (u) => { if (hold && u.pathname === '/rest/v1/profiles') await new Promise((r) => held.push(r)); return null; };
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com');
    hold = true; const T1 = W.tab(W.link()); await settle();
    const T2 = W.tab('file:///g/index.html?online=local'); await settle();
    W.deliver = false;
    T2.O.st.session.exp = Date.now() + 10e3; await T2.O.refresh();
    const fresh = W.stored().session.refresh;
    hold = false; while (held.length) held.shift()(); await settle();
    const st = W.stored().session;
    ok(st && st.refresh === fresh && W.M.db.refresh.has(st.refresh) && T1.O.uid() !== '', 'CM P3-1: another tab\'s refreshed tokens stay stored after this tab\'s account look-up: ' + JSON.stringify({ same: st && st.refresh === fresh, uid: st && st.uid }));
    W.deliver = true; T1.O.load(); T1.O.st.session.exp = Date.now() - 1;
    await T1.O.authed('GET', '/auth/v1/user'); await settle();
    ok(!!W.stored().session && T1.O.signedIn(), 'CM P3-1: the sign-in survives the next refresh');
  }
  // CM P3-2: storage full when a run is queued: it stays in this tab and is not dropped by the next save
  {
    const W = world();
    W.hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? Promise.reject(new TypeError('Failed to fetch')) : null);
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    W.full = (k, v) => k === 'prism-descent-online' && v.includes('4242');
    T1.O.submit(run(), 4242); await settle(); T1.O.save(); T1.O.save(); await settle();
    const inMem = T1.O.st.queue.some((x) => x.clientScore === 4242);
    W.full = null; T1.O.save();
    ok(inMem && W.stored().queue.some((x) => x.clientScore === 4242), 'CM P3-2: a run that could not be stored is kept and stored once there is room: ' + JSON.stringify(T1.O.st.queue.map((x) => x.clientScore)));
  }
  // CM P3-3: A plays before the account is known and signs out; B signs in on the same device: A's run is not sent as B
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    let down = true; W.hook = async (u) => (down && u.pathname === '/auth/v1/user' ? resp(503, {}) : null);
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    T1.O.submit(run(), 555); await settle();
    await T1.O.signOut(); await settle();
    down = false;
    await T0.O.requestLink('b@example.com'); const T2 = W.tab(W.link()); await settle(); await T2.O.flush(); await settle();
    ok(!W.sent.some((x) => x.score === 555 && x.as === 'b@example.com'), 'CM P3-3: a signed-out player\'s unconfirmed run is not sent as the next player: ' + JSON.stringify(W.sent));
    // with the account known at sign-out, the run stays that account's (sent when it signs in again), never B's
    const W2 = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    const U0 = W2.tab('file:///g/index.html?online=local');
    await U0.O.requestLink('a@example.com'); let down2 = true; W2.hook = async (u) => (down2 && u.pathname === '/auth/v1/user' ? resp(503, {}) : null);
    const U1 = W2.tab(W2.link()); await settle();
    U1.O.submit(run(), 556); await settle();
    U1.O.st.session.uid = [...W2.M.db.users.values()].find((x) => x.email === 'a@example.com').id; // the look-up answered just before the sign-out
    await U1.O.signOut(); await settle();
    const q = W2.stored().queue.find((x) => x.clientScore === 556);
    ok(!!q && !!q.uid && !!W2.M.db.users.get(q.uid) && W2.M.db.users.get(q.uid).email === 'a@example.com', 'CM P3-3: with the account known at sign-out, the run stays that account\'s: ' + JSON.stringify(q && { uid: q.uid }));
  }
  // CN P3: storage full in T1; T2 writes (same sign-in): T1's reload on the storage event keeps its unstored run
  {
    const W = world();
    W.hook = async (u) => (u.pathname === '/functions/v1/submit-daily' ? Promise.reject(new TypeError('Failed to fetch')) : null);
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    const T2 = W.tab('file:///g/index.html?online=local'); await settle();
    W.full = (k, v) => k === 'prism-descent-online' && v.includes('4242');
    T1.O.submit(run(), 4242); await settle();
    const before = T1.O.st.queue.some((x) => x.clientScore === 4242);
    T2.O.st.name = 'renamed'; T2.O.save(); await settle();
    const after = T1.O.st.queue.some((x) => x.clientScore === 4242);
    W.full = null; T1.O.save();
    ok(before && after && W.stored().queue.some((x) => x.clientScore === 4242), 'CN P3: an unstored run survives another tab\'s write and is stored once there is room: ' + JSON.stringify({ before, after }));
  }
  // CN P3: A plays before the account is known; the server refuses A's sign-in (refresh revoked); B signs in: not sent as B
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    let down = true; W.hook = async (u) => (down && u.pathname === '/auth/v1/user' ? resp(503, {}) : null);
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    T1.O.submit(run(), 557); await settle();
    W.M.db.refresh.clear(); T1.O.st.session.exp = Date.now() - 1;
    down = false; await T1.O.whoami(5); await settle();
    const refused = !T1.O.signedIn();
    await T0.O.requestLink('b@example.com'); const T2 = W.tab(W.link()); await settle(); await T2.O.flush(); await settle();
    ok(refused && !W.sent.some((x) => x.score === 557 && x.as === 'b@example.com'), 'CN P3: a refused sign-in\'s unconfirmed run is not sent as the next player: ' + JSON.stringify({ refused, sent: W.sent }));
  }
  // CU b-P2-1: tab 1 has A's verified answer; tab 2 signs in as B: tab 1 no longer shows A's best as the player's
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    T1.O.submit(run(), 9000); await settle();
    const K = Object.keys(T1.O.results)[0], hadA = T1.O.bestAt(K);
    await T0.O.requestLink('b@example.com'); const T2 = W.tab(W.link()); await settle();
    const afterB = T1.O.bestAt(K);
    ok(hadA && hadA.score === 9000 && !(afterB && afterB.score === 9000) && !T1.O.results[K], 'CU b-P2-1: another tab\'s sign-in drops the old account\'s answer here: ' + JSON.stringify({ hadA, afterB, res: T1.O.results[K] }));
    await T2.O.signOut(); await settle();
    ok(T1.O.bestAt(K) === null, 'CU b-P2-1: signed out in another tab: no verified best is shown as the player\'s');
  }
  // CW b-P3-3: a guest's waiting run that another tab signs in and sends does not stay "waiting to send" here
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    const T0 = W.tab('file:///g/index.html?online=local');
    T0.O.submit(run(), 500); await settle();
    const K = Object.keys(T0.O.results)[0], before = T0.O.results[K] && T0.O.results[K].status;
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    await T1.O.flush(); await settle();
    const res = T0.O.results[K], line = T0.O.statusText(K);
    ok(before === 'queued' && T1.O.results[K] && T1.O.results[K].status === 'sent' && !(res && (res.status === 'queued' || res.status === 'kept')) && !/waiting/.test(line), 'CW b-P3-3: a run sent by another tab no longer waits here: ' + JSON.stringify({ before, other: T1.O.results[K], res, line }));
  }
  // CX b-P3-2: after signing out, the verified bests count as not yet read (the next sign-in shows "Loading…", and a failed read is retried)
  {
    const W = world({ verify: (s) => ({ ok: true, day: s.day, score: s.clientScore, dist: 1, time: 1, flagged: false }) });
    const T0 = W.tab('file:///g/index.html?online=local');
    await T0.O.requestLink('a@example.com'); const T1 = W.tab(W.link()); await settle();
    T1.O.submit(run(), 800); await settle(); await T1.O.syncMine(); await settle();
    const read = T1.O.myAt; await T1.O.signOut(); await settle();
    ok(read > 0 && T1.O.myAt === 0 && Object.keys(T1.O.my).length === 0, 'CX b-P3-2: signing out forgets that the bests were read: ' + JSON.stringify({ read, after: T1.O.myAt }));
  }
  console.log(`onlinerace: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
