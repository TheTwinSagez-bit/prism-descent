// track.js — endless, seeded, procedural track. Pure logic (no THREE), so tests can run it in Node.
//
// Coordinates ("track space"): s = distance along the track, x = lateral (+ right), h = height
// above the track datum. The datum descends and bends through the world (pitch / yaw / bank per
// row); render.js maps track space to world space. Every row carries a *safe corridor*
// [safe0, safe1] for the sphere's centre that is guaranteed to be supported, free of obstacles
// (including the full sweep of moving ones) and to shift laterally no faster than the sphere can steer.
'use strict';
const ROW = 2; // length of one row of track (world units)
const PHYS = {
  R: 0.5, // collision radius of the sphere. Cosmetics never change it.
  GRAV: 38, // gravity (u/s²)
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

// ---------- segment catalogue ----------
// tier: difficulty (0..1) from which the segment may appear. kind scales its weight by mode settings.
const SEGMENTS = [
  { id: 'straight', name: 'Straightaway', tier: 0, w: 1.2, kind: 'basic' },
  { id: 'gentle', name: 'Gentle decline', tier: 0, w: 0.8, kind: 'basic' },
  { id: 'steep', name: 'Steep decline', tier: 0.08, w: 0.8, kind: 'basic' },
  { id: 'bridge', name: 'Narrow bridge', tier: 0.12, w: 0.9, kind: 'basic' },
  { id: 'wide', name: 'Wide platform', tier: 0.05, w: 0.9, kind: 'obstacle' },
  { id: 'ramp', name: 'Launch ramp', tier: 0.04, w: 0.9, kind: 'jump' },
  { id: 'bigjump', name: 'Large jump', tier: 0.22, w: 0.7, kind: 'jump' },
  { id: 'split', name: 'Split pathways', tier: 0.18, w: 0.7, kind: 'obstacle' },
  { id: 'converge', name: 'Converging pathways', tier: 0.15, w: 0.6, kind: 'basic' },
  { id: 'bankL', name: 'Left-banked turn', tier: 0.06, w: 0.6, kind: 'basic' },
  { id: 'bankR', name: 'Right-banked turn', tier: 0.06, w: 0.6, kind: 'basic' },
  { id: 'curve', name: 'Curved track', tier: 0.03, w: 0.8, kind: 'basic' },
  { id: 'tunnel', name: 'Enclosed tunnel', tier: 0.1, w: 0.6, kind: 'obstacle' },
  { id: 'opentunnel', name: 'Open tunnel', tier: 0.08, w: 0.6, kind: 'basic' },
  { id: 'zigzag', name: 'Zigzag path', tier: 0.2, w: 0.7, kind: 'basic' },
  { id: 'moving', name: 'Moving platforms', tier: 0.3, w: 0.6, kind: 'moving' },
  { id: 'spinners', name: 'Rotating obstacle corridor', tier: 0.35, w: 0.6, kind: 'moving' },
  { id: 'elevated', name: 'Alternating elevated platforms', tier: 0.25, w: 0.6, kind: 'obstacle' },
  { id: 'boost', name: 'Speed boost section', tier: 0.1, w: 0.6, kind: 'basic' },
  { id: 'precision', name: 'Precision landing', tier: 0.4, w: 0.5, kind: 'jump' },
  { id: 'spiral', name: 'Spiral descent', tier: 0.45, w: 0.4, kind: 'basic' },
  { id: 'collapse', name: 'Collapsing platforms', tier: 0.28, w: 0.6, kind: 'basic' },
  { id: 'islands', name: 'Floating islands', tier: 0.32, w: 0.6, kind: 'jump' },
  { id: 'shortcut', name: 'Risk-reward shortcut', tier: 0.2, w: 0.6, kind: 'obstacle' },
  { id: 'slalom', name: 'Obstacle slalom', tier: 0.15, w: 0.8, kind: 'obstacle' },
];
const SEG_BY_ID = Object.fromEntries(SEGMENTS.map((s) => [s.id, s]));

// Default generation parameters (modes override). v0/vmax in u/s.
const TRACK_DEFAULTS = {
  v0: 24, vmax: 72, accel: 1, gravity: 1, width: 1, obstacles: 1, jumps: 1, moving: 1,
  rampDist: 4200, d0: 0, segments: null, fixedSpeed: false, lethal: true,
};

function flightDist(v, vh, dh, g) { // horizontal distance of a jump launched at v (along) / vh (up), landing dh higher
  const disc = vh * vh - 2 * g * dh;
  if (disc < 0) return 0;
  return v * (vh + Math.sqrt(disc)) / g;
}

const Track = {
  rows: [], base: 0, P: null, seed: '', G: null, queue: [], cursor: null, gen: 0,
  reset(seed, params) {
    Track.seed = String(seed);
    Track.P = Object.assign({}, TRACK_DEFAULTS, params || {});
    Track.rows = []; Track.base = 0; Track.queue = []; Track.gen++;
    Track.cursor = { i: 0, x: 0, y: 0, z: 0, yaw: 0 };
    const P = Track.P;
    Track.G = {
      rng: RNG(hashStr('track|' + Track.seed)), c: 0, cv: 0, ct: 0, ox: 0, W: 9, pitch: 0.14, curv: 0, bank: 0,
      last: [], segCount: 0, d: P.d0, segIdx: 0,
    };
    Track.counts = {};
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
  speedWindow(s) {
    const P = Track.P;
    if (P.fixedSpeed) return [P.v0 * 0.97, P.v0 * 1.03 + 0.5];
    const a = PHYS.ACC * Math.max(0.05, P.accel) * 0.8;
    const v = Math.min(P.vmax, Math.sqrt(P.v0 * P.v0 + 2 * a * s));
    return [Math.max(P.v0 * 0.95, v * 0.72), Math.min(P.vmax * 1.32, v * 1.25 + 8)];
  },
  _genRow() {
    if (!Track.queue.length) Track._genSegment();
    const spec = Track.queue.shift();
    const c = Track.cursor;
    const r = {
      i: c.i, s0: c.i * ROW, x: c.x, y: c.y, z: c.z, yaw: c.yaw,
      pitch: spec.pitch, curv: spec.curv, bank0: spec.bank0, bank1: spec.bank1,
      tiles: spec.tiles, obs: spec.obs, pads: spec.pads, shards: spec.shards,
      tunnel: spec.tunnel, walls: spec.walls, safe0: spec.safe0, safe1: spec.safe1,
      gap: spec.tiles.length === 0, seg: spec.seg, segIdx: spec.segIdx, air: !!spec.air, gen: Track.gen,
    };
    // advance the centre line: chord using the mid-row heading
    const ym = c.yaw + spec.curv * ROW / 2, cp = Math.cos(spec.pitch);
    c.x += Math.sin(ym) * cp * ROW; c.y -= Math.sin(spec.pitch) * ROW; c.z -= Math.cos(ym) * cp * ROW;
    c.yaw += spec.curv * ROW; c.i++;
    Track.rows.push(r);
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
  surface(s, x, time, row) {
    const r = row || Track.rowAt(s);
    if (!r) return null;
    const f = (s - r.s0) / ROW;
    for (let k = 0; k < r.tiles.length; k++) {
      const tl = r.tiles[k];
      if (tl.fall > 0.4) continue;
      const off = tl.mv ? Track.tileX(tl, time) : 0;
      if (x >= tl.x0 + off && x <= tl.x1 + off) { Track._h = tl.h0 + (tl.h1 - tl.h0) * f - (tl.fall || 0); return tl; }
    }
    return null;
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
      let tot = 0; const ws = pool.map((sg) => { const w = sg.w * (mul[sg.kind] ?? 1); tot += w; return w; });
      seg = SEG_BY_ID.straight;
      if (tot > 0) { let q = rng.next() * tot; for (let i = 0; i < pool.length; i++) { q -= ws[i]; if (q <= 0) { seg = pool[i]; break; } } }
      else if (allow && allow.length) seg = SEG_BY_ID[allow[0]] || seg;
    }
    G.last.push(seg.id); if (G.last.length > (P.segments && P.segments.length ? 0 : 2)) G.last.shift();
    G.segCount++; G.segIdx++;
    Track.counts[seg.id] = (Track.counts[seg.id] || 0) + 1;
    const B = Builder(G, seg.id, sNow);
    GEN[seg.id](B, G, rng, P);
    B.settle(); // return to a centred, standard state
    B.finalize();
    Track.queue.push(...B.out);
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
      for (const o of r.obs) {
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
    const iv = r.tiles.filter((t) => Math.abs(t.h0 - h) < 0.02 || (t.x0 + (t.mv || 0) <= c && t.x1 - (t.mv || 0) >= c))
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
    for (const t of r.tiles) if (t.x0 + (t.mv || 0) <= c && t.x1 - (t.mv || 0) >= c) best = Math.max(best, t.h0 + (t.h1 - t.h0) * f);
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
        tunnel: 0, walls: null, safe0: G.c - hw, safe1: G.c + hw, seg: segId, segIdx: G.segIdx, air: false,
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
      for (let k = 0; k < n; k++) {
        const s = B.spec();
        if (opts.wander !== false) B.wander(rng, opts.rate || 0.8);
        B.std(s, 0, opts.kind || 0);
        if (opts.obs) B.scatter(s, rng, opts.obs);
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
      B.goto(0);
      G.c = 0; G.ct = 0; G.cv = 0;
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
        r.obs = r.obs.filter((o) => {
          const reach = o.type === 'spinner' ? o.len + o.th / 2 : o.type === 'pillar' ? o.r : o.w / 2 + (o.amp || 0);
          return o.x + reach < lo - m || o.x - reach > hi + m;
        });
        for (const t of r.tiles) if (t.kind === 5 && !(t.x1 < lo - m || t.x0 > hi + m)) { t.h0 = t.h1 = 0; t.kind = 0; }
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
      const dMin = flightDist(vmin, vmin * m, dh - top, g), dMax = flightDist(vmax, vmax * m, dh - top, g);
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
      // landing (lower by dh)
      for (let k = 0; k < landRows; k++) {
        const s = B.spec({ air: k < 2 });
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
  };
  return B;
}

// ---------- the 25 segment generators ----------
const GEN = {
  straight(B, G, rng, P) { B.straight(rng.int(10, 16), rng, { obs: G.segCount < 2 ? 0 : 0.1 * G.d * P.obstacles }); },
  gentle(B, G, rng, P) { B.ease(4, { pitch: 0.07 }); B.straight(rng.int(10, 16), rng, { obs: 0.12 * G.d * P.obstacles }); },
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
    B.ease(6, { curv: k }); B.straight(rng.int(8, 12), rng, { obs: 0.08 * G.d * P.obstacles, rate: 0.6 });
    B.ease(8, { curv: -k }); B.straight(rng.int(8, 12), rng, { obs: 0.08 * G.d * P.obstacles, rate: 0.6 });
    B.ease(6, { curv: 0 });
  },
  tunnel(B, G, rng, P) {
    const n = rng.int(16, 26);
    const curv = rng.chance(0.5) ? rng.range(0.006, 0.014) * rng.sign() : 0;
    B.ease(4, { curv, W: Math.min(G.W, 7.5) });
    for (let k = 0; k < n; k++) {
      const s = B.spec({ tunnel: 1 });
      s.walls = [G.ox - G.W / 2, G.ox + G.W / 2];
      B.wander(rng, 0.7); B.std(s);
      if (k > 2 && k < n - 2 && k % 2 === 0) B.scatter(s, rng, (0.15 + 0.25 * G.d) * P.obstacles);
      B.push(s);
    }
    B.ease(4, { curv: 0 });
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
};
