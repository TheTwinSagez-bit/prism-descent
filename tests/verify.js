// Online leaderboard verifier tests (leaderboard phase 2): server/verify.js must re-simulate a Daily recording to the
// score the game computes, deterministically, and reject anything malformed, out of date or for another course version.
// The browser suite checks the other half (a run played in the page verifies to the page's own score).
'use strict';
const { load } = require('./lib');
const { makeVerifier, loadGame, openDays } = require('../server/verify');
const G = load();
const verify = makeVerifier(loadGame()); // its own vm context, like the server
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }

const DAY = '2026-12-16', NOW = Date.parse(DAY + 'T12:00:00Z');
const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));

// records a Daily run the way Main.record does, steered by the bot with seeded noise, jumps and fast falls, and a
// mid-run settings change; returns the recording and the score the recording run itself reached
function record(day, seed, { maxSteps = 120 * 90, quitAt = Infinity, crash = false } = {}) {
  const run = G.createRun('daily', S, null, { day }), st = run.st, ev = [], fx = [], rng = G.RNG(seed);
  const opts = { lethal: run.lethal, invincible: false, sens: 1 }, out = [];
  let sq = -1, cf = -1;
  for (let i = 0; i < maxSteps && st.alive && i < quitAt; i++) {
    if (i === 3000) { run.P.fastFall = false; opts.sens = 1.37; }
    if (i === 6000) { run.P.fastFall = true; opts.sens = 0.8; }
    const nsq = G.RunRec.sensQ(opts.sens), ncf = (run.P.jump !== false ? 1 : 0) | (run.P.fastFall !== false ? 2 : 0);
    if (nsq !== sq || ncf !== cf) { sq = nsq; cf = ncf; out.push('*' + String.fromCharCode(0x30 + sq, 0x30 + cf)); }
    const off = crash && i >= maxSteps - 1200; // the last ten seconds steer off the edge
    const jump = !off && (G.Bot.wantJump(st, run.P) || rng.next() < 0.004);
    if (jump) G.Physics.requestJump(st);
    st.drop = !st.grounded && rng.next() < 0.25;
    const q = off ? 20 : G.RunRec.quant(G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.4);
    out.push(G.RunRec.enc(q, (jump ? 1 : 0) | (st.drop ? 2 : 0)));
    G.RunSim.step(run, q / 20, Object.assign({}, opts, { sens: sq / 20 }), ev, fx); fx.length = 0;
    G.Track.ensure(st.s + 200); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
  }
  G.RunSim.clock(run);
  return { inputs: out.join(''), score: G.Scoring.score(run), dist: Math.floor(run.dist), time: run.time, alive: st.alive, run };
}

// --- equivalence and determinism
const A = record(DAY, 'v-a', { crash: true }), B = record(DAY, 'v-b', { quitAt: 5000 });
const va = verify({ day: DAY, gen: G.COURSE_GEN, inputs: A.inputs, clientScore: A.score }, NOW);
const va2 = verify({ day: DAY, gen: G.COURSE_GEN, inputs: A.inputs, clientScore: A.score }, NOW);
ok(va.ok && va.score === A.score && va.dist === A.dist && va.time === A.time && !va.flagged, 'recorded run verifies to its own score: ' + JSON.stringify([A.score, A.dist, A.time, va]));
ok(JSON.stringify(va) === JSON.stringify(va2), 'verification is deterministic');
ok(A.score > 300 && va.fastFalls > 0 && va.jumps > 0 && (A.inputs.match(/\*/g) || []).length === 3, 'the recording exercised jumps, fast falls and settings changes: ' + JSON.stringify([A.score, va.jumps, va.fastFalls]));
ok(va.ended === A.run.st.cause && !A.alive || va.ended === 'quit' && A.alive, 'ended matches the run: ' + va.ended);
const vb = verify({ day: DAY, gen: G.COURSE_GEN, inputs: B.inputs, clientScore: B.score }, NOW);
ok(vb.ok && vb.score === B.score && vb.ended === (B.alive ? 'quit' : B.run.st.cause) && vb.steps === (B.inputs.replace(/\*../g, '').length), 'a quit run verifies: ' + JSON.stringify([B.score, B.alive, vb]));
// the same recording on another day's course is a different run (it should not score the same, and normally crashes early)
const other = verify({ day: '2026-12-15', gen: G.COURSE_GEN, inputs: A.inputs, clientScore: A.score }, NOW);
ok(!other.ok || other.score !== A.score, 'another day is a different course: ' + JSON.stringify(other));

// --- claims are recomputed, never trusted
const forged = verify({ day: DAY, gen: G.COURSE_GEN, inputs: A.inputs, clientScore: A.score + 1000 }, NOW);
ok(forged.ok && forged.score === A.score && forged.flagged, 'a forged score claim is flagged and replaced');
const noClaim = verify({ day: DAY, gen: G.COURSE_GEN, inputs: A.inputs }, NOW);
ok(noClaim.ok && noClaim.flagged && noClaim.score === A.score, 'no claim: still scored by the server, but flagged (pass BW F6)');
{ const e = verify({ day: DAY, gen: G.COURSE_GEN, inputs: A.inputs.slice(0, 3), clientScore: 0 }, NOW); ok(!e.ok && /empty/.test(e.reason), 'a recording with no steps is refused (BX b-8): ' + JSON.stringify(e)); }

// --- rejections
const R = (sub, reason, m) => { const v = verify(sub, NOW); ok(!v.ok && v.reason === reason, m + ': ' + JSON.stringify(v)); };
const base = { day: DAY, gen: G.COURSE_GEN, inputs: A.inputs };
R(null, 'malformed', 'null');
R('x', 'malformed', 'a string');
R(Object.assign({}, base, { day: '2026-12-6' }), 'bad day', 'day format');
R(Object.assign({}, base, { day: 20261216 }), 'bad day', 'day not a string');
R(Object.assign({}, base, { day: '2026-12-13' }), 'day closed', 'an old day');
R(Object.assign({}, base, { day: '2026-12-18' }), 'day closed', 'a future day');
R(Object.assign({}, base, { gen: '1.8' }), 'course version', 'old course generator');
R(Object.assign({}, base, { gen: +G.COURSE_GEN }), 'course version', 'gen as a number');
R(Object.assign({}, base, { gen: undefined }), 'course version', 'no gen');
R(Object.assign({}, base, { inputs: A.inputs.slice(3) }), 'bad inputs', 'no settings token first');
R(Object.assign({}, base, { inputs: 7 }), 'bad inputs', 'inputs not a string');
R(Object.assign({}, base, { inputs: A.inputs.slice(0, 200) + 'ÿ' + A.inputs.slice(200) }), 'bad inputs', 'unknown character');
R(Object.assign({}, base, { inputs: '*' + String.fromCharCode(0x30 + 99, 0x33) + 'D' }), 'bad inputs', 'sensitivity out of range');
R(Object.assign({}, base, { inputs: '*' + String.fromCharCode(0x30 + 20, 0x34) + 'D' }), 'bad inputs', 'unknown settings flags');
R(Object.assign({}, base, { inputs: '*' + String.fromCharCode(0x30 + 20) }), 'bad inputs', 'truncated token');
if (!A.alive) R(Object.assign({}, base, { inputs: A.inputs + 'D' }), 'bad inputs', 'a step after the crash');
else ok(false, 'recording A was expected to end in a crash');
R(Object.assign({}, base, { inputs: '*' + String.fromCharCode(0x30 + 20, 0x33) + 'D'.repeat(G.RunRec.MAX * 1.06) }), 'bad inputs', 'over the length cap');

// --- the open window of Daily courses: every date that is "today" somewhere (UTC-12 to UTC+14) plus two hours' grace
const days = (iso) => [...openDays(Date.parse(iso))].sort().join(',');
ok(days('2026-12-16T00:30:00Z') === '2026-12-15,2026-12-16', 'just after UTC midnight: ' + days('2026-12-16T00:30:00Z'));
ok(days('2026-12-16T12:00:00Z') === '2026-12-15,2026-12-16,2026-12-17', 'UTC noon: ' + days('2026-12-16T12:00:00Z'));
ok(days('2026-12-16T13:59:00Z') === '2026-12-15,2026-12-16,2026-12-17' && days('2026-12-16T14:01:00Z') === '2026-12-16,2026-12-17', 'UTC-12 closes two hours after its midnight: ' + days('2026-12-16T13:59:00Z') + ' / ' + days('2026-12-16T14:01:00Z'));
// the verifier's own course matches the game's Daily seed
ok(G.createRun('daily', S, null, { day: DAY }).seed === 'DAILY-' + DAY + '-' + G.COURSE_GEN, 'Daily seed for a given day');

// cross-engine determinism (pass CO a-note): the re-simulated files avoid Math.hypot, whose rounding differs between
// JavaScript engines (V8 on the server, JavaScriptCore on iPhones); Math.sqrt is correctly rounded everywhere
{
  const { SIM_FILES } = require('../tools/simrev');
  const fsx = require('fs'), px = require('path');
  const hits = SIM_FILES.filter((f) => /Math\.hypot\s*\(/.test(fsx.readFileSync(px.join(__dirname, '..', 'src', f), 'utf8').replace(/\/\/[^\n]*/g, '')));
  ok(hits.length === 0, 'Math.hypot in re-simulated files: ' + hits.join(', '));
}

// --- revives (2.1): a run revived the way the game does it (RunRec.revive + RunSim.revive after the crash animation has
// moved the sphere and the render clock has collapsed tiles) re-plays to the same score, distance, time and revives;
// the server allows one revive on a ranked run and three on an unranked one, and only where the run had crashed
{
  const { makeRunVerifier } = require('../server/verify');
  const verifyRun = makeRunVerifier(loadGame());
  // steers off the edge for a while every `every` steps, revives after each crash (up to `revives`), then quits
  function reviveRun(mode, seed, unranked, revives, { every = 2400, total = 120 * 70, extraMark = false } = {}) {
    const S2 = JSON.parse(JSON.stringify(S));
    const run = G.createRun(mode, S2, mode === 'daily' || mode === 'weekly' ? null : seed, { day: DAY, week: G.isoWeekKey(new Date(Date.parse(DAY + 'T12:00:00Z'))), unranked });
    run.rec = { inputs: [], jump: false, sq: -1, cf: -1, full: false };
    const st = run.st, ev = [], fx = [], rng = G.RNG('rv-' + seed), opts = { lethal: run.lethal, invincible: false, sens: 1 };
    let done = 0, i = 0;
    for (; i < total; i++) {
      if (!st.alive) {
        if (done >= revives) break;
        // the crash animation and the world moving on behind it, as main.js does before the revive is chosen
        st.vh -= 30; st.h -= 5; st.s += 7; st.spin += 3; G.Physics.collapse(st, st.t + 2.5);
        G.RunRec.revive(run); if (!G.RunSim.revive(run)) break; done++;
        if (extraMark) G.RunRec.revive(run); // a second mark while alive: the server must refuse the recording
      }
      const off = (i % every) > every - 400;
      if (!off && G.Bot.wantJump(st, run.P)) { G.Physics.requestJump(st); run.rec.jump = true; }
      const sv = G.RunRec.record(run, off ? 1 : G.Bot.steer(st, run.P, true) + (rng.next() - 0.5) * 0.3, opts);
      G.RunSim.step(run, sv, opts, ev, fx); fx.length = 0;
      G.Track.ensure(st.s + 260); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW)); // the game's own trim rule for revivable runs
    }
    G.RunSim.clock(run);
    return { run, inputs: run.rec.inputs.join(''), score: G.Scoring.score(run), dist: Math.floor(run.dist), time: run.time, revives: run.revives };
  }
  const W = G.isoWeekKey(new Date(Date.parse(DAY + 'T12:00:00Z')));
  const sub = (R, mode, unranked) => ({ mode, seed: R.run.seed, tt: R.run.timeLimit || undefined, week: mode === 'weekly' ? W : undefined, day: DAY, gen: G.COURSE_GEN, sim: G.SIM_REV, inputs: R.inputs, clientScore: R.score, unranked });
  for (const [mode, unranked, n] of [['classic', false, 1], ['classic', true, 3], ['hardcore', true, 3], ['rooftop', false, 1], ['daily', true, 3], ['weekly', true, 2], ['precision', true, 3]]) {
    const R = reviveRun(mode, 'ABCDEFGH', unranked, n);
    ok(R.revives === n, `${mode}${unranked ? ' unranked' : ''}: ${R.revives} revives made (want ${n})`);
    const v = verifyRun(sub(R, mode, unranked), NOW);
    ok(v.ok && v.score === R.score && v.dist === R.dist && v.time === R.time && v.revives === n && !v.flagged,
      `${mode}${unranked ? ' unranked' : ''} revived run re-plays: ${JSON.stringify(v).slice(0, 200)} vs ${R.score} ${R.dist} ${R.time}`);
    const want = (unranked ? 'u-' : '') + (mode === 'daily' ? DAY : mode === 'weekly' ? 'weekly-' + W : mode);
    ok(v.board === want, `board of a ${unranked ? 'un' : ''}ranked ${mode} run: ${v.board} (want ${want})`);
  }
  // 2.1.7: the crash is at a jump (classic RVJN8SC5, a seed of the kind the server accepts: its Precision jump at 55.1 s).
  // The last safe spot used to lie on the launch ramp, 3 m before its lip, and the revive died after 0.375 s whatever was
  // pressed; now it is the last spot before the ramp. The game's run goes on, and the server's re-play agrees with it
  {
    const run = G.createRun('classic', JSON.parse(JSON.stringify(S)), 'RVJN8SC5', { day: DAY, week: W, unranked: false });
    run.rec = { inputs: [], jump: false, sq: -1, cf: -1, full: false };
    const st = run.st, ev = [], fx = [], opts = { lethal: run.lethal, invincible: false, sens: 1 };
    const step = (steer) => {
      if (steer === null) { if (G.Bot.wantJump(st, run.P)) { G.Physics.requestJump(st); run.rec.jump = true; } steer = G.Bot.steer(st, run.P, true); }
      G.RunSim.step(run, G.RunRec.record(run, steer, opts), opts, ev, fx); fx.length = 0;
      G.Track.ensure(st.s + 260); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
    };
    const atJump = () => !st.grounded && st.row && (st.row.seg === 'bigjump' || st.row.seg === 'precision');
    while (st.alive && !(st.t > 50 && atJump()) && st.t < 70) step(null);
    ok(st.alive && st.t > 55 && st.t < 56 && st.row.seg === 'precision', 'RVJN8SC5: reached the Precision jump at t=' + st.t.toFixed(2));
    while (st.alive && st.t < 65) step(-1); // full left lock from the launch on: the landing is missed
    ok(!st.alive, 'RVJN8SC5: crashed at the jump (' + st.cause + ')');
    st.vh -= 30; st.h -= 5; st.s += 7; st.spin += 3; G.Physics.collapse(st, st.t + 2.5); // the crash animation, as above
    G.RunRec.revive(run); ok(G.RunSim.revive(run), 'RVJN8SC5: revived');
    const t0 = st.t, s0 = st.s; while (st.alive && st.t < t0 + 8) step(null);
    ok(st.alive && st.s - s0 > 300, `RVJN8SC5: rides on after the revive (alive ${st.alive}, ${(st.s - s0).toFixed(0)} m in ${(st.t - t0).toFixed(2)} s${st.alive ? '' : ', ' + st.cause})`);
    G.RunSim.clock(run);
    const R = { run, inputs: run.rec.inputs.join(''), score: G.Scoring.score(run), dist: Math.floor(run.dist), time: run.time, revives: run.revives };
    const v = verifyRun(sub(R, 'classic', false), NOW);
    ok(v.ok && v.score === R.score && v.dist === R.dist && v.time === R.time && v.revives === 1 && !v.flagged, `RVJN8SC5: the revive at the jump re-plays on the server: ${JSON.stringify(v).slice(0, 200)} vs ${R.score} ${R.dist} ${R.time}`);
  }
  // the same recordings sent with the other side's limit
  const R3 = reviveRun('classic', 'ABCDEFGH', true, 3);
  ok(verifyRun(sub(R3, 'classic', false), NOW).reason === 'bad inputs', 'three revives refused on a ranked board');
  const R2 = reviveRun('classic', 'ABCDEFGH', false, 1);
  ok(verifyRun(sub(R2, 'classic', true), NOW).ok, 'one revive is fine on an unranked board');
  // a fourth revive on an unranked run, a revive mark while the sphere is alive, and a mark at the very start
  const R4 = reviveRun('classic', 'ABCDEFGH', true, 3);
  ok(!G.RunSim.canRevive(R4.run) || R4.run.revives === 3, 'no fourth revive in the game');
  ok(verifyRun(Object.assign(sub(R4, 'classic', true), { inputs: R4.inputs.replace(/!/g, '!!') }), NOW).reason === 'bad inputs', 'double revive marks refused');
  const RX = reviveRun('classic', 'ABCDEFGH', true, 1, { extraMark: true });
  ok(verifyRun(sub(RX, 'classic', true), NOW).reason === 'bad inputs', 'a revive mark while alive refused');
  ok(verifyRun(Object.assign(sub(R2, 'classic', true), { inputs: R2.inputs.slice(0, 3) + '!' + R2.inputs.slice(3) }), NOW).reason === 'bad inputs', 'a revive before any crash refused');
  // the Daily table (submit-daily) is always ranked: one revive
  const RD = reviveRun('daily', 'x', false, 1);
  const vd = verify({ day: DAY, gen: G.COURSE_GEN, sim: G.SIM_REV, inputs: RD.inputs, clientScore: RD.score }, NOW);
  ok(vd.ok && vd.score === RD.score && vd.revives === 1, 'ranked Daily with one revive verifies: ' + JSON.stringify(vd).slice(0, 160));
  const RD3 = reviveRun('daily', 'x', true, 2);
  ok(verify({ day: DAY, gen: G.COURSE_GEN, sim: G.SIM_REV, inputs: RD3.inputs, clientScore: RD3.score }, NOW).reason === 'bad inputs', 'the ranked Daily refuses two revives');
  // Time Trial: steps are counted without the revive marks against the clock
  const RT = reviveRun('timetrial', 'ABCDEFGH', true, 2, { every: 1500, total: 120 * 60 });
  const vt = verifyRun(sub(RT, 'timetrial', true), NOW);
  ok(G.RunRec.steps(RT.inputs) <= 7200 && vt.ok && vt.score === RT.score && vt.board === 'u-timetrial-60', 'unranked Time Trial with revives: ' + JSON.stringify(vt).slice(0, 160));
}

console.log(`verify: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
