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
];
const TRAILS = [
  ['standard', 'Standard', 1], ['ribbon', 'Neon ribbon', 1], ['fire', 'Fire', 5], ['electric', 'Electricity', 11],
  ['smoke', 'Smoke', 1], ['comet', 'Comets', 7], ['stardust', 'Stardust', 3], ['rainbow', 'Rainbow', 14],
  ['pixel', 'Pixel particles', 4], ['waves', 'Energy waves', 17], ['none', 'Disabled', 1],
];
// jump take-off and landing particle styles (colours come from the theme's Jump / Landing effect colours)
const FX_STYLES = [['burst', 'Burst', 1], ['ring', 'Shock ring', 1], ['cloud', 'Dust cloud', 1], ['sparks', 'Sparks', 3], ['none', 'Off', 1]];
const COSMETIC_DEFAULT = { material: 'solid', pattern: 'grid', trail: 'ribbon', jumpFx: 'burst', landFx: 'ring', gradient: [{ p: 0, c: '#ffd34d' }, { p: 1, c: '#ff4fa0' }] };

const Cosmetics = {
  idx(list, id) { const i = list.findIndex((m) => m[0] === id); return i < 0 ? 0 : i; },
  unlocked(item, level, extra) { return level >= item[2] || (extra && extra.includes(item[0])); },
  sanitize(c) {
    const o = deepClone(COSMETIC_DEFAULT);
    if (!c || typeof c !== 'object') return o;
    if (MATERIALS.some((m) => m[0] === c.material)) o.material = c.material;
    if (PATTERNS.some((m) => m[0] === c.pattern)) o.pattern = c.pattern;
    if (TRAILS.some((m) => m[0] === c.trail)) o.trail = c.trail;
    if (FX_STYLES.some((m) => m[0] === c.jumpFx)) o.jumpFx = c.jumpFx;
    if (FX_STYLES.some((m) => m[0] === c.landFx)) o.landFx = c.landFx;
    if (Array.isArray(c.gradient)) {
      const g = c.gradient.filter((s) => s && typeof s === 'object').slice(0, 4).map((s) => ({ p: clamp(Number(s.p) || 0, 0, 1), c: Color.norm(s.c, '#ffffff') }));
      if (g.length >= 2) o.gradient = g.sort((a, b) => a.p - b.p);
    }
    return o;
  },
  // Every unlockable with its level, for the progression screen.
  all() {
    return [
      ...MATERIALS.map((m) => ({ kind: 'Material', id: m[0], name: m[1], level: m[2] })),
      ...PATTERNS.map((m) => ({ kind: 'Pattern', id: m[0], name: m[1], level: m[2] })),
      ...TRAILS.map((m) => ({ kind: 'Trail', id: m[0], name: m[1], level: m[2] })),
      ...FX_STYLES.map((m) => ({ kind: 'Jump/landing effect', id: m[0], name: m[1], level: m[2] })),
    ].sort((a, b) => a.level - b.level);
  },
};
