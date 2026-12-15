// cosmetics.js — sphere materials, patterns and trails. Purely visual: none of these
// touch physics (the collision radius is PHYS.R in physics.js, never read from here).
'use strict';
// [id, name, unlock level, description]. Index = shader id. Append only (saves store ids).
const MATERIALS = [
  ['solid', 'Solid', 1, 'Clean lit surface'],
  ['wire', 'Wireframe', 1, 'Only the pattern lines are drawn'],
  ['glass', 'Glass', 3, 'See-through with bright rims'],
  ['metal', 'Metallic', 1, 'Brushed metal reflecting the sky'],
  ['chrome', 'Chrome', 6, 'Mirror finish'],
  ['matte', 'Matte', 1, 'Soft, no highlights'],
  ['neon', 'Neon', 2, 'Self-lit glowing lines'],
  ['holo', 'Holographic', 9, 'Colour shifts with the viewing angle'],
  ['plasma', 'Plasma', 12, 'Churning energy'],
  ['crystal', 'Crystal', 8, 'Faceted gem'],
  ['lava', 'Lava', 15, 'Molten cracks'],
  ['galaxy', 'Galaxy', 18, 'A pocket of stars'],
];
const PATTERNS = [
  ['grid', 'Standard grid', 1], ['hex', 'Hexagonal', 4], ['stripes', 'Striped', 1], ['checker', 'Checkerboard', 1],
  ['spiral', 'Spiral', 5], ['circuit', 'Circuit board', 10], ['lightning', 'Lightning', 13], ['shards', 'Geometric fragments', 7],
  ['stars', 'Constellations', 16], ['gradient', 'Custom gradient', 1],
  // achievement rewards: [id, name, level (unused), description, achievement id]
  ['rings', 'Orbit rings', 0, 'Rings drifting around the sphere', 'biomeall'], ['chevron', 'Chevrons', 0, 'Arrows pointing forward', 'roof100'],
];
const TRAILS = [
  ['standard', 'Standard', 1], ['ribbon', 'Neon ribbon', 1], ['fire', 'Fire', 5], ['electric', 'Electricity', 11],
  ['smoke', 'Smoke', 1], ['comet', 'Comets', 7], ['stardust', 'Stardust', 3], ['rainbow', 'Rainbow', 14],
  ['pixel', 'Pixel particles', 4], ['waves', 'Energy waves', 17], ['none', 'Disabled', 1],
  ['aurora', 'Aurora', 0, 'Shimmering bands of light', 'streak3'], // achievement reward
];
// jump take-off and landing particle styles (colours come from the theme's Jump / Landing effect colours)
const FX_STYLES = [['burst', 'Burst', 1], ['ring', 'Shock ring', 1], ['cloud', 'Dust cloud', 1], ['sparks', 'Sparks', 3], ['none', 'Off', 1]];
// trail designer: [key, label, min, max, step, default]. Multipliers on top of the chosen trail style; purely visual.
const TRAIL_SHAPE = [
  ['width', 'Width', 0.3, 2.5, 0.05, 1],
  ['length', 'Length', 0.2, 1, 0.05, 1],
  ['taper', 'Taper', 0, 1, 0.05, 0.65],
  ['opacity', 'Opacity', 0.2, 1, 0.05, 1],
  ['sparkle', 'Sparkle particles', 0, 1, 0.05, 0],
];
const TRAIL_SHAPE_DEFAULT = Object.fromEntries(TRAIL_SHAPE.map((r) => [r[0], r[5]]));
const COSMETIC_DEFAULT = { material: 'solid', pattern: 'grid', trail: 'ribbon', jumpFx: 'burst', landFx: 'ring', gradient: [{ p: 0, c: '#ffd34d' }, { p: 1, c: '#ff4fa0' }], trailShape: TRAIL_SHAPE_DEFAULT };

const Cosmetics = {
  idx(list, id) { const i = list.findIndex((m) => m[0] === id); return i < 0 ? 0 : i; },
  // Level unlocks use item[2]; achievement rewards (item[4]) need that achievement. `ach` is the save's achievements map.
  unlocked(item, level, ach) { return item[4] ? !!(ach && ach[item[4]]) : level >= item[2]; },
  // Short text for a locked item: "Level 7" or the achievement's name.
  lockText(item) { if (!item[4]) return `Level ${item[2]}`; const a = typeof ACH !== 'undefined' && ACH.find((x) => x[0] === item[4]); return a ? `Achievement: ${a[1]}` : 'Achievement reward'; },
  sanitize(c) {
    const o = deepClone(COSMETIC_DEFAULT);
    if (!c || typeof c !== 'object') return o;
    if (MATERIALS.some((m) => m[0] === c.material)) o.material = c.material;
    if (PATTERNS.some((m) => m[0] === c.pattern)) o.pattern = c.pattern;
    if (TRAILS.some((m) => m[0] === c.trail)) o.trail = c.trail;
    if (FX_STYLES.some((m) => m[0] === c.jumpFx)) o.jumpFx = c.jumpFx;
    if (FX_STYLES.some((m) => m[0] === c.landFx)) o.landFx = c.landFx;
    if (c.trailShape && typeof c.trailShape === 'object') for (const [k, , lo, hi] of TRAIL_SHAPE) { const v = Number(c.trailShape[k]); if (Number.isFinite(v)) o.trailShape[k] = clamp(v, lo, hi); }
    if (Array.isArray(c.gradient)) {
      const g = c.gradient.filter((s) => s && typeof s === 'object').slice(0, 4).map((s) => ({ p: clamp(Number(s.p) || 0, 0, 1), c: Color.norm(s.c, '#ffffff') }));
      if (g.length >= 2) o.gradient = g.sort((a, b) => a.p - b.p);
    }
    return o;
  },
  // Every unlockable with its level, for the progression screen.
  all() {
    const row = (kind) => (m) => ({ kind, id: m[0], name: m[1], level: m[4] ? null : m[2], achievement: m[4] || null });
    return [
      ...MATERIALS.map(row('Material')), ...PATTERNS.map(row('Pattern')), ...TRAILS.map(row('Trail')), ...FX_STYLES.map(row('Jump/landing effect')),
    ].sort((a, b) => (a.level == null) - (b.level == null) || a.level - b.level);
  },
};
