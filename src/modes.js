// modes.js — game modes, run state and scoring (no DOM).
'use strict';
const MODES = {
  classic: { name: 'Classic', desc: 'Endless descent. Speed keeps climbing; score is distance plus style bonuses.', competitive: true, mul: 1,
    params: () => ({ v0: 24, vmax: 72, accel: 1 }) },
  hardcore: { name: 'Hardcore', desc: 'Faster start, quicker acceleration, narrower track and nastier obstacles. Double score.', competitive: true, mul: 2,
    params: () => ({ v0: 34, vmax: 90, accel: 1.6, width: 0.78, obstacles: 1.5, moving: 1.4, d0: 0.35, rampDist: 3000 }) },
  zen: { name: 'Zen', desc: 'No lethal obstacles, steady speed you choose, and you are caught if you fall. Just enjoy the view.', competitive: false, mul: 0.5,
    params: (S) => ({ v0: S.zenSpeed, vmax: S.zenSpeed, accel: 0, fixedSpeed: true, obstacles: 0.6, lethal: false }) },
  timetrial: { name: 'Time Trial', desc: 'Go as far as you can before the clock runs out: 30, 60, 90 or 180 seconds.', competitive: true, mul: 1,
    params: () => ({ v0: 26, vmax: 78, accel: 1.3 }) },
  practice: { name: 'Practice', desc: 'Tune speed, acceleration and gravity, pick segments, use checkpoints. Never affects records.', competitive: false, mul: 0,
    params: (S) => { const p = S.practice; return { v0: p.startSpeed, vmax: p.accel === 0 ? p.startSpeed : Math.max(p.startSpeed, 90), fixedSpeed: p.accel === 0, accel: p.accel, gravity: p.gravity, jumpH: p.jumpH, tunnelVariant: p.tunnel || null, segments: p.segments.slice(), d0: p.segments.length ? 1 : 0 }; } },
  daily: { name: 'Daily Challenge', desc: 'One fixed course per day, the same for everyone on this version. Beat your daily best.', competitive: true, mul: 1,
    params: () => ({ v0: 26, vmax: 76, accel: 1.1, d0: 0.1 }) },
  rooftop: { name: 'Rooftop Challenge', desc: 'About three times as many tunnels, and the points are on top of them: ground distance barely scores, roof distance scores 12×.', competitive: true, mul: 0.25, roofMul: 12,
    params: () => ({ v0: 26, vmax: 74, accel: 1, bias: { tunnel: 6, air: 1.5 } }) },
  nojump: { name: 'No-Jump Challenge', desc: 'Manual jumping is switched off. Ramps still launch you. Score ×1.25.', competitive: true, mul: 1.25,
    params: () => ({ v0: 24, vmax: 72, accel: 1, jump: false, forceNoJump: true }) },
  precision: { name: 'Precision', desc: 'Narrow bridges, zigzags and ribbons on a slimmer track. Score ×1.5.', competitive: true, mul: 1.5,
    params: () => ({ v0: 24, vmax: 66, accel: 0.9, width: 0.85, bias: { narrow: 6, turn: 1.5 } }) },
  custom: { name: 'Custom', desc: 'Set every rule yourself, including the course seed. Keeps its own best, separate from records.', competitive: false, mul: 1,
    params: (S) => { const c = S.custom; return { v0: c.startSpeed, vmax: c.maxSpeed, accel: c.accel, gravity: c.gravity, jumpH: c.jumpH, width: c.width, obstacles: c.obstacles, jumps: c.jumps, moving: c.moving, segments: c.segments.slice(), fixedSpeed: c.accel === 0 && c.startSpeed === c.maxSpeed }; } },
};
const MODE_ORDER = ['classic', 'hardcore', 'zen', 'timetrial', 'rooftop', 'nojump', 'precision', 'practice', 'daily', 'custom'];

const Modes = {
  dailySeed(d = new Date()) { return 'DAILY-' + localDateKey(d) + '-' + VERSION.split('.').slice(0, 2).join('.'); },
  msToMidnight(d = new Date()) { const n = new Date(d); n.setHours(24, 0, 0, 0); return n - d; },
  // key for records / boards (time trial keeps one per duration)
  key(mode, S) { return mode === 'timetrial' ? 'timetrial-' + S.timeTrial : mode; },
  label(key) { if (key.startsWith('timetrial-')) return `Time Trial ${key.split('-')[1]}s`; return MODES[key] ? MODES[key].name : key; },
  // XP needed to reach level n (cumulative)
  xpFor(n) { return Math.round(100 * Math.pow(Math.max(0, n - 1), 1.45)); },
  level(xp) { let n = 1; while (n < 99 && xp >= Modes.xpFor(n + 1)) n++; return n; },
};

// A run: physics + scoring. events -> callbacks for UI / audio / FX.
function createRun(mode, S, seed, opts = {}) {
  const M = MODES[mode];
  const params = Object.assign({}, M.params(S));
  params.fastFall = S.controls.fastFall !== false;
  params.jump = !params.forceNoJump && S.controls.manualJump !== false; // manual jumping (course layout never depends on it)
  if (mode === 'daily') seed = Modes.dailySeed();
  if (!seed) seed = mode === 'custom' && S.custom.seed ? S.custom.seed : randomSeed();
  Track.reset(seed, params);
  const P = Track.P;
  const st = Physics.create(P);
  Track.ensure(st.s + 400);
  const run = {
    mode, key: Modes.key(mode, S), seed, P, st, M,
    lethal: params.lethal !== false, invincible: mode === 'practice' && S.practice.invincible,
    checkpoints: mode === 'practice' && S.practice.checkpoints,
    timeLimit: mode === 'timetrial' ? S.timeTrial : 0,
    competitive: M.competitive && !opts.debug,
    time: 0, dist: 0, bonus: 0, combo: 0, comboT: 0, bestCombo: 0, mult: 1,
    nearMisses: 0, perfects: 0, landings: 0, shards: 0, boosts: 0, jumps: 0, hops: 0, fastFalls: 0, hurdles: 0, gapJumps: 0, shortcuts: 0, airTime: 0, maxAir: 0,
    roofLandings: 0, roofChain: 0, bestRoofChain: 0, roofDist: 0, onRoof: false, roofSeen: false, ceilings: 0,
    over: false, result: '', cps: [], nextCp: 300, debugUsed: !!opts.debug, recovers: 0,
    log: [], sens: S.controls.sensitivity,
  };
  run.cps.push({ s: st.s, x: 0, vs: st.vs, t: 0 });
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
    const base = 10 + run.dist / 20 + run.bonus / 40;
    const mul = run.mode === 'practice' ? 0.25 : run.mode === 'zen' ? 0.5 : run.mode === 'hardcore' ? 1.5 : 1;
    return Math.max(1, Math.round(base * mul));
  },
};
