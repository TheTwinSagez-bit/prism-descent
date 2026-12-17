// Touch steering in fast, deterministic Node simulations (passes BM, BN): the game's logic modules plus Render's
// touch edge clamp (extracted from src/render.js), the finger given as a lateral track position (the camera mapping is
// covered by the browser tests). Physics steps at the game's fixed rate through RunSim, like a real run.
//   node tests/touchsim.js            (RENDER=<file> tries another render.js, for mutation checks)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const SRC = path.join(__dirname, '..', 'src');

function load() {
  const ctx = { console, Math, JSON, Date, setTimeout, clearTimeout, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), escape, unescape, encodeURIComponent, decodeURIComponent };
  vm.createContext(ctx);
  const files = ['util.js', 'themes.js', 'cosmetics.js', 'save.js', 'track.js', 'biomes.js', 'physics.js', 'modes.js'];
  let code = files.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n');
  const rs = fs.readFileSync(process.env.RENDER || path.join(SRC, 'render.js'), 'utf8');
  const a = rs.indexOf('  TOUCH_AHEAD:'), b = rs.indexOf('  fovTarget(st) {');
  if (a < 0 || b < a) throw new Error('touch clamp not found in render.js');
  const L = /TOUCH_L:\s*([\d.]+)/.exec(rs);
  code += `\n;const Render = { TOUCH_L: ${L ? L[1] : 12}, ${rs.slice(a, b)} };\n`;
  code += ';globalThis.__x = { Track, PHYS, ROW, Physics, SIM_DT, DEFAULT_SAVE, createRun, RunSim, Render, Bot };';
  vm.runInContext(code, ctx, { filename: 'touchsim.js' });
  return ctx.__x;
}
const G = load();
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + ' - ' + e.message); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
const settings = () => JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));

// one run: finger(t) gives the finger's lateral position (beyond the track = held at the edge); returns falls (counted
// with invincibility, so the run goes on) and whether / how a lethal run ended
function ride(mode, S, seed, secs, finger, { ts = 1, lethal = false, fps = 60 } = {}) {
  const run = G.createRun(mode, S, seed, {}), st = run.st, P = run.P, ev = [];
  const opts = { lethal: true, invincible: !lethal, sens: 1 };
  let acc = 0, holes = 0, rec = 0, was = true, leave = null;
  for (let f = 0; f < secs * fps && st.alive; f++) {
    // a fall that leaves the track between two tiles at its own height (a hole between split lanes) is the accepted BJ-n2
    // case: the finger points across the hole and the sphere goes where it is told; every other fall counts (pass BO:
    // decided by the geometry where the sphere left the surface, not by whether the row has more than one tile)
    if (was && !st.grounded) leave = { s: st.s, x: st.x, h: st.h };
    was = st.grounded;
    if (run.recovers > rec) {
      rec = run.recovers; const r = leave && G.Track.rowAt(leave.s);
      if (r) {
        const level = r.tiles.filter((t) => Math.abs(Math.max(t.h0, t.h1) - leave.h) < 1.5);
        if (level.some((t) => t.x1 <= leave.x + G.PHYS.R) && level.some((t) => t.x0 >= leave.x - G.PHYS.R) && !level.some((t) => t.x0 < leave.x && t.x1 > leave.x)) holes++;
      }
    }
    const xt = G.Render.touchClamp(st, finger(f / fps, st));
    acc += 1 / fps;
    while (acc >= G.SIM_DT - 1e-9 && st.alive) { acc -= G.SIM_DT; G.RunSim.step(run, G.Physics.aimSteer(st, P, xt, ts, 1), opts, ev, []); ev.length = 0; }
    G.Track.ensure(st.s + 300); G.Track.trim(Math.min(st.s - 40, st.lastSafe.s - 6));
  }
  return { falls: run.recovers - holes, holes, alive: st.alive, cause: st.cause, s: Math.floor(st.s) }; // RunSim counts each fall it recovers from (invincible)
}
const sides = (period) => (time) => (Math.floor(time / period) % 2 ? -12 : 12);

t('a finger switching sides every 1.7-2.5 s never steers the sphere under a risen tunnel ramp or off the track (Classic, Hardcore, Precision, Rooftop; pass BM)', () => {
  const bad = []; let holes = 0;
  for (const mode of ['classic', 'hardcore', 'precision', 'rooftop']) for (let k = 0; k < 4; k++) for (const per of [1.7, 2.5]) {
    const r = ride(mode, settings(), 'TS' + mode + k, 60, sides(per));
    if (r.falls) bad.push([mode, k, per, r.falls]); holes += r.holes;
  }
  const r0 = ride('classic', settings(), 'RSV6VWAA', 60, sides(2.5)); if (r0.falls) bad.push(['classic RSV6VWAA', r0.falls]);
  // tunnel-only Practice courses: side ramps and roof strips rise beside the lane all the time (about 50 falls before)
  for (const tv of ['standard', 'wide', 'ramps', 'curved', 'sloped', 'chain', 'split', 'roofobs', 'holes', 'bridge', 'narrow']) for (const v of [30, 60]) {
    const S = settings(); Object.assign(S.practice, { segments: ['tunnel'], tunnel: tv, startSpeed: v, accel: 0, invincible: false, checkpoints: false });
    const r = ride('practice', S, 'TU' + tv + v, 30, sides(1.7)); if (r.falls) bad.push(['tunnel ' + tv, v, r.falls]); holes += r.holes;
  }
  // a sweep across a lane hole may drop the sphere into it (accepted, KNOWN_ISSUES BJ-n2) but only rarely
  ok(!bad.length && holes <= 3, 'falls: ' + JSON.stringify(bad) + ', lane-hole falls ' + holes + ' (max 3)');
});

t('terraces and raised lanes: a finger moving to the raised side never drives the sphere into its side face (lethal Practice, 25-90 u/s, 60 and 30 fps; passes BN, BO)', () => {
  const bad = [];
  for (const seg of ['terrace', 'elevated']) for (const v of [25, 40, 60, 78, 90]) for (const fps of [60, 30]) for (let k = 0; k < 4; k++) {
    const S = settings(); Object.assign(S.practice, { segments: [seg], tunnel: '', startSpeed: v, accel: 0, invincible: false, checkpoints: false });
    const r = ride('practice', S, 'TR' + seg + v + k, 40, sides(1.7), { lethal: true, fps });
    if (!r.alive && (r.cause === 'wall' || r.cause === 'fall')) bad.push([seg, v, fps, k, r.s, r.cause]);
  }
  ok(!bad.length, 'crashes: ' + JSON.stringify(bad));
});

t('low touch sensitivity (0.5, 0.75) crosses between split lanes without creeping into the gap (pass BN)', () => {
  let falls = 0; const where = [];
  for (const ts of [0.5, 0.75]) for (const mode of ['classic', 'hardcore', 'precision']) for (let k = 0; k < 6; k++) {
    const r = ride(mode, settings(), 'LS' + mode + k, 60, sides(1.7 + (k % 3) * 0.4), { ts });
    if (r.falls) { falls += r.falls; where.push([ts, mode, k, r.falls]); }
  }
  ok(falls <= 1, falls + ' falls in 36 one-minute runs: ' + JSON.stringify(where));
});

t('a hop from the edge while the finger is held beside the track lands on track (window reaches the landing; pass BN)', () => {
  let falls = 0; const where = [];
  for (const mode of ['classic', 'hardcore', 'precision']) for (let k = 0; k < 10; k++) {
    const run = G.createRun(mode, settings(), 'HOP' + mode + k, {}), st = run.st, P = run.P, ev = [], opts = { lethal: true, invincible: true, sens: 1 };
    let acc = 0, f = 0, n = 0;
    for (; f < 60 * 60; f++) {
      const side = Math.floor(f / 600) % 2 ? -12 : 12, xt = G.Render.touchClamp(st, side);
      if (f % 97 === 50 && st.grounded) RunSim_jump(run);
      acc += 1 / 60;
      while (acc >= G.SIM_DT - 1e-9) { acc -= G.SIM_DT; G.RunSim.step(run, G.Physics.aimSteer(st, P, xt, 1, 1), opts, ev, []); ev.length = 0; }
      G.Track.ensure(st.s + 300); G.Track.trim(Math.min(st.s - 40, st.lastSafe.s - 6));
    }
    n = run.recovers; if (n) { falls += n; where.push([mode, k, n]); }
  }
  ok(falls <= 6, falls + ' falls in 30 one-minute runs with hops (8-11 before): ' + JSON.stringify(where));
});
// a jump press as the game makes it (buffered, applied by the physics on the next grounded step)
function RunSim_jump(run) { G.Physics.requestJump(run.st); }

t('hops on zigzags: a finger following the corridor reaches each turn by the landing (lethal Practice, 60-90 u/s; pass BO)', () => {
  const bad = [];
  for (const v of [60, 75, 90]) for (let k = 0; k < 3; k++) {
    const S = settings(); Object.assign(S.practice, { segments: ['zigzag'], tunnel: '', startSpeed: v, accel: 0, invincible: false, checkpoints: false });
    let f = 0;
    const r = ride('practice', S, 'ZZ' + v + k, 30, (time, st) => { if (f++ % 61 === 30 && st.grounded) G.Physics.requestJump(st); return G.Bot.corr(st.s + 0.15 * st.vs, false) ?? 0; });
    if (r.falls || r.holes) bad.push([v, k, r.falls + r.holes]);
  }
  ok(!bad.length, 'falls: ' + JSON.stringify(bad));
});

t('terraces with hops: coming down from a jump, the sphere is never steered into a raised lane\'s side face (lethal Practice, 55-80 u/s; pass BP5)', () => {
  const bad = [];
  for (const v of [55, 80]) for (const fps of [60, 30]) for (let k = 0; k < 8; k++) {
    const S = settings(); Object.assign(S.practice, { segments: ['terrace'], tunnel: '', startSpeed: v, accel: 0, invincible: false, checkpoints: false });
    let f = 0; const per = Math.round(fps * 0.9);
    const r = ride('practice', S, 'TH' + v + fps + k, 40, (time, st) => { if (f++ % per === 7 && st.grounded) G.Physics.requestJump(st); return Math.floor(time / 1.1) % 2 ? -12 : 12; }, { lethal: true, fps });
    if (!r.alive && r.cause === 'wall') bad.push([v, fps, k, r.s]);
  }
  ok(!bad.length, 'side-face crashes: ' + JSON.stringify(bad));
});

console.log(`touchsim: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
