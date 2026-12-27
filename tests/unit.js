// Node unit tests for the pure-logic modules: colours, themes, codes, saves, generator, physics.
'use strict';
const { load } = require('./lib');
const G = load();
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; } catch (e) { fail++; console.log('FAIL', name, '-', e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ''} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const ok = (v, m) => { if (!v) throw new Error(m || 'assertion failed'); };

// ---- colour ----
t('hex normalise', () => { eq(G.Color.norm('#ABC'), '#aabbcc'); eq(G.Color.norm('ff0000'), '#ff0000'); eq(G.Color.norm('nope', '#123456'), '#123456'); eq(G.Color.norm(null, '#000000'), '#000000'); });
t('hsv round trip', () => { for (const h of ['#ff0000', '#36e2d0', '#120c2c', '#ffffff', '#000000', '#7f7f7f']) { const [a, b, c] = G.Color.hsv(h); const back = G.Color.fromHsv(a, b, c); const d = G.Color.rgb(back).map((v, i) => Math.abs(v - G.Color.rgb(h)[i])); ok(Math.max(...d) <= 1, h + ' -> ' + back); } });
t('hsl round trip', () => { for (const h of ['#ff4fa0', '#ffd34d', '#0b1b33']) { const [a, b, c] = G.Color.hsl(h); const back = G.Color.fromHsl(a, b, c); const d = G.Color.rgb(back).map((v, i) => Math.abs(v - G.Color.rgb(h)[i])); ok(Math.max(...d) <= 2, h + ' -> ' + back); } });
t('contrast', () => { ok(Math.abs(G.Color.contrast('#000000', '#ffffff') - 21) < 0.01); ok(G.Color.contrast('#777777', '#777777') === 1); });
t('ensureContrast', () => { const c = G.Color.ensureContrast('#808080', '#7a7a7a', 3); ok(G.Color.contrast(c, '#7a7a7a') >= 3, c); });

// ---- themes ----
t('50 themed presets (including accessibility)', () => { ok(G.PRESETS.length >= 50, 'presets ' + G.PRESETS.length); });
const REQUIRED = ['Toxic Green', 'Blood Moon', 'Arctic Ice', 'Midnight Purple', 'Solar Flare', 'Cyberpunk', 'Ocean Depths', 'Cotton Candy', 'Golden Eclipse', 'Monochrome', 'Inferno', 'Radioactive', 'Vaporwave', 'Cherry Blossom', 'Deep Space', 'Electric Blue', 'Blackout', 'Whiteout', 'Emerald City', 'Crimson Void', 'Tropical Sunset', 'Aurora Borealis', 'Amethyst Storm', 'Holographic', 'Rainbow Rush'];
t('all required preset names exist', () => { for (const n of REQUIRED) ok(G.PRESETS.some((p) => p.name === n), n); });
t('every preset passes the studio readability check (sphere, hazards, edges, text, score)', () => { for (const p of G.PRESETS) { const w = G.Themes.warnings(p); ok(!w.length, p.name + ': ' + w.join('; ')); } });
t('every preset is complete and valid', () => {
  for (const p of G.PRESETS) { for (const k of G.COLOR_KEYS) ok(G.Color.valid(p.colors[k]), p.name + ' ' + k); ok(p.gradient.length >= 2); }
  ok(new Set(G.PRESETS.map((p) => p.id)).size === G.PRESETS.length, 'unique ids');
});
t('theme code round trip (all presets)', () => {
  for (const p of G.PRESETS) {
    const code = G.Themes.encode(p); ok(code.startsWith('PD1.'));
    const d = G.Themes.decode(code);
    eq(d.colors, p.colors, p.name);
    eq(d.name, p.name);
    eq([...d.rainbow.keys].sort(), [...p.rainbow.keys].sort(), p.name + ' rainbow');
    for (const k of Object.keys(p.ranges)) ok(Math.abs(d.ranges[k] - p.ranges[k]) < 0.01 * Math.max(1, p.ranges[k]) + 0.0002, k);
  }
});
t('theme code rejects junk', () => { for (const c of ['', 'hello', 'PD1.', 'PD1.!!!!', 'PD1.AQ']) { let threw = false; try { G.Themes.decode(c); } catch (e) { threw = true; } ok(threw, c); } });
t('theme sanitize repairs garbage', () => {
  const s = G.Themes.sanitize({ name: 42, colors: { sky: 'red', trackPrimary: '#abc' }, ranges: { fogDensity: 99, ballAlpha: 'x' }, gradient: [{ p: 5, c: 'zz' }] });
  ok(G.Color.valid(s.colors.sky)); eq(s.colors.trackPrimary, '#aabbcc'); ok(s.ranges.fogDensity <= 0.04); ok(Number.isFinite(s.ranges.ballAlpha)); ok(s.gradient.length >= 2);
});
t('theme JSON import/export', () => {
  const js = G.Themes.toJSON(G.PRESETS[3]); const list = G.Themes.fromJSON(js); eq(list[0].colors, G.PRESETS[3].colors);
  let threw = false; try { G.Themes.fromJSON('{"a":1}'); } catch (e) { threw = true; } ok(threw, 'rejects json without colors');
  threw = false; try { G.Themes.fromJSON('not json'); } catch (e) { threw = true; } ok(threw);
});
t('contrast protection lifts hazards', () => {
  const th = G.Themes.sanitize(G.PRESETS[0]); th.colors.hazard = th.colors.trackPrimary;
  const c = G.Themes.resolve(th, 0, true); ok(G.Color.contrast(c.hazard, G.Color.mix(c.trackPrimary, c.trackSecondary, 0.5)) >= 2.5);
  ok(G.Themes.warnings(th).length > 0, 'warning reported');
});
t('rainbow cycling changes colours over time', () => { const rr = G.PRESETS.find((p) => p.name === 'Rainbow Rush'); const a = G.Themes.resolve(rr, 0, false), b = G.Themes.resolve(rr, 1.3, false); ok(a.trackGrid !== b.trackGrid); });

// ---- save ----
t('save defaults valid', () => { const d = G.Save.validate({}); eq(d.v, 3); ok(d.settings.controls.keys.left.includes('KeyA')); });
t('save survives garbage', () => {
  for (const junk of [null, 5, 'x', [], { settings: 'no' }, { settings: { gfx: { scale: 'big', fov: 9999 } } }, { stats: { runs: -5 } }, { theme: { custom: [null, 3, { colors: {} }], current: 'nope' } }]) {
    const d = G.Save.validate(junk); ok(d.settings.gfx.scale >= 0.35 && d.settings.gfx.fov <= 100); ok(d.stats.runs >= 0); ok(Array.isArray(d.theme.custom));
  }
});
t('save migration v0/v1', () => {
  const d = G.Save.validate({ v: 0, volume: 0.3, themeId: 'cyberpunk', records: { classic: 1234 } });
  ok(Math.abs(d.settings.audio.master - 0.3) < 1e-9); eq(d.theme.current, 'cyberpunk'); eq(d.records.classic.best, 1234);
});
t('save keeps unknown-free dictionaries sane', () => { const d = G.Save.validate({ progress: { achievements: { first: 123, bad: 'x' } } }); eq(d.progress.achievements, { first: 123 }); });

// ---- generator ----
t('39 segment types (50 course variations with the tunnel styles)', () => { ok(G.SEGMENTS.length >= 39); ok(G.SEGMENTS.length - 1 + G.TUNNEL_VARIANTS.length >= 50); });
t('deterministic seeds', () => {
  const sig = (seed) => { G.Track.reset(seed, {}); G.Track.ensure(3000); return G.Track.rows.slice(0, 1400).map((r) => r.seg + r.tiles.length + r.obs.length + r.safe0.toFixed(3)).join('|'); };
  eq(sig('ABC'), sig('ABC')); ok(sig('ABC') !== sig('ABD'));
});
t('all segment types appear', () => {
  const seen = new Set();
  for (let i = 0; i < 12 && seen.size < G.SEGMENTS.length; i++) { G.Track.reset('ALL' + i, { d0: 1 }); G.Track.ensure(30000); for (const r of G.Track.rows) seen.add(r.seg); }
  for (const s of G.SEGMENTS) ok(seen.has(s.id), 'missing ' + s.id);
});
t('every segment type passes corridor checks alone', () => {
  for (const s of G.SEGMENTS) {
    for (const prof of [{}, { v0: 40, vmax: 90, accel: 2, width: 0.7 }, { v0: 12, vmax: 12, accel: 0, fixedSpeed: true }]) {
      G.Track.reset('SEG-' + s.id, Object.assign({ segments: [s.id], d0: 1 }, prof));
      G.Track.ensure(4000);
      const pr = G.Track.check(G.Track.base, G.Track.base + G.Track.rows.length);
      ok(!pr.length, s.id + ' ' + JSON.stringify(pr.slice(0, 2)));
    }
  }
});
t('obstacles never block every route', () => {
  G.Track.reset('OBS', { obstacles: 2, moving: 2, d0: 1 }); G.Track.ensure(20000);
  ok(G.Track.check(G.Track.base, G.Track.base + G.Track.rows.length).length === 0);
});
t('flight distance sane', () => { ok(Math.abs(G.flightDist(20, 0, 0, 38)) < 1e-9); ok(G.flightDist(30, 10, -2, 38) > G.flightDist(30, 10, 0, 38)); });
t('far-distance precision (s = 200 km)', () => {
  G.Track.reset('FAR', {}); G.Track.ensure(3000);
  const P = G.Track.P, st = G.Physics.create(P, 100); const ev = [];
  for (let i = 0; i < 2000; i++) G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev);
  ok(st.alive && Number.isFinite(st.s) && Number.isFinite(st.x));
});
t('physics: steering moves laterally, air steering weaker', () => {
  G.Track.reset('PH', { segments: ['straight'], v0: 30, vmax: 30, fixedSpeed: true }); G.Track.ensure(600);
  const P = G.Track.P, a = G.Physics.create(P); const ev = [];
  for (let i = 0; i < 30; i++) G.Physics.step(a, 1, G.SIM_DT, P, { lethal: true }, ev);
  ok(a.x > 0.5, 'moved right ' + a.x);
  const b = G.Physics.create(P); b.grounded = false; b.h = 50; b.vh = 0;
  for (let i = 0; i < 30; i++) G.Physics.step(b, 1, G.SIM_DT, P, { lethal: false, invincible: true }, ev);
  ok(b.x < a.x, 'air steering weaker');
});
t('physics: leaving the track kills (lethal) and recovers (zen)', () => {
  G.Track.reset('FALL', { segments: ['straight'], v0: 30, vmax: 30, fixedSpeed: true }); G.Track.ensure(800);
  const P = G.Track.P; const ev = [];
  const a = G.Physics.create(P); let n = 0;
  while (a.alive && n++ < 2000) G.Physics.step(a, -1, G.SIM_DT, P, { lethal: true }, ev);
  ok(!a.alive && a.cause === 'fall', 'fell: ' + a.cause);
  ev.length = 0; const b = G.Physics.create(P); n = 0;
  while (n++ < 800) G.Physics.step(b, n < 200 ? -1 : 0, G.SIM_DT, P, { lethal: false }, ev);
  ok(b.alive && ev.some((e) => e[0] === 'recover'), 'zen recovered');
});
t('physics: no tunnelling through obstacles at 150 u/s', () => {
  G.Track.reset('TUN', { segments: ['straight'], v0: 150, vmax: 150, fixedSpeed: true }); G.Track.ensure(400);
  const r = G.Track.row(40); r.obs.push({ type: 'block', x: 0, w: 2, d: 0.3, ht: 1.5, so: 1, amp: 0, freq: 0, ph: 0, hb: 0 });
  const P = G.Track.P, st = G.Physics.create(P); const ev = [];
  for (let i = 0; i < 200 && st.alive; i++) G.Physics.step(st, 0, G.SIM_DT, P, { lethal: true }, ev);
  ok(!st.alive && st.cause === 'crash', 'crashed: ' + st.cause);
});
t('physics: ramp launches and lands', () => {
  G.Track.reset('RAMP', { segments: ['ramp'], v0: 40, vmax: 40, fixedSpeed: true, d0: 1 }); G.Track.ensure(3000);
  const P = G.Track.P, st = G.Physics.create(P); const ev = []; const seen = new Set();
  for (let i = 0; i < 6000 && st.alive; i++) { G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); for (const e of ev) seen.add(e[0]); ev.length = 0; }
  ok(st.alive, 'survived ramps'); ok(seen.has('launch') && seen.has('land'), [...seen].join(','));
});
t('cosmetics sanitize', () => { const c = G.Cosmetics.sanitize({ material: 'nope', trail: 'fire', gradient: 'x' }); eq(c.material, 'solid'); eq(c.trail, 'fire'); ok(c.gradient.length >= 2); });

// ---- manual jump ----
const flat = (seed, v, extra) => { G.Track.reset(seed, Object.assign({ segments: ['straight'], v0: v, vmax: v, fixedSpeed: true, d0: 0 }, extra || {})); G.Track.ensure(4000); return G.Track.P; };
const jumpRun = (P, st, steps, press) => { const ev = []; const all = []; for (let i = 0; i < steps && st.alive; i++) { if (press && press(i, st)) G.Physics.requestJump(st); G.Physics.step(st, 0, G.SIM_DT, P, { lethal: true }, ev); for (const e of ev) all.push([i, ...e]); ev.length = 0; } return all; };
t('jump: same arc (height, air time) at min and max speed', () => {
  const res = [];
  for (const v of [12, 30, 90]) {
    const P = flat('J' + v, v), st = G.Physics.create(P); let maxH = 0, air = 0;
    const evs = jumpRun(P, st, 400, (i, s) => { if (!s.grounded) { air += G.SIM_DT; maxH = Math.max(maxH, s.h); } return i === 10; });
    ok(evs.some((e) => e[1] === 'jump') && evs.some((e) => e[1] === 'land'), 'jumped and landed at ' + v);
    res.push([maxH, air]);
  }
  for (const [h, a] of res) { ok(Math.abs(h - 1.6) < 0.1, 'apex ' + h); ok(Math.abs(a - res[0][1]) < 0.03, 'air time ' + a); }
});
t('jump: no double jump, no repeat while held, buffered press before landing', () => {
  const P = flat('JD', 24), st = G.Physics.create(P);
  const evs = jumpRun(P, st, 120, (i) => i === 5 || i === 20 || i === 40); // 20 and 40 are mid-air
  eq(evs.filter((e) => e[1] === 'jump').length, 1, 'jumps while airborne');
  const st2 = G.Physics.create(P); let landAt = -1;
  const e2 = jumpRun(P, st2, 200, (i, s) => i === 5 || (!s.grounded && s.vh < 0 && s.h < 0.4 && landAt < 0 && (landAt = i)));
  eq(e2.filter((e) => e[1] === 'jump').length, 2, 'buffered re-jump');
});
t('jump buffer: a press up to 100 ms before landing jumps once on the first grounded step; older presses expire', () => {
  eq(G.PHYS.JUMP_BUF, 0.1, 'buffer seconds');
  const steps = Math.round(G.PHYS.JUMP_BUF / G.SIM_DT); // 12 fixed steps, whatever the frame rate
  const P = flat('JB', 30);
  // reference: one jump at step 5, find the landing step
  const ref = jumpRun(P, G.Physics.create(P), 400, (i) => i === 5);
  const land = ref.find((e) => e[1] === 'land')[0];
  const run = (pressAt, extra) => jumpRun(P, G.Physics.create(P), land + 200, (i) => i === 5 || i === pressAt || (extra && extra(i)));
  for (const k of [1, 4, 8, steps - 2]) { // early presses inside the window
    const evs = run(land - k), jumps = evs.filter((e) => e[1] === 'jump');
    eq(jumps.length, 2, 'press ' + k + ' steps before landing');
    eq(jumps[1][0], land + 1, 'second jump fires on the first grounded step (k=' + k + ')');
  }
  for (const k of [steps + 2, steps + 10, 40]) eq(run(land - k).filter((e) => e[1] === 'jump').length, 1, 'expired press ' + k + ' steps before landing');
  // late press (just after landing) jumps on that step; a held key sends one request, so nothing repeats
  const late = run(land + 3).filter((e) => e[1] === 'jump');
  eq(late.length, 2, 'late press'); eq(late[1][0], land + 3, 'late press jumps immediately');
  // mashing in the air: still one buffered jump per landing, never a mid-air jump
  const mash = run(-1, (i) => i > land - 6 && i < land + 1);
  const mj = mash.filter((e) => e[1] === 'jump');
  eq(mj.length, 2, 'mashed presses'); eq(mj[1][0], land + 1, 'mash jumps once on landing');
  const st = G.Physics.create(P); jumpRun(P, st, 3, (i) => i === 1); eq(st.jumpBuf, 0, 'press consumed');
  for (let i = 0; i < 400; i++) G.Physics.step(st, 0, G.SIM_DT, P, { lethal: true }, []);
  ok(st.grounded && st.jumpBuf === 0, 'no leftover buffer after landing');
});
t('coyote time: one normal jump up to 50 ms after rolling off an edge, none later', () => {
  eq(G.PHYS.COYOTE, 0.05, 'coyote seconds');
  const steps = Math.round(G.PHYS.COYOTE / G.SIM_DT); // 6 fixed steps
  const trial = (k, again) => {
    G.Track.reset('JC', { segments: ['islands'], v0: 30, vmax: 30, fixedSpeed: true, d0: 1 }); G.Track.ensure(3000);
    const P = G.Track.P, st = G.Physics.create(P), ev = []; let left = -1, jumps = 0;
    for (let i = 0; i < 4000 && st.alive; i++) {
      if (left >= 0 && (i - left === k || (again && i - left === k + 2))) { ok(!st.grounded, 'still airborne at the press (k=' + k + ')'); G.Physics.requestJump(st); }
      const was = st.grounded; G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: false }, ev);
      if (left < 0 && was && !st.grounded && !st.launched && !st.manualAir) left = i;
      jumps += ev.filter((e) => e[0] === 'jump').length; ev.length = 0;
      if (left >= 0 && i - left > k + 4) break;
    }
    ok(left >= 0, 'rolled off an edge'); return jumps;
  };
  for (const k of [1, 3, steps - 2]) eq(trial(k), 1, 'press ' + k + ' steps after the edge');
  for (const k of [steps + 2, steps + 4, steps + 8]) eq(trial(k), 0, 'press ' + k + ' steps after the edge');
  eq(trial(1, true), 1, 'coyote jump is spent once: a second press in the air does nothing');
});
t('recover: the void fall never counts as air time for the next landing', () => {
  G.Track.reset('RA', { segments: ['islands'], v0: 30, vmax: 30, fixedSpeed: true, d0: 1 }); G.Track.ensure(3000);
  const P = G.Track.P, st = G.Physics.create(P), ev = []; let landAir = -1, recovered = false;
  for (let i = 0; i < 6000 && landAir < 0; i++) {
    G.Physics.step(st, recovered ? G.Bot.steer(st, P) : 1, G.SIM_DT, P, { lethal: false }, ev);
    for (const e of ev) { if (e[0] === 'die' || (!recovered && st.h < -3)) { G.Physics.recover(st); recovered = true; } else if (recovered && e[0] === 'land' && landAir < 0) { landAir = e[1]; ok(e[9] === true, 'the catch landing is marked'); } }
    if (!recovered && st.h < -3) { G.Physics.recover(st); recovered = true; }
    ev.length = 0;
  }
  ok(recovered, 'fell off and recovered'); eq([st.boostAdd, st.drop, st.dropping], [0, false, false], 'recover resets boost and fast fall'); ok(landAir >= 0 && landAir < 0.5, 'air time of the landing after a recovery: ' + landAir);
});
t('gap jumps: jumping across a real gap scores, a sideways hop past the edge does not', () => {
  // a real gap: three rows of track removed straight ahead, jumped from the centre and from near an edge
  let gaps = 0;
  for (const x0 of [0, -1.5, 1.5]) {
    const P = flat('GJ' + x0, 30); for (let i = 44; i < 47; i++) G.Track.row(i).tiles.length = 0;
    const st = G.Physics.create(P, 40 * G.ROW); st.x = x0; const ev = []; let land = null;
    for (let k = 0; k < 400 && st.alive && !land; k++) {
      if (st.s > 42.5 * G.ROW && !st.manualAir && st.grounded) G.Physics.requestJump(st);
      G.Physics.step(st, 0, G.SIM_DT, P, { lethal: true }, ev);
      land = ev.find((e) => e[0] === 'land' && e[5]); ev.length = 0;
    }
    ok(land, 'cleared the gap from x=' + x0); if (land && land[6]) gaps++;
  }
  eq(gaps, 3, 'real gap jumps scored');
  // sideways: jump near the edge of a plain straight, poke past it, steer back
  const P = flat('GJS', 30); let fake = 0, tries = 0;
  for (let i = 30; i < 300; i += 9) {
    const r = G.Track.row(i); if (!r || r.tiles.length !== 1) continue;
    const tl = r.tiles[0], st = G.Physics.create(P, r.s0 + 0.1); st.x = tl.x1 - 0.3; st.h = tl.h0; st.grounded = true; st.tile = tl;
    G.Physics.requestJump(st); const ev = []; tries++;
    for (let k = 0; k < 300 && st.alive; k++) {
      G.Physics.step(st, k < 18 ? 1 : -1, G.SIM_DT, P, { lethal: false }, ev);
      if (ev.some((e) => e[0] === 'land')) { if (ev.find((e) => e[0] === 'land')[6]) fake++; break; }
      ev.length = 0;
    }
  }
  ok(tries > 10, 'sideways trials'); eq(fake, 0, 'sideways hops scored as gap jumps');
  // a coyote hop: roll off the side edge, jump inside the coyote window, steer back onto the same track
  let cfake = 0, ctries = 0;
  for (let i = 30; i < 300; i += 9) {
    const r = G.Track.row(i); if (!r || r.tiles.length !== 1) continue;
    const tl = r.tiles[0], st = G.Physics.create(P, r.s0 + 0.1); st.x = tl.x1 - 0.2; st.h = tl.h0; st.grounded = true; st.tile = tl;
    const ev = []; let left = -1, land = null;
    for (let k = 0; k < 400 && st.alive && !land; k++) {
      if (left >= 0 && k - left === 4) G.Physics.requestJump(st);
      G.Physics.step(st, left < 0 ? 0.6 : k - left < 8 ? 0 : -1, G.SIM_DT, P, { lethal: false }, ev);
      if (left < 0 && !st.grounded) left = k;
      land = ev.find((e) => e[0] === 'land'); ev.length = 0;
    }
    if (land && land[5]) { ctries++; if (land[6]) cfake++; }
  }
  ok(ctries > 5, 'coyote hops landed: ' + ctries); eq(cfake, 0, 'coyote side hops scored as gap jumps');
});
t('ramp lips are launches at any speed: no coyote jump on top, even at 10 u/s', () => {
  for (const v of [10, 14, 40]) {
    G.Track.reset('RL' + v, { segments: ['ramp'], v0: v, vmax: v, fixedSpeed: true, d0: 1 }); G.Track.ensure(3000);
    const P = G.Track.P, st = G.Physics.create(P), ev = []; let lips = 0, stacked = 0;
    for (let i = 0; i < 12000 && st.alive && lips < 6; i++) {
      const wasRamp = st.grounded && st.tile && st.tile.kind === 3;
      G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: false }, ev); ev.length = 0;
      if (wasRamp && !st.grounded && st.vh > 0) {
        lips++; ok(st.launched && st.coyote === 0, 'ramp departure at ' + v + ' is a launch');
        for (let k = 0; k < 2; k++) { G.Physics.step(st, 0, G.SIM_DT, P, { lethal: false }, ev); ev.length = 0; }
        G.Physics.requestJump(st); G.Physics.step(st, 0, G.SIM_DT, P, { lethal: false }, ev);
        if (ev.some((e) => e[0] === 'jump')) stacked++; ev.length = 0; st.jumpBuf = 0;
      }
    }
    ok(lips >= 3, 'ramp lips at ' + v + ': ' + lips); eq(stacked, 0, 'jumps stacked on a ramp launch at ' + v);
  }
});
t('Zen catch inside a collapsing-platform segment: the platforms are rebuilt, no endless fall loop', () => {
  for (const [frac, v] of [[0.5, 30], [0.75, 50]]) {
    G.Track.reset('A1', { v0: v, vmax: v, accel: 0, fixedSpeed: true, obstacles: 0.6, lethal: false });
    const P = G.Track.P, st = G.Physics.create(P);
    G.Track.ensure(60); G.Track._forceSeg = 'collapse'; G.Track.ensure(800);
    const rows = G.Track.rows.filter((r) => r.tiles.some((t) => t.kind === 2)); ok(rows.length, 'collapse segment generated');
    const c0 = rows[0].s0, c1 = rows[rows.length - 1].s0 + G.ROW, ev = []; let recovers = 0, phase = 0;
    for (let i = 0; i < 120 * 25; i++) {
      let steer = G.Bot.steer(st, P, false);
      if (phase === 0 && st.s > c0 + (c1 - c0) * frac) phase = 1;
      if (phase === 1) steer = 1; // roll off the side once, mid-segment
      G.Physics.step(st, steer, G.SIM_DT, P, { lethal: false }, ev);
      for (const e of ev) if (e[0] === 'recover') { recovers++; if (phase === 1) phase = 2; }
      ev.length = 0;
      G.Track.ensure(st.s + 200); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
    }
    ok(recovers >= 1 && recovers <= 3, 'catches at ' + frac + ' / ' + v + ': ' + recovers); ok(st.s > c1, 'rode past the collapse segment at ' + frac + ' / ' + v);
  }
});
t('fmtNum: same text as toLocaleString en-US', () => {
  const vals = [0, -0, 0.4, 0.5, -0.5, 1, 9, 10, 999, 1000, -1000, 12345, 999999, 1000000, -1234567.6, 2 ** 31, Number.MAX_SAFE_INTEGER, 1e20, 1e21, NaN, Infinity, -Infinity];
  const rng = G.RNG('fmt'); for (let i = 0; i < 2000; i++) vals.push((rng.next() - 0.3) * 10 ** Math.floor(rng.next() * 12));
  for (const v of vals) { const r = Math.round(v); eq(G.fmtNum(v), Object.is(r, -0) ? '0' : r.toLocaleString('en-US'), 'fmtNum(' + v + ')'); } // -0 shows as 0 (toLocaleString says "-0")
});
t('Weekly: ISO week keys, countdown, one twist per week, seed and save validation', () => {
  const W = (y, m, d, h = 12) => G.isoWeekKey(new Date(y, m - 1, d, h));
  eq(W(2026, 12, 15), '2026-W51'); eq(W(2026, 1, 1), '2026-W01'); eq(W(2021, 1, 3), '2020-W53'); eq(W(2024, 12, 30), '2025-W01');
  eq(W(2027, 1, 1), '2026-W53'); eq(W(2026, 12, 14, 0), '2026-W51'); eq(W(2026, 12, 20, 23), '2026-W51'); eq(W(2026, 12, 21, 0), '2026-W52');
  eq(G.Modes.msToNextWeek(new Date(2026, 11, 14, 0, 0, 0)), 7 * 864e5, 'Monday 00:00');
  eq(G.Modes.msToNextWeek(new Date(2026, 11, 20, 23, 0, 0)), 36e5, 'Sunday 23:00');
  // the same twist all week, and several different twists across a year
  const tw = (y, m, d) => G.Modes.weeklyTwist(W(y, m, d)).id;
  eq(tw(2026, 12, 14), tw(2026, 12, 20), 'Monday and Sunday share a twist');
  const ids = new Set(); for (let d = 0; d < 364; d += 7) ids.add(G.Modes.weeklyTwist(G.isoWeekKey(new Date(2026, 0, 5 + d))).id);
  ok(ids.size >= 4, 'twists vary over a year: ' + [...ids]);
  const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
  const run = G.createRun('weekly', S);
  eq(run.seed, 'WEEKLY-' + G.isoWeekKey() + '-' + G.COURSE_GEN); eq(run.weekKey, G.isoWeekKey());
  const want = G.Modes.weeklyParams(G.Modes.weeklyTwist(run.weekKey));
  for (const k of Object.keys(want)) eq(JSON.stringify(run.P[k]), JSON.stringify(want[k]), 'param ' + k);
  ok(G.Ghost.MODES.includes('weekly') && G.MODE_ORDER.includes('weekly'), 'weekly is a ghost mode and listed');
  // twist objects are not shared with the run's parameters
  const tun = G.Modes.WEEKLY_TWISTS.find((x) => x.id === 'tunnels'); const p = G.Modes.weeklyParams(tun); p.bias.tunnel = 99; eq(tun.p.bias.tunnel, 3);
  // save validation: bad week keys and scores are dropped, old saves gain an empty weekly block
  const d = G.Save.validate({ v: 3, weekly: { week: 'junk', best: -5, attempts: 'x', history: { '2026-W51': 120, 'nope': 3, '2026-W50': NaN } } });
  eq(d.weekly.week, ''); eq(d.weekly.best, 0); eq(d.weekly.attempts, 0); eq(d.weekly.history, { '2026-W51': 120 });
  const old = G.Save.validate({ v: 3, daily: { date: '', best: 0, attempts: 0, history: {} } });
  eq(old.weekly, { week: '', best: 0, attempts: 0, history: {} }); eq(old.stats.weeklyPlayed, 0);
});
t('Weekly countdown reaches Monday 00:00 even where DST starts at Sunday midnight (pass U)', () => {
  const { spawnSync } = require('child_process');
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'modes.js'), 'utf8');
  const fn = src.match(/msToNextWeek\(d = new Date\(\)\) \{([^\n]*)\},/);
  ok(fn, 'msToNextWeek found');
  const code = `const f = (d) => {${fn[1]}}; const d = new Date(2020, 2, 8, 6, 30); const m = new Date(+d + f(d)); console.log(JSON.stringify([m.getDay(), m.getHours(), m.getMinutes(), new Date(2020, 2, 8, 0, 0).getHours()]));`;
  for (const tz of ['America/Havana', 'America/Santiago', 'UTC', 'Europe/London']) {
    const out = spawnSync(process.execPath, ['-e', code], { env: Object.assign({}, process.env, { TZ: tz }), encoding: 'utf8' });
    const [day, h, min] = JSON.parse(out.stdout);
    eq([day, h, min], [1, 0, 0], tz + ' next Monday midnight');
  }
});
t('XP: the flat participation XP ramps in over 10 s, so instant finishes and crashes are worth almost nothing (pass X)', () => {
  const xp = (mode, time, dist = 0, bonus = 0) => G.Scoring.xp({ mode, time, dist, bonus });
  eq(xp('zen', 0), 1); eq(xp('classic', 0), 1); eq(xp('practice', 0.5), 1);
  eq(xp('zen', 10), 5); eq(xp('classic', 10), 10); eq(xp('classic', 30), 10); eq(xp('hardcore', 10), 15);
  eq(xp('classic', 60, 2000, 400), Math.round(10 + 100 + 10)); // distance and bonus XP unchanged
});
t('Daily seeds and ghost keys follow COURSE_GEN, not the version number', () => {
  ok(/^\d+\.\d+$/.test(G.COURSE_GEN), 'COURSE_GEN looks like a generation number');
  const run = G.createRun('daily', JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings)));
  ok(run.seed.endsWith('-' + G.COURSE_GEN), 'daily seed ' + run.seed);
  eq(G.Ghost.gen(), G.COURSE_GEN, 'ghost generation');
});
t('Reset progress keeps the player settings', () => {
  const prev = G.Save.data; G.Save.data = G.Save.validate({});
  G.Save.data.settings.access.flashReduce = true; G.Save.data.settings.controls.keys.jump = ['KeyK']; G.Save.data.progress.xp = 999; G.Save.data.stats.runs = 7;
  G.Save.reset();
  ok(G.Save.data.settings.access.flashReduce === true, 'flash reduction kept'); eq(G.Save.data.settings.controls.keys.jump, ['KeyK'], 'key binding kept');
  eq(G.Save.data.progress.xp, 0, 'xp reset'); eq(G.Save.data.stats.runs, 0, 'stats reset');
  G.Save.data = prev;
});
t('coyote time: never after an intentional takeoff (manual jump off an edge)', () => {
  const P = flat('JT', 30), st = G.Physics.create(P);
  const evs = jumpRun(P, st, 30, (i) => i === 2 || i === 4 || i === 6);
  eq(evs.filter((e) => e[1] === 'jump').length, 1, 'one jump'); eq(st.coyote, 0, 'no coyote after a manual jump');
});
t('jump: coyote time after rolling off an edge, but not after a ramp launch', () => {
  G.Track.reset('JC', { segments: ['islands'], v0: 30, vmax: 30, fixedSpeed: true, d0: 1 }); G.Track.ensure(3000);
  const P = G.Track.P; let st = G.Physics.create(P); const ev = []; let edgeJump = false;
  for (let i = 0; i < 4000 && st.alive && !edgeJump; i++) {
    const was = st.grounded; G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: false }, ev);
    if (was && !st.grounded && !st.launched) { G.Physics.requestJump(st); G.Physics.step(st, 0, G.SIM_DT, P, { lethal: false }, ev); edgeJump = ev.some((e) => e[0] === 'jump'); }
    ev.length = 0;
  }
  ok(edgeJump, 'coyote jump after an edge');
  G.Track.reset('JR', { segments: ['ramp'], v0: 40, vmax: 40, fixedSpeed: true, d0: 1 }); G.Track.ensure(3000);
  st = G.Physics.create(G.Track.P); let launched = false, after = false;
  for (let i = 0; i < 4000 && st.alive && !launched; i++) {
    G.Physics.step(st, G.Bot.steer(st, G.Track.P), G.SIM_DT, G.Track.P, { lethal: false }, ev);
    if (ev.some((e) => e[0] === 'launch')) { launched = true; G.Physics.requestJump(st); ev.length = 0; G.Physics.step(st, 0, G.SIM_DT, G.Track.P, { lethal: false }, ev); after = ev.some((e) => e[0] === 'jump'); }
    ev.length = 0;
  }
  ok(launched && !after, 'no jump on top of a ramp launch');
});
t('jump: clears blocks and sliders (hurdle), never tall pillars; disabled = no jump', () => {
  for (const [type, extra, clears] of [['block', { w: 2, d: 0.9, ht: 1.4 }, true], ['slider', { w: 1.4, d: 0.9, ht: 1.3, amp: 0, freq: 1, ph: 0 }, true], ['pillar', { r: 0.42, w: 0.84, d: 0.84, ht: 2.2 }, false]]) {
    for (const v of [14, 40, 90]) {
      const P = flat('JO' + type + v, v), r = G.Track.row(40);
      r.obs.push(Object.assign({ type, x: 0, so: 1, amp: 0, freq: 0, ph: 0, hb: 0 }, extra));
      const st = G.Physics.create(P), reach = v * G.Physics.jumpSpeed(P) / (38 * Math.cos(r.pitch));
      const evs = jumpRun(P, st, Math.ceil((r.s0 + 30) / v / G.SIM_DT), (i, s) => s.grounded && r.s0 + 1 - s.s <= reach && s.s < r.s0);
      if (clears) { ok(st.alive, `${type} @${v} cleared`); ok(evs.some((e) => e[1] === 'hurdle'), `${type} @${v} hurdle event`); }
      else ok(!st.alive && st.cause === 'crash', `${type} @${v} should be too tall`);
    }
  }
  const P = flat('JOFF', 30, { jump: false }), st = G.Physics.create(P);
  ok(!jumpRun(P, st, 100, (i) => i === 5).some((e) => e[1] === 'jump'), 'jump disabled');
});
t('jump: a hop above an obstacle that sits wholly below the take-off point is not a hurdle (pass AA)', () => {
  // the tunnel-roof case: an obstacle inside a tube under the ball (here: its top is below the floor)
  for (const v of [20, 40]) {
    const P = flat('JAA' + v, v), r = G.Track.row(40);
    r.obs.push({ type: 'block', x: 0, so: 1, amp: 0, freq: 0, ph: 0, hb: -3, ht: 1, w: 2, d: 0.9 });
    const st = G.Physics.create(P), reach = v * G.Physics.jumpSpeed(P) / (38 * Math.cos(r.pitch));
    const evs = jumpRun(P, st, Math.ceil((r.s0 + 30) / v / G.SIM_DT), (i, s) => s.grounded && r.s0 + 1 - s.s <= reach && s.s < r.s0);
    ok(st.alive && evs.some((e) => e[0] === 'jump' || e[1] === 'jump'), 'jumped @' + v);
    ok(!evs.some((e) => e[0] === 'hurdle' || e[1] === 'hurdle'), 'no hurdle for an obstacle below the take-off point @' + v);
  }
});
t('spinners: near-miss and hurdle score, a long bar tip collides, the row window covers every obstacle (pass AB)', () => {
  const R = G.PHYS.R * 0.88;
  const add = (r, o) => { r.obs.push(o); G.Track.obsK = Math.max(G.Track.obsK, G.Track.obsRows(o)); return o; }; // as Track does for generated rows
  const spin = (x, len, ph) => ({ type: 'spinner', x, len, th: 0.36, w: 2 * len, d: 2 * len, ht: 1.0, hb: 0.15, so: G.ROW / 2, amp: 0, freq: 0, ph });
  // near miss: a still bar lying along the lane, just beside the ball's line
  let P = flat('SPNM', 30), r = G.Track.row(40); add(r, spin(R + 0.18 + 0.3, 2.1, Math.PI / 2));
  let st = G.Physics.create(P), evs = jumpRun(P, st, Math.ceil((r.s0 + 20) / 30 / G.SIM_DT));
  ok(st.alive && evs.some((e) => e[1] === 'nearmiss'), 'spinner near miss scores: ' + JSON.stringify(evs.filter((e) => e[1] !== 'land').slice(0, 5)));
  // hurdle: a still bar across the lane, jumped
  P = flat('SPH', 30); r = G.Track.row(40); add(r, spin(0, 2.1, 0));
  st = G.Physics.create(P); const reach = 30 * G.Physics.jumpSpeed(P) / (38 * Math.cos(r.pitch));
  evs = jumpRun(P, st, Math.ceil((r.s0 + 20) / 30 / G.SIM_DT), (i, s) => s.grounded && r.s0 + 1 - s.s <= reach && s.s < r.s0);
  ok(st.alive && evs.some((e) => e[1] === 'hurdle'), 'spinner hurdle scores');
  // a long bar (wide Custom track) whose tip alone crosses the ball's line, about 4 m past its row
  P = flat('SPTIP', 20); r = G.Track.row(40); const a = Math.PI / 3, o = add(r, spin(-4.5 * Math.cos(a), 4.7, a));
  st = G.Physics.create(P); jumpRun(P, st, Math.ceil((r.s0 + 20) / 20 / G.SIM_DT));
  ok(!st.alive && st.cause === 'crash' && st.hitObs === o, 'the tip of a 4.7 m bar collides');
  ok(Math.abs(st.hitOs - (r.s0 + o.so)) < 1e-9, 'crash records the obstacle\'s own position for the debris: ' + st.hitOs);
  // generated tracks: the window covers every obstacle actually generated, at default and wide widths
  for (const width of [1, 1.6]) {
    G.Track.reset('SPW' + width, { width, d0: 1 }); G.Track.ensure(20000);
    let need = 1, spinners = 0; for (const row of G.Track.rows) for (const ob of row.obs) { need = Math.max(need, G.Track.obsRows(ob)); if (ob.type === 'spinner') spinners++; }
    ok(spinners > 0 && G.Track.obsK >= need && G.Track.obsK >= 2, `width ${width}: window ${G.Track.obsK} rows covers ${need} (${spinners} spinners)`);
  }
});
t('collapsing tiles keep falling while they are still in view behind the sphere (pass AB)', () => {
  const P = flat('COL', 10), st = G.Physics.create(P);
  jumpRun(P, st, Math.ceil(10 / G.SIM_DT));
  const tl = G.Track.row(Math.floor(st.s / G.ROW) - 4).tiles[0]; tl.trig = st.t;
  jumpRun(P, st, Math.ceil(1 / G.SIM_DT));
  ok(tl.fall > 3, 'a tile 8 m behind fell ' + tl.fall.toFixed(2) + ' m in 1 s');
});
t('one hop over the seam between two hurdle blocks scores one hurdle (pass AC)', () => {
  for (const v of [20, 40]) {
    const P = flat('SEAM' + v, v), r = G.Track.row(40);
    for (const x of [-0.625, 0.625]) r.obs.push({ type: 'block', x, so: 1, amp: 0, freq: 0, ph: 0, hb: 0, ht: 0.45, w: 1.0, d: 0.5 });
    const st = G.Physics.create(P), reach = v * G.Physics.jumpSpeed(P) / (38 * Math.cos(r.pitch));
    const evs = jumpRun(P, st, Math.ceil((r.s0 + 30) / v / G.SIM_DT), (i, s) => s.grounded && r.s0 + 1 - s.s <= reach && s.s < r.s0);
    ok(st.alive, 'cleared @' + v);
    ok(r.obs.every((o) => o.over), 'both blocks were under the hop @' + v);
    ok(evs.filter((e) => e[1] === 'hurdle').length === 1, 'exactly one hurdle @' + v + ': ' + evs.filter((e) => e[1] === 'hurdle').length);
  }
});
t('Zen: a bumped obstacle collides again once clear (e.g. after a catch) but never scores a near miss (pass AF)', () => {
  const P = flat('ZENB', 20), r = G.Track.row(40);
  const o = { type: 'block', x: 0, so: 1, amp: 0, freq: 0, ph: 0, hb: 0, ht: 1.4, w: 1.2, d: 0.9 }; r.obs.push(o);
  const st = G.Physics.create(P), ev = [], all = [];
  const go = (n) => { for (let i = 0; i < n; i++) { G.Physics.step(st, 0, G.SIM_DT, P, { lethal: false }, ev); all.push(...ev); ev.length = 0; } };
  go(Math.ceil((r.s0 + 20) / 20 / G.SIM_DT));
  const bumps1 = all.filter((e) => e[0] === 'bump').length;
  ok(st.alive && bumps1 === 1 && o.bumped && !o.hit, 'bumped once, then re-armed once clear: ' + JSON.stringify({ bumps1, hit: o.hit }));
  ok(!all.some((e) => e[0] === 'nearmiss' || e[0] === 'hurdle'), 'a bumped obstacle scores nothing');
  // as after a Zen catch behind it: roll at it again on the same line
  st.s = r.s0 - 10; st.x = 0; st.vx = 0; st.vs = 20; st.invuln = 0; all.length = 0;
  go(Math.ceil(20 / 20 / G.SIM_DT));
  ok(all.filter((e) => e[0] === 'bump').length === 1, 'the drawn obstacle still collides on the second approach');
});
t('pass AG: Custom obstacle density 0 places no static obstacles; default generation unchanged', () => {
  const count = (o) => { G.Track.reset('OBS0', Object.assign({ d0: 1 }, o)); G.Track.ensure(40000); let st = 0, mv = 0; for (const r of G.Track.rows) for (const ob of r.obs) { if (ob.type === 'block' || ob.type === 'pillar') st++; else mv++; } return { st, mv }; };
  const zero = count({ obstacles: 0 }), one = count({ obstacles: 1 });
  ok(zero.st === 0, 'no blocks or pillars at density 0: ' + JSON.stringify(zero));
  ok(one.st > 100, 'normal density still has them: ' + JSON.stringify(one));
});
t('pass AG: passing through an obstacle while invulnerable (Zen) scores no near miss', () => {
  const P = flat('INV', 20), r = G.Track.row(40);
  r.obs.push({ type: 'block', x: 0, so: 1, amp: 0, freq: 0, ph: 0, hb: 0, ht: 1.4, w: 1.2, d: 0.9 });
  const st = G.Physics.create(P), ev = [], all = [];
  for (let i = 0; i < Math.ceil((r.s0 + 20) / 20 / G.SIM_DT); i++) { if (st.s > r.s0 - 3 && st.s < r.s0 + 3) st.invuln = 1; G.Physics.step(st, 0, G.SIM_DT, P, { lethal: false }, ev); all.push(...ev); ev.length = 0; }
  ok(!all.some((e) => e[0] === 'nearmiss' || e[0] === 'hurdle' || e[0] === 'bump'), 'ghosted through: nothing scored ' + JSON.stringify(all.filter((e) => e[0] !== 'land')));
});
t('pass AG: a Daily reads the clock once (course day = credited day, even across midnight)', () => {
  let k = 0;
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 16 + (k++), 23, 59, 59); } static now() { return new FakeDate().getTime(); } }
  const H = load(undefined, { Date: FakeDate });
  const run = H.createRun('daily', JSON.parse(JSON.stringify(H.DEFAULT_SAVE.settings)));
  ok(run.seed.includes(run.dailyKey), 'seed ' + run.seed + ' is for the credited day ' + run.dailyKey);
});
t('jump: lateral momentum kept in the air, steering weaker than on the ground', () => {
  const P = flat('JL', 30), a = G.Physics.create(P), b = G.Physics.create(P); a.vx = b.vx = 8;
  jumpRun(P, a, 1, () => true); ok(!a.grounded); const ev = [];
  for (let i = 0; i < 6; i++) { G.Physics.step(a, 0, G.SIM_DT, P, { lethal: false }, ev); G.Physics.step(b, 0, G.SIM_DT, P, { lethal: false }, ev); }
  ok(a.vx > b.vx, 'airborne keeps more lateral momentum ' + a.vx + ' vs ' + b.vx);
  ok(a.x > 0.3, 'kept moving sideways ' + a.x);
});

t('fast fall: shorter air time, same forward speed, off = normal arc, no effect on the ground', () => {
  const air = (v, drop, extra) => {
    const P = flat('FF' + v, v, extra), st = G.Physics.create(P); let t = 0, vsMax = 0; const ev = [];
    for (let i = 0; i < 600 && st.alive; i++) {
      if (i === 10) G.Physics.requestJump(st);
      st.drop = drop && i > 12; G.Physics.step(st, 0, G.SIM_DT, P, { lethal: true }, ev);
      if (!st.grounded) { t += G.SIM_DT; vsMax = Math.max(vsMax, st.vs); }
      if (i > 12 && st.grounded) break;
    }
    return { t, vsMax, alive: st.alive, drops: ev.filter((e) => e[0] === 'drop').length, land: ev.find((e) => e[0] === 'land') };
  };
  for (const v of [12, 40, 90]) {
    const n = air(v, false), d = air(v, true), off = air(v, true, { fastFall: false });
    ok(d.alive && n.alive, 'alive at ' + v);
    ok(d.t < n.t * 0.8, `air time ${d.t.toFixed(3)} vs ${n.t.toFixed(3)} at ${v}`);
    ok(Math.abs(d.vsMax - n.vsMax) < 1e-6, `forward speed unchanged at ${v}: ${d.vsMax} vs ${n.vsMax}`);
    ok(Math.abs(off.t - n.t) < 1e-6, 'disabled = normal arc');
    eq(d.drops, 1); ok(d.land && d.land[8] === true, 'landing reports the fast fall');
  }
  const P = flat('FFG', 30), st = G.Physics.create(P); st.drop = true; const ev = [];
  for (let i = 0; i < 120; i++) G.Physics.step(st, 0, G.SIM_DT, P, { lethal: true }, ev);
  ok(st.grounded && st.alive && !ev.some((e) => e[0] === 'drop'), 'holding drop on the ground does nothing');
});

// ---- rideable tunnels ----
const tunnelTrack = (variant, v) => {
  G.Track.reset('TU-' + variant, { segments: ['tunnel'], tunnelVariant: variant, d0: 1, v0: v, vmax: v, fixedSpeed: true }); G.Track.ensure(1500);
  const i = G.Track.rows.findIndex((r) => r.tubes); const r = G.Track.rows[i + 6]; return { P: G.Track.P, r, roof: r.tiles.find((t) => t.roof), tb: r.tubes[0] };
};
t('tunnels: 12 variants, all reachable from the generator', () => {
  eq(G.TUNNEL_VARIANTS.length, 12); for (const v of G.TUNNEL_VARIANTS) ok(G.TUNNEL_PLANS[v], v);
  const seen = new Set(); for (let i = 0; i < 12; i++) { G.Track.reset('TV' + i, { segments: ['tunnel'], d0: 1 }); G.Track.ensure(12000); for (const k in G.Track.counts) if (k.startsWith('tunnel:')) seen.add(k.slice(7)); }
  for (const v of G.TUNNEL_VARIANTS) ok(seen.has(v), 'variant ' + v);
});
t('tunnels: stacked surfaces (floor below, roof above, picked by height)', () => {
  const { r, roof, tb } = tunnelTrack('split', 30), s = r.s0 + 1, x = (tb[0] + tb[1]) / 2;
  ok(G.Track.surface(s, x, 0, r, 0.3) && Math.abs(G.Track._h) < 1e-9, 'floor');
  ok(G.Track.surface(s, x, 0, r) === roof, 'highest = roof');
  ok(G.Track.ceiling(s, x, 1) === tb[2], 'ceiling = roof underside');
  ok(r.tiles.some((t) => t.deck), 'split level has an interior deck');
});
t('tunnels: ride inside, bump the ceiling when jumping, walls keep you in', () => {
  const { P, r, tb } = tunnelTrack('standard', 30), st = G.Physics.create(P, r.s0 - 2);
  st.x = (tb[0] + tb[1]) / 2; P.jumpH = 3; // a jump that would rise above the roof
  const evs = jumpRun(P, st, 60, (i) => i === 2);
  ok(st.alive, 'alive'); ok(evs.some((e) => e[1] === 'ceiling'), 'ceiling bump'); ok(st.h + 1 <= tb[2] + 1e-6, 'stayed under the roof');
  const s2 = G.Physics.create(P, r.s0); s2.x = tb[1] - 0.6; const ev = [];
  for (let i = 0; i < 60; i++) G.Physics.step(s2, 1, G.SIM_DT, P, { lethal: true }, ev);
  ok(s2.alive && s2.x <= tb[1] - 0.5 + 1e-6, 'wall clamp ' + s2.x);
});
t('tunnels: land on a roof at any speed, deflect off its front edge, roll off its side', () => {
  for (const v of [12, 60, 150]) {
    const { P, r, roof } = tunnelTrack('wide', v), x = (roof.x0 + roof.x1) / 2;
    const st = G.Physics.create(P, r.s0 - v * 0.3); st.x = x; st.grounded = false; st.h = roof.h0 + 3; st.vh = 0;
    const evs = jumpRun(P, st, 200, null);
    const land = evs.find((e) => e[1] === 'land'); ok(land && land[4].roof && st.alive, 'landed on the roof at ' + v);
  }
  const { P, r, roof } = tunnelTrack('standard', 40), mouth = G.Track.rows.find((q) => q.tubes);
  const st = G.Physics.create(P, mouth.s0 - 1.5); st.x = (roof.x0 + roof.x1) / 2; st.grounded = false; st.h = roof.h0 - 0.8; st.vh = 0;
  jumpRun(P, st, 60, null); ok(st.alive && (st.h < roof.h0 - 1 || st.h >= roof.h0 - 0.01), 'front edge of a roof deflects (under or onto), never kills: ' + st.cause + ' h ' + st.h);
  const st2 = G.Physics.create(P, mouth.s0 - 1.5); st2.x = st.x; st2.grounded = false; st2.h = roof.h0 - 0.3; st2.vh = 0;
  jumpRun(P, st2, 60, null); ok(st2.alive && st2.h >= roof.h0 - 0.01, 'upper half rolls onto the roof: h ' + st2.h);
  const s3 = G.Physics.create(P, r.s0); s3.x = roof.x1 - 0.2; s3.h = roof.h0; s3.tile = roof; const ev = [];
  let n = 0; while (s3.alive && n++ < 400) G.Physics.step(s3, 1, G.SIM_DT, P, { lethal: true }, ev);
  ok(!s3.alive && s3.cause === 'fall', 'rolled off the side: ' + s3.cause);
});
t('tunnels: static checks pass for every variant (corridor inside, nothing overhead)', () => {
  for (const v of G.TUNNEL_VARIANTS) for (const prof of [{}, { v0: 70, vmax: 90, accel: 2, gravity: 2 }, { v0: 14, vmax: 14, accel: 0, fixedSpeed: true, jumpH: 3 }]) {
    G.Track.reset('TC-' + v, Object.assign({ segments: ['tunnel'], tunnelVariant: v, d0: 1 }, prof)); G.Track.ensure(3000);
    const pr = G.Track.check(G.Track.base, G.Track.base + G.Track.rows.length); ok(!pr.length, v + ' ' + JSON.stringify(pr.slice(0, 2)));
  }
});

// ---- backwards compatibility ----
const oldCode = (p, keys, ver) => { // encode the way 1.0 (ver 1) / 1.1 before tunnels (ver 2) did
  const b = [ver]; for (const k of keys) b.push(...G.Color.rgb(p.colors[k]));
  for (const [k, , , lo, hi] of G.THEME_RANGES) b.push(Math.round(255 * (p.ranges[k] - lo) / (hi - lo)));
  b.push(p.gradient.length); for (const s of p.gradient) b.push(Math.round(s.p * 255), ...G.Color.rgb(s.c));
  b.push(0, 0, 0, 0, 0, 0, 153); return 'PD1.' + G.b64uEncode(b);
};
t('roof hops remember the roof they left (scoring: no chain farming)', () => {
  const { P, r, roof } = tunnelTrack('wide', 30), x = (roof.x0 + roof.x1) / 2;
  const st = G.Physics.create(P, r.s0); st.x = x; st.h = roof.h0; st.tile = roof; st.row = r;
  const ev = []; let land = null;
  for (let i = 0; i < 300 && st.alive && !land; i++) { if (i === 3) G.Physics.requestJump(st); G.Physics.step(st, 0, G.SIM_DT, P, { lethal: false }, ev); land = ev.find((e) => e[0] === 'land'); }
  ok(land, 'landed'); ok(land[3].roof, 'on the roof'); ok(land[7] === true, 'fromRoof set for a jump off a roof'); ok(!land[6], 'not a gap jump');
});
t('tunnels: hopping anywhere near or inside a tunnel never kills (ceiling, not wall)', () => {
  let n = 0;
  for (const v of ['standard', 'sloped', 'chain', 'narrow', 'split']) for (const [spd, jh] of [[30, 1.6], [60, 1.6], [60, 3], [90, 3]]) {
    G.Track.reset('HOP-' + v, { segments: ['tunnel'], tunnelVariant: v, d0: 1, v0: spd, vmax: spd, fixedSpeed: true, jumpH: jh }); G.Track.ensure(2500);
    const P = G.Track.P, mouth = G.Track.rows.find((q) => q.tubes);
    for (let off = -40; off <= 30; off += 1) {
      const s0 = mouth.s0 + off, r = G.Track.rowAt(s0); if (!r) continue;
      const st = G.Physics.create(P, s0 - 2); const c = (r.safe0 + r.safe1) / 2; st.x = c;
      const rr = G.Track.rowAt(st.s); st.h = G.Track.surface(st.s, st.x, 0, rr, 0.5) ? G.Track._h : 0;
      const ev = [];
      for (let i = 0; i < 360 && st.alive; i++) { if (i === Math.round(2 / spd / G.SIM_DT)) G.Physics.requestJump(st); G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); }
      n++; ok(st.alive || st.cause !== 'wall', `${v} v${spd} jump${jh} hop at ${off} m: ${st.cause} at s ${st.deathS.toFixed(1)} h ${st.deathH.toFixed(2)}`);
    }
  }
  ok(n > 600, 'scenarios ' + n);
});
t('theme codes from earlier versions still import (v1, v2)', () => {
  for (const p of G.PRESETS) {
    const d2 = G.Themes.decode(oldCode(p, G.COLOR_KEYS_V2, 2)); eq(d2.colors, p.colors, 'v2 ' + p.name);
    const d1 = G.Themes.decode(oldCode(p, G.COLOR_KEYS_V1, 1)); eq(d1.colors.jumpFx, p.colors.landFx, 'v1 jumpFx');
    for (const k of ['tunnelExt', 'roof', 'roofEdge']) ok(G.Color.valid(d1.colors[k]), k);
  }
});
t('biomes: the first sector change comes before 1,000 m on every seed, later ones every 1.1-1.8 km (refinement B1)', () => {
  for (let i = 0; i < 60; i++) {
    G.Track.reset('B1-' + i, {}); G.Biomes.at(20000); const S = G.Biomes.sched;
    ok(S[1][0] >= 700 && S[1][0] <= 950, 'first change at ' + S[1][0]);
    for (let k = 2; k < 8; k++) { const L = S[k][0] - S[k - 1][0]; ok(L >= 1100 && L <= 1800, 'stretch ' + L); }
  }
});
t('biomes: deterministic per seed, start in Neon City, never repeat back to back, blend smoothly', () => {
  const sched = (seed) => { G.Track.reset(seed, {}); const out = []; for (let s = 0; s < 40000; s += 250) out.push(G.Biomes.at(s).idx); return out.join(); };
  eq(sched('BIO-A'), sched('BIO-A')); ok(sched('BIO-A') !== sched('BIO-B'), 'seeds differ');
  G.Track.reset('BIO-A', {});
  eq(G.Biomes.at(10).idx, 0); eq(G.Biomes.at(5000, false).idx, 0);
  const off = G.Biomes.at(5000, false).p; for (const k of Object.keys(G.BIOMES[0].p)) eq(off[k], G.BIOMES[0].p[k]);
  G.Biomes.at(40000);
  for (let i = 1; i < G.Biomes.sched.length; i++) ok(G.Biomes.sched[i][1] !== G.Biomes.sched[i - 1][1], 'repeat at ' + i);
  const seen = new Set(G.Biomes.sched.slice(0, 6).map((x) => x[1])); eq(seen.size, G.BIOMES.length, 'all six in the first six stretches');
  // no parameter jumps: over 1 m the blended values move by at most 1 % of the largest range
  let prev = Object.assign({}, G.Biomes.at(0.5).p), worst = 0;
  for (let s = 1; s < 30000; s += 1) { const p = G.Biomes.at(s).p; for (const k in p) worst = Math.max(worst, Math.abs(p[k] - prev[k]) / 30); Object.assign(prev, p); }
  ok(worst < 0.01, 'largest step ' + worst);
});
t('save migration gives old saves a free jump binding', () => {
  const d = G.Save.validate({ v: 2, settings: { controls: { keys: { left: ['ArrowLeft', 'KeyW'], right: ['ArrowRight', 'KeyD'] } } } });
  eq(d.v, 3); eq(d.settings.controls.keys.jump, ['ArrowUp'], 'W is taken by steering'); ok(d.settings.controls.manualJump === true);
  const e = G.Save.validate({ v: 2 }); eq(e.settings.controls.keys.jump, G.DEFAULT_KEYS.jump);
  // 1.1 saves get a fast-fall binding that avoids keys already in use
  const f = G.Save.validate({ v: 3, settings: { controls: { keys: { left: ['KeyS', 'ArrowLeft'], jump: ['ArrowUp'] } } } });
  eq(f.settings.controls.keys.drop, ['ArrowDown'], 'S is taken by steering'); ok(f.settings.controls.fastFall === true);
});

t('daily streaks and trail shape', () => {
  const ds = G.dailyStreaks;
  const today = new Date(2026, 11, 15);
  eq(ds({}, today), { current: 0, best: 0, days: 0 });
  eq(ds({ '2026-12-13': 5, '2026-12-14': 9, '2026-12-15': 1 }, today), { current: 3, best: 3, days: 3 }, 'run ending today');
  eq(ds({ '2026-12-13': 5, '2026-12-14': 9 }, today), { current: 2, best: 2, days: 2 }, 'today not played yet keeps the streak');
  eq(ds({ '2026-12-01': 1, '2026-12-02': 1, '2026-12-03': 1, '2026-12-10': 1 }, today), { current: 0, best: 3, days: 4 }, 'broken streak');
  eq(ds({ '2026-02-28': 1, '2026-03-01': 1, junk: 3 }, new Date(2026, 2, 1)), { current: 2, best: 2, days: 2 }, 'month boundary, junk keys ignored');
  // 2.1.10: a day played while the device's clock was ahead does not end the streak of the days before it
  eq(ds({ '2026-12-13': 5, '2026-12-14': 9, '2026-12-15': 1, '2027-01-20': 4 }, today), { current: 3, best: 3, days: 4 }, 'a day after today');
  eq(ds({ '2026-12-14': 9, '2026-12-16': 1 }, today), { current: 1, best: 1, days: 2 }, 'yesterday, and a day after today');
  eq(ds({ '2026-12-14': 9, '2026-12-15': 1, '2026-12-16': 1 }, today), { current: 2, best: 3, days: 3 }, 'tomorrow already played');
  eq(G.popcount(0b101101), 4);
  const c = G.Cosmetics.sanitize({ trailShape: { width: 99, length: -1, taper: 'x', opacity: 0.5 } });
  eq(c.trailShape.width, 2.5); eq(c.trailShape.length, 0.2); eq(c.trailShape.taper, G.TRAIL_SHAPE_DEFAULT.taper); eq(c.trailShape.opacity, 0.5); eq(c.trailShape.sparkle, 0);
  eq(G.Cosmetics.sanitize(null).trailShape, G.TRAIL_SHAPE_DEFAULT, 'defaults');
  const d = G.Save.validate ? G.Save.validate(JSON.parse(JSON.stringify(Object.assign({}, G.DEFAULT_SAVE, { stats: Object.assign({}, G.DEFAULT_SAVE.stats, { biomesSeen: 1e12, bestBiomes: 40 }) })))) : null;
  if (d) { ok(d.stats.biomesSeen <= 255); ok(d.stats.bestBiomes <= 8); }
});

t('achievement reward cosmetics', () => {
  const C = G.Cosmetics, rewards = [...G.PATTERNS, ...G.TRAILS, ...G.MATERIALS].filter((m) => m[4]);
  ok(rewards.length >= 3, 'at least three rewards');
  for (const m of rewards) {
    ok(!C.unlocked(m, 999, {}), m[0] + ' is not unlocked by level');
    ok(C.unlocked(m, 1, { [m[4]]: Date.now() }), m[0] + ' unlocks with its achievement');
  }
  ok(C.unlocked(G.PATTERNS[0], 1, {}) && !C.unlocked(G.MATERIALS.find((m) => m[2] > 1), 1, {}), 'level unlocks unchanged');
  eq(C.sanitize({ pattern: 'rings', trail: 'aurora' }).pattern, 'rings'); eq(C.sanitize({ trail: 'aurora' }).trail, 'aurora');
  eq(G.PATTERNS.findIndex((m) => m[0] === 'gradient'), 9, 'pattern shader ids are append-only'); eq(G.TRAILS.findIndex((m) => m[0] === 'none'), 10, 'trail ids are append-only');
});

t('challenge modes bias the course without breaking it', () => {
  const share = (p, fam) => { let n = 0, tot = 0; for (let k = 0; k < 6; k++) { G.Track.reset('BIAS' + k, Object.assign({ v0: 24, vmax: 72, accel: 1 }, p)); G.Track.ensure(6000);
    for (const [id, c] of Object.entries(G.Track.counts)) { const sg = G.SEGMENTS.find((s) => s.id === id); tot += c; if (sg && sg.fam === fam) n += c; } } return n / tot; };
  ok(share({ bias: { tunnel: 6 } }, 'tunnel') > 2 * share({}, 'tunnel'), 'rooftop bias raises the tunnel share');
  ok(share({ bias: { narrow: 6 } }, 'narrow') > 1.5 * share({}, 'narrow'), 'precision bias raises the narrow share (narrow segments unlock a little way in)');
  G.Track.reset('BIASX', { bias: { tunnel: 6 } }); G.Track.ensure(3000);
  const pr = G.Track.check(G.Track.base, G.Track.base + G.Track.rows.length); eq(pr.length, 0, 'biased course passes the static route check');
});

t('ghost race: encode, interpolate, clean, record and race', () => {
  const Gh = G.Ghost;
  const pts = []; for (let i = 0; i < 400; i++) pts.push(4 + i * 3.1234, Math.sin(i / 9) * 3.5, i % 37 === 0 ? -2.5 : 0.4 * Math.cos(i / 5));
  const back = Gh.decode(Gh.encode(pts));
  ok(back && back.length === pts.length, 'length');
  let err = 0; for (let i = 0; i < pts.length; i++) err = Math.max(err, Math.abs(back[i] - pts[i])); ok(err <= 0.006, 'round-trip error ' + err);
  const gh = { pts: back, n: back.length / 3 }, o = [0, 0, 0];
  ok(Gh.at(gh, 0.05, o) && Math.abs(o[0] - (pts[0] + pts[3]) / 2) < 0.01, 'interpolates between samples');
  ok(!Gh.at(gh, 1e6, o) && Math.abs(o[0] - pts[pts.length - 3]) < 0.01, 'holds the last position when finished');
  eq(Gh.decode('not base64!'), null); eq(Gh.decode(''), null); eq(Gh.decode('AAAA'), null, 'length not a multiple of a sample');
  const c = Gh.clean({ a: { seed: 'S', gen: '1.8', ph: 'x', score: 5, dist: 9, date: 1, data: 'AAAAAAAA' }, b: { seed: 3 }, c: null, d: { seed: 'S', gen: '1', ph: 'x', data: 'x'.repeat(1e6) } });
  eq(Object.keys(c), ['a'], 'malformed ghosts are dropped');
  // record a bot run, then start the same seed again: the ghost is offered and follows the recorded path
  const D = G.Save.validate({}); G.Save.data = D; D.settings.tutorialDone = true;
  const run = G.createRun('classic', D.settings, 'GHOSTSEED'); Gh.begin(run); eq(run.ghost, null, 'no ghost yet');
  const ev = [];
  for (let i = 0; i < Math.round(20 / G.SIM_DT) && run.st.alive; i++) { G.Physics.step(run.st, G.Bot.steer(run.st, run.P), G.SIM_DT, run.P, { lethal: true }, ev); ev.length = 0; run.time += G.SIM_DT; run.dist = run.st.s - 4; Gh.sample(run, run.st); G.Track.ensure(run.st.s + 300); G.Track.trim(run.st.s - 30); }
  ok(run.ghostRec.pts.length / 3 >= 190, 'about 10 samples a second');
  ok(Gh.save(run, 1234), 'saved'); ok(JSON.stringify(D.ghosts).length < 20000, 'compact');
  const again = G.createRun('classic', D.settings, 'GHOSTSEED'); Gh.begin(again);
  ok(again.ghost && again.ghost.score === 1234, 'same seed and parameters: ghost offered');
  Gh.at(again.ghost, 10, o); ok(Math.abs(o[0] - run.ghostRec.pts[100 * 3]) < 0.5, 'ghost position at 10 s matches the recording');
  const other = G.createRun('classic', D.settings, 'OTHERSEED'); Gh.begin(other); eq(other.ghost, null, 'another seed: no ghost');
  D.settings.gfx.ghost = false; const off = G.createRun('classic', D.settings, 'GHOSTSEED'); Gh.begin(off); ok(off.ghost && off.ghost.score === 1234, 'setting off: ghost still decoded so the toggle can show it mid-run (drawing is gated per frame in main.js; pass AL-b)'); D.settings.gfx.ghost = true;
  ok(G.Save.validate(JSON.parse(JSON.stringify(D))).ghosts.classic, 'ghost survives save validation');
  const big = { key: 'k', seed: 'S', P: {}, dist: 1, ghostRec: { ph: 'p', pts: new Array(Gh.MAX_SAMPLES * 3).fill(1) } };
  for (let i = 0; i < 30; i++) { big.key = 'k' + i; Gh.save(big, i); }
  const tot = Object.values(D.ghosts).reduce((n, g) => n + g.data.length, 0);
  ok(tot <= Gh.MAX_CHARS && Object.keys(D.ghosts).length <= Gh.MAX_GHOSTS && D.ghosts.k29, 'storage bounded, newest kept: ' + tot);
});

t('course codes: round trip, clamping, bad input, per-rules key', () => {
  const CC = G.CourseCode;
  const C = { startSpeed: 31, maxSpeed: 77, accel: 1.7, gravity: 0.85, jumpH: 2.35, width: 1.15, obstacles: 0.4, jumps: 1.9, moving: 0, seed: 'MY-SEED7', segments: ['bridge', 'esses', 'nope', 'tunnel'] };
  const code = CC.encode(C, 'Ünïcode run'); ok(code.startsWith('PC1.') && code.length < 200, code);
  const r = CC.decode(code);
  eq(r.name, 'Ünïcode run');
  for (const k of ['startSpeed', 'maxSpeed', 'accel', 'gravity', 'jumpH', 'width', 'obstacles', 'jumps', 'moving']) ok(Math.abs(r.custom[k] - C[k]) < 1e-9, k + ' ' + r.custom[k]);
  eq(r.custom.seed, 'MY-SEED7'); eq(r.custom.segments, ['bridge', 'tunnel', 'esses'], 'unknown segments dropped, catalogue order');
  eq(CC.decode('https://x.test/game/?course=' + code + '&foo=1').name, 'Ünïcode run', 'link form');
  const wild = CC.decode(CC.encode({ startSpeed: 999, maxSpeed: -5, accel: 99, gravity: 0, jumpH: 9, width: 0, obstacles: -1, jumps: 5, moving: NaN, segments: 'x' }));
  ok(wild.custom.startSpeed === 70 && wild.custom.maxSpeed >= wild.custom.startSpeed && wild.custom.accel === 3 && wild.custom.gravity === 0.4 && wild.custom.width === 0.6, JSON.stringify(wild.custom));
  for (const bad of ['', 'PD1.abc', 'PC1.', 'PC1.!!!!', 'PC1.AgAA', 'PC1.' + 'A'.repeat(3)]) { let threw = false; try { CC.decode(bad); } catch (e) { threw = true; } ok(threw, 'rejects ' + JSON.stringify(bad)); }
  const all = G.SEGMENTS.map((x) => x.id); eq(CC.decode(CC.encode(Object.assign({}, C, { segments: all }))).custom.segments, all, 'every segment survives (long list)');
  eq(CC.key(C), CC.key(Object.assign({}, C, { name: 'other' })), 'name does not change the key');
  ok(CC.key(C) !== CC.key(Object.assign({}, C, { width: 1.2 })), 'rules change the key');
  const D = G.Save.validate({ courseBests: { [CC.key(C)]: { best: 50, dist: 9, name: 'n' }, bad: { best: 1 }, cX: { best: 'x' } } });
  eq(Object.keys(D.courseBests), [CC.key(C)], 'course bests validated');
  const run = G.createRun('custom', Object.assign(D.settings, { custom: Object.assign(D.settings.custom, r.custom) }), null); eq(run.seed, 'MY-SEED7'); eq(run.courseKey, CC.key(r.custom));
});

t('review fixes: ghost timing, code-point names, course key uses the raced seed', () => {
  // a constant-speed run: the ghost must be where the run was at the same time (no 0.1 s lead)
  const run = { mode: 'classic', debugUsed: false, key: 'classic', seed: 'T', P: {}, st: { s: 0, x: 0, h: 0, vs: 10, t: 0 } };
  G.Save.data = G.Save.validate({}); G.Ghost.begin(run);
  const dt = 1 / 60; let t = 0;
  for (let i = 0; i < 180; i++) { t += dt; run.st.t = t; run.st.s = 10 * t; G.Ghost.sample(run, run.st); }
  const gh = { pts: run.ghostRec.pts, n: run.ghostRec.pts.length / 3 }, o = [0, 0, 0];
  for (const tt of [0, 0.5, 1, 2.5]) { G.Ghost.at(gh, tt, o); ok(Math.abs(o[0] - 10 * tt) < 0.02, `ghost at ${tt}s: ${o[0]}`); }
  // names cut on code points: a long emoji name still encodes, and the copy buttons cannot throw
  const emoji = 'a' + '😀'.repeat(40);
  const code = G.CourseCode.encode({ startSpeed: 20, maxSpeed: 40 }, emoji);
  const back = G.CourseCode.decode(code).name; eq(Array.from(back).length, 32); ok(!/[\ud800-\udbff]$/.test(back), 'no lone surrogate');
  G.CourseCode.encode({}, back);
  // the course key follows the seed actually raced
  const S = G.Save.validate({}).settings; S.custom.seed = '';
  const r1 = G.createRun('custom', S, 'LINKSEED'), r2 = G.createRun('custom', S, null);
  ok(r1.courseKey !== r2.courseKey, 'a linked seed gets its own best');
  eq(r2.courseKey, G.CourseCode.key(Object.assign({}, S.custom, { seed: '' })), 'a random seed counts as the rules alone');
});

t('review pass A fixes: theme emoji names, ghost hash, theater, daily history', () => {
  const th = G.Themes.sanitize({ name: 'A'.repeat(23) + '🎨x' }); G.Themes.encode(th); // used to throw URIError
  ok(!/[\ud800-\udbff]$/.test(G.Themes.sanitize({ name: 'B'.repeat(39) + '🎨' }).name), 'no lone surrogate in a 40-character name');
  const P = { v0: 24, vmax: 72, jump: true, fastFall: true };
  eq(G.Ghost.paramHash(P), G.Ghost.paramHash(Object.assign({}, P, { jump: false, fastFall: false })), 'control settings do not hide a ghost');
  ok(G.Ghost.paramHash(P) !== G.Ghost.paramHash(Object.assign({}, P, { vmax: 80 })), 'course parameters do');
  eq(G.Save.validate({ settings: { theater: true } }).settings.theater, true, 'theater mode is saved');
  const h = {}; for (let i = 0; i < 1000; i++) h[new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10)] = i;
  const v = G.Save.validate({ daily: { history: Object.assign(h, { junk: 5 }) } }).daily.history;
  ok(Object.keys(v).length === 800 && v['2022-09-26'] === 999 && !('junk' in v), 'newest 800 days kept: ' + Object.keys(v).length);
});

t('review pass B fixes: prototype names in links and saves, canonical course codes', () => {
  for (const bad of ['constructor', 'toString', '__proto__', 'valueOf']) {
    ok(!G.TUNNEL_PLANS[bad] && !G.MODES[bad], 'no inherited lookup for ' + bad);
    const C = Object.assign(G.Save.validate({}).settings.custom, { segments: [bad, 'ramp'] });
    const d = G.CourseCode.decode(G.CourseCode.encode(C)).custom;
    eq(JSON.stringify(d.segments), '["ramp"]', 'course code drops ' + bad);
    const v = G.Save.validate({ theme: { current: bad }, settings: { practice: { tunnel: bad, segments: [bad] }, custom: { segments: [bad, 'ramp'] } } });
    eq(v.theme.current, 'prism', 'theme.current ' + bad); eq(v.settings.practice.tunnel, '', 'practice tunnel ' + bad);
    eq(v.settings.practice.segments.length, 0, 'practice segments ' + bad); eq(JSON.stringify(v.settings.custom.segments), '["ramp"]', 'custom segments ' + bad);
  }
  eq(G.CourseCode.decode('PC1.ATCWUFpQZHh4eANBQkMAC2NvbnN0cnVjdG9yAXg').custom.segments.length, 0, 'a crafted code naming "constructor" loads no segments');
  const S = G.Save.validate({}).settings; S.custom.segments = ['constructor'];
  G.createRun('custom', S, 'PROTO'); G.Track.ensure(G.Track.base + 200); // used to throw "GEN[seg.id] is not a function"
  const C = G.Save.validate({}).settings.custom;
  const a = G.CourseCode.encode(Object.assign({}, C, { segments: ['bridge', 'wide', 'ramp'] })), b = G.CourseCode.encode(Object.assign({}, C, { segments: ['ramp', 'wide', 'bridge'] }));
  eq(a, b, 'pick order does not change the code');
  eq(G.CourseCode.key(G.CourseCode.decode(a)), G.CourseCode.key(G.CourseCode.decode(b)), 'or the course key');
});

t('review pass C fixes: Zen recovery with trimmed track, save hardening, course-code errors', () => {
  const { Track, Physics, Bot, SIM_DT, MODES, ROW } = G;
  // fall off once at the default Zen speed and above, trimming rows like the game does: one recovery, then normal progress
  for (const policy of ['game', 'plain']) for (const sp of [30, 70]) for (const seed of ['A', 'B', 'C']) {
    Track.reset(seed, MODES.zen.params({ zenSpeed: sp })); const P = Track.P;
    const st = Physics.create(P); Track.ensure(st.s + 200);
    const ev = []; let rec = 0;
    for (let f = 0; f < 120 * 30; f++) {
      const t = f * SIM_DT;
      Physics.step(st, t < 8 || rec ? Bot.steer(st, P, false) : 1, SIM_DT, P, { lethal: false, sens: 1 }, ev);
      for (const e of ev) if (e[0] === 'recover') rec++;
      ev.length = 0;
      Track.ensure(st.s + 200);
      Track.trim(policy === 'game' ? Math.min(st.s - 30, st.lastSafe.s - 2 * ROW) : st.s - 30); // 'plain': recover() must still cope
    }
    ok(rec >= 1 && rec <= 3 && st.s > 8 * sp + 30 * sp * 0.5, `zen ${policy} ${sp} ${seed}: ${rec} recoveries, s=${Math.round(st.s)}`);
  }
  const v = G.Save.validate({ records: JSON.parse('{"__proto__":{"classic":{"best":9}}}'), progress: { achievements: JSON.parse('{"__proto__":{"hc10k":1}}') }, lastRun: { score: 'x' } });
  ok(!v.records.classic && !v.progress.achievements.hc10k && !('classic' in v.records), 'no __proto__ injection');
  eq(v.lastRun, null, 'malformed lastRun dropped');
  eq(G.Save.validate({ lastRun: { score: 5, dist: 'a' } }).lastRun.dist, 0, 'lastRun fields sanitised');
  let msg = ''; try { G.CourseCode.decode('PC1.A'); } catch (e) { msg = e.message; }
  ok(/^That course code is (not valid|incomplete)$/.test(msg), 'bad base64 gives a readable error: ' + msg);
});

t('review pass D fixes: the course never depends on the Manual jump setting; forced segments do not leak', () => {
  const { Track, MODES, createRun, Save } = G;
  const sig = () => JSON.stringify(Track.rows.map((r) => r.tiles.map((t) => [t.x0, t.x1, t.h0, t.h1].map((v) => Math.round(v * 100)))));
  for (const mode of ['classic', 'hardcore', 'daily', 'rooftop']) {
    const out = [];
    for (const mj of [true, false]) {
      const S = Save.validate({}).settings; S.controls.manualJump = mj; S.tutorialDone = true;
      createRun(mode, S, mode === 'daily' ? null : 'JUMPSEED'); Track.ensure(Track.base + 1400); out.push(sig());
    }
    ok(out[0] === out[1], mode + ': same course with Manual jump on and off');
  }
  Track._forceSeg = 'broken'; createRun('classic', Save.validate({}).settings, 'FORCE'); eq(Track._forceSeg, null, 'a forced segment is cleared by a new run');
});

t('review pass I: pick order never changes a Custom course, even when every pick has zero weight', () => {
  const { Track, createRun, Save } = G;
  const sig = (segs) => { const S = Save.validate({}).settings; Object.assign(S.custom, { segments: segs, jumps: 0, seed: 'ABC123' }); createRun('custom', S, 'ABC123'); Track.ensure(Track.base + 400); return JSON.stringify(Track.G.hist.slice(0, 20)); };
  eq(sig(['rampchain', 'launchpad']), sig(['launchpad', 'rampchain']), 'same course for both pick orders');
});

t('review pass AM: No-Jump never generates a rooftop route that only a jump can finish', () => {
  const { Track, createRun, Save, TUNNEL_PLANS } = G;
  const count = (mode) => {
    const plan = TUNNEL_PLANS.narrow.plan; let n = 0;
    TUNNEL_PLANS.narrow.plan = (...a) => { n++; return plan(...a); };
    try {
      for (let i = 0; i < 30; i++) { const S = Save.validate({}).settings; S.tutorialDone = true; createRun(mode, S, 'AMNJ' + i); Track.ensure(Track.base + 8000); }
    } finally { TUNNEL_PLANS.narrow.plan = plan; }
    return n;
  };
  ok(count('rooftop') > 0, 'control: the jump-up rooftop variant is generated in Rooftop');
  eq(count('nojump'), 0, 'No-Jump never picks the jump-up rooftop variant');
});

t('review pass AS: chain-tunnel roof gaps stay jumpable at the slowest, heaviest, lowest-jump settings', () => {
  const res = [];
  for (const jh of [0.8, 0.9]) {
    let made = 0, fell = 0;
    for (let i = 0; i < 3; i++) {
      G.Track.reset(`AS-chain-10-2-${jh}-${i}`, { v0: 10, vmax: 10, accel: 0, fixedSpeed: true, gravity: 2, jumpH: jh, segments: ['tunnel', 'straight'], tunnelVariant: 'chain', d0: 1 });
      const P = G.Track.P, st = G.Physics.create(P), ev = []; let k = 0;
      while (st.alive && st.s < 800 && k < 120 * 200) {
        if (G.Bot.wantJump(st, P)) G.Physics.requestJump(st);
        G.Physics.step(st, G.Bot.steer(st, P, true), G.SIM_DT, P, { lethal: true }, ev);
        for (const e of ev) if (e[0] === 'land' && e[7] && e[5]) { // a manual jump from a roof
          if (e[3] && e[3].roof) made++;
          else { const i0 = Math.floor(st.s / G.ROW); for (let q = i0; q <= i0 + 3; q++) { const r = G.Track.row(q); if (r && r.tiles.some((tl) => tl.roof)) { fell++; break; } } }
        }
        ev.length = 0; if (k++ % 30 === 0) { G.Track.ensure(st.s + 300); G.Track.trim(st.s - 40); }
      }
    }
    res.push([jh, made, fell]);
  }
  ok(res.every(([, m, f]) => m > 0 && f === 0), 'every roof-to-roof jump lands on the next roof: ' + JSON.stringify(res));
});

t('review pass AY: a crashed ghost reaches its crash spot at the crash time; the time survives save and validation', () => {
  const Gh = G.Ghost, o = [0, 0, 0];
  const gh = { pts: [0, 0, 0, 10, 0, 0, 11, 0, 0], n: 3, endT: 0.1 + 1 / 30 };
  Gh.at(gh, 0.1 + 1 / 60, o); ok(Math.abs(o[0] - 10.5) < 1e-6, 'half way through the last stretch at half its time: ' + o[0]);
  ok(!Gh.at(gh, 0.2, o) && o[0] === 11, 'holds the crash spot after the crash time');
  ok(Gh.at(gh, 0.05, o) && Math.abs(o[0] - 5) < 1e-6, 'earlier samples unchanged');
  const old = { pts: gh.pts, n: 3, endT: null }; Gh.at(old, 0.15, o); ok(Math.abs(o[0] - 10.5) < 1e-6, 'older ghosts (no crash time) play as before');
  const D = G.Save.validate({}); G.Save.data = D;
  const run = { mode: 'classic', debugUsed: false, key: 'classic', seed: 'AYEND', P: {}, st: { s: 0, x: 0, h: 0, vs: 10, t: 0 } };
  Gh.begin(run); for (let i = 1; i <= 25; i++) { run.st.t = i / 120; run.st.s = 10 * run.st.t; Gh.sample(run, run.st); }
  run.st.t = 26 / 120; run.st.s = 2.2; Gh.end(run, run.st); run.dist = 2;
  ok(Gh.save(run, 5), 'saved'); const back = G.Save.validate(JSON.parse(JSON.stringify(D)));
  ok(Math.abs(back.ghosts.classic.endT - 26 / 120) < 1e-3, 'crash time kept through validation: ' + back.ghosts.classic.endT);
  G.Save.data = back; const again = { mode: 'classic', debugUsed: false, key: 'classic', seed: 'AYEND', P: {}, st: { s: 0, x: 0, h: 0, vs: 10, t: 0 } };
  Gh.begin(again); ok(again.ghost && Math.abs(again.ghost.endT - 26 / 120) < 1e-3, 'decoded with its crash time');
});

t('touch aim controller (passes BI, BM, BO): reaches the target without overshooting it, on the ground and in the air, at any steering sensitivity', () => {
  const sf = G.Physics.sideForce; G.Physics.sideForce = () => 0; const res = [];
  try {
    for (const air of [false, true]) for (const sens of [0.3, 1, 2.5]) for (const ts of [1, 2.5]) for (const v of [20, 45, 90]) for (const amp of [1, 3, 5]) { // amp 5: edge to edge (pass BM)
      const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings)); S.controls.sensitivity = sens;
      const run = G.createRun('zen', S, 'AIM' + v), st = run.st, P = run.P; P.fixedSpeed = true; P.v0 = v; st.vs = v;
      const opts = { lethal: false, invincible: true, sens };
      for (let i = 0; i < 120; i++) G.Physics.step(st, G.Physics.aimSteer(st, P, -amp / 2, ts, sens), G.SIM_DT, P, opts, []); // centred on the track
      if (air) { st.grounded = false; st.vh = 0; st.h = 200; st.tile = null; }
      const xt = st.x + amp; let over = 0, reach = null, t95 = null;
      for (let i = 0; i < 360; i++) {
        if (air) { st.h = 200; st.vh = 0; st.grounded = false; }
        G.Physics.step(st, G.Physics.aimSteer(st, P, xt, ts, sens), G.SIM_DT, P, opts, []);
        over = Math.max(over, st.x - xt); if (reach === null && Math.abs(st.x - xt) < 0.1 * amp) reach = i * G.SIM_DT;
        if (Math.abs(st.x - xt) < 0.05 * amp) { if (t95 === null) t95 = i * G.SIM_DT; } else t95 = null;
      }
      res.push({ air, sens, ts, v, amp, over: over / amp, reach, t95, end: Math.abs(st.x - xt) });
    }
  } finally { G.Physics.sideForce = sf; }
  const bad = res.filter((r) => r.over > (r.ts > 1 ? 0.08 : 0.03) || r.reach === null || r.reach > (r.air ? 1.3 : 0.6) || r.end > 0.02 || r.t95 === null || r.t95 > (r.air ? 0.9 : 0.65)); // in the air: within 5 % in 0.9 s (1.54 s before pass BO)
  ok(!bad.length, JSON.stringify(bad.slice(0, 4)));
});

t('touch aim controller (pass BN): low touch sensitivities keep a quick response (the stronger damping applies from 1 up)', () => {
  const sf = G.Physics.sideForce; G.Physics.sideForce = () => 0; const res = [];
  try {
    for (const ts of [0.5, 0.75]) for (const v of [20, 45, 90]) for (const amp of [1, 3, 5]) {
      const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
      const run = G.createRun('zen', S, 'AIMLO' + v), st = run.st, P = run.P; P.fixedSpeed = true; P.v0 = v; st.vs = v;
      const opts = { lethal: false, invincible: true, sens: 1 };
      for (let i = 0; i < 120; i++) G.Physics.step(st, G.Physics.aimSteer(st, P, -amp / 2, ts, 1), G.SIM_DT, P, opts, []);
      const xt = st.x + amp; let t95 = null;
      for (let i = 0; i < 360; i++) {
        G.Physics.step(st, G.Physics.aimSteer(st, P, xt, ts, 1), G.SIM_DT, P, opts, []);
        if (Math.abs(st.x - xt) < 0.05 * amp) { if (t95 === null) t95 = i * G.SIM_DT; } else t95 = null;
      }
      res.push({ ts, v, amp, t95 });
    }
  } finally { G.Physics.sideForce = sf; }
  const bad = res.filter((r) => r.t95 === null || r.t95 > (r.ts < 0.6 ? 0.61 : 0.53));
  ok(!bad.length, JSON.stringify(bad.slice(0, 4)));
});

// ---- 2.1.7: a revive (or a Zen catch) next to a launch ramp ----
// The catch sets the sphere down in the air above its last safe spot. Up to 2.1.6 that spot could be on a launch ramp's
// up-slope: over its last metres the sphere passed the lip without touching, so without the launch, and fell short of the
// landing whatever the player did (a paid revive lost at once; Zen caught the same fall once a second for ever). And every
// catch took 15 % off the speed of the one before, so the third revive of an unranked run could be too slow for any jump.
{
  const upSlope = (tl) => !!(tl && tl.kind === 3 && tl.h1 - tl.h0 > 1e-6);
  // The autopilot rides a course of the given segments. The game's own safe-spot rule is asked at every step (its 0.4 s
  // timer held at zero), so the spot is always the nearest one the rule allows: the worst case. At each launch from an
  // up-slope the jump counts as missed `again` times in a row: the sphere is caught exactly as a revive / a Zen fall does it.
  function rideCatches(seed, params, lethal, again, secs) {
    G.Track.reset(seed, params); G.Track.ensure(600);
    const P = G.Track.P, st = G.Physics.create(P), ev = []; const out = { catches: 0, falls: 0, spots: 0, slopeSpots: 0, rampSpots: 0, dead: '', slowest: 9 };
    let onUp = false, last = st.lastSafe.s, lipS = -1, n = 0;
    for (let i = 0; i < 120 * secs && st.alive; i++) {
      st.safeT = -1;
      G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal }, ev);
      for (const e of ev) if (e[0] === 'recover') out.falls++; // Zen: the game caught a fall of its own
      ev.length = 0;
      if (!st.alive) { out.dead = `${st.cause} at s=${st.s.toFixed(1)} t=${st.t.toFixed(2)} (${(G.Track.rowAt(st.deathS) || {}).seg}), ${out.catches} catches in`; break; }
      if (st.lastSafe.s !== last) { last = st.lastSafe.s; out.spots++; const r = G.Track.rowAt(last), sf = r && G.Track.surface(last, st.lastSafe.x, st.t, r, st.lastSafe.h + 0.01); if (upSlope(sf)) out.slopeSpots++; else if (sf && sf.kind === 3) out.rampSpots++; }
      const up = st.grounded && upSlope(st.tile);
      if (onUp && !st.grounded) { // just launched
        const lip = Math.ceil((st.s - 0.5) / G.ROW) * G.ROW; if (Math.abs(lip - lipS) > 1) { lipS = lip; n = 0; }
        if (n < again) { n++; out.catches++; G.Physics.recover(st); out.slowest = Math.min(out.slowest, st.vs / G.Track.speedWindow(st.s)[0]); }
      }
      onUp = up;
      G.Track.ensure(st.s + 300); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
    }
    return out;
  }
  const COURSES = [
    ['large jumps', { segments: ['bigjump'], d0: 1 }], ['precision jumps', { segments: ['precision'], d0: 1 }],
    ['every jump, fast', { segments: ['bigjump', 'precision', 'launchpad', 'rampchain', 'ramp'], d0: 1, v0: 60, vmax: 95 }],
    ['every jump, slow start', { segments: ['bigjump', 'precision', 'launchpad', 'rampchain', 'ramp'], d0: 0.4 }],
    ['rollers and jumps', { segments: ['rollers', 'bigjump', 'rollbridge', 'precision'], d0: 1 }],
    ['low gravity', { segments: ['bigjump', 'precision'], d0: 1, gravity: 0.6 }], ['high gravity', { segments: ['bigjump', 'precision'], d0: 1, gravity: 1.5 }],
  ];
  t('2.1.7 revive fairness: the last safe spot is never on a ramp\'s up-slope, and a catch right after a launch rides on (one, two, three in a row)', () => {
    for (const [name, params] of COURSES) for (const again of [1, 2, 3]) {
      const r = rideCatches('RF-' + name, params, true, again, 45);
      ok(!r.dead, `${name}, ${again} catch(es) per jump: the autopilot died: ${r.dead}`);
      ok(r.slopeSpots === 0, `${name}: ${r.slopeSpots} of ${r.spots} safe spots on an up-slope`);
      ok(r.catches >= 6 && r.spots > 200, `${name}: the course was really ridden (${r.catches} catches, ${r.spots} spots)`);
      ok(r.slowest >= 0.85 - 1e-9, `${name}, ${again} in a row: set down at ${r.slowest.toFixed(3)} of the course's minimum speed`);
    }
  });
  // review of the 2.1.7 work (reviewer 1, F3): nothing pinned that a ramp tile which does not rise still counts. With
  // every ramp tile left out all tests passed, and a revive would go back further than it has to
  t('2.1.7 a ramp tile that falls or is level is still a safe spot: only a rising one is left out', () => {
    const [name, params] = COURSES.find(([n]) => n === 'rollers and jumps'), r = rideCatches('RD-' + name, params, true, 0, 45);
    ok(!r.dead, r.dead); ok(r.rampSpots >= 200, `${r.rampSpots} of ${r.spots} safe spots on ramp tiles that do not rise`); // (583 of 3,300 when written)
  });
  // On the crest of a roller the two ends of a tile are equally high on paper; the last bit of each comes from the
  // engine's sine. Were it to decide, an iPhone (another engine than the server's) could be set down elsewhere than in the
  // server's re-play, and an honest run with a revive would be refused
  t('2.1.7 a crest is level whatever the last bit of its heights says (a safe spot must not depend on the browser\'s rounding)', () => {
    const [name, params] = COURSES.find(([n]) => n === 'rollers and jumps');
    const ride = (nudge) => { G.Track.reset('RC-' + name, params); G.Track.ensure(600); const P = G.Track.P, st = G.Physics.create(P), ev = [], out = [], done = new Set(); let level = 0, last = st.lastSafe.s;
      for (let i = 0; i < 120 * 45 && st.alive; i++) {
        for (const s of [st.s, st.s + G.ROW]) { const r = G.Track.rowAt(s); if (r && !done.has(r)) { done.add(r); for (const tl of r.tiles) if (tl.kind === 3 && tl.h1 === tl.h0) { tl.h1 += nudge; level++; } } }
        st.safeT = -1; G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0;
        if (st.lastSafe.s !== last) { last = st.lastSafe.s; out.push(last.toFixed(4)); }
        G.Track.ensure(st.s + 300); G.Track.trim(st.s - 30); }
      return { out, level, alive: st.alive }; };
    const plain = ride(0), up = ride(1e-12);
    ok(plain.alive && plain.level > 0 && plain.out.length > 200, `the course has level crests: ${plain.level}, ${plain.out.length} safe spots`);
    ok(plain.out.join() === up.out.join(), `the same safe spots when every level crest rises by a trillionth of a metre: ${plain.out.length} and ${up.out.length}`);
  });
  t('2.1.7 Zen: a catch right after a launch never falls again (no endless catch at a jump)', () => {
    for (const [name, params] of COURSES) for (const again of [1, 3]) {
      const r = rideCatches('RZ-' + name, Object.assign({}, params, { v0: 30, vmax: 30, fixedSpeed: true, lethal: false }), false, again, 45);
      ok(r.falls === 0, `${name}, ${again} catch(es) per jump at the Zen speed: fell ${r.falls} more time(s) after ${r.catches} catches`);
      ok(r.slopeSpots === 0 && r.catches >= 4, `${name} (Zen): ${r.slopeSpots} slope spots, ${r.catches} catches`);
    }
  });
  t('2.1.7 a catch is 15 % slower than its safe spot, never below 85 % of the course\'s minimum speed; a clean ride is never that slow', () => {
    G.Track.reset('SF', {}); G.Track.ensure(4200);
    const P = G.Track.P;
    for (const s of [40, 400, 2000, 3900]) {
      const vmin = G.Track.speedWindow(s)[0], st = G.Physics.create(P, s);
      for (const [vs, want] of [[vmin * 1.2, vmin * 1.2 * 0.85], [vmin, vmin * 0.85], [vmin * 0.9, vmin * 0.85], [vmin * 0.4, vmin * 0.85], [1, vmin * 0.85]]) {
        st.lastSafe = { s, x: 0, vs, h: 0 }; G.Physics.recover(st);
        ok(Math.abs(st.vs - want) < 1e-9, `s=${s}: a spot at ${vs.toFixed(2)} gives ${st.vs.toFixed(3)}, want ${want.toFixed(3)}`);
      }
    }
    // every mode: the speed of every safe spot of a clean ride is above the course's minimum, so a first catch is 85 % of
    // its own speed exactly as before 2.1.7 (the floor only meets a catch that follows a catch, or a bump in Zen)
    const S2 = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
    for (const mode of ['classic', 'hardcore', 'precision', 'rooftop', 'nojump', 'timetrial', 'zen']) {
      const run = G.createRun(mode, S2, 'NAT-' + mode), st = run.st, ev = []; let lo = 9, last = st.lastSafe.s;
      for (let i = 0; i < 120 * 60 && st.alive; i++) {
        G.Physics.step(st, G.Bot.steer(st, run.P), G.SIM_DT, run.P, { lethal: run.lethal }, ev); ev.length = 0;
        if (st.lastSafe.s !== last) { last = st.lastSafe.s; lo = Math.min(lo, st.lastSafe.vs / G.Track.speedWindow(last)[0]); }
        G.Track.ensure(st.s + 300); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
      }
      ok(st.alive && lo >= 1, `${mode}: slowest safe spot of a clean ride at ${lo.toFixed(3)} of the course's minimum speed`);
    }
  });
  // The two cases this was found with, through the game's own run logic and its 0.4 s safe-spot timer: classic seed REPRO17
  // (a Precision jump at 57 s whose ramp held the last safe spot 0.8 m before the lip: the revive died after 0.375 s with
  // any input, 100 shards paid) and Zen seed ZEN6 (a Large jump at 88 s: 19 catches in the next 20 s, 19 m made).
  // reviews of the 2.1.7 work (reviewer 1): the sphere was set down in the middle of the track where it fell, and a zigzag
  // had moved on by up to its own width when it landed. Every safe spot of a course of zigzags is caught; the player does
  // not steer for a quarter of a second (about the time to react), then rides on
  // (the rule is asked twenty times a second here, its 0.4 s timer held back: since 2.1.10 few places inside a zigzag count)
  t('2.1.7 a catch inside a zigzag lands on the track: no steering for 0.25 s does not lose it again', () => {
    for (const [name, par] of [['narrow, fast', { segments: ['zigzag'], d0: 1, v0: 56, vmax: 90 }], ['very fast', { segments: ['zigzag'], d0: 1, v0: 80, vmax: 95 }], ['slow start', { segments: ['zigzag'], d0: 0.4 }]]) {
      G.Track.reset('ZIGCATCH', par); G.Track.ensure(600); const P = G.Track.P, st = G.Physics.create(P), ev = [];
      let last = st.lastSafe.s, spots = 0, aside = 0, beside = 0; const lost = [];
      for (let i = 0; i < 120 * 40 && st.alive; i++) {
        if (i % 6 === 0) st.safeT = -1;
        G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; G.Track.ensure(st.s + 400);
        if (st.lastSafe.s === last) continue; last = st.lastSafe.s; const r = G.Track.rowAt(last); if (!r || r.seg !== 'zigzag') continue; spots++;
        const c = Object.assign({}, st, { lastSafe: Object.assign({}, st.lastSafe) }); G.Physics.recover(c); aside = Math.max(aside, Math.abs(c.x - (r.safe0 + r.safe1) / 2));
        const tile = G.Track.surface(c.s, st.lastSafe.x, c.t, r, st.lastSafe.h + 0.1), off = tile.mv ? G.Track.tileX(tile, c.t) : 0; if (c.x < tile.x0 + off + 0.25 || c.x > tile.x1 + off - 0.25) beside++;
        for (let k = 0; k < 360 && c.alive; k++) { G.Physics.step(c, k < 30 ? 0 : G.Bot.steer(c, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; G.Track.ensure(c.s + 400); }
        if (!c.alive) lost.push(+last.toFixed(1));
      }
      ok(!lost.length, `${name}: ${lost.length} of ${spots} catches fell again, at s = ${lost.slice(0, 6).join(', ')}`);
      // 2.1.10: ... and the sphere waits over the track. In a sharp zigzag the landing point was beside the tile it hangs
      // over, so it stood over the void while the countdown ran, and who steered back to the track on screen fell
      ok(!beside, `${name}: ${beside} of ${spots} catches hang beside the track (2.1.7)`);
      ok(st.alive && spots > 20 && aside > 0.5, `${name}: the course is ridden and its zigzags are caught: ${JSON.stringify({ alive: st.alive, spots, aside })}`);
    }
  });
  // regression review of 2.1.7 (second reviewer): a safe spot counted only near the middle of the course, a strip of 1.8 m
  // on a track of 6.5 m on average, which nobody can see. Whoever rode beside it passed none, and a revive (100 shards) took
  // back up to 616 m that had been ridden safely
  const clampAim = (x, tl) => Math.max(tl.x0 + 0.6, Math.min(tl.x1 - 0.6, x));
  t('2.1.10 safe spots do not ask for the middle of the track: a player beside it is not set back hundreds of metres', () => {
    // a wide course, ridden along either edge: 1.2 m from it, held there as a finger does
    for (const side of [-1, 1]) {
      G.Track.reset('BESIDE', { segments: ['straight', 'gentle', 'steep'], d0: 0.3, obstacles: 0 }); G.Track.ensure(600); const P = G.Track.P, st = G.Physics.create(P), ev = []; let gap = 0, off = 0, n = 0;
      for (let i = 0; i < 120 * 40 && st.alive; i++) {
        const tl = st.tile || G.Track.surface(st.s, 0, st.t), aim = tl ? (side < 0 ? tl.x0 + 1.2 : tl.x1 - 1.2) : 0;
        G.Physics.step(st, G.Physics.aimSteer(st, P, aim, 1, 1), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; G.Track.ensure(st.s + 400);
        const r = G.Track.rowAt(st.s); if (st.t > 2 && r) { n++; gap = Math.max(gap, st.s - st.lastSafe.s); if (st.x < r.safe0 - 0.3 || st.x > r.safe1 + 0.3) off++; }
      }
      ok(st.alive && off > n * 0.8, `the edge is ridden (${side}): ${JSON.stringify({ alive: st.alive, off, n })}`); ok(gap < 60, `never more than 60 m from the last safe spot: ${gap.toFixed(0)} m (${side})`);
    }
    // the case it was found with: Classic EJUV5SRB, one tap to the left at 6,034 m, then nothing pressed until the crash at 6.5 km
    const S2 = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings)), run = G.createRun('classic', S2, 'EJUV5SRB'), st = run.st, ev = []; let tap = 0;
    for (let i = 0; i < 120 * 240 && st.alive; i++) { let k; if (st.s < 6034) k = G.Bot.steer(st, run.P); else k = tap++ < 6 ? -Math.min(1, tap / 6) : 0;
      G.RunSim.step(run, k, { lethal: true, invincible: false, sens: 1 }, ev, []); G.Track.ensure(st.s + 260); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW)); }
    const at = st.s; ok(!st.alive && at > 6250, `rode on for more than 200 m without a key, then crashed: ${at.toFixed(0)} m`); ok(G.RunSim.revive(run), 'revived');
    ok(at - st.s < 100, `set back ${(at - st.s).toFixed(0)} m`);
    ok(run.dist === st.s - 4 && G.Scoring.score(run) === Math.floor(run.dist * run.M.mul + run.bonus), `distance and score are those of the place it goes on from, before the first step: ${run.dist.toFixed(1)} of ${st.s.toFixed(1)}`);
  });
  // ... and they leave time to react. Set down inside a zigzag, a player has a quarter of a second before he must steer, and
  // simulated players with human delays were lost again within two seconds in four of ten cases. A spot counts where half a
  // second of course asks for no steering; inside a long zigzag, after a second and a half, where 0.4 s do, and only after two
  // and a half whatever is there
  t('2.1.10 a safe spot leaves time: the course ahead asks for no steering for half a second, or the last such spot is 1.5 s back', () => {
    const S2 = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings)); let all = 0, calm = 0, late = 0, zig = 0; const lost = [];
    for (const [mode, seed] of [['hardcore', 'WN8CJKRY'], ['classic', 'DKS4LDR6'], ['hardcore', 'LTUT8JKG'], ['rooftop', '28VD6JYM']]) {
      const run = G.createRun(mode, S2, seed), st = run.st, P = run.P, ev = []; let last = st.lastSafe.s, lastVs = st.lastSafe.vs;
      for (let i = 0; i < 120 * 60 && st.alive; i++) {
        G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; G.Track.ensure(st.s + 420); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
        const L = st.lastSafe; if (L.s === last) continue; const back = L.s - last; last = L.s; lastVs = L.vs; all++; const r = G.Track.rowAt(L.s); if (r.seg === 'zigzag') zig++;
        if (back > lastVs * 1.5) { late++; continue; } calm++;
        const c = Object.assign({}, st, { lastSafe: Object.assign({}, L) }); G.Physics.recover(c);
        for (let k = 0; k < 300 && c.alive; k++) { G.Physics.step(c, k < 42 ? 0 : G.Bot.steer(c, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; G.Track.ensure(c.s + 400); } // nothing pressed for 0.35 s
        if (!c.alive) lost.push(`${mode} ${seed} ${L.s.toFixed(0)} m (${r.seg})`);
      }
      ok(st.alive, `${mode} ${seed}: ridden for a minute`);
    }
    ok(!lost.length, `${lost.length} of ${calm} lost with nothing pressed for 0.35 s: ${lost.slice(0, 5).join(', ')}`);
    ok(calm > 200 && zig > 0 && late < all * 0.2, `most spots are calm ones: ${JSON.stringify({ all, calm, late, zig })}`);
  });
  // second review of 2.1.10: the corridor that no obstacle reaches is the tunnel floor's. On the roof above it a block could
  // stand where the sphere was set down (week 2026-W12, 1,443 m; 1 of 40 spots in Practice with Rooftop obstacles)
  t('2.1.10 a safe spot on a tunnel\'s roof is never in a block of that roof, nor right in front of one', () => {
    const S2 = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings)), f = G.MODES.rooftop.params; let spots = 0, roof = 0, blocks = 0; const bad = [];
    for (const v0 of [26, 40]) for (let sd = 0; sd < 6; sd++) {
      G.MODES.rooftop.params = () => ({ v0, vmax: 74, accel: 1, bias: { tunnel: 6, air: 1.5 }, tunnelVariant: 'roofobs', segments: ['tunnel'], d0: 0.6 });
      const run = G.createRun('rooftop', S2, 'RO' + sd); G.MODES.rooftop.params = f; const st = run.st, P = run.P, ev = []; let last = st.lastSafe.s;
      while (st.alive && st.t < 14) { // on the roofs, from side to side: the blocks stand beside the route
        const tl = st.tile, aim = tl && tl.roof ? clampAim((tl.x0 + tl.x1) / 2 + Math.sin(st.t * 2) * 0.8, tl) : 0; if (G.Bot.wantJump(st, P)) G.Physics.requestJump(st);
        G.Physics.step(st, tl && tl.roof ? G.Physics.aimSteer(st, P, aim, 1, 1) : G.Bot.steer(st, P, true), G.SIM_DT, P, { lethal: true, invincible: true }, ev); ev.length = 0; G.Track.ensure(st.s + 420); G.Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * G.ROW));
        const L = st.lastSafe; if (L.s === last) continue; last = L.s; spots++; if (L.h < 1) continue; roof++;
        const c = Object.assign({}, st, { lastSafe: Object.assign({}, L) }); G.Physics.recover(c); const i0 = Math.floor(L.s / G.ROW), land = L.s + c.vs * Math.sqrt(1.2 / G.PHYS.GRAV);
        for (let i = i0 - 2; i * G.ROW < land + 1; i++) { const q = G.Track.row(i); if (q) for (const o of q.obs) if (o.roof) { blocks++; const os = q.s0 + o.so; for (const s of [L.s, Math.min(land, Math.max(L.s, os))]) if (G.Physics._obsDist(o, os, Object.assign({}, c, { s, h: L.h })) < 0) bad.push(`RO${sd} ${v0}: ${L.s.toFixed(1)} m`); } }
      }
    }
    ok(!bad.length, `${bad.length} of ${roof} in a block: ${bad.slice(0, 5).join(', ')}`); ok(roof > 60 && blocks > 20, `roofs are ridden, and blocks are near: ${JSON.stringify({ spots, roof, blocks })}`);
  });
  t('2.1.10 a catch ends the boost: neither its speed nor its display (boostT, the stripes of the speed bar) goes on', () => {
    G.Track.reset('BOOSTEND'); G.Track.ensure(400); const P = G.Track.P, st = G.Physics.create(P), ev = [];
    for (let i = 0; i < 240; i++) { G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev); ev.length = 0; G.Track.ensure(st.s + 200); }
    st.boostAdd = 9; st.boostT = 1.2; G.Physics.recover(st); eq([st.boostAdd, st.boostT], [0, 0]);
  });
  t('2.1.7 the reported cases: classic REPRO17 revives into a ridable spot, Zen ZEN6 goes on after its fall', () => {
    const S2 = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings)), opts = (run) => ({ lethal: run.lethal, invincible: false, sens: 1 });
    const step = (run, sv, ev) => { G.RunSim.step(run, sv, opts(run), ev, []); G.Track.ensure(run.st.s + 260); G.Track.trim(Math.min(run.st.s - 30, run.st.lastSafe.s - 2 * G.ROW)); };
    const jumpLaunch = (run) => { const r = run.st.row; return !run.st.grounded && r && (r.seg === 'bigjump' || r.seg === 'precision'); };
    { // classic: ride to the Precision jump at 57 s, miss the landing, revive, ride on
      const run = G.createRun('classic', S2, 'REPRO17'), st = run.st, ev = [];
      while (st.alive && !(st.t > 57 && jumpLaunch(run)) && st.t < 70) step(run, G.Bot.steer(st, run.P), ev);
      ok(st.alive && st.t < 60, 'reached the Precision jump: t=' + st.t.toFixed(2));
      while (st.alive && st.t < 75) step(run, -1, ev); // full left lock from the launch on
      ok(!st.alive && st.cause === 'fall', 'the landing was missed: ' + st.cause);
      ok(G.RunSim.revive(run), 'revived'); const t0 = st.t, r0 = G.Track.rowAt(st.s);
      ok(!upSlope(G.Track.surface(st.s, st.x, st.t, r0, st.h)), 'not set down above an up-slope');
      while (st.alive && st.t < t0 + 8) step(run, G.Bot.steer(st, run.P), ev);
      ok(st.alive, `rides on after the revive (died after ${(st.t - t0).toFixed(3)} s: ${st.cause})`);
    }
    { // Zen: ride to the Large jump at 88 s, miss the landing once, then steer properly for 20 s
      const run = G.createRun('zen', S2, 'ZEN6'), st = run.st, ev = [];
      while (!(st.t > 88 && jumpLaunch(run)) && st.t < 95) step(run, G.Bot.steer(st, run.P), ev);
      ok(st.t < 90, 'reached the Large jump: t=' + st.t.toFixed(2));
      const rec0 = run.recovers; while (run.recovers === rec0 && st.t < 100) step(run, -1, ev);
      ok(run.recovers === rec0 + 1, 'fell once');
      const s0 = st.s, t0 = st.t; while (st.t < t0 + 20) step(run, G.Bot.steer(st, run.P), ev);
      ok(run.recovers === rec0 + 1 && st.s - s0 > 500, `Zen goes on: ${run.recovers - rec0 - 1} more catches, ${(st.s - s0).toFixed(0)} m in 20 s`);
    }
  });
}

// 2.1.7: hand-edited saves that made the migration throw (the save was then treated as unreadable), and the Daily's own
// fields, which were not cleaned like the Weekly's (both waited for a release that changes the game logic's revision)
t('2.1.7 saves: settings that are no object and a version that is no number are read as absent; a negative Daily best or attempt count is cleaned', () => {
  let d;
  for (const bad of ['x', 5, true, [1, 2]]) {
    d = null; try { d = G.Save.validate({ v: 0, settings: bad, volume: 0.25, themeId: 'prism' }); } catch (e) { ok(false, 'settings ' + JSON.stringify(bad) + ' threw: ' + e.message); }
    ok(d && d.settings.audio.master === 0.25 && d.theme.current === 'prism' && d.settings.controls.sensitivity === G.DEFAULT_SAVE.settings.controls.sensitivity, 'legacy save with settings ' + JSON.stringify(bad) + ': volume and theme kept, the rest default');
  }
  for (const v of [{ toString: 1 }, { valueOf: 1, toString: 2 }, [], null, undefined, NaN]) {
    d = null; try { d = G.Save.validate({ v, records: { classic: 1234 }, wallet: { shards: 7, earned: 7, spent: 0 } }); } catch (e) { ok(false, 'version ' + JSON.stringify(v) + ' threw: ' + e.message); }
    ok(d && d.records.classic && d.records.classic.best === 1234 && d.wallet.shards === 7, 'a version that is no number: read as the oldest layout, record and wallet kept');
  }
  ok(G.Save.validate({ v: '2', records: { classic: { best: 50 } } }).records.classic.best === 50, 'a version written as text still counts');
  d = G.Save.validate({ daily: { date: 'yesterday', best: -500, attempts: -3.5, history: { '2026-12-01': -40, '2026-12-02': 900, 'x': 5 } } });
  ok(d.daily.date === '' && d.daily.best === 0 && d.daily.attempts === 0 && d.daily.history['2026-12-01'] === 0 && d.daily.history['2026-12-02'] === 900 && !('x' in d.daily.history), 'Daily fields cleaned: ' + JSON.stringify(d.daily));
  d = G.Save.validate({ daily: { date: '2026-12-24', best: 4321.5, attempts: 3, history: { '2026-12-24': 4321.5 } } });
  ok(d.daily.date === '2026-12-24' && d.daily.best === 4321.5 && d.daily.attempts === 3 && d.daily.history['2026-12-24'] === 4321.5, 'a sound Daily entry is kept as it is: ' + JSON.stringify(d.daily));
});

// 2.1.7 (review of the 2.1.7 work): the sound is off for the length of a rewarded ad; a write or an export made meanwhile
// stored "muted", and a page closed during the ad came back silent
t('2.1.7 saves: a mute that is only held for an ad is stored and exported as "not muted", and stays on in memory', () => {
  const prev = G.Save.data, D = G.Save.validate({}); G.Save.data = D;
  try {
    const exp = () => JSON.parse(G.Save.exportText()).save.settings.audio.muted;
    D.settings.audio.muted = true; G.Save.heldMute = true;
    ok(exp() === false && D.settings.audio.muted === true, 'held: exported as not muted, still muted in memory');
    G.Save.write(); ok(JSON.parse(G.Store.mem['prism-descent-save']).settings.audio.muted === false && D.settings.audio.muted === true, 'held: stored as not muted, still muted in memory');
    let threw = false; try { G.Save._asStored(() => { throw new Error('x'); }); } catch (e) { threw = true; }
    ok(threw && D.settings.audio.muted === true, 'a failing write puts the held mute back');
    G.Save.heldMute = false;
    ok(exp() === true, 'not held: the player\'s own mute is exported');
    G.Save.write(); ok(JSON.parse(G.Store.mem['prism-descent-save']).settings.audio.muted === true, 'not held: the player\'s own mute is stored');
    D.settings.audio.muted = false; G.Save.heldMute = true;
    ok(exp() === false && D.settings.audio.muted === false, 'held with the sound on: nothing changes');
  } finally { G.Save.heldMute = false; G.Save.data = prev; }
});

// page.waitForFunction takes the promise of an async function for "yes": the wait ends at once and checks nothing. Three new checks of the kept
// page were blind that way (2.5.1). tests/deploy.js has a helper that really waits (until). tests/publisher.js checks the same thing again after its one
t('2.5.1 no test waits with an async function, which waits for nothing', () => {
  const fs = require('fs'), path = require('path'), top = path.join(__dirname, '..'), found = [];
  const look = (dir) => { for (const f of fs.readdirSync(path.join(top, dir), { withFileTypes: true })) { const g = dir + '/' + f.name; if (f.isDirectory()) { if (!/^(out|\.shots|node_modules)$/.test(f.name)) look(g); } else if (/\.js$/.test(f.name) && g !== 'tests/unit.js') for (const m of fs.readFileSync(path.join(top, g), 'utf8').matchAll(/waitForFunction\(\s*async/g)) found.push(g); } };
  look('tests'); look('tools');
  ok(found.join() === 'tests/publisher.js', 'waits with an async function: ' + found.join());
});

// tests/iphone/play.js said "7 ok, 1 failed" and ended with 0, so its job was green although not one touch had been tried (2.5.2). A script that
// counts failures says so to whoever started it. (race.js ends with 0 where it was only asked to write its links)
t('2.5.2 no test script ends well whatever has failed', () => {
  const fs = require('fs'), path = require('path'), top = path.join(__dirname, '..'), found = [];
  const look = (dir) => { for (const f of fs.readdirSync(path.join(top, dir), { withFileTypes: true })) { const g = dir + '/' + f.name; if (f.isDirectory()) { if (!/^(out|\.shots|node_modules)$/.test(f.name)) look(g); } else if (/\.js$/.test(f.name) && g !== 'tests/unit.js') for (const l of fs.readFileSync(path.join(top, g), 'utf8').split('\n')) if (/process\.exit\(0?\)|process\.exitCode = 0/.test(l) && !/links: .* written/.test(l)) found.push(g); } };
  look('tests');
  ok(!found.length, 'ends with 0 whatever failed: ' + found.join());
});

console.log(`unit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
