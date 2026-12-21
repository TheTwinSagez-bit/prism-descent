// Leaderboard request handlers (phase 4), shared word for word by the Supabase Edge Functions (packaged into
// server/supabase/functions/_shared/game.mjs) and the Node tests. Plain script: no imports. Everything that touches
// the outside world is passed in:
//   verify(sub, now)            the verifier (verify-core.js)
//   store.user(token)           -> { id } for a valid access token, else null
//   store.allowSubmit(uid, n)   -> true (and logs this one) while the player has made fewer than n submissions in the last hour;
//                               a refused call is not logged
//   store.record(row)           -> { best, rank }: keeps the player's best verified score for the day, returns it and its rank
//   store.recordMode(row)       -> { best, rank }: the same for a mode board (1.17)
//   store.allowSignup(hashes, perIp, tries, total) -> { slot } (an attempt logged under hashes[0]) while the caller (any of
//                               hashes: today's and the previous hour's day) made fewer than perIp new accounts and tries
//                               attempts, and everyone fewer than total new accounts, in the last hour; else { reason:
//                               'caller' | 'tries' | 'total' }. An attempt counts as an account only once signupDone(slot)
//                               marks it (or for a short while, so parallel calls cannot pass together): a taken name costs a try
//   store.signupDone(slot)      marks the attempt as a new account
//   store.createUser(email, password, name) -> { id } for a new confirmed account named name, { taken: true }, or
//                               { bad: true } when the auth service refuses the password (a permanent 4xx, pass CQ b-P3-4)
//   store.deleteUser(uid)       removes the account; profile, scores and submission log go with it
//   hash(text)                  -> hex SHA-256
// Each handler returns { status, body } with the same codes and JSON as server/mock.js.
// new accounts per caller and hour: 10 (a school or family behind one address shares it, pass CQ b-P2-1), 30 attempts
const LB_LIMITS = { bodyBytes: 600000, submitsPerHour: 30, signupsPerIpHour: 10, signupTriesPerIpHour: 30, signupsPerHour: 200 };
// username accounts (1.17): the sign-in name is also the first display name. Supabase Auth signs in by e-mail address,
// so each username maps to an address on a reserved, undeliverable domain (RFC 2606 .invalid): no e-mail is ever sent
const USERNAME_RE = /^[A-Za-z0-9_-]{3,20}$/;
const RESERVED_NAME = { test: (n) => /^(player[0-9a-f]{8}|p[0-9a-f]{16})$/i.test(String(n).toLowerCase().replace(/[ ._-]/g, '')) }; // the default forms with any separators (pass CU b-P4-6)
// names that could pass for the game's own staff or its developer (pass CQ b-P3-3); the database refuses them as display
// names too (profiles_reserved_names). An account that already had one before 1.17.2 keeps it.
// Matched on a folded form (pass CR b-P4): lower case, separators removed, a trailing number dropped, look-alike digits
// read as letters, so "Admin.", "A dmin", "Adm1n" and "M0d_7" are caught too. The database's trigger folds the same way.
const STAFF_FOLDED = /^(the)?(admins?|administrators?|moderators?|mods?|official|staff|support|system|developers?|devs?|owner)$|prismdescent|twinsagez/;
// Tried with and without the trailing number, so "Admin7" and "Suppor7" are both caught (pass CS b-P4-3).
function staffFold(name, keepTail) { const b = String(name).toLowerCase().replace(/[ ._-]/g, ''); return (keepTail ? b : b.replace(/[0-9]+$/, '')).replace(/[013457]/g, (c) => 'oieast'['013457'.indexOf(c)]); }
const STAFF_NAME = { test: (name) => STAFF_FOLDED.test(staffFold(name)) || STAFF_FOLDED.test(staffFold(name, true)) };
// the caller key for the limit on new accounts: an IPv4 address as it is, an IPv6 address by its /64 (one connection
// usually holds a whole /64, pass CQ b-P2-1), an IPv4-mapped IPv6 address as its IPv4 address
function ipKey(ip) {
  ip = String(ip || '').trim().toLowerCase().replace(/%.*$/, '');
  if (ip.indexOf(':') < 0) return ip;
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip); if (m) return m[1];
  let g;
  if (ip.indexOf('::') >= 0) { const [a, b] = ip.split('::'); const hs = a ? a.split(':') : [], ts = b ? b.split(':') : []; g = hs.concat(new Array(Math.max(0, 8 - hs.length - ts.length)).fill('0'), ts); }
  else g = ip.split(':');
  return g.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(':') + '::/64';
}
// bcrypt, which Supabase Auth uses, reads at most 72 bytes of a password
function pwBytes(pw) { return new TextEncoder().encode(pw).length; }
function loginEmail(username) { return String(username).toLowerCase() + '@players.prism-descent.invalid'; }
function createHandlers({ verify, verifyRun = (_sub, _now) => ({ ok: false, reason: 'unavailable' }), store, hash, now = () => Date.now(), limits = LB_LIMITS }) {
  const err = (status, msg) => ({ status, body: { error: msg, message: msg } });
  const bearer = (h) => { const m = /^Bearer (\S+)$/.exec(h || ''); return m ? m[1] : null; };
  async function who(auth) { const t = bearer(auth); return t ? store.user(t) : null; }
  // every ranked mode (1.17): the Daily Challenge as before, the other modes on their own boards
  async function submitRun(auth, bodyText) {
    if (typeof bodyText !== 'string' || bodyText.length > limits.bodyBytes) return err(413, 'body too large');
    const me = await who(auth); if (!me) return err(401, 'not signed in');
    let b; try { b = JSON.parse(bodyText); } catch (e) { return err(400, 'bad json'); }
    if (!b || typeof b !== 'object') return err(400, 'bad json');
    // a ranked Daily run has its own table; an unranked one (2.1) goes on an unranked mode board
    if ((b.mode == null || b.mode === 'daily') && b.unranked !== true) return submitDaily(auth, bodyText, me);
    if (!(await store.allowSubmit(me.id, limits.submitsPerHour))) return err(429, 'too many submissions');
    const v = verifyRun({ mode: b.mode, seed: b.seed, tt: b.tt, week: b.week, day: b.day, gen: b.gen, sim: b.sim, inputs: b.inputs, clientScore: b.clientScore, unranked: b.unranked === true }, now());
    if (!v.ok && v.reason === 'update') return { status: 409, body: { error: 'update', message: 'the leaderboard runs another game version', version: v.version } };
    if (!v.ok) return err(422, v.reason);
    const r = await store.recordMode({ user_id: me.id, board: v.board, gen: String(b.gen), score: v.score, dist: v.dist, time_s: v.time, seed: v.seed,
      version: String(b.version || '').slice(0, 20), inputs_hash: await hash(String(b.inputs)), flagged: !!v.flagged });
    return { status: 200, body: { ok: true, board: v.board, score: v.score, dist: v.dist, time_s: v.time, best: r.best, rank: r.rank, flagged: !!v.flagged } };
  }
  // a new username account (no e-mail): limited per caller (its address, by /64 for IPv6, hashed with the day; the log is
  // kept a day) and in total. A taken name costs an attempt, not one of the caller's new accounts (pass CQ b-P2-1)
  async function createAccount(bodyText, ip) {
    if (typeof bodyText !== 'string' || bodyText.length > 2000) return err(413, 'body too large');
    let b; try { b = JSON.parse(bodyText); } catch (e) { return err(400, 'bad json'); }
    if (!b || typeof b !== 'object') return err(400, 'bad json');
    const name = typeof b.username === 'string' ? b.username.trim() : '';
    if (!USERNAME_RE.test(name) || !/[A-Za-z0-9]/.test(name) || RESERVED_NAME.test(name)) return err(400, 'bad username'); // (a letter or digit: pass CT b-P4-5)
    if (STAFF_NAME.test(name)) return err(400, 'reserved username');
    if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 64 || pwBytes(b.password) > 72) return err(400, 'bad password');
    // today's key and the one an hour ago: the hour before midnight UTC still counts after it (pass CQ b-P4-6)
    const key = ipKey(ip), t = now(), d0 = new Date(t).toISOString().slice(0, 10), d1 = new Date(t - 3600e3).toISOString().slice(0, 10);
    const h0 = await hash('signup|' + d0 + '|' + key), hashes = d1 === d0 ? [h0] : [h0, await hash('signup|' + d1 + '|' + key)];
    const g = await store.allowSignup(hashes, limits.signupsPerIpHour, limits.signupTriesPerIpHour, limits.signupsPerHour);
    if (!g || g.slot == null) {
      const why = g && g.reason;
      // the whole game's hourly limit is not this network's doing: said apart (pass CQ b-P2-1)
      if (why === 'total') return { status: 429, body: { error: 'busy', message: 'many new accounts were made in the last hour' } };
      return { status: 429, body: { error: why === 'tries' ? 'too many attempts' : 'too many new accounts', message: why === 'tries' ? 'too many attempts' : 'too many new accounts' } };
    }
    const r = await store.createUser(loginEmail(name), b.password, name);
    if (r && r.bad) return err(400, 'bad password');
    if (r && r.reserved) return err(400, 'reserved username'); // a rule only the database knows yet (pass CT b-P4-8)
    if (!r || r.taken) return err(409, 'username taken');
    try { await store.signupDone(g.slot); } catch (e) { /* the attempt still counts for a while; the account is made */ }
    return { status: 200, body: { ok: true, username: name } };
  }
  async function submitDaily(auth, bodyText, known) {
    if (typeof bodyText !== 'string' || bodyText.length > limits.bodyBytes) return err(413, 'body too large');
    const me = known || await who(auth); if (!me) return err(401, 'not signed in');
    let b; try { b = JSON.parse(bodyText); } catch (e) { return err(400, 'bad json'); }
    if (!b || typeof b !== 'object') return err(400, 'bad json');
    if (!(await store.allowSubmit(me.id, limits.submitsPerHour))) return err(429, 'too many submissions');
    const v = verify({ day: b.day, gen: b.gen, sim: b.sim, inputs: b.inputs, clientScore: b.clientScore }, now());
    if (!v.ok && v.reason === 'update') return { status: 409, body: { error: 'update', message: 'the leaderboard runs another game version', version: v.version } }; // (pass CG b1)
    if (!v.ok) return err(422, v.reason);
    const r = await store.record({ user_id: me.id, day_key: v.day, score: v.score, dist: v.dist, time_s: v.time, gen: String(b.gen),
      version: String(b.version || '').slice(0, 20), inputs_hash: await hash(String(b.inputs)), flagged: !!v.flagged });
    return { status: 200, body: { ok: true, day: v.day, board: v.day, score: v.score, dist: v.dist, time_s: v.time, best: r.best, rank: r.rank, flagged: !!v.flagged } };
  }
  async function deleteAccount(auth) {
    const me = await who(auth); if (!me) return err(401, 'not signed in');
    await store.deleteUser(me.id);
    return { status: 200, body: { ok: true } };
  }
  return { submitDaily, submitRun, createAccount, deleteAccount };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { createHandlers, LB_LIMITS, loginEmail, USERNAME_RE, STAFF_NAME, ipKey };
