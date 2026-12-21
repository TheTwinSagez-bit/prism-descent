// Mock online backend tests (leaderboard phase 3): server/mock.js must behave like the planned Supabase project (auth by
// email link, public board, own profile only, verified submissions, account deletion), since the game's online client
// is built and tested against it. The browser suite drives the real client against the same mock.
'use strict';
const { load } = require('./lib');
const { createMock, LIMITS } = require('../server/mock');
const G = load();
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }

const DAY = '2026-12-16'; let clock = Date.parse(DAY + 'T12:00:00Z');
const M = createMock({ now: () => clock });
const H = (tok) => Object.assign({ apikey: 'local', 'content-type': 'application/json' }, tok ? { authorization: 'Bearer ' + tok } : {});
const call = (method, url, tok, body) => { const r = M.handle(method, url, H(tok), body === undefined ? '' : JSON.stringify(body)); return { status: r.status, data: r.body ? JSON.parse(r.body) : null, headers: r.headers }; };
const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
function record(seed, steps) {
  const run = G.createRun('daily', S, null, { day: DAY }), st = run.st, ev = [], fx = [], rng = G.RNG(seed), out = ['*' + String.fromCharCode(0x30 + 20, 0x33)];
  for (let i = 0; i < steps && st.alive; i++) {
    const jump = G.Bot.wantJump(st, run.P); if (jump) G.Physics.requestJump(st); st.drop = false;
    const q = G.RunRec.quant(G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.4);
    out.push(G.RunRec.enc(q, jump ? 1 : 0)); G.RunSim.step(run, q / 20, { lethal: run.lethal, sens: 1 }, ev, fx); fx.length = 0;
    G.Track.ensure(st.s + 200); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
  }
  G.RunSim.clock(run);
  return { inputs: out.join(''), score: G.Scoring.score(run) };
}
const signIn = (email) => {
  const r = call('POST', '/auth/v1/otp?redirect_to=' + encodeURIComponent('file:///game/index.html?online=local'), null, { email });
  const link = M.mail[M.mail.length - 1].link, p = new URLSearchParams(link.split('#')[1]);
  return { r, link, access: p.get('access_token'), refresh: p.get('refresh_token') };
};

// --- transport
const pre = M.handle('OPTIONS', '/functions/v1/submit-daily', {}, '');
ok(pre.status === 204 && pre.headers['access-control-allow-origin'] === '*' && /authorization/.test(pre.headers['access-control-allow-headers']), 'CORS preflight');
ok(M.handle('GET', '/rest/v1/daily_board?day_key=eq.' + DAY, {}, '').status === 401, 'apikey required');
ok(M.handle('POST', '/auth/v1/otp', H(), '{bad').status === 400, 'bad JSON rejected');
ok(M.handle('POST', '/functions/v1/submit-daily', H(), 'x'.repeat(LIMITS.bodyBytes + 1)).status === 413, 'oversized body rejected');
ok(call('GET', '/nope').status === 404, 'unknown path 404');

// --- auth
ok(call('POST', '/auth/v1/otp', null, { email: 'not-an-email' }).status === 400, 'invalid email rejected');
const A = signIn('a@example.com');
ok(A.r.status === 200 && /^file:\/\/\/game\/index\.html\?online=local#access_token=/.test(A.link) && A.access && A.refresh, 'sign-in link returns to the game with the session: ' + A.link.slice(0, 60));
const ua = call('GET', '/auth/v1/user', A.access);
ok(ua.status === 200 && ua.data.id && ua.data.email === 'a@example.com', 'user from access token');
ok(call('GET', '/auth/v1/user', 'forged').status === 401, 'forged token rejected');
const A2 = signIn('A@Example.com ');
ok(call('GET', '/auth/v1/user', A2.access).data.id === ua.data.id, 'same email (any case) is the same account');
const rf = call('POST', '/auth/v1/token?grant_type=refresh_token', null, { refresh_token: A.refresh });
ok(rf.status === 200 && rf.data.access_token && rf.data.refresh_token !== A.refresh && rf.data.user.id === ua.data.id, 'refresh issues a new session');
ok(call('POST', '/auth/v1/token?grant_type=refresh_token', null, { refresh_token: A.refresh }).status === 400, 'a refresh token works once');
clock += 3700e3;
ok(call('GET', '/auth/v1/user', A2.access).status === 401, 'access tokens expire after an hour');
clock = Date.parse(DAY + 'T12:00:00Z');
const tokA = signIn('a@example.com').access, uidA = ua.data.id;

// --- profiles
ok(call('GET', '/rest/v1/profiles?id=eq.' + uidA + '&select=display_name').data.length === 0, 'profiles are not public (BX b-7)');
const prof = call('GET', '/rest/v1/profiles?id=eq.' + uidA + '&select=display_name', tokA);
ok(prof.status === 200 && /^Player-[0-9A-F]{8}$/.test(prof.data[0].display_name), 'new accounts get a default name: ' + JSON.stringify(prof.data));
ok(call('PATCH', '/rest/v1/profiles?id=eq.' + uidA, null, { display_name: 'Alice' }).status === 401, 'renaming needs sign-in');
ok(call('PATCH', '/rest/v1/profiles?id=eq.' + uidA, tokA, { display_name: 'A' }).status === 400 && call('PATCH', '/rest/v1/profiles?id=eq.' + uidA, tokA, { display_name: '<b>x</b>' }).status === 400, 'name rules');
ok(call('PATCH', '/rest/v1/profiles?id=eq.' + uidA, tokA, { display_name: 'Alice' }).status === 204, 'rename');
const B = signIn('b@example.com'), uidB = call('GET', '/auth/v1/user', B.access).data.id;
{ const nameA = () => JSON.stringify(call('GET', '/rest/v1/profiles?id=eq.' + uidA, A.access).data); const before = nameA(); call('PATCH', '/rest/v1/profiles?id=eq.' + uidA, B.access, { display_name: 'Bob' });
  ok(before.includes('display_name') && !before.includes('Bob') && nameA() === before, 'cannot rename someone else (no row changes, as PostgREST answers 204)'); }
ok(call('PATCH', '/rest/v1/profiles?id=eq.' + uidB, B.access, { display_name: 'alice' }).status === 409, 'names are unique (any case)');
ok(call('PATCH', '/rest/v1/profiles?id=eq.' + uidB, B.access, { display_name: 'Bob' }).status === 204, 'second player renamed');

// --- submissions
const r1 = record('o-1', 120 * 40), r2 = record('o-2', 120 * 20);
const sub = (tok, r, claim) => call('POST', '/functions/v1/submit-daily', tok, { day: DAY, gen: G.COURSE_GEN, version: G.VERSION, inputs: r.inputs, clientScore: claim === undefined ? r.score : claim });
ok(sub(null, r1).status === 401, 'submitting needs sign-in');
const s1 = sub(tokA, r1);
ok(s1.status === 200 && s1.data.score === r1.score && s1.data.best === r1.score && s1.data.rank === 1 && !s1.data.flagged, 'verified submission: ' + JSON.stringify([r1.score, s1.data]));
const s2 = sub(B.access, r2, r2.score + 5000);
ok(s2.status === 200 && s2.data.score === r2.score && s2.data.flagged && s2.data.rank === (r2.score > r1.score ? 1 : 2), 'a forged claim is replaced by the server score and flagged: ' + JSON.stringify(s2.data));
const s3 = sub(tokA, r2);
ok(s3.status === 200 && s3.data.score === r2.score && s3.data.best === Math.max(r1.score, r2.score), 'a worse run keeps the best: ' + JSON.stringify(s3.data));
const bd = call('GET', '/rest/v1/daily_board?day_key=eq.' + DAY + '&order=score.desc&limit=50&select=display_name,score,dist,time_s');
ok(bd.data.every((x) => !('user_id' in x)), 'the board shows no account ids (BX b-7)');
ok(bd.status === 200 && bd.data.length === 2 && bd.data[0].score >= bd.data[1].score && bd.data.some((x) => x.display_name === 'Alice') && bd.data.some((x) => x.display_name === 'Bob'), 'public board, best first, with names: ' + JSON.stringify(bd.data));
ok(call('GET', '/rest/v1/daily_board?day_key=eq.2026-12-15').data.length === 0 && call('GET', '/rest/v1/daily_board').status === 400, 'boards are per day');
const bad = sub(tokA, { inputs: r1.inputs + 'ÿ', score: 1 });
ok(bad.status === 422 && bad.data.message === 'bad inputs', 'malformed recording rejected: ' + JSON.stringify(bad.data));
ok(call('POST', '/functions/v1/submit-daily', tokA, { day: '2026-12-10', gen: G.COURSE_GEN, inputs: r1.inputs }).status === 422, 'closed day rejected');
// pass CG b1: the game-logic revision. The page, the Edge Functions' bundle and the Node verifier carry the same one; a
// submission from other logic is answered 409 with the server's version (not dropped as a bad run); none sent: as before
{ const fs = require('fs'), rev = require('../server/verify').loadGame().SIM_REV;
  const page = /const SIM_REV = '([0-9a-f]+)'/.exec(fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'));
  const fn = /const SIM_REV = '([0-9a-f]+)'/.exec(fs.readFileSync(require('path').join(__dirname, '..', 'server/supabase/functions/_shared/game.mjs'), 'utf8'));
  ok(typeof require('../server/verify').loadGame().RunRec.record === 'function', 'the run recorder is in the hashed game logic (pass CH a-F3)');
  ok(/^[0-9a-f]{16}$/.test(rev) && page && page[1] === rev && fn && fn[1] === rev, 'one revision in the page, the Edge Functions and the verifier: ' + [rev, page && page[1], fn && fn[1]]);
  const subS = (sim, gen) => call('POST', '/functions/v1/submit-daily', B.access, { day: DAY, gen: gen || G.COURSE_GEN, sim, version: '9.9.9', inputs: r2.inputs, clientScore: r2.score });
  const o = subS('0000000000000000'), og = subS(rev, '0.1'), same = subS(rev);
  ok(o.status === 409 && o.data.error === 'update' && o.data.version === G.VERSION && og.status === 409 && same.status === 200, 'other game logic or course: 409 with the server version; the same: verified: ' + JSON.stringify([o.status, o.data, og.status, same.status]));
  const v = require('../server/verify').verify;
  ok(v({ day: DAY, gen: '0.1', inputs: r2.inputs }, clock).reason === 'course version', 'a page from before the revision is still checked by course version'); }
let lim = 0; for (let i = 0; i < LIMITS.submitsPerHour + 2; i++) if (sub(B.access, r2).status === 429) lim++;
ok(lim >= 2, 'rate limit per account and hour: ' + lim);
clock += 3600e3; ok(sub(B.access, r2).status === 200, 'the limit resets the next hour');

// --- sign-out and deletion
const C = signIn('c@example.com');
ok(call('POST', '/auth/v1/logout', C.access).status === 204 && call('GET', '/auth/v1/user', C.access).status === 401, 'logout revokes the token');
const del = call('POST', '/functions/v1/delete-account', tokA, {});
ok(del.status === 200 && call('GET', '/auth/v1/user', tokA).status === 401 && call('GET', '/rest/v1/daily_board?day_key=eq.' + DAY).data.every((x) => x.display_name !== 'Alice'), 'deleting an account removes its scores and sessions');
const A3 = signIn('a@example.com'), uidA3 = call('GET', '/auth/v1/user', A3.access).data.id;
ok(uidA3 !== uidA, 'signing in again after deletion is a new account');

// --- 1.17: username accounts, a board for every ranked mode, the player's own scores
{
  const mk = (u, pw) => call('POST', '/functions/v1/create-account', null, { username: u, password: pw });
  const login = (u, pw) => call('POST', '/auth/v1/token?grant_type=password', null, { email: u.toLowerCase() + '@players.prism-descent.invalid', password: pw });
  ok(mk('Runner_1', 'correct horse').status === 200, 'a username account is created without an e-mail address');
  call('PATCH', '/rest/v1/profiles?id=eq.' + uidB, B.access, { display_name: 'Bobby' });
  ok(mk('runner_1', 'other pass 1').status === 409 && mk('bobby', 'whatever12').status === 409, 'a username taken (any case, or shown by another player) is refused');
  ok(mk('a b', 'whatever12').status === 400 && mk('Player-ABCDEF12', 'whatever12').status === 400 && mk('okname', 'short').status === 400, 'bad usernames and short passwords are refused');
  ok(login('Runner_1', 'wrong pass').status === 400, 'a wrong password is refused');
  const L = login('RUNNER_1', 'correct horse'); ok(L.status === 200 && L.data.access_token, 'signing in by username (any case) and password');
  const tok = L.data.access_token, wk = G.isoWeekKey(new Date(clock));
  ok(call('GET', '/rest/v1/profiles?id=eq.' + L.data.user.id + '&select=display_name', tok).data[0].display_name === 'Runner_1', 'the username is the display name');
  function recordMode(mode, extra, steps) {
    const S2 = JSON.parse(JSON.stringify(S)); if (extra.tt) S2.timeTrial = extra.tt;
    const run = G.createRun(mode, S2, extra.seed || null, { week: extra.week, day: extra.day }), st = run.st, ev = [], fx = [], rng = G.RNG('m-' + mode), out = ['*' + String.fromCharCode(0x30 + 20, 0x33)];
    const cap = run.timeLimit ? run.timeLimit * 120 : steps;
    for (let i = 0; i < Math.min(steps, cap) && st.alive; i++) {
      const jump = G.Bot.wantJump(st, run.P); if (jump) G.Physics.requestJump(st); st.drop = false;
      const q = G.RunRec.quant(G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.4);
      out.push(G.RunRec.enc(q, jump ? 1 : 0)); G.RunSim.step(run, q / 20, { lethal: run.lethal, sens: 1 }, ev, fx); fx.length = 0;
      G.Track.ensure(st.s + 200); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
    }
    G.RunSim.clock(run); if (run.timeLimit && st.alive && out.length - 1 >= cap) run.time = run.timeLimit;
    return { inputs: out.join(''), score: G.Scoring.score(run) };
  }
  const subRun = (t, body) => call('POST', '/functions/v1/submit-run', t, Object.assign({ gen: G.COURSE_GEN, version: G.VERSION, sim: G.SIM_REV }, body));
  const c1 = recordMode('classic', { seed: 'ABCDEFGH' }, 120 * 25);
  const rc = subRun(tok, { mode: 'classic', seed: 'ABCDEFGH', inputs: c1.inputs, clientScore: c1.score });
  ok(rc.status === 200 && rc.data.board === 'classic' && rc.data.score === c1.score && rc.data.rank === 1 && !rc.data.flagged, 'a Classic run is verified and ranked on the Classic board: ' + JSON.stringify(rc.data));
  const t1 = recordMode('timetrial', { seed: 'HGFEDCBA', tt: 30 }, 120 * 40);
  const rt = subRun(tok, { mode: 'timetrial', tt: 30, seed: 'HGFEDCBA', inputs: t1.inputs, clientScore: t1.score });
  ok(rt.status === 200 && rt.data.board === 'timetrial-30' && rt.data.score === t1.score, 'a Time Trial run goes on its duration\'s board: ' + JSON.stringify(rt.data));
  const w1 = recordMode('weekly', { week: wk }, 120 * 20);
  const rw = subRun(tok, { mode: 'weekly', week: wk, inputs: w1.inputs, clientScore: w1.score });
  ok(rw.status === 200 && rw.data.board === 'weekly-' + wk && rw.data.score === w1.score, 'a Weekly run goes on its week\'s board: ' + JSON.stringify(rw.data));
  ok(subRun(tok, { mode: 'classic', seed: 'my-word', inputs: c1.inputs, clientScore: c1.score }).data.error === 'bad seed', 'a chosen (non-random) seed is not ranked');
  ok(subRun(tok, { mode: 'zen', seed: 'ABCDEFGH', inputs: c1.inputs, clientScore: 1 }).status === 422, 'modes without a board are refused');
  ok(subRun(tok, { mode: 'weekly', week: '2020-W01', inputs: w1.inputs, clientScore: w1.score }).data.error === 'week closed', 'a closed week is refused');
  ok(subRun(tok, { mode: 'timetrial', tt: 30, seed: 'HGFEDCBA', inputs: t1.inputs + t1.inputs.slice(4, 400), clientScore: 1 }).status === 422, 'a Time Trial recording past its clock is refused');
  ok(subRun(null, { mode: 'classic', seed: 'ABCDEFGH', inputs: c1.inputs, clientScore: c1.score }).status === 401, 'submitting needs an account');
  const forged = subRun(B.access, { mode: 'classic', seed: 'ABCDEFGH', inputs: c1.inputs, clientScore: c1.score + 9999 });
  ok(forged.status === 200 && forged.data.score === c1.score && forged.data.flagged, 'a forged claim is replaced by the verified score and flagged');
  // unranked runs (2.1) go on their own boards: 'u-' + the board, and 'u-<day>' for the Daily Challenge through submit-run
  const ru = subRun(tok, { mode: 'classic', seed: 'ABCDEFGH', inputs: c1.inputs, clientScore: c1.score, unranked: true });
  ok(ru.status === 200 && ru.data.board === 'u-classic' && ru.data.score === c1.score && ru.data.rank === 1, 'an unranked Classic run goes on the unranked Classic board: ' + JSON.stringify(ru.data));
  const d1 = recordMode('daily', { day: DAY }, 120 * 20);
  const rdu = subRun(tok, { mode: 'daily', day: DAY, inputs: d1.inputs, clientScore: d1.score, unranked: true });
  ok(rdu.status === 200 && rdu.data.board === 'u-' + DAY && rdu.data.score === d1.score, 'an unranked Daily run goes on the unranked Daily board: ' + JSON.stringify(rdu.data));
  ok(call('GET', '/rest/v1/daily_board?day_key=eq.' + DAY).data.every((x) => x.display_name !== 'Runner_1'), 'the ranked Daily board is not touched by it');
  const ub = call('GET', '/rest/v1/mode_board?board=eq.u-' + DAY + '&gen=eq.' + G.COURSE_GEN);
  ok(ub.status === 200 && ub.data.length === 1 && ub.data[0].score === d1.score, 'the unranked Daily board is read like a mode board: ' + JSON.stringify(ub.data));
  const rrd = subRun(tok, { mode: 'daily', day: DAY, inputs: d1.inputs, clientScore: d1.score });
  ok(rrd.status === 200 && rrd.data.board === DAY, 'a ranked Daily run sent to submit-run still goes to the Daily table: ' + JSON.stringify(rrd.data));
  const bd = call('GET', '/rest/v1/mode_board?board=eq.classic&gen=eq.' + G.COURSE_GEN + '&order=score.desc,verified_at.asc&limit=50&select=display_name,score,dist,time_s');
  ok(bd.status === 200 && bd.data.length === 2 && bd.data[0].display_name === 'Runner_1' && !('user_id' in bd.data[0]), 'guests read a mode board: names and scores only');
  const above = call('GET', '/rest/v1/mode_board?board=eq.classic&gen=eq.' + G.COURSE_GEN + '&score=gt.0&order=score.asc&limit=1&select=display_name,score');
  ok(above.data.length === 1, 'score filters for the rows next to a position');
  const mine = call('POST', '/rest/v1/rpc/my_scores', tok, {});
  ok(mine.status === 200 && ['classic', 'timetrial-30', 'weekly-' + wk].every((k) => mine.data.some((x) => x.board === k && x.rank === 1)), 'my_scores returns the account\'s verified bests on every board: ' + JSON.stringify(mine.data));
  ok(call('POST', '/rest/v1/rpc/my_scores', null, {}).status === 401, 'my_scores needs an account');
  // the same account on a second device sees the same scores
  const L2 = login('runner_1', 'correct horse'); ok(call('POST', '/rest/v1/rpc/my_scores', L2.data.access_token, {}).data.length === mine.data.length, 'a second sign-in (another device) gets the same verified scores');
  ok(call('POST', '/functions/v1/delete-account', tok, {}).status === 200 && call('GET', '/rest/v1/mode_board?board=eq.classic').data.every((x) => x.display_name !== 'Runner_1') && login('Runner_1', 'correct horse').status === 400, 'deleting a username account removes its mode scores and sign-in');
}

console.log(`online: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
