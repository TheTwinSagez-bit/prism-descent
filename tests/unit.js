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
t('25+ themed presets (+ accessibility)', () => { ok(G.PRESETS.length >= 26, 'presets ' + G.PRESETS.length); });
const REQUIRED = ['Toxic Green', 'Blood Moon', 'Arctic Ice', 'Midnight Purple', 'Solar Flare', 'Cyberpunk', 'Ocean Depths', 'Cotton Candy', 'Golden Eclipse', 'Monochrome', 'Inferno', 'Radioactive', 'Vaporwave', 'Cherry Blossom', 'Deep Space', 'Electric Blue', 'Blackout', 'Whiteout', 'Emerald City', 'Crimson Void', 'Tropical Sunset', 'Aurora Borealis', 'Amethyst Storm', 'Holographic', 'Rainbow Rush'];
t('all required preset names exist', () => { for (const n of REQUIRED) ok(G.PRESETS.some((p) => p.name === n), n); });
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
t('save defaults valid', () => { const d = G.Save.validate({}); eq(d.v, 2); ok(d.settings.controls.keys.left.includes('KeyA')); });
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
t('25 segment types', () => { ok(G.SEGMENTS.length >= 25); });
t('deterministic seeds', () => {
  const sig = (seed) => { G.Track.reset(seed, {}); G.Track.ensure(3000); return G.Track.rows.slice(0, 1400).map((r) => r.seg + r.tiles.length + r.obs.length + r.safe0.toFixed(3)).join('|'); };
  eq(sig('ABC'), sig('ABC')); ok(sig('ABC') !== sig('ABD'));
});
t('all segment types appear', () => {
  const seen = new Set();
  for (let i = 0; i < 6 && seen.size < 25; i++) { G.Track.reset('ALL' + i, { d0: 1 }); G.Track.ensure(30000); for (const r of G.Track.rows) seen.add(r.seg); }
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

console.log(`unit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
