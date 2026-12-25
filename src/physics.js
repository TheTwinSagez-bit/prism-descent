// physics.js — fixed-timestep sphere simulation in track space (pure logic, Node-testable).
'use strict';
const SIM_DT = 1 / 120;

const Physics = {
  create(P, s0 = 4) {
    return {
      s: s0, x: 0, h: 0, vs: P.v0, vx: 0, vh: 0, grounded: true, airT: 0, coyote: 0, t: 0,
      alive: true, cause: '', boostT: 0, spin: 0, spinAxis: 0, tile: null, row: null, invuln: 0,
      lastSafe: { s: s0, x: 0, vs: P.v0, h: 0 }, safeT: 0, maxSpeed: P.v0, steer: 0, landImpact: 0,
      deathS: 0, deathX: 0, deathH: 0, hitObs: null, hitOs: null, flight: 0, ghost: false,
      jumpBuf: 0, manualAir: false, overGap: false, launched: false, fromRoof: false, takeH: 0, takeX: 0, gx: 0, gh: 0, recovered: false,
      drop: false, dropping: false, boostAdd: 0, // drop = fast-fall control held (set by the caller each frame)
    };
  },
  // Ask for a manual jump: buffered for PHYS.JUMP_BUF seconds, so a press just before landing still counts.
  requestJump(st) { st.jumpBuf = PHYS.JUMP_BUF; },
  // vertical launch speed for a jump that peaks jumpH above the take-off surface
  jumpSpeed(P) { return Math.sqrt(2 * PHYS.GRAV * P.gravity * Math.max(0.3, P.jumpH)); },
  // collapsing platforms fall once triggered (after the sphere has rolled on), at clock time t: the physics clock in play,
  // the render clock after death (they keep falling behind the crash and results; pass AP)
  collapse(st, t) {
    const ic = Math.floor(st.s / ROW);
    for (let i = ic - 10; i <= ic + 1; i++) { // 20 m back: they keep falling while the camera can still see them (pass AB)
      const rr = Track.row(i); if (!rr) continue;
      for (const tl of rr.tiles) if (tl.trig >= 0) { const q = Math.max(0, t - tl.trig - 0.3); tl.fall = q * q * 14; }
    }
  },
  // One fixed step. P = track params, opts: {lethal, invincible, sens}. ev = event sink (array).
  // absolute touch steering: the steering input that takes the sphere to lateral position xt and holds it there, through
  // the normal momentum steering (no teleporting; curves, banks, collisions and edges all still apply). Evaluated every
  // physics step, so it behaves the same at any frame rate. gain = Touch sensitivity (0.3 to 2.5).
  aimSteer(st, P, xt, gain = 1, sens = 1) {
    const v = st.vs, lag = 1 / (8 + 0.1 * v), row = Track.rowAt(st.s);
    const F = st.grounded && row ? Physics.sideForce(row, v) : 0;
    // the gain follows the sphere's real lateral response (air control, steering sensitivity), so the loop keeps the
    // same damping in the air and at any sensitivity instead of overshooting the finger (pass BI)
    const rk = (st.grounded ? 1 : PHYS.AIR_STEER) * (0.75 + 0.25 * (sens || 1));
    // in the air the gain drops only with the square root of the weaker control, so a retarget during a hop is mostly done by
    // the landing (×0.35 left a zigzag hop at 73 %, pass BO); the extra air damping below keeps it from overshooting
    const K = 6 * Math.sqrt(clamp(gain || 1, 0.3, 2.5)) * Math.sqrt(Math.min(1, rk));
    const desired = (xt - st.x) * K - F * lag, vxMax = 6 + 0.42 * v;
    // velocity feedback damps the loop: ×1.5 from touch sensitivity 1 up (edge-to-edge moves overshot by up to 14 % with
    // ×0.3, pass BM); low sensitivities are already well damped and keep ×0.3, which crosses the gaps between split lanes
    // briskly instead of creeping over them (pass BN)
    const c = 0.3 + 1.2 * clamp(((gain || 1) - 0.75) / 0.25, 0, 1) + (st.grounded ? 0 : 1);
    return clamp((desired + (desired - st.vx) * c) / vxMax, -1, 1);
  },
  step(st, steerIn, dt, P, opts, ev) {
    if (!st.alive) return;
    st.t += dt;
    Physics.collapse(st, st.t);
    const sub = Math.max(1, Math.ceil(st.vs * dt / 0.3));
    const h = dt / sub;
    for (let i = 0; i < sub && st.alive; i++) Physics._sub(st, steerIn, h, P, opts, ev);
  },
  _sub(st, steerIn, dt, P, opts, ev) {
    // ---- manual jump: grounded or within coyote time, one jump per take-off, buffered presses ----
    if (st.jumpBuf > 0) {
      if (P.jump !== false && (st.grounded || st.coyote > 0)) {
        const vj = Physics.jumpSpeed(P);
        st.vh = (st.grounded ? st.vh : Math.max(st.vh, 0)) + vj;
        // remember the take-off surface before clearing it (roof-to-roof jumps vs. jumping up onto a roof)
        // a coyote jump takes off from the last supported spot, not from the air past the edge
        st.fromRoof = st.grounded ? !!(st.tile && st.tile.roof) : st.fromRoof; st.takeH = st.grounded ? st.h : st.gh; st.takeX = st.grounded ? st.x : st.gx;
        st.grounded = false; st.tile = null; st.airT = 0; st.coyote = 0; st.jumpBuf = 0; st.flight++;
        st.manualAir = true; st.overGap = false; st.launched = false;
        ev.push(['jump', vj]);
      } else st.jumpBuf -= dt;
    }
    if (!st.grounded && st.coyote > 0) st.coyote -= dt;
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
    // boost pads add their speed over ~0.3 s (a surge, not a one-step jolt), never above 1.3 × vmax
    if (st.boostAdd > 0) { const dv = Math.min(st.boostAdd, 30 * dt); st.boostAdd -= dv; if (st.vs < P.vmax * 1.3) st.vs = Math.min(st.vs + dv, P.vmax * 1.3); }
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
    // ---- tunnel walls (only below the roof: on top you can roll off the sides) ----
    const r = Track.rowAt(st.s);
    st.row = r;
    if (r && r.tubes) Physics._walls(st, r, ev);
    // ---- surfaces: they can stack (tunnel floor, interior deck, roof) ----
    const D = 2 * PHYS.R;
    let tile, surfH;
    if (st.grounded) {
      if (r && Track.blocker(st.s, st.x, st.t, r, st.h + PHYS.STEP, st.h + 0.02, st.h + D - 0.02)) return Physics._hitWall(st, opts, ev, 'wall', Track._bh);
      tile = r ? Track.surface(st.s, st.x, st.t, r, st.h + PHYS.STEP) : null;
      surfH = Track._h;
      if (tile && st.h - surfH < 0.15) {
        const newVh = (surfH - st.h) / dt;
        st.vh = clamp(newVh, -30, 40);
        st.h = surfH; st.tile = tile; st.coyote = PHYS.COYOTE; st.gx = st.x; st.gh = surfH;
        if (tile.kind === 2 && tile.trig < 0) tile.trig = st.t;
      } else {
        // left the surface: edge, step down, or ramp lip
        const fromRamp = !!(st.tile && st.tile.kind === 3); // leaving a ramp surface is a launch at any speed
        st.fromRoof = !!(st.tile && st.tile.roof); st.takeH = st.gh; st.takeX = st.gx; // last supported spot
        st.grounded = false; st.airT = 0; st.tile = null; st.manualAir = false; st.overGap = false; st.launched = false; st.flight++;
        if (st.vh < 0) st.vh = 0;
        // ramp launches keep their natural arc: no coyote jump on top of a launch
        if (st.vh > 3 || (fromRamp && st.vh > 0)) { st.coyote = 0; st.launched = true; ev.push(['launch', st.vh]); }
      }
    } else {
      // fast fall: extra downward pull while held; forward speed is untouched (no speed exploit)
      const dropping = st.drop && P.fastFall !== false;
      if (dropping && !st.dropping) ev.push(['drop']);
      st.dropping = dropping;
      st.vh -= g * dt * (dropping ? 1 + PHYS.DROP : 1);
      const hPrev = st.h;
      st.h += st.vh * dt;
      st.airT += dt;
      // anything it could land on this step: tops no higher than where it was (plus tolerance)
      const top = hPrev + 0.3 + Math.abs(st.vh) * dt;
      tile = r ? Track.surface(st.s, st.x, st.t, r, top) : null;
      surfH = Track._h;
      // a gap: nothing below, or (from a roof) nothing but the ground far beneath
      // A sideways overhang past an edge is not a gap: the track must be open along the take-off line too.
      if (st.manualAir && !st.overGap && (!tile || (st.fromRoof && surfH < st.takeH - 1.5))) {
        // (within half a metre of it: tracks narrow and curve, so a take-off right at an edge is not a crossing)
        let held = false;
        for (const dx of [0, -0.5, 0.5]) {
          const t2 = Track.surface(st.s, st.takeX + dx, st.t, r, top);
          if (t2 && !(st.fromRoof && Track._h < st.takeH - 1.5)) { held = true; break; }
        }
        if (!held) st.overGap = true;
      }
      const bt = r && Track.blocker(st.s, st.x, st.t, r, top, st.h + 0.02, st.h + D - 0.02);
      const mid = (Track._bb + Track._bh) / 2;
      if (bt && bt.roof && st.h + PHYS.R >= mid) {
        // clipping the thin front edge of a tunnel roof with the sphere's centre above the slab's middle: roll up onto it
        st.h = Track._bh; st.vh = Math.max(0, st.vh);
      } else if (bt && bt.roof) {
        // centre below the roof's middle: deflect underneath (a ceiling bump while rising)
        st.h = Track._bb - D - 1e-3;
        if (st.vh > 0) { ev.push(['ceiling', st.vh]); st.vh = -Math.min(2, st.vh * 0.2); }
      } else if (bt) {
        // under a slab (centre below its underside: a tunnel roof / ceiling) = bump your head and get pushed down,
        // whether rising or already falling (hopping into a tunnel mouth must never kill). Only a real face hit crashes.
        if ((st.vh > 0 && hPrev + D <= Track._bb + 0.05 + st.vh * dt) || hPrev + PHYS.R < Track._bb) {
          st.h = Track._bb - D - 1e-3;
          if (st.vh > 0) { ev.push(['ceiling', st.vh]); st.vh = -Math.min(2, st.vh * 0.2); }
        } else return Physics._hitWall(st, opts, ev, 'wall', Track._bh);
      } else if (tile && st.h <= surfH) {
        const impact = -st.vh;
        st.h = surfH; st.vh = 0; st.grounded = true; st.tile = tile;
        st.landImpact = impact;
        ev.push(['land', st.airT, impact, tile, st.x, st.manualAir, st.overGap && surfH > st.takeH - 1.5, st.fromRoof, st.dropping, st.recovered]);
        st.dropping = false; st.recovered = false; st.gx = st.x; st.gh = surfH;
        st.airT = 0; st.manualAir = false; st.overGap = false; st.launched = false; st.coyote = PHYS.COYOTE;
      }
      if (st.h < -16) return Physics._fall(st, opts, ev);
    }
    // ---- pads, shards, obstacles, near misses ----
    if (r) {
      if (st.grounded) for (const p of r.pads) if (!p.used && st.x >= p.x0 && st.x <= p.x1 && (p.roof ? st.tile && st.tile.roof : !(st.tile && st.tile.roof))) { p.used = true; st.boostAdd = 9; st.boostT = 1.2; ev.push(['boost']); }
      for (const sh of r.shards) if (!sh.taken && Math.abs(st.x - sh.x) < 0.95 && Math.abs(st.h + PHYS.R - sh.h) < 1.2) { sh.taken = true; ev.push(['shard']); }
    }
    if (st.invuln > 0) st.invuln -= dt;
    const i0 = Math.floor(st.s / ROW), K = Track.obsK || 1; // wide enough for the longest obstacle's reach (pass AB)
    for (let i = i0 - K; i <= i0 + K; i++) {
      const rr = Track.row(i);
      if (!rr || !rr.obs.length) continue;
      for (const o of rr.obs) {
        const os = rr.s0 + o.so;
        const d = Physics._obsDist(o, os, st);
        if (o.hit && o.bumped && d > 0.5) o.hit = false; // Zen: a bumped obstacle collides again once the sphere is clear of it (pass AF)
        if (d < 0) {
          if (o.hit || st.invuln > 0 || opts.invincible) { if (!o.hit) o.nm = true; continue; } // passed through it (invulnerable / invincible): no near miss or hurdle for it (pass AG)
          o.hit = true;
          if (opts.lethal === false) { // Zen: bounce, no death
            st.vs = Math.max(P.v0 * 0.5, st.vs * 0.7); st.vx = -st.vx * 0.5 + (st.x > Physics._obsX(o, st.t) ? 5 : -5);
            o.bumped = true; st.invuln = 0.6; ev.push(['bump', 10]);
            continue;
          }
          st.hitObs = o; st.hitOs = os;
          return Physics._die(st, ev, 'crash');
        }
        // near-miss bookkeeping: closest approach while alongside
        if (Math.abs(st.s - os) < o.d / 2 + 1) {
          if (o.md == null || d < o.md) o.md = d;
          // passing over the top of it (horizontally overlapping, vertically clear) = a hurdle
          if (!st.grounded && d === 9 && st.h + PHYS.R > o.hb + o.ht && st.takeH < o.hb + o.ht && Physics._obsDist(o, os, st, true) < 0) o.over = st.flight; // took off below its top: not a hop on a tunnel roof above it (pass AA)
        } else if (st.s > os + o.d / 2 + 1 && o.md != null && !o.nm && !o.hit && !o.bumped) {
          o.nm = true;
          if (o.over) { if (rr.hurdled !== o.over) { rr.hurdled = o.over; ev.push(['hurdle', o.type]); } } // one hurdle per hop per row: a hop over a seam between blocks counts once (pass AC)
          else if (o.md < 0.55) ev.push(['nearmiss', o.md]);
        }
      }
    }
    // ---- remember safe spots (Zen recovery, revives) ----
    st.safeT -= dt;
    if (st.grounded && st.safeT <= 0 && r && Physics._firm(st.tile) && Physics._goodSpot(st, r)) {
      const L = st.lastSafe; st.safeT = 0.4; L.s = st.s; L.x = Physics._dx; L.vs = st.vs; L.h = st.h;
    }
    if (sPrev === st.s) st.s += 1e-6;
  },
  // lateral push in curves (outward) and on banks (downhill), bounded so it never overpowers steering
  sideForce(row, vs) { return clamp(-row.curv * vs * vs * 0.3, -14, 14) - PHYS.GRAV * Math.sin(row.bank0) * 0.6; },
  _obsX(o, t) { return o.type === 'slider' ? o.x + o.amp * Math.sin(t * o.freq + o.ph) : o.x; },
  // signed-ish distance (negative = overlapping) between sphere and obstacle, horizontal plane + height check
  _obsDist(o, os, st, flat) {
    const R = PHYS.R * 0.88;
    const cy = st.h + PHYS.R;
    if (!flat && (cy - R > o.hb + o.ht || cy + R < o.hb)) return 9;
    const t = st.t;
    if (o.type === 'pillar') { const a = st.x - o.x, b = st.s - os; return Math.sqrt(a * a + b * b) - o.r - R; }
    if (o.type === 'spinner') {
      const a = t * o.freq + o.ph, dx = Math.cos(a), ds = Math.sin(a);
      const px = st.x - o.x, ps = st.s - os;
      const proj = clamp(px * dx + ps * ds, -o.len, o.len);
      const qx = px - proj * dx, qs = ps - proj * ds; return Math.sqrt(qx * qx + qs * qs) - o.th / 2 - R;
    }
    const ox = Physics._obsX(o, t);
    const dx = Math.max(Math.abs(st.x - ox) - o.w / 2, 0), dz = Math.max(Math.abs(st.s - os) - o.d / 2, 0);
    return Math.sqrt(dx * dx + dz * dz) - R; // sqrt is correctly rounded in every engine, Math.hypot is not (pass CO a-note)
  },
  // keep the sphere inside a tube it is in (or outside one it is beside) while it is below that tube's roof
  _walls(st, r, ev) {
    const R = PHYS.R, WT = TUN.WT;
    for (const tb of r.tubes) {
      if (st.h >= tb[2]) continue;
      const a = tb[0], b = tb[1];
      if (st.x >= a - WT / 2 && st.x <= b + WT / 2) {
        if (st.x < a + R) { st.x = a + R; if (st.vx < 0) { if (st.vx < -6) ev.push(['bump', -st.vx]); st.vx = -st.vx * 0.35; } }
        else if (st.x > b - R) { st.x = b - R; if (st.vx > 0) { if (st.vx > 6) ev.push(['bump', st.vx]); st.vx = -st.vx * 0.35; } }
        return;
      }
      if (st.x > a - WT - R && st.x < a) { st.x = a - WT - R; if (st.vx > 0) { if (st.vx > 6) ev.push(['bump', st.vx]); st.vx = -st.vx * 0.35; } return; }
      if (st.x < b + WT + R && st.x > b) { st.x = b + WT + R; if (st.vx < 0) { if (st.vx < -6) ev.push(['bump', -st.vx]); st.vx = -st.vx * 0.35; } return; }
    }
  },
  _hitWall(st, opts, ev, cause, h) {
    if (opts.invincible || opts.lethal === false) {
      // ghost through: put the sphere on top so play continues
      st.h = h != null ? h : Track._h; st.vh = 0; st.grounded = true; if (opts.lethal === false) { st.vs *= 0.8; ev.push(['bump', 8]); }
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
  // the middle of the safe corridor at distance s (linear between rows); r = the row to use where s is not loaded yet
  _mid(s, r) {
    const a = Track.rowAt(s) || r, n = Track.row(a.i + 1), c0 = (a.safe0 + a.safe1) / 2;
    return n ? c0 + ((n.safe0 + n.safe1) / 2 - c0) * clamp((s - a.s0) / ROW, 0, 1) : c0;
  },
  // ---- safe spots: where a revive, and a catch in Zen, goes on ----
  // a surface to go on from: not one that collapses or moves, and never the up-slope of a ramp. A catch sets the sphere down
  // in the air above its spot, and over the last metres of a launch ramp it passed the lip without touching, so without the
  // launch the jump was built for: a revive there could not be survived by any input, and Zen caught the same fall for ever
  // (2.1.7). ("Up" means by more than a thousandth of a millimetre: on a crest the two heights are equal on paper and their
  // last bit comes from the engine's sine, which must never decide where the player's browser and the server's re-play set
  // the sphere down. Review of the 2.1.7 work)
  _firm(tl) { return !!tl && tl.kind !== 2 && !tl.mv && !(tl.kind === 3 && tl.h1 - tl.h0 > 1e-6); },
  // Where a catch at the safe spot s, passed at the speed vs, sets the sphere down: writes _dv, its speed, and _dx (x0 where
  // the course is not loaded).
  // 15 % slower than at the spot, but never below what the course ahead is built for: its jumps are sized from
  // Track.speedWindow's low end, and a catch soon after a catch (three revives in an unranked run, bumps in Zen) took 15 %
  // off each time, until a Large jump could not be cleared at all (2.1.7). A first catch is never that slow.
  // In the middle of the track where it will touch down, not where it fell: a zigzag shifts sideways by up to its own width
  // while the sphere drops onto it, and a player who did not steer within a fifth of a second fell again (2.1.7).
  _dv: 0, _dx: 0,
  _setDown(s, vs, r, x0) {
    Physics._dv = Math.max(vs * 0.85, Track.speedWindow(s)[0] * 0.85, 8);
    Physics._dx = r ? Physics._mid(s + Physics._dv * Math.sqrt(1.2 / PHYS.GRAV), r) : x0;
  },
  // Is the sphere at a good place to go on from? (2.1.10) It need not ride the middle: whoever rode beside the course's
  // middle strip, 1.8 m of a track of 6.5, passed no safe spot for hundreds of metres, and a revive took all that back.
  // What counts is where a catch sets it down:
  // - on the surface it rides on now. In a sharp zigzag that was up to 0.94 m beside the track: the sphere hung over the void
  //   through the 3-2-1, and a player who steered back to the track he saw fell.
  // - with 0.6 s of course ahead that asks for no steering: straight on stays in the middle strip, or the track there is free
  //   and level to both sides. Set down inside a zigzag he had a quarter of a second, and four in ten (simulated players with
  //   human delays) were dead again within two. Where the last such place is more than a second and a half back, 0.4 s will
  //   do, and after two and a half any place.
  // - clear of the blocks on a tunnel's roof: the corridor, which no obstacle reaches, is that of the tunnel's floor
  _goodSpot(st, r) {
    Physics._setDown(st.s, st.vs, r, st.x);
    const x = Physics._dx, h = st.h, t = st.t, far = st.s - st.lastSafe.s, any = far > st.vs * 2.5;
    const end = st.s + Physics._dv * (any ? Math.sqrt(1.2 / PHYS.GRAV) : far > st.vs * 1.5 ? 0.4 : 0.6);
    for (let k = -1; k < 2; k++) if (!Physics._level(st.s, x + k * 0.3, t, r, h, 0.05, h + 0.1)) return false;
    for (let i = r.i - 1; i * ROW < end + 1; i++) {
      const q = Track.row(i); if (!q) continue;
      for (const o of q.obs) {
        const os = q.s0 + o.so; // (static ones only: a tunnel's roof has nothing that moves)
        if (o.roof && Math.abs(o.hb - h) < 1 && Math.abs(o.x - x) < o.w / 2 + PHYS.R && os + o.d / 2 + PHYS.R > st.s && os - o.d / 2 - PHYS.R < end) return false;
      }
    }
    if (any) return true;
    for (let i = r.i; i * ROW < end; i++) {
      const q = Track.row(i); if (!q || (x >= q.safe0 - 0.3 && x <= q.safe1 + 0.3)) continue;
      if (q.obs.length || !Physics._level(q.s0 + 1, x - 0.8, t, q, h, 0.3) || !Physics._level(q.s0 + 1, x + 0.8, t, q, h, 0.3)) return false;
    }
    return true;
  },
  // a firm surface at (s, x), the highest one there (or the highest up to `top`), no more than tol above or below the height h
  _level(s, x, t, r, h, tol, top) { return Physics._firm(Track.surface(s, x, t, r, top)) && Math.abs(Track._h - h) <= tol; },
  recover(st) {
    const L = st.lastSafe;
    // never recover onto rows that have been trimmed away: fall back to the oldest row still loaded
    if (!Track.rowAt(L.s) && Track.rows.length) { L.s = Math.max(L.s, (Track.base + 1) * ROW); L.h = 0; }
    let r = Track.rowAt(L.s);
    st.s = L.s; st.h = L.h + 0.6; st.vh = 0; st.vx = 0; st.grounded = false; st.invuln = 1.2; st.alive = true;
    Physics._setDown(L.s, L.vs, r, L.x); st.vs = Physics._dv; st.x = Physics._dx;
    st.jumpBuf = 0; st.manualAir = false; st.overGap = false; st.coyote = 0; st.fromRoof = false; st.boostAdd = 0; st.boostT = 0; st.drop = false; st.dropping = false;
    st.airT = 0; // the void fall's air time never counts as a landing
    st.recovered = true; // the catch's landing earns no roof / gap / perfect bonus
    // collapsed platforms ahead are rebuilt, as for a checkpoint: otherwise a catch before a collapse segment drops straight back into its hole
    for (let i = Math.floor(st.s / ROW) - 1; i < Track.base + Track.rows.length; i++) {
      const rr = Track.row(i); if (!rr) continue;
      for (const tl of rr.tiles) if (tl.trig >= 0 || tl.fall) { tl.trig = -1; tl.fall = 0; }
    }
  },
};

// Autopilot: follows the safe corridor. Used by the menu background, Zen demo and tests.
const Bot = {
  // corridor centre at distance s (linear between rows); roof = follow rooftop routes where there are any
  _c(r, roof) { return roof && r.rx != null ? r.rx : (r.safe0 + r.safe1) / 2; },
  corr(s, roof) {
    const r = Track.rowAt(s); if (!r) return null;
    const n = Track.row(r.i + 1);
    const c0 = Bot._c(r, roof), c1 = n ? Bot._c(n, roof) : c0;
    return lerp(c0, c1, (s - r.s0) / ROW);
  },
  // rooftop driving: when to press jump for the next jump the route needs (a ledge, a gap between roofs, a hurdle)
  wantJump(st, P) {
    const r = st.row || Track.rowAt(st.s);
    if (!r || P.jump === false || !(st.grounded || st.coyote > 0)) return false;
    const v = st.vs, g = PHYS.GRAV * P.gravity * Math.cos(r.pitch), reach = v * Physics.jumpSpeed(P) / g;
    // the next jump the route needs, within take-off reach
    let J = null;
    for (let i = r.i; i <= r.i + Math.ceil(reach / ROW) + 1 && !J; i++) { const q = Track.row(i); if (q && q.rj && q.rj.s > st.s) J = q.rj; }
    if (!J) return false;
    const d = J.s - st.s;
    if (J.t === 'gap') { const tr = J.len / v; if (0.5 * g * tr * tr < 0.2) return false; } // fast enough to roll across
    return d <= reach; // apex over the hazard / the middle of the gap
  },
  steer(st, P, roof) {
    const v = st.vs;
    const lag = 1 / (8 + 0.1 * v); // the sphere's lateral response time
    const cNear = Bot.corr(st.s + v * lag + 0.3, roof), cA = Bot.corr(st.s + v * lag, roof), cB = Bot.corr(st.s + v * (lag + 0.12) + 1, roof);
    if (cNear == null || cA == null || cB == null) return 0;
    const slope = (cB - cA) / (v * 0.12 + 1); // lateral units per unit travelled
    const row = Track.rowAt(st.s);
    const F = st.grounded && row ? Physics.sideForce(row, v) : 0;
    const desired = slope * v + (cNear - st.x) * 7 - F * lag;
    const vxMax = 6 + 0.42 * v;
    return clamp((desired + (desired - st.vx) * 0.3) / vxMax, -1, 1);
  },
};
