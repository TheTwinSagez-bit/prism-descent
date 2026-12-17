// themes.js — theme schema, built-in presets, validation, compact share codes.
'use strict';

// Every customisable colour. ORDER MATTERS: theme codes pack fields in this order. Append only.
const THEME_COLORS = [
  // PLAYER
  ['ballPrimary', 'Sphere primary', 'player'], ['ballSecondary', 'Sphere secondary', 'player'],
  ['ballOutline', 'Sphere outline', 'player'], ['ballGrid', 'Sphere grid', 'player'],
  ['ballGlow', 'Sphere glow', 'player'], ['trail', 'Trail', 'player'], ['trail2', 'Trail secondary', 'player'],
  ['particles', 'Particles', 'player'], ['landFx', 'Landing effect', 'player'], ['deathFx', 'Death effect', 'player'],
  // TRACK
  ['trackPrimary', 'Surface primary', 'track'], ['trackSecondary', 'Surface secondary', 'track'],
  ['trackGrid', 'Grid lines', 'track'], ['trackBorder', 'Platform borders', 'track'],
  ['trackUnder', 'Platform undersides', 'track'], ['trackGlow', 'Track glow', 'track'],
  ['ramp', 'Ramps', 'track'], ['tunnel', 'Open-tunnel ribs', 'tunnel'], ['boost', 'Speed boosts', 'track'],
  // ENVIRONMENT
  ['sky', 'Sky', 'env'], ['horizon', 'Horizon', 'env'], ['fog', 'Fog', 'env'], ['skyline', 'Skyline', 'env'],
  ['buildingEdge', 'Building outlines', 'env'], ['windows', 'Building windows', 'env'], ['stars', 'Stars', 'env'],
  ['ambient', 'Ambient light', 'env'], ['sun', 'Directional light', 'env'], ['envParticles', 'Ambient particles', 'env'],
  // OBSTACLES
  ['hazard', 'Hazard primary', 'hazard'], ['hazard2', 'Hazard secondary', 'hazard'], ['warning', 'Warning markers', 'hazard'],
  ['moving', 'Moving obstacles', 'hazard'], ['hazardEdge', 'Hazard outlines', 'hazard'], ['hazardGlow', 'Hazard glow', 'hazard'],
  // INTERFACE
  ['hudAccent', 'HUD accent', 'ui'], ['menuAccent', 'Menu accent', 'ui'], ['button', 'Buttons', 'ui'],
  ['score', 'Score', 'ui'], ['speedo', 'Speedometer', 'ui'], ['text', 'Text', 'ui'], ['panel', 'Panels', 'ui'],
  // added in 1.1 — appended so version-1 theme codes keep their byte layout
  ['jumpFx', 'Jump effect', 'player'],
  // added with rideable tunnels (code version 3)
  ['tunnelExt', 'Tunnel exterior', 'tunnel'], ['tunnelInt', 'Tunnel interior', 'tunnel'], ['roof', 'Rooftop surface', 'tunnel'],
  ['roofGrid', 'Rooftop grid', 'tunnel'], ['tunnelLight', 'Tunnel lighting', 'tunnel'], ['tunnelEdge', 'Entrance outlines', 'tunnel'],
  ['roofEdge', 'Rooftop edge glow', 'tunnel'],
];
// Non-colour numeric fields: [key, label, category, min, max, step, default]
const THEME_RANGES = [
  ['ballAlpha', 'Sphere opacity', 'player', 0.2, 1, 0.01, 1],
  ['ballGlowAmt', 'Sphere glow intensity', 'player', 0, 1.5, 0.01, 0.6],
  ['trackGlowAmt', 'Track glow intensity', 'track', 0, 1.5, 0.01, 0.5],
  ['fogDensity', 'Fog density', 'env', 0, 0.04, 0.0005, 0.011],
  ['hazardGlowAmt', 'Hazard glow intensity', 'hazard', 0, 1.5, 0.01, 0.5],
  ['uiAlpha', 'Interface opacity', 'ui', 0.35, 1, 0.01, 0.86],
];
const THEME_CATS = [['player', 'Player'], ['track', 'Track'], ['tunnel', 'Tunnels'], ['env', 'Environment'], ['hazard', 'Obstacles'], ['ui', 'Interface']];
const COLOR_KEYS = THEME_COLORS.map((c) => c[0]);
const COLOR_KEYS_V1 = COLOR_KEYS.slice(0, COLOR_KEYS.indexOf('jumpFx')); // layout of PD1 codes with version byte 1
const COLOR_KEYS_V2 = COLOR_KEYS.slice(0, COLOR_KEYS.indexOf('jumpFx') + 1); // version byte 2
const TUNNEL_KEYS = COLOR_KEYS.slice(COLOR_KEYS.indexOf('tunnelExt'));
// tunnel colours derived from a theme's other colours (themes and codes made before tunnels were rideable)
function deriveTunnelColors(c, light) {
  const M = Color.mix;
  if (light == null) light = Color.lum(c.sky) > 0.35;
  return {
    tunnelExt: M(c.tunnel, c.trackUnder, 0.45), tunnelInt: M(c.trackUnder, c.tunnel, 0.3), roof: M(c.trackPrimary, c.tunnel, 0.5),
    roofGrid: M(c.trackGrid, c.ramp, 0.45), tunnelLight: M(c.trackGlow, '#ffffff', 0.35), tunnelEdge: c.ramp, roofEdge: M(c.ramp, '#ffffff', 0.2),
  };
}
const RANGE_KEYS = THEME_RANGES.map((r) => r[0]);

// Build a complete theme from a handful of anchor colours; anything given in `o` overrides.
function makeTheme(name, a, o = {}) {
  const light = Color.lum(a.sky) > 0.35;
  const M = Color.mix;
  const c = {
    ballPrimary: a.ball, ballSecondary: a.ball2, ballOutline: a.ball2, ballGrid: M(a.ball2, a.ball, 0.25), ballGlow: a.ball,
    trail: a.ball, trail2: a.acc, particles: M(a.ball, '#ffffff', 0.3), landFx: a.acc, deathFx: a.haz, jumpFx: M(a.acc, a.ball, 0.45),
    trackPrimary: a.trk, trackSecondary: a.trk2, trackGrid: a.grid, trackBorder: a.brd, trackUnder: M(a.trk, light ? '#556070' : '#000000', 0.55),
    trackGlow: a.brd, ramp: a.acc, tunnel: M(a.grid, a.sky, 0.35), boost: M(a.acc, '#ffffff', 0.25),
    sky: a.sky, horizon: a.hor, fog: a.fog || M(a.sky, a.hor, 0.55), skyline: M(a.sky, light ? '#7a8090' : '#000000', 0.35),
    buildingEdge: M(a.grid, a.sky, 0.3), windows: M(a.brd, '#ffffff', 0.2), stars: light ? M(a.hor, '#ffffff', 0.7) : M('#ffffff', a.acc, 0.25),
    ambient: M(a.hor, '#ffffff', 0.55), sun: M('#ffffff', a.hor, 0.2), envParticles: M(a.acc, '#ffffff', 0.3),
    hazard: a.haz, hazard2: a.haz2, warning: M(a.haz, '#ffffff', 0.15), moving: M(a.haz, a.haz2, 0.3),
    hazardEdge: Color.lum(a.haz) > 0.4 ? '#111111' : '#ffffff', hazardGlow: a.haz,
    hudAccent: a.acc, menuAccent: a.acc, button: M(a.acc, light ? '#ffffff' : a.sky, 0.8), score: light ? '#141420' : '#ffffff',
    speedo: a.acc, text: light ? '#15131f' : '#f5f3ff', panel: light ? M(a.sky, '#ffffff', 0.7) : M(a.sky, '#05040a', 0.55),
  };
  Object.assign(c, o.colors || {});
  const tun = deriveTunnelColors(c, light);
  for (const k in tun) if (!(o.colors && o.colors[k])) c[k] = tun[k];
  const ranges = {};
  THEME_RANGES.forEach((r) => { ranges[r[0]] = r[6]; });
  Object.assign(ranges, o.ranges || {});
  const gradient = o.gradient || [{ p: 0, c: c.horizon }, { p: 0.45, c: M(c.horizon, c.sky, 0.65) }, { p: 1, c: c.sky }];
  return { id: o.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, builtIn: true, colors: c, ranges, gradient, rainbow: { keys: o.rainbow || [], speed: o.rainbowSpeed || 0.6 }, tags: o.tags || [] };
}

const T = (name, sky, hor, trk, trk2, grid, brd, ball, ball2, haz, haz2, acc, o) => makeTheme(name, { sky, hor, trk, trk2, grid, brd, ball, ball2, haz, haz2, acc }, o);
const PRESETS = [
  T('Prism', '#120c2c', '#ff7a6b', '#f6f1ff', '#e6dcfb', '#b9a8ff', '#ff4fa0', '#ff8a1f', '#36e2d0', '#2a1a55', '#ff8f3d', '#36e2d0', { colors: { fog: '#4a2450', trackUnder: '#3a2a66' }, ranges: { fogDensity: 0.009 } }),
  T('Toxic Green', '#020a03', '#0d2a10', '#07140a', '#0b1d0e', '#39ff6a', '#9dff3a', '#c6ff3d', '#0a3a12', '#ff2f6d', '#2a0010', '#6dff4f'),
  T('Blood Moon', '#12020a', '#5c0a14', '#1b0508', '#260a0e', '#ff3b3b', '#ff8a5c', '#ffd0c0', '#a3001b', '#ffe14a', '#3a0000', '#ff4040', { colors: { stars: '#ffb0a0' } }),
  T('Arctic Ice', '#8fcbf0', '#eef8ff', '#f4fbff', '#d9eefb', '#7cc0ea', '#1f78b4', '#ff5a7a', '#ffffff', '#12355b', '#ff9f1c', '#1f78b4', { ranges: { fogDensity: 0.014 } }),
  T('Midnight Purple', '#07031a', '#2a1060', '#120a2e', '#1a0f40', '#9b6bff', '#d4a8ff', '#f0e6ff', '#6a2cff', '#ff4fa3', '#24072f', '#b48cff'),
  T('Solar Flare', '#3a0f00', '#ff8a00', '#2b1405', '#3a1c08', '#ffb000', '#ffe36e', '#fff4c2', '#ff5a00', '#00d0ff', '#002a3a', '#ffb000', { ranges: { trackGlowAmt: 0.8 } }),
  T('Cyberpunk', '#0b0420', '#ff2a6d', '#120826', '#1a0b33', '#05d9e8', '#ff2a6d', '#f9f871', '#05d9e8', '#ff2a6d', '#f9f871', '#05d9e8', { colors: { windows: '#f9f871', buildingEdge: '#05d9e8' } }),
  T('Ocean Depths', '#000d1a', '#00334d', '#002233', '#003044', '#00c2c7', '#7af5ff', '#ffcf56', '#006c7a', '#ff6b4a', '#200a00', '#3de0e6', { ranges: { fogDensity: 0.02 } }),
  T('Cotton Candy', '#ffd1ec', '#c7e9ff', '#fff5fb', '#ffe3f3', '#ff8fcf', '#3d9be0', '#8a5cff', '#ffffff', '#3a1f5c', '#ffd84d', '#ff6fbf', { colors: { speedo: '#c2187f' } }),
  T('Golden Eclipse', '#050403', '#3d2a05', '#120e06', '#1c1508', '#d4a017', '#ffe08a', '#fff1b8', '#8a6400', '#ff4a2a', '#2a0800', '#e8b923'),
  T('Monochrome', '#0e0e0e', '#3a3a3a', '#1a1a1a', '#222222', '#8a8a8a', '#ffffff', '#ffffff', '#444444', '#ffffff', '#000000', '#ffffff', { colors: { hazardEdge: '#000000', stars: '#ffffff' } }),
  T('Inferno', '#1a0200', '#b32400', '#240600', '#320a00', '#ff4800', '#ffb200', '#ffef9e', '#ff3000', '#1affd5', '#001a14', '#ff6a00', { ranges: { trackGlowAmt: 0.9 } }),
  T('Radioactive', '#0d0f00', '#3d4a00', '#141a00', '#1c2400', '#d9ff00', '#f6ff7a', '#d9ff00', '#1a1a1a', '#ff00a8', '#2a0020', '#d9ff00', { colors: { ballOutline: '#d9ff00', ballGlow: '#d9ff00', trail: '#d9ff00' } }),
  T('Vaporwave', '#2b0f54', '#ff6ad5', '#1d0b3a', '#290f4f', '#8cf6ff', '#ff6ad5', '#fffb96', '#01cdfe', '#05ffa1', '#3b0b5c', '#ff71ce'),
  T('Cherry Blossom', '#fff0f3', '#ffd6e0', '#fdf6f0', '#f8e6ea', '#f49ab3', '#c2185b', '#5a3a2e', '#ffb7c5', '#3b2a4a', '#ffe066', '#e05a8a'),
  T('Deep Space', '#000005', '#0a0a2a', '#05051a', '#0a0a24', '#4a6cff', '#a6b8ff', '#ffffff', '#4a6cff', '#ff7a00', '#200a00', '#7d95ff', { ranges: { fogDensity: 0.006 } }),
  T('Electric Blue', '#000a1f', '#003c8f', '#00122e', '#001a40', '#00a2ff', '#7fe0ff', '#ffffff', '#00a2ff', '#ffdd00', '#3a2a00', '#29b6ff', { ranges: { trackGlowAmt: 0.9 } }),
  T('Blackout', '#000000', '#050505', '#000000', '#070707', '#2a2a2a', '#e0e0e0', '#ffffff', '#000000', '#ff1a1a', '#000000', '#ffffff', { colors: { ballOutline: '#ffffff', stars: '#555555' } }),
  T('Whiteout', '#ffffff', '#f0f0f0', '#ffffff', '#f2f2f2', '#c8c8c8', '#202020', '#ff2d55', '#ffffff', '#111111', '#ffcc00', '#222222', { colors: { ballOutline: '#202020' } }),
  T('Emerald City', '#001a0f', '#00663d', '#002616', '#00331e', '#00e676', '#b9ffd9', '#ffd700', '#00a85a', '#ff3d71', '#33000f', '#2bff9a'),
  T('Crimson Void', '#050000', '#2a0005', '#0a0003', '#140006', '#dc143c', '#ff6b81', '#ffffff', '#dc143c', '#f5f5f5', '#400010', '#ff2a4f'),
  T('Tropical Sunset', '#2d1b69', '#ff7e5f', '#fff1d6', '#ffe2b8', '#ff9a5a', '#fff1a8', '#1fb5a5', '#ffffff', '#3a1c71', '#ffd200', '#ff7e5f', { colors: { trackUnder: '#7a3a50' } }),
  T('Aurora Borealis', '#020b1a', '#0a3a4a', '#06121f', '#0a1a2c', '#3dffb0', '#b48cff', '#e8fff6', '#3dffb0', '#ff5c8a', '#2a0614', '#5cffc8', { rainbow: ['horizon'], rainbowSpeed: 0.15 }),
  T('Amethyst Storm', '#140a24', '#4b2a78', '#1e1033', '#281645', '#b57bff', '#e8d0ff', '#ffe66d', '#7a3cff', '#48f0ff', '#0a2a30', '#c79bff'),
  T('Holographic', '#dfe8ff', '#ffe0f7', '#f2f4ff', '#e6ecff', '#9bb8ff', '#7f9cff', '#8a5cff', '#ff9cf2', '#2b1d52', '#ffe46b', '#8a7dff', { rainbow: ['trackBorder', 'ballSecondary', 'trail2'], rainbowSpeed: 0.35 }),
  T('Rainbow Rush', '#10061f', '#3a0d5c', '#120a22', '#1a0f30', '#ff3b3b', '#ffd23b', '#ffffff', '#ff3b3b', '#ffffff', '#000000', '#ff3bd2', { rainbow: ['trackGrid', 'trackBorder', 'ballSecondary', 'trail', 'trail2', 'hudAccent', 'buildingEdge'], rainbowSpeed: 1, colors: { hazardEdge: '#000000' } }),
  // added in 1.4 (original palettes)
  T('Glacier Mint', '#bfeee6', '#f2fffb', '#f7fffd', '#e3f7f1', '#5cc9b0', '#167a6a', '#ff5d73', '#ffffff', '#1d3557', '#ffb703', '#169c86'),
  T('Desert Mirage', '#3b1f2b', '#f4a261', '#2a1a14', '#38241b', '#e9c46a', '#f4a261', '#2ec4b6', '#fefae0', '#e63946', '#3b0d11', '#e9c46a'),
  T('Neon Jungle', '#020d06', '#0c3b1c', '#06160b', '#0a2212', '#00ff9c', '#ff3cac', '#ffe600', '#00ff9c', '#ff3cac', '#2b0018', '#00ff9c'),
  T('Lavender Dusk', '#2b2350', '#c9a7eb', '#1d1838', '#272048', '#b39cff', '#ffc6ff', '#ffd166', '#ffffff', '#ff5d8f', '#30102a', '#c9a7eb'),
  T('Copper Forge', '#140a05', '#6b2d0f', '#1c110b', '#2a1810', '#ff8c42', '#ffb26b', '#4ee1ff', '#ffffff', '#ffd23f', '#3a1500', '#ff8c42'),
  T('Sea Glass', '#0f3b47', '#7fd1c7', '#e8f6f3', '#d2eeea', '#3aa6a0', '#063f40', '#ff6f59', '#ffffff', '#123c50', '#ffcf56', '#3aa6a0', { colors: { speedo: '#ffffff' } }),
  T('Midnight Circuit', '#00040f', '#001a33', '#000a17', '#03142a', '#00b4ff', '#39ff14', '#ff2e88', '#00b4ff', '#ffea00', '#2a2400', '#00b4ff'),
  T('Peach Fuzz', '#ffd6c2', '#fff1e8', '#fff8f3', '#ffe9dc', '#ff9e7a', '#e0607e', '#5b5fc7', '#ffffff', '#3d2c5c', '#ffb84d', '#e0607e'),
  T('Thunderhead', '#1b1f2a', '#4a5568', '#20252f', '#2a303c', '#9fb3c8', '#f6e05e', '#f6e05e', '#ffffff', '#fc5c65', '#2d0a0d', '#9fb3c8'),
  T('Koi Pond', '#062a3a', '#1b6f8a', '#0a3344', '#0e3f53', '#5ec8e5', '#ff7b39', '#ff7b39', '#ffffff', '#ffe066', '#4a1f00', '#5ec8e5'),
  T('Mono Red', '#0a0a0a', '#2a2a2a', '#111111', '#191919', '#e10600', '#ffffff', '#ffffff', '#e10600', '#e10600', '#300000', '#e10600'),
  T('Lime Soda', '#e9ffd1', '#fbfff2', '#fbfff5', '#eefbdc', '#8bd346', '#2f7d1c', '#ff4f8b', '#ffffff', '#24324a', '#ffb000', '#4caf27'),
  T('Ultraviolet', '#0b0018', '#2a0050', '#120022', '#1a0033', '#c04bff', '#00f0ff', '#00f0ff', '#ffffff', '#ff2079', '#300012', '#c04bff'),
  T('Rust Belt', '#2b1d16', '#8a5a3c', '#3a2a20', '#46342a', '#d9895b', '#f2c29b', '#7dd3fc', '#ffffff', '#ffd54f', '#40220f', '#d9895b'),
  T('Snowfield', '#cfe2f3', '#ffffff', '#ffffff', '#eef4fa', '#9ab8d6', '#3d6c9e', '#e63946', '#ffffff', '#1d2d44', '#ff9f1c', '#3d6c9e'),
  T('Abyssal Glow', '#000814', '#001d3d', '#00101f', '#001629', '#00f5d4', '#9b5de5', '#f15bb5', '#00f5d4', '#fee440', '#2b2600', '#00f5d4'),
  T('Sakura Night', '#1a0b16', '#4a1d3a', '#1f0f1b', '#2a1424', '#ff8fc8', '#ffd1e8', '#9fffe0', '#ffffff', '#ff5470', '#330a14', '#ff8fc8'),
  T('Gold Rush', '#120d00', '#4d3800', '#1a1300', '#241b00', '#ffcc00', '#fff1a8', '#00e0ff', '#ffffff', '#ff4040', '#330000', '#ffcc00'),
  T('Citrus Pop', '#fff1c1', '#fffaf0', '#fffdf7', '#fff3d6', '#ff9f1c', '#e0475b', '#2a7de1', '#ffffff', '#2b2d42', '#ff595e', '#ff9f1c', { colors: { speedo: '#c2410c' } }),
  T('Static Noise', '#1e1e1e', '#3c3c3c', '#2b2b2b', '#333333', '#8c8c8c', '#dcdcdc', '#f5f5f5', '#7a7a7a', '#ff3b3b', '#330000', '#bdbdbd'),
  T('Volcanic Glass', '#080404', '#3d0c02', '#120808', '#1c0c0a', '#ff4d00', '#ffb000', '#55f7ff', '#ffffff', '#ffe14d', '#3a1a00', '#ff4d00'),
  // accessibility presets
  T('Deutan / Protan Safe', '#0b1b33', '#2b4a7a', '#10203a', '#162a4a', '#56b4e9', '#f0e442', '#ffffff', '#0072b2', '#e69f00', '#000000', '#56b4e9', { tags: ['colorblind'], colors: { hazardEdge: '#000000' } }),
  T('Tritan Safe', '#1a0a0a', '#4a1a1a', '#1c1414', '#261a1a', '#cc79a7', '#ffffff', '#ffffff', '#009e73', '#d55e00', '#000000', '#cc79a7', { tags: ['colorblind'] }),
  T('High Contrast', '#000000', '#000000', '#000000', '#000000', '#ffffff', '#ffff00', '#00ffff', '#000000', '#ff0000', '#ffffff', '#ffff00', { tags: ['colorblind'], ranges: { fogDensity: 0.004, trackGlowAmt: 0.2, hazardGlowAmt: 1 }, colors: { ballOutline: '#ffffff', text: '#ffffff', panel: '#000000' } }),
];
const PRESET_BY_ID = Object.assign(Object.create(null), Object.fromEntries(PRESETS.map((p) => [p.id, p]))); // null prototype (ids come from saves)

const Themes = {
  // Return a complete, safe theme from anything (missing/garbage fields fall back to `base`).
  sanitize(t, base = PRESETS[0]) {
    const out = deepClone(base);
    out.builtIn = false;
    if (!t || typeof t !== 'object') return out;
    if (typeof t.name === 'string') out.name = cpSlice(t.name, 40).trim() || base.name;
    if (typeof t.id === 'string') out.id = t.id.slice(0, 64);
    if (typeof t.base === 'string' && PRESET_BY_ID[t.base]) out.base = t.base; else if (base.builtIn) out.base = base.id;
    const c = t.colors && typeof t.colors === 'object' ? t.colors : {};
    for (const k of COLOR_KEYS) out.colors[k] = Color.norm(c[k], base.colors[k]);
    if (!c.jumpFx && c.landFx) out.colors.jumpFx = out.colors.landFx; // themes saved before 1.1
    if (TUNNEL_KEYS.some((k) => !c[k])) { const d = deriveTunnelColors(out.colors); for (const k of TUNNEL_KEYS) if (!c[k]) out.colors[k] = d[k]; }
    const r = t.ranges && typeof t.ranges === 'object' ? t.ranges : {};
    for (const [k, , , lo, hi] of THEME_RANGES) { const v = Number(r[k]); out.ranges[k] = Number.isFinite(v) ? clamp(v, lo, hi) : base.ranges[k]; }
    if (Array.isArray(t.gradient)) {
      const g = t.gradient.filter((s) => s && typeof s === 'object').slice(0, 6).map((s) => ({ p: clamp(Number(s.p) || 0, 0, 1), c: Color.norm(s.c, '#000000') }));
      if (g.length >= 2) out.gradient = g.sort((a, b) => a.p - b.p);
    }
    const rb = t.rainbow && typeof t.rainbow === 'object' ? t.rainbow : {};
    out.rainbow = { keys: Array.isArray(rb.keys) ? rb.keys.filter((k) => COLOR_KEYS.includes(k)) : [], speed: clamp(Number(rb.speed) || 0.6, 0.05, 3) };
    return out;
  },
  // ---- compact share codes: "PD1." + base64url(bytes) ----
  encode(t) {
    const bytes = [3];
    for (const k of COLOR_KEYS) bytes.push(...Color.rgb(t.colors[k]));
    for (const [k, , , lo, hi] of THEME_RANGES) bytes.push(Math.round(255 * (clamp(t.ranges[k], lo, hi) - lo) / (hi - lo)));
    const g = (t.gradient || []).slice(0, 6);
    bytes.push(g.length);
    for (const s of g) bytes.push(Math.round(s.p * 255), ...Color.rgb(s.c));
    // rainbow: bitmask over COLOR_KEYS (7 bytes covers 56 keys; codes before version 3 used 6) + speed byte
    const mask = new Array(7).fill(0);
    (t.rainbow?.keys || []).forEach((k) => { const i = COLOR_KEYS.indexOf(k); if (i >= 0) mask[i >> 3] |= 1 << (i & 7); });
    bytes.push(...mask, Math.round(clamp(t.rainbow?.speed || 0.6, 0.05, 3) / 3 * 255));
    const name = unescape(encodeURIComponent(cpSlice(t.name || 'Custom', 24)));
    bytes.push(name.length); for (let i = 0; i < name.length; i++) bytes.push(name.charCodeAt(i));
    return 'PD1.' + b64uEncode(bytes);
  },
  decode(code) {
    code = String(code || '').trim();
    if (!code.startsWith('PD1.')) throw new Error('Theme codes start with "PD1."');
    let b;
    try { b = b64uDecode(code.slice(4)); } catch (e) { throw new Error('That theme code is not valid'); }
    let i = 0;
    const need = (n) => { if (i + n > b.length) throw new Error('That theme code is incomplete'); };
    need(1); const ver = b[i++]; if (ver < 1 || ver > 3) throw new Error('Unsupported theme code version');
    const KEYS = ver === 1 ? COLOR_KEYS_V1 : ver === 2 ? COLOR_KEYS_V2 : COLOR_KEYS;
    const MASK = ver < 3 ? 6 : 7;
    const t = { colors: {}, ranges: {}, gradient: [], rainbow: { keys: [] } };
    for (const k of KEYS) { need(3); t.colors[k] = Color.hex(b[i], b[i + 1], b[i + 2]); i += 3; }
    if (ver === 1) t.colors.jumpFx = t.colors.landFx;
    for (const [k, , , lo, hi] of THEME_RANGES) { need(1); t.ranges[k] = lo + (hi - lo) * b[i++] / 255; }
    need(1); const gn = Math.min(6, b[i++]);
    for (let j = 0; j < gn; j++) { need(4); t.gradient.push({ p: b[i] / 255, c: Color.hex(b[i + 1], b[i + 2], b[i + 3]) }); i += 4; }
    need(MASK + 1);
    for (let j = 0; j < KEYS.length; j++) if (b[i + (j >> 3)] & (1 << (j & 7))) t.rainbow.keys.push(KEYS[j]);
    i += MASK; t.rainbow.speed = b[i++] / 255 * 3;
    if (i < b.length) {
      const n = b[i++]; let s = '';
      for (let j = 0; j < n && i < b.length; j++) s += String.fromCharCode(b[i++]);
      try { t.name = decodeURIComponent(escape(s)); } catch (e) { t.name = 'Imported theme'; }
    }
    return Themes.sanitize(t);
  },
  // Validated JSON import. Accepts one theme or {themes:[...]}.
  fromJSON(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('The file is not valid JSON'); }
    const list = Array.isArray(o) ? o : Array.isArray(o?.themes) ? o.themes : [o];
    const ok = list.filter((t) => t && typeof t === 'object' && t.colors && typeof t.colors === 'object');
    if (!ok.length) throw new Error('No themes found in that JSON (each theme needs a "colors" object)');
    return ok.slice(0, 50).map((t) => Themes.sanitize(t));
  },
  toJSON(t) {
    return JSON.stringify({ format: 'prism-descent-theme', version: 1, name: t.name, colors: t.colors, ranges: t.ranges, gradient: t.gradient, rainbow: t.rainbow }, null, 2);
  },
  // Effective colours at time `time` (rainbow cycling, contrast protection) — what the renderer uses.
  resolve(t, time, protect) {
    const c = Object.assign({}, t.colors);
    const rb = t.rainbow;
    if (rb && rb.keys.length) {
      const sh = (time * rb.speed * 90) % 360;
      rb.keys.forEach((k, i) => { const [H, S, L] = Color.hsl(t.colors[k]); c[k] = Color.fromHsl(H + sh + i * 12, Math.max(S, 70), clamp(L, 35, 70)); });
    }
    if (protect) Themes.protect(c);
    return c;
  },
  // Readability guarantees: hazards must stand out from the track, the sphere from both.
  protect(c) {
    const surf = Color.mix(c.trackPrimary, c.trackSecondary, 0.5);
    c.hazard = Color.ensureContrast(c.hazard, surf, 2.6);
    c.moving = Color.ensureContrast(c.moving, surf, 2.4);
    c.warning = Color.ensureContrast(c.warning, Color.mix(c.fog, surf, 0.5), 2.2);
    c.ballPrimary = Color.ensureContrast(c.ballPrimary, surf, 1.9);
    c.trackBorder = Color.ensureContrast(c.trackBorder, c.fog, 1.8);
    c.text = Color.ensureContrast(c.text, c.panel, 4.5);
    c.speedo = Color.ensureContrast(c.speedo, c.fog, 2.0);
    return c;
  },
  // the colour warning diamonds are drawn in (refinement D1, pass BY P2-1): the theme's warning colour unless the
  // second hazard colour or the edge colour stands out clearly better against everything a diamond is seen against
  // (fog/sky, skyline, track). Chosen by luminance contrast, so a lift can never lower readability.
  // Diamonds float above their obstacle, so they are seen against the fog / sky and the skyline, not the track (pass BZ
  // a-2: judging them against a pale track replaced well-contrasting picks). A colour that already reads (2.5:1) is kept.
  warnKey(c) {
    const score = (x) => Math.min(Color.contrast(x, c.fog), Color.contrast(x, c.skyline));
    const s0 = score(c.warning); if (s0 >= 2.5) return 'warning';
    let best = 'warning', bs = s0;
    for (const k of ['hazard2', 'hazardEdge']) { const s = score(c[k]); if (s > bs) { best = k; bs = s; } }
    return bs >= s0 * 1.25 ? best : 'warning';
  },
  warnColor(c) { return c[Themes.warnKey(c)]; },
  warnings(t) {
    const c = t.colors, w = [];
    const surf = Color.mix(c.trackPrimary, c.trackSecondary, 0.5);
    const chk = (a, b, min, msg) => { const r = Color.contrast(a, b); if (r < min) w.push(`${msg} (contrast ${r.toFixed(1)}:1, aim for ${min}:1)`); };
    chk(c.hazard, surf, 2.6, 'Hazards are hard to see on the track');
    chk(c.ballPrimary, surf, 1.9, 'The sphere blends into the track');
    chk(c.trackBorder, c.fog, 1.8, 'Track edges fade into the fog');
    chk(c.text, c.panel, 4.5, 'Menu text is hard to read');
    chk(c.score, c.fog, 2.5, 'The score may be hard to read over the sky');
    chk(c.speedo, c.fog, 2.0, 'The speedometer may be hard to read over the sky');
    return w;
  },
  // Small preview image (canvas) for theme cards.
  thumb(t, w = 160, h = 90) {
    const cv = el('canvas', { width: w, height: h, class: 'thumb' });
    const g = cv.getContext('2d');
    if (!g) return cv;
    const c = t.colors;
    const grad = g.createLinearGradient(0, 0, 0, h * 0.62);
    const stops = (t.gradient || []).slice().sort((a, b) => b.p - a.p);
    stops.forEach((s) => grad.addColorStop(1 - s.p, s.c));
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = c.stars; for (let i = 0; i < 14; i++) g.fillRect((i * 37) % w, (i * 13) % (h * 0.4), 1.5, 1.5);
    g.fillStyle = c.skyline; for (let i = 0; i < 12; i++) { const bw = w / 12, bh = 8 + ((i * 7) % 5) * 5; g.fillRect(i * bw, h * 0.62 - bh, bw - 1, bh); }
    g.fillStyle = c.fog; g.globalAlpha = 0.45; g.fillRect(0, h * 0.5, w, h * 0.14); g.globalAlpha = 1;
    // track trapezoid
    const y0 = h * 0.6, cx = w / 2;
    g.fillStyle = c.trackPrimary;
    g.beginPath(); g.moveTo(cx - 8, y0); g.lineTo(cx + 8, y0); g.lineTo(cx + w * 0.42, h); g.lineTo(cx - w * 0.42, h); g.closePath(); g.fill();
    g.strokeStyle = c.trackGrid; g.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const yy = y0 + (h - y0) * (i / 6) ** 1.6, hw = 8 + (w * 0.42 - 8) * ((yy - y0) / (h - y0)); g.beginPath(); g.moveTo(cx - hw, yy); g.lineTo(cx + hw, yy); g.stroke(); }
    g.strokeStyle = c.trackBorder; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx - 8, y0); g.lineTo(cx - w * 0.42, h); g.moveTo(cx + 8, y0); g.lineTo(cx + w * 0.42, h); g.stroke();
    // hazard
    g.fillStyle = c.hazard; g.fillRect(cx + 4, y0 + 8, 12, 10);
    g.fillStyle = c.hazard2; g.fillRect(cx + 8, y0 + 8, 3, 10);
    // sphere
    const bx = cx - 6, by = h - 16;
    const rg = g.createRadialGradient(bx - 3, by - 3, 1, bx, by, 11);
    rg.addColorStop(0, Color.mix(c.ballPrimary, '#ffffff', 0.4)); rg.addColorStop(1, c.ballPrimary);
    g.fillStyle = rg; g.beginPath(); g.arc(bx, by, 10, 0, TAU); g.fill();
    g.strokeStyle = c.ballSecondary; g.lineWidth = 2; g.beginPath(); g.arc(bx, by, 10, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(bx - 10, by); g.lineTo(bx + 10, by); g.stroke();
    return cv;
  },
};
