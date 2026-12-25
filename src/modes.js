// modes.js — game modes, run state and scoring (no DOM).
'use strict';
const MODES = {
  __proto__: null, // mode keys come from saves and records
  classic: { name: 'Classic', desc: 'Endless descent. Speed keeps climbing; score is distance plus style bonuses.', competitive: true, mul: 1,
    params: () => ({ v0: 24, vmax: 72, accel: 1 }) },
  hardcore: { name: 'Hardcore', desc: 'Faster start, quicker acceleration, narrower track and nastier obstacles. Double score.', competitive: true, mul: 2,
    params: () => ({ v0: 34, vmax: 90, accel: 1.6, width: 0.78, obstacles: 1.5, moving: 1.4, d0: 0.35, rampDist: 3000 }) },
  zen: { name: 'Zen', desc: 'No lethal obstacles, steady speed you choose, and you are caught if you fall. Adds to your time and distance played and keeps its own record.', competitive: false, mul: 0.5,
    params: (S) => ({ v0: S.zenSpeed, vmax: S.zenSpeed, accel: 0, fixedSpeed: true, obstacles: 0.6, lethal: false }) },
  timetrial: { name: 'Time Trial', desc: 'Go as far as you can before the clock runs out: 30, 60, 90 or 180 seconds.', competitive: true, mul: 1,
    params: () => ({ v0: 26, vmax: 78, accel: 1.3 }) },
  practice: { name: 'Practice', desc: 'Tune speed, acceleration and gravity, pick segments, use checkpoints. Never affects records.', competitive: false, mul: 0,
    params: (S) => { const p = S.practice; return { v0: p.startSpeed, vmax: p.accel === 0 ? p.startSpeed : Math.max(p.startSpeed, 90), fixedSpeed: p.accel === 0, accel: p.accel, gravity: p.gravity, jumpH: p.jumpH, tunnelVariant: p.tunnel || null, segments: p.segments.slice(), d0: p.segments.length ? 1 : 0 }; } },
  daily: { name: 'Daily Challenge', desc: 'One fixed course per day, the same for everyone. Beat your daily best.', competitive: true, mul: 1,
    params: () => ({ v0: 26, vmax: 76, accel: 1.1, d0: 0.1 }) },
  weekly: { name: 'Weekly Challenge', desc: 'One course per week with a twist that changes every Monday, the same for everyone. Beat your weekly best.', competitive: true, mul: 1,
    params: (S, wk) => Modes.weeklyParams(Modes.weeklyTwist(wk)) },
  rooftop: { name: 'Rooftop Challenge', desc: 'About three times as many tunnels, and the points are on top of them: ground distance barely scores, roof distance scores 13×.', competitive: true, mul: 0.25, roofMul: 12,
    params: () => ({ v0: 26, vmax: 74, accel: 1, bias: { tunnel: 6, air: 1.5 } }) },
  nojump: { name: 'No-Jump Challenge', desc: 'Manual jumping is switched off. Ramps still launch you. Score ×1.25.', competitive: true, mul: 1.25,
    params: () => ({ v0: 24, vmax: 72, accel: 1, jump: false, forceNoJump: true, nojumpGen: 2 }) }, // nojumpGen 2: no jump-only rooftop routes (pass AM); also retires older No-Jump ghosts via Ghost.paramHash
  precision: { name: 'Precision', desc: 'Narrow bridges, zigzags and ribbons on a slimmer track. Score ×1.5.', competitive: true, mul: 1.5,
    params: () => ({ v0: 24, vmax: 66, accel: 0.9, width: 0.85, bias: { narrow: 6, turn: 1.5 } }) },
  custom: { name: 'Custom', desc: 'Set every rule yourself, including the course seed. Keeps its own best, separate from records.', competitive: false, mul: 1,
    params: (S) => { const c = S.custom; return { v0: c.startSpeed, vmax: c.maxSpeed, accel: c.accel, gravity: c.gravity, jumpH: c.jumpH, width: c.width, obstacles: c.obstacles, jumps: c.jumps, moving: c.moving, segments: c.segments.slice(), fixedSpeed: c.accel === 0 && c.startSpeed === c.maxSpeed }; } },
};
// modes with an online board (each verified by the server re-playing the recorded run)
const RANKED_MODES = ['classic', 'hardcore', 'timetrial', 'rooftop', 'nojump', 'precision', 'daily', 'weekly'];
// revives (2.1): a ranked run can be revived once; an unranked run (the main menu's Ranked / Unranked switch) up to three
// times, on its own online boards. Only the modes with an online board have revives (Zen catches falls; Practice has
// checkpoints; Custom keeps course bests)
const REVIVES = { ranked: 1, unranked: 3 };
const MODE_ORDER = ['classic', 'hardcore', 'zen', 'timetrial', 'rooftop', 'nojump', 'precision', 'practice', 'daily', 'weekly', 'custom'];

const Modes = {
  dailySeed(d = new Date()) { return 'DAILY-' + localDateKey(d) + '-' + COURSE_GEN; },
  // the Weekly Challenge: an ISO-week seed plus one rule twist, both fixed for the whole week (local time)
  WEEKLY_TWISTS: [
    { id: 'standard', name: 'Standard rules', p: {} },
    { id: 'lowgrav', name: 'Low gravity', p: { gravity: 0.75 } },
    { id: 'fast', name: 'Fast start', p: { v0: 34, accel: 1.3 } },
    { id: 'narrow', name: 'Narrow track', p: { width: 0.85 } },
    { id: 'busy', name: 'Busy course', p: { obstacles: 1.35, moving: 1.2 } },
    { id: 'tunnels', name: 'Tunnel week', p: { bias: { tunnel: 3 } } },
  ],
  weeklyParams(tw) { return Object.assign({ v0: 26, vmax: 76, accel: 1.1, d0: 0.15 }, JSON.parse(JSON.stringify(tw.p))); },
  weeklySeed(wk = isoWeekKey()) { return 'WEEKLY-' + wk + '-' + COURSE_GEN; },
  weeklyTwist(wk = isoWeekKey()) { const T = Modes.WEEKLY_TWISTS; return T[hashStr('twist-' + wk + '-' + COURSE_GEN) % T.length]; },
  // next Monday's local midnight, built from the date (not from today's midnight, which may not exist on a DST day: pass U)
  msToNextWeek(d = new Date()) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 - ((d.getDay() + 6) % 7)) - d; },
  msToMidnight(d = new Date()) { const n = new Date(d); n.setHours(24, 0, 0, 0); return n - d; },
  // key for records / boards (time trial keeps one per duration)
  key(mode, S) { return mode === 'timetrial' ? 'timetrial-' + S.timeTrial : mode; },
  // an unranked run keeps its records, top 10 and ghost apart from the ranked ones: its key starts with 'u-'
  label(key) {
    key = String(key);
    if (key.startsWith('u-')) return Modes.label(key.slice(2)) + ' (unranked)';
    if (key.startsWith('timetrial-')) return `Time Trial ${key.split('-')[1]}s`; return MODES[key] ? MODES[key].name : key;
  },
  // XP needed to reach level n (cumulative)
  xpFor(n) { return Math.round(100 * Math.pow(Math.max(0, n - 1), 1.45)); },
  level(xp) { let n = 1; while (n < 99 && xp >= Modes.xpFor(n + 1)) n++; return n; },
};

// A run: physics + scoring. events -> callbacks for UI / audio / FX.
function createRun(mode, S, seed, opts = {}) {
  const M = MODES[mode];
  // fixed at the start: a run can end after Sunday midnight; the leaderboard verifier passes the week it checks
  const weekKey = mode === 'weekly' ? (opts.week || isoWeekKey()) : null;
  const params = Object.assign({}, M.params(S, weekKey));
  params.fastFall = S.controls.fastFall !== false; // also updated live from Settings (pause menu)
  params.jump = !params.forceNoJump && S.controls.manualJump !== false; // manual jumping: physics only, generation reads P.forceNoJump
  let dailyKey = null;
  // one clock read: course and credit are the same day (pass AF); the leaderboard verifier passes the day it checks
  if (mode === 'daily') { dailyKey = opts.day || localDateKey(new Date()); seed = 'DAILY-' + dailyKey + '-' + COURSE_GEN; }
  if (mode === 'weekly') seed = Modes.weeklySeed(weekKey);
  const givenSeed = seed; // a seed from a link or a replay (as opposed to a random one)
  if (!seed) seed = mode === 'custom' && S.custom.seed ? S.custom.seed : randomSeed();
  Track.reset(seed, params);
  const P = Track.P;
  const st = Physics.create(P);
  Track.ensure(st.s + 400);
  // unranked (2.1): only the modes with an online board have a ranked and an unranked side
  const unranked = !!opts.unranked && RANKED_MODES.includes(mode);
  const run = {
    mode, key: (unranked ? 'u-' : '') + Modes.key(mode, S), seed, P, st, M, dailyKey, weekKey, day: dailyKey || localDateKey(), // the run's own day (share card, pass BM)
    lethal: params.lethal !== false, invincible: mode === 'practice' && S.practice.invincible,
    checkpoints: mode === 'practice' && S.practice.checkpoints,
    timeLimit: mode === 'timetrial' ? S.timeTrial : 0,
    competitive: M.competitive && !opts.debug,
    time: 0, dist: 0, bonus: 0, combo: 0, comboT: 0, bestCombo: 0, mult: 1,
    nearMisses: 0, perfects: 0, landings: 0, shards: 0, boosts: 0, jumps: 0, hops: 0, fastFalls: 0, hurdles: 0, gapJumps: 0, shortcuts: 0, airTime: 0, maxAir: 0,
    roofLandings: 0, roofChain: 0, bestRoofChain: 0, roofDist: 0, onRoof: false, roofSeen: false, ceilings: 0,
    over: false, result: '', cps: [], nextCp: 300, debugUsed: !!opts.debug, recovers: 0,
    unranked, revives: 0, reviveMax: RANKED_MODES.includes(mode) ? (unranked ? REVIVES.unranked : REVIVES.ranked) : 0,
    log: [], sens: S.controls.sensitivity,
    // ranked recording (RunRec): every mode with an online board. A run on a chosen course (a seed link, Same seed,
    // Replay seed) is played and recorded like any other but is not sent online (seeded): its course was not random
    rec: RANKED_MODES.includes(mode) ? { inputs: [], jump: false, sq: -1, cf: -1, full: false } : null,
    seeded: !!givenSeed && mode !== 'daily' && mode !== 'weekly',
  };
  run.cps.push({ s: st.s, x: 0, vs: st.vs, t: 0 });
  // per-course best: the rules plus the seed actually raced (none when the seed was random)
  if (mode === 'custom' && opts.courseKey) run.courseKey = opts.courseKey;
  else if (mode === 'custom' && typeof CourseCode !== 'undefined') run.courseKey = CourseCode.key(Object.assign({}, S.custom, { seed: givenSeed || S.custom.seed || '' }));
  return run;
}

const Scoring = {
  NEAR: 50, PERFECT: 75, SHARD: 25, BOOST: 20, LAND: 10, HURDLE: 60, GAP: 80,
  ROOF: 40, SHORTCUT: 120, ROOF_DIST: 1, // rooftop landing (× chain, up to 4), jump up onto a roof, extra points per metre on roofs
  score(run) { return Math.floor(run.dist * run.M.mul + run.bonus); },
  // apply a bonus with the combo multiplier; returns points
  // pickups (shards) use the current multiplier but don't build or extend the combo: only skill moves do
  bonus(run, base, label, pickup = false) {
    if (!pickup) {
      run.combo++; run.comboT = 4; run.bestCombo = Math.max(run.bestCombo, run.combo);
      run.mult = Math.min(5, 1 + 0.25 * (run.combo - 1));
    }
    const pts = Math.round(base * run.mult * Math.max(0.5, run.M.mul || 0.5));
    run.bonus += pts;
    run.log.push([label, pts]);
    return pts;
  },
  tick(run, dt) {
    if (run.comboT > 0) { run.comboT -= dt; if (run.comboT <= 0) { run.combo = 0; run.mult = 1; } }
  },
  xp(run) {
    // the flat participation XP ramps in over the first 10 s, so instant finishes / crashes can't be farmed (pass X)
    const base = 10 * Math.min(1, (run.time || 0) / 10) + run.dist / 20 + run.bonus / 40;
    const mul = run.mode === 'practice' ? 0.25 : run.mode === 'zen' ? 0.5 : run.mode === 'hardcore' ? 1.5 : 1;
    return Math.max(1, Math.round(base * mul));
  },
};

// Headless run simulation: one fixed physics step and everything in it that changes the score or the run's statistics,
// with no sound, picture or DOM. The game (Main.update) and the online leaderboard's verifier run the same code, so a
// verified score is the score the player saw. Presentation is returned as items [kind, ...] in event order; the game
// plays them (Main.present) and the verifier ignores them.
const RunSim = {
  step(run, steer, opts, ev, out) {
    const st = run.st, s0 = st.s;
    Physics.step(st, steer, SIM_DT, run.P, opts, ev);
    Scoring.tick(run, SIM_DT); // the combo window, step by step: the same at any frame rate (pass AY)
    for (const e of ev) RunSim.event(run, e, out);
    ev.length = 0;
    RunSim.roofTick(run, st, st.s - s0, out);
  },
  event(run, e, out) {
    const st = run.st;
    switch (e[0]) {
      case 'land': {
        const air = e[1], impact = e[2], tile = e[3], manual = e[5], overGap = e[6], fromRoof = e[7], dropped = e[8], caught = e[9];
        if (caught) run.roofChain = 0; // a Zen / practice catch is not a rooftop landing
        else run.airTime += air; // air time counts flights that land: a fall into the void never does (pass AW)
        if (dropped) run.fastFalls++;
        // rooftop rewards: jumping up onto a roof (shortcut), or crossing a gap onto a roof (chain).
        // Hopping in place on the same roof earns nothing extra (it still scores double distance).
        if (!caught && tile && tile.roof && air > 0.15 && (!fromRoof || overGap)) {
          run.roofLandings++; run.roofChain++; run.bestRoofChain = Math.max(run.bestRoofChain, run.roofChain);
          const up = manual && !fromRoof; // jumped up onto the roof: a rooftop shortcut
          if (up) run.shortcuts++;
          out.push(['roof', Scoring.bonus(run, (up ? Scoring.SHORTCUT : Scoring.ROOF) * Math.min(4, run.roofChain), 'roof'), up, run.roofChain]);
        }
        if (!caught && manual && overGap) { run.gapJumps++; out.push(['gap', Scoring.bonus(run, Scoring.GAP, 'gap')]); }
        if (air > 0.25) {
          run.landings++;
          out.push(['land', air, impact, manual, caught]);
          const off = tile && tile.mv ? Track.tileX(tile, st.t) : 0;
          const margin = tile ? Math.min(st.x - (tile.x0 + off), (tile.x1 + off) - st.x) : 0;
          // perfect landings reward launches (ramps, drops); manual hops score through hurdles / gaps instead
          if (!caught && !manual && air > 0.5 && margin > 0.7 && Math.abs(st.vx) < 8) { run.perfects++; out.push(['perfect', Scoring.bonus(run, Scoring.PERFECT, 'perfect')]); }
        }
        break;
      }
      case 'launch': run.jumps++; out.push(['launch']); break;
      case 'drop': out.push(['drop']); break;
      case 'ceiling': run.ceilings++; out.push(['ceiling']); break;
      case 'jump': run.hops++; out.push(['jump']); break;
      case 'hurdle': run.hurdles++; out.push(['hurdle', Scoring.bonus(run, Scoring.HURDLE, 'hurdle')]); break;
      case 'nearmiss': run.nearMisses++; out.push(['near', Scoring.bonus(run, Scoring.NEAR, 'near')]); break;
      case 'boost': run.boosts++; Scoring.bonus(run, Scoring.BOOST, 'boost'); out.push(['boost']); break;
      case 'shard': run.shards++; out.push(['shard', Scoring.bonus(run, Scoring.SHARD, 'shard', true)]); break;
      case 'bump': out.push(['bump']); break;
      case 'recover': run.recovers++; out.push(['recover']); break;
      case 'die': out.push(['die', e[1]]); break;
    }
  },
  // a revive (2.1): the crashed run goes on from its last safe spot (Physics.recover, as Zen catches a fall), with no
  // combo, rooftop or shard chain carried over the crash. The game and the leaderboard's verifier both call this at the
  // recorded revive mark, so a revived run re-plays exactly. Returns false when the run cannot be revived.
  canRevive(run) { return !!run && !run.st.alive && run.revives < (run.reviveMax || 0); },
  revive(run) {
    if (!RunSim.canRevive(run)) return false;
    const st = run.st;
    Physics.recover(st); st.cause = '';
    run.revives++;
    run.combo = 0; run.comboT = 0; run.mult = 1; run.roofChain = 0; run.onRoof = false; run.shardChain = 0; run.shardAt = null;
    RunSim.clock(run); // the distance and score of the place it goes on from, already in the countdown: they were the crash's until "Go" (2.1.10)
    return true;
  },
  // rooftops: distance there scores double; touching anything else ends a rooftop chain
  roofTick(run, st, ds, out) {
    if (!st.grounded || !st.tile) return;
    if (st.tile.roof) {
      run.roofDist += ds; run.bonus += ds * Scoring.ROOF_DIST * run.M.mul * (run.M.roofMul || 1);
      if (!run.onRoof) { run.onRoof = true; if (!run.roofSeen) { run.roofSeen = true; out.push(['roofSeen', 1 + Scoring.ROOF_DIST * (run.M.roofMul || 1)]); } }
    } else { run.onRoof = false; run.roofChain = 0; }
  },
  // the run clock is the physics clock, rounded to a microsecond (pass AV); distance from the start line
  clock(run) { run.time = Math.round(run.st.t * 1e6) / 1e6; run.dist = Math.max(0, run.st.s - 4); },
};

// Ranked-run recording (every mode with an online board; the online leaderboard verifies it by replaying it through RunSim).
// One character per physics step: steering in 1/20 steps (-20..20) and two flags (1 = jump pressed, 2 = fast fall held),
// as in tests/replay.js. The physics of a recorded run receives exactly the recorded (quantised) values. Whenever the
// control settings that reach the physics change (steering sensitivity in 1/20 steps, Manual jump, Fast fall: they can
// be changed from the pause menu), a three-character token '*' + sensitivity + flags precedes the next step. A revive
// (2.1) is the one character '!' right after the step the run crashed on.
const RunRec = {
  MAX: 120 * 60 * 30, // 30 minutes of steps; a longer run is not recorded to the end (and cannot be ranked)
  enc(q, f) { return String.fromCharCode(0x30 + (q + 20) + 41 * f); },
  quant(steer) { return Math.round(clamp(steer, -1, 1) * 20); },
  sensQ(sens) { return clamp(Math.round((sens || 1) * 20), 6, 50); }, // the slider's range, 0.3 to 2.5
  // one recorded step of a ranked run: a settings token when the controls changed, then the quantised step. Here, not in
  // main.js, so the encoder is part of the game logic the leaderboard's SIM_REV covers (pass CH a-F3)
  record(run, steer, opts) {
    const R = run.rec, sq = RunRec.sensQ(opts.sens), cf = (run.P.jump !== false ? 1 : 0) | (run.P.fastFall !== false ? 2 : 0);
    opts.sens = sq / 20;
    const q = RunRec.quant(steer);
    if (R.inputs.length < RunRec.MAX) {
      if (sq !== R.sq || cf !== R.cf) { R.sq = sq; R.cf = cf; R.inputs.push('*' + String.fromCharCode(0x30 + sq, 0x30 + cf)); }
      R.inputs.push(RunRec.enc(q, (R.jump ? 1 : 0) | (run.st.drop ? 2 : 0)));
    } else R.full = true;
    R.jump = false;
    return q / 20;
  },
  // marks a revive in the recording; the caller then calls RunSim.revive (Main.revive)
  revive(run) { const R = run.rec; if (!R) return; if (R.inputs.length < RunRec.MAX) R.inputs.push('!'); else R.full = true; },
  // the number of physics steps in a recording (settings tokens and revive marks are not steps)
  steps(inputs) { let n = 0; for (let i = 0; i < inputs.length; i++) if (inputs[i] === '*') i += 2; else if (inputs[i] !== '!') n++; return n; },
  // replays a recording headlessly on a fresh run; returns the number of steps, or null if the recording is malformed
  // (unknown characters, bad tokens, or steps after the run ended)
  play(run, inputs) {
    const st = run.st, ev = [], fx = [], opts = { lethal: run.lethal, invincible: false, sens: 1 };
    let steps = 0;
    for (let i = 0; i < inputs.length; i++) {
      const n = inputs.charCodeAt(i) - 0x30;
      if (inputs[i] === '*') {
        const sq = inputs.charCodeAt(i + 1) - 0x30, cf = inputs.charCodeAt(i + 2) - 0x30;
        if (!(sq >= 6 && sq <= 50 && cf >= 0 && cf <= 3)) return null;
        opts.sens = sq / 20; if (!run.P.forceNoJump) run.P.jump = !!(cf & 1); run.P.fastFall = !!(cf & 2);
        i += 2; continue;
      }
      if (inputs[i] === '!') { if (!RunSim.revive(run)) return null; continue; } // a revive only where the run allows one
      if (!(n >= 0 && n < 164) || !st.alive || steps >= RunRec.MAX) return null;
      if (Math.floor(n / 41) & 1) Physics.requestJump(st);
      st.drop = !!(Math.floor(n / 41) & 2);
      RunSim.step(run, ((n % 41) - 20) / 20, opts, ev, fx); fx.length = 0;
      Track.ensure(st.s + 200); Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * ROW));
      steps++;
    }
    RunSim.clock(run);
    return steps;
  },
};

// Ghost race: the best run per record key is stored as position samples (s, x, h every 0.1 s of game time) and replayed
// as a translucent sphere when you race the same seed with the same course parameters. Positions, not inputs, so a
// ghost never desynchronises; the course-generator version and a hash of the track parameters guard against layout
// changes (a stale ghost is simply not shown).
const Ghost = {
  RATE: 0.1, MAX_SAMPLES: 6000, MAX_GHOSTS: 16, MAX_CHARS: 400000, Q: 100, // 10 min at 10 Hz; positions stored in 0.01-unit steps
  MODES: ['classic', 'hardcore', 'timetrial', 'rooftop', 'nojump', 'precision', 'daily', 'weekly'],
  gen() { return COURSE_GEN; },
  // course parameters only: the player's own control settings (manual jump, fast fall) don't change the layout
  paramHash(P) { const q = Object.assign({}, P); delete q.jump; delete q.fastFall; return hashStr(JSON.stringify(q)).toString(36); },
  eligible(run) { return Ghost.MODES.includes(run.mode) && !run.debugUsed; },
  // called by createRun's caller once the run exists
  begin(run) {
    // sample k is the state at k * RATE seconds: the first one is the start position
    run.ghostRec = Ghost.eligible(run) ? { pts: [run.st.s, run.st.x, run.st.h], ph: Ghost.paramHash(run.P) } : null;
    run.ghost = null;
    const D = Save.data, g = D.ghosts && D.ghosts[run.key];
    // decoded whatever the setting: the toggle applies at once, mid-run included (main.js checks it every frame; pass AL-b)
    if (!g || !run.ghostRec) return;
    if (g.seed !== run.seed || g.gen !== Ghost.gen() || g.ph !== run.ghostRec.ph) return;
    const pts = Ghost.decode(g.data);
    if (pts && pts.length >= 6) run.ghost = { pts, n: pts.length / 3, score: g.score, dist: g.dist, endT: Number.isFinite(g.endT) ? g.endT : null };
  },
  // sampled on the physics clock st.t, the clock the sampled position belongs to (the frame clock runs ahead of it
  // by the unsimulated remainder, which differs between frame rates; pass AT)
  sample(run, st) {
    const R = run.ghostRec; if (!R) return;
    // samples fall between physics steps: step back along the track by the overshoot so sample k lands at k * RATE
    for (let k = R.pts.length / 3; k * Ghost.RATE <= st.t + 1e-6 && R.pts.length < Ghost.MAX_SAMPLES * 3; k++) R.pts.push(st.s - st.vs * (st.t - k * Ghost.RATE), st.x, st.h);
  },
  // the run crashed: one last sample at the crash position, so its ghost stops where the run did
  end(run, st) {
    const R = run.ghostRec; if (!R || R.ended || R.pts.length >= Ghost.MAX_SAMPLES * 3) return;
    R.ended = true; R.pts.push(st.s, st.x, st.h); R.endT = st.t; // its real time: the last stretch replays at the crash speed (pass AY)
  },
  // position of the ghost at physics time t (seconds), into out [s, x, h]; false once it has finished
  at(gh, t, out) {
    const f = t / Ghost.RATE, i = Math.floor(f);
    if (gh.endT != null && gh.n >= 2) { // a crashed recording: the last sample is the crash, at endT, not at (n - 1) * RATE
      const tl = (gh.n - 2) * Ghost.RATE;
      if (t >= tl && gh.endT > tl) { const u = clamp((t - tl) / (gh.endT - tl), 0, 1), a = (gh.n - 2) * 3; for (let j = 0; j < 3; j++) out[j] = gh.pts[a + j] + (gh.pts[a + 3 + j] - gh.pts[a + j]) * u; return t < gh.endT; }
    }
    if (i >= gh.n - 1) { const k = (gh.n - 1) * 3; out[0] = gh.pts[k]; out[1] = gh.pts[k + 1]; out[2] = gh.pts[k + 2]; return false; }
    const a = Math.max(0, i) * 3, u = clamp(f - i, 0, 1);
    for (let j = 0; j < 3; j++) out[j] = gh.pts[a + j] + (gh.pts[a + 3 + j] - gh.pts[a + j]) * u;
    return true;
  },
  // store the finished run as this key's ghost if it set the record
  save(run, score) {
    const R = run.ghostRec; if (!R || R.pts.length < 6) return false;
    const D = Save.data, G = D.ghosts || (D.ghosts = {});
    G[run.key] = { seed: run.seed, gen: Ghost.gen(), ph: R.ph, score, dist: Math.floor(run.dist), date: Date.now(), data: Ghost.encode(R.pts) };
    if (R.ended && Number.isFinite(R.endT)) G[run.key].endT = Math.round(R.endT * 1e4) / 1e4; // optional: older saves have none
    // bounded storage: at most MAX_GHOSTS ghosts and MAX_CHARS of sample data in total; the oldest go first
    const keys = Object.keys(G).sort((a, b) => G[a].date - G[b].date);
    let total = keys.reduce((n, k) => n + G[k].data.length, 0);
    while (keys.length > 1 && (keys.length > Ghost.MAX_GHOSTS || total > Ghost.MAX_CHARS)) { const k = keys.shift(); if (k === run.key) { keys.push(k); continue; } total -= G[k].data.length; delete G[k]; }
    return true;
  },
  // s as deltas, x and h absolute; int16 little-endian, base64url
  encode(pts) {
    const n = pts.length / 3, a = new Int16Array(n * 3), Q = Ghost.Q, c = (v) => clamp(Math.round(v), -32768, 32767);
    let ps = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.round(pts[i * 3] * Q); a[i * 3] = c(s - ps); ps += a[i * 3];
      a[i * 3 + 1] = c(pts[i * 3 + 1] * Q); a[i * 3 + 2] = c(pts[i * 3 + 2] * Q);
    }
    return b64uEncode(new Uint8Array(a.buffer));
  },
  decode(str) {
    try {
      if (typeof str !== 'string' || !/^[A-Za-z0-9_-]+$/.test(str)) return null;
      const b = b64uDecode(str); if (b.length % 6 || b.length > Ghost.MAX_SAMPLES * 6) return null;
      const a = new Int16Array(b.buffer, b.byteOffset, b.length / 2), out = new Float32Array(a.length), Q = Ghost.Q;
      let s = 0;
      for (let i = 0; i < a.length; i += 3) { s += a[i]; out[i] = s / Q; out[i + 1] = a[i + 1] / Q; out[i + 2] = a[i + 2] / Q; }
      return out;
    } catch (e) { return null; }
  },
  // drop anything malformed (save validation)
  clean(G) {
    const out = {};
    if (!G || typeof G !== 'object') return out;
    for (const [k, g] of Object.entries(G)) {
      if (!g || typeof g !== 'object' || typeof g.data !== 'string' || g.data.length > Ghost.MAX_SAMPLES * 8 + 8 || typeof g.seed !== 'string' || typeof g.gen !== 'string' || typeof g.ph !== 'string') continue;
      out[k] = { seed: g.seed.slice(0, 40), gen: g.gen.slice(0, 12), ph: g.ph.slice(0, 16), score: Number.isFinite(g.score) ? Math.max(0, g.score) : 0, dist: Number.isFinite(g.dist) ? Math.max(0, g.dist) : 0, date: Number.isFinite(g.date) ? g.date : 0, data: g.data };
      if (Number.isFinite(g.endT) && g.endT >= 0) out[k].endT = g.endT;
    }
    return out;
  },
};

// Course codes: Custom-mode rules (+ seed, segment list and a name) as a compact, shareable `PC1.` string.
// Segment ids are stored by name, so codes survive reordering of SEGMENTS. Every field is clamped on decode.
const COURSE_FIELDS = [ // [key, min, max, scale] -> one byte each: round((v - min) * scale)
  ['startSpeed', 10, 70, 4], ['maxSpeed', 10, 90, 3], ['accel', 0, 3, 80], ['gravity', 0.4, 2, 150], ['jumpH', 0.8, 3, 100],
  ['width', 0.6, 1.6, 250], ['obstacles', 0, 2, 120], ['jumps', 0, 2, 120], ['moving', 0, 2, 120],
];
const CourseCode = {
  PREFIX: 'PC1.',
  encode(C, name = '') {
    const bytes = [1];
    for (const [k, lo, hi, sc] of COURSE_FIELDS) bytes.push(clamp(Math.round((clamp(Number(C[k]) || 0, lo, hi) - lo) * sc), 0, 255));
    // strings: UTF-8 with a length prefix (two bytes for the segment list, which can exceed 255)
    const str = (s, max, wide) => { let u = unescape(encodeURIComponent(cpSlice(s || '', max))); u = u.slice(0, wide ? 4000 : 255); if (wide) bytes.push(u.length >> 8); bytes.push(u.length & 255); for (let i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i)); };
    str(cleanSeed(C.seed || ''), 24);
    // canonical (catalogue) order: generation ignores pick order, so the same rules give the same code and key
    { const pick = new Set((Array.isArray(C.segments) ? C.segments : []).filter((id) => typeof id === 'string' && SEG_BY_ID[id])); str(SEGMENTS.filter((s) => pick.has(s.id)).map((s) => s.id).join(','), 4000, true); }
    str(cpSlice(String(name || '').replace(/[\u0000-\u001f]/g, ''), 32), 128);
    return CourseCode.PREFIX + b64uEncode(bytes);
  },
  decode(code) {
    code = String(code || '').trim().replace(/^.*[?&]course=/, '').replace(/[&#].*$/, '');
    if (!code.startsWith(CourseCode.PREFIX)) throw new Error('Course codes start with "PC1."');
    const body = code.slice(CourseCode.PREFIX.length);
    if (!/^[A-Za-z0-9_-]+$/.test(body)) throw new Error('That course code is not valid');
    let b; try { b = b64uDecode(body); } catch (e) { throw new Error('That course code is not valid'); }
    let i = 0;
    const need = (n) => { if (i + n > b.length) throw new Error('That course code is incomplete'); };
    need(1); if (b[i++] !== 1) throw new Error('Unsupported course code version');
    const C = {};
    for (const [k, lo, hi, sc] of COURSE_FIELDS) { need(1); C[k] = clamp(lo + b[i++] / sc, lo, hi); }
    C.startSpeed = Math.round(C.startSpeed); C.maxSpeed = Math.max(C.startSpeed, Math.round(C.maxSpeed));
    for (const k of ['accel', 'obstacles', 'jumps', 'moving']) C[k] = Math.round(C[k] * 10) / 10;
    for (const k of ['gravity', 'jumpH', 'width']) C[k] = Math.round(C[k] * 20) / 20;
    const str = (wide) => { need(wide ? 2 : 1); const n = wide ? (b[i++] << 8) | b[i++] : b[i++]; need(n); let s = ''; for (let j = 0; j < n; j++) s += String.fromCharCode(b[i + j]); i += n; try { return decodeURIComponent(escape(s)); } catch (e) { throw new Error('That course code is not valid'); } };
    C.seed = cleanSeed(str());
    C.segments = [...new Set(str(true).split(',').filter((id) => SEG_BY_ID[id]))];
    const name = cpSlice(str().replace(/[\u0000-\u001f]/g, ''), 32);
    return { custom: C, name };
  },
  // identity of a set of rules (name excluded), for per-course bests
  key(C) { return 'c' + hashStr(CourseCode.encode(C, '')).toString(36); },
};
