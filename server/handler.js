// Leaderboard request handlers (phase 4), shared word for word by the Supabase Edge Functions (packaged into
// server/supabase/functions/_shared/game.mjs) and the Node tests. Plain script: no imports. Everything that touches
// the outside world is passed in:
//   verify(sub, now)            the verifier (verify-core.js)
//   store.user(token)           -> { id } for a valid access token, else null
//   store.allowSubmit(uid, n)   -> true (and logs this one) while the player has made fewer than n submissions in the last hour;
//                               a refused call is not logged
//   store.record(row)           -> { best, rank }: keeps the player's best verified score for the day, returns it and its rank
//   store.recordMode(row)       -> { best, rank }: the same for a mode board (1.17)
//   store.allowSignup(ipHash, perIp, total) -> true (and logs it) while fewer new accounts than the limits were made in the last hour
//   store.createUser(email, password, name) -> { id } for a new confirmed account named name, or { taken: true }
//   store.deleteUser(uid)       removes the account; profile, scores and submission log go with it
//   hash(text)                  -> hex SHA-256
// Each handler returns { status, body } with the same codes and JSON as server/mock.js.
const LB_LIMITS = { bodyBytes: 600000, submitsPerHour: 30, signupsPerIpHour: 5, signupsPerHour: 200 };
// username accounts (1.17): the sign-in name is also the first display name. Supabase Auth signs in by e-mail address,
// so each username maps to an address on a reserved, undeliverable domain (RFC 2606 .invalid): no e-mail is ever sent
const USERNAME_RE = /^[A-Za-z0-9_-]{3,20}$/;
const RESERVED_NAME = /^(player-[0-9a-f]{8}|p-[0-9a-f]{16})$/i;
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
    if (b.mode == null || b.mode === 'daily') return submitDaily(auth, bodyText, me);
    if (!(await store.allowSubmit(me.id, limits.submitsPerHour))) return err(429, 'too many submissions');
    const v = verifyRun({ mode: b.mode, seed: b.seed, tt: b.tt, week: b.week, gen: b.gen, sim: b.sim, inputs: b.inputs, clientScore: b.clientScore }, now());
    if (!v.ok && v.reason === 'update') return { status: 409, body: { error: 'update', message: 'the leaderboard runs another game version', version: v.version } };
    if (!v.ok) return err(422, v.reason);
    const r = await store.recordMode({ user_id: me.id, board: v.board, gen: String(b.gen), score: v.score, dist: v.dist, time_s: v.time, seed: v.seed,
      version: String(b.version || '').slice(0, 20), inputs_hash: await hash(String(b.inputs)), flagged: !!v.flagged });
    return { status: 200, body: { ok: true, board: v.board, score: v.score, dist: v.dist, time_s: v.time, best: r.best, rank: r.rank, flagged: !!v.flagged } };
  }
  // a new username account (no e-mail): limited per caller address (hashed with the day, kept a day) and in total
  async function createAccount(bodyText, ip) {
    if (typeof bodyText !== 'string' || bodyText.length > 2000) return err(413, 'body too large');
    let b; try { b = JSON.parse(bodyText); } catch (e) { return err(400, 'bad json'); }
    if (!b || typeof b !== 'object') return err(400, 'bad json');
    const name = typeof b.username === 'string' ? b.username.trim() : '';
    if (!USERNAME_RE.test(name) || RESERVED_NAME.test(name)) return err(400, 'bad username');
    if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 64) return err(400, 'bad password');
    const day = new Date(now()).toISOString().slice(0, 10);
    if (!(await store.allowSignup(await hash('signup|' + day + '|' + String(ip || '')), limits.signupsPerIpHour, limits.signupsPerHour))) return err(429, 'too many new accounts');
    const r = await store.createUser(loginEmail(name), b.password, name);
    if (!r || r.taken) return err(409, 'username taken');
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
if (typeof module !== 'undefined' && module.exports) module.exports = { createHandlers, LB_LIMITS, loginEmail, USERNAME_RE };
