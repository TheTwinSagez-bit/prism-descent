// util.js — shared helpers. Classic script: everything here is global.
'use strict';
const VERSION = '2.1.11';
const GAME_NAME = 'Prism Descent';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;

// ---------- deterministic RNG ----------
function hashStr(s) {
  let h = 2166136261 >>> 0;
  s = String(s);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}
function RNG(seed) {
  let a = (typeof seed === 'number' ? seed : hashStr(seed)) >>> 0;
  const r = {
    next() { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; },
    range(lo, hi) { return lo + (hi - lo) * r.next(); },
    int(lo, hi) { return Math.floor(lo + (hi - lo + 1) * r.next()); },
    pick(arr) { return arr[Math.floor(r.next() * arr.length)]; },
    chance(p) { return r.next() < p; },
    sign() { return r.next() < 0.5 ? -1 : 1; },
    get state() { return a; }, set state(v) { a = v >>> 0; },
  };
  return r;
}
function randomSeed() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
function cleanSeed(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24); }

// ---------- colour ----------
const Color = {
  valid(h) { return typeof h === 'string' && /^#[0-9a-fA-F]{6}$/.test(h); },
  norm(h, fb = '#ffffff') {
    if (typeof h !== 'string') return fb;
    h = h.trim();
    if (/^#?[0-9a-fA-F]{3}$/.test(h)) { h = h.replace('#', ''); h = '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    if (/^[0-9a-fA-F]{6}$/.test(h)) h = '#' + h;
    return Color.valid(h) ? h.toLowerCase() : fb;
  },
  rgb(h) { const n = parseInt(Color.norm(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; },
  hex(r, g, b) { return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); },
  hsl(h) {
    let [r, g, b] = Color.rgb(h).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let hh = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6;
    }
    return [hh * 360, s * 100, l * 100];
  },
  fromHsl(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    if (s === 0) return Color.hex(l * 255, l * 255, l * 255);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return Color.hex(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
  },
  hsv(h) {
    const [r, g, b] = Color.rgb(h).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hh = 0;
    if (d) hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [((hh * 60) + 360) % 360, mx ? d / mx : 0, mx];
  },
  fromHsv(h, s, v) {
    h = ((h % 360) + 360) % 360;
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return Color.hex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  },
  mix(a, b, t) { const A = Color.rgb(a), B = Color.rgb(b); return Color.hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); },
  lum(h) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const [r, g, b] = Color.rgb(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  },
  contrast(a, b) { const x = Color.lum(a), y = Color.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
  shiftL(h, dl) { const [H, S, L] = Color.hsl(h); return Color.fromHsl(H, S, L + dl); },
  adjust(h, bright, sat) { // bright, sat in -100..100
    const [H, S, L] = Color.hsl(h);
    return Color.fromHsl(H, S + sat, L + bright * 0.5);
  },
  hue(h, dh) { const [H, S, L] = Color.hsl(h); return Color.fromHsl(H + dh, S, L); },
  random(rng = Math.random) { return Color.fromHsl(rng() * 360, 45 + rng() * 55, 30 + rng() * 45); },
  // nudge colour `a` away from `b` in lightness until the contrast ratio reaches `min`
  ensureContrast(a, b, min) {
    if (Color.contrast(a, b) >= min) return a;
    const [H, S, L] = Color.hsl(a);
    const dir = Color.lum(b) > 0.25 ? -1 : 1;
    for (let k = 1; k <= 20; k++) {
      const c = Color.fromHsl(H, S, L + dir * k * 5);
      if (Color.contrast(c, b) >= min) return c;
    }
    return dir < 0 ? '#000000' : '#ffffff';
  },
};

// ---------- DOM ----------
function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
}
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ---------- storage (never throws) ----------
const Store = {
  ok: (() => { try { const k = '__pd_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(),
  mem: {},
  get(k, fb = null) {
    try { const v = Store.ok ? localStorage.getItem(k) : Store.mem[k]; return v == null ? fb : JSON.parse(v); } catch (e) { return fb; }
  },
  raw(k) { try { return Store.ok ? localStorage.getItem(k) : (Store.mem[k] ?? null); } catch (e) { return null; } },
  set(k, v) {
    const s = JSON.stringify(v);
    Store.mem[k] = s;
    if (!Store.ok) return false;
    try { localStorage.setItem(k, s); return true; } catch (e) { return false; }
  },
  del(k) { delete Store.mem[k]; try { if (Store.ok) localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};

// ---------- misc ----------
function fmtTime(sec) {
  sec = Math.max(0, sec);
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = Math.floor(sec % 60), t = Math.floor((sec * 10) % 10);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}.${t}` : `${s}.${t}s`;
}
// integer with thousands separators, the same text as toLocaleString('en-US') without its per-call ICU cost (HUD, every frame)
function fmtNum(n) {
  const r = Math.round(n);
  if (!Number.isFinite(r) || Math.abs(r) >= 1e21) return r.toLocaleString('en-US');
  const d = String(Math.abs(r));
  let out = '';
  for (let i = 0; i < d.length; i++) { if (i && (d.length - i) % 3 === 0) out += ','; out += d[i]; }
  return (r < 0 ? '-' : '') + out;
}
function fmtDate(ts) { try { return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; } }
// cut to n Unicode code points (never splits a surrogate pair, so encodeURIComponent stays safe)
function cpSlice(s, n) { return Array.from(String(s == null ? '' : s)).slice(0, n).join(''); }
// the page's own URL without query or hash (location.origin is "null" for file:// pages in some browsers)
function pageUrl() { return String(location.href).split(/[?#]/)[0]; }
function popcount(n) { let c = 0; n >>>= 0; while (n) { c += n & 1; n >>>= 1; } return c; }
// Daily-challenge streaks from the {YYYY-MM-DD: score} history: the current streak (ending today, or yesterday if today
// is not played yet), the best streak ever and the number of days played.
function dailyStreaks(history, today = new Date()) {
  const days = Object.keys(history || {}).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  const num = (k) => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5);
  // (days after today, played while the device's clock was ahead, count for the best but do not end the current streak, 2.1.10)
  const t = num(localDateKey(today)); let best = 0, run = 0, prev = null, current = 0;
  for (const k of days) { const n = num(k); run = prev !== null && n === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = n; if (n === t || n === t - 1) current = run; }
  return { current, best, days: days.length };
}
// ISO-8601 week of the local date, e.g. '2026-W51' (weeks start on Monday; week 1 holds the year's first Thursday)
function isoWeekKey(d = new Date()) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3); // that week's Thursday decides the year
  const y = t.getFullYear(), first = new Date(y, 0, 4);
  first.setDate(first.getDate() - ((first.getDay() + 6) % 7) + 3);
  return `${y}-W${String(1 + Math.round((t - first) / 6048e5)).padStart(2, '0')}`;
}
function localDateKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
function downloadText(name, text, type = 'application/json') {
  try {
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return true;
  } catch (e) { return false; }
}
function downloadDataURL(name, url) {
  try { const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); return true; } catch (e) { return false; }
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    try {
      const ta = el('textarea', { style: { position: 'fixed', opacity: 0 } }); ta.value = t; document.body.append(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e2) { return false; }
  }
}
// base64url helpers for compact codes
function b64uEncode(bytes) {
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64uDecode(str) {
  str = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const s = atob(str); const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const Log = { errors: [], err(e, where) { Log.errors.push(`${where || ''}: ${e && e.message ? e.message : e}`); if (Log.errors.length > 50) Log.errors.shift(); try { console.warn('[Prism Descent]', where, e); } catch (x) { /* ignore */ } } };
