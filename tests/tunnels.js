// Rideable tunnels: every variant at low / high speed and low / high gravity:
//  - static checks (corridor supported, inside the tube, nothing overhead),
//  - the corridor autopilot survives without jumping,
//  - a rooftop autopilot (follows the rooftop route, presses jump where the route needs it)
//    gets onto the roofs and survives, so every optional rooftop route is achievable.
'use strict';
const { load } = require('./lib');
const G = load();
const VARIANTS = ['standard', 'wide', 'narrow', 'curved', 'sloped', 'ramps', 'chain', 'split', 'roofobs', 'holes', 'twin', 'bridge'];
const CONFIGS = {
  slow: { v0: 18, vmax: 18, accel: 0, fixedSpeed: true },
  classic: { v0: 24, vmax: 72, accel: 1 },
  fast: { v0: 72, vmax: 72, accel: 0, fixedSpeed: true },
  max: { v0: 90, vmax: 90, accel: 0, fixedSpeed: true },
  lowgrav: { v0: 20, vmax: 40, accel: 0.5, gravity: 0.5 },
  highgrav: { v0: 40, vmax: 90, accel: 2.5, gravity: 2 },
  lowjump: { v0: 24, vmax: 60, accel: 1, jumpH: 0.8 },
  highjump: { v0: 24, vmax: 60, accel: 1, jumpH: 3 },
};
const SEEDS = Number(process.argv[2] || 3), DIST = Number(process.argv[3] || 1400);
let fails = 0, runs = 0;
const bad = (m) => { fails++; if (fails < 40) console.log('FAIL', m); };
function drive(seed, variant, cfg, roof) {
  G.Track.reset(seed, Object.assign({ segments: ['tunnel'], tunnelVariant: variant, d0: 1 }, cfg));
  const P = G.Track.P, st = G.Physics.create(P), ev = [];
  G.Track.ensure(st.s + 300);
  const probs = G.Track.check(G.Track.base, G.Track.base + G.Track.rows.length);
  let checked = G.Track.base + G.Track.rows.length, steps = 0;
  const out = { roofLand: 0, roofDist: 0, ceil: 0, hops: 0, deaths: 0, probs, st };
  let onRoofRows = 0;
  while (st.alive && st.s < DIST && steps < 1e6) {
    if (roof && G.Bot.wantJump(st, P)) G.Physics.requestJump(st);
    const s0 = st.s;
    G.Physics.step(st, G.Bot.steer(st, P, roof), G.SIM_DT, P, { lethal: true }, ev);
    for (const e of ev) {
      if (e[0] === 'land' && e[3] && e[3].roof) out.roofLand++;
      if (e[0] === 'ceiling') out.ceil++;
      if (e[0] === 'jump') out.hops++;
    }
    ev.length = 0;
    if (st.grounded && st.tile && st.tile.roof) out.roofDist += st.s - s0;
    if (steps++ % 60 === 0) {
      G.Track.ensure(st.s + 300);
      const end = G.Track.base + G.Track.rows.length;
      probs.push(...G.Track.check(checked - 1, end)); checked = end;
      G.Track.trim(st.s - 40);
    }
  }
  return out;
}
const summary = {};
for (const v of VARIANTS) {
  for (const [cn, cfg] of Object.entries(CONFIGS)) {
    for (let i = 0; i < SEEDS; i++) {
      const seed = `tun-${v}-${cn}-${i}`;
      runs++;
      const a = drive(seed, v, cfg, false);
      if (a.probs.length) bad(`${seed} static: ${a.probs.slice(0, 3).map((p) => p.join(':')).join(' | ')}`);
      if (!a.st.alive) bad(`${seed} corridor bot died: ${a.st.cause} s=${a.st.deathS.toFixed(1)} x=${a.st.deathX.toFixed(2)} h=${a.st.deathH.toFixed(2)}`);
      if (a.roofDist > 0) bad(`${seed} corridor bot ended up on a roof`);
      const b = drive(seed, v, cfg, true);
      if (!b.st.alive) bad(`${seed} rooftop bot died: ${b.st.cause} s=${b.st.deathS.toFixed(1)} x=${b.st.deathX.toFixed(2)} h=${b.st.deathH.toFixed(2)} v=${b.st.vs.toFixed(1)}`);
      if (b.roofDist < 60) bad(`${seed} rooftop bot rode only ${b.roofDist.toFixed(0)} u on roofs`);
      const k = v; summary[k] = summary[k] || { roofDist: 0, roofLand: 0, hops: 0, n: 0 };
      summary[k].roofDist += b.roofDist; summary[k].roofLand += b.roofLand; summary[k].hops += b.hops; summary[k].n++;
    }
  }
}
for (const [k, s] of Object.entries(summary)) console.log(`  ${k.padEnd(9)} rooftop ${(s.roofDist / s.n).toFixed(0)} u/run, ${(s.roofLand / s.n).toFixed(1)} roof landings/run, ${(s.hops / s.n).toFixed(1)} jumps/run`);
console.log(`tunnels: ${runs} variant/config/seed combinations, ${fails} failures`);
process.exit(fails ? 1 : 0);
