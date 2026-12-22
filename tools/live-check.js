// Live end-to-end check of the online leaderboard against a Supabase project (server/supabase/README.md). Not part of
// the automated suite: it needs the network and a throwaway account. The check makes the account itself through
// create-account (1.17), with a username and a password read from a file (never an argument):
//   LIVE_URL=https://<ref>.supabase.co LIVE_KEY=sb_publishable_... LIVE_USER=<username> LIVE_PW_FILE=<file> node tools/live-check.js
// (LIVE_EMAIL=<address> instead of LIVE_USER signs in to an existing e-mail account and makes none.) The last check deletes the account through delete-account,
// which also removes its scores. Recordings are made here with the game's own logic, for today's UTC day.
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { load } = require(ROOT + '/tests/lib');
const { makeVerifier, makeRunVerifier } = require(ROOT + '/server/verify');
const { simRev } = require('./simrev');
const URL0 = process.env.LIVE_URL, PK = process.env.LIVE_KEY, USER = process.env.LIVE_USER;
const EMAIL = process.env.LIVE_EMAIL || (USER ? USER.toLowerCase() + '@players.prism-descent.invalid' : '');
const DRY = process.env.LIVE_DRY === '1'; // LIVE_DRY=1: only make and check the recordings, no request
if (!DRY && (!URL0 || !PK || !EMAIL || !process.env.LIVE_PW_FILE)) { console.log('set LIVE_URL, LIVE_KEY, LIVE_USER (or LIVE_EMAIL) and LIVE_PW_FILE'); process.exit(2); }
const G = load(), DAY = new Date().toISOString().slice(0, 10), SIM = simRev();
const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
function record(seed, maxSteps, mode = 'daily', courseSeed = null, opts = { day: DAY }, settings = S) {
  const run = G.createRun(mode, settings, courseSeed, opts), st = run.st, ev = [], fx = [], rng = G.RNG(seed);
  const out = ['*' + String.fromCharCode(0x30 + 20, 0x30 + 3)];
  for (let i = 0; i < maxSteps && st.alive; i++) {
    const jump = G.Bot.wantJump(st, run.P) || rng.next() < 0.004;
    if (jump) G.Physics.requestJump(st);
    st.drop = !st.grounded && rng.next() < 0.25;
    const q = G.RunRec.quant(G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.4);
    out.push(G.RunRec.enc(q, (jump ? 1 : 0) | (st.drop ? 2 : 0)));
    G.RunSim.step(run, q / 20, { lethal: run.lethal, invincible: false, sens: 1 }, ev, fx); fx.length = 0;
    G.Track.ensure(st.s + 200); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
  }
  G.RunSim.clock(run);
  return { inputs: out.join(''), score: G.Scoring.score(run) };
}
const V = makeVerifier(G);
// the local verifier checks the run with the game loaded here (no SIM_REV of its own); the server gets the build's SIM
const R = { gen: G.COURSE_GEN, version: G.VERSION, recs: [record(11, 3000), record(12, 9000)].map((r) => ({ ...r, local: V({ day: DAY, gen: G.COURSE_GEN, sim: G.SIM_REV, inputs: r.inputs, clientScore: r.score }).score })) };
if (DRY) { const okd = R.recs.every((r) => Number.isFinite(r.local) && r.local === r.score); console.log('live-check (dry): SIM_REV', SIM, 'recordings', JSON.stringify(R.recs.map((r) => [r.score, r.local]))); process.exit(okd ? 0 : 1); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
function req(method, path, body, headers = {}) {
  const args = ['-s', '--max-time', '120', '-X', method, URL0 + path, '-w', '\n%{http_code} %{time_total}', '-H', 'content-type: application/json'];
  for (const [k, v] of Object.entries(headers)) args.push('-H', k + ': ' + v);
  if (body !== undefined) args.push('--data-binary', '@-');
  const out = execFileSync('curl', args, { input: body === undefined ? '' : (typeof body === 'string' ? body : JSON.stringify(body)), maxBuffer: 1 << 24 }).toString();
  const i = out.lastIndexOf('\n'), [st, t] = out.slice(i + 1).split(' '); let data = null; try { data = JSON.parse(out.slice(0, i)); } catch (e) { data = out.slice(0, i); }
  return { status: +st, data, t: +t };
}
const pw = fs.readFileSync(process.env.LIVE_PW_FILE, 'utf8').trim();
// a failed request between making the account and signing in says plainly that the account may be left (pass 2.1.2-B7)
let made = false; const early = (e) => { console.log('FAIL crashed before sign-in: ' + (e && e.message || e)); if (made) console.log('     the throwaway account ' + USER + ' may still exist and must be removed by the owner'); process.exit(1); };
process.on('uncaughtException', early);
if (USER) {
  const c = req('POST', '/functions/v1/create-account', { username: USER, password: pw }, { apikey: PK });
  made = c.status === 200;
  ok(c.status === 200 && c.data.ok, 'create-account without signing in: ' + c.status + ' ' + JSON.stringify(c.data));
  ok(req('POST', '/functions/v1/create-account', { username: USER.toUpperCase(), password: pw }, { apikey: PK }).status === 409, 'the same name in another case: 409');
  ok(req('POST', '/functions/v1/create-account', { username: 'a b', password: pw }, { apikey: PK }).status === 400, 'bad username: 400');
  const st = req('POST', '/functions/v1/create-account', { username: 'The_Admin', password: pw }, { apikey: PK });
  ok(st.status === 400 && st.data && st.data.error === 'reserved username', 'staff-like username refused (1.17.2): ' + st.status + ' ' + JSON.stringify(st.data));
  // usernames cannot be taken around create-account: Supabase Auth's public endpoints refuse the reserved domain (pass CP b-F1)
  const squat = 'sq' + USER.toLowerCase().slice(-8) + '@players.prism-descent.invalid';
  // (400 email_address_invalid; 429 while the project's e-mail send limit is used up: either way nothing is created)
  const su = req('POST', '/auth/v1/signup', { email: squat, password: pw }, { apikey: PK }).status;
  const ot = req('POST', '/auth/v1/otp', { email: squat, create_user: true }, { apikey: PK }).status;
  const si = req('POST', '/auth/v1/token?grant_type=password', { email: squat, password: pw }, { apikey: PK }).status;
  ok((su === 400 || su === 429) && (ot === 400 || ot === 429) && si === 400, 'public sign-up and e-mail link refuse the reserved domain, and no account exists: ' + [su, ot, si].join(' '));
}
const tk = req('POST', '/auth/v1/token?grant_type=password', { email: EMAIL, password: pw }, { apikey: PK });
ok(tk.status === 200 && tk.data.access_token, 'password sign-in for the throwaway account: ' + tk.status);
// without a token the account cannot be deleted through the game's own path: say so plainly and stop (pass CT b-P4-10)
if (!(tk.data && tk.data.access_token)) { console.log('FAIL the throwaway account ' + USER + ' was created but could not sign in: it is still there and must be removed by the owner'); process.exit(1); }
const A = { apikey: PK, authorization: 'Bearer ' + tk.data.access_token };
// a crash midway must not leave the throwaway account and its scores on the real boards (pass CS b-P4-9)
let cleaned = false;
process.removeListener('uncaughtException', early);
process.on('uncaughtException', (e) => { console.log('FAIL crashed: ' + (e && e.stack || e)); if (!cleaned && USER) { try { console.log('     cleanup delete-account: ' + req('POST', '/functions/v1/delete-account', {}, A).status); } catch (e2) { console.log('     cleanup failed: delete the account ' + USER + ' by hand'); } } process.exit(1); });
const claims = JSON.parse(Buffer.from(tk.data.access_token.split('.')[1], 'base64url')); const hdr = JSON.parse(Buffer.from(tk.data.access_token.split('.')[0], 'base64url'));
console.log('     token alg', hdr.alg, 'role', claims.role);
const sub = (r, extra = {}) => Object.assign({ day: DAY, gen: R.gen, sim: SIM, version: R.version, inputs: r.inputs, clientScore: r.score }, extra);
// gateway and function refusals
ok(req('POST', '/functions/v1/submit-daily', sub(R.recs[0]), { apikey: PK }).status === 401, 'submit without a token: 401');
ok(req('POST', '/functions/v1/submit-daily', sub(R.recs[0]), { apikey: PK, authorization: 'Bearer ' + PK }).status === 401, 'submit with the publishable key as bearer: 401');
const forged = tk.data.access_token.split('.'); forged[2] = forged[2].slice(0, -4) + 'AAAA';
ok(req('POST', '/functions/v1/submit-daily', sub(R.recs[0]), { apikey: PK, authorization: 'Bearer ' + forged.join('.') }).status === 401, 'submit with a forged signature: 401');
// a real run
let x = req('POST', '/functions/v1/submit-daily', sub(R.recs[0]), A);
ok(x.status === 200 && x.data.ok && x.data.score === R.recs[0].local && x.data.flagged === false && x.data.rank >= 1, 'verified run 1: ' + JSON.stringify(x.data) + ' in ' + x.t + 's');
x = req('POST', '/functions/v1/submit-daily', sub(R.recs[1], { clientScore: 999999 }), A);
ok(x.status === 200 && x.data.score === R.recs[1].local && x.data.flagged === true && x.data.best === R.recs[1].local, 'inflated client claim: server score counts, run flagged: ' + JSON.stringify(x.data) + ' in ' + x.t + 's');
x = req('POST', '/functions/v1/submit-daily', sub(R.recs[0]), A);
ok(x.status === 200 && x.data.best === R.recs[1].local, 'a lower run keeps the best: ' + JSON.stringify(x.data));
const tampered = R.recs[1].inputs.slice(0, 1000) + 'garbage!!' + R.recs[1].inputs.slice(1009);
x = req('POST', '/functions/v1/submit-daily', sub({ inputs: tampered, score: 99999 }), A);
ok(x.status === 422 || (x.status === 200 && x.data.score !== 99999), 'tampered recording refused or re-scored: ' + x.status + ' ' + JSON.stringify(x.data));
ok(req('POST', '/functions/v1/submit-daily', sub(R.recs[0], { sim: 'deadbeef' }), A).status === 409, 'other game logic: 409 update');
ok(req('POST', '/functions/v1/submit-daily', sub(R.recs[0], { day: '2026-11-01' }), A).status === 422, 'closed day: 422');
ok(req('POST', '/functions/v1/submit-daily', '{bad', A).status === 400, 'bad json: 400');
// the public board: publishable key only, no account ids
const b = req('GET', '/rest/v1/daily_board?day_key=eq.' + DAY + '&gen=eq.' + R.gen + '&order=score.desc,verified_at.asc&limit=50&select=display_name,score,dist,time_s', undefined, { apikey: PK });
ok(b.status === 200 && b.data.some((r) => r.score === R.recs[1].local), 'public board shows the verified best: ' + JSON.stringify(b.data));
ok(req('GET', '/rest/v1/daily_board?select=user_id', undefined, { apikey: PK }).status >= 400, 'the board has no account ids');
ok(req('GET', '/rest/v1/daily_scores?select=*', undefined, { apikey: PK }).status >= 400, 'daily_scores is not readable with the publishable key');
const ds = req('GET', '/rest/v1/daily_scores?select=*', undefined, A); ok(ds.status >= 400, 'daily_scores is not readable signed in: ' + ds.status);
ok(req('POST', '/rest/v1/daily_scores', { user_id: claims.sub, day_key: DAY, score: 999999, dist: 1, time_s: 1, gen: R.gen, inputs_hash: 'x' }, A).status >= 400, 'players cannot insert scores');
ok(req('POST', '/rest/v1/rpc/record_daily_score', { p_user: claims.sub, p_day: DAY, p_score: 999999, p_dist: 1, p_time: 1, p_gen: R.gen, p_version: 'x', p_hash: 'x', p_flagged: false }, A).status >= 400, 'players cannot call record_daily_score');
ok(req('POST', '/rest/v1/rpc/allow_submit', { p_user: claims.sub, p_limit: 999 }, A).status >= 400, 'players cannot call allow_submit');
// every other ranked mode (1.17): its own board, verified by submit-run
const SEED = 'K7M2P9QX', WEEK = G.isoWeekKey(new Date());
const T60 = JSON.parse(JSON.stringify(S)); T60.timeTrial = 60;
const M = [
  { mode: 'classic', board: 'classic', seed: SEED, rec: record(21, 6000, 'classic', SEED, {}) },
  { mode: 'timetrial', board: 'timetrial-60', seed: SEED, tt: 60, rec: record(22, 7200, 'timetrial', SEED, {}, T60) },
  { mode: 'weekly', board: 'weekly-' + WEEK, week: WEEK, rec: record(23, 6000, 'weekly', null, { week: WEEK }) },
];
const VR = makeRunVerifier(G);
for (const m of M) {
  const body = { mode: m.mode, seed: m.seed, tt: m.tt, week: m.week, gen: R.gen, sim: SIM, version: R.version, inputs: m.rec.inputs, clientScore: m.rec.score };
  const local = VR(Object.assign({}, body, { sim: G.SIM_REV }));
  x = req('POST', '/functions/v1/submit-run', body, A);
  ok(local.ok && x.status === 200 && x.data.board === m.board && x.data.score === local.score && x.data.score === m.rec.score && x.data.rank >= 1,
    m.board + ': verified ' + JSON.stringify(x.data) + ' (here ' + m.rec.score + ') in ' + x.t + 's');
  const mb = req('GET', '/rest/v1/mode_board?board=eq.' + m.board + '&gen=eq.' + R.gen + '&order=score.desc&limit=50&select=display_name,score', undefined, { apikey: PK });
  ok(mb.status === 200 && mb.data.some((r) => r.score === m.rec.score), m.board + ': guest board shows it: ' + JSON.stringify(mb.data));
}
ok(req('POST', '/functions/v1/submit-run', { mode: 'classic', seed: 'bad', gen: R.gen, sim: SIM, inputs: M[0].rec.inputs, clientScore: 1 }, A).status === 422, 'submit-run: bad seed 422');
ok(req('POST', '/functions/v1/submit-run', { mode: 'zen', seed: SEED, gen: R.gen, sim: SIM, inputs: M[0].rec.inputs, clientScore: 1 }, A).status === 422, 'submit-run: unranked mode 422');
ok(req('POST', '/functions/v1/submit-run', { mode: 'classic', seed: SEED, gen: R.gen, sim: SIM, inputs: M[0].rec.inputs, clientScore: 1 }, { apikey: PK }).status === 401, 'submit-run without a token: 401');
ok(req('POST', '/rest/v1/rpc/record_mode_score', { p_user: claims.sub, p_board: 'classic', p_gen: R.gen, p_score: 999999, p_dist: 1, p_time: 1, p_seed: SEED, p_version: 'x', p_hash: 'x', p_flagged: false }, A).status >= 400, 'players cannot call record_mode_score');
ok(req('GET', '/rest/v1/mode_scores?select=*', undefined, A).status >= 400, 'mode_scores is not readable signed in');
const my = req('POST', '/rest/v1/rpc/my_scores', {}, A);
ok(my.status === 200 && M.every((m) => my.data.some((r) => r.board === m.board && r.score === m.rec.score)) && my.data.some((r) => r.board === DAY),
  'my_scores (another device signing in sees them): ' + JSON.stringify(my.data));
ok(req('POST', '/rest/v1/rpc/my_scores', {}, { apikey: PK }).status >= 400, 'my_scores needs a session');
// revives and unranked boards (2.1): a run revived the way the game does it, on the unranked boards (up to three revives)
// and the ranked ones (one); the server refuses a revive over the limit
function reviveRun(mode, seed, unranked, revives) {
  const run = G.createRun(mode, JSON.parse(JSON.stringify(S)), mode === 'daily' ? null : seed, { day: DAY, unranked });
  run.rec = { inputs: [], jump: false, sq: -1, cf: -1, full: false };
  const st = run.st, ev = [], fx = [], rng = G.RNG('lv-' + seed), opts = { lethal: run.lethal, invincible: false, sens: 1 };
  let done = 0;
  for (let i = 0; i < 120 * 70; i++) {
    if (!st.alive) {
      if (done >= revives) break;
      st.vh -= 30; st.h -= 5; st.s += 7; st.spin += 3; G.Physics.collapse(st, st.t + 2.5); // the crash animation, as main.js runs it
      G.RunRec.revive(run); if (!G.RunSim.revive(run)) break; done++;
    }
    const off = (i % 2400) > 2000;
    if (!off && G.Bot.wantJump(st, run.P)) { G.Physics.requestJump(st); run.rec.jump = true; }
    const sv = G.RunRec.record(run, off ? 1 : G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.3, opts);
    G.RunSim.step(run, sv, opts, ev, fx); fx.length = 0;
    G.Track.ensure(st.s + 260); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
  }
  G.RunSim.clock(run);
  return { inputs: run.rec.inputs.join(''), score: G.Scoring.score(run), revives: run.revives };
}
const RV = [
  { mode: 'classic', unranked: true, n: 3, board: 'u-classic', rec: reviveRun('classic', SEED, true, 3) },
  { mode: 'daily', unranked: true, n: 2, board: 'u-' + DAY, rec: reviveRun('daily', SEED, true, 2) },
  { mode: 'hardcore', unranked: false, n: 1, board: 'hardcore', rec: reviveRun('hardcore', SEED, false, 1) },
];
for (const m of RV) {
  const body = { mode: m.mode, seed: m.mode === 'daily' ? undefined : SEED, day: DAY, gen: R.gen, sim: SIM, version: R.version, inputs: m.rec.inputs, clientScore: m.rec.score, unranked: m.unranked };
  x = req('POST', '/functions/v1/submit-run', body, A);
  ok(m.rec.revives === m.n && x.status === 200 && x.data.board === m.board && x.data.score === m.rec.score && x.data.flagged === false,
    m.board + ': run with ' + m.rec.revives + ' revive(s) verified ' + JSON.stringify(x.data) + ' (here ' + m.rec.score + ')');
  const mb = req('GET', '/rest/v1/mode_board?board=eq.' + m.board + '&gen=eq.' + R.gen + '&order=score.desc&limit=50&select=display_name,score', undefined, { apikey: PK });
  ok(mb.status === 200 && mb.data.some((r) => r.score === m.rec.score), m.board + ': guest board shows it');
}
x = req('POST', '/functions/v1/submit-run', { mode: 'classic', seed: SEED, gen: R.gen, sim: SIM, version: R.version, inputs: RV[0].rec.inputs, clientScore: RV[0].rec.score }, A);
ok(x.status === 422, 'three revives refused on the ranked board: ' + x.status);
x = req('POST', '/functions/v1/submit-daily', { day: DAY, gen: R.gen, sim: SIM, version: R.version, inputs: RV[1].rec.inputs, clientScore: RV[1].rec.score }, A);
ok(x.status === 422, 'two revives refused on the ranked Daily: ' + x.status);
// own profile: read and rename
const p = req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub + '&select=display_name', { display_name: 'E2E Check' }, Object.assign({ prefer: 'return=representation' }, A));
ok(p.status === 200 && p.data[0] && p.data[0].display_name === 'E2E Check', 'rename own profile: ' + JSON.stringify(p.data));
ok(req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub, { display_name: 'Player-ABCDEF12' }, A).status >= 400, 'reserved default name refused');
ok(req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub, { display_name: 'The Moderator' }, A).status >= 400, 'staff-like display name refused (1.17.2)');
ok(req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub, { display_name: 'Adm1n.' }, A).status >= 400, 'look-alike staff display name refused (1.17.3)');
ok(req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub, { display_name: 'Suppor7' }, A).status >= 400, 'staff-like name with a trailing digit refused (1.17.4)');
ok(req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub, { display_name: '._-' }, A).status >= 400, 'a name of separators only refused (1.17.6)');
ok(req('PATCH', '/rest/v1/profiles?id=eq.' + claims.sub, { display_name: 'Player.ABCDEF12' }, A).status >= 400, 'a default-name look-alike refused (1.17.7)');
const em = req('PUT', '/auth/v1/user', { email: 'grab' + EMAIL.split('@')[0].slice(-6) + '@players.prism-descent.invalid' }, A); // EMAIL: LIVE_EMAIL mode has no USER (pass CR b-P3)
ok(em.status >= 400, 'e-mail change onto the reserved domain refused: ' + em.status);
// delete the account through the game's own path
x = req('POST', '/functions/v1/delete-account', {}, A); cleaned = x.status === 200;
ok(x.status === 200 && x.data.ok, 'delete-account: ' + JSON.stringify(x.data));
if (!cleaned && USER) console.log('     the throwaway account ' + USER + ' was not deleted and must be removed by the owner');
const b2 = req('GET', '/rest/v1/daily_board?day_key=eq.' + DAY + '&select=display_name', undefined, { apikey: PK });
ok(b2.status === 200 && !b2.data.some((r) => r.display_name === 'E2E Check'), 'scores gone from the board after deletion');
const b3 = req('GET', '/rest/v1/mode_board?board=eq.classic&select=display_name', undefined, { apikey: PK });
ok(b3.status === 200 && !b3.data.some((r) => r.display_name === 'E2E Check'), 'mode scores gone after deletion');
const b4 = req('GET', '/rest/v1/mode_board?board=eq.u-classic&select=display_name', undefined, { apikey: PK });
ok(b4.status === 200 && !b4.data.some((r) => r.display_name === 'E2E Check'), 'unranked scores gone after deletion');
console.log(`live-check: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
