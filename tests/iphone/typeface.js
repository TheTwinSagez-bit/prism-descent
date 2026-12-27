// A typeface that takes up exactly the room of the iPhone's, for machines that do not have it:
//   node -r ./tests/iphone/typeface.js tests/layout.js        (any suite that uses Playwright)
// The game asks for Avenir Next first. iPhones and Macs have it, the test machines draw another one instead: other widths,
// lower lines. So lines broke and texts touched on a phone where every check here had passed. This builds a font file from
// the widths, the pairs and the line height measured in Mobile Safari (widths.json) and gives it to every page under that
// name. Its letters are plain boxes: nothing of Apple's typeface is in it but how wide its letters are. What the engine
// itself does differently (lists, the size of letters held sideways) only the simulator shows.
'use strict';
const W = require('./widths.json'), WEIGHTS = [400, 500, 600, 700, 800, 900], of = (v, i) => (Array.isArray(v) ? v[i] : v);
// letters the typeface has itself, and signs a phone takes from others: here all come from this one
const CHARS = Object.keys(W.adv).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
function font(i) {
  const u16 = (...a) => Buffer.from(a.flatMap((v) => [(v >> 8) & 255, v & 255])), u32 = (...a) => Buffer.from(a.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255])), cat = (...a) => Buffer.concat(a), bin = (n) => { let e = 0; while (2 ** (e + 1) <= n) e++; return [2 ** e, e]; };
  const adv = [500, ...CHARS.map((c) => of(W.adv[c], i))], gid = new Map(CHARS.map((c, k) => [c, k + 1])), bold = 50 + i * 16;
  // a box as high as the letter would be
  const box = (c, w) => { if (/\s/.test(c)) return Buffer.alloc(0); const low = /[gjpqy]/.test(c) ? -210 : 0, top = /[acegmnopqrsuvwxyz]/.test(c) ? 470 : /[.,_]/.test(c) ? 110 : 710, l = Math.round(w * 0.1), r = w - l, t = Math.min(bold, Math.floor((r - l) / 2) - 1, (top - low) / 2 - 1 | 0);
    const P = [[l, low], [l, top], [r, top], [r, low]].concat(t > 8 ? [[l + t, low + t], [r - t, low + t], [r - t, top - t], [l + t, top - t]] : []); let x = 0, y = 0; const dx = [], dy = []; for (const [a, b] of P) { dx.push(a - x); dy.push(b - y); x = a; y = b; }
    const g = cat(u16(P.length / 4, l, low, r, top), u16(...(P.length > 4 ? [3, 7] : [3])), u16(0), Buffer.alloc(P.length, 1), u16(...dx), u16(...dy)); return g.length % 4 ? cat(g, Buffer.alloc(4 - g.length % 4)) : g; };
  const glyphs = [Buffer.alloc(0), ...CHARS.map((c, k) => box(c, adv[k + 1]))], loca = [0]; for (const g of glyphs) loca.push(loca[loca.length - 1] + g.length);
  const seg = []; CHARS.forEach((c, k) => { const u = c.codePointAt(0), s = seg[seg.length - 1]; if (s && s[1] === u - 1) s[1] = u; else seg.push([u, u, k + 1]); }); seg.push([0xffff, 0xffff, 0]);
  const [q, e] = bin(seg.length), map = cat(u16(4, 16 + 8 * seg.length, 0, seg.length * 2, q * 2, e, (seg.length - q) * 2), u16(...seg.map((s) => s[1])), u16(0), u16(...seg.map((s) => s[0])), u16(...seg.map((s) => (s[2] ? s[2] - s[0] : 1))), u16(...seg.map(() => 0)));
  const pairs = Object.keys(W.kern).map((p) => { const [a, b] = [...p]; return [gid.get(a), gid.get(b), of(W.kern[p], i)]; }).filter((p) => p[2]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [kq, ke] = bin(pairs.length);
  const names = [[1, 'Phone Measure'], [2, 'Regular'], [3, 'Phone Measure ' + WEIGHTS[i]], [4, 'Phone Measure ' + WEIGHTS[i]], [5, 'Version 1.0'], [6, 'PhoneMeasure-' + WEIGHTS[i]]].map(([id, t]) => [id, Buffer.from(t, 'utf16le').swap16()]); let at = 0;
  const T = {
    'OS/2': cat(u16(4, 560, WEIGHTS[i], 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 250, 0), Buffer.alloc(10), u32(1, 0, 0, 0), Buffer.from('TEST'), u16(0x80, 32, 0xffff, W.up, -W.down, 0, W.up, W.down), u32(1, 0), u16(470, 710, 0, 32, 2)),
    cmap: cat(u16(0, 1, 3, 1), u32(12), map), glyf: cat(...glyphs), head: cat(u32(0x10000, 0x10000, 0, 0x5f0f3cf5), u16(3, 1000), Buffer.alloc(16), u16(0, -W.down, 1200, W.up, 0, 8, 2, 1, 0)),
    hhea: cat(u32(0x10000), u16(W.up, -W.down, 0, Math.max(...adv), 0, 0, 1200, 1, 0, 0, 0, 0, 0, 0, 0, adv.length)), hmtx: cat(...adv.map((w, k) => u16(w, k && glyphs[k].length ? Math.round(w * 0.1) : 0))),
    kern: cat(u16(0, 1, 0, 14 + 6 * pairs.length, 1, pairs.length, kq * 6, ke, (pairs.length - kq) * 6), ...pairs.map((p) => u16(...p))), loca: u32(...loca), maxp: cat(u32(0x10000), u16(adv.length, 8, 2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)),
    name: cat(u16(0, names.length, 6 + 12 * names.length), ...names.map(([id, b]) => { const r = u16(3, 1, 0x409, id, b.length, at); at += b.length; return r; }), ...names.map((x) => x[1])), post: cat(u32(0x30000, 0), u16(-75, 50), u32(0, 0, 0, 0, 0)),
  };
  const tags = Object.keys(T).sort(), [tq, te] = bin(tags.length), sum = (b) => { let s = 0; for (let k = 0; k < b.length; k += 4) s = (s + (((b[k] || 0) << 24) | ((b[k + 1] || 0) << 16) | ((b[k + 2] || 0) << 8) | (b[k + 3] || 0))) >>> 0; return s; }; let off = 12 + 16 * tags.length; const dir = [], body = [];
  for (const t of tags) { const b = T[t], pad = (4 - (b.length % 4)) % 4; dir.push(cat(Buffer.from(t), u32(sum(b), off, b.length))); body.push(b, Buffer.alloc(pad)); off += b.length + pad; }
  return cat(u32(0x10000), u16(tags.length, tq * 16, te, (tags.length - tq) * 16), ...dir, ...body);
}
const FACES = Object.fromEntries(WEIGHTS.map((w, i) => [w, font(i).toString('base64')]));
// in every page, before the game's own scripts (from memory: the page's policy lets no font be loaded)
const PUT = (F) => { for (const w of Object.keys(F)) { const s = atob(F[w]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const f = new FontFace('Avenir Next', b.buffer, { weight: w }); document.fonts.add(f); f.load(); } };
// how wide a text is, by the table (to check the font file with)
const width = (text, weight) => { const i = WEIGHTS.indexOf(weight), c = [...text]; return c.reduce((n, x, k) => n + of(W.adv[x], i) + (k && W.kern[c[k - 1] + x] ? of(W.kern[c[k - 1] + x], i) : 0), 0); };
module.exports = { FACES, PUT, width, WEIGHTS, up: W.up, down: W.down };

if (!require.main || require.main.filename !== __filename) { const Module = require('module'), load = Module._load; let done = null; // (preloaded: Playwright's pages get it)
  const wrap = (type) => ({ launch: async (o) => { const b = await type.launch(o), nc = b.newContext.bind(b); b.newContext = async (x) => { const c = await nc(x); await c.addInitScript(PUT, FACES); return c; }; b.newPage = async (x) => (await b.newContext(x)).newPage(); return b; } });
  Module._load = function (name, ...r) { const m = load.call(this, name, ...r); if (name !== 'playwright') return m; if (!done) { done = Object.assign(Object.create(m), { chromium: wrap(m.chromium), webkit: wrap(m.webkit) }); console.log('in a typeface as wide and as high as the iPhone’s'); } return done; };
}
