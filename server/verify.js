// Online leaderboard verifier (Node; leaderboard phase 2). It loads the game's own pure-logic scripts (no DOM) and
// re-simulates a submitted Daily Challenge recording with RunSim, the step function the game itself uses. The score
// that counts is the one computed here, never the client's. The Edge Function (phase 4) wraps the same core.
//   const { verify } = require('./server/verify'); verify({ day, gen, inputs, clientScore }, Date.now())
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FILES = ['util.js', 'themes.js', 'cosmetics.js', 'save.js', 'track.js', 'biomes.js', 'physics.js', 'modes.js'];
function loadGame(srcDir = path.join(__dirname, '..', 'src')) {
  const ctx = { console, Math, JSON, Date };
  vm.createContext(ctx);
  const code = FILES.map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n;\n') +
    '\n;globalThis.__g = { VERSION, COURSE_GEN, DEFAULT_SAVE, createRun, Scoring, RunRec };';
  vm.runInContext(code, ctx, { filename: 'prism-descent-logic.js' });
  return ctx.__g;
}

const STATS = ['hops', 'jumps', 'landings', 'perfects', 'nearMisses', 'hurdles', 'gapJumps', 'boosts', 'shards', 'roofLandings', 'bestRoofChain', 'shortcuts', 'fastFalls', 'bestCombo'];
const HOUR = 3600e3;
// the Daily course a player can be racing at time `now`: today's date somewhere between UTC-12 and UTC+14, plus a grace
// period for a run that started just before local midnight and a submission delayed by the network
function openDays(now, graceH = 2) {
  const days = new Set();
  for (let h = -12 - graceH; h <= 14; h++) days.add(new Date(now + h * HOUR).toISOString().slice(0, 10));
  return days;
}

function makeVerifier(G) {
  const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
  return function verify(sub, now = Date.now()) {
    const bad = (reason) => ({ ok: false, reason });
    if (!sub || typeof sub !== 'object') return bad('malformed');
    const { day, gen, inputs } = sub;
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return bad('bad day');
    if (!openDays(now).has(day)) return bad('day closed');
    if (gen !== G.COURSE_GEN) return bad('course version');
    if (typeof inputs !== 'string' || inputs[0] !== '*' || inputs.length > G.RunRec.MAX * 1.05 + 3) return bad('bad inputs');
    const run = G.createRun('daily', S, null, { day });
    const steps = G.RunRec.play(run, inputs);
    if (steps === null) return bad('bad inputs');
    const score = G.Scoring.score(run);
    const out = { ok: true, day, score, dist: Math.floor(run.dist), time: run.time, steps, ended: run.st.alive ? 'quit' : run.st.cause };
    for (const k of STATS) out[k] = run[k];
    // kept but flagged for review when the client's claim disagrees (a modified client, or an engine difference)
    out.flagged = Number.isFinite(sub.clientScore) && sub.clientScore !== score;
    return out;
  };
}

let cached = null;
function verify(sub, now) { if (!cached) cached = makeVerifier(loadGame()); return cached(sub, now); }
module.exports = { verify, makeVerifier, loadGame, openDays };
