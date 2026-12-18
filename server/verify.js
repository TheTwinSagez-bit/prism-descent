// Online leaderboard verifier (Node; leaderboard phase 2). It loads the game's own pure-logic scripts (no DOM) and
// re-simulates a submitted Daily Challenge recording with RunSim, the step function the game itself uses. The score
// that counts is the one computed here, never the client's. The rules live in verify-core.js, which the Supabase Edge
// Function (phase 4) runs word for word.
//   const { verify } = require('./server/verify'); verify({ day, gen, inputs, clientScore }, Date.now())
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { simRev, SIM_FILES: FILES } = require('../tools/simrev');
function loadGame(srcDir = path.join(__dirname, '..', 'src')) {
  const ctx = { console, Math, JSON, Date };
  vm.createContext(ctx);
  const code = FILES.map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n;\n') +
    '\n;globalThis.__g = { VERSION, COURSE_GEN, DEFAULT_SAVE, createRun, Scoring, RunRec, isoWeekKey };';
  vm.runInContext(code, ctx, { filename: 'prism-descent-logic.js' });
  ctx.__g.SIM_REV = simRev(srcDir);
  return ctx.__g;
}

const { openDays, makeVerifier, makeRunVerifier } = require('./verify-core');

let cached = null;
let game = null; const theGame = () => game || (game = loadGame());
function verify(sub, now) { if (!cached) cached = makeVerifier(theGame()); return cached(sub, now); }
let cachedRun = null;
function verifyRun(sub, now) { if (!cachedRun) cachedRun = makeRunVerifier(theGame()); return cachedRun(sub, now); }
module.exports = { verify, verifyRun, makeVerifier, makeRunVerifier, loadGame, openDays };
