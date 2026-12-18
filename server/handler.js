// Leaderboard request handlers (phase 4), shared word for word by the Supabase Edge Functions (packaged into
// server/supabase/functions/_shared/game.mjs) and the Node tests. Plain script: no imports. Everything that touches
// the outside world is passed in:
//   verify(sub, now)            the verifier (verify-core.js)
//   store.user(token)           -> { id } for a valid access token, else null
//   store.allowSubmit(uid, n)   -> true (and logs this one) while the player has made fewer than n submissions in the last hour;
//                               a refused call is not logged
//   store.record(row)           -> { best, rank }: keeps the player's best verified score for the day, returns it and its rank
//   store.deleteUser(uid)       removes the account; profile, scores and submission log go with it
//   hash(text)                  -> hex SHA-256
// Each handler returns { status, body } with the same codes and JSON as server/mock.js.
const LB_LIMITS = { bodyBytes: 600000, submitsPerHour: 30 };
function createHandlers({ verify, store, hash, now = () => Date.now(), limits = LB_LIMITS }) {
  const err = (status, msg) => ({ status, body: { error: msg, message: msg } });
  const bearer = (h) => { const m = /^Bearer (\S+)$/.exec(h || ''); return m ? m[1] : null; };
  async function who(auth) { const t = bearer(auth); return t ? store.user(t) : null; }
  async function submitDaily(auth, bodyText) {
    if (typeof bodyText !== 'string' || bodyText.length > limits.bodyBytes) return err(413, 'body too large');
    const me = await who(auth); if (!me) return err(401, 'not signed in');
    let b; try { b = JSON.parse(bodyText); } catch (e) { return err(400, 'bad json'); }
    if (!b || typeof b !== 'object') return err(400, 'bad json');
    if (!(await store.allowSubmit(me.id, limits.submitsPerHour))) return err(429, 'too many submissions');
    const v = verify({ day: b.day, gen: b.gen, sim: b.sim, inputs: b.inputs, clientScore: b.clientScore }, now());
    if (!v.ok && v.reason === 'update') return { status: 409, body: { error: 'update', message: 'the leaderboard runs another game version', version: v.version } }; // (pass CG b1)
    if (!v.ok) return err(422, v.reason);
    const r = await store.record({ user_id: me.id, day_key: v.day, score: v.score, dist: v.dist, time_s: v.time, gen: String(b.gen),
      version: String(b.version || '').slice(0, 20), inputs_hash: await hash(String(b.inputs)), flagged: !!v.flagged });
    return { status: 200, body: { ok: true, day: v.day, score: v.score, dist: v.dist, time_s: v.time, best: r.best, rank: r.rank, flagged: !!v.flagged } };
  }
  async function deleteAccount(auth) {
    const me = await who(auth); if (!me) return err(401, 'not signed in');
    await store.deleteUser(me.id);
    return { status: 200, body: { ok: true } };
  }
  return { submitDaily, deleteAccount };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { createHandlers, LB_LIMITS };
