// Stress QA for generation and physics (Node, no browser):
//  1. 10,000+ generated segments across profiles, every row statically verified (reachable safe corridor)
//  2. 1,000+ manual-jump scenarios: the autopilot hops at random moments on random courses and must survive
//  3. 1,000+ tunnel transitions (entry → exit), ground route and rooftop route, every variant, many profiles
//  4. 100 restart cycles: same seed → identical course and identical simulated run (determinism, no state leaks)
// It also prints generation metrics: segment mix, hard-segment streaks, featureless "filler" rows, difficulty by distance.
// Usage: node tests/stress.js [scale=1]   (scale < 1 for a quick run; counts are reported as executed)
'use strict';
const { load } = require('./lib');
const G = load();
const SCALE = Number(process.argv[2] || 1);
let fails = 0;
const bad = (m) => { fails++; if (fails < 40) console.log('FAIL', m); };
const PROFILES = {
  classic: { v0: 24, vmax: 72, accel: 1 },
  hardcore: { v0: 34, vmax: 90, accel: 1.6, width: 0.78, obstacles: 1.5, moving: 1.4, d0: 0.35, rampDist: 3000 },
  rooftop: { v0: 26, vmax: 74, accel: 1, bias: { tunnel: 6, air: 1.5 } },
  precision: { v0: 24, vmax: 66, accel: 0.9, width: 0.85, bias: { narrow: 6, turn: 1.5 } },
  zen: { v0: 18, vmax: 18, accel: 0, fixedSpeed: true },
  lowgrav: { v0: 14, vmax: 40, accel: 0.5, gravity: 0.5 },
  highgrav: { v0: 40, vmax: 90, accel: 2.5, gravity: 2 },
  lowjump: { v0: 24, vmax: 60, accel: 1, jumpH: 0.8 },
  highjump: { v0: 24, vmax: 60, accel: 1, jumpH: 3 },
  nojump: { v0: 24, vmax: 72, accel: 1, jump: false },
};
const segInfo = (id) => G.SEGMENTS.find((s) => s.id === id) || {};
const isHard = (id) => { const s = segInfo(id); return s.int != null ? s.int >= 0.7 : s.tier >= 0.25; };
// a row with nothing going on: one flat standard tile, straight, no hazards / pickups / pads / tunnel
const featureless = (r) => !r.gap && !r.air && !r.tunnel && r.tiles.length === 1 && r.tiles[0].kind === 0 && r.tiles[0].h0 === 0 && r.tiles[0].h1 === 0
  && !r.obs.length && !r.pads.length && !r.shards.length && Math.abs(r.curv) < 1e-6 && Math.abs(r.bank0) < 1e-6 && Math.abs(r.bank1) < 1e-6
  && r.tiles[0].x1 - r.tiles[0].x0 >= 5.5 && Math.abs(r.pitch - 0.14) < 0.05; // narrow bridges and steep drops are features

// ---------- 1. segments ----------
const t0 = Date.now();
const SEG_TARGET = Math.round(10000 * SCALE);
let segs = 0, rowsChecked = 0, featureRows = 0, longestHard = 0, deadRows = 0, plainRun = 0;
const mix = {}, byKm = []; // byKm[k] = { rows, featureless, hard }
for (let seedI = 0; segs < SEG_TARGET; seedI++) {
  const names = Object.keys(PROFILES), pn = names[seedI % names.length];
  G.Track.reset('stress-' + seedI, PROFILES[pn]);
  let checked = 0, lastSeg = -1, streak = 0;
  const startCount = G.Track.G.segCount;
  while (G.Track.G.segCount - startCount < 120 && segs < SEG_TARGET) {
    G.Track.ensure((G.Track.base + G.Track.rows.length) * G.ROW + 400);
    const end = G.Track.base + G.Track.rows.length;
    const pr = G.Track.check(Math.max(G.Track.base, checked - 1), end);
    for (const p of pr) bad(`static ${pn} seed ${seedI}: ${p.join(':')}`);
    for (let i = Math.max(G.Track.base, checked); i < end; i++) {
      const r = G.Track.row(i); rowsChecked++;
      const km = Math.floor(r.s0 / 1000), b = (byKm[km] = byKm[km] || { rows: 0, featureless: 0, hard: 0 });
      b.rows++; const f = featureless(r); if (f) { featureRows++; b.featureless++; }
      // dead stretch: 8+ consecutive plain rows (16 m with nothing to react to)
      if (f) { plainRun++; if (plainRun === 8) deadRows += 8; else if (plainRun > 8) deadRows++; } else plainRun = 0;
      if (r.segIdx !== lastSeg) {
        lastSeg = r.segIdx; segs++; mix[r.seg] = (mix[r.seg] || 0) + 1;
        if (isHard(r.seg)) { streak++; longestHard = Math.max(longestHard, streak); b.hard++; } else streak = 0;
      }
    }
    checked = end;
    G.Track.trim((end - 30) * G.ROW);
  }
}
const types = Object.keys(mix).length;
console.log(`segments: ${segs} generated across ${Object.keys(PROFILES).length} profiles, ${rowsChecked} rows statically checked, ${types} distinct types (${(Date.now() - t0) / 1000 | 0} s)`);
console.log(`  featureless rows ${(100 * featureRows / rowsChecked).toFixed(1)} %, in dead stretches (8+ plain rows in a row) ${(100 * deadRows / rowsChecked).toFixed(1)} %, longest run of hard segments ${longestHard}`);
console.log('  by km (rows, featureless %, hard segments):', byKm.slice(0, 10).map((b, k) => b ? `${k}:${(100 * b.featureless / b.rows).toFixed(0)}%/${b.hard}` : '').join(' '));

// ---------- 2. jump scenarios ----------
const t1 = Date.now();
const JUMP_TARGET = Math.round(1000 * SCALE);
let jumps = 0, jumpRuns = 0, jumpDeaths = 0;
const jumpDeathSegs = {};
for (let i = 0; jumps < JUMP_TARGET; i++) {
  const names = Object.keys(PROFILES).filter((n) => n !== 'nojump'), pn = names[i % names.length];
  G.Track.reset('hop-' + i, PROFILES[pn]);
  const P = G.Track.P, st = G.Physics.create(P), ev = [], rng = G.RNG(9000 + i);
  let steps = 0, nextHop = rng.range(0.3, 1.5), launchSeg = -1;
  jumpRuns++;
  while (st.alive && steps < 120 * 40 && jumps < JUMP_TARGET) {
    if (steps / 120 >= nextHop) { if (st.grounded) G.Physics.requestJump(st); nextHop += rng.range(0.4, 1.6); }
    G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev);
    for (const e of ev) { if (e[0] === 'jump') jumps++; if (e[0] === 'launch') { const r = G.Track.rowAt(st.s); launchSeg = r ? r.segIdx : -1; } }
    ev.length = 0;
    if (steps++ % 60 === 0) { G.Track.ensure(st.s + 300); G.Track.trim(st.s - 40); }
  }
  if (!st.alive) {
    jumpDeaths++;
    const r = G.Track.rowAt(st.deathS);
    // a hop that carries the sphere over a launch ramp skips the launch and drops into the gap: a visible
    // player choice, not a generator fault. Any other death after a real launch counts.
    const skipped = r && ['ramp', 'bigjump', 'precision'].includes(r.seg) && launchSeg !== r.segIdx;
    const k = (r ? r.seg + (r.tv ? ':' + r.tv : '') : '?') + '/' + st.cause + (skipped ? '/skipped-ramp' : '');
    jumpDeathSegs[k] = (jumpDeathSegs[k] || 0) + 1;
  }
}
console.log(`jumps: ${jumps} manual jumps in ${jumpRuns} runs, ${jumpDeaths} deaths ${JSON.stringify(jumpDeathSegs)} (${(Date.now() - t1) / 1000 | 0} s)`);
// Deaths after a random hop are possible by design in a few places (jumping off a moving platform or a
// precision landing at the wrong moment is a player choice). The suite fails only on deaths in segments
// where a hop must always be safe: flat ground, tunnels (ceiling, never a wall), ramps and boost sections.
const SAFE_HOP = new Set(['straight', 'gentle', 'steep', 'wide', 'curve', 'bankL', 'bankR', 'tunnel', 'opentunnel', 'boost', 'ramp', 'bigjump']);
for (const [k, n] of Object.entries(jumpDeathSegs)) if (SAFE_HOP.has(k.split(/[:/]/)[0]) && !k.endsWith('/skipped-ramp')) bad(`hop death in ${k} ×${n}`);

// ---------- 3. tunnel transitions ----------
const t2 = Date.now();
const TUN_TARGET = Math.round(1000 * SCALE);
let transitions = 0, tunRuns = 0;
const tunProfiles = Object.entries(PROFILES);
for (let i = 0; transitions < TUN_TARGET; i++) {
  const v = G.TUNNEL_VARIANTS[i % G.TUNNEL_VARIANTS.length], [pn, prof] = tunProfiles[Math.floor(i / G.TUNNEL_VARIANTS.length) % tunProfiles.length];
  const roof = i % 2 === 1 && prof.jump !== false;
  G.Track.reset(`tt-${i}`, Object.assign({ segments: ['tunnel', 'straight', 'curve'], tunnelVariant: v, d0: 1 }, prof));
  const P = G.Track.P, st = G.Physics.create(P), ev = [];
  let steps = 0, inside = false, n = 0;
  tunRuns++;
  while (st.alive && st.s < 2500 && steps < 1e6) {
    if (roof && G.Bot.wantJump(st, P)) G.Physics.requestJump(st);
    G.Physics.step(st, G.Bot.steer(st, P, roof), G.SIM_DT, P, { lethal: true }, ev);
    ev.length = 0;
    const r = G.Track.rowAt(st.s), now = !!(r && r.tunnel === 1);
    if (inside && !now) n++;
    inside = now;
    if (steps++ % 60 === 0) {
      G.Track.ensure(st.s + 300);
      const pr = G.Track.check(Math.max(G.Track.base, Math.floor(st.s / G.ROW)), G.Track.base + G.Track.rows.length);
      for (const p of pr) bad(`tunnel static ${v}/${pn}: ${p.join(':')}`);
      G.Track.trim(st.s - 40);
    }
  }
  transitions += n;
  if (!st.alive) bad(`tunnel ${v}/${pn} ${roof ? 'rooftop' : 'ground'} bot died: ${st.cause} s=${st.deathS.toFixed(1)}`);
}
console.log(`tunnels: ${transitions} tunnel transitions in ${tunRuns} runs (${(Date.now() - t2) / 1000 | 0} s)`);

// ---------- 4. restart cycles ----------
const t3 = Date.now();
const RESTARTS = Math.max(10, Math.round(100 * SCALE));
const sim = (seed) => {
  G.Track.reset(seed, PROFILES.classic);
  const P = G.Track.P, st = G.Physics.create(P), ev = [];
  for (let k = 0; k < 120 * 8; k++) { if (k % 300 === 150) G.Physics.requestJump(st); G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; if (k % 60 === 0) { G.Track.ensure(st.s + 300); G.Track.trim(st.s - 40); } }
  return [st.s.toFixed(6), st.x.toFixed(6), st.h.toFixed(6), st.alive, G.Track.rows.length].join();
};
const ref = sim('restart-A'), refB = sim('restart-B');
for (let k = 0; k < RESTARTS; k++) {
  const r = sim(k % 2 ? 'restart-B' : 'restart-A');
  if (r !== (k % 2 ? refB : ref)) { bad(`restart ${k}: run differs ${r} vs ${k % 2 ? refB : ref}`); break; }
}
console.log(`restarts: ${RESTARTS} reset + 8 s simulations, deterministic (${(Date.now() - t3) / 1000 | 0} s)`);
console.log(`stress: ${fails} failures`);
process.exit(fails ? 1 : 0);
