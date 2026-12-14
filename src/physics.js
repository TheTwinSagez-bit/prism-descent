// physics.js — fixed-timestep sphere simulation in track space (pure logic, Node-testable).
'use strict';
const SIM_DT = 1 / 120;

const Physics = {
  create(P, s0 = 4) {
    return {
      s: s0, x: 0, h: 0, vs: P.v0, vx: 0, vh: 0, grounded: true, airT: 0, coyote: 0, t: 0,
      alive: true, cause: '', boostT: 0, spin: 0, spinAxis: 0, tile: null, row: null, invuln: 0,
      lastSafe: { s: s0, x: 0, vs: P.v0, h: 0 }, safeT: 0, maxSpeed: P.v0, steer: 0, landImpact: 0,
      deathS: 0, deathX: 0, deathH: 0, hitObs: null, ghost: false,
    };
  },
  // One fixed step. P = track params, opts: {lethal, invincible, sens}. ev = event sink (array).
  step(st, steerIn, dt, P, opts, ev) {
    if (!st.alive) return;
    st.t += dt;
    // collapsing platforms fall once triggered (after the sphere has rolled on)
    const ic = Math.floor(st.s / ROW);
    for (let i = ic - 3; i <= ic + 1; i++) {
      const rr = Track.row(i); if (!rr) continue;
      for (const tl of rr.tiles) if (tl.trig >= 0) { const q = Math.max(0, st.t - tl.trig - 0.3); tl.fall = q * q * 14; }
    }
    const sub = Math.max(1, Math.ceil(st.vs * dt / 0.3));
    const h = dt / sub;
    for (let i = 0; i < sub && st.alive; i++) Physics._sub(st, steerIn, h, P, opts, ev);
  },
  _sub(st, steerIn, dt, P, opts, ev) {
    const row = Track.rowAt(st.s);
    const pitch = row ? row.pitch : 0.14, g = PHYS.GRAV * P.gravity * Math.cos(pitch);
    // ---- speed (gravity-driven, capped smoothly by vmax) ----
    if (P.fixedSpeed) st.vs += (P.v0 - st.vs) * Math.min(1, dt * 2);
    else {
      const slopeA = PHYS.GRAV * P.gravity * Math.sin(pitch) * 0.16 * (st.grounded ? 1 : 0.6);
      const k = 1 - (st.vs / P.vmax) ** 2;
      st.vs += (PHYS.ACC * P.accel + slopeA) * Math.max(-0.5, k) * dt;
      if (st.vs > P.vmax) st.vs -= (st.vs - P.vmax) * 0.5 * dt;
    }
    if (st.boostT > 0) st.boostT -= dt;
    st.vs = Math.max(4, st.vs);
    if (st.vs > st.maxSpeed) st.maxSpeed = st.vs;
    // ---- lateral control (momentum based) ----
    const steer = clamp(steerIn, -1, 1);
    st.steer = steer;
    const vxMax = 6 + 0.42 * st.vs;
    const sens = opts.sens || 1;
    const resp = (8 + 0.1 * st.vs) * (st.grounded ? 1 : PHYS.AIR_STEER) * (0.75 + 0.25 * sens);
    st.vx += (steer * vxMax - st.vx) * Math.min(1, resp * dt);
    if (st.grounded && row) {
      // curves push outward; banking pushes toward the low side
      st.vx += Physics.sideForce(row, st.vs) * dt;
      if (st.tile && st.tile.mv) st.x += Track.tileVel(st.tile, st.t) * 0.5 * dt;
    }
    st.x += st.vx * dt;
    const sPrev = st.s;
    st.s += st.vs * dt;
    st.spin += st.vs * dt / PHYS.R;
    // ---- walls (enclosed tunnels) ----
    const r = Track.rowAt(st.s);
    st.row = r;
    if (r && r.walls) {
      const lo = r.walls[0] + PHYS.R, hi = r.walls[1] - PHYS.R;
      if (st.x < lo) { st.x = lo; if (st.vx < 0) { if (st.vx < -6) ev.push(['bump', -st.vx]); st.vx = -st.vx * 0.35; } }
      if (st.x > hi) { st.x = hi; if (st.vx > 0) { if (st.vx > 6) ev.push(['bump', st.vx]); st.vx = -st.vx * 0.35; } }
    }
    // ---- surface ----
    const tile = r ? Track.surface(st.s, st.x, st.t, r) : null;
    const surfH = Track._h;
    if (st.grounded) {
      if (tile && surfH > st.h + PHYS.STEP) return Physics._hitWall(st, opts, ev, 'wall');
      if (tile && st.h - surfH < 0.15) {
        const newVh = (surfH - st.h) / dt;
        st.vh = clamp(newVh, -30, 40);
        st.h = surfH; st.tile = tile; st.coyote = 0.08;
        if (tile.kind === 2 && tile.trig < 0) tile.trig = st.t;
      } else {
        // left the surface: edge, step down, or ramp lip
        st.grounded = false; st.airT = 0; st.tile = null;
        if (st.vh < 0) st.vh = 0;
        if (st.vh > 3) ev.push(['launch', st.vh]);
      }
    } else {
      st.vh -= g * dt;
      const hPrev = st.h;
      st.h += st.vh * dt;
      st.airT += dt;
      if (tile && st.h <= surfH) {
        if (hPrev >= surfH - 0.3 - Math.abs(st.vh) * dt) {
          const impact = -st.vh;
          st.h = surfH; st.vh = 0; st.grounded = true; st.tile = tile;
          st.landImpact = impact;
          ev.push(['land', st.airT, impact, tile, st.x]);
          st.airT = 0;
        } else if (st.h + 2 * PHYS.R > surfH - PHYS.THICK) {
          return Physics._hitWall(st, opts, ev, 'wall');
        }
      }
      if (st.h < -16) return Physics._fall(st, opts, ev);
    }
    // ---- pads, shards, obstacles, near misses ----
    if (r) {
      if (st.grounded) for (const p of r.pads) if (!p.used && st.x >= p.x0 && st.x <= p.x1) { p.used = true; st.vs = Math.min(st.vs + 9, P.vmax * 1.3); st.boostT = 1.2; ev.push(['boost']); }
      for (const sh of r.shards) if (!sh.taken && Math.abs(st.x - sh.x) < 0.95 && Math.abs(st.h + PHYS.R - sh.h) < 1.2) { sh.taken = true; ev.push(['shard']); }
    }
    if (st.invuln > 0) st.invuln -= dt;
    const i0 = Math.floor(st.s / ROW);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const rr = Track.row(i);
      if (!rr || !rr.obs.length) continue;
      for (const o of rr.obs) {
        const os = rr.s0 + o.so;
        const d = Physics._obsDist(o, os, st);
        if (d < 0) {
          if (o.hit || st.invuln > 0 || opts.invincible) continue;
          o.hit = true;
          if (opts.lethal === false) { // Zen: bounce, no death
            st.vs = Math.max(P.v0 * 0.5, st.vs * 0.7); st.vx = -st.vx * 0.5 + (st.x > Physics._obsX(o, st.t) ? 5 : -5);
            st.invuln = 0.6; ev.push(['bump', 10]);
            continue;
          }
          st.hitObs = o;
          return Physics._die(st, ev, 'crash');
        }
        // near-miss bookkeeping: closest approach while alongside
        if (Math.abs(st.s - os) < o.d / 2 + 1) { if (o.md == null || d < o.md) o.md = d; }
        else if (st.s > os + o.d / 2 + 1 && o.md != null && !o.nm && !o.hit) {
          o.nm = true;
          if (o.md < 0.55) ev.push(['nearmiss', o.md]);
        }
      }
    }
    // ---- remember safe spots (Zen recovery) ----
    st.safeT -= dt;
    if (st.grounded && st.tile && st.tile.kind !== 2 && !st.tile.mv && st.safeT <= 0 && r && st.x >= r.safe0 - 0.3 && st.x <= r.safe1 + 0.3) {
      st.safeT = 0.4; st.lastSafe.s = st.s; st.lastSafe.x = st.x; st.lastSafe.vs = st.vs; st.lastSafe.h = st.h;
    }
    if (sPrev === st.s) st.s += 1e-6;
  },
  // lateral push in curves (outward) and on banks (downhill), bounded so it never overpowers steering
  sideForce(row, vs) { return clamp(-row.curv * vs * vs * 0.3, -14, 14) - PHYS.GRAV * Math.sin(row.bank0) * 0.6; },
  _obsX(o, t) { return o.type === 'slider' ? o.x + o.amp * Math.sin(t * o.freq + o.ph) : o.x; },
  // signed-ish distance (negative = overlapping) between sphere and obstacle, horizontal plane + height check
  _obsDist(o, os, st) {
    const R = PHYS.R * 0.88;
    const cy = st.h + PHYS.R;
    if (cy - R > o.hb + o.ht || cy + R < o.hb) return 9;
    const t = st.t;
    if (o.type === 'pillar') return Math.hypot(st.x - o.x, st.s - os) - o.r - R;
    if (o.type === 'spinner') {
      const a = t * o.freq + o.ph, dx = Math.cos(a), ds = Math.sin(a);
      const px = st.x - o.x, ps = st.s - os;
      const proj = clamp(px * dx + ps * ds, -o.len, o.len);
      return Math.hypot(px - proj * dx, ps - proj * ds) - o.th / 2 - R;
    }
    const ox = Physics._obsX(o, t);
    const dx = Math.max(Math.abs(st.x - ox) - o.w / 2, 0), dz = Math.max(Math.abs(st.s - os) - o.d / 2, 0);
    return Math.hypot(dx, dz) - R;
  },
  _hitWall(st, opts, ev, cause) {
    if (opts.invincible || opts.lethal === false) {
      // ghost through: put the sphere on top so play continues
      st.h = Track._h; st.vh = 0; st.grounded = true; if (opts.lethal === false) { st.vs *= 0.8; ev.push(['bump', 8]); }
      return;
    }
    return Physics._die(st, ev, cause);
  },
  _fall(st, opts, ev) {
    if (opts.lethal === false || opts.invincible) { ev.push(['recover']); Physics.recover(st); return; }
    return Physics._die(st, ev, 'fall');
  },
  _die(st, ev, cause) {
    st.alive = false; st.cause = cause; st.deathS = st.s; st.deathX = st.x; st.deathH = st.h;
    ev.push(['die', cause]);
  },
  recover(st) {
    const L = st.lastSafe;
    // place the sphere back on the corridor a little behind its last safe spot
    let r = Track.rowAt(L.s);
    st.s = L.s; st.x = r ? (r.safe0 + r.safe1) / 2 : L.x; st.h = L.h + 0.6; st.vh = 0; st.vx = 0; st.grounded = false;
    st.vs = Math.max(L.vs * 0.85, 8); st.invuln = 1.2; st.alive = true;
  },
};

// Autopilot: follows the safe corridor. Used by the menu background, Zen demo and tests.
const Bot = {
  // corridor centre at distance s (linear between rows)
  corr(s) {
    const r = Track.rowAt(s); if (!r) return null;
    const n = Track.row(r.i + 1);
    const c0 = (r.safe0 + r.safe1) / 2, c1 = n ? (n.safe0 + n.safe1) / 2 : c0;
    return lerp(c0, c1, (s - r.s0) / ROW);
  },
  steer(st, P) {
    const v = st.vs;
    const lag = 1 / (8 + 0.1 * v); // the sphere's lateral response time
    const cNear = Bot.corr(st.s + v * lag + 0.3), cA = Bot.corr(st.s + v * lag), cB = Bot.corr(st.s + v * (lag + 0.12) + 1);
    if (cNear == null || cA == null || cB == null) return 0;
    const slope = (cB - cA) / (v * 0.12 + 1); // lateral units per unit travelled
    const row = Track.rowAt(st.s);
    const F = st.grounded && row ? Physics.sideForce(row, v) : 0;
    const desired = slope * v + (cNear - st.x) * 7 - F * lag;
    const vxMax = 6 + 0.42 * v;
    return clamp((desired + (desired - st.vx) * 0.3) / vxMax, -1, 1);
  },
};
