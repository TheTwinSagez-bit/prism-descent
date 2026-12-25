// Online leaderboard client (leaderboard phase 3; ONLINE_LEADERBOARD.md): the Daily Challenge board and, since 1.17, a
// board for every other ranked mode (Classic, Hardcore, Time Trial per duration, Rooftop, No-Jump, Precision, Weekly). Entirely optional: playing never needs
// it, and with no backend configured it stays off and nothing online is shown. It talks to a Supabase project (or the
// local mock, server/mock.js) with plain fetch, only when the player opens the online board, signs in, or finishes a
// Daily run while online play is set up. Every failure falls back silently to offline; queued runs wait in localStorage.
// The server re-simulates each submitted recording (server/verify.js) and its score is the one that counts.
// ONLINE_CONFIG holds the Supabase project URL and its publishable key; both are public by design (the key only allows
// what row-level security allows). ?online=local points the game at the mock on http://localhost:8787 for testing; it is honoured only
// on a page opened from a file or from this computer (localhost), never on the published site (pass BV1).
const ONLINE_CONFIG = { url: 'https://efcumtwepvqtwzhyepdy.supabase.co', anonKey: 'sb_publishable_IjTl077URXMu6LhqwFqUXQ_0cJwvGup' };

const Online = {
  KEY: 'prism-descent-online',
  TIMEOUT: 8000,
  api: null, // { url, key, local } once configured
  // persisted: { session: { access, refresh, exp, uid } | null, name, pending (when this device last asked for a sign-in
  // link), queue: [{ day, gen, version, inputs, clientScore, at, uid (the account it was played under, '' if none), fails }] }
  st: null,
  seen: 'null', // the stored session as this tab last read or wrote it (another tab's sign-in is kept: pass BV2)
  seenQ: [], // the queue's runs as this tab last read or wrote them (pass CK b-P3)
  seenPending: 0, // the same for the sign-in link marker (a marker this tab cleared stays cleared: pass BW F1)
  tab: Math.random().toString(36).slice(2), // this tab's id for the cross-tab send lock (BW F2)
  MAX_FAILS: 4, // server errors before a queued run is given up (a run the server cannot check is not retried forever: BV6)
  // a run that could not be sent (no network, rate limited, server error) waits before the next try, 30 s doubling up to
  // 30 min, in every tab: two open tabs no longer set each other off in a loop of requests (pass BX b-1)
  // is version a newer than version b ('1.15.1' > '1.15.0')? false when equal or unreadable
  newer(a, b) {
    const p = (v) => String(v || '').split('.').map((x) => parseInt(x, 10));
    const x = p(a), y = p(b); if (x.some(isNaN) || y.some(isNaN)) return false;
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
    return false;
  },
  backoff(n) { return Math.min(1800e3, 30e3 * Math.pow(2, Math.max(0, n - 1))); },
  results: {}, // day -> latest server answer for this device's submissions: { status, score, best, rank, flagged, reason }
  boards: {}, // day -> { rows, at } (last board fetched)
  busy: false,
  listeners: new Set(),

  localPage(loc = location) {
    try { return loc.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname); } catch (e) { return false; }
  },
  init(search = location.search) {
    let url = ONLINE_CONFIG.url, key = ONLINE_CONFIG.anonKey, local = false;
    try { if (new URLSearchParams(search).get('online') === 'local' && Online.localPage()) { url = 'http://localhost:8787'; key = 'local'; local = true; } } catch (e) { /* ignore */ }
    if (!url || !key) return false;
    // the standalone one-file copy opened from disk: an e-mailed sign-in link cannot come back to a file, so online play is
    // left out there rather than offering a sign-in that cannot finish (pass BX b-5); the local mock still works
    try { if (!local && location.protocol === 'file:') return false; } catch (e) { /* ignore */ }
    Online.api = { url: String(url).replace(/\/+$/, ''), key, local };
    Online.load();
    Online._resK = Online.resKey(); // results from here on belong to this sign-in (pass CU b-P2-1)
    const took = Online.takeRedirect();
    // the network is back: runs that waited for it are sent now (the wait after a failure is for a server that refused or failed)
    // only this account's runs that waited for the network (a server's refusal or error keeps its wait; pass CB b-L8)
    // a look-up waiting to retry starts again now too, instead of up to 2 minutes later (pass CC b-5)
    window.addEventListener('online', () => {
      for (const x of Online.st.queue) if (x.net && Online.mine(x)) x.retryAt = 0;
      if (Online._whoT) { clearTimeout(Online._whoT); Online._whoT = null; Online._who = false; }
      if (Online.signedIn() && !Online.uid()) Online.whoami(); else Online.flush();
    });
    // another tab signed in or out, queued or sent a run: follow it (the sign-in link usually opens a new tab)
    // it sends only when that brought news (a sign-in, or a run it has not seen), never because another tab sent or failed
    window.addEventListener('storage', (e) => {
      if (e.key !== Online.KEY && e.key !== null) return;
      const key = (x) => x.day + '|' + x.at + '|' + (x.uid || ''), had = new Set(Online.st.queue.map(key)), was = Online.seen;
      Online.load(); Online.putBack();
      // another tab signed in, out or as someone else: this tab's results, boards and verified bests were the old sign-in's
      // (pass CU b-P2-1); the new account's are read at once
      const k0 = Online._resK; Online.ownResults();
      // a waiting run another tab has sent (or dropped) waits no longer: its line here would never change (pass CW b-P3-3)
      const waits = new Set(Online.st.queue.filter((x) => Online.mine(x)).map((x) => Online.kOf(x))); let gone = false;
      for (const b in Online.results) { const r = Online.results[b]; if (r && (r.status === 'queued' || r.status === 'kept') && !waits.has(b)) { delete Online.results[b]; gone = true; } }
      if ((Online._resK !== k0 || gone) && Online.signedIn() && Online.uid()) Online.syncMine();
      Online.emit(); Online.wake(); // a run another tab left waiting is retried here too (pass CB b-L3)
      const news = Online.seen !== was || Online.st.queue.some((x) => !had.has(key(x)));
      if (news && Online.st.queue.length && Online.signedIn()) setTimeout(() => Online.flush(), 500);
    });
    // the account is looked up whenever it is unknown, queued runs or not: sending waits for it (pass CB b-L1)
    if (!took && Online.signedIn() && !Online.st.session.uid) setTimeout(() => Online.whoami(), 1500); // an earlier look-up failed
    else if (Online.st.queue.length && Online.signedIn()) setTimeout(() => Online.flush(), 1500); // (it then schedules any later retry itself)
    if (!took && Online.signedIn() && Online.st.session.uid) setTimeout(() => Online.syncMine(), 2000); // this account's verified bests, from any device
    return true;
  },
  enabled() { return !!Online.api; },
  signedIn() { return !!(Online.st && Online.st.session && Online.st.session.access); },
  read() {
    const d = Store.get(Online.KEY, null) || {};
    const s = d.session && typeof d.session === 'object' && typeof d.session.access === 'string' ? d.session : null;
    if (s && !s.sid) s.sid = 'r' + (hashStr(String(s.refresh || s.access)) >>> 0).toString(36); // saved before 1.15: the same in every tab (pass CC b-P4)
    // the last runs taken out of the list (sent, refused, or going on after all): not taken back from another tab's older copy (2.1.10)
    const done = Array.isArray(d.done) ? d.done.filter((x) => typeof x === 'string').slice(-20) : [];
    const q = Array.isArray(d.queue) ? d.queue.filter((e) => e && typeof e.day === 'string' && typeof e.inputs === 'string' && !done.includes(Online.qid(e))) : [];
    // sign-ins that ended on this device (signed out, or refused by the server): [sid, uid known then] (pass CN b-P3)
    const retired = Array.isArray(d.retired) ? d.retired.filter((x) => Array.isArray(x) && typeof x[0] === 'string').map((x) => [x[0], typeof x[1] === 'string' ? x[1] : '']).slice(-20) : [];
    return { session: s, name: typeof d.name === 'string' ? d.name.slice(0, 40) : '', queue: q, pending: Number(d.pending) || 0, retired, done };
  },
  load() {
    const out = (Online.st && Online.st.done) || []; Online.st = Online.read(); // (another tab's older copy may lack what this one took out last)
    if (out.length) { Online.st.done = [...new Set([...Online.st.done, ...out])].slice(-20); Online.st.queue = Online.st.queue.filter((x) => !Online.st.done.includes(Online.qid(x))); }
    Online.seen = JSON.stringify(Online.st.session); Online.seenPending = Online.st.pending; Online.seenQ = Online.st.queue.map(Online.qid);
    // runs this tab could not store (storage full) live only in its memory: another tab's write must not erase them; they
    // stay out of seenQ, so the next save keeps them and stores them once there is room (pass CN b-P3)
    if (Online._unsaved && Online._unsaved.length) { const have = new Set(Online.seenQ); for (const x of Online._unsaved) if (!have.has(Online.qid(x))) Online.st.queue.push(x); }
  },
  // a run played under sign-in sid before its account was known: once that sign-in ended on this device it belongs to the
  // account known at the end, or to nobody (the next sign-in here may be someone else: passes CM b-P3, CN b-P3)
  orphan(x, retired) { if (x.uid || !x.sid) return x; const r = retired.find((e) => e[0] === x.sid); return !r ? x : r[1] ? Object.assign({}, x, { uid: r[1] }) : null; },
  retire(s) {
    if (!s || !s.sid) return;
    const R = Online.st.retired = (Online.st.retired || []).filter((e) => e[0] !== s.sid); R.push([s.sid, s.uid ? String(s.uid) : '']); if (R.length > 20) R.splice(0, R.length - 20);
    Online.st.queue = Online.st.queue.map((x) => Online.orphan(x, R)).filter(Boolean);
  },
  qid(e) { return e.day + '|' + e.at + '|' + e.clientScore + '|' + Online.kOf(e); }, // a queued run's identity (its uid may be filled in later), with the board: two runs queued in the same millisecond
  takeOut(e) { Online.st.done = (Online.st.done || []).concat(Online.qid(e)).slice(-20); },
  // writes this tab's state; a session another tab stored since this tab last looked wins over this tab's unchanged one
  // (a tab left open must not sign out the tab that just signed in: pass BV2)
  save() {
    const d = Online.read(), mine = JSON.stringify(Online.st.session), theirs = JSON.stringify(d.session);
    // another sign-in (another sign-in id), or a sign-out, stored since this tab last looked wins over this tab's own
    // change to its older sign-in (a refresh's answer, the account look-up, a deletion): that change belonged to a sign-in
    // no longer current, and writing it signed the other tab's account out and sent its runs as this one (pass CL b-P2).
    // A sign-in made in this tab (fresh) is the newest and is kept.
    const sidOf = (x) => (x ? String(x.sid || '') : ''), seenSid = sidOf(JSON.parse(Online.seen || 'null')), fresh = Online._fresh; Online._fresh = false;
    if (theirs !== Online.seen && (mine === Online.seen || (!fresh && sidOf(d.session) !== seenSid && sidOf(d.session) !== sidOf(Online.st.session)))) { Online.st.session = d.session; Online.st.name = d.name; }
    else if (theirs !== Online.seen && !fresh && d.session && Online.st.session && sidOf(d.session) === sidOf(Online.st.session)) {
      // the same sign-in, refreshed by another tab (its refresh token rotated) while this tab changed only something else
      // (the account look-up): the stored tokens are the live ones; writing this tab's used ones back signed the player
      // out at the next refresh (pass CM b-P3-1). This tab's account id is kept when the stored copy lacks it.
      const seenS = JSON.parse(Online.seen || 'null'), cur = Online.st.session;
      if (seenS && cur.access === seenS.access && cur.refresh === seenS.refresh) Online.st.session = Object.assign({}, d.session, { uid: d.session.uid || cur.uid || '' });
    }
    if (d.pending !== Online.seenPending && (Online.st.pending || 0) === Online.seenPending) Online.st.pending = d.pending;
    // the queue is merged, not overwritten: a run another tab queued since this tab last looked (its storage event not
    // handled yet) stays, and a run this tab knew of and no longer has (sent, replaced, deleted) goes (pass CK b-P3)
    const seenQ = new Set(Online.seenQ || []), ownQ = new Set(Online.st.queue.map(Online.qid)), theirQ = new Set(d.queue.map(Online.qid));
    const stored = new Map(d.queue.map((x) => [Online.qid(x), x]));
    Online.st.done = [...new Set([...(d.done || []), ...(Online.st.done || [])])].slice(-20);
    const just = Online.justNow(); // (gone from the stored list right after this tab queued it, but not taken out: see putBack)
    Online.st.queue = Online.st.queue.filter((x) => theirQ.has(Online.qid(x)) || !seenQ.has(Online.qid(x)) || (just && Online.qid(x) === Online.qid(just)))
      .map((x) => { // a run both tabs hold: the further-on counters and the account, whichever tab set them (pass CL b-P4)
        const o = stored.get(Online.qid(x)); if (!o) return x;
        const m = Object.assign({}, x, { fails: Math.max(Number(x.fails) || 0, Number(o.fails) || 0), uid: x.uid || o.uid || '' });
        if (o.tries != null || x.tries != null) m.tries = Math.max(Number(x.tries) || 0, Number(o.tries) || 0);
        if (o.retryAt != null || x.retryAt != null) m.retryAt = Math.max(0, ...[x, o].filter(Online.waits).map((e) => Number(e.retryAt)));
        return m; })
      .concat(d.queue.filter((x) => !ownQ.has(Online.qid(x)) && !seenQ.has(Online.qid(x)))).filter((x) => !Online.st.done.includes(Online.qid(x)));
    const R = (Online.st.retired || []).slice(); for (const e of d.retired || []) if (!R.some((r) => r[0] === e[0])) R.push(e);
    Online.st.retired = R.slice(-20); Online.st.queue = Online.st.queue.map((x) => Online.orphan(x, Online.st.retired)).filter(Boolean);
    // what this tab has seen moves on only once it is stored: after a failed write (storage full) a run this tab queued
    // and could not store would otherwise count as removed by another tab at the next save, and vanish (pass CM b-P3-2)
    if (!Store.set(Online.KEY, Online.st) && Store.ok) {
      const stored = new Set(d.queue.map(Online.qid)); Online._unsaved = Online.st.queue.filter((x) => !stored.has(Online.qid(x)));
      // said once per spell of full storage, and only when a waiting run is what could not be kept (pass CN b-P4)
      if (Online._unsaved.length && !Online._full && typeof UI !== 'undefined' && UI.toast) { Online._full = true; UI.toast('Free some space (Settings → Data) so it can be kept if the page closes.', 'Online: the waiting run could not be stored'); }
      return;
    }
    Online._unsaved = null; Online._full = false;
    Online.seen = JSON.stringify(Online.st.session); Online.seenPending = Online.st.pending || 0; Online.seenQ = Online.st.queue.map(Online.qid);
  },
  // ends the session s in this tab, unless another tab has stored a different session since (it signed in again, or
  // refreshed the same one first): that one is adopted instead of being erased (BW F4). True when s was dropped.
  dropSession(s, mine) { // mine: the player signed this sign-in out: a newer copy of it (same sid) goes too (pass CD b-L3)
    if (!s) return true;
    const d = Online.read();
    if (d.session && d.session.access !== s.access && !(mine && s.sid && d.session.sid === s.sid)) { Online.st.session = d.session; Online.st.name = d.name; Online.seen = JSON.stringify(d.session); Online.emit(); return false; }
    Online.st.session = null; Online.st.name = ''; Online.retire(s); Online.save(); Online.emit(); return true;
  },
  // one tab at a time sends the queue (two open tabs sent the same run twice: BW F2): a short lease in localStorage
  LOCK: 'prism-descent-online-lock',
  // whether a wait set for time t is still on. One that ends later than the longest possible wait from now was set while the
  // device's clock was ahead: it is over, or nothing was sent until that later time, days or weeks away (2.1.10)
  ahead(t, longest) { const d = Number(t) - Date.now(); return d > 0 && d <= longest; },
  waits(x) { return Online.ahead(x.retryAt, 1800e3); },
  lease() {
    const l = Store.get(Online.LOCK, null), now = Date.now();
    if (l && l.id !== Online.tab && Online.ahead(l.until, Online.TIMEOUT * 5)) return false;
    Store.set(Online.LOCK, { id: Online.tab, until: now + Online.TIMEOUT * 5 }); return true; // renewed before each request; a send (with two refreshes) takes up to 4 timeouts (BX b-3)
  },
  unlease() { const l = Store.get(Online.LOCK, null); if (l && l.id === Online.tab) Store.del(Online.LOCK); },
  uid() { return Online.signedIn() ? String(Online.st.session.uid || '') : ''; },
  // a run belongs to this tab's player: played under this account, or under this very sign-in before its account was known
  // (sid), or signed out (pass CB b-L6)
  // a run played before its account was known (sid only) belongs to its sign-in; once that sign-in is gone from this
  // browser (signed in again, signed out) nobody could send it, so it is treated like a run played signed out, which the
  // next sign-in sends (pass CL b-P3). While its sign-in is still the stored one, no other sign-in sends it.
  mine(x) {
    const s = Online.st.session; if (x.uid) return x.uid === Online.uid(); if (!x.sid) return true;
    if ((Online.st.retired || []).some((e) => e[0] === x.sid)) return false; // its sign-in ended here (pass CN b-P3)
    if (s && s.sid === x.sid) return true;
    const stored = Online.read().session; return !!s && !!Online.uid() && !(stored && stored.sid === x.sid);
  },
  on(fn) { Online.listeners.add(fn); return () => Online.listeners.delete(fn); },
  emit() { for (const f of [...Online.listeners]) { try { f(); } catch (e) { Log.err(e, 'online listener'); } } },
  redirectUrl() { return pageUrl() + (Online.api.local ? '?online=local' : ''); },

  // one HTTP request; resolves { status, data } (data parsed when JSON), rejects on network failure or timeout
  async req(method, path, body, auth, extra) {
    const A = Online.api, ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), Online.TIMEOUT) : 0;
    try {
      const h = { apikey: A.key, 'content-type': 'application/json' };
      // the player's token when signed in; otherwise only a legacy anon key (a JWT) goes in Authorization. Supabase's
      // publishable keys (sb_publishable_…) are not JWTs and are refused there, so they travel in apikey alone.
      if (auth && Online.signedIn()) h.authorization = 'Bearer ' + Online.st.session.access;
      else if (/^eyJ/.test(A.key)) h.authorization = 'Bearer ' + A.key;
      if (extra) Object.assign(h, extra);
      const r = await fetch(A.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store' });
      Online.lastOk = Date.now(); // the service answered (the boards say when they are unavailable)
      const txt = await r.text(); let data = null;
      try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
      return { status: r.status, data };
    } finally { if (tm) clearTimeout(tm); }
  },
  // a request as the signed-in player: refreshes an expired session once; a session the server refuses signs out
  // locally, but a refresh that only failed (timeout, server error) keeps it for later (BW F5)
  // A refresh can adopt another tab's session for a different account: the request is then not sent with it (status
  // -1, 'switched'; pass CA b-1). A 401 after a refresh that only failed is marked refreshFailed so callers retry
  // later instead of waiting for a reload (pass CA b-2). Auth endpoints may refuse an expired token with 403.
  async authed(method, path, body, extra) {
    const s = Online.st.session; if (!s) return { status: 401, data: null };
    // switched: the stored sign-in is another one now (by its local id, which a refresh keeps): compared by account it
    // was never "switched" while the account was still unknown, and a delete could go out with another account's token
    // (pass CK b-P2-2)
    const sid0 = s.sid, switched = () => !Online.st.session || Online.st.session.sid !== sid0;
    const out = () => Online.st.session ? { status: -1, data: null, switched: true } : { status: 401, data: null }; // signed out by the server is not "another account" (pass CW b-P4-2)
    if (s.exp && Date.now() > s.exp - 60e3) { await Online.refresh(); if (switched()) return out(); }
    let r = await Online.req(method, path, body, true, extra);
    if (r.status === 401 || (r.status === 403 && path.startsWith('/auth/v1/'))) {
      const f = await Online.refresh();
      if (switched()) return out();
      if (f === 'ok') r = await Online.req(method, path, body, true, extra);
      if (r.status === 401 || r.status === 403) { if (f === 'failed') r = Object.assign({}, r, { status: 401, refreshFailed: true }); else if (r.status === 401) Online.dropSession(Online.st.session); }
    }
    return r;
  },
  // 'ok' (this tab has a fresh session, its own or another tab's), 'refused' (the server rejected the refresh token: the
  // session is dropped), 'failed' (no answer, or a server error: kept), 'none' (nothing to refresh with)
  async refresh() {
    // another tab may already have rotated the refresh token (this one was frozen or missed the event): adopt that
    // session instead of presenting a used token, which the auth server may treat as reuse (pass BY b-5)
    // only the stored session is taken: reloading the whole state would bring back runs this tab just sent (pass BZ b-2)
    const s0 = Online.st.session, stored = Online.read().session;
    if (stored && s0 && stored.refresh !== s0.refresh) { const d = Online.read(); Online.st.session = stored; Online.st.name = d.name; Online.seen = JSON.stringify(stored); }
    const s = Online.st.session; if (!s || !s.refresh) return 'none';
    if (s0 && s.refresh !== s0.refresh && s.access && !(s.exp < Date.now() + 30e3)) return 'ok';
    let r; try { r = await Online.req('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }); } catch (e) { return 'failed'; }
    // another tab may have stored another sign-in while the request was out: the answer belongs to s only, so it is
    // dropped rather than written over that sign-in (A's tokens tagged with B's sign-in id: pass CK b-P2-1)
    const now = Online.st.session; if (!now || now.sid !== s.sid) return 'failed';
    if (r.status === 200 && r.data && r.data.access_token) { Online.setSession(r.data, false, s); return 'ok'; }
    // only a refused token signs out; "too many requests" (shared networks) and other answers keep the session (pass BZ b-3)
    if (r.status === 400 || r.status === 401 || r.status === 403) return Online.dropSession(s) ? 'refused' : 'ok';
    return 'failed';
  },
  // fresh: a new sign-in (a new local sign-in id, sid); otherwise a refresh of the same sign-in, which keeps uid and sid
  setSession(d, fresh, of) { // of: the session being refreshed (its uid and sid are kept)
    const prev = fresh ? null : of || Online.st.session; if (fresh) Online._fresh = true;
    const uid = (d.user && d.user.id) || (prev && prev.uid) || '';
    const sid = (prev && prev.sid) || Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    Online.st.session = { access: String(d.access_token), refresh: String(d.refresh_token || ''), exp: Date.now() + (Number(d.expires_in) || 3600) * 1000, uid, sid };
    Online.save();
  },

  // ---- username accounts (1.17): created by the create-account Edge Function (no e-mail address; the sign-in name maps
  // to an address on a reserved, undeliverable domain), then signed in with Supabase Auth's password grant
  QUEUE_CHARS: 1500000,
  USER_RE: /^[A-Za-z0-9_-]{3,20}$/,
  // names that could pass for the game's staff or developer: the server refuses them (pass CQ b-P3-3; server/handler.js)
  // folded as server/handler.js staffFold: separators removed, a trailing number dropped, look-alike digits read as letters
  STAFF_RE: { test: (n) => { const b = String(n).toLowerCase().replace(/[ ._-]/g, ''), f = (x) => /^(the)?(admins?|administrators?|moderators?|mods?|official|staff|support|system|developers?|devs?|owner)$|prismdescent|twinsagez/.test(x.replace(/[013457]/g, (c) => 'oieast'['013457'.indexOf(c)])); return f(b) || f(b.replace(/[0-9]+$/, '')); } }, // with and without a trailing number ("Suppor7": pass CS b-P4-3)
  // the username this session signed in with (username accounts only), read from the access token: shown in the account
  // panel, because the display name can be changed and there is no password reset (pass CS b-P3-3)
  loginName() {
    try {
      const t = Online.signedIn() ? Online.st.session.access.split('.')[1] : ''; if (!t) return '';
      const b = t.replace(/-/g, '+').replace(/_/g, '/'), c = JSON.parse(atob(b + '='.repeat((4 - (b.length % 4)) % 4)));
      const m = /^([a-z0-9_-]{3,20})@players\.prism-descent\.invalid$/.exec(String(c.email || ''));
      return m ? m[1] : '';
    } catch (e) { return ''; }
  },
  loginEmail(u) { return String(u).trim().toLowerCase() + '@players.prism-descent.invalid'; },
  // creating an account: every rule the server applies to a new username and password
  checkUser(u, pw) {
    u = String(u || '').trim();
    const bad = Online.checkLogin(u, pw); if (bad) return bad;
    if (!/[A-Za-z0-9]/.test(u)) return 'A username needs at least one letter or digit.'; // (pass CT b-P4-5)
    if (Online.defaultForm(u)) return 'That form is kept for default names. Choose another username.';
    if (Online.STAFF_RE.test(u)) return 'That name could be mistaken for the game\'s staff. Choose another username.';
    if (pw.length < 8) return 'Use a password of at least 8 characters.';
    if (new TextEncoder().encode(pw).length > 72) return 'That password is too long in bytes. Use fewer special characters.'; // bcrypt's limit (pass CQ b-P3-4)
    return '';
  },
  // signing in: only the form of a username and a password typed. An account made before a rule existed (a name that is
  // reserved now: pass CR b-P2) must still sign in
  checkLogin(u, pw) {
    u = String(u || '').trim();
    if (!Online.USER_RE.test(u)) return 'Usernames are 3–20 letters, digits, dashes or underscores.';
    if (typeof pw !== 'string' || !pw) return 'Type your password.';
    if (pw.length > 64) return 'Use a password of at most 64 characters.';
    return '';
  },
  async signIn(username, password) {
    const bad = Online.checkLogin(username, password); if (bad) return { ok: false, msg: bad };
    try {
      const r = await Online.req('POST', '/auth/v1/token?grant_type=password', { email: Online.loginEmail(username), password });
      if (r.status === 200 && r.data && r.data.access_token) {
        // a run waiting from before signing in stays shown as waiting (or as kept, a better one waiting: pass CR b-P4): it is
        // sent under this account (pass CQ b-P4-5);
        // another account's results are not
        const keep = Online.signedIn() || Online._resK ? {} /* also a sign-in the server ended: its waiting runs are not this account's (pass CW b-P4-1) */ : Object.fromEntries(Object.entries(Online.results).filter(([, v]) => v && (v.status === 'queued' || v.status === 'kept')));
        Online.results = keep; Online.boards = {}; Online.my = {}; Online.myAt = 0; // (not yet read for this sign-in: pass CX b-P3-2)
        Online.setSession(r.data, true); Online._resK = Online.resKey(); /* what is kept now belongs to this sign-in */ Online.st.name = ''; Online.st.pending = 0; Online.save(); Online.emit();
        Online.whoami();
        return { ok: true, msg: 'Signed in.' };
      }
      if (r.status === 400 || r.status === 401) return { ok: false, msg: 'Wrong username or password.' };
      if (r.status === 429) return { ok: false, msg: 'Too many attempts. Try again in a few minutes.' };
      return { ok: false, msg: 'The online service could not sign you in. Try again later.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable. Playing offline is unaffected.' }; }
  },
  async createAccount(username, password) {
    const bad = Online.checkUser(username, password); if (bad) return { ok: false, msg: bad };
    try {
      const r = await Online.req('POST', '/functions/v1/create-account', { username: String(username).trim(), password });
      if (r.status === 200 && r.data && r.data.ok) return Online.signIn(username, password).then((x) => (x.ok ? { ok: true, msg: 'Account created. You are signed in.' } : { ok: false, msg: 'Account created; signing in failed: ' + x.msg }));
      if (r.status === 409) return { ok: false, msg: 'That username is taken, or too close to another player\'s name. Choose another.' };
      if (r.status === 429) return { ok: false, msg: r.data && r.data.error === 'busy' ? 'Many new accounts were made in the last hour. Try again later.' : 'Too many new accounts or attempts from this network. Try again in an hour.' };
      if (r.status === 400 && r.data && r.data.error === 'reserved username') return { ok: false, msg: 'That name could be mistaken for the game\'s staff. Choose another username.' };
      if (r.status === 400 && r.data && r.data.error === 'bad password') return { ok: false, msg: 'The online service refused that password. Choose a longer or different one.' };
      if (r.status === 400) return { ok: false, msg: 'Usernames are 3–20 letters, digits, dashes or underscores; passwords 8–64 characters.' };
      return { ok: false, msg: 'The online service could not create the account. Try again later.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable. Playing offline is unaffected.' }; }
  },
  // the signed-in player's own verified bests and ranks on every board (my_scores), so they follow the account to any
  // device: { boardKey: { score, rank } } for this course version
  my: {},
  async syncMine() {
    if (!Online.enabled() || !Online.signedIn() || !Online.uid()) return false;
    // asked for during a read (a run was verified meanwhile): that read may hold the bests from before it, so one more
    // follows it (pass CT b-P3-1)
    if (Online._syncing) { Online._again = true; return false; }
    Online._syncing = true; Online._again = false; const sid = Online.st.session.sid, rev = Online._nameRev || 0;
    try {
      // a plain request: a refused token here never signs anyone out (the sends and the look-up deal with that); an
      // expiring session is refreshed first as for any other request
      if (Online.st.session.exp && Date.now() > Online.st.session.exp - 60e3) await Online.refresh();
      if (!(Online.st.session && Online.st.session.sid === sid)) return false;
      const r = await Online.req('POST', '/rest/v1/rpc/my_scores', {}, true);
      if (!(Online.st.session && Online.st.session.sid === sid) || r.status !== 200 || !Array.isArray(r.data)) return false;
      const m = {};
      for (const x of r.data) if (x && typeof x.board === 'string' && x.gen === COURSE_GEN) m[x.board] = { score: Math.max(0, Math.floor(Number(x.score) || 0)), rank: Math.max(1, Math.floor(Number(x.rank) || 1)) };
      // the name is read before the bests are shown, so the two arrive together (a second device showed "Player" with
      // its scores for a moment); a failed name read does not hold the bests back
      const uid = Online.uid(); let p = null; try { p = await Online.req('GET', '/rest/v1/profiles?id=eq.' + encodeURIComponent(uid) + '&select=display_name', undefined, true); } catch (e) { p = null; }
      if (!(Online.st.session && Online.st.session.sid === sid)) return false;
      Online.my = m; Online.myAt = Date.now();
      // the display name too: it may have been changed on another device (pass CS b-P3-1)
      // (not an answer asked for before a rename made here: it would put the old name back, pass CT b-P3-2)
      if (p && Online.uid() === uid && rev === (Online._nameRev || 0) && p.status === 200 && Array.isArray(p.data) && p.data[0]) {
        const nm = String(p.data[0].display_name || '').slice(0, 40);
        if (nm && nm !== Online.st.name) { Online.st.name = nm; Online.save(); }
      }
      Online.emit();
      return true;
    } catch (e) { return false; } finally { Online._syncing = false; if (Online._again) { Online._again = false; Online.syncMine(); } }
  },

  // ---- sign-in by email link. The link returns to the game with the session in the URL fragment.
  async requestLink(email) {
    email = String(email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, msg: 'Enter a valid email address.' };
    try {
      const r = await Online.req('POST', '/auth/v1/otp?redirect_to=' + encodeURIComponent(Online.redirectUrl()), { email, create_user: true });
      if (r.status === 200) { Online.st.pending = Date.now(); Online.save(); return { ok: true, msg: 'Check your email: the link signs you in here.' }; }
      // Supabase's own error codes: its built-in mailer sends only to the project team's addresses until the owner sets
      // up an e-mail service, and has a small hourly limit for the whole project
      const code = r.data && typeof r.data === 'object' ? String(r.data.error_code || r.data.code || '') : '';
      if (code === 'email_address_not_authorized') return { ok: false, msg: 'Online sign-in is not open to this address yet. The online board can still be viewed.' };
      if (code === 'over_email_send_rate_limit') return { ok: false, msg: 'Too many sign-in emails were sent recently. Try again in an hour.' };
      if (r.status === 429) return { ok: false, msg: 'Too many requests. Try again in a minute.' };
      return { ok: false, msg: 'The online service refused the request.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable. Playing offline is unaffected.' }; }
  },
  takeRedirect() {
    const h = String(location.hash || '');
    if (!/[#&](access_token|error)=/.test(h)) return false;
    const p = new URLSearchParams(h.slice(1));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    // a fixed message: the address is not trusted text (pass BV8)
    if (p.get('error')) { Online.notice = 'Sign-in failed: the link has expired or was already used. Ask for a new one in Settings → Online.'; return false; }
    // only a link this browser asked for in the last day is taken (someone else's link must not sign this device in to
    // their account: BV8); the session is then checked with the server (whoami) before it is used for anything
    if (!(Online.st.pending && Date.now() - Online.st.pending < 864e5)) { Online.notice = 'Sign-in link ignored: ask for a link in Settings → Online on this device, then open it here.'; return false; }
    Online.st.pending = 0;
    Online.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in') }, true);
    Online.st.name = ''; Online.save(); // the link's account is unknown until the server says (pass CA b-5)
    Online.notice = 'Signed in for online leaderboards.';
    Online.whoami();
    return true;
  },
  // who the session belongs to (and the profile name). A network failure or timeout (a slow device still busy starting
  // up can outlast the request timeout) is retried a few times with growing delays; a refused session is not.
  async whoami(attempt = 0) {
    // after three quick tries it keeps trying every 2 minutes while signed in, so a long outage does not block sending
    // and naming until a reload (pass BY b-6); one look-up at a time (pass CB b-L1)
    if (Online._who && attempt === 0) return false;
    clearTimeout(Online._whoT); Online._whoT = null; Online._who = true; // (_whoT set: a retry is waiting, nothing is in flight)
    const retry = () => { if (Online.signedIn()) { Online._whoT = setTimeout(() => { Online._whoT = null; Online._who = false; Online.whoami(attempt + 1); }, [2000, 6000, 20000][attempt] || 120e3); } else Online._who = false; return false; };
    // the answer belongs to the sign-in it was asked for: another tab may store a different account meanwhile (pass CB b-L2)
    const s0 = Online.st.session, sid = s0 && s0.sid, same = () => !!(Online.st.session && Online.st.session.sid === sid);
    try {
      const r = await Online.authed('GET', '/auth/v1/user');
      if (r.status >= 500 || r.status === 429 || r.refreshFailed) return retry(); // a refresh that only failed: try again (pass CA b-3)
      if (r.switched || !same()) { Online._who = false; return Online.signedIn() && !Online.uid() ? Online.whoami() : false; }
      if (r.status !== 200 || !r.data || !r.data.id) { Online._who = false; return false; }
      const id = String(r.data.id);
      const p = await Online.req('GET', '/rest/v1/profiles?id=eq.' + encodeURIComponent(id) + '&select=display_name', undefined, true); // own row only
      if (!same()) { Online._who = false; return Online.signedIn() && !Online.uid() ? Online.whoami() : false; }
      Online.st.session.uid = id;
      for (const x of Online.st.queue) if (!x.uid && x.sid && x.sid === sid) x.uid = id; // runs played before the account was known (pass CB b-L6)
      if (p.status === 200 && Array.isArray(p.data) && p.data[0]) Online.st.name = String(p.data[0].display_name || '').slice(0, 40);
      // the name look-up failed: asked again later (the board's "(you)" and the name field need it: pass CE b-L4)
      else if (p.status !== 200) Online.nameLater(sid, 0);
      Online._who = false; Online.save(); Online.emit(); Online.flush(); Online.syncMine();
      return true;
    } catch (e) { Online.lastError = String(e && e.message || e).slice(0, 200); return retry(); }
  },
  // the profile name alone, asked again after 20 s, 1 min and 2 min, then left for the next page load (it ran every 20 s
  // for as long as the look-up failed: pass CF b-F3)
  nameLater(sid, n) {
    clearTimeout(Online._nameT);
    if (n > 2) return;
    Online._nameT = setTimeout(async () => {
      const s = Online.st.session; if (!s || s.sid !== sid || !Online.uid() || Online.st.name) return;
      let p = null; try { p = await Online.req('GET', '/rest/v1/profiles?id=eq.' + encodeURIComponent(Online.uid()) + '&select=display_name', undefined, true); } catch (e) { p = null; }
      if (!(Online.st.session && Online.st.session.sid === sid)) return;
      if (p && p.status === 200 && Array.isArray(p.data) && p.data[0]) { Online.st.name = String(p.data[0].display_name || '').slice(0, 40); Online.save(); Online.emit(); }
      else if (!(p && p.status === 200)) Online.nameLater(sid, n + 1);
    }, [20e3, 60e3, 120e3][n]);
  },
  async setName(name) {
    if (!Online.uid()) return { ok: false, msg: 'Still signing in. Try again in a moment.' }; // the account is not known yet (BX b-6)
    name = String(name || '').trim();
    if (name.length < 3 || name.length > 20 || !/^[A-Za-z0-9 _.-]+$/.test(name)) return { ok: false, msg: 'Use 3–20 letters, digits, spaces, dots, dashes or underscores.' };
    if (!/[A-Za-z0-9]/.test(name)) return { ok: false, msg: 'A name needs at least one letter or digit.' }; // (pass CT b-P4-5)
    // An unchanged name is sent all the same: the name remembered here may be an old one, changed on another device
    // (pass CT b-P4-1). The server applies no rule to a name that does not change, so the checks below skip it.
    if (name !== Online.st.name && Online.defaultForm(name)) return { ok: false, msg: 'That form is kept for default names. Choose another name.' }; // the server refuses it (pass BY b-7)
    if (Online.STAFF_RE.test(name) && name !== Online.st.name) return { ok: false, msg: 'That name could be mistaken for the game\'s staff. Choose another name.' }; // (pass CQ b-P3-3)
    try {
      // the changed row comes back, so a request that matched no row (PostgREST answers that with success too) is not
      // reported as saved (pass CB b-L4)
      Online._nameRev = (Online._nameRev || 0) + 1;
      const uid = Online.uid(), r = await Online.authed('PATCH', '/rest/v1/profiles?id=eq.' + encodeURIComponent(uid) + '&select=display_name', { display_name: name }, { prefer: 'return=representation' });
      if (r.status === 200 && Array.isArray(r.data) && r.data.length === 1 && Online.uid() === uid) { Online._nameRev = (Online._nameRev || 0) + 1; Online.st.name = name; Online.save(); Online.emit(); return { ok: true, msg: 'Name saved.' }; }
      if (r.status === 200 || r.status === 204) return { ok: false, msg: 'The name was not saved: the account changed. Check Settings → Online.' };
      if (r.switched) return { ok: false, msg: 'Another account is signed in on this device now. Check Settings → Online.' };
      return { ok: false, msg: r.status === 409 ? 'That name is taken, or too close to another player\'s.' : r.status === 401 ? 'Signed out: sign in again.' : 'The online service refused the name.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable.' }; }
  },
  async signOut() {
    let s = Online.st.session;
    // with a fresh token, so the server revokes the refresh token too (pass CB b-L7). The refresh replaces the session:
    // the new one is what is signed out, or this tab stayed signed in while saying "Signed out" (pass CC b-P2). A refresh
    // that adopted another sign-in (another tab signed in again) leaves that one alone and revokes nothing here.
    if (s) {
      try {
        if (s.exp && Date.now() > s.exp - 60e3) await Online.refresh();
        const cur = Online.st.session;
        if (cur && cur.sid === s.sid) { s = cur; await Online.req('POST', '/auth/v1/logout?scope=local', undefined, true); } // this device only (pass BZ b-4)
      } catch (e) { /* signing out locally is enough */ }
    }
    // the queue keeps each run's account, so the next player to sign in on this device never sends it (pass BV3); a
    // session another tab stored meanwhile is not erased (BW F4); a pending sign-in link is forgotten (BW F1)
    Online.results = {}; Online.boards = {}; Online.my = {}; Online.myAt = 0; Online.st.pending = 0; Online._resK = ''; // a guest from here on
    // dropSession retires the sign-in: its runs played before the account was known stay with that account when it is
    // known now, otherwise they are given up (the next sign-in may be someone else: pass CM b-P3-3)
    const gone = Online.dropSession(s, true);
    Online.save(); Online.emit();
    return gone; // false: another sign-in stored by another tab was kept
  },
  async deleteAccount() {
    // the account being deleted is the one signed in when the request is made: another tab may sign in elsewhere while
    // it is out, and that account's runs and sign-in must stay (pass CJ b-F1)
    const uid = Online.uid(), sid = Online.st.session && Online.st.session.sid;
    // only an account the server has named: the request deletes whatever account its token belongs to (pass CK b-P2-2)
    if (!uid) { Online.whoami(); return { ok: false, msg: 'The account is still being checked with the online service. Try again in a moment.' }; }
    try {
      const r = await Online.authed('POST', '/functions/v1/delete-account', {});
      if (r.switched) return { ok: false, msg: 'Another sign-in was made in another tab: nothing was deleted.' };
      if (r.status === 401 && !r.refreshFailed) return { ok: false, msg: 'Signed out: sign in again.' }; // the server ended the session (pass CX b-P4-2)
      if (r.status !== 200) return { ok: false, msg: 'The online service could not delete the account. Try again later.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable.' }; }
    // the deleted account's runs go; another account's, and runs played signed out (any later sign-in may send them), stay (pass CG b9)
    const cur = Online.st.session;
    if (!cur || (cur.sid || '') === (sid || '')) { Online.st.session = null; Online.st.name = ''; }
    Online.st.queue = Online.st.queue.filter((x) => (x.uid ? x.uid !== uid : !x.sid || x.sid !== sid));
    Online.results = {}; Online.boards = {}; Online.my = {}; Online.myAt = 0; Online._resK = Online.resKey(); Online.save(); Online.emit();
    return { ok: true, msg: 'Online account and scores deleted.' };
  },

  // ---- submissions: the best run of each board waits in the queue until it is sent (signed in and online). A board key
  // is the day ('2026-12-18') for the Daily Challenge, else the mode, 'timetrial-<s>' or 'weekly-<week>'
  // (a run on a chosen course, a seed link or Same seed, is not ranked: run.seeded)
  RANKED: ['classic', 'hardcore', 'timetrial', 'rooftop', 'nojump', 'precision', 'daily', 'weekly'], // as RANKED_MODES (modes.js)
  // an unranked run (2.1: the main menu's switch, up to three revives) has its own boards: the same key with 'u-' in front
  boardOf(run) {
    if (!run) return null;
    const u = run.unranked ? 'u-' : '';
    if (run.mode === 'daily') return run.dailyKey ? u + run.dailyKey : null;
    if (!(typeof RANKED_MODES !== 'undefined' ? RANKED_MODES : Online.RANKED).includes(run.mode)) return null;
    if (run.mode === 'weekly') return u + 'weekly-' + run.weekKey;
    if (run.mode === 'timetrial') return u + 'timetrial-' + run.timeLimit;
    return u + run.mode;
  },
  unranked(k) { return /^u-/.test(String(k)); },
  base(k) { return String(k).replace(/^u-/, ''); }, // the ranked board's key
  isDay(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k)); },
  kOf(e) { return e.board || e.day; }, // a queued run's board (runs queued before 1.17 are all Daily)
  label(k) {
    if (Online.unranked(k)) return Online.label(Online.base(k)) + ' · Unranked';
    if (Online.isDay(k)) return k === localDateKey() ? "Today's Daily Challenge" : 'Daily Challenge ' + k;
    if (/^weekly-/.test(k)) return 'Weekly Challenge ' + k.slice(7).replace(/^\d{4}-/, '');
    return Modes.label(k);
  },
  eligible(run) { return Online.enabled() && run && !!Online.boardOf(run) && run.competitive !== false && !run.seeded && run.rec && !run.rec.full && !run.debugUsed && run.rec.inputs.length > 1; },
  recent(day) { const y = new Date(); y.setDate(y.getDate() - 1); return day >= localDateKey(y); }, // older days are closed on the server
  // a queued run still worth sending: a Daily run of today or yesterday, a Weekly run of this week or yesterday's (their
  // boards close on the server). Any other run waits as long as it takes: a guest is told that it is kept until they sign
  // in, and it was gone after a week (2.1.10)
  fresh(x) {
    if (!x.board || Online.isDay(Online.base(x.board))) return Online.recent(x.day);
    if (!/^weekly-/.test(Online.base(x.board))) return true;
    const y = new Date(); y.setDate(y.getDate() - 1); const wk = Online.base(x.board).slice(7); return wk === isoWeekKey() || wk === isoWeekKey(y);
  },
  // takes the runs out of the queue whose day or week is over. A signed-in player is told (theirs were to be sent when the
  // service is back); a guest was told how long the run is kept
  expire() {
    const old = Online.st.queue.filter((x) => !Online.fresh(x)); if (!old.length) return;
    Online.st.queue = Online.st.queue.filter(Online.fresh);
    for (const x of old) if (x.uid || x.sid) Online.gaveUp(x, /^weekly-/.test(Online.base(Online.kOf(x))) ? 'week' : 'day');
  },
  // A waiting run that will never be ranked: the player is told why (day, week, old, check, no), once for all runs given up at the same time, and not
  // over a run in progress. Not for the run on the results screen, which says so itself. (2.1.10: it went without a word)
  gaveUp(x, why) {
    if (typeof UI === 'undefined' || !UI.toast || !Online.mine(x)) return;
    const run = Main.run; if (UI.current === 'results' && run && Online.boardOf(run) === Online.kOf(x) && Main.lastSummary && Main.lastSummary.score === x.clientScore) return;
    const G = Online._gone || (Online._gone = { n: 0, why }); G.n++; if (G.why !== why) G.why = '';
    const tell = () => {
      if (Main.playing() || Main.state === 'dying') { Online._goneT = setTimeout(tell, 2000); return; }
      Online._gone = null;
      const w = { day: ['its day is over', 'their day is over'], week: ['its week is over', 'their week is over'], old: ['it is from an older version of the game', 'they are from an older version of the game'], check: ['the server could not check it', 'the server could not check them'], no: ['the server did not accept it', 'the server did not accept them'] }[G.why];
      UI.toast((G.n === 1 ? 'A waiting run could not be ranked' : `${G.n} waiting runs could not be ranked`) + (w ? ': ' + w[G.n === 1 ? 0 : 1] : '') + '.', 'Online leaderboards');
    };
    clearTimeout(Online._goneT); Online._goneT = setTimeout(tell, 300);
  },
  // results (sent / below / kept…) belong to the sign-in they were made under: another account's verified best must
  // not keep this account's run from being sent (another tab signed in, or a refresh adopted it: pass CD b-L1)
  ownResults() {
    // keyed by the sign-in id (kept across refreshes and the account look-up); signed-out results (runs any sign-in may
    // send) are kept when someone signs in
    const k = Online.resKey();
    if (Online._resK != null && k !== Online._resK) {
      // a guest's waiting runs stay shown through the sign-in that will send them (here or in another tab): only the
      // run and that it waits, never an account's answer (pass CV b-P3-1)
      const keep = {};
      if (Online._resK === '' && k) for (const b in Online.results) { const r = Online.results[b]; if (r && (r.status === 'queued' || r.status === 'kept')) keep[b] = { status: r.status, run: r.run }; }
      Online.results = keep; Online.boards = {}; Online.my = {}; Online.myAt = 0;
    }
    Online._resK = k;
  },
  // the default names' forms, also with other separators or none ("Player.ABCDEF12" beside "Player-ABCDEF12": pass CU b-P4-6)
  defaultForm(n) { return /^(player[0-9a-f]{8}|p[0-9a-f]{16})$/i.test(String(n).toLowerCase().replace(/[ ._-]/g, '')); },
  resKey() { const s = Online.st && Online.st.session; return s ? String(s.sid || '') : ''; },
  // (`until`: not sent before that time, see hold)
  submit(run, score, until) {
    if (!Online.eligible(run)) return false;
    Online.ownResults();
    const e = { day: run.mode === 'daily' ? run.dailyKey : run.day, gen: COURSE_GEN, sim: typeof SIM_REV === 'string' ? SIM_REV : '', version: VERSION, inputs: run.rec.inputs.join(''), clientScore: score, at: Date.now(), uid: Online.uid(), sid: Online.signedIn() && !Online.uid() ? Online.st.session.sid || '' : '', fails: 0 }; if (until) e.retryAt = until;
    if (run.mode !== 'daily') { e.board = Online.boardOf(run); e.mode = run.mode; if (run.mode === 'weekly') e.week = run.weekKey; else e.seed = run.seed; if (run.mode === 'timetrial') e.tt = run.timeLimit; }
    else if (run.unranked) { e.board = Online.boardOf(run); e.mode = 'daily'; } // an unranked Daily run goes to the every-mode endpoint (2.1)
    if (run.unranked) e.unranked = true;
    // an identity of its own, also when a parked run ends for good in the very millisecond in which it was queued or taken out
    { const taken = new Set((Online.st.done || []).concat(Online.st.queue.map(Online.qid))); while (taken.has(Online.qid(e))) e.at++; }
    const K = Online.kOf(e);
    // the same day and player: the account, or before it is known the sign-in (a signed-out run and a waiting run of a
    // sign-in replaced each other: pass CC b-6)
    // one waiting run per game logic too: a better run of an older version must not be replaced by a lower one of this
    // version (if the server is still on the older logic, the older run is the one it accepts: pass CJ b-F2)
    const same = Online.slot(e);
    Online.expire();
    const q = Online.st.queue, old = Online.best(q.filter(same)); // (two tabs may each have queued one)
    const res = Online.results[K];
    // a waiting run is kept over a lower new one only if both were played on the same game logic: an older version's run
    // may be refused by an updated server, and the new one would be lost with it (pass CH b-F1)
    // (when it is this very run, parked and then booked by another page, it takes its own place, and need not wait any longer)
    const again = old && old.inputs === e.inputs && old.clientScore === e.clientScore && old.seed === e.seed;
    if (old && !again && old.clientScore >= e.clientScore && (old.sim || '') === (e.sim || '') && old.gen === e.gen) { Online.results[K] = Object.assign({}, res, { status: 'kept', run: score }); }
    else if (res && Number.isFinite(res.best) && res.best >= score) { // whatever the last answer said (pass CG b8)
       Online.results[K] = Object.assign({}, res, { status: 'below', run: score }); }
    else { Online.st.queue = q.filter((x) => !same(x)).concat([e]); Online._just = { e, t: Date.now() }; Online.results[K] = { status: 'queued', run: score }; }
    // waiting runs share this site's storage with the save: together they keep under about 1.5 million characters. The
    // oldest waiting run goes first, never the one just made (pass CS b-P4-10)
    { const Q = Online.st.queue, size = () => Q.reduce((n, x) => n + String(x.inputs || '').length, 0);
      while (Q.length > 1 && size() > Online.QUEUE_CHARS) { const old = Q.filter((x) => x !== e).sort((a, b) => (Number(!!Online.mine(a)) - Number(!!Online.mine(b))) || a.at - b.at)[0]; if (!old) break; if (Online.mine(old) && typeof UI !== 'undefined' && UI.toast) UI.toast('An older run waiting to be sent was dropped to make room on this device.', 'Online'); /* other accounts' runs go first, and the player is told (pass CU b-P4-2) */ Q.splice(Q.indexOf(old), 1); const k = Online.kOf(old); if (Online.results[k] && Online.results[k].status === 'queued' && k !== K) delete Online.results[k]; } }
    Online.save(); Online.emit(); Online.flush();
    return true;
  },
  best(list) { return list.reduce((a, x) => (!a || x.clientScore > a.clientScore ? x : a), undefined); },
  slot(e) { const K = Online.kOf(e); return (x) => Online.kOf(x) === K && (x.uid || '') === e.uid && (e.uid || (x.sid || '') === e.sid) && (x.sim || '') === e.sim && x.gen === e.gen; },
  // Two tabs that store their runs within the same few milliseconds do not know of each other's yet, and the later write has
  // the last word: this tab's newest run, gone from the list right after it was queued although nobody took it out, is put
  // back (2.1.10)
  justNow() { const j = Online._just; return j && Math.abs(Date.now() - j.t) <= 1000 && !(Online.st.done || []).includes(Online.qid(j.e)) ? j.e : null; },
  putBack() {
    const e = Online.justNow(); if (!e || Online.st.queue.some((x) => Online.qid(x) === Online.qid(e))) return;
    const same = Online.slot(e), o = Online.best(Online.st.queue.filter(same)); if (o && o.clientScore >= e.clientScore) return;
    Online.st.queue = Online.st.queue.filter((x) => !same(x)).concat([e]); Online.save();
  },
  // A crashed run that may still go on, stored in case the phone throws its hidden page away (Main.park): queued as if it
  // had ended there, but not sent for two minutes. `release` takes it out again, and puts back what it had replaced (2.1.10)
  hold(run, score) {
    if (!Online.eligible(run)) return null;
    Online.ownResults(); const was = Online.st.queue, K = Online.boardOf(run), line = Online.results[K], sign = Online.resKey(), id = Online.qid, until = Date.now() + 120e3, inputs = run.rec.inputs.join('');
    Online.submit(run, score, until);
    const now = new Set(Online.st.queue.map(id));
    // (runs another page has queued, unknown here until now, come into the list with the same step: they are not taken out with this one)
    return { K, line, sign, own: Online.results[K], added: Online.st.queue.filter((x) => x.retryAt === until && x.clientScore === score && x.inputs === inputs), gone: was.filter((x) => !now.has(id(x)) && Online.fresh(x)) };
  },
  release(h) {
    if (!h || h.out) return; h.out = true; h.added.forEach(Online.takeOut); // (once: what it had replaced is not put back twice)
    const out = h.added.map(Online.qid); Online.st.queue = Online.st.queue.filter((x) => !out.includes(Online.qid(x))).concat(h.gone);
    // the line about this board as it was before; not when someone else has signed in meanwhile, in another tab, nor over a newer answer
    if (h.sign === Online.resKey() && (!Online.results[h.K] || Online.results[h.K] === h.own)) { if (h.line) Online.results[h.K] = h.line; else delete Online.results[h.K]; }
    Online.save(); Online.emit(); Online.flush();
  },
  async flush() {
    if (!Online.enabled() || Online.busy || !Online.signedIn() || !Online.st.queue.length) return;
    Online.ownResults();
    if (!Online.lease()) { Online.wakeAt(Number((Store.get(Online.LOCK, null) || {}).until) || 0); return; } // another tab is sending: look again when its lock ends (pass CB b-L3)
    Online.busy = true; let sent = false;
    try {
      // a run is sent only by the account it was played under (or by whoever signs in, for a run played signed out)
      const mine = Online.mine;
      // entries are removed by identity, not position: another tab may reload the queue while a request is out
      // ... by time played, score and board: another tab's account look-up may fill in the run's uid meanwhile (pass CK b-P4-2), and
      // two runs may have been queued in the same millisecond (the better one was dropped with the one that had been sent, 2.1.10)
      const is = (e) => { const g = Online.qid(e); return (x) => Online.qid(x) === g; };
      const drop = (e) => { const it = is(e); Online.st.queue = Online.st.queue.filter((x) => !it(x)); Online.takeOut(e); };
      for (;;) {
        if (!Online.signedIn()) break;
        Online.expire();
        const e = Online.st.queue.find((x) => mine(x) && !Online.waits(x)); if (!e) break;
        if (!Online.uid()) { Online.whoami(); break; } // the account is not known yet: look it up (once), sending follows it (pass CB b-L1)
        if (!Online.lease()) break;
        let r;
        // a refresh may adopt another tab's session for a different account: never send this run with it (pass BZ b-5)
        if (e.uid && Online.st.session && Online.st.session.exp && Date.now() > Online.st.session.exp - 60e3) { await Online.refresh(); if (Online.uid() !== e.uid) break; }
        const sid0 = Online.st.session && Online.st.session.sid;
        const K = Online.kOf(e);
        const body = e.board ? { mode: e.mode, seed: e.seed, tt: e.tt, week: e.week, gen: e.gen, version: e.version, inputs: e.inputs, clientScore: e.clientScore }
          : { day: e.day, gen: e.gen, version: e.version, inputs: e.inputs, clientScore: e.clientScore };
        if (e.board && e.mode === 'daily') body.day = e.day;
        if (e.unranked) body.unranked = true;
        if (e.sim) body.sim = e.sim;
        try { r = await Online.authed('POST', e.board ? '/functions/v1/submit-run' : '/functions/v1/submit-daily', body); } catch (x) { r = null; }
        // the answer belongs to the sign-in that sent it: if another one was stored meanwhile (another tab), it is not
        // written into that sign-in's results (pass CE b-L1)
        Online.ownResults(); const R = Online.st.session && Online.st.session.sid === sid0 ? Online.results : {};
        // counted on the entry as it is now: another tab's write may have reloaded the queue during the request (BW F3)
        // ... or, if a better run of the same day replaced it meanwhile, on that one: a wait set only on the replaced run left
        // the new one with no timer (pass CG b7)
        const cur = Online.st.queue.find(is(e))
          || Online.st.queue.find((x) => Online.kOf(x) === K && (x.uid || '') === (e.uid || '') && (e.uid || (x.sid || '') === (e.sid || '')) && (x.sim || '') === (e.sim || '') && x.gen === e.gen) || e;
        // only the function's own failure on this run counts toward giving it up: its JSON error (500) without retry, or the
        // platform's resource-limit answer (546). An outage never does: the function's retry: true (pass CD b-L2), and any
        // other 5xx from the gateway or runtime (502/503/504 pages, a boot error during a redeploy: pass CO b-2)
        const counted = !!r && (r.status === 546 || (r.status === 500 && !!r.data && typeof r.data === 'object' && typeof r.data.error === 'string' && !r.data.retry));
        if (counted) { e.fails = cur.fails = (Number(cur.fails) || 0) + 1; }
        if (!r || (r.status >= 500 && (!counted || e.fails < Online.MAX_FAILS)) || r.status === 429 || r.status === 0) { // retried later, after a wait
          cur.tries = (Number(cur.tries) || 0) + 1; cur.retryAt = Date.now() + Online.backoff(cur.tries); cur.net = !r || r.status === 0;
          if (R[K]) { R[K].status = 'queued'; delete R[K].wait; }
          break;
        }
        if (r.switched) break; // the stored session is another account's now: this run waits for its own (pass CA b-1)
        if (r.status === 401 && r.refreshFailed) { cur.tries = (Number(cur.tries) || 0) + 1; cur.retryAt = Date.now() + Online.backoff(cur.tries); if (R[K]) R[K].status = 'queued'; break; } // (pass CA b-2)
        if (r.status === 401) break; // signed out: kept until the player signs in again
        // the server runs other game logic (pass CG b1): a server behind this page keeps the run until it is updated (or the
        // day closes); a page behind the server can never be ranked: the player is told to reload
        if (r.status === 409 && r.data && r.data.error === 'update') {
          // the day's result shown is another run's (one of this version, waiting or sent): it is not overwritten (pass CJ b-F4)
          const other = R[K] && R[K].run !== e.clientScore;
          if (Online.newer(e.version, r.data.version)) {
            cur.tries = (Number(cur.tries) || 0) + 1; cur.retryAt = Date.now() + Online.backoff(99); cur.net = false;
            if (!other) R[K] = Object.assign({}, R[K], { status: 'queued', run: e.clientScore, wait: 'update' });
            continue; // its wait set, other runs due now are still tried (one the server's version accepts: pass CK b-P4-1)
          }
          drop(e); Online.save();
          if (!other) R[K] = e.version === VERSION ? { status: 'rejected', run: e.clientScore, reason: 'this page is out of date: reload it', reload: true } : { status: 'rejected', run: e.clientScore, reason: 'played on an older version of the game' };
          if (e.version !== VERSION) Online.gaveUp(e, 'old');
          continue;
        }
        drop(e); Online.save(); // at once: another tab's write would otherwise bring the sent run back mid-flush (pass CF b-F4)
        if (r.status >= 500) { R[K] = { status: 'rejected', run: e.clientScore, reason: 'the server could not check it' }; Online.gaveUp(e, 'check'); continue; }
        if (!e.uid) e.uid = Online.uid();
        const d = r.data || {};
        R[K] = r.status === 200 && d.ok ? { status: 'sent', run: e.clientScore, score: d.score, best: d.best, rank: d.rank, flagged: !!d.flagged, at: Date.now() }
          : { status: 'rejected', run: e.clientScore, reason: String(d.message || d.error || r.status).slice(0, 80) };
        delete Online.boards[K];
        if (r.status === 200 && d.ok) sent = true;
        else Online.gaveUp(e, d.error === 'day closed' ? 'day' : d.error === 'week closed' ? 'week' : 'no');
      }
    } finally { Online.busy = false; Online.save(); Online.unlease(); Online.emit(); Online.wake(); if (sent) Online.syncMine(); } // the ranks of every board follow a verified run
  },
  // a run waiting after a failed send is tried again when its wait ends, without needing a page load, another run or
  // a tab event (pass BY b-1); one timer, at most every 30 min (the longest wait)
  wake() {
    clearTimeout(Online._wakeT); Online._wakeT = null;
    // only this account's runs, and only once the account is known (the look-up flushes by itself): a run another
    // account left waiting must not wake this tab every 250 ms (pass BZ b-1)
    if (!Online.enabled() || !Online.signedIn() || !Online.uid()) return;
    const mine = Online.st.queue.filter(Online.mine);
    let t = Math.min(...mine.filter(Online.waits).map((x) => Number(x.retryAt)), Infinity);
    // a run ready now while another tab holds the send lock: look again when the lock ends (a storage event used to
    // cancel that timer, leaving the run until some other event: pass CC b-3)
    const l = Store.get(Online.LOCK, null);
    if (l && l.id !== Online.tab && Online.ahead(l.until, Online.TIMEOUT * 5) && mine.some((x) => !Online.waits(x))) t = Math.min(t, Number(l.until));
    if (t !== Infinity) Online.wakeAt(t);
  },
  // one timer: a flush at time t (the earliest asked for wins); used for waits and for another tab's send lock (pass CB b-L3)
  wakeAt(t) {
    if (!Online.enabled() || !Online.signedIn() || !(t > Date.now())) return;
    if (Online._wakeT && Online._wakeAtT <= t) return;
    clearTimeout(Online._wakeT); Online._wakeAtT = t;
    Online._wakeT = setTimeout(() => { Online._wakeT = null; Online.flush(); }, clamp(t - Date.now() + 250, 250, 1800e3));
  },
  // one board's rows (the public views: display names and scores only), best first; anyone may read them
  boardPath(k) {
    return (Online.isDay(k) ? '/rest/v1/daily_board?day_key=eq.' : '/rest/v1/mode_board?board=eq.') + encodeURIComponent(k) + '&gen=eq.' + encodeURIComponent(COURSE_GEN);
  },
  rowsOf(data) { return data.map((x) => ({ name: cpSlice(x.display_name || '?', 24), score: Math.max(0, Math.floor(Number(x.score) || 0)), dist: Math.floor(Number(x.dist) || 0), time: Number(x.time_s) || 0 })); },
  async board(day, force) {
    const c = Online.boards[day];
    if (c && !force && Date.now() - c.at < 30e3) return c.rows;
    const r = await Online.req('GET', Online.boardPath(day) + '&order=score.desc,verified_at.asc&limit=50&select=display_name,score,dist,time_s');
    if (r.status !== 200 || !Array.isArray(r.data)) throw new Error('board ' + r.status);
    const rows = Online.rowsOf(r.data.slice(0, 50));
    Online.boards[day] = { rows, at: Date.now() };
    return rows;
  },
  meName() { return Online.signedIn() && Online.st.name ? Online.st.name.toLowerCase() : null; }, // names are unique (any case)
  // The player's own row among the rows read of board k, or -1. The board carries no account ids, so the row is the one
  // that holds the player's verified best there (this run's answer, else my_scores): under the player's name, or, when
  // the name is unknown or was changed on another device, the only row with that score at the verified rank. A row that
  // only has the remembered name is not enough: another player may have taken a name this player gave up (passes CR
  // b-P4, CS b-P3-1). A tie that cannot be told apart is left unmarked.
  mineAt(rows, k) {
    if (!Online.signedIn()) return -1;
    const v = Online.bestAt(k);
    if (!v) return -1;
    const me = Online.meName(), c = [];
    rows.forEach((r, i) => { if (r.score === v.score) c.push(i); });
    const named = c.filter((i) => me && rows[i].name.toLowerCase() === me);
    if (named.length === 1) return named[0];
    // (when the best known here is out of date and another player holds that score at that rank, their row is marked
    // until the sync answers; a renamed account looks the same from here, so this is accepted: pass CT b-P4-3)
    if (c.length === 1 && c[0] === v.rank - 1) return c[0];
    return -1;
  },
  // the player's verified best on board k as far as this page knows: the server's answer to a run sent from here (also
  // kept when a later run was below it) or my_scores, whichever is higher; my_scores may have been read just before
  // the server recorded that run (pass CT b-P3-1)
  // (only the signed-in account's, pass CU b-P2-1; at an equal score the later read wins: the rank of an answer from an
  // hour ago is older than my_scores read since, pass CU b-P2-2)
  bestAt(k) {
    Online.ownResults();
    if (!Online.signedIn()) return null;
    const res = Online.results[k], my = Online.my[k];
    const r = res && (res.status === 'sent' || res.status === 'below') && Number.isFinite(res.best) ? { rank: res.rank, score: res.best } : null;
    if (!(r && my)) return r || my || null;
    if (my.score !== r.score) return my.score > r.score ? my : r;
    return (Online.myAt || 0) >= (res.at || 0) ? my : r;
  },
  // the name and the verified bests are read again when a board is shown, at most every 30 s: another device may have
  // renamed the account or set a better score (pass CS b-P3-1, b-P3-4). Never waited for.
  freshen() { if (Online.signedIn() && Online.uid() && Date.now() - (Online.myAt || 0) > 30e3 && !Online._syncing) Online.syncMine(); },
  // where a score stands on board k, from the real board only (nothing is made up): the top 10, the player's own
  // verified row when signed in, and the rows next to the position. score: this run's score (a guest's, or a run not sent).
  //   { top, mine: { rank, score, verified } | null, near: [{ rank, name, score, me, run }], next: { name, score, gap } | null,
  //     would: rank this score would take (unverified, said as such) | null, total: rows read, more: the board may hold more }
  async standing(k, score, force) {
    const rows = await Online.board(k, force), me = Online.meName();
    const out = { top: rows.slice(0, 10).map((r, i) => Object.assign({ rank: i + 1, me: !!me && r.name.toLowerCase() === me }, r)), mine: null, near: [], next: null, would: null, total: rows.length, more: rows.length >= 50 };
    const res = Online.results[k], my = Online.bestAt(k);
    const at = Online.mineAt(rows, k);
    for (const t of out.top) t.me = false;
    if (at >= 0 && at < 10) out.top[at].me = true;
    Online.freshen();
    if (at >= 0) out.mine = { rank: at + 1, score: rows[at].score, verified: true };
    else if (my) out.mine = { rank: my.rank || null, score: my.score, verified: true };
    const ref = out.mine ? out.mine.score : score;
    // a run the server refused has no place on the board, and no row or gap is shown for it (passes CS b-P4-2, CT b-P4-2)
    if (!out.mine && res && res.status === 'rejected' && res.run === score) { out.refused = true; return out; } // (this run's refusal, not an earlier run's: pass CU b-P4-3)
    if (!Number.isFinite(ref)) return out;
    if (at >= 0) {
      for (let i = Math.max(0, at - 2); i <= Math.min(rows.length - 1, at + 2); i++) out.near.push(Object.assign({ rank: i + 1, me: i === at }, rows[i]));
      if (at > 0) out.next = { name: rows[at - 1].name, score: rows[at - 1].score, gap: rows[at - 1].score - rows[at].score + 1 };
    } else {
      // where ref would sit among the rows read (ties: an earlier verified run stays ahead)
      let pos = rows.findIndex((r) => r.score < ref); if (pos < 0) pos = rows.length;
      if (pos < rows.length || !out.more) {
        if (!out.mine) out.would = pos + 1;
        for (let i = Math.max(0, pos - 2); i < Math.min(rows.length, pos + 2); i++) out.near.push(Object.assign({ rank: i + 1, me: false }, rows[i]));
        // (not when the verified best is among the rows read but could not be told from a tie: no second row for it, pass CS b-P4-1)
        if (!(out.mine && rows.some((r) => r.score === ref))) out.near.splice(Math.min(2, pos), 0, { rank: out.mine ? out.mine.rank : pos + 1, name: out.mine ? Online.st.name || 'You' : 'This run', score: ref, me: true, run: !out.mine });
        if (pos > 0) out.next = { name: rows[pos - 1].name, score: rows[pos - 1].score, gap: rows[pos - 1].score - ref + 1 };
      } else {
        // below the 50 read: the two rows just above it, asked for directly
        try {
          const r = await Online.req('GET', Online.boardPath(k) + '&score=gt.' + Math.floor(ref) + '&order=score.asc,verified_at.desc&limit=2&select=display_name,score,dist,time_s');
          if (r.status === 200 && Array.isArray(r.data) && r.data.length) {
            const above = Online.rowsOf(r.data).reverse();
            for (const a of above) out.near.push(Object.assign({ rank: null, me: false }, a));
            out.next = { name: above[above.length - 1].name, score: above[above.length - 1].score, gap: above[above.length - 1].score - ref + 1 };
          }
        } catch (e) { /* the top 10 is still shown */ }
        out.near.push({ rank: out.mine ? out.mine.rank : null, name: out.mine ? Online.st.name || 'You' : 'This run', score: ref, me: true, run: !out.mine });
      }
    }
    return out;
  },
  // the results-screen line for a finished ranked run (day: its board key)
  statusText(day) {
    Online.ownResults();
    let r = Online.results[day];
    if (!r) return '';
    const when = Online.isDay(day) ? 'today' : 'on this board';
    // the rank as last read (a sync since the answer may have a newer one at the same best: pass CU b-P2-2)
    if ((r.status === 'sent' || r.status === 'below') && Number.isFinite(r.best)) { const b = Online.bestAt(day); if (b && b.score === r.best && b.rank) r = Object.assign({}, r, { rank: b.rank }); }
    // the rank is the player's best run's: said with the best when this run is below it (pass CE b-L3)
    if (r.status === 'sent') return `Online: verified ${fmtNum(r.score)}${r.best > r.score ? ` · your best ${when} ${fmtNum(r.best)}${r.rank ? `, rank ${fmtNum(r.rank)}` : ''}` : r.rank ? ` · rank ${fmtNum(r.rank)} ${when}` : ''}${r.flagged ? ' · flagged for review' : ''}`;
    if (r.status === 'below') return `Online: your verified best ${when} is ${fmtNum(r.best)}${r.rank ? ` (rank ${fmtNum(r.rank)})` : ''}; this run was not sent`;
    if (r.status === 'kept') return `Online: a better run ${Online.isDay(day) ? 'of today' : 'on this board'} is waiting to be sent`;
    if (r.status === 'rejected') return 'Online: the server did not accept this run (' + r.reason + ')';
    if (r.wait === 'update') return 'Online: waiting for the leaderboard to update to this version (the run is kept)';
    if (Online.signedIn()) return r.status === 'queued' && Online.busy ? 'Online: sending this run for verification…' : 'Online: waiting to send this run (it is sent when the service is reachable)';
    return 'Online: not ranked yet. Sign in or create an account to send this run for verification (it is kept on this device for now).';
  },
};
