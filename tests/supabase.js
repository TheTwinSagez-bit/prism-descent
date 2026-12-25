// Leaderboard phase 4 tests: the Edge Functions' packaged copy of the game logic (server/supabase/functions/_shared/
// game.mjs) is current and scores recordings exactly like server/verify.js; the shared request handlers return the
// mock backend's codes and keep the best verified score per player and day. If a Deno binary is available (on PATH,
// or DENO=/path/to/deno), the packaged module is also run under Deno and the Edge Functions are type-checked.
// The SQL migration is tested separately against a local PostgreSQL by tests/supabase-sql.sh.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { load } = require('./lib');
const { makeVerifier, loadGame } = require('../server/verify');
const { createHandlers, LB_LIMITS } = require('../server/handler');
const { buildServer, OUT } = require('../tools/build-server');
const G = load();
let pass = 0, fail = 0, finished = false;
// a promise that never settles empties the event loop: Node would exit quietly with code 0
process.on('exit', () => { if (!finished) { console.log('FAIL the test stopped before the end'); process.exitCode = 1; } });
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

const DAY = '2026-12-16', NOW = Date.parse(DAY + 'T12:00:00Z');
const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
// a Daily run recorded the way Main.record does (bot steering with seeded noise, jumps, fast falls)
function record(seed, maxSteps, crash) {
  const run = G.createRun('daily', S, null, { day: DAY }), st = run.st, ev = [], fx = [], rng = G.RNG(seed);
  const out = ['*' + String.fromCharCode(0x30 + 20, 0x30 + 3)];
  for (let i = 0; i < maxSteps && st.alive; i++) {
    const off = crash && i >= maxSteps - 1200, jump = !off && (G.Bot.wantJump(st, run.P) || rng.next() < 0.004);
    if (jump) G.Physics.requestJump(st);
    st.drop = !st.grounded && rng.next() < 0.25;
    const q = off ? 20 : G.RunRec.quant(G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.4);
    out.push(G.RunRec.enc(q, (jump ? 1 : 0) | (st.drop ? 2 : 0)));
    G.RunSim.step(run, q / 20, { lethal: run.lethal, invincible: false, sens: 1 }, ev, fx); fx.length = 0;
    G.Track.ensure(st.s + 200); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
  }
  G.RunSim.clock(run);
  return { inputs: out.join(''), score: G.Scoring.score(run) };
}

(async () => {
  // ---- the packaged module is current
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-sb-')), fresh = buildServer(path.join(tmp, 'game.mjs'));
  ok(fs.readFileSync(fresh, 'utf8') === fs.readFileSync(OUT, 'utf8'), 'game.mjs is out of date: run node tools/build.js');
  ok(fs.readFileSync(path.join(tmp, 'handler.mjs'), 'utf8') === fs.readFileSync(path.join(path.dirname(OUT), 'handler.mjs'), 'utf8'), 'handler.mjs is out of date: run node tools/build.js');
  // delete-account deploys without the game logic: only submit-daily may import game.mjs
  const fnDir = path.join(__dirname, '..', 'server/supabase/functions');
  ok(!/from\s+['"][^'"]*game\.mjs/.test(fs.readFileSync(path.join(fnDir, '_shared/serve.ts'), 'utf8') + fs.readFileSync(path.join(fnDir, 'delete-account/index.ts'), 'utf8')), 'delete-account must not import game.mjs');
  ok(!/from\s+['"][^'"]*game\.mjs/.test(fs.readFileSync(path.join(fnDir, 'create-account/index.ts'), 'utf8')), 'create-account must not import game.mjs');
  const M = await import(require('url').pathToFileURL(OUT).href);
  ok(M.G.VERSION === G.VERSION && M.G.COURSE_GEN === G.COURSE_GEN, 'packaged version ' + M.G.VERSION);

  // ---- the packaged verifier agrees with the Node verifier
  const V = makeVerifier(loadGame());
  const recs = [record('sb-a', 120 * 60, true), record('sb-b', 120 * 40, false), record('sb-c', 120 * 20, true)];
  for (const r of recs) {
    const sub = { day: DAY, gen: G.COURSE_GEN, inputs: r.inputs, clientScore: r.score };
    const a = V(sub, NOW), b = M.verify(sub, NOW);
    ok(a.ok && b.ok && JSON.stringify(a) === JSON.stringify(b) && b.score === r.score && !b.flagged, 'packaged verifier differs: ' + JSON.stringify([a.score, b.score, r.score]));
  }
  for (const sub of [null, { day: 'x' }, { day: DAY, gen: G.COURSE_GEN, inputs: '*D3' + '\u0100' }, { day: '2020-01-01', gen: G.COURSE_GEN, inputs: '*D3' }])
    ok(JSON.stringify(V(sub, NOW)) === JSON.stringify(M.verify(sub, NOW)) && !M.verify(sub, NOW).ok, 'rejections agree: ' + JSON.stringify(sub));
  // a recording that filled up while the run was still going is not ranked
  { const run = G.createRun('daily', S, null, { day: DAY }); run.st.alive = true; const fake = { DEFAULT_SAVE: G.DEFAULT_SAVE, COURSE_GEN: G.COURSE_GEN, Scoring: G.Scoring,
      createRun: () => run, RunRec: { MAX: 10, play: () => 10 } };
    ok(makeVerifier(fake)({ day: DAY, gen: G.COURSE_GEN, inputs: '*D3' }, NOW).reason === 'too long', 'a full recording of a run still going is refused'); }

  // ---- shared handlers with an in-memory store (same semantics as the SQL functions)
  const mem = () => {
    const users = new Map([['tok-a', { id: 'A' }], ['tok-b', { id: 'B' }]]), scores = new Map(), log = [];
    let t = 0;
    return { scores, log, deleted: [],
      async user(tok) { return users.get(tok) || null; },
      async allowSubmit(uid, n) { if (log.filter((u) => u === uid).length >= n) return false; log.push(uid); return true; },
      async record(r) { const k = r.user_id + '|' + r.day_key, o = scores.get(k); if (!o || r.score > o.score) scores.set(k, Object.assign({}, r, { at: ++t }));
        const me = scores.get(k), rows = [...scores.values()].filter((x) => x.day_key === r.day_key);
        return { best: me.score, rank: 1 + rows.filter((x) => x.score > me.score || (x.score === me.score && x.at < me.at)).length }; },
      async deleteUser(uid) { this.deleted.push(uid); for (const k of [...scores.keys()]) if (k.startsWith(uid + '|')) scores.delete(k); } };
  };
  const hash = async (s) => crypto.createHash('sha256').update(s).digest('hex');
  {
    const store = mem(), H = createHandlers({ verify: M.verify, store, hash, now: () => NOW });
    const body = (r, extra) => JSON.stringify(Object.assign({ day: DAY, gen: G.COURSE_GEN, version: G.VERSION, inputs: r.inputs, clientScore: r.score }, extra));
    let x = await H.submitDaily('', body(recs[0])); ok(x.status === 401, 'no token → 401');
    x = await H.submitDaily('Bearer nope', body(recs[0])); ok(x.status === 401, 'bad token → 401');
    x = await H.submitDaily('Bearer tok-a', 'x'.repeat(LB_LIMITS.bodyBytes + 1)); ok(x.status === 413, 'too large → 413');
    x = await H.submitDaily('Bearer tok-a', '{oops'); ok(x.status === 400, 'bad json → 400');
    x = await H.submitDaily('Bearer tok-a', body(recs[0], { gen: '0.1' })); ok(x.status === 422 && x.body.error === 'course version', 'old course → 422 ' + JSON.stringify(x));
    x = await H.submitDaily('Bearer tok-a', body(recs[1])); ok(x.status === 200 && x.body.score === recs[1].score && x.body.best === recs[1].score && x.body.rank === 1, 'first score ' + JSON.stringify(x));
    const lo = recs[0].score < recs[1].score ? recs[0] : recs[1], hi = lo === recs[0] ? recs[1] : recs[0];
    x = await H.submitDaily('Bearer tok-b', body(lo)); ok(x.status === 200 && x.body.rank === (lo === recs[1] ? 2 : 2), 'second player ranked ' + JSON.stringify(x.body));
    x = await H.submitDaily('Bearer tok-b', body(hi)); ok(x.status === 200 && x.body.best === hi.score, 'a better run replaces the best ' + JSON.stringify(x.body));
    x = await H.submitDaily('Bearer tok-b', body(lo)); ok(x.status === 200 && x.body.score === lo.score && x.body.best === hi.score, 'a worse run keeps the best ' + JSON.stringify(x.body));
    x = await H.submitDaily('Bearer tok-a', body(recs[1], { clientScore: recs[1].score + 5 })); ok(x.status === 200 && x.body.flagged === true && x.body.score === recs[1].score, 'a wrong client claim is flagged and the server score counts');
    ok(/^[0-9a-f]{64}$/.test(store.scores.get('A|' + DAY).inputs_hash), 'inputs hash stored');
    x = await H.deleteAccount('Bearer tok-b'); ok(x.status === 200 && store.deleted[0] === 'B' && !store.scores.has('B|' + DAY), 'delete account');
    x = await H.deleteAccount(''); ok(x.status === 401, 'delete without token → 401');
    let last; for (let i = 0; i < LB_LIMITS.submitsPerHour + 2; i++) last = await H.submitDaily('Bearer tok-a', body(recs[2]));
    ok(last.status === 429, 'rate limit → 429 ' + last.status);
  }

  // ---- tools/live-check.js (the live end-to-end check) still builds recordings the verifier accepts (dry run, no network)
  try { const o = execFileSync(process.execPath, [path.join(__dirname, '..', 'tools/live-check.js')], { env: Object.assign({}, process.env, { LIVE_DRY: '1' }), stdio: ['ignore', 'pipe', 'pipe'] }).toString(); ok(/live-check \(dry\)/.test(o), 'live-check dry run: ' + o); }
  catch (e) { ok(false, 'live-check dry run failed: ' + (e.stdout || e.message)); }

  // ---- the packaged all-mode verifier (1.17) agrees with the Node one, and the handlers route by mode
  {
    const { makeRunVerifier } = require('../server/verify-core'), VR = makeRunVerifier(loadGame());
    const enc = (q, f) => String.fromCharCode(0x30 + (q + 20) + 41 * f);
    let inp = '*' + String.fromCharCode(0x30 + 20, 0x33); for (let i = 0; i < 1500; i++) inp += enc(Math.round(Math.sin(i / 40) * 5), 0);
    const wk = G.isoWeekKey(new Date(NOW));
    for (const sub of [{ mode: 'classic', seed: 'ABCDEFGH' }, { mode: 'timetrial', tt: 30, seed: 'ABCDEFGH' }, { mode: 'weekly', week: wk }, { mode: 'rooftop', seed: 'ZZZZ2345' }]) {
      Object.assign(sub, { gen: G.COURSE_GEN, inputs: inp, clientScore: 0 });
      let a = VR(sub, NOW);
      // a recording that runs on after the crash is refused by both alike; cut it at the crash for the score check
      if (!a.ok) { let lo = 1, hi = 1500; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (VR(Object.assign({}, sub, { inputs: inp.slice(0, 3 + m) }), NOW).ok) lo = m; else hi = m - 1; } sub.inputs = inp.slice(0, 3 + lo); a = VR(sub, NOW); }
      const b = M.verifyRun(sub, NOW);
      ok(a.ok && b.ok && JSON.stringify(a) === JSON.stringify(b), 'packaged all-mode verifier differs for ' + sub.mode + ': ' + JSON.stringify([a, b]).slice(0, 200));
    }
    const calls = [];
    const store = { user: async (t) => (t === 'good' ? { id: 'u1' } : null), allowSubmit: async () => true, record: async (r) => (calls.push(['daily', r.day_key]), { best: r.score, rank: 1 }),
      recordMode: async (r) => (calls.push(['mode', r.board, r.seed]), { best: r.score, rank: 2 }), allowSignup: async (h, a, t, b) => (calls.push(['signup', h.length, h[0].length, a, t, b]), { slot: 7 }), signupDone: async (x) => calls.push(['done', x]),
      createUser: async (e, p, n) => (calls.push(['create', e, n]), n === 'taken_1' ? { taken: true } : n === 'weak_1' ? { bad: true } : { id: 'n1' }) };
    const Hd = M.createHandlers({ verify: M.verify, verifyRun: M.verifyRun, store, hash: async (x) => require('crypto').createHash('sha256').update(x).digest('hex'), now: () => NOW });
    const cls = await Hd.submitRun('Bearer good', JSON.stringify({ mode: 'classic', seed: 'ABCDEFGH', gen: G.COURSE_GEN, inputs: inp.slice(0, 300), clientScore: 1 }));
    const day = await Hd.submitRun('Bearer good', JSON.stringify({ day: DAY, gen: G.COURSE_GEN, inputs: recs[2].inputs, clientScore: recs[2].score }));
    const anon = await Hd.submitRun('', JSON.stringify({ mode: 'classic' }));
    ok(cls.status === 200 && cls.body.board === 'classic' && day.status === 200 && day.body.board === DAY && anon.status === 401 && calls[0][0] === 'mode' && calls[1][0] === 'daily', 'submitRun routes by mode: ' + JSON.stringify([cls.status, day.status, anon.status, calls]));
    // unranked (2.1): through the packaged handler an unranked Daily run goes to a mode board 'u-<day>' with its course seed,
    // an unranked Classic run to 'u-classic'; a ranked Daily run still goes to the Daily table
    calls.length = 0;
    const ud = await Hd.submitRun('Bearer good', JSON.stringify({ mode: 'daily', day: DAY, unranked: true, gen: G.COURSE_GEN, inputs: recs[2].inputs, clientScore: recs[2].score }));
    const uc = await Hd.submitRun('Bearer good', JSON.stringify({ mode: 'classic', seed: 'ABCDEFGH', unranked: true, gen: G.COURSE_GEN, inputs: inp.slice(0, 300), clientScore: 1 }));
    const rd = await Hd.submitRun('Bearer good', JSON.stringify({ mode: 'daily', day: DAY, gen: G.COURSE_GEN, inputs: recs[2].inputs, clientScore: recs[2].score }));
    ok(ud.status === 200 && ud.body.board === 'u-' + DAY && uc.status === 200 && uc.body.board === 'u-classic' && rd.status === 200 && rd.body.board === DAY
      && calls[0][0] === 'mode' && calls[0][1] === 'u-' + DAY && /^DAILY-/.test(calls[0][2]) && calls[1][1] === 'u-classic' && calls[2][0] === 'daily', 'unranked runs go on their own boards: ' + JSON.stringify([ud.body, uc.body, rd.body, calls]));
    const okAcct = await Hd.createAccount(JSON.stringify({ username: 'New_one', password: 'long enough' }), '1.2.3.4');
    const taken = await Hd.createAccount(JSON.stringify({ username: 'taken_1', password: 'long enough' }), '1.2.3.4');
    const bad = await Hd.createAccount(JSON.stringify({ username: 'x', password: 'long enough' }), '1.2.3.4');
    const created = calls.find((c) => c[0] === 'create');
    ok(okAcct.status === 200 && taken.status === 409 && bad.status === 400 && created[1] === 'new_one@players.prism-descent.invalid' && created[2] === 'New_one' && calls.find((c) => c[0] === 'signup')[2] === 64 && calls.filter((c) => c[0] === 'done').length === 1, 'createAccount: ' + JSON.stringify([okAcct.status, taken.status, bad.status, created]));
    // pass CQ: refusal reasons told apart, a refused password is 400, staff-like names refused before any attempt, IPv6 by /64,
    // and the hour before midnight UTC still counts after it
    const reasons = [];
    for (const why of ['caller', 'tries', 'total']) {
      const H = M.createHandlers({ verify: M.verify, store: Object.assign({}, store, { allowSignup: async () => ({ reason: why }) }), hash: async (x) => x, now: () => NOW });
      reasons.push((await H.createAccount(JSON.stringify({ username: 'Some_one', password: 'long enough' }), '1.2.3.4')).body.error);
    }
    ok(JSON.stringify(reasons) === JSON.stringify(['too many new accounts', 'too many attempts', 'busy']), 'sign-up refusals: ' + JSON.stringify(reasons));
    const weak = await Hd.createAccount(JSON.stringify({ username: 'weak_1', password: 'long enough' }), '1.2.3.4');
    const n0 = calls.length, staff = await Hd.createAccount(JSON.stringify({ username: 'The_Admin', password: 'long enough' }), '1.2.3.4');
    const fat = await Hd.createAccount(JSON.stringify({ username: 'Fat_one', password: '\u{1F600}'.repeat(19) }), '1.2.3.4');
    ok(weak.status === 400 && weak.body.error === 'bad password' && staff.status === 400 && staff.body.error === 'reserved username' && fat.status === 400 && calls.length === n0, 'refused names and passwords: ' + JSON.stringify([weak, staff, fat].map((x) => x.status)));
    const { ipKey, STAFF_NAME } = require('../server/handler.js');
    ok(ipKey('2001:db8:1:2:3:4:5:6') === '2001:db8:1:2::/64' && ipKey('2001:DB8:1:2::9') === '2001:db8:1:2::/64' && ipKey('2001:db8::1') === '2001:db8:0:0::/64' && ipKey('::ffff:10.1.2.3') === '10.1.2.3' && ipKey(' 10.1.2.3 ') === '10.1.2.3' && ipKey('fe80::1%eth0') === 'fe80:0:0:0::/64', 'ipKey');
    ok(['Admin', 'the_mod7', 'Moderators', 'Official', 'PrismDescent', 'prism-descent_x', 'TheTwinSagez', 'twin sagez'].every((x) => STAFF_NAME.test(x)) && ['Admin.', 'A dmin', 'Adm1n', 'M0d_7', '5taff', 'Twin.Sagez', 'Pr1sm Descent', '0wner', 'Suppor7', 'Supp0r7'].every((x) => STAFF_NAME.test(x)) && !['Modest', 'Adminton', 'Devon', 'Prism Ace', 'Stafford', 'Sagez', 'Modest Dev0n', 'Dev1n', '12345'].some((x) => STAFF_NAME.test(x)), 'staff names');
    const seen = [], H2 = M.createHandlers({ verify: M.verify, store: Object.assign({}, store, { allowSignup: async (h) => (seen.push(h), { slot: 1 }) }), hash: async (x) => x, now: () => Date.parse('2026-12-20T00:30:00Z') });
    await H2.createAccount(JSON.stringify({ username: 'Late_one', password: 'long enough' }), '2001:db8:1:2:aaaa::1');
    ok(JSON.stringify(seen[0]) === JSON.stringify(['signup|2026-12-20|2001:db8:1:2::/64', 'signup|2026-12-19|2001:db8:1:2::/64']), 'sign-up keys: ' + JSON.stringify(seen));
  }

  // ---- 2.1.10: a run that waited on a device through an update is still accepted: what the current game logic does not know
  // goes to the earlier releases of _shared/older.ts (withOlder)
  {
    const mod = (sim, gen, VERSION) => { const v = (s) => (s.sim !== sim ? { ok: false, reason: 'update', version: VERSION } : s.bad ? { ok: false, reason: 'bad inputs' } : { ok: true, by: sim }); return { G: { COURSE_GEN: gen, SIM_REV: sim, VERSION }, verify: v, verifyRun: v }; };
    for (const what of ['verify', 'verifyRun']) {
      const v = M.withOlder(mod('new', '1.9', '9.9.9'), [mod('b', '1.9', '9.8.0'), mod('a', '1.9', '9.7.0'), mod('z', '1.8', '9.0.0')], what), by = (s) => { const r = v(s, NOW); return r.ok ? r.by : r.reason + (r.version ? ' ' + r.version : ''); };
      const got = [{ sim: 'new' }, { sim: 'b' }, { sim: 'a' }, { sim: 'a', bad: true }, { sim: 'new', bad: true }, { sim: 'z' }, { sim: 'x' }].map(by);
      ok(JSON.stringify(got) === JSON.stringify(['new', 'b', 'a', 'bad inputs', 'bad inputs', 'update 9.9.9', 'update 9.9.9']), `withOlder (${what}): each run by its own release; a refusal stands; other courses and unknown versions get the current release's answer: ` + JSON.stringify(got));
    }
    // how far back a revive may go in a run of an earlier release: what lies on the way counts again, and those releases set no
    // limit. This one's logic without its safe spots stands for one: every revive goes back to the start. (The longest way back of
    // an honest run in simulations: 1,186 m, a rider beside the middle of the track; it must pass)
    {
      const O = load(); O.SIM_REV = 'old'; O.Physics._goodSpot = () => false; const T = require('../server/verify');
      const old = { G: O, verify: T.makeVerifier(O), verifyRun: T.makeRunVerifier(O) }, make = O.createRun;
      const ride = (m) => { const run = O.createRun('classic', S, 'ABCDEFGH'), st = run.st, ev = [], fx = [], out = ['*D3'];
        const step = (q, j) => { if (j) O.Physics.requestJump(st); out.push(O.RunRec.enc(q, j ? 1 : 0)); O.RunSim.step(run, q / 20, { lethal: true, invincible: false, sens: 1 }, ev, fx); fx.length = 0; O.Track.ensure(st.s + 200); };
        while (st.alive && st.s < m) step(O.RunRec.quant(O.Bot.steer(st, run.P)), O.Bot.wantJump(st, run.P));
        for (let i = 0; i < 1500 && st.alive; i++) step(20, false);
        const back = Math.round(st.s - st.lastSafe.s); out.push('!'); O.RunSim.revive(run); for (let i = 0; i < 60; i++) step(0, false); O.RunSim.clock(run);
        return { back, sub: { mode: 'classic', seed: 'ABCDEFGH', gen: G.COURSE_GEN, sim: 'old', version: '9.0.0', inputs: out.join(''), clientScore: O.Scoring.score(run) } }; };
      const near = ride(1200), far = ride(1800), alone = [near, far].map((r) => old.verifyRun(r.sub, NOW)), v = M.withOlder(M, [old], 'verifyRun'), got = [near, far].map((r) => v(r.sub, NOW));
      ok(near.back > 1186 && near.back < M.MAX_BACK && far.back > M.MAX_BACK && alone.every((r) => r.ok && r.revives === 1 && !r.flagged), 'two runs of an earlier release, revived over less and over more than the limit: ' + JSON.stringify([near.back, far.back, M.MAX_BACK, alone]));
      ok(got[0].ok && got[0].score === alone[0].score && got[0].revives === 1 && !got[1].ok && got[1].reason === 'bad inputs', 'only the first is accepted: ' + JSON.stringify(got));
      M.withOlder(M, [old], 'verify'); ok(O.createRun !== make && O.limitedBack === true, 'the limit is set once for a release that serves both functions');
    }
    const text = (f) => fs.readFileSync(path.join(fnDir, f), 'utf8'), cur = /const SIM_REV = '([0-9a-f]+)'/.exec(fs.readFileSync(OUT, 'utf8'))[1];
    ok(/handlers\(game\.withOlder\(game, older, 'verify'\), game\.withOlder\(game, older, 'verifyRun'\)\)/.test(text('submit-run/index.ts')) && /handlers\(game\.withOlder\(game, older, 'verify'\)\)/.test(text('submit-daily/index.ts')), 'both submit functions accept the earlier releases');
    const olds = [...text('_shared/older.ts').matchAll(/import \* as (v\d+) from 'https:\/\/raw\.githubusercontent\.com\/TheTwinSagez-bit\/prism-descent\/([0-9a-f]{40})\/server\/supabase\/functions\/_shared\/game\.mjs';.*SIM_REV ([0-9a-f]{16})/g)].map((m) => ({ name: m[1], sha: m[2], sim: m[3] }));
    ok(olds.length >= 1 && text('_shared/older.ts').includes(`export const older = [${olds.map((o) => o.name).join(', ')}];`), 'older.ts names whole commits and exports each: ' + JSON.stringify(olds));
    ok(olds.every((o) => o.sim !== cur), 'the current game logic is not in older.ts: ' + cur);
    // the releases themselves, where the repository's history is at hand (CI clones only the last commit)
    const real = [];
    for (const o of olds) {
      let src; try { src = execFileSync('git', ['show', o.sha + ':server/supabase/functions/_shared/game.mjs'], { cwd: path.join(__dirname, '..'), maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { continue; }
      const f = path.join(tmp, o.name + '.mjs'); fs.writeFileSync(f, src); real.push(Object.assign({}, o, { M: await import(require('url').pathToFileURL(f).href) }));
    }
    if (real.length === olds.length) {
      const M2 = { G: M.G, verify: M.withOlder(M, real.map((o) => o.M), 'verify'), verifyRun: M.withOlder(M, real.map((o) => o.M), 'verifyRun') };
      const enc = (q, f) => String.fromCharCode(0x30 + (q + 20) + 41 * f), wave = (n, k) => { let x = ''; for (let i = 0; i < n; i++) x += enc(Math.round(Math.sin(i / k) * 7), 0); return x; };
      for (const o of real) {
        ok(o.M.G.SIM_REV === o.sim && o.M.G.COURSE_GEN === M.G.COURSE_GEN, `${o.name} is the release its comment names: ` + o.M.G.SIM_REV);
        // a Classic run with a revive and a Daily run, as that release plays them: ridden into the crash, revived, ridden into the next
        const long = (sub, from, more) => { let lo = 0, hi = more.length; const good = (n) => o.M.verifyRun(Object.assign({}, sub, { inputs: from + more.slice(0, n) }), NOW).ok; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (good(m)) lo = m; else hi = m - 1; } return from + more.slice(0, lo); };
        const sub = { mode: 'classic', seed: 'ABCDEFGH', gen: G.COURSE_GEN, sim: o.sim, version: o.M.G.VERSION, clientScore: 0 };
        sub.inputs = long(sub, '*D3', wave(4000, 40)); sub.inputs = long(sub, sub.inputs + '!', wave(4000, 55)); const own = o.M.verifyRun(sub, NOW); sub.clientScore = own.score;
        const a = o.M.verifyRun(sub, NOW), b = M2.verifyRun(sub, NOW), alone = M.verifyRun(sub, NOW);
        ok(a.ok && a.revives === 1 && a.ended !== 'quit' && !a.flagged && JSON.stringify(a) === JSON.stringify(b) && alone.reason === 'update', `a revived Classic run of ${o.M.G.VERSION} counts as that release scored it; the current logic alone refuses it: ` + JSON.stringify([a.score, a.revives, a.ended, b.score, alone.reason]));
        const d = { day: DAY, gen: G.COURSE_GEN, sim: o.sim, clientScore: 0 }; d.inputs = long(Object.assign({ mode: 'daily' }, d), '*D3', wave(3000, 40)); d.clientScore = o.M.verify(d, NOW).score;
        const da = o.M.verify(d, NOW), db = M2.verify(d, NOW); ok(da.ok && !da.flagged && JSON.stringify(da) === JSON.stringify(db), `a Daily run of ${o.M.G.VERSION}: ` + JSON.stringify([da.score, db.score]));
      }
      const x = M2.verifyRun({ mode: 'classic', seed: 'ABCDEFGH', gen: G.COURSE_GEN, sim: '0123456789abcdef', inputs: '*D3A', clientScore: 0 }, NOW); ok(!x.ok && x.reason === 'update' && x.version === M.G.VERSION, 'an unknown version is told the current one: ' + JSON.stringify(x));
    } else console.log(`supabase: ${olds.length - real.length} of ${olds.length} earlier releases are not in this clone's history; their own runs were not re-played`);
  }

  // ---- under Deno (when available): the same scores, and the Edge Functions type-check
  const deno = process.env.DENO || (() => { try { return execFileSync('which', ['deno']).toString().trim(); } catch (e) { return ''; } })();
  if (deno) {
    const recFile = path.join(tmp, 'recs.json'), probe = path.join(tmp, 'probe.mjs');
    fs.writeFileSync(recFile, JSON.stringify(recs.map((r) => ({ day: DAY, gen: G.COURSE_GEN, inputs: r.inputs, clientScore: r.score }))));
    fs.writeFileSync(probe, `const M = await import(${JSON.stringify(require('url').pathToFileURL(OUT).href)});\nconst subs = JSON.parse(await Deno.readTextFile(${JSON.stringify(recFile)}));\nconsole.log(JSON.stringify(subs.map((s) => M.verify(s, ${NOW}))));\n`);
    const out = JSON.parse(execFileSync(deno, ['run', '--allow-read', probe]).toString());
    ok(out.every((o, i) => o.ok && o.score === recs[i].score && JSON.stringify(o) === JSON.stringify(V(JSON.parse(fs.readFileSync(recFile))[i], NOW))), 'Deno scores differ: ' + JSON.stringify(out.map((o) => o.score)));
    const fns = path.join(__dirname, '..', 'server/supabase/functions');
    try { execFileSync(deno, ['check', path.join(fns, 'submit-daily/index.ts'), path.join(fns, 'delete-account/index.ts'), path.join(fns, 'submit-run/index.ts'), path.join(fns, 'create-account/index.ts')], { stdio: 'pipe' }); ok(true); }
    catch (e) { ok(false, 'deno check: ' + (e.stderr || e.stdout || e.message).toString().slice(0, 600)); }
    // the server key: the platform's new secret key first, the legacy service-role key only as a fallback
    const kp = path.join(tmp, 'keys.mjs');
    fs.writeFileSync(kp, `const { serverKey } = await import(${JSON.stringify(require('url').pathToFileURL(path.join(fns, '_shared/serve.ts')).href)});\nconst E = (o) => ({ get: (k) => o[k] });\nconsole.log(JSON.stringify([serverKey(E({ SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', SUPABASE_SERVICE_ROLE_KEY: 'legacy' })), serverKey(E({ SUPABASE_SECRET_KEYS: '{"other":"sb_secret_o"}' })), serverKey(E({ SUPABASE_SERVICE_ROLE_KEY: 'legacy' })), serverKey(E({ SUPABASE_SECRET_KEYS: 'not json', SUPABASE_SERVICE_ROLE_KEY: 'legacy' })), serverKey(E({}))]));\n`);
    const keys = JSON.parse(execFileSync(deno, ['run', '--allow-read', '--allow-env', '--allow-net', '--allow-sys', kp], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim().split('\n').pop());
    ok(JSON.stringify(keys) === JSON.stringify(['sb_secret_x', 'sb_secret_o', 'legacy', 'legacy', '']), 'serverKey: ' + JSON.stringify(keys));
  } else console.log('supabase: no Deno binary found; Deno checks skipped (set DENO=/path/to/deno)');
  fs.rmSync(tmp, { recursive: true, force: true });
  finished = true;
  console.log(`supabase: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.stack); process.exit(1); });
