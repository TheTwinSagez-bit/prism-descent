// biomes.js — scenery biomes along a run (pure logic; Render reads Biomes.at(s)).
// Biomes: long runs travel through different places. A biome changes the *shape and motion* of the scenery
// (skyline silhouettes, windows, edge glow, sky effects, drifting particles) and adds at most a light tint
// taken from the player's own theme colours — it never replaces a theme colour.
// The schedule is deterministic per course seed (same seed → same biomes) and always starts in Neon City,
// whose parameters reproduce the classic look exactly (so Biomes = off, the studio and the menu look unchanged).

// p fields (all blended linearly):
//  spire   0 boxes … 1 pointed crystals      hMul/wMul  building height / width multipliers
//  win     lit-window amount                 edge       edge-line strength      band  glowing horizontal bands
//  aurora  animated sky ribbons              storm      occasional sky flashes (off with reduced flashes / motion)
//  stars   star brightness multiplier         fogMul     fog density multiplier (never below the draw-distance floor)
//  tintAmt sky tint toward theme colour `tint`
//  vy, vx  particle drift (u/s), wob particle wobble, size particle size multiplier
const BIOMES = [
  { id: 'neon', name: 'Neon City', tint: 'horizon', p: { spire: 0, hMul: 1, wMul: 1, win: 1, edge: 1, band: 0, aurora: 0, storm: 0, stars: 1, fogMul: 1, tintAmt: 0, vy: 0, vx: 0, wob: 0.4, size: 1 } },
  { id: 'crystal', name: 'Crystal Spires', tint: 'trackGlow', p: { spire: 0.9, hMul: 1.35, wMul: 0.6, win: 0, edge: 1.8, band: 0, aurora: 0, storm: 0, stars: 1.2, fogMul: 0.95, tintAmt: 0.1, vy: 1.2, vx: 0, wob: 0.8, size: 1.3 } },
  { id: 'monolith', name: 'Monolith Void', tint: 'sky', p: { spire: 0, hMul: 1.9, wMul: 0.35, win: 0, edge: 0.5, band: 0.6, aurora: 0, storm: 0, stars: 1.7, fogMul: 0.85, tintAmt: 0.06, vy: 0, vx: 0, wob: 0.15, size: 0.8 } },
  { id: 'storm', name: 'Storm Front', tint: 'fog', p: { spire: 0.15, hMul: 0.65, wMul: 1.4, win: 0.35, edge: 0.7, band: 0, aurora: 0, storm: 1, stars: 0.3, fogMul: 1.2, tintAmt: 0.18, vy: -26, vx: 4, wob: 0, size: 0.9 } },
  { id: 'aurora', name: 'Aurora Heights', tint: 'boost', p: { spire: 0.35, hMul: 0.55, wMul: 1.1, win: 0.2, edge: 1, band: 0, aurora: 1, storm: 0, stars: 1.4, fogMul: 0.9, tintAmt: 0.05, vy: -2.2, vx: 0.6, wob: 0.6, size: 1.2 } },
  { id: 'ember', name: 'Ember Wastes', tint: 'hazard', p: { spire: 0.5, hMul: 0.8, wMul: 0.9, win: 0, edge: 0.6, band: 1, aurora: 0, storm: 0, stars: 0.6, fogMul: 1.1, tintAmt: 0.12, vy: 3.5, vx: 0, wob: 1.2, size: 1.1 } },
];
const BIOME_KEYS = Object.keys(BIOMES[0].p);

const Biomes = {
  // refinement B1: the first change comes by ~1 km (a typical phone run is about 2 km) and later stretches are shorter,
  // so even short runs travel somewhere new. Presentation only: courses, physics and scores never read biomes
  FIRST: [700, 950], LEN: [1100, 1800], BLEND: 220,
  sched: [], gen: -1, seed: '',
  // current blended state (reused object: no per-frame allocation)
  cur: { a: 0, b: 0, t: 0, idx: 0, p: Object.assign({}, BIOMES[0].p) },
  // schedule of [start s, biome index]; deterministic from the course seed, extended on demand
  _ensure(s) {
    if (typeof Track !== 'undefined' && (Track.gen !== Biomes.gen || Track.seed !== Biomes.seed)) {
      Biomes.gen = Track.gen; Biomes.seed = Track.seed;
      Biomes.rng = RNG(hashStr('biomes|' + Track.seed));
      Biomes.sched = [[0, 0]]; Biomes.bag = BIOMES.map((_, i) => i).filter((i) => i !== 0); // Neon City first, then the other five
      for (let i = Biomes.bag.length - 1; i > 0; i--) { const j = Biomes.rng.int(0, i); [Biomes.bag[i], Biomes.bag[j]] = [Biomes.bag[j], Biomes.bag[i]]; }
    }
    if (!Biomes.sched.length) { Biomes.rng = RNG(hashStr('biomes|')); Biomes.sched = [[0, 0]]; Biomes.bag = null; }
    const S = Biomes.sched;
    while (S[S.length - 1][0] < s + Biomes.LEN[1] * 2) {
      const [s0, b0] = S[S.length - 1], rng = Biomes.rng;
      // shuffled bag: every biome once before any repeats, never the same biome twice in a row
      if (!Biomes.bag || !Biomes.bag.length) {
        const bag = BIOMES.map((_, i) => i);
        for (let i = bag.length - 1; i > 0; i--) { const j = rng.int(0, i); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        if (bag[bag.length - 1] === b0) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
        Biomes.bag = bag;
      }
      const b = Biomes.bag.pop();
      const L = S.length === 1 ? Biomes.FIRST : Biomes.LEN;
      S.push([s0 + rng.range(L[0], L[1]), b]);
      if (S.length > 4000) break;
    }
  },
  // blended parameters at distance s; on = false → Neon City (the classic look)
  at(s, on = true) {
    const C = Biomes.cur;
    if (!on || !(s > 0)) { C.a = C.b = C.idx = 0; C.t = 0; Object.assign(C.p, BIOMES[0].p); return C; }
    Biomes._ensure(s);
    const S = Biomes.sched;
    let k = 0; while (k + 1 < S.length && S[k + 1][0] <= s) k++;
    const next = S[k + 1], a = S[k][1];
    let b = a, t = 0;
    if (next && s > next[0] - Biomes.BLEND) { b = next[1]; t = smooth((s - (next[0] - Biomes.BLEND)) / Biomes.BLEND); }
    C.a = a; C.b = b; C.t = t; C.idx = t < 0.5 ? a : b;
    const pa = BIOMES[a].p, pb = BIOMES[b].p;
    for (const key of BIOME_KEYS) C.p[key] = pa[key] + (pb[key] - pa[key]) * t;
    return C;
  },
  name(i) { return BIOMES[i] ? BIOMES[i].name : ''; },
};
