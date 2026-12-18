// Mock online backend (leaderboard phase 3). It implements the subset of the Supabase API the game's online client uses,
// with the same paths, headers and JSON shapes the hosted project will have (phase 4), so the client can be built and
// tested before the owner creates the project. Scores are verified by server/verify.js exactly as the Edge Function will.
// Nothing is persisted: the data lives in memory and is gone when the process ends. No email is sent: sign-in links are
// printed to the console (and kept in `mail` for tests).
//   node server/mock.js [port]        then open the game with ?online=local (the client allows only http://localhost:8787)
//   const { createMock } = require('./server/mock'); const m = createMock(); m.handle(method, url, headers, bodyText)
'use strict';
const crypto = require('crypto');
const { verify: realVerify } = require('./verify');

const LIMITS = { bodyBytes: 600000, submitsPerHour: 30, nameMin: 3, nameMax: 20, board: 100 };
const NAME_RE = /^[A-Za-z0-9 _.-]+$/;

function createMock(opts = {}) {
  const now = opts.now || (() => Date.now());
  const verify = opts.verify || realVerify;
  const anonKey = opts.anonKey || 'local';
  const db = { users: new Map(), byEmail: new Map(), tokens: new Map(), refresh: new Map(), scores: new Map(), submits: new Map() };
  const mail = [];
  const tok = () => crypto.randomBytes(16).toString('hex');
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, prefer', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS' };
  const res = (status, body) => ({ status, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: body === undefined ? '' : JSON.stringify(body) });
  const err = (status, msg) => res(status, { error: msg, message: msg });

  function issue(uid) {
    const access = tok(), refresh = tok();
    db.tokens.set(access, { uid, exp: now() + 3600e3, refresh }); db.refresh.set(refresh, uid);
    return { access_token: access, refresh_token: refresh, expires_in: 3600, token_type: 'bearer', user: { id: uid } };
  }
  function userOf(headers) {
    const h = headers.authorization || headers.Authorization || '';
    const m = /^Bearer (\S+)$/.exec(h); const t = m && db.tokens.get(m[1]);
    if (!t || t.exp < now() || !db.users.has(t.uid)) return null;
    return db.users.get(t.uid);
  }
  // one day's board, of one course version when gen is given (as the SQL view filtered by gen: pass CG b2)
  function board(day, gen) {
    const rows = [];
    for (const [k, s] of db.scores) if (k.endsWith('|' + day) && (gen == null || s.gen === gen)) rows.push(s);
    rows.sort((a, b) => b.score - a.score || a.verified_at - b.verified_at);
    return rows.map((s) => ({ user_id: s.user_id, display_name: db.users.get(s.user_id).display_name, score: s.score, dist: s.dist, time_s: s.time_s, day_key: s.day_key, gen: s.gen }));
  }
  function q(url) { const u = new URL(url, 'http://mock'); return { path: u.pathname, p: u.searchParams }; }
  const eq = (v) => (v && v.startsWith('eq.') ? v.slice(3) : null);

  function handle(method, url, headers = {}, bodyText = '') {
    const { path, p } = q(url);
    if (method === 'OPTIONS') return res(204);
    if ((headers.apikey || '') !== anonKey) return err(401, 'missing or wrong apikey');
    if (bodyText && bodyText.length > LIMITS.bodyBytes) return err(413, 'body too large');
    let body = {};
    if (bodyText) { try { body = JSON.parse(bodyText); } catch (e) { return err(400, 'bad json'); } }
    if (!body || typeof body !== 'object') return err(400, 'bad json');

    // ---- auth (GoTrue subset): magic link sign-in, refresh, user, logout
    if (method === 'POST' && path === '/auth/v1/otp') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return err(400, 'invalid email');
      let uid = db.byEmail.get(email);
      if (!uid) {
        uid = crypto.randomUUID(); db.byEmail.set(email, uid);
        db.users.set(uid, { id: uid, email, display_name: 'Player-' + uid.replace(/-/g, '').slice(0, 8).toUpperCase(), created_at: now() }); // the SQL default's form (pass BY)
      }
      const t = issue(uid), to = p.get('redirect_to') || 'http://localhost/';
      const link = `${to}#access_token=${t.access_token}&refresh_token=${t.refresh_token}&expires_in=${t.expires_in}&token_type=bearer&type=magiclink`;
      mail.push({ email, link });
      if (opts.log) opts.log(`sign-in link for ${email}: ${link}`);
      return res(200, {});
    }
    if (method === 'POST' && path === '/auth/v1/token' && p.get('grant_type') === 'refresh_token') {
      const uid = db.refresh.get(String(body.refresh_token || ''));
      if (!uid || !db.users.has(uid)) return err(400, 'invalid refresh token');
      db.refresh.delete(String(body.refresh_token));
      return res(200, issue(uid));
    }
    if (method === 'GET' && path === '/auth/v1/user') {
      const u = userOf(headers); if (!u) return err(401, 'not signed in');
      return res(200, { id: u.id, email: u.email });
    }
    if (method === 'POST' && path === '/auth/v1/logout') {
      // as GoTrue with scope=local: this sign-in's refresh token is revoked too (pass CC b-P2)
      const m = /^Bearer (\S+)$/.exec(headers.authorization || ''), t = m && db.tokens.get(m[1]);
      if (t) { db.tokens.delete(m[1]); if (t.refresh) db.refresh.delete(t.refresh); }
      return res(204);
    }

    // ---- REST (PostgREST subset): the public board view and the player's own profile
    if (method === 'GET' && path === '/rest/v1/daily_board') {
      const day = eq(p.get('day_key')); if (!day) return err(400, 'day_key=eq. required');
      const lim = Math.min(LIMITS.board, Math.max(1, Number(p.get('limit')) || 50));
      // as the SQL view: names and scores only, no account ids (pass BX b-7)
      return res(200, board(day, eq(p.get('gen'))).slice(0, lim).map(({ user_id, ...row }) => row));
    }
    if (path === '/rest/v1/profiles') {
      const id = eq(p.get('id')); const u = db.users.get(id);
      // a player reads only their own profile (row-level security; pass BX b-7)
      if (method === 'GET') { const me = userOf(headers); return res(200, u && me && me.id === u.id ? [{ id: u.id, display_name: u.display_name }] : []); }
      if (method === 'PATCH') {
        const me = userOf(headers); if (!me) return err(401, 'not signed in');
        const rep = /return=representation/.test(String(headers.prefer || ''));
        if (!u || me.id !== u.id) return rep ? res(200, []) : res(204); // as PostgREST with row-level security: no row matches, nothing changes (pass CA b)
        const name = String(body.display_name == null ? '' : body.display_name).trim();
        if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax || !NAME_RE.test(name)) return err(400, 'invalid display name');
        for (const o of db.users.values()) if (o.id !== me.id && o.display_name.toLowerCase() === name.toLowerCase()) return err(409, 'name taken');
        me.display_name = name; return rep ? res(200, [{ display_name: name }]) : res(204);
      }
    }

    // ---- Edge Functions: verified submission and account deletion
    if (method === 'POST' && path === '/functions/v1/submit-daily') {
      const me = userOf(headers); if (!me) return err(401, 'not signed in');
      const hour = Math.floor(now() / 3600e3), rk = me.id + '|' + hour, n = (db.submits.get(rk) || 0) + 1;
      if (n > LIMITS.submitsPerHour) return err(429, 'too many submissions'); db.submits.set(rk, n); // refused calls are not counted (BV11)
      const v = verify({ day: body.day, gen: body.gen, sim: body.sim, inputs: body.inputs, clientScore: body.clientScore }, now());
      if (!v.ok && v.reason === 'update') return res(409, { error: 'update', message: 'the leaderboard runs another game version', version: v.version }); // as handler.js (pass CG b1)
      if (!v.ok) return err(422, v.reason);
      const key = me.id + '|' + v.day, old = db.scores.get(key);
      if (!old || v.score > old.score || old.gen !== body.gen) { // a run on a newer course replaces one on the old (pass CG b2)
        db.scores.set(key, { user_id: me.id, day_key: v.day, score: v.score, dist: v.dist, time_s: v.time, gen: body.gen, version: String(body.version || ''),
          inputs_hash: crypto.createHash('sha256').update(String(body.inputs)).digest('hex'), verified_at: now(), flagged: v.flagged });
      }
      const best = db.scores.get(key), rank = board(v.day, best.gen).findIndex((r) => r.user_id === me.id) + 1;
      return res(200, { ok: true, day: v.day, score: v.score, dist: v.dist, time_s: v.time, best: best.score, rank, flagged: v.flagged });
    }
    if (method === 'POST' && path === '/functions/v1/delete-account') {
      const me = userOf(headers); if (!me) return err(401, 'not signed in');
      for (const k of [...db.scores.keys()]) if (k.startsWith(me.id + '|')) db.scores.delete(k);
      for (const [t, v] of [...db.tokens]) if (v.uid === me.id) db.tokens.delete(t);
      for (const [t, v] of [...db.refresh]) if (v === me.id) db.refresh.delete(t);
      db.byEmail.delete(me.email); db.users.delete(me.id);
      return res(200, { ok: true });
    }
    return err(404, 'not found');
  }
  return { handle, mail, db, LIMITS };
}

if (require.main === module) {
  const http = require('http');
  const port = Number(process.argv[2]) || 8787;
  const m = createMock({ log: (s) => console.log(s) });
  http.createServer((req, rs) => {
    let b = ''; req.on('data', (c) => { b += c; if (b.length > LIMITS.bodyBytes + 10) req.destroy(); });
    req.on('end', () => {
      let r; try { r = m.handle(req.method, req.url, req.headers, b); } catch (e) { r = { status: 500, headers: { 'access-control-allow-origin': '*' }, body: '' }; console.error(e); }
      rs.writeHead(r.status, r.headers); rs.end(r.body);
    });
  }).listen(port, '127.0.0.1', () => console.log(`Prism Descent mock backend on http://localhost:${port} (in memory). Open the game with ?online=local`));
}
module.exports = { createMock, LIMITS };
