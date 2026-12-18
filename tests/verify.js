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

console.log(`verify: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
