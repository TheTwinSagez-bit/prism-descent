// track.js — endless, seeded, procedural track. Pure logic (no THREE), so tests can run it in Node.
//
// Coordinates ("track space"): s = distance along the track, x = lateral (+ right), h = height
// above the track datum. The datum descends and bends through the world (pitch / yaw / bank per
// row); render.js maps track space to world space. Every row carries a *safe corridor*
// [safe0, safe1] for the sphere's centre that is guaranteed to be supported, free of obstacles
// (including the full sweep of moving ones) and to shift laterally no faster than the sphere can steer.
'use strict';
const ROW = 2; // length of one row of track (world units)
// Course-generation generation: part of Daily seeds and ghost keys. Bump it only when the same seed would build a different
// course (tests/replay.js golden replays fail then), so a version bump alone keeps players' ghosts and today's Daily course.
const COURSE_GEN = '1.9';
const PHYS = {
  // Jump forgiveness, in seconds of simulation time (fixed 120 Hz steps, so independent of the frame rate).
  // COYOTE: a normal jump is still allowed this long after rolling off an edge (never after a jump or ramp launch).
  // JUMP_BUF: a press this long before landing jumps once on the first grounded step. Tune here only.
  COYOTE: 0.05, JUMP_BUF: 0.1,
  R: 0.5, // collision radius of the sphere. Cosmetics never change it.
  GRAV: 38, // gravity (u/s²)
  DROP: 1.6, // fast fall: extra gravity (× normal) while the drop control is held in the air
  STEP: 0.32, // tallest step-up the sphere can roll onto
  THICK: 0.7, // platform thickness
  CORR: 0.6, // corridor half-width for the sphere centre
  CLEAR: 1.15, // obstacles keep at least this far from the corridor centre line edge (+R)
  AIR_STEER: 0.35, // steering authority in the air
  ACC: 1.15, // base acceleration (u/s²) at accel = 1
};
// Max corridor shift per row (units). The sphere can move ~0.42 u laterally per unit travelled;
// the generator only uses ~60 % of that so every route is comfortably reachable.
const MAX_SHIFT = ROW * 0.42 * 0.55;
// Rideable tunnels: interior clearance above the floor, roof slab thickness, wall thickness.
const TUN = { CLEAR: 2.4, RTH: 0.5, WT: 0.3 };
const TUNNEL_VARIANTS = ['standard', 'wide', 'narrow', 'curved', 'sloped', 'ramps', 'chain', 'split', 'roofobs', 'holes', 'twin', 'bridge'];

// ---------- segment catalogue ----------
// tier: difficulty (0..1) from which the segment may appear. kind scales its weight by mode settings.
// int: intensity (0 calm … 1 demanding) used by the director's waves; fam: family (picks cool down per family).
const SEGMENTS = [
  { id: 'straight', name: 'Straightaway', tier: 0, w: 1.2, kind: 'basic', int: 0.1, fam: 'flow', entry: 'any' },
  { id: 'gentle', name: 'Gentle decline', tier: 0, w: 0.8, kind: 'basic', int: 0.1, fam: 'flow', entry: 'any' },
  { id: 'steep', name: 'Steep decline', tier: 0.08, w: 0.8, kind: 'basic', int: 0.35, fam: 'speed', entry: 'any' },
  { id: 'bridge', name: 'Narrow bridge', tier: 0.12, w: 0.9, kind: 'basic', int: 0.5, fam: 'narrow' },
  { id: 'wide', name: 'Wide platform', tier: 0.05, w: 0.9, kind: 'obstacle', int: 0.45, fam: 'field', entry: 'any' },
  { id: 'ramp', name: 'Launch ramp', tier: 0.04, w: 0.9, kind: 'jump', int: 0.4, fam: 'air' },
  { id: 'bigjump', name: 'Large jump', tier: 0.22, w: 0.7, kind: 'jump', int: 0.75, fam: 'air' },
  { id: 'split', name: 'Split pathways', tier: 0.18, w: 0.7, kind: 'obstacle', int: 0.55, fam: 'branch' },
  { id: 'converge', name: 'Converging pathways', tier: 0.15, w: 0.6, kind: 'basic', int: 0.3, fam: 'branch' },
  { id: 'bankL', name: 'Left-banked turn', tier: 0.06, w: 0.6, kind: 'basic', int: 0.3, fam: 'turn', entry: 'any' },
  { id: 'bankR', name: 'Right-banked turn', tier: 0.06, w: 0.6, kind: 'basic', int: 0.3, fam: 'turn', entry: 'any' },
  { id: 'curve', name: 'Curved track', tier: 0.03, w: 0.8, kind: 'basic', int: 0.2, fam: 'turn', entry: 'any' },
  { id: 'tunnel', name: 'Rideable tunnel', tier: 0.06, w: 0.75, kind: 'obstacle', int: 0.55, fam: 'tunnel' },
  { id: 'opentunnel', name: 'Open tunnel', tier: 0.08, w: 0.6, kind: 'basic', int: 0.2, fam: 'tunnel', entry: 'any' },
  { id: 'zigzag', name: 'Zigzag path', tier: 0.2, w: 0.7, kind: 'basic', int: 0.6, fam: 'narrow' },
  { id: 'moving', name: 'Moving platforms', tier: 0.3, w: 0.6, kind: 'moving', int: 0.8, fam: 'moving' },
  { id: 'spinners', name: 'Rotating obstacle corridor', tier: 0.35, w: 0.6, kind: 'moving', int: 0.8, fam: 'moving' },
  { id: 'elevated', name: 'Alternating elevated platforms', tier: 0.25, w: 0.6, kind: 'obstacle', int: 0.65, fam: 'field' },
  { id: 'boost', name: 'Speed boost section', tier: 0.1, w: 0.6, kind: 'basic', int: 0.3, fam: 'speed', entry: 'any' },
  { id: 'precision', name: 'Precision landing', tier: 0.4, w: 0.5, kind: 'jump', int: 0.85, fam: 'air' },
  { id: 'spiral', name: 'Spiral descent', tier: 0.45, w: 0.4, kind: 'basic', int: 0.5, fam: 'turn' },
  { id: 'collapse', name: 'Collapsing platforms', tier: 0.28, w: 0.6, kind: 'basic', int: 0.6, fam: 'floor', entry: 'any' },
  { id: 'islands', name: 'Floating islands', tier: 0.32, w: 0.6, kind: 'jump', int: 0.8, fam: 'air' },
  { id: 'shortcut', name: 'Risk-reward shortcut', tier: 0.2, w: 0.6, kind: 'obstacle', int: 0.45, fam: 'branch' },
  { id: 'slalom', name: 'Obstacle slalom', tier: 0.15, w: 0.8, kind: 'obstacle', int: 0.55, fam: 'field' },
  // added in 1.3
  { id: 'stairs', name: 'Stair descent', tier: 0.08, w: 0.7, kind: 'basic', int: 0.4, fam: 'drop' },
  { id: 'rollers', name: 'Rollers', tier: 0.1, w: 0.7, kind: 'basic', int: 0.4, fam: 'wave' },
  { id: 'esses', name: 'Esses', tier: 0.15, w: 0.7, kind: 'basic', int: 0.45, fam: 'turn' },
  { id: 'funnel', name: 'Funnel', tier: 0.1, w: 0.6, kind: 'basic', int: 0.45, fam: 'narrow' },
  { id: 'hurdles', name: 'Hurdle field', tier: 0.12, w: 0.6, kind: 'obstacle', int: 0.5, fam: 'field' },
  { id: 'pillars', name: 'Pillar forest', tier: 0.15, w: 0.6, kind: 'obstacle', int: 0.55, fam: 'field' },
  { id: 'cliff', name: 'Cliff drop', tier: 0.12, w: 0.55, kind: 'basic', int: 0.5, fam: 'drop' },
  { id: 'terrace', name: 'Terraces', tier: 0.15, w: 0.6, kind: 'basic', int: 0.4, fam: 'branch' },
  { id: 'launchpad', name: 'Launch pad', tier: 0.2, w: 0.55, kind: 'jump', int: 0.6, fam: 'air' },
  { id: 'rampchain', name: 'Ramp chain', tier: 0.25, w: 0.5, kind: 'jump', int: 0.65, fam: 'air' },
  { id: 'ribbon', name: 'Ribbon curve', tier: 0.3, w: 0.5, kind: 'basic', int: 0.65, fam: 'narrow' },
  { id: 'shutters', name: 'Sliding shutters', tier: 0.3, w: 0.5, kind: 'moving', int: 0.7, fam: 'moving' },
  { id: 'rollbridge', name: 'Rolling bridge', tier: 0.35, w: 0.45, kind: 'basic', int: 0.7, fam: 'wave' },
  { id: 'broken', name: 'Broken bridge', tier: 0.35, w: 0.45, kind: 'jump', int: 0.75, fam: 'air' },
];
// null prototype: ids come from links and saves, so "constructor" etc. must not resolve
const SEG_BY_ID = Object.assign(Object.create(null), Object.fromEntries(SEGMENTS.map((s) => [s.id, s])));

// Default generation parameters (modes override). v0/vmax in u/s.
const TRACK_DEFAULTS = {
  v0: 24, vmax: 72, accel: 1, gravity: 1, width: 1, obstacles: 1, jumps: 1, moving: 1,
  rampDist: 4200, d0: 0, segments: null, fixedSpeed: false, lethal: true,
  bias: null, // {family: weight multiplier}: challenge modes favour families while the director keeps the pacing
  jump: true, jumpH: 1.6, // manual jump: enabled, apex height above the surface (units)
};

function flightDist(v, vh, dh, g) { // horizontal distance of a jump launched at v (along) / vh (up), landing dh higher
  const disc = vh * vh - 2 * g * dh;
  if (disc < 0) return 0;
  return v * (vh + Math.sqrt(disc)) / g;
}

const Track = {
  rows: [], base: 0, P: null, seed: '', G: null, queue: [], cursor: null, gen: 0,
  reset(seed, params) {
    Track._forceSeg = null; // a developer 'Spawn next' never carries into another run
    Track.seed = String(seed);
    Track.P = Object.assign({}, TRACK_DEFAULTS, params || {});
    Track.rows = []; Track.base = 0; Track.queue = []; Track.gen++;
    Track.cursor = { i: 0, x: 0, y: 0, z: 0, yaw: 0 };
    const P = Track.P;
    Track.G = {
      rng: RNG(hashStr('track|' + Track.seed)), c: 0, cv: 0, ct: 0, ox: 0, W: 9, pitch: 0.14, curv: 0, bank: 0,
      last: [], hist: [], segCount: 0, d: P.d0, segIdx: 0, wave: null,
    };
    Track.counts = {};
    Track.obsK = 1; // rows either side of the sphere that obstacle checks must cover (grows with the longest obstacle; pass AB)
  },
  // rows either side needed to see an obstacle's whole reach (collision, and the near-miss / hurdle check past its end)
  obsRows(o) {
    const ext = Math.max(o.d / 2 || 0, o.type === 'spinner' ? o.len + o.th / 2 : 0);
    return Math.max(1, Math.ceil((ROW + ext + 1 + PHYS.R) / ROW) - 1);
  },
  last() { return Track.rows[Track.rows.length - 1]; },
  row(i) { const r = Track.rows[i - Track.base]; return r || null; },
  rowAt(s) { return Track.row(Math.floor(s / ROW)); },
  ensure(sAhead) {
    let n = 0;
    while (!Track.rows.length || Track.last().s0 + ROW < sAhead) { Track._genRow(); if (++n > 4000) break; }
    return n;
  },
  trim(sBehind) {
    let n = 0;
    while (Track.rows.length > 2 && Track.rows[0].s0 + ROW < sBehind) { Track.rows.shift(); Track.base++; n++; }
    return n;
  },
  // projected speed window at distance s (used for jump sizing)
  // Integrates the same speed law as Physics (engine accel + slope pull, capped by vmax) for the gentlest and
  // the steepest pitch the generator uses, so jump sizing matches what the sphere will really do.
  speedWindow(s) {
    const P = Track.P;
    if (P.fixedSpeed) return [P.v0 * 0.97, P.v0 * 1.03 + 0.5];
    const T = Track._speedTable(), i = Math.max(0, s) / T.step, k = Math.min(T.lo.length - 2, Math.floor(i)), f = Math.min(1, i - k);
    const lo = T.lo[k] + (T.lo[k + 1] - T.lo[k]) * f, hi = T.hi[k] + (T.hi[k + 1] - T.hi[k]) * f;
    // + boost-pad headroom (pads add speed and allow up to 1.3 × vmax briefly)
    return [Math.max(P.v0 * 0.95, lo * 0.92), Math.min(P.vmax * 1.32, hi * 1.08 + 8)];
  },
  _speedTable() {
    const P = Track.P, key = [P.v0, P.vmax, P.accel, P.gravity].join();
    if (Track._vt && Track._vt.key === key) return Track._vt;
    const step = 20, n = 20000; // 400 km of table, then constant
    const run = (pitch) => {
      const out = new Float32Array(n + 2); let v = P.v0, s = 0, idx = 0; const dt = 1 / 30;
      const a0 = PHYS.ACC * P.accel + PHYS.GRAV * P.gravity * Math.sin(pitch) * 0.16;
      while (idx <= n + 1) {
        while (s >= idx * step && idx <= n + 1) out[idx++] = v;
        const k = 1 - (v / P.vmax) ** 2;
        v = Math.max(4, v + a0 * Math.max(-0.5, k) * dt); s += v * dt;
        if (Math.abs(k) < 1e-4) { while (idx <= n + 1) out[idx++] = v; }
      }
      return out;
    };
    Track._vt = { key, step, lo: run(0.07), hi: run(0.38) };
    return Track._vt;
  },
  _genRow() {
    if (!Track.queue.length) Track._genSegment();
    const spec = Track.queue.shift();
    const c = Track.cursor;
    const r = {
      i: c.i, s0: c.i * ROW, x: c.x, y: c.y, z: c.z, yaw: c.yaw,
      pitch: spec.pitch, curv: spec.curv, bank0: spec.bank0, bank1: spec.bank1,
      tiles: spec.tiles, obs: spec.obs, pads: spec.pads, shards: spec.shards,
      tunnel: spec.tunnel, tubes: spec.tubes, safe0: spec.safe0, safe1: spec.safe1, rx: spec.rx, rh: spec.rh, rj: spec.rj, tv: spec.tv,
      gap: spec.tiles.length === 0, seg: spec.seg, segIdx: spec.segIdx, air: !!spec.air, gen: Track.gen,
    };
    // advance the centre line: chord using the mid-row heading
    const ym = c.yaw + spec.curv * ROW / 2, cp = Math.cos(spec.pitch);
    c.x += Math.sin(ym) * cp * ROW; c.y -= Math.sin(spec.pitch) * ROW; c.z -= Math.cos(ym) * cp * ROW;
    c.yaw += spec.curv * ROW; c.i++;
    Track.rows.push(r);
    for (const o of r.obs) { const k = Track.obsRows(o); if (k > Track.obsK) Track.obsK = k; }
    return r;
  },
  // world position of track-space point (s, x, h) -> out[0..2]; also basis if asked
  world(s, x, h, out, basis) {
    let r = Track.rowAt(s);
    if (!r) r = s < Track.base * ROW ? Track.rows[0] : Track.last();
    if (!r) { out[0] = x; out[1] = h; out[2] = -s; return out; }
    const t = s - r.s0, yawT = r.yaw + r.curv * t, ym = r.yaw + r.curv * t / 2;
    const p = r.pitch, cp = Math.cos(p), sp = Math.sin(p);
    const bank = r.bank0 + (r.bank1 - r.bank0) * clamp(t / ROW, 0, 1);
    // forward f, horizontal right r0, up u0 = r0 x f
    const fx = Math.sin(yawT) * cp, fy = -sp, fz = -Math.cos(yawT) * cp;
    const rx = Math.cos(yawT), rz = Math.sin(yawT);
    const ux = 0 * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - 0 * fx;
    const cb = Math.cos(bank), sb = Math.sin(bank);
    const Rx = rx * cb + ux * sb, Ry = uy * sb, Rz = rz * cb + uz * sb;
    const Ux = ux * cb - rx * sb, Uy = uy * cb, Uz = uz * cb - rz * sb;
    out[0] = r.x + Math.sin(ym) * cp * t + Rx * x + Ux * h;
    out[1] = r.y - sp * t + Ry * x + Uy * h;
    out[2] = r.z - Math.cos(ym) * cp * t + Rz * x + Uz * h;
    if (basis) { basis[0] = fx; basis[1] = fy; basis[2] = fz; basis[3] = Rx; basis[4] = Ry; basis[5] = Rz; basis[6] = Ux; basis[7] = Uy; basis[8] = Uz; }
    return out;
  },
  // ---- tile queries (time-dependent for moving / collapsing tiles) ----
  tileX(tile, time) { return tile.mv ? tile.mv * Math.sin(time * tile.mf + tile.mp) : 0; },
  tileVel(tile, time) { return tile.mv ? tile.mv * tile.mf * Math.cos(time * tile.mf + tile.mp) : 0; },
  // surface under (s, x) at time: returns tile or null; writes height to Track._h
  _h: 0,
  // Surfaces stack (tunnel floor, interior deck, roof): this returns the highest one under (s, x)
  // whose top is no higher than `top` (default: any height).
  surface(s, x, time, row, top = Infinity) {
    const r = row || Track.rowAt(s);
    if (!r) return null;
    const f = (s - r.s0) / ROW;
    let best = null, bh = -Infinity;
    for (let k = 0; k < r.tiles.length; k++) {
      const tl = r.tiles[k];
      if (tl.fall > 0.4) continue;
      const off = tl.mv ? Track.tileX(tl, time) : 0;
      if (x >= tl.x0 + off && x <= tl.x1 + off) {
        const h = tl.h0 + (tl.h1 - tl.h0) * f - (tl.fall || 0);
        if (h <= top + 1e-9 && h > bh) { bh = h; best = tl; }
      }
    }
    if (best) Track._h = bh;
    return best;
  },
  // A tile under (s, x) whose top is above `top` and whose slab overlaps heights [lo, hi]: something
  // the sphere would run into (a raised platform's face, a tunnel roof's front edge or underside).
  // Writes its top to Track._bh and its underside to Track._bb.
  _bh: 0, _bb: 0,
  blocker(s, x, time, row, top, lo, hi) {
    const r = row || Track.rowAt(s);
    if (!r) return null;
    const f = (s - r.s0) / ROW;
    for (let k = 0; k < r.tiles.length; k++) {
      const tl = r.tiles[k];
      if (tl.fall > 0.4) continue;
      const off = tl.mv ? Track.tileX(tl, time) : 0;
      if (x < tl.x0 + off || x > tl.x1 + off) continue;
      const h = tl.h0 + (tl.h1 - tl.h0) * f - (tl.fall || 0), b = h - (tl.th || PHYS.THICK);
      if (h > top + 1e-9 && b < hi && h > lo) { Track._bh = h; Track._bb = b; return tl; }
    }
    return null;
  },
  // lowest underside of a slab above height h at (s, x); Infinity under open sky (camera helper)
  ceiling(s, x, h, row) {
    const r = row || Track.rowAt(s);
    if (!r) return Infinity;
    const f = (s - r.s0) / ROW;
    let c = Infinity;
    for (const tl of r.tiles) {
      if (x < tl.x0 || x > tl.x1) continue;
      const b = tl.h0 + (tl.h1 - tl.h0) * f - (tl.th || PHYS.THICK);
      if (b > h && b < c) c = b;
    }
    return c;
  },

  // ================= generator =================
  _genSegment() {
    const G = Track.G, P = Track.P, rng = G.rng;
    const sNow = Track.cursor.i * ROW + Track.queue.length * ROW;
    G.d = clamp(P.d0 + sNow / P.rampDist, 0, 1);
    G.Wbase = P.width * lerp(9.2, 6.2, G.d);
    let seg;
    if (Track._forceSeg && SEG_BY_ID[Track._forceSeg]) { seg = SEG_BY_ID[Track._forceSeg]; Track._forceSeg = null; }
    else if (G.segCount < 1) seg = SEG_BY_ID.straight;
    else {
      const allow = Array.isArray(P.segments) && P.segments.length ? P.segments : null;
      const mul = { basic: 1, obstacle: 0.4 + 0.6 * P.obstacles, jump: P.jumps, moving: P.moving };
      const pool = SEGMENTS.filter((sg) => (allow ? allow.includes(sg.id) : sg.tier <= G.d + 0.001) && !G.last.includes(sg.id));
      const dirW = allow ? null : Track._director(G, sNow, pool);
      const bias = P.bias || null;
      let tot = 0; const ws = pool.map((sg, i) => { const w = sg.w * (mul[sg.kind] ?? 1) * (dirW ? dirW[i] : 1) * (bias ? bias[sg.fam] ?? 1 : 1); tot += w; return w; });
      seg = SEG_BY_ID.straight;
      if (tot > 0) { let q = rng.next() * tot; for (let i = 0; i < pool.length; i++) { q -= ws[i]; if (q <= 0) { seg = pool[i]; break; } } }
      else if (allow && allow.length) seg = SEGMENTS.find((x) => allow.includes(x.id)) || seg; // catalogue order: pick order must never change the course
    }
    G.last.push(seg.id); if (G.last.length > (P.segments && P.segments.length ? 0 : 2)) G.last.shift();
    G.hist.push(seg.id); if (G.hist.length > 6) G.hist.shift();
    G.segCount++; G.segIdx++;
    Track.counts[seg.id] = (Track.counts[seg.id] || 0) + 1;
    const B = Builder(G, seg.id, sNow);
    G.variant = null;
    if (seg.entry !== 'any' && Math.abs(G.c) > 1e-3) B.goto(0);
    G.c = Math.abs(G.c) < 1e-3 ? 0 : G.c; G.ct = G.c;
    GEN[seg.id](B, G, rng, P);
    if (G.variant) Track.counts['tunnel:' + G.variant] = (Track.counts['tunnel:' + G.variant] || 0) + 1;
    B.settle(); // return to a centred, standard state
    B.finalize();
    Track.queue.push(...B.out);
  },

  // ===== generation director =====
  // Waves of intensity: build (rising) → peak (the hardest the current difficulty allows) → rest (calm, flowing).
  // Returns a weight per pool entry: closeness to the wave's target intensity, family cool-down, streak cap.
  // Past full difficulty (d = 1 at rampDist) peaks grow longer and rests shorter, so a long run keeps escalating.
  _director(G, sNow, pool) {
    const rng = G.rng, over = Math.max(0, sNow / Track.P.rampDist - 1);
    let W = G.wave;
    if (!W || W.left <= 0) {
      const ph = !W ? 'build' : W.ph === 'build' ? 'peak' : W.ph === 'peak' ? 'rest' : 'build';
      const n = ph === 'build' ? rng.int(2, 4) : ph === 'peak' ? rng.int(1, 2) + Math.min(2, Math.floor(over)) : Math.max(1, rng.int(1, 2) - Math.floor(over));
      W = G.wave = { ph, n, left: n };
    }
    const k = (W.n - W.left) / Math.max(1, W.n - 1); // progress through the phase 0..1
    const peak = Math.min(1, 0.55 + 0.4 * G.d + 0.1 * over);
    const target = W.ph === 'build' ? lerp(0.2, peak - 0.15, k) : W.ph === 'peak' ? peak : 0.12;
    W.left--;
    G.target = target;
    const recent = G.hist.slice(-3).map((id) => SEG_BY_ID[id] && SEG_BY_ID[id].fam);
    const hardRun = G.hist.slice(-3).filter((id) => SEG_BY_ID[id] && SEG_BY_ID[id].int >= 0.7).length;
    return pool.map((sg) => {
      const di = (sg.int - target) / 0.22;
      let w = Math.exp(-di * di) + 0.03;
      const fr = recent.filter((f) => f === sg.fam).length;
      if (fr) w *= Math.pow(0.25, fr);
      if (sg.int >= 0.7 && hardRun >= 3) w = 0; // never four hard segments in a row
      return w;
    });
  },

  // ===== verification: returns problems found in rows [a, b) (debug overlay + tests) =====
  check(a, b) {
    const probs = [];
    let prev = null;
    for (let i = a; i < b; i++) {
      const r = Track.row(i); if (!r) continue;
      const c = (r.safe0 + r.safe1) / 2;
      if (r.safe1 - r.safe0 < 2 * PHYS.CORR - 1e-6) probs.push([i, 'corridor too narrow', r.seg]);
      if (!r.gap) {
        if (!Track._supported(r)) probs.push([i, 'corridor not supported', r.seg]);
      }
      if (!r.gap) {
        // nothing overhead may cut into the corridor (roof undersides, raised lanes)
        const h = Track._corrH(r, 0.5);
        for (const x of [r.safe0, (r.safe0 + r.safe1) / 2, r.safe1]) {
          if (Track.blocker(r.s0 + ROW / 2, x, 0, r, h + PHYS.STEP, h, h + 2 * PHYS.R + 0.25)) { probs.push([i, 'overhead blocks corridor', r.seg]); break; }
        }
        if (r.tubes) {
          const tb = r.tubes.find((t) => c >= t[0] && c <= t[1]);
          if (!tb) probs.push([i, 'corridor outside tunnel', r.seg]);
          else {
            if (r.safe0 < tb[0] + PHYS.R - 1e-6 || r.safe1 > tb[1] - PHYS.R + 1e-6) probs.push([i, 'corridor touches tunnel wall', r.seg]);
            if (tb[2] - h < 2 * PHYS.R + 0.6) probs.push([i, 'tunnel too low', r.seg]);
          }
        }
      }
      for (const o of r.obs) {
        if (o.roof) continue; // rooftop hazards sit above the corridor (checked with the rooftop route)
        const reach = o.type === 'spinner' ? o.len + o.th / 2 : o.type === 'pillar' ? o.r : o.w / 2 + (o.amp || 0);
        const ox = o.x;
        const gapL = r.safe0 - PHYS.R - (ox + reach), gapR = (ox - reach) - (r.safe1 + PHYS.R);
        if (gapL < -1e-6 && gapR < -1e-6) probs.push([i, `obstacle ${o.type} blocks corridor`, r.seg]);
      }
      if (prev) {
        const pc = (prev.safe0 + prev.safe1) / 2;
        if (Math.abs(c - pc) > MAX_SHIFT * 1.01 + 1e-6) probs.push([i, `corridor shift ${Math.abs(c - pc).toFixed(2)}`, r.seg]);
        if (!prev.gap && !r.gap) {
          const hp = Track._corrH(prev, 1), hc = Track._corrH(r, 0);
          if (hc > hp + PHYS.STEP) probs.push([i, `step up ${(hc - hp).toFixed(2)}`, r.seg]);
        }
      }
      prev = r;
    }
    return probs;
  },
  // is the whole corridor of row r covered by touching tiles of one height (moving tiles at any phase)?
  _supported(r) {
    const c = (r.safe0 + r.safe1) / 2;
    const h = Track._corrH(r, 0);
    if (h < -1e8) return false;
    const iv = r.tiles.filter((t) => !t.roof && !t.deck).filter((t) => Math.abs(t.h0 - h) < 0.02 || (t.x0 + (t.mv || 0) <= c && t.x1 - (t.mv || 0) >= c))
      .map((t) => [t.x0 + (t.mv || 0), t.x1 - (t.mv || 0)]).sort((a, b) => a[0] - b[0]);
    let reach = -Infinity;
    for (const [a, b] of iv) {
      if (a > r.safe0 && reach < r.safe0) continue;
      if (a <= Math.max(reach, r.safe0) + 1e-6) reach = Math.max(reach, b);
      if (reach >= r.safe1) return true;
    }
    return reach >= r.safe1;
  },
  _corrH(r, f) {
    const c = (r.safe0 + r.safe1) / 2;
    let best = -1e9;
    for (const t of r.tiles) if (!t.roof && !t.deck && t.x0 + (t.mv || 0) <= c && t.x1 - (t.mv || 0) >= c) best = Math.max(best, t.h0 + (t.h1 - t.h0) * f);
    return best;
  },
};

// ---------- row builder ----------
function Builder(G, segId, sStart) {
  const B = {
    out: [], seg: segId, sStart,
    get W() { return G.W; },
    spec(o = {}) {
      const hw = PHYS.CORR;
      const s = {
        pitch: G.pitch, curv: G.curv, bank0: G.bank, bank1: G.bank, tiles: [], obs: [], pads: [], shards: [],
        tunnel: 0, tubes: null, rx: null, rh: 0, rj: 0, tv: null, safe0: G.c - hw, safe1: G.c + hw, seg: segId, segIdx: G.segIdx, air: false,
      };
      return Object.assign(s, o);
    },
    push(s) { s.safe0 = G.c - PHYS.CORR; s.safe1 = G.c + PHYS.CORR; B.out.push(s); return s; },
    tile(s, x0, x1, h0 = 0, h1 = h0, kind = 0, extra) { const t = { x0, x1, h0, h1, kind, mv: 0, mf: 0, mp: 0, fall: 0, trig: -1 }; if (extra) Object.assign(t, extra); s.tiles.push(t); return t; },
    std(s, h = 0, kind = 0) { return B.tile(s, G.ox - G.W / 2, G.ox + G.W / 2, h, h, kind); },
    // move the corridor centre toward target by at most `rate` * MAX_SHIFT
    // corridor velocity changes gradually (bounded lateral acceleration) so the path never kinks
    steer(target, rate = 1) {
      const m = MAX_SHIFT * rate, A = MAX_SHIFT * 0.18, d = target - G.c;
      const want = Math.sign(d) * Math.min(m, Math.sqrt(2 * A * Math.abs(d)), Math.abs(d));
      G.cv = (G.cv || 0) + clamp(want - (G.cv || 0), -A, A);
      G.cv = clamp(G.cv, -m, m);
      if (Math.abs(d) < 1e-3 && Math.abs(G.cv) < A) { G.c = target; G.cv = 0; return G.c; }
      G.c += G.cv;
      if ((target - G.c) * d < 0) { G.c = target; G.cv = 0; } // never overshoot
      return G.c;
    },
    // standard rows until the corridor reaches x
    goto(x) { let g = 0; while ((Math.abs(G.c - x) > 0.01 || Math.abs(G.cv || 0) > 0.01) && g++ < 80) { const s = B.spec(); B.steer(x, 1); B.std(s); B.push(s); } },
    lo() { return G.ox - G.W / 2 + PHYS.CORR + 0.2; },
    hi() { return G.ox + G.W / 2 - PHYS.CORR - 0.2; },
    wander(rng, rate = 1) {
      if (Math.abs(G.c - G.ct) < 0.1 || rng.chance(0.06)) G.ct = rng.range(B.lo(), B.hi());
      G.ct = clamp(G.ct, B.lo(), B.hi());
      B.steer(G.ct, rate);
      G.c = clamp(G.c, B.lo(), B.hi());
    },
    // is lateral interval [a, b] clear of the corridor (with sphere radius + margin)?
    clearOf(a, b, margin = 0.45) { return b < G.c - PHYS.CORR - PHYS.R - margin || a > G.c + PHYS.CORR + PHYS.R + margin; },
    block(s, x, w, ht = 1.4, d = 0.9, extra) {
      if (!B.clearOf(x - w / 2, x + w / 2)) return null;
      const o = { type: 'block', x, w, d, ht, so: ROW / 2, amp: 0, freq: 0, ph: 0, hb: 0 };
      if (extra) Object.assign(o, extra);
      s.obs.push(o); return o;
    },
    pillar(s, x, r = 0.45, ht = 2.2) {
      if (!B.clearOf(x - r, x + r)) return null;
      const o = { type: 'pillar', x, r, w: 2 * r, d: 2 * r, ht, so: ROW / 2, amp: 0, freq: 0, ph: 0, hb: 0 };
      s.obs.push(o); return o;
    },
    slider(s, x, amp, w, freq, ph) {
      if (!B.clearOf(x - amp - w / 2, x + amp + w / 2)) return null;
      const o = { type: 'slider', x, w, d: 0.9, ht: 1.3, so: ROW / 2, amp, freq, ph, hb: 0 };
      s.obs.push(o); return o;
    },
    spinner(s, x, len, freq, ph) {
      const th = 0.36;
      if (!B.clearOf(x - len - th / 2, x + len + th / 2)) return null;
      const o = { type: 'spinner', x, len, th, w: 2 * len, d: 2 * len, ht: 1.0, hb: 0.15, so: ROW / 2, amp: 0, freq, ph };
      s.obs.push(o); return o;
    },
    // scatter static blocks outside the corridor
    scatter(s, rng, p) {
      if (p <= 0) return;
      const lanes = Math.floor(G.W / 1.7);
      for (let k = 0; k < lanes; k++) {
        if (!rng.chance(p)) continue;
        const x = G.ox - G.W / 2 + 0.85 + k * (G.W - 1.7) / Math.max(1, lanes - 1);
        const tall = rng.chance(0.3);
        if (rng.chance(0.25)) B.pillar(s, x, 0.42, tall ? 3 : 2);
        else B.block(s, x, rng.range(0.9, 1.5), tall ? 2.4 : rng.range(1, 1.6), rng.range(0.7, 1.2));
      }
    },
    straight(n, rng, opts = {}) {
      // optional shard trail: a short line of pickups on the corridor or a little off it (a small detour)
      const trail = opts.trail && rng.chance(opts.trail) && n >= 7 ? { k0: rng.int(1, n - 6), len: rng.int(4, 6), off: rng.chance(0.5) ? 0 : rng.sign() * rng.range(1.3, 2.2) } : null;
      for (let k = 0; k < n; k++) {
        const s = B.spec();
        if (opts.wander !== false) B.wander(rng, opts.rate || 0.8);
        B.std(s, 0, opts.kind || 0);
        const inTrail = trail && k >= trail.k0 && k < trail.k0 + trail.len;
        if (inTrail) {
          const x = clamp(G.c + trail.off, G.ox - G.W / 2 + 0.6, G.ox + G.W / 2 - 0.6);
          s.shards.push({ x, h: 0.9, taken: false });
        } else if (opts.obs) B.scatter(s, rng, opts.obs);
        B.push(s);
      }
    },
    // ease global track params over n rows (pitch, curvature, bank, width, offset)
    ease(n, to, rng, each) {
      const from = { pitch: G.pitch, curv: G.curv, bank: G.bank, W: G.W, ox: G.ox };
      for (let k = 1; k <= n; k++) {
        const t = smooth(k / n), bank0 = G.bank;
        for (const key in to) G[key] = lerp(from[key], to[key], t);
        const s = B.spec({ bank0, bank1: G.bank });
        if (each) each(s, k, n); else { B.steer(clamp(G.c, B.lo(), B.hi()), 1); B.std(s); }
        B.push(s);
      }
    },
    // bring corridor/offset/width/curvature back to neutral
    settle() {
      const base = { W: G.Wbase, pitch: 0.14, curv: 0, bank: 0, ox: 0 };
      // 1) slide the track offset home slowly enough for the corridor to follow
      if (Math.abs(G.ox) > 0.05) {
        B.goto(G.ox);
        let g = 0;
        while ((Math.abs(G.ox) > 0.01 || Math.abs(G.cv) > 0.01) && g++ < 80) { const s = B.spec(); B.steer(0, 0.9); G.ox = G.c; B.std(s); B.push(s); }
        G.ox = 0;
      }
      // 2) move the corridor inside the final width before the track narrows
      const lim = base.W / 2 - PHYS.CORR - 0.2;
      B.goto(clamp(G.c, -lim, lim));
      const need = Math.abs(G.curv) > 1e-4 || Math.abs(G.bank) > 1e-4 || Math.abs(G.pitch - 0.14) > 1e-3 || Math.abs(G.W - base.W) > 0.05;
      if (need) B.ease(5, base, null, (s) => { B.steer(clamp(G.c, -lim, lim), 1); B.std(s); });
      // the corridor may stay off-centre: the next segment re-centres only if it needs to (entry !== 'any')
      B.goto(clamp(G.c, -lim, lim));
      G.ct = G.c; G.cv = 0;
      Object.assign(G, base);
      const s = B.spec(); B.std(s); B.push(s);
    },
    // safety net: drop any obstacle / raised tile within reach of the corridor of nearby rows
    finalize() {
      const out = B.out, K = 2, m = PHYS.R + 0.3;
      for (let i = 0; i < out.length; i++) {
        let lo = Infinity, hi = -Infinity;
        for (let j = Math.max(0, i - K); j <= Math.min(out.length - 1, i + K); j++) { lo = Math.min(lo, out[j].safe0); hi = Math.max(hi, out[j].safe1); }
        const r = out[i];
        const noStatic = !(Track.P.obstacles > 0); // Custom 'Obstacle density ×0': no static blocks or pillars at all (sliders / spinners follow 'Moving') (pass AG)
        r.obs = r.obs.filter((o) => {
          if (noStatic && (o.type === 'block' || o.type === 'pillar')) return false;
          if (o.roof) return true;
          const reach = o.type === 'spinner' ? o.len + o.th / 2 : o.type === 'pillar' ? o.r : o.w / 2 + (o.amp || 0);
          return o.x + reach < lo - m || o.x - reach > hi + m;
        });
        for (const t of r.tiles) if (t.kind === 5 && !t.roof && !t.deck && !(t.x1 < lo - m || t.x0 > hi + m)) { t.h0 = t.h1 = 0; t.kind = 0; }
      }
    },
    // ramp + optional gap + landing. Returns nothing; pushes rows. width: ramp/landing width (null = full)
    jump(rng, P, o) {
      const g = PHYS.GRAV * P.gravity * Math.cos(G.pitch);
      const [vmin, vmax] = Track.speedWindow(B.sStart + B.out.length * ROW);
      const dh = o.dh || 0;
      let m = o.slope || 0.42;
      while (m > 0.14 && flightDist(vmax, vmax * m, dh, g) > (o.maxFly || 64)) m -= 0.03;
      const rampRows = o.rampRows || 3, top = m * rampRows * ROW;
      // airborne horizontal reach measured from the ramp top
      // the far landing also covers a manual jump at the lip (launch + jump speed). Sized from the mode, never the
      // player's Manual jump setting: the same seed must give the same course for everyone
      const vjLip = !P.forceNoJump ? Math.sqrt(2 * PHYS.GRAV * P.gravity * Math.max(0.3, P.jumpH || 1.6)) : 0;
      const dMin = flightDist(vmin, vmin * m, dh - top, g), dMax = flightDist(vmax, vmax * m + vjLip, dh - top, g);
      let gapRows = o.gap === false ? 0 : Math.max(0, Math.floor(0.62 * dMin / ROW));
      if (o.gapMax != null) gapRows = Math.min(gapRows, o.gapMax);
      const landRows = Math.ceil(Math.max(0, dMax - gapRows * ROW) / ROW) + 6;
      const wR = o.width || G.W;
      // ramp
      for (let k = 0; k < rampRows; k++) {
        const s = B.spec();
        const h0 = m * k * ROW, h1 = m * (k + 1) * ROW;
        if (o.width) B.tile(s, G.c - wR / 2, G.c + wR / 2, h0, h1, 3); else B.tile(s, G.ox - G.W / 2, G.ox + G.W / 2, h0, h1, 3);
        B.push(s);
      }
      for (let k = 0; k < gapRows; k++) { const s = B.spec({ air: true }); B.steer(o.drift ? G.c + o.drift : G.c, PHYS.AIR_STEER); B.push(s); }
      // a shard arc along the flight path at a mid-window speed: reward for hitting the ramp at pace
      const vA = (vmin + vmax) / 2, arc = (d) => top + vA * m * (d / vA) - 0.5 * g * (d / vA) ** 2 + PHYS.R;
      const arcRows = new Set();
      if (o.arc !== false) for (let k = 1; k <= 4; k++) arcRows.add(k * 2 - 1);
      const arcShard = (s, idx) => { // idx: rows after the ramp top
        const d = (idx + 0.5) * ROW, h = arc(d);
        if (arcRows.has(idx) && h > dh + 1.2) s.shards.push({ x: G.c, h, taken: false, arc: 1 });
      };
      const gapStart = B.out.length;
      // (gap rows were pushed above; decorate them now)
      for (let k = 0; k < gapRows; k++) arcShard(B.out[gapStart - gapRows + k], k);
      // landing (lower by dh)
      for (let k = 0; k < landRows; k++) {
        const s = B.spec({ air: k < 2 });
        arcShard(s, gapRows + k);
        if (o.width && k < landRows - 3) B.tile(s, G.c - wR / 2, G.c + wR / 2, dh, dh, 0);
        else B.std(s, dh);
        B.push(s);
      }
      // ease the landing height back to 0 over a gentle slope (never a step up)
      if (dh < 0) {
        const n = Math.ceil(-dh / 0.25);
        for (let k = 0; k < n; k++) { const s = B.spec(); const h0 = dh + k * 0.25, h1 = Math.min(0, h0 + 0.25); B.std(s, h0); s.tiles[0].h1 = h1; s.tiles[0].kind = 3; B.push(s); }
      }
    },
    // climb back from a height below the datum to 0 on full-width ramps (never a step up)
    rise(h) {
      const n = Math.ceil(-h / 0.25 - 1e-9);
      for (let k = 0; k < n; k++) { const s = B.spec(); B.steer(clamp(G.c, B.lo(), B.hi()), 0.8); const h0 = h + k * 0.25; B.std(s, h0); s.tiles[0].h1 = Math.min(0, h0 + 0.25); s.tiles[0].kind = 3; B.push(s); }
    },
    // rolling hills: corridor height follows A·sin²(π k / P) over n rows (starts and ends at 0, no steps)
    hills(n, A, P, rng, w) {
      for (let k = 0; k < n; k++) {
        const s = B.spec(); B.steer(w ? 0 : clamp(G.c, B.lo(), B.hi()), 0.8);
        const f = (j) => A * Math.sin(Math.PI * j / P) ** 2;
        if (w) B.tile(s, -w / 2, w / 2, f(k), f(k + 1), 3); else { B.std(s, f(k)); s.tiles[0].h1 = f(k + 1); s.tiles[0].kind = 3; }
        if (k % P === Math.round(P / 2) && rng.chance(0.5)) s.shards.push({ x: G.c, h: f(k + 0.5) + 1.6, taken: false });
        B.push(s);
      }
    },
    // ---- rideable tunnels ----
    // A tunnel run: access lane(s) up to the roof, one or more tubes (floor, walls, roof slab), an apron.
    // The safe corridor always stays on the floor inside the first tube; rooftops are optional routes.
    // Rows on the rooftop route carry rx (route x), rh (route height) and rj (next jump: {s, t}) so tests
    // can drive it. o: { tubes:[{c,hw}], lanes:[±1], access:'ramp'|'ledge', len | parts:[...], eave, clear,
    //   floorH, rise, curv, laneW, shelf, holes, roofObs, routeOff, cRange }
    tunnelRun(rng, P, o) {
      const WT = TUN.WT, RT = TUN.RTH, R = PHYS.R;
      const g = PHYS.GRAV * P.gravity;
      const vj = Math.sqrt(2 * g * Math.max(0.3, P.jumpH || 1.6)), jh = Math.max(0.3, P.jumpH || 1.6);
      const floorH = o.floorH || 0, clear = o.clear || TUN.CLEAR, eave = o.eave || 0, laneW = o.laneW || 2.2, rise = o.rise || 0;
      const top0 = floorH + clear + RT; // roof top (at the exit when sloped)
      // lateral layout, centred on the track
      const tubes = o.tubes.map((t) => ({ c: t.c, hw: t.hw }));
      let L = Infinity, Rr = -Infinity;
      for (const t of tubes) { L = Math.min(L, t.c - t.hw - WT - eave); Rr = Math.max(Rr, t.c + t.hw + WT + eave); }
      const lanes = (o.lanes || []).map((side) => (side > 0 ? [Rr, Rr + laneW] : [L - laneW, L]));
      let lo = L, hi = Rr; for (const l of lanes) { lo = Math.min(lo, l[0]); hi = Math.max(hi, l[1]); }
      const sh = -(lo + hi) / 2;
      for (const t of tubes) t.c += sh;
      L += sh; Rr += sh; lo += sh; hi += sh;
      for (const l of lanes) { l[0] += sh; l[1] += sh; }
      const tA = tubes[0];
      let cLo = tA.c - tA.hw + R + PHYS.CORR + 0.1, cHi = tA.c + tA.hw - R - PHYS.CORR - 0.1;
      if (o.cRange) { cLo = Math.max(cLo, tA.c + o.cRange[0]); cHi = Math.min(cHi, tA.c + o.cRange[1]); }
      const corrX = clamp(tA.c, cLo, cHi);
      const laneC = lanes.length ? (lanes[0][0] + lanes[0][1]) / 2 : null;
      const rTube = laneC == null ? tA : tubes.reduce((a, t) => (Math.abs(t.c - laneC) < Math.abs(a.c - laneC) ? t : a), tubes[0]);
      // the rooftop route keeps to the lane side of the roof it is reached from
      const lsd = laneC != null && laneC < rTube.c ? -1 : 1, halfRoof = rTube.hw + WT + eave;
      const routeX = rTube.c + lsd * Math.max(0, halfRoof - 1.4);
      // the route runs straight on along the side deck for a moment (time to settle at speed), then moves over
      const hold = clamp(Math.ceil(Track.speedWindow(B.sStart)[1] * 0.18 / ROW), 2, 10);
      const deckRows = laneC == null ? 0 : hold + clamp(Math.ceil(Math.abs(routeX - laneC) / (0.6 * MAX_SHIFT)) + 2, 4, 20);
      let rxCur = laneC == null ? routeX : laneC;
      const routeStep = (target) => { rxCur += clamp(target - rxCur, -0.6 * MAX_SHIFT, 0.6 * MAX_SHIFT); return rxCur; };
      const sNext = () => B.sStart + B.out.length * ROW;
      const ground = (s, h0, h1 = h0, kind = 0) => B.tile(s, L, Rr, h0, h1, kind);
      // 1) take the layout's width and line the corridor up with the first tube
      B.ease(4, { W: hi - lo, ox: 0, curv: 0, bank: 0 });
      B.goto(corrX);
      if (floorH > 0) { // elevated tunnel bridge: the whole track rises (never more than a step per row)
        const n = Math.ceil(floorH / 0.25);
        for (let k = 0; k < n; k++) { const s = B.spec(); B.steer(corrX, 1); B.tile(s, lo, hi, k * 0.25, Math.min(floorH, (k + 1) * 0.25), 3); s.rx = laneC; s.rh = floorH; B.push(s); }
      }
      // 2) access lanes: flush (time to move across), then a ramp up to the roof, or up to a ledge one jump below it
      const mouthTop = top0 + rise, ledge = o.access === 'ledge';
      const laneTop = mouthTop - (ledge ? clamp(0.5 * jh, 0.45, 1.1) : 0);
      const m = 0.26, nUp = Math.ceil((laneTop - floorH) / (m * ROW) - 1e-9);
      const nFlush = lanes.length ? Math.ceil(Math.abs(laneC - corrX) / MAX_SHIFT) + 3 : 0;
      // a flat ledge long enough to take off from at any speed in the window (apex over the step)
      const nLedge = ledge ? Math.ceil(Track.speedWindow(B.sStart)[1] * vj / g / ROW) + 2 : 0;
      const Jl = ledge ? { s: 0, t: 'apex', h: mouthTop } : null;
      if (lanes.length) {
        for (let k = 0; k < nFlush + nUp + nLedge; k++) {
          const s = B.spec(); B.steer(corrX, 1);
          const up = k - nFlush;
          const h0 = up < 0 ? floorH : Math.min(laneTop, floorH + up * m * ROW), h1 = up < 0 ? floorH : Math.min(laneTop, floorH + (up + 1) * m * ROW);
          ground(s, floorH);
          for (const l of lanes) B.tile(s, l[0], l[1], h0, h1, up >= 0 && up < nUp ? 3 : 0, { deck: 1 });
          s.rx = laneC; s.rh = h1; s.rj = Jl;
          if (up === nUp - 1 || (up >= 0 && up % 3 === 1)) s.shards.push({ x: laneC, h: h1 + 0.9, taken: false });
          B.push(s);
        }
      }
      if (Jl) Jl.s = sNext();
      // 3) the tubes
      const Tair = 2 * vj / g, [vmin, vmaxW] = Track.speedWindow(sNext());
      // 2-row gaps at least, unless the slowest jump cannot clear 2 rows: then 1 row, so the roof route stays jumpable (pass AS)
      const gapRows = clamp(Math.floor(0.5 * vmin * Tair / ROW), 0.97 * vmin * Tair >= 2 * ROW + 0.4 ? 2 : 1, 4), gapL = gapRows * ROW;
      // Gaps between roofs: fast enough and you roll across; slower, jump so the apex is over the gap.
      // Each roof is long enough to take off from and land on for the slowest speed that has to jump.
      const vRoll = Math.min(vmaxW, gapL / Math.sqrt(2 * 0.2 / g));
      const minPart = Math.ceil((vRoll * Tair / 2 + gapL / 2 + 6) / ROW);
      const parts = (o.parts || [o.len || 18]).map((n) => (o.parts ? Math.max(n, minPart) : n));
      const Jg = parts.map(() => ({ s: 0, t: 'gap', h: top0, len: gapL }));
      // hurdles on the roof: one jump apart at the top of the speed window
      const hurdleGap = Math.ceil(vmaxW * Tair / ROW) + 3;
      G.ox = tA.c; G.W = 2 * Math.max(0.2, tA.hw - 0.45); // interior frame for scatter()
      let ct = corrX;
      const holeSide = -lsd, obsSide = -lsd;
      for (let p = 0; p < parts.length; p++) {
        const n = parts[p];
        const routeJ = []; // hurdles on the rooftop route (roofObs)
        const upRows = Math.ceil(vmaxW * vj / g / ROW) + 1; // take-off distance before an apex
        let nextHurdle = (p === 0 ? deckRows : 0) + upRows + 2;
        for (let k = 0; k < n; k++) {
          if (o.curv) G.curv = o.curv * smooth(Math.min(1, (k + 1) / 5));
          const s = B.spec({ tunnel: 1 });
          if (rng.chance(0.08)) ct = rng.range(cLo, cHi);
          B.steer(clamp(ct, cLo, cHi), 0.7); G.c = clamp(G.c, cLo, cHi);
          const t0 = top0 + rise * (1 - k / n), t1 = top0 + rise * (1 - (k + 1) / n);
          const edge = (k === 0 ? 1 : 0) + (k === n - 1 ? 2 : 0);
          ground(s, floorH);
          s.tubes = tubes.map((t) => [t.c - t.hw, t.c + t.hw, Math.min(t0, t1) - RT, floorH]);
          s.tm = edge;
          const rx = p === 0 && k < hold ? rxCur : routeStep(routeX);
          for (const t of tubes) {
            const x0 = t.c - t.hw - WT - eave, x1 = t.c + t.hw + WT + eave;
            const ex = { roof: 1, th: RT, mouth: edge };
            if (o.holes && t === rTube && k > 3 && k < n - 2 && k % 4 === 1) {
              // an opening in the roof (drops you back inside); the route keeps to the solid side
              const hc = t.c + holeSide * 0.9, hw2 = 0.8;
              B.tile(s, x0, hc - hw2, t0, t1, 8, ex); B.tile(s, hc + hw2, x1, t0, t1, 8, ex);
              s.hole = 1;
            } else B.tile(s, x0, x1, t0, t1, 8, ex);
          }
          // side decks at roof height let the access lanes run straight onto the roof
          if (p === 0 && k < deckRows) for (const l of lanes) B.tile(s, l[0], l[1], t0, t1, 8, { roof: 1, th: RT, mouth: edge });
          // split level: an interior deck (with its own ramp) above half of the floor
          if (o.shelf) {
            const sx0 = tA.c + (o.shelf > 0 ? 0.25 : -tA.hw), sx1 = tA.c + (o.shelf > 0 ? tA.hw : -0.25), shH = 1.7;
            if (k < n - 1) {
              if (k < 4) B.tile(s, sx0, sx1, floorH + shH * k / 4, floorH + shH * (k + 1) / 4, 3, { deck: 1, th: 0.4 });
              else B.tile(s, sx0, sx1, floorH + shH, floorH + shH, 6, { deck: 1, th: 0.4 });
            }
          }
          // rooftop hazards: off the route; plus low hurdles on it that need a jump, but only where the roof is long enough for
          // a jump at this course's top speed, which in practice means slow fixed-speed runs (Zen / Practice at low speed). At
          // ranked speeds no route hurdle fits; kept as is so existing courses, Daily / Weekly seeds and ghosts do not change (pass AN)
          if (o.roofObs && k > 4 && k < n - 2) {
            if (k === nextHurdle && (n - k) * ROW > P.vmax * 1.32 * Tair / 2 + 6) {
              nextHurdle += hurdleGap;
              const J = { s: sNext() + ROW / 2, t: 'apex', h: t0 + 0.6 };
              s.obs.push({ type: 'block', x: rx, w: 1.2, d: 0.5, ht: 0.5, so: ROW / 2, amp: 0, freq: 0, ph: 0, hb: t0, roof: 1 });
              routeJ.push([B.out.length, J]);
            } else if (k % 3 === 0) {
              const x = routeX + obsSide * rng.range(2.1, Math.max(2.2, 2 * halfRoof - 2));
              const pil = rng.chance(0.35);
              s.obs.push(pil ? { type: 'pillar', x, r: 0.4, w: 0.8, d: 0.8, ht: 1.8, so: ROW / 2, amp: 0, freq: 0, ph: 0, hb: t0, roof: 1 }
                : { type: 'block', x, w: 0.9, d: 0.9, ht: 1.1, so: ROW / 2, amp: 0, freq: 0, ph: 0, hb: t0, roof: 1 });
            }
          }
          if (k % 4 === 1 && !s.hole) s.shards.push({ x: rx, h: t0 + 0.9, taken: false });
          // one rooftop speed boost per roof
          if (k === Math.min(n - 3, (p === 0 ? hold : 0) + 2)) s.pads.push({ x0: rx - 0.9, x1: rx + 0.9, used: false, h: (t0 + t1) / 2, roof: 1 });
          if (k > 2 && k < n - 2 && k % 3 === 0) B.scatter(s, rng, (0.06 + 0.12 * G.d) * P.obstacles);
          for (const ob of s.obs) if (!ob.roof) ob.ht = Math.min(ob.ht, clear - 0.05);
          s.rx = rx; s.rh = t1; s.rj = p < parts.length - 1 ? Jg[p] : null;
          B.push(s);
        }
        // hurdles on the roof take precedence over the gap jump in the rows just before them
        for (const [idx, J] of routeJ) for (let q = Math.max(0, idx - upRows); q <= idx; q++) B.out[q].rj = J;
        if (p < parts.length - 1) {
          Jg[p].s = sNext() + gapL / 2;
          for (let k = 0; k < gapRows; k++) { const s = B.spec(); B.steer(clamp(ct, cLo, cHi), 0.7); ground(s, floorH); s.rx = routeStep(routeX); s.rh = top0; s.rj = Jg[p]; B.push(s); }
        }
      }
      // 4) apron: wide enough to catch anything leaving the roofs (fall time at the top of the speed window)
      G.ox = (L + Rr) / 2; G.W = Rr - L;
      const fall = Math.sqrt(2 * (top0 - floorH + 0.5) / g), vTop = Track.speedWindow(sNext())[1];
      const nA = Math.ceil(vTop * fall / ROW) + 3;
      for (let k = 0; k < nA; k++) {
        if (o.curv) G.curv = o.curv * (1 - smooth(Math.min(1, (k + 1) / 6)));
        const s = B.spec(); B.steer(clamp(G.c, B.lo(), B.hi()), 0.8); ground(s, floorH);
        s.rx = k < nA / 2 ? rxCur : routeStep(G.c); // straight on off the roof, then back to the corridor
        B.push(s);
      }
      G.curv = 0;
      if (floorH > 0) {
        const n = Math.ceil(floorH / 0.25);
        for (let k = 0; k < n; k++) { const s = B.spec(); B.steer(clamp(G.c, B.lo(), B.hi()), 0.8); ground(s, floorH - k * 0.25, Math.max(0, floorH - (k + 1) * 0.25), 3); B.push(s); }
      }
    },
  };
  return B;
}

// Rideable tunnel variants (see Builder.tunnelRun). tier = difficulty from which each can appear.
const TUNNEL_PLANS = {
  __proto__: null, // ids come from saves
  standard: { name: 'Standard', tier: 0, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.5 }], lanes: [rng.sign()], len: rng.int(16, 22) }) },
  wide: { name: 'Wide rooftop', tier: 0, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.3 }], eave: 1.4, lanes: [rng.sign()], len: rng.int(16, 22) }) },
  ramps: { name: 'Entrance ramps', tier: 0.05, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.4 }], eave: 0.6, lanes: rng.chance(0.5) ? [1, -1] : [-1, 1], len: rng.int(14, 20) }) },
  curved: { name: 'Curved', tier: 0.1, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.5 }], lanes: [rng.sign()], len: rng.int(18, 24), curv: rng.range(0.012, 0.02) * rng.sign() }) },
  sloped: { name: 'Sloped rooftop', tier: 0.14, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.4 }], lanes: [rng.sign()], len: rng.int(14, 18), rise: rng.range(1.2, 1.8) }) },
  chain: { name: 'Consecutive, roof gaps', tier: 0.18, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.3 }], lanes: [rng.sign()], parts: [rng.int(12, 14), rng.int(12, 14), rng.int(12, 14)] }) },
  twin: { name: 'Side by side', tier: 0.2, plan: (G, rng) => { const side = rng.sign(); return { tubes: [{ c: -side * 2.8, hw: 1.6 }, { c: side * 2.8, hw: 1.6 }], lanes: [side], len: rng.int(16, 22) }; } },
  split: { name: 'Split-level', tier: 0.22, plan: (G, rng) => { const side = rng.sign(); return { tubes: [{ c: 0, hw: 2.7 }], clear: 3.6, lanes: [side], shelf: side, cRange: side > 0 ? [-9, -0.5] : [0.5, 9], len: rng.int(16, 22) }; } },
  roofobs: { name: 'Rooftop obstacles', tier: 0.25, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.4 }], eave: 0.5, lanes: [rng.sign()], routeOff: -1.6, roofObs: true, len: rng.int(22, 30) }) },
  holes: { name: 'Roof openings', tier: 0.25, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 2.4 }], eave: 0.3, lanes: [rng.sign()], holes: true, len: rng.int(18, 24) }) },
  bridge: { name: 'Elevated bridge', tier: 0.3, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 1.6 }], lanes: [rng.sign()], floorH: 1.2, len: rng.int(16, 22) }) },
  narrow: { name: 'Narrow precision (jump up)', tier: 0.35, needsJump: true, plan: (G, rng) => ({ tubes: [{ c: 0, hw: 1.3 }], lanes: [rng.sign()], access: 'ledge', laneW: 2, len: rng.int(14, 20) }) },
};

// ---------- the segment generators ----------
const GEN = {
  straight(B, G, rng, P) { B.straight(rng.int(10, 16), rng, { obs: G.segCount < 2 ? 0 : 0.1 * G.d * P.obstacles, trail: 0.6 }); },
  gentle(B, G, rng, P) { B.ease(4, { pitch: 0.07 }); B.straight(rng.int(10, 16), rng, { obs: 0.12 * G.d * P.obstacles, trail: 0.5 }); },
  steep(B, G, rng, P) { B.ease(5, { pitch: 0.3 + 0.08 * G.d }); B.straight(rng.int(10, 18), rng, { obs: 0.18 * G.d * P.obstacles }); B.ease(5, { pitch: 0.14 }); },
  bridge(B, G, rng) {
    const w = lerp(3.2, 2.2, G.d);
    B.ease(5, { W: w, ox: 0 }, null, (s) => { B.steer(0, 1); B.std(s); });
    for (let k = rng.int(8, 16); k > 0; k--) { const s = B.spec(); B.steer(0, 1); B.std(s); B.push(s); }
  },
  wide(B, G, rng, P) {
    B.ease(4, { W: G.W * 1.7 });
    B.straight(rng.int(14, 22), rng, { obs: (0.22 + 0.28 * G.d) * P.obstacles, rate: 0.7 });
  },
  ramp(B, G, rng, P) {
    B.straight(3, rng, { wander: false });
    B.jump(rng, P, { slope: 0.3, rampRows: 2, gap: G.d > 0.3 && rng.chance(0.5), gapMax: 3 });
  },
  bigjump(B, G, rng, P) {
    B.straight(3, rng, { wander: false });
    B.jump(rng, P, { slope: 0.42, rampRows: 4, dh: -rng.range(1.5, 3.5), maxFly: 70 });
  },
  split(B, G, rng, P) {
    // diverge into two branches separated by a void, one cluttered, then rejoin
    const bw = lerp(3.4, 2.6, G.d), sep = 2.2;
    const side = rng.sign(); // corridor branch
    const total = bw * 2 + sep;
    B.ease(4, { W: Math.max(G.W, total) });
    const off = (bw + sep) / 2;
    const n = rng.int(12, 18);
    B.goto(side * off);
    for (let k = 0; k < n; k++) {
      const s = B.spec();
      B.steer(side * off, 1);
      if (k < 1) B.std(s); // the split opens after a row
      else { B.tile(s, -off - bw / 2, -off + bw / 2); B.tile(s, off - bw / 2, off + bw / 2); }
      if (k > 3 && k % 3 === 0) { const o = -side * off + rng.range(-0.6, 0.6); B.block(s, o, 1.1, 1.5); }
      B.push(s);
    }
    for (let k = 0; k < 3; k++) { const s = B.spec(); B.steer(side * off, 1); B.std(s); B.push(s); }
  },
  converge(B, G, rng) {
    // a central void that narrows to nothing: two lanes merge
    const n = rng.int(12, 16), w0 = G.W;
    B.ease(3, { W: Math.max(w0, 8) });
    const side = rng.sign();
    B.goto(side * (1.6 + (G.W - 3.2) / 4));
    for (let k = 0; k < n; k++) {
      const s = B.spec();
      const hole = Math.max(0, 3.2 * (1 - k / (n - 2)));
      const lane = (G.W - hole) / 2;
      B.steer(side * (hole / 2 + lane / 2), 1);
      if (hole > 0.2) { B.tile(s, -G.W / 2, -hole / 2); B.tile(s, hole / 2, G.W / 2); } else B.std(s);
      B.push(s);
    }
  },
  bankL(B, G, rng, P) { GEN._bank(B, G, rng, P, -1); },
  bankR(B, G, rng, P) { GEN._bank(B, G, rng, P, 1); },
  _bank(B, G, rng, P, dir) {
    const k = rng.range(0.025, 0.04) * dir;
    const [vmin, vmax] = Track.speedWindow(B.sStart);
    const v = (vmin + vmax) / 2;
    const bank = -clamp(Math.atan(v * v * Math.abs(k) * 0.3 / PHYS.GRAV), 0.12, 0.42) * dir;
    B.ease(6, { curv: k, bank });
    B.straight(rng.int(14, 26), rng, { obs: 0.08 * G.d * P.obstacles, rate: 0.6 });
    B.ease(6, { curv: 0, bank: 0 });
  },
  curve(B, G, rng, P) {
    const k = rng.range(0.012, 0.022) * rng.sign();
    B.ease(6, { curv: k }); B.straight(rng.int(8, 12), rng, { obs: 0.08 * G.d * P.obstacles, rate: 0.6, trail: 0.4 });
    B.ease(8, { curv: -k }); B.straight(rng.int(8, 12), rng, { obs: 0.08 * G.d * P.obstacles, rate: 0.6 });
    B.ease(6, { curv: 0 });
  },
  // rideable tunnel: drive through (safe corridor) or ride the roof (12 variants)
  tunnel(B, G, rng, P) {
    let v = Track._forceVariant || (P.tunnelVariant && TUNNEL_PLANS[P.tunnelVariant] ? P.tunnelVariant : null);
    Track._forceVariant = null;
    if (!TUNNEL_PLANS[v]) {
      // No-Jump: never a rooftop route that only a jump can finish (pass AM)
      const pool = TUNNEL_VARIANTS.filter((x) => TUNNEL_PLANS[x].tier <= G.d + 1e-3 && x !== G.lastVariant && !(P.forceNoJump && TUNNEL_PLANS[x].needsJump));
      v = rng.pick(pool.length ? pool : ['standard']);
    }
    G.variant = G.lastVariant = v;
    B.tunnelRun(rng, P, TUNNEL_PLANS[v].plan(G, rng, P));
  },
  opentunnel(B, G, rng, P) {
    const n = rng.int(14, 22);
    for (let k = 0; k < n; k++) {
      const s = B.spec({ tunnel: 2 });
      B.wander(rng, 0.8); B.std(s);
      if (k % 4 === 2) B.scatter(s, rng, 0.15 * G.d * P.obstacles);
      B.push(s);
    }
  },
  zigzag(B, G, rng) {
    // the whole (narrower) track shifts left and right; the corridor follows the offset
    const w = lerp(4.6, 3.4, G.d);
    B.ease(4, { W: w }, null, (s) => { B.steer(0, 1); B.std(s); });
    const legs = rng.int(3, 5), amp = rng.range(1.6, 2.6);
    let dir = rng.sign();
    for (let l = 0; l < legs; l++) {
      const target = dir * amp;
      let g = 0;
      while ((Math.abs(G.c - target) > 0.01 || Math.abs(G.cv) > 0.01) && g++ < 60) {
        const s = B.spec(); B.steer(target, 0.9); G.ox = G.c; B.std(s); B.push(s);
      }
      for (let k = 0; k < 2; k++) { const s = B.spec(); B.std(s); B.push(s); }
      dir = -dir;
    }
  },
  moving(B, G, rng, P) {
    // platforms over the void sliding sideways; each is lower than the last
    const [vmin] = Track.speedWindow(B.sStart);
    const g = PHYS.GRAV * P.gravity;
    const gapT = ROW / vmin, drop = 0.5 * g * gapT * gapT + 0.4;
    const plats = rng.int(4, 7);
    let h = 0;
    for (let p = 0; p < plats; p++) {
      const w = lerp(4.4, 3.4, G.d), amp = rng.range(0.5, 0.95) * (w - 2 * PHYS.CORR) / 2;
      const mf = rng.range(1.2, 2.0), mp = rng.range(0, TAU);
      const len = rng.int(3, 4);
      for (let k = 0; k < len; k++) {
        const s = B.spec(); B.steer(0, 1);
        B.tile(s, -w / 2, w / 2, h, h, 4, { mv: amp, mf, mp });
        B.push(s);
      }
      if (p < plats - 1) { const s = B.spec({ air: true }); B.steer(0, PHYS.AIR_STEER); B.push(s); h -= drop; }
    }
    for (let k = 0; k < 3; k++) { const s = B.spec(); B.std(s, h); B.push(s); }
    const n = Math.ceil(-h / 0.25);
    for (let k = 0; k < n; k++) { const s = B.spec(); const h0 = h + k * 0.25; B.std(s, h0); s.tiles[0].h1 = Math.min(0, h0 + 0.25); s.tiles[0].kind = 3; B.push(s); }
  },
  spinners(B, G, rng, P) {
    B.ease(3, { W: Math.max(G.W, 9.5) });
    const side = rng.sign();
    const edge = side * (G.W / 2 - PHYS.CORR - 0.25);
    const len = Math.abs(edge) - PHYS.CORR - PHYS.R - 0.45 - 0.25;
    const count = rng.int(3, 5);
    B.goto(edge);
    for (let c = 0; c < count; c++) {
      for (let k = 0; k < 5; k++) {
        const s = B.spec(); B.steer(edge, 1); B.std(s);
        if (k === 2) B.spinner(s, 0, len, rng.range(1.2, 2.2) * rng.sign(), rng.range(0, TAU));
        B.push(s);
      }
    }
  },
  elevated(B, G, rng, P) {
    // three lanes; raised blocks (walls you cannot climb) alternate between lanes
    B.ease(3, { W: Math.max(G.W, 7.2) });
    const lw = G.W / 3, groups = rng.int(4, 6);
    let lane = 1;
    for (let gI = 0; gI < groups; gI++) {
      const next = clamp(lane + rng.pick([-1, 1]), 0, 2);
      const cx = -G.W / 2 + lw * (lane + 0.5);
      for (let k = 0; k < 5; k++) {
        const s = B.spec(); B.steer(cx, 1);
        for (let L = 0; L < 3; L++) {
          const x0 = -G.W / 2 + L * lw, x1 = x0 + lw;
          const raised = L !== lane && L !== next && k >= 1 && k <= 3 && B.clearOf(x0, x1, 0.05);
          B.tile(s, x0, x1, raised ? 0.9 : 0, raised ? 0.9 : 0, raised ? 5 : 0);
        }
        B.push(s);
      }
      lane = next;
    }
  },
  boost(B, G, rng) {
    const n = rng.int(10, 14);
    for (let k = 0; k < n; k++) {
      const s = B.spec(); B.wander(rng, 0.6); B.std(s);
      if (k % 3 === 1) s.pads.push({ x0: G.c - 1.1, x1: G.c + 1.1, used: false });
      B.push(s);
    }
  },
  precision(B, G, rng, P) {
    B.straight(3, rng, { wander: false });
    B.jump(rng, P, { slope: 0.36, rampRows: 3, dh: -1, width: lerp(4, 3, G.d), maxFly: 52 });
  },
  spiral(B, G, rng, P) {
    const dir = rng.sign(), k = 0.045 * dir;
    B.ease(6, { curv: k, pitch: 0.26, bank: -0.22 * dir, W: Math.max(G.W, 7) });
    B.straight(rng.int(40, 64), rng, { obs: 0.05 * P.obstacles, rate: 0.5 });
    B.ease(6, { curv: 0, pitch: 0.14, bank: 0 });
  },
  collapse(B, G, rng) {
    const n = rng.int(12, 18);
    for (let k = 0; k < n; k++) { const s = B.spec(); B.wander(rng, 0.7); B.std(s, 0, 2); B.push(s); }
  },
  islands(B, G, rng, P) {
    const [vmin] = Track.speedWindow(B.sStart);
    const g = PHYS.GRAV * P.gravity;
    const t = ROW / vmin, drop = 0.5 * g * t * t + 0.45;
    let h = 0;
    const count = rng.int(4, 7);
    for (let i = 0; i < count; i++) {
      const w = rng.range(3.2, 5.6), len = rng.int(3, 5);
      const cx = clamp(G.c + rng.range(-0.8, 0.8), -1.5, 1.5);
      for (let k = 0; k < len; k++) {
        const s = B.spec(); B.steer(cx, 1);
        B.tile(s, cx - w / 2, cx + w / 2, h, h, 6);
        B.push(s);
      }
      if (i < count - 1) { const s = B.spec({ air: true }); B.steer(G.c, PHYS.AIR_STEER); B.push(s); h -= drop; }
    }
    // gentle return to datum height on full width track
    let guard = 0;
    while (Math.abs(G.c) > 0.02 && guard++ < 40) { const s = B.spec(); B.steer(0, 1); B.tile(s, Math.min(-G.W / 2, G.c - 1.3), Math.max(G.W / 2, G.c + 1.3), h, h); B.push(s); }
    const n = Math.ceil(-h / 0.25);
    for (let k = 0; k < n; k++) { const s = B.spec(); const h0 = h + k * 0.25; B.std(s, h0); s.tiles[0].h1 = Math.min(0, h0 + 0.25); s.tiles[0].kind = 3; B.push(s); }
  },
  shortcut(B, G, rng, P) {
    // a narrow, shard-lined branch (risky) next to a wide safe branch
    const side = rng.sign(), nw = 1.5, sw = 3.4, sep = 1.8;
    B.ease(4, { W: Math.max(G.W, nw + sw + sep) });
    const safeX = side * (sep / 2 + sw / 2), riskX = -side * (sep / 2 + nw / 2);
    const n = rng.int(14, 20);
    B.goto(safeX);
    for (let k = 0; k < n; k++) {
      const s = B.spec(); B.steer(safeX, 1);
      if (k < 2 || k > n - 3) B.std(s);
      else {
        B.tile(s, safeX - sw / 2, safeX + sw / 2);
        B.tile(s, riskX - nw / 2, riskX + nw / 2, 0, 0, 7);
        if (k % 2 === 0) s.shards.push({ x: riskX, h: 0.9, taken: false });
        if (k % 5 === 3) B.block(s, safeX + side * (sw / 2 - 0.45), 0.7, 1.3);
      }
      B.push(s);
    }
  },
  slalom(B, G, rng, P) {
    const n = rng.int(16, 24);
    let dir = rng.sign();
    for (let k = 0; k < n; k++) {
      const s = B.spec();
      if (k % 6 === 0) dir = -dir;
      B.steer(dir * (G.W / 2 - 1.6), 1);
      G.c = clamp(G.c, B.lo(), B.hi());
      B.std(s);
      if (k % 3 === 1) {
        // a gate of pillars on the far side of the corridor
        for (let x = -G.W / 2 + 0.6; x < G.W / 2 - 0.5; x += 1.3) B.pillar(s, x, 0.38, 2.4);
      }
      B.push(s);
    }
  },
  // ---------- added in 1.3 ----------
  stairs(B, G, rng, P) {
    let h = 0;
    const steps = rng.int(3, 6);
    for (let i = 0; i < steps; i++) {
      for (let k = 0, n = rng.int(3, 4); k < n; k++) { const s = B.spec(); B.wander(rng, 0.6); B.std(s, h); if (k === 1 && rng.chance(0.4)) s.shards.push({ x: G.c, h: h + 0.9, taken: false }); B.push(s); }
      h -= rng.range(0.5, 0.9);
    }
    for (let k = 0; k < 3; k++) { const s = B.spec(); B.std(s, h); B.push(s); }
    B.rise(h);
  },
  rollers(B, G, rng, P) {
    const Pn = rng.int(6, 8), A = rng.range(0.6, 1.0) * (0.8 + 0.4 * G.d);
    B.hills(Pn * rng.int(2, 4), A, Pn, rng);
  },
  esses(B, G, rng, P) {
    const legs = rng.int(3, 4); let dir = rng.sign();
    for (let l = 0; l < legs; l++) {
      const k = rng.range(0.028, 0.04) * dir;
      B.ease(4, { curv: k, bank: -0.12 * dir });
      B.straight(rng.int(4, 6), rng, { obs: 0.06 * G.d * P.obstacles, rate: 0.5 });
      dir = -dir;
    }
    B.ease(5, { curv: 0, bank: 0 });
  },
  funnel(B, G, rng, P) {
    B.ease(4, { W: G.W * 1.6 }, null, (s) => { B.steer(clamp(G.c, B.lo(), B.hi()), 1); B.std(s); B.scatter(s, rng, (0.15 + 0.2 * G.d) * P.obstacles); });
    B.straight(rng.int(4, 6), rng, { obs: (0.15 + 0.2 * G.d) * P.obstacles, rate: 0.6 });
    const w = lerp(3.4, 2.4, G.d);
    B.goto(0);
    B.ease(8, { W: w, ox: 0 }, null, (s) => { B.steer(0, 1); B.std(s); });
    for (let k = rng.int(4, 8); k > 0; k--) { const s = B.spec(); B.steer(0, 1); B.std(s); B.push(s); }
  },
  hurdles(B, G, rng, P) {
    // low blocks across the track off the corridor: weave through, or hop them for the hurdle bonus
    B.ease(3, { W: Math.max(G.W, 8) });
    const n = rng.int(14, 20);
    for (let k = 0; k < n; k++) {
      const s = B.spec(); B.wander(rng, 0.7); B.std(s);
      if (k % 3 === 2) for (let x = -G.W / 2 + 0.7; x < G.W / 2 - 0.6; x += 1.25) if (rng.chance(0.75)) B.block(s, x, 1.0, 0.45, 0.5);
      B.push(s);
    }
  },
  pillars(B, G, rng, P) {
    B.ease(3, { W: Math.max(G.W * 1.5, 9) });
    const n = rng.int(16, 24), dens = (0.5 + 0.4 * G.d) * Math.min(1.5, P.obstacles);
    for (let k = 0; k < n; k++) {
      const s = B.spec(); B.wander(rng, 0.6); B.std(s);
      if (k % 2 === 1) for (let j = 0, m = rng.int(1, 3); j < m; j++) if (rng.chance(dens)) B.pillar(s, rng.range(-G.W / 2 + 0.6, G.W / 2 - 0.6), rng.range(0.35, 0.55), rng.range(2.2, 3.4));
      B.push(s);
    }
  },
  cliff(B, G, rng, P) {
    // the track simply drops: no gap, the lower level starts right at the lip, so any speed is safe
    B.straight(3, rng, { wander: false });
    const dh = rng.range(1.8, 3.2) * (0.8 + 0.4 * G.d);
    const [, vmax] = Track.speedWindow(B.sStart);
    const fly = vmax * Math.sqrt(2 * dh / (PHYS.GRAV * P.gravity));
    const n = Math.ceil(fly / ROW) + 4;
    for (let k = 0; k < n; k++) { const s = B.spec({ air: k < 2 }); B.std(s, -dh); B.push(s); }
    B.rise(-dh);
  },
  terrace(B, G, rng, P) {
    // two lanes side by side: the corridor stays low; the other lane ramps up to a raised terrace with shards
    const lw = 3.4, side = rng.sign();
    B.ease(3, { W: Math.max(G.W, 2 * lw) });
    const lowX = side * lw / 2, hiX = -side * lw / 2, H = rng.range(0.9, 1.4);
    B.goto(lowX);
    const nUp = Math.ceil(H / 0.5), n = rng.int(10, 16);
    for (let k = 0; k < nUp + n + nUp; k++) {
      const s = B.spec(); B.steer(lowX, 1);
      const up = k < nUp, down = k >= nUp + n;
      const h0 = up ? H * k / nUp : down ? H * (1 - (k - nUp - n) / nUp) : H, h1 = up ? H * (k + 1) / nUp : down ? H * (1 - (k + 1 - nUp - n) / nUp) : H;
      B.tile(s, lowX - lw / 2, lowX + lw / 2);
      B.tile(s, hiX - lw / 2, hiX + lw / 2, h0, h1, up || down ? 3 : 0);
      if (!up && !down && k % 2 === 0) s.shards.push({ x: hiX, h: H + 0.9, taken: false });
      B.push(s);
    }
  },
  launchpad(B, G, rng, P) {
    for (let k = 0; k < 4; k++) { const s = B.spec(); B.steer(G.c, 1); B.std(s); if (k % 2 === 0) s.pads.push({ x0: G.c - 1.1, x1: G.c + 1.1, used: false }); B.push(s); }
    B.jump(rng, P, { slope: 0.32, rampRows: 2, gapMax: 4 });
  },
  rampchain(B, G, rng, P) {
    B.straight(2, rng, { wander: false });
    const hops = rng.int(2, 3);
    for (let i = 0; i < hops; i++) B.jump(rng, P, { slope: 0.28, rampRows: 2, gap: G.d > 0.3, gapMax: 2 });
  },
  ribbon(B, G, rng, P) {
    const w = lerp(3.4, 2.6, G.d), k = rng.range(0.018, 0.028) * rng.sign();
    B.ease(5, { W: w, ox: 0 }, null, (s) => { B.steer(0, 1); B.std(s); });
    B.ease(5, { curv: k }, null, (s) => { B.steer(0, 1); B.std(s); });
    for (let j = rng.int(8, 14); j > 0; j--) { const s = B.spec(); B.steer(0, 1); B.std(s); B.push(s); }
    B.ease(5, { curv: 0 }, null, (s) => { B.steer(0, 1); B.std(s); });
  },
  shutters(B, G, rng, P) {
    // blocks sliding across the track; the corridor keeps to one edge, then crosses to the other
    B.ease(3, { W: Math.max(G.W, 9) });
    let side = rng.sign();
    for (let half = 0; half < 2; half++) {
      const edge = side * (G.W / 2 - PHYS.CORR - 0.25);
      B.goto(edge);
      for (let k = 0; k < rng.int(10, 14); k++) {
        const s = B.spec(); B.steer(edge, 1); B.std(s);
        if (k % 3 === 1) {
          const room = G.W - 2 * (PHYS.CORR + PHYS.R + 0.45) - 0.5, w = 1.2, amp = Math.max(0.3, (room - w) / 2 - 0.2);
          B.slider(s, -side * (room / 2 - 0.1) + side * 0.0 - side * 0.2, amp, w, rng.range(1.2, 2.0), rng.range(0, TAU));
        }
        B.push(s);
      }
      side = -side;
    }
  },
  rollbridge(B, G, rng, P) {
    const w = lerp(3.6, 2.8, G.d);
    B.ease(5, { W: w, ox: 0 }, null, (s) => { B.steer(0, 1); B.std(s); });
    const Pn = rng.int(7, 9);
    B.hills(Pn * rng.int(2, 3), rng.range(0.5, 0.8), Pn, rng, w);
  },
  broken(B, G, rng, P) {
    // a narrow bridge broken into sections; each is a little lower, so rolling across the breaks is safe
    const [vmin] = Track.speedWindow(B.sStart);
    const g = PHYS.GRAV * P.gravity, t = ROW / vmin, drop = 0.5 * g * t * t + 0.45;
    const w = lerp(3.4, 2.8, G.d);
    B.ease(5, { W: w, ox: 0 }, null, (s) => { B.steer(0, 1); B.std(s); });
    let h = 0;
    const parts = rng.int(3, 5);
    for (let i = 0; i < parts; i++) {
      for (let k = 0, n = rng.int(3, 5); k < n; k++) { const s = B.spec(); B.steer(0, 1); B.tile(s, -w / 2, w / 2, h, h); B.push(s); }
      if (i < parts - 1) { const s = B.spec({ air: true }); B.steer(0, PHYS.AIR_STEER); B.push(s); h -= drop; }
    }
    B.ease(4, { W: G.Wbase }, null, (s) => { B.steer(0, 1); B.std(s, h); });
    B.rise(h);
  },

};
