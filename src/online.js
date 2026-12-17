// Online Daily leaderboard client (leaderboard phase 3; ONLINE_LEADERBOARD.md). Entirely optional: playing never needs
// it, and with no backend configured it stays off and nothing online is shown. It talks to a Supabase project (or the
// local mock, server/mock.js) with plain fetch, only when the player opens the online board, signs in, or finishes a
// Daily run while online play is set up. Every failure falls back silently to offline; queued runs wait in localStorage.
// The server re-simulates each submitted recording (server/verify.js) and its score is the one that counts.
// The owner fills in ONLINE_CONFIG (phase 4); both values are public by design (the anon key only allows what row-level
// security allows). ?online=local points the game at the mock on http://localhost:8787 for testing.
const ONLINE_CONFIG = { url: '', anonKey: '' };

const Online = {
  KEY: 'prism-descent-online',
  TIMEOUT: 8000,
  api: null, // { url, key, local } once configured
  st: null, // persisted: { session: { access, refresh, exp, uid } | null, name, queue: [{ day, gen, version, inputs, clientScore, at }] }
  results: {}, // day -> latest server answer for this device's submissions: { status, score, best, rank, flagged, reason }
  boards: {}, // day -> { rows, at } (last board fetched)
  busy: false,
  listeners: new Set(),

  init(search = location.search) {
    let url = ONLINE_CONFIG.url, key = ONLINE_CONFIG.anonKey, local = false;
    try { if (new URLSearchParams(search).get('online') === 'local') { url = 'http://localhost:8787'; key = 'local'; local = true; } } catch (e) { /* ignore */ }
    if (!url || !key) return false;
    Online.api = { url: String(url).replace(/\/+$/, ''), key, local };
    Online.load();
    const took = Online.takeRedirect();
    window.addEventListener('online', () => Online.flush());
    if (Online.st.queue.length && Online.signedIn()) setTimeout(() => Online.flush(), 1500);
    else if (!took && Online.signedIn() && !Online.st.session.uid) setTimeout(() => Online.whoami(), 1500); // an earlier look-up failed
    return true;
  },
  enabled() { return !!Online.api; },
  signedIn() { return !!(Online.st && Online.st.session && Online.st.session.access); },
  load() {
    const d = Store.get(Online.KEY, null) || {};
    const s = d.session && typeof d.session === 'object' && typeof d.session.access === 'string' ? d.session : null;
    const q = Array.isArray(d.queue) ? d.queue.filter((e) => e && typeof e.day === 'string' && typeof e.inputs === 'string') : [];
    Online.st = { session: s, name: typeof d.name === 'string' ? d.name.slice(0, 40) : '', queue: q };
  },
  save() { Store.set(Online.KEY, Online.st); },
  on(fn) { Online.listeners.add(fn); return () => Online.listeners.delete(fn); },
  emit() { for (const f of [...Online.listeners]) { try { f(); } catch (e) { Log.err(e, 'online listener'); } } },
  redirectUrl() { return pageUrl() + (Online.api.local ? '?online=local' : ''); },

  // one HTTP request; resolves { status, data } (data parsed when JSON), rejects on network failure or timeout
  async req(method, path, body, auth) {
    const A = Online.api, ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), Online.TIMEOUT) : 0;
    try {
      const h = { apikey: A.key, 'content-type': 'application/json' };
      h.authorization = 'Bearer ' + (auth && Online.signedIn() ? Online.st.session.access : A.key);
      const r = await fetch(A.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store' });
      const txt = await r.text(); let data = null;
      try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
      return { status: r.status, data };
    } finally { if (tm) clearTimeout(tm); }
  },
  // a request as the signed-in player: refreshes an expired session once; a dead session signs out locally
  async authed(method, path, body) {
    const s = Online.st.session; if (!s) return { status: 401, data: null };
    if (s.exp && Date.now() > s.exp - 60e3) await Online.refresh();
    let r = await Online.req(method, path, body, true);
    if (r.status === 401 && await Online.refresh()) r = await Online.req(method, path, body, true);
    if (r.status === 401) { Online.st.session = null; Online.save(); Online.emit(); }
    return r;
  },
  async refresh() {
    const s = Online.st.session; if (!s || !s.refresh) return false;
    let r; try { r = await Online.req('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }); } catch (e) { return false; }
    if (r.status !== 200 || !r.data || !r.data.access_token) { if (r.status >= 400 && r.status < 500) { Online.st.session = null; Online.save(); Online.emit(); } return false; }
    Online.setSession(r.data); return true;
  },
  setSession(d) {
    const uid = (d.user && d.user.id) || (Online.st.session && Online.st.session.uid) || '';
    Online.st.session = { access: String(d.access_token), refresh: String(d.refresh_token || ''), exp: Date.now() + (Number(d.expires_in) || 3600) * 1000, uid };
    Online.save();
  },

  // ---- sign-in by email link. The link returns to the game with the session in the URL fragment.
  async requestLink(email) {
    email = String(email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, msg: 'Enter a valid email address.' };
    try {
      const r = await Online.req('POST', '/auth/v1/otp?redirect_to=' + encodeURIComponent(Online.redirectUrl()), { email, create_user: true });
      if (r.status === 200) return { ok: true, msg: 'Check your email: the link signs you in here.' };
      if (r.status === 429) return { ok: false, msg: 'Too many requests. Try again in a minute.' };
      return { ok: false, msg: 'The online service refused the request.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable. Playing offline is unaffected.' }; }
  },
  takeRedirect() {
    const h = String(location.hash || '');
    if (!/[#&](access_token|error)=/.test(h)) return false;
    const p = new URLSearchParams(h.slice(1));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    if (p.get('error')) { Online.notice = 'Sign-in failed: ' + cpSlice(p.get('error_description') || p.get('error'), 120); return false; }
    Online.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in') });
    Online.notice = 'Signed in for online leaderboards.';
    Online.whoami();
    return true;
  },
  // who the session belongs to (and the profile name). A network failure or timeout (a slow device still busy starting
  // up can outlast the request timeout) is retried a few times with growing delays; a refused session is not.
  async whoami(attempt = 0) {
    const retry = () => { if (attempt < 3 && Online.signedIn()) setTimeout(() => Online.whoami(attempt + 1), [2000, 6000, 20000][attempt]); return false; };
    try {
      const r = await Online.authed('GET', '/auth/v1/user');
      if (r.status >= 500) return retry();
      if (r.status !== 200 || !r.data || !r.data.id) return false;
      Online.st.session.uid = String(r.data.id);
      const p = await Online.req('GET', '/rest/v1/profiles?id=eq.' + encodeURIComponent(r.data.id) + '&select=display_name');
      if (p.status === 200 && Array.isArray(p.data) && p.data[0]) Online.st.name = String(p.data[0].display_name || '').slice(0, 40);
      Online.save(); Online.emit(); Online.flush();
      return true;
    } catch (e) { Online.lastError = String(e && e.message || e).slice(0, 200); return retry(); }
  },
  async setName(name) {
    name = String(name || '').trim();
    if (name.length < 3 || name.length > 20 || !/^[A-Za-z0-9 _.-]+$/.test(name)) return { ok: false, msg: 'Use 3–20 letters, digits, spaces, dots, dashes or underscores.' };
    try {
      const r = await Online.authed('PATCH', '/rest/v1/profiles?id=eq.' + encodeURIComponent(Online.st.session.uid), { display_name: name });
      if (r.status === 204 || r.status === 200) { Online.st.name = name; Online.save(); Online.emit(); return { ok: true, msg: 'Name saved.' }; }
      return { ok: false, msg: r.status === 409 ? 'That name is taken.' : r.status === 401 ? 'Signed out: sign in again.' : 'The online service refused the name.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable.' }; }
  },
  async signOut() {
    const had = Online.signedIn();
    if (had) { try { await Online.req('POST', '/auth/v1/logout', undefined, true); } catch (e) { /* signing out locally is enough */ } }
    Online.st.session = null; Online.st.name = ''; Online.save(); Online.emit();
  },
  async deleteAccount() {
    try {
      const r = await Online.authed('POST', '/functions/v1/delete-account', {});
      if (r.status !== 200) return { ok: false, msg: 'The online service could not delete the account. Try again later.' };
    } catch (e) { return { ok: false, msg: 'Online service unreachable.' }; }
    Online.st = { session: null, name: '', queue: [] }; Online.results = {}; Online.save(); Online.emit();
    return { ok: true, msg: 'Online account and scores deleted.' };
  },

  // ---- Daily submissions: the best run of each day waits in the queue until it is sent (signed in and online)
  eligible(run) { return Online.enabled() && run && run.mode === 'daily' && run.rec && !run.rec.full && !run.debugUsed && run.rec.inputs.length > 1; },
  recent(day) { const y = new Date(); y.setDate(y.getDate() - 1); return day >= localDateKey(y); }, // older days are closed on the server
  submit(run, score) {
    if (!Online.eligible(run)) return false;
    const e = { day: run.dailyKey, gen: COURSE_GEN, version: VERSION, inputs: run.rec.inputs.join(''), clientScore: score, at: Date.now() };
    const q = Online.st.queue.filter((x) => Online.recent(x.day)), old = q.find((x) => x.day === e.day);
    const res = Online.results[e.day];
    if (old && old.clientScore >= e.clientScore) { Online.results[e.day] = Object.assign({}, res, { status: 'kept', run: score }); }
    else if (res && res.best >= score && res.status === 'sent') { Online.results[e.day] = Object.assign({}, res, { status: 'below', run: score }); }
    else { Online.st.queue = q.filter((x) => x.day !== e.day).concat([e]); Online.results[e.day] = { status: 'queued', run: score }; }
    Online.st.queue = Online.st.queue.filter((x) => Online.recent(x.day));
    Online.save(); Online.emit(); Online.flush();
    return true;
  },
  async flush() {
    if (!Online.enabled() || Online.busy || !Online.signedIn() || !Online.st.queue.length) return;
    Online.busy = true;
    try {
      while (Online.st.queue.length && Online.signedIn()) {
        const e = Online.st.queue[0];
        if (!Online.recent(e.day)) { Online.st.queue.shift(); continue; }
        let r;
        try { r = await Online.authed('POST', '/functions/v1/submit-daily', { day: e.day, gen: e.gen, version: e.version, inputs: e.inputs, clientScore: e.clientScore }); } catch (x) { r = null; }
        if (!r || r.status >= 500 || r.status === 429 || r.status === 0) { if (Online.results[e.day]) Online.results[e.day].status = 'queued'; break; } // retried later
        if (r.status === 401) break; // signed out: kept until the player signs in again
        Online.st.queue.shift();
        const d = r.data || {};
        Online.results[e.day] = r.status === 200 && d.ok ? { status: 'sent', run: e.clientScore, score: d.score, best: d.best, rank: d.rank, flagged: !!d.flagged }
          : { status: 'rejected', run: e.clientScore, reason: String(d.message || d.error || r.status).slice(0, 80) };
        delete Online.boards[e.day];
      }
    } finally { Online.busy = false; Online.save(); Online.emit(); }
  },
  async board(day, force) {
    const c = Online.boards[day];
    if (c && !force && Date.now() - c.at < 30e3) return c.rows;
    const r = await Online.req('GET', '/rest/v1/daily_board?day_key=eq.' + encodeURIComponent(day) + '&order=score.desc,verified_at.asc&limit=50&select=user_id,display_name,score,dist,time_s');
    if (r.status !== 200 || !Array.isArray(r.data)) throw new Error('board ' + r.status);
    const rows = r.data.slice(0, 50).map((x) => ({ uid: String(x.user_id || ''), name: cpSlice(x.display_name || '?', 24), score: Math.max(0, Math.floor(Number(x.score) || 0)), dist: Math.floor(Number(x.dist) || 0), time: Number(x.time_s) || 0 }));
    Online.boards[day] = { rows, at: Date.now() };
    return rows;
  },
  // the results-screen line for a finished Daily run
  statusText(day) {
    const r = Online.results[day];
    if (!r) return '';
    if (r.status === 'sent') return `Online: verified ${fmtNum(r.score)}${r.rank ? ` · rank ${r.rank} today` : ''}${r.best > r.score ? ` (your best ${fmtNum(r.best)})` : ''}${r.flagged ? ' · flagged for review' : ''}`;
    if (r.status === 'below') return `Online: your verified best today is ${fmtNum(r.best)}${r.rank ? ` (rank ${r.rank})` : ''}; this run was not sent`;
    if (r.status === 'kept') return 'Online: a better run of today is waiting to be sent';
    if (r.status === 'rejected') return 'Online: the server did not accept this run (' + r.reason + ')';
    return Online.signedIn() ? 'Online: waiting to send this run (it is sent when the service is reachable)' : 'Online: sign in (Settings → Online) to rank this run';
  },
};
