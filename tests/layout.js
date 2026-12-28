// Responsive-layout regression test (iPhone report, v1.12.47): every screen, menu, settings tab, results screen and the
// in-run HUD at phone sizes in portrait and landscape, with emulated iOS safe-area insets, a changing browser
// toolbar height and orientation changes, plus desktop sizes. Checks, per screen:
//   - nothing is out of reach: every control and card can be scrolled fully into the safe area, and is not covered;
//   - no overlaps between controls / cards / panels that are not nested in each other;
//   - no sideways overflow, no text spilling out of its button;
//   - touch targets are comfortably sized on touch devices;
//   - no keyboard-shortcut labels on touch-only devices (they stay on desktop).
// Browser emulation only (Chromium); it is not a substitute for a physical iPhone. SHOTS=1 saves screenshots.
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const FILE = path.resolve(__dirname, '..', process.env.FILE || 'index.html');
const OUT = path.join(__dirname, 'out', 'layout');
const SHOTS = !!process.env.SHOTS;
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
// FONT: a font-family list to render the game in instead of its own stack, e.g. FONT='"DejaVu Sans"'. The game's stack
// starts with Avenir Next (iPhone, Mac) and Segoe UI (Windows). Neither is on the test machines, which draw the game
// in a fallback (measured in the development container: Inter, heavy digits 0.646 em wide). The owner's phone showed a
// number wrapped that the emulated phone kept whole (2.1.6: the personal best read "11,05 / 4"), so the suite can be
// run again in a wider font: DejaVu Sans Bold digits measure 0.696 em and its words about 12 % more than Inter's.
// The run stops if the font is not installed (it would silently test the fallback again). See TESTING.md.
const FONT = process.env.FONT || '';

// iPhone-like sizes (CSS px) with their safe areas; landscape puts the notch at the side
const PHONES = [[375, 667, 20, 0], [390, 844, 47, 34], [393, 852, 59, 34], [402, 874, 62, 34], [430, 932, 59, 34], [320, 568, 20, 0]];
const VIEWS = [];
for (const [w, h, top, bot] of PHONES) {
  VIEWS.push({ name: `${w}x${h}`, w, h, touch: true, inset: { top, bottom: bot, left: 0, right: 0 } });
  VIEWS.push({ name: `${h}x${w}`, w: h, h: w, touch: true, inset: { top: 0, bottom: bot ? 21 : 0, left: top > 20 ? top : 0, right: top > 20 ? top : 0 } });
}
VIEWS.push({ name: 'desktop-1280x720', w: 1280, h: 720, touch: false, inset: null });
VIEWS.push({ name: 'desktop-1920x1080', w: 1920, h: 1080, touch: false, inset: null });
VIEWS.push({ name: '390x651', w: 390, h: 651, touch: true, inset: { top: 0, bottom: 0, left: 0, right: 0 } }); // (the page in Safari on the owner's phone, below its address bar)
VIEWS.push({ name: 'tablet-820x1180', w: 820, h: 1180, touch: true, inset: { top: 24, bottom: 20, left: 0, right: 0 } });

let pass = 0, fail = 0, noInsets = false;
const failures = [];

// runs in the page: audits the current screen; returns a list of problems
function audit(o) {
  const probs = [];
  const W = innerWidth, H = innerHeight;
  const cs = getComputedStyle(document.documentElement);
  const px = (v) => parseFloat(v) || 0;
  // the safe area the test asked for (env() is what the page sees; read it through a probe element)
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const ps = getComputedStyle(probe), safe = { t: px(ps.paddingTop), r: px(ps.paddingRight), b: px(ps.paddingBottom), l: px(ps.paddingLeft) };
  probe.remove();
  const all = document.querySelectorAll('#ui .screen, #app > .screen'), root = all[all.length - 1] || null; // the topmost screen (a dialog sits over its screen)
  const name = (e) => (e.id ? '#' + e.id : '') + '.' + [...e.classList].join('.') + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28) + '"';
  const shown = (e) => { if (!e.isConnected || e.closest('[hidden]')) return false; for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } const d = e.closest('details'); if (d && !d.open && !e.closest('summary') && e !== d) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  // a rect clipped by every scrolling / clipping ancestor (what is actually visible)
  const vis = (e) => {
    const r = e.getBoundingClientRect(); let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    for (let n = e.parentElement; n && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = n.getBoundingClientRect(); x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom); }
    }
    x0 = Math.max(x0, 0); y0 = Math.max(y0, 0); x1 = Math.min(x1, W); y1 = Math.min(y1, H);
    return x1 - x0 > 0.5 && y1 - y0 > 0.5 ? { x0, y0, x1, y1 } : null;
  };
  // 0. stray "null" / "undefined" / "NaN" printed into a screen (a null passed to append() shows as text: pass CC b-1)
  if (root) { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let t; (t = tw.nextNode());) if (/\b(null|undefined|NaN)\b/.test(t.nodeValue) && t.parentElement && shown(t.parentElement)) probs.push(`stray text "${t.nodeValue.trim().slice(0, 40)}" in ${name(t.parentElement)}`); }
  // 1. sideways overflow
  if (document.documentElement.scrollWidth > W + 1) probs.push(`page is ${document.documentElement.scrollWidth}px wide (viewport ${W})`);
  for (const s of document.querySelectorAll('.screen, .screen .body, .studio .side .body')) if (shown(s) && s.scrollWidth > s.clientWidth + 1 && getComputedStyle(s).overflowX !== 'hidden') probs.push(`${name(s)} scrolls sideways (${s.scrollWidth} > ${s.clientWidth})`);
  // 1b. the studio editor keeps a usable height: stacked in phone landscape it was about 110 px, so the colour square and
  // the hue bar never fitted together (pass CM b-P3)
  { const sb = document.querySelector('.studio .side .body'); if (sb && shown(sb)) { const hh = sb.getBoundingClientRect().height; if (hh < Math.min(140, H * 0.4)) probs.push(`studio editor only ${Math.round(hh)}px tall`); } }
  if (!o.hud && !root) { probs.push('no screen'); return probs; }
  // (a screen measured on the first frame of its fade-in counts as not shown, and most checks below would find nothing to check)
  if (root && !o.hud && !shown(root)) { probs.push('the screen was measured before it was visible: nothing checked'); return probs; }
  const scope = o.hud ? document.getElementById('app') : root;
  const CTRL = 'button, input:not([type=hidden]), select, textarea, summary, a[href], .hue';
  const ctrls = [...scope.querySelectorAll(CTRL)].filter(shown).filter((e) => !(o.hud && e.closest('#ui')));
  // 2. reach: each control can be scrolled fully into the safe area and is the topmost thing there
  for (const e of ctrls) {
    if (o.hud && !e.closest('#hud, #touchpad')) continue;
    const inScroll = e.closest('.scroll'); // wide tables scroll sideways inside their box: horizontal reach is by design
    e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const r = e.getBoundingClientRect();
    const fitsH = r.height <= H - safe.t - safe.b, fitsW = r.width <= W - safe.l - safe.r;
    if (fitsH && (r.top < safe.t - 0.5 || r.bottom > H - safe.b + 0.5)) probs.push(`${name(e)} cannot be scrolled clear of the top/bottom edge or safe area (top ${Math.round(r.top)}, bottom ${Math.round(r.bottom)}, safe ${safe.t}/${safe.b}, viewport ${H})`);
    if (fitsW && !inScroll && (r.left < safe.l - 0.5 || r.right > W - safe.r + 0.5)) probs.push(`${name(e)} sits outside the left/right edge or safe area (${Math.round(r.left)}..${Math.round(r.right)}, safe ${safe.l}/${safe.r}, viewport ${W})`);
    const v = vis(e);
    if (!v) { probs.push(`${name(e)} is clipped away by its container`); continue; }
    // topmost at five points inside the visible part
    const pts = [[0.5, 0.5], [0.15, 0.25], [0.85, 0.25], [0.15, 0.75], [0.85, 0.75]];
    let covered = null;
    for (const [fx, fy] of pts) {
      const x = v.x0 + (v.x1 - v.x0) * fx, y = v.y0 + (v.y1 - v.y0) * fy;
      const hit = document.elementFromPoint(x, y);
      if (hit && hit !== e && !e.contains(hit) && !(e.tagName === 'INPUT' && hit.tagName === 'LABEL' && hit.contains(e))) { covered = hit; break; }
    }
    if (covered && !covered.closest('#toasts')) probs.push(`${name(e)} is covered by ${name(covered)}`);
    // 3. text spilling out of its button
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2) probs.push(`${name(e)} text overflows its button (${e.scrollWidth} > ${e.clientWidth})`);
    // 4. touch target size
    if (o.touch) {
      const min = e.matches('.btn, .x, .hud-pause, .tbtn, .lockbtn, summary, select, input[type=text], input[type=number], input[type=email], .palette button, button.chip') ? 44 : e.matches('.hue, input[type=range]') ? 44 : 28;
      if (r.height < min - 0.5 && !e.closest('#debug')) probs.push(`${name(e)} is only ${Math.round(r.height)}px tall (touch minimum ${min})`);
      // square targets must be wide enough too (pass BY b-4: 28 px swatches passed on height rules alone)
      if (e.matches('.palette button, button.chip, .lockbtn, .x, .hud-pause') && r.width < 44 - 0.5 && !e.closest('#debug')) probs.push(`${name(e)} is only ${Math.round(r.width)}px wide (touch minimum 44)`);
    }
  }
  // 5. overlaps between boxes that are not nested (scroll positions: compare everything at the screen's top, then in
  //    each box's own scrolled-into-view position, so content below the fold is checked too)
  const BOX = CTRL + ', .card, .panel, .stat, .kv > div, .logo, h2, .hud-score, .hud-left, .hud-right, .speedo, .combo, .count, .touch-hint, .pop, .menu-cards';
  const boxes = [...scope.querySelectorAll(BOX)].filter(shown).filter((e) => !(o.hud && e.closest('#ui') && !e.matches('.count, .touch-hint')) /* the countdown is drawn over the HUD (pass BP3) */ && !(e.matches('.combo') && !e.textContent.trim()));
  const seen = new Set();
  const overlapPass = () => {
    const rs = boxes.map((e) => [e, vis(e)]).filter((x) => x[1]);
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const [a, A] = rs[i], [b, B] = rs[j];
      if (a.contains(b) || b.contains(a)) continue;
      const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
      if (ox > 2 && oy > 2) { const k = name(a) + ' × ' + name(b); if (!seen.has(k)) { seen.add(k); probs.push(`overlap: ${k} (${Math.round(ox)}×${Math.round(oy)}px)`); } }
    }
  };
  if (root) root.scrollTop = 0; overlapPass();
  if (root && root.scrollHeight > root.clientHeight + 1) { root.scrollTop = root.scrollHeight; overlapPass(); root.scrollTop = 0; }
  // 6. keyboard labels on touch-only devices (they stay for desktop: checked by the caller with o.wantKeys)
  const keys = [...scope.querySelectorAll('.key, kbd, .kbd-only')].filter(shown);
  if (o.touchOnly && keys.length) probs.push(`keyboard labels shown on a touch-only device: ${keys.slice(0, 4).map(name).join(', ')}`);
  // and no keyboard wording in the visible text either (pass BN)
  if (o.touchOnly) {
    const txt = (o.hud ? document.getElementById('app') : scope).innerText || '';
    const kw = txt.match(/(?<!Deep )\b(Space|Esc|Escape|Enter|Tab)\b|[↑↓←→] \/ [WASD]\b|\bpress [A-Z]\b|`|\bkey ?press|\bkey(board)? shortcut/g); // and the developer panel's ` key (pass BO)
    if (kw) probs.push(`keyboard wording shown on a touch-only device: ${[...new Set(kw)].join(', ')}`);
  }
  if (o.wantKeys && !keys.length) probs.push('desktop keyboard labels are missing');
  // phones and tablets play by touch alone: no on-screen gameplay buttons (owner request 2026-12-17)
  // the ghost gap on the mode line is never cut by its ellipsis (pass BP4)
  if (o.hud) for (const e of [...document.querySelectorAll('#hud .hl-text, #hud .mode')].filter(shown)) {
    // (the gap's own text, wherever it sits in the line: a text node or a span)
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let tn = null, m = null;
    while (w.nextNode()) { m = /[^·]*(ahead of|behind|Level with) ghost/.exec(w.currentNode.textContent); if (m) { tn = w.currentNode; break; } }
    if (!m) continue; const rg = document.createRange(); rg.setStart(tn, m.index); rg.setEnd(tn, m.index + m[0].length);
    const clip = tn.parentNode === e ? e : tn.parentNode; // the box whose ellipsis could cut it
    const cut = getComputedStyle(clip).textOverflow === 'ellipsis' && clip.scrollWidth > clip.clientWidth + 0.5 ? 14 : 0; // an ellipsis takes the end of the box (only where the style has one: Firefox rounds the width of the words up)
    const lim = Math.min(e.getBoundingClientRect().right, clip.getBoundingClientRect().right - cut);
    if (rg.getBoundingClientRect().right > lim + 0.5) probs.push('ghost gap cut short: ' + JSON.stringify(e.textContent));
  }
  // a floating notification never covers the score, a headline, the countdown, a button, the pause button or a pop-up
  // (passes BQ7, BR5, BR6; on phones the results and pause screens put them inside the panel instead)
  for (const tt of [...document.querySelectorAll('#toasts .toast')].filter(shown)) {
    const a = tt.getBoundingClientRect();
    for (const e of [...document.querySelectorAll('#hud .hud-score, #ui h2, #ui .big-score, #ui .btn, #ui .count, #ui .touch-hint, #ui .logo, #hud .hud-pause, #hud .pop')].filter(shown)) {
      const b = e.getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2) probs.push('notification over ' + name(e) + ` (${Math.round(w)}×${Math.round(h)}px)`);
    }
    if (a.right > innerWidth + 0.5 || a.left < -0.5) probs.push('notification off screen');
  }
  // the results screen's main action is on screen without scrolling, notifications included (pass BS1)
  if (UI.current === 'results') {
    const sc = document.querySelector('#ui .screen'), y0 = sc ? sc.scrollTop : 0; if (sc) sc.scrollTop = 0;
    const pr = document.querySelector('#ui .res-main .btn.primary'), r = pr && pr.getBoundingClientRect();
    if (!r || r.bottom > innerHeight + 0.5 || r.top < -0.5) probs.push('Retry is not on screen at the top of the results: ' + (r ? Math.round(r.top) + '-' + Math.round(r.bottom) : 'missing'));
    if (sc) sc.scrollTop = y0;
  }
  // on the main menu, notifications shown in the panel are seen without scrolling, and so is Play (pass BT1)
  if (UI.current === 'menu') {
    const sc = document.querySelector('#ui .screen'), sl = [...document.querySelectorAll('#ui .menu-wrap, #ui .menu-left, #ui .screen')], ys = sl.map((e) => e.scrollTop); sl.forEach((e) => { e.scrollTop = 0; });
    const box = document.querySelector('#ui .inline-toasts'), play = document.querySelector('#nav-play');
    if (box && box.children.length) { const r = box.getBoundingClientRect(); if (r.top < -0.5 || r.top + Math.min(r.height, 40) > innerHeight + 0.5) probs.push(`menu notifications are not on screen without scrolling (${Math.round(r.top)}-${Math.round(r.bottom)})`); }
    const r = play && play.getBoundingClientRect(); if (!r || r.bottom > innerHeight + 0.5 || r.top < -0.5) probs.push('Play is not on screen at the top of the menu: ' + (r ? Math.round(r.top) + '-' + Math.round(r.bottom) : 'missing'));
    sl.forEach((e, i) => { e.scrollTop = ys[i]; }); void sc;
  }
  // notifications are never lost when a screen is shown again (pass BT1)
  // every pop-up is on screen and clear of the speedometer at its final size (pass BU2; layout boxes, not the scale-in)
  if (o.hud) { const P = document.querySelector('#pops'), S = document.querySelector('#hud .speedo'); if (P && P.children.length) { const pr = P.getBoundingClientRect(), s = S && S.offsetParent !== null ? S.getBoundingClientRect() : null;
    for (const c of P.children) { const l = pr.left + c.offsetLeft, t = pr.top + c.offsetTop, rr = l + c.offsetWidth, b = t + c.offsetHeight;
      if (b > innerHeight + 0.5 || t - 24 < -0.5 || l < -0.5 || rr > innerWidth + 0.5) probs.push(`pop-up "${c.textContent}" off screen (${Math.round(l)},${Math.round(t)}-${Math.round(rr)},${Math.round(b)})`);
      if (s && rr > s.left + 2 && l < s.right - 2 && b > s.top + 2 && t - 24 < s.bottom - 2) probs.push(`pop-up "${c.textContent}" meets the speedometer`); } } }
  // over a replay the score of the run stays free, and the pop-ups stay clear of the controls (2.3.0)
  if (UI.current === 'replay') { const at = (q) => [...document.querySelectorAll(q)].filter(shown).map((e) => [e, e.getBoundingClientRect()]), own = at('#replay .btn, #replay .replay-line, #replay .photo-hint');
    for (const [a, r] of at('#hud .hud-score > div, #pops .pop')) for (const [b, q] of own) if (r.width && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) probs.push(`replay: ${name(b)} over ${name(a)}`);
    for (const [b, q] of own) if (q.left < safe.l - 0.5 || q.right > W - safe.r + 0.5 || q.top < safe.t - 0.5 || q.bottom > H - safe.b + 0.5) probs.push(`replay: ${name(b)} outside the screen or its safe area (${[q.left, q.top, q.right, q.bottom].map(Math.round)})`); }
  if (o.maxInline != null) { const n = document.querySelectorAll('#ui .inline-toasts .toast').length; if (n > o.maxInline) probs.push(`${n} notifications carried into this screen`); }
  if (o.toasts) { const n = document.querySelectorAll('#toasts .toast, #ui .inline-toasts .toast').length; if (n < o.toasts) probs.push(`only ${n} of ${o.toasts} notifications left after the screen was shown again`); }
  if (o.hud && o.touchOnly) { const tb = [...document.querySelectorAll('#touchpad .tbtn')].filter(shown); if (tb.length) probs.push('gameplay buttons shown on a touch-only device: ' + tb.map(name).join(', ')); }
  // 6b. a number is never broken across lines (owner's phone, 2.1.6: "11,05 / 4"): every number in a text sits on one
  //     line. (Numbers inside a word of more than 16 characters are left out: a code or a link may break anywhere.)
  { const ns = o.hud ? document.getElementById('app') : scope, w = ns ? document.createTreeWalker(ns, NodeFilter.SHOW_TEXT) : null, hit = new Set();
    while (w && w.nextNode()) { const t = w.currentNode, p = t.parentElement, txt = t.textContent;
      if (!p || !/\d/.test(txt) || !shown(p) || p.closest('#debug, textarea, input, select, code, pre')) continue;
      const words = /\S+/g; let m;
      while ((m = words.exec(txt))) { if (m[0].length > 16) continue; const nums = /\d[\d,.:]*\d/g; let k;
        while ((k = nums.exec(m[0]))) { const rg = document.createRange(); rg.setStart(t, m.index + k.index); rg.setEnd(t, m.index + k.index + k[0].length);
          const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top)));
          if (tops.size > 1 && !hit.has(k[0])) { hit.add(k[0]); probs.push(`number broken across ${tops.size} lines: "${k[0]}" in ${name(p)}`); } } } } }
  //     And the value of a tile stays on one line with its unit (up to 2.1.10 "54,321 / m" at a large text size)
  { const hit = new Set(); for (const e of document.querySelectorAll('#ui .kv b, #ui .res-stat b')) { if (!shown(e) || !e.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(e);
      const n = new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.bottom))).size; if (n > 1 && !hit.has(e.textContent)) { hit.add(e.textContent); probs.push(`the value of a tile on ${n} lines: "${e.textContent}"`); } } }
  // 6b2. nor is a word (2.1.7, found by an independent reviewer: "Warmi / ng Up" in the achievements on phones). The same
  //      exception for codes and links; a player's own text (names, seeds) may break anywhere.
  { const w = scope && !o.hud ? document.createTreeWalker(scope, NodeFilter.SHOW_TEXT) : null, hit = new Set();
    while (w && w.nextNode()) { const t = w.currentNode, p = t.parentElement, txt = t.textContent;
      if (!p || !/\p{L}{2}/u.test(txt) || !shown(p) || p.closest('#debug, textarea, input, select, code, pre')) continue;
      const words = /\S+/g; let m;
      while ((m = words.exec(txt))) { if (m[0].length > 16) continue; const ls = /[\p{L}\p{N}'’]{2,}/gu; let k;
        while ((k = ls.exec(m[0]))) { const rg = document.createRange(); rg.setStart(t, m.index + k.index); rg.setEnd(t, m.index + k.index + k[0].length);
          const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top)));
          if (tops.size > 1 && !hit.has(k[0]) && hit.size < 6) { hit.add(k[0]); probs.push(`word broken across ${tops.size} lines: "${k[0]}" in ${name(p)}`); } } } } }
  // 6b3. no text runs under a button beside it, and a note is never squeezed to a column of single words (2.1.9, found by an
  //      independent reviewer: the note of the Records and the guest line of the results, both only in the online version)
  if (scope && !o.hud) {
    const btns = [...scope.querySelectorAll('button, a.btn, select')].filter(shown).map((e) => [e, vis(e)]).filter((x) => x[1]), hit = new Set();
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode, p = t.parentElement; if (!p || !/\S/.test(t.data) || !shown(p) || p.closest('button, a.btn, select, textarea, .toast')) continue;
      const c = vis(p); if (!c) continue; const rg = document.createRange(); rg.selectNodeContents(t); const rs = [...rg.getClientRects()].filter((r) => r.width > 0.5);
      // (only what is seen of the text: a line scrolled out of its panel is not drawn)
      for (const r of rs) for (const [e, b] of btns) { if (e.contains(p) || p.contains(e)) continue; const ox = Math.min(r.right, b.x1, c.x1) - Math.max(r.left, b.x0, c.x0), oy = Math.min(r.bottom, b.y1, c.y1) - Math.max(r.top, b.y0, c.y0);
        const k = name(p) + ' × ' + name(e); if (ox > 2 && oy > 3 && !hit.has(k) && hit.size < 4) { hit.add(k); probs.push(`text runs under a button: ${k} (${Math.round(ox)}×${Math.round(oy)}px)`); } }
      const words = t.data.trim().split(/\s+/), lines = new Set(rs.map((r) => Math.round(r.top))).size;
      if (words.length >= 6 && lines > 4 && lines > words.length * 0.6 && !hit.has(p)) { hit.add(p); probs.push(`${lines} lines for ${words.length} words: ${name(p)} (${Math.round(p.getBoundingClientRect().width)}px wide)`); } }
  }
  // 6c. a value stays inside its tile (Statistics, results, the menu's three figures)
  if (scope && !o.hud) for (const d of scope.querySelectorAll('.kv > div, .stat, .res-stat')) { const b = d.querySelector('b'); if (!b || !shown(b)) continue; const g = document.createRange(); g.selectNodeContents(b); const r = g.getBoundingClientRect(), D = d.getBoundingClientRect();
    if (r.right > D.right + 1 || r.left < D.left - 1) probs.push(`value "${b.textContent}" runs out of its tile by ${Math.max(r.right - D.right, D.left - r.left).toFixed(0)} px`); }
  // 6d. buttons that must be on the first screen, without scrolling
  if (o.first) for (const b of document.querySelectorAll(o.first)) { const r = b.getBoundingClientRect(); if (shown(b) && (r.bottom > innerHeight + 0.5 || r.top < -0.5)) probs.push(`${name(b)} is not on the first screen (${Math.round(r.top)}-${Math.round(r.bottom)} of ${innerHeight})`); }
  // 6e. things that stand under each other keep their distance (owner's phone, 2.1.7: "This is too cramped": the two rows of
  //     tabs, the table, Refresh and Play stood directly on each other). 8 px between two controls or boxes, 4 px between a
  //     text and a control, and 3.5 px inside one group whose rows belong together (tabs, the menu's list, swatches)
  if (scope && !o.hud) {
    const ctl = 'button, a.btn, select, textarea, input:not([type=checkbox]):not([type=color]):not([type=file]):not([type=range]):not([type=hidden])', bx = 'table, .acct-chip, .card, .tag, .kv > div, .res-stat', grp = '.seg, .nav, .swatches, .palette';
    const scr = new Map(), scroller = (e) => { const p = e.parentElement; if (!p || p === document.body) return null; if (!scr.has(p)) { const y = getComputedStyle(p).overflowY; scr.set(p, y === 'auto' || y === 'scroll' ? p : scroller(p)); } return scr.get(p); };
    const it = [...scope.querySelectorAll(ctl + ', ' + bx + ', label.f, summary, h1, h2, h3, h4, p, li')].filter((e) => shown(e) && !e.closest('.toast, #toasts')).map((e) => ({ e, solid: e.matches(ctl) || e.matches(bx), g: e.closest(grp), s: scroller(e) }));
    for (const n of new Set(it.map((x) => x.s))) if (n) n.scrollTop = 0; // (the checks above scrolled to each control)
    for (const x of it) { if (x.solid) x.r = x.e.getBoundingClientRect();
      else if (x.e.matches('label.f')) { const q = x.e.getBoundingClientRect(), c = getComputedStyle(x.e); x.r = { left: q.left, right: q.right, top: q.top + px(c.paddingTop), bottom: q.bottom - px(c.paddingBottom), width: q.width, height: q.height }; }
      else { const g = document.createRange(); g.selectNodeContents(x.e); x.r = g.getBoundingClientRect(); } } // (a text counts from its letters: the space inside its box is room too)
    const seen = (x) => { if (x.v === undefined) x.v = vis(x.e); return x.v; }, hit = new Set();
    for (const a of it) for (const b of it) { if (a === b || (!a.solid && !b.solid) || a.r.width < 2 || a.r.height < 2 || b.r.width < 2 || b.r.height < 2) continue;
      const need = a.g && a.g === b.g ? 3.5 : a.solid && b.solid ? 8 : 4, gap = b.r.top - a.r.bottom;
      if (gap < -3 || gap >= need - 0.1 || Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) < 4 || a.e.contains(b.e) || b.e.contains(a.e)) continue;
      // two lists that scroll on their own: only what is seen of them can stand together
      if (a.s !== b.s) { const u = seen(a), w = seen(b); if (!u || !w || u.y1 < a.r.bottom - 1 || w.y0 > b.r.top + 1) continue; }
      const k = name(a.e) + ' / ' + name(b.e); if (!hit.has(k) && hit.size < 6) { hit.add(k); probs.push(`cramped: ${gap.toFixed(1)} px between ${k}`); } }
  }
  // 6f. a board shows its scores whole (with large text they were cut at the right edge of a small phone: "9,876,54"), and a row
  //     of boards that goes on shows it: at some widths the next one began exactly behind the edge (2.1.9, independent review)
  if (scope && !o.hud) {
    for (const t of scope.querySelectorAll('.board-table')) { const b = t.parentElement; if (shown(t) && t.scrollWidth > b.clientWidth + 1) probs.push(`the board is cut at the side by ${t.scrollWidth - b.clientWidth} px`); }
    for (const t of scope.querySelectorAll('.tabstrip')) { const more = t.scrollWidth - t.clientWidth, m = getComputedStyle(t).maskImage || getComputedStyle(t).webkitMaskImage; if (shown(t) && more > 2 && !/gradient/.test(m || '')) probs.push(`nothing shows that the row of boards goes on (${more} px more)`); }
  }
  // 7. every screen with more content than fits can scroll vertically
  if (root && !o.hud) {
    const sc = [root, ...root.querySelectorAll('*')].filter((n) => { const s = getComputedStyle(n); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && n.scrollHeight > n.clientHeight + 1; });
    for (const n of sc) if (getComputedStyle(n).touchAction === 'none') probs.push(`${name(n)} overflows but blocks touch scrolling`);
  }
  return probs;
}

(async () => {
  const browser = await chromium.launch();
  // Boxes are measured here, not the 3D picture behind them. Without a graphics card drawing it took most of the time (one
  // screen of 1920 x 1080 had 6.5 of the 24 minutes of the CI job), so it is drawn twice a second, and every time for SHOTS.
  // Everything else of a frame (simulation, camera, HUD) runs as in the game
  if (!SHOTS) { const nc = browser.newContext.bind(browser);
    browser.newContext = async (opt) => { const c = await nc(opt); await c.addInitScript(() => window.addEventListener('load', () => { if (typeof Render === 'undefined') return; const draw = Render._render; let at = -1e9;
      Render._render = () => { const now = performance.now(); if (now - at >= 500) { at = now; draw(); } }; })); return c; }; }
  if (FONT) { // every page of this run renders in FONT (set on :root before the game's own scripts run)
    const nc = browser.newContext.bind(browser);
    browser.newContext = async (opt) => { const c = await nc(opt); await c.addInitScript((font) => {
      const add = () => { const st = document.createElement('style'); st.id = 'test-font'; st.textContent = ':root{--font:' + font + ',sans-serif !important}'; (document.head || document.documentElement).appendChild(st); };
      if (document.documentElement) add(); else new MutationObserver((m, ob) => { if (document.documentElement) { ob.disconnect(); add(); } }).observe(document, { childList: true });
    }, FONT); return c; };
    { // the font must really be there: a missing one falls back silently and the run would prove nothing
      const c = await nc(); const pg = await c.newPage(); await pg.setContent('<span id="a" style="font:100px monospace">0123456789</span><br><span id="b" style="font:100px serif">0123456789</span>');
      const same = await pg.evaluate((font) => ['a', 'b'].every((id) => { const e = document.getElementById(id), w0 = e.getBoundingClientRect().width; e.style.fontFamily = font + ',' + getComputedStyle(e).fontFamily; return Math.abs(e.getBoundingClientRect().width - w0) < 0.01; }), FONT);
      await c.close(); if (same) { console.log('layout: the font ' + FONT + ' is not installed here: nothing was tested'); await browser.close(); process.exit(2); }
    }
    console.log('layout: rendering in ' + FONT);
  }
  // waits until the fade-ins of a page or frame are over (a fixed time is not enough on a loaded machine, and a screen on the
  // first frame of its fade-in counts as not shown)
  // the menu is there, and the loading screen, which lies over it, is gone (on a slow machine that takes longer than the pause the tests made)
  const ready = (page) => page.waitForFunction(() => { if (typeof UI === 'undefined' || UI.current !== 'menu') return false; const l = document.getElementById('loading'); return l.classList.contains('done') && getComputedStyle(l).opacity === '0'; }, null, { timeout: 30000 });
  const fades = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((x) => { const t = x.effect && x.effect.getTiming(); return t && t.iterations !== Infinity && !(x.effect.target && x.effect.target.closest && x.effect.target.closest('#toasts, #pops')); /* notifications stay where the view put them; pop-ups are frozen (pass BU2) */ }).map((x) => x.finished.catch(() => {}))));
  const t0 = Date.now();
  for (const V of VIEWS) {
    if (ONLY && !ONLY.test(V.name)) continue;
    const ctx = await browser.newContext({ viewport: { width: V.w, height: V.h }, isMobile: V.touch && V.w < 1000, hasTouch: V.touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (V.inset) {
      // older Chromium (CI's pinned Playwright) has no safe-area override: the run continues without insets and says so
      try { const c = await ctx.newCDPSession(page); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: V.inset }); }
      catch (e) { if (!noInsets) console.log('note: this Chromium cannot emulate safe-area insets; checking without them'); noInsets = true; }
    }
    await page.goto('file://' + FILE);
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && typeof UI !== 'undefined' && UI.current === 'menu', null, { timeout: 30000 });
    // the tutorial and toasts must not get in the way of the screens under test
    await page.evaluate(() => { Save.data.settings.tutorialDone = true; UI._toast0 = UI.toast; UI.toast = () => {};
      // pop-ups the checks make stay, frozen at full size, until the next check (they fade and go after 1.15 s: the checks
      // measured nothing or a faded one, pass BU2); the game's own pop-ups are dropped, as its toasts are
      const pop0 = UI.pop.bind(UI); UI._pop0 = (t, b) => { const st = window.setTimeout; window.setTimeout = (f, ms) => (ms === 1150 ? 0 : st(f, ms)); try { pop0(t, b); } finally { window.setTimeout = st; }
        for (const c of UI._hud.pops.children) c.getAnimations().forEach((a) => { a.pause(); a.currentTime = 200; }); UI._popFit(); };
      UI.pop = () => {}; });
    const env = await page.evaluate(() => ({ coarse: matchMedia('(pointer: coarse)').matches, hoverNone: matchMedia('(hover: none)').matches }));
    const touchOnly = env.coarse && env.hoverNone;
    const check = async (label, setup, o = {}) => {
      await page.evaluate(() => { if (UI._hud) UI._hud.pops.textContent = ''; });
      let wrong = ''; if (setup) try { await page.evaluate(setup); } catch (e) { wrong = String(e.message).split('\n')[0]; } // (counted, and the other checks go on)
      if (o.screen && !wrong) await page.waitForFunction((n) => UI.current === n, o.screen, { timeout: 20000 });
      // let fade-ins finish (endless animations such as the new-best pulse are skipped)
      await page.waitForTimeout(60);
      // notifications slide in over their first 0.32 s (20 px from the right): measure them where they settle, not mid-slide,
      // which depended on machine load (seen once: 667x375 toast-pops-busy 'notification off screen', v1.13.3)
      await page.evaluate(() => { for (const t of document.querySelectorAll('#toasts .toast')) for (const a of t.getAnimations()) if (a.currentTime < 400) a.currentTime = 400; });
      await fades(page);
      const probs = await page.evaluate(audit, { touch: V.touch, touchOnly, wantKeys: !V.touch && o.keys, hud: !!o.hud, toasts: o.toasts || 0, maxInline: o.maxInline, first: o.first }); if (wrong) probs.unshift(wrong);
      const id = `${V.name} ${label}`;
      if (SHOTS) await page.screenshot({ path: path.join(OUT, id.replace(/[^\w.-]+/g, '_') + '.png') });
      if (probs.length) { fail++; failures.push(id + ':\n    ' + probs.slice(0, 12).join('\n    ') + (probs.length > 12 ? `\n    … ${probs.length - 12} more` : '')); }
      else pass++;
    };
    const screens = [['menu', "UI.show('menu')", { keys: true }], ['modes', "UI.show('modes')"], ['themes', "UI.show('themes')"], ['achievements', "UI.show('achievements')"],
      ['stats', "UI.show('stats')"], ['boards', "UI.show('boards')"], ['settings-graphics', "UI.show('settings',{tab:'graphics'})"], ['settings-audio', "UI.show('settings',{tab:'audio'})"],
      ['settings-controls', "UI.show('settings',{tab:'controls'})"], ['settings-access', "UI.show('settings',{tab:'access'})"], ['settings-data', "UI.show('settings',{tab:'data'})"],
      ['howto', "UI.show('howto')"], ['credits', "UI.show('credits')"], ['tutorial', "UI.show('tutorial',{then:()=>UI.show('menu')})"], ['studio', "Save.data.theme.recent = ['#ff3366', '#33ddff', '#ffee55', '#22cc88', '#aa66ff', '#ff9933', '#ffffff', '#101820']; Save.data.theme.favorites = ['#ff3366', '#33ddff', '#ffee55', '#22cc88', '#aa66ff', '#ff9933']; UI.show('studio'); const t0 = Date.now(); return new Promise(function w(r) { if (document.querySelector('.palette button') || Date.now() - t0 > 5000) r(); else setTimeout(() => w(r), 20); }).then(() => { if (!document.querySelector('.palette button')) throw new Error('studio palette empty after 5 s: the 44 px swatch check would be vacuous (pass CA b)'); })"],
      ['error', "UI.show('error',{msg:'Test message'})"]];
    for (const [label, js, o] of screens) await check(label, new Function(js), o);
    // as an iPhone's Safari shows it: with the hint about the Home Screen under the buttons (they touched, up to 2.3.0)
    if (V.touch) await check('settings-data-iphone', () => { const f = UI.iosBrowser; UI.iosBrowser = () => true; UI.installEvt = { prompt() {} }; try { UI.show('settings', { tab: 'data' }); } finally { UI.iosBrowser = f; UI.installEvt = null; } if (!document.getElementById('ios-install')) throw new Error('no hint'); });
    // a menu with a last run (the Last run card) and open mode options
    await check('menu-lastrun', () => { Save.data.lastRun = { mode: 'classic', score: 123456, dist: 4321, time: 95 }; UI.show('menu'); }, { keys: true });
    await check('modes-open', () => { UI.show('modes'); document.querySelectorAll('#modes details').forEach((d) => { d.open = true; }); });
    // a run: HUD while playing, the countdown, pause, results
    // (the HUD laid out as it is a frame later: its line under the score filled in; pass BP3)
    await page.evaluate(() => { Main.autoPause = () => {}; Main.startRun('classic'); Main.cdT = -1e6; /* the countdown holds its number: a new one zooms in from 1.6x (pass BR suite) */ UI.updateHud(Main.run, 60); });
    await check('countdown', null, { hud: true });
    await page.evaluate(() => { for (let i = 0; i < 600 && Main.state !== 'playing'; i++) Main.update(1 / 60); for (let i = 0; i < 30; i++) Main.update(1 / 60); });
    await check('hud', null, { hud: true });
    await check('pause', () => Main.pause());
    await check('photo', () => UI.show('photo'));
    await check('photo-picture', async () => { UI.show('photo'); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; UI.picture(c.toDataURL('image/png'), () => {}, () => {}); await document.querySelector('.dialog .keep').decode(); });
    await check('results', () => { Main.resume(); Main.state = 'playing'; UI.show(null); /* (its countdown was held above) */ for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.endRun('finish'); }, { keys: true, screen: 'results' });
    await check('results-picture', async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 630; UI.picture(c.toDataURL('image/png'), () => {}, () => {}); await document.querySelector('.dialog .keep').decode(); }); // (the results card, where there is no sheet to share it with)
    // the run once more: with its hint, and with the camera turned. As wide as its texts get: a run of half an hour, a six-digit score
    await check('replay', () => { UI.closeModal(); const run = Main.run, t = run.time; run.time = 1799.9; Replay.open(run, Main.lastSummary); run.time = t; for (let i = 0; i < 20; i++) Main.update(1 / 60); const W = Replay.on; W.still = true; Main.run.bonus = 654321; W.ui = null; Main.update(1 / 60); document.querySelector('.replay-time').textContent = '29:59.9 / ' + document.querySelector('.replay-time').textContent.split(' / ')[1]; }, { screen: 'replay' });
    await check('replay-turned', () => { const v = document.querySelector('#replay .photo-view'), ev = (t, x) => v.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: x, clientY: 90 })); ev('pointerdown', 200); ev('pointermove', 140); ev('pointerup', 140); Main.update(1 / 60); Render.photo.left = 0; }, { screen: 'replay' });
    await page.evaluate(() => { document.querySelector('#replay-done').click(); });
    // practice with checkpoints adds a button to pause and results; the confirmation dialog
    await page.evaluate(() => { Main.quitToMenu(); Save.data.settings.practice.checkpoints = true; Main.startRun('practice', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.run.cps = Main.run.cps.length ? Main.run.cps : [{ s: Main.run.st.s, x: 0, h: 0, t: 0 }]; });
    await check('practice-pause', () => Main.pause());
    await check('practice-results', () => { Main.resume(); Main.endRun('finish'); }, { keys: true, screen: 'results' });
    // the HUD in every mode that adds text beside the score (ghost gap, Weekly twist, checkpoints, Time Trial timer), with a
    // six-digit score and a combo; then at the largest HUD scale and text size (pass BO: these overlapped on phones)
    const hudRun = (mode, hs, fsz) => `Main.quitToMenu(); Save.data.settings.access.hudScale = ${hs}; Save.data.settings.access.textSize = ${fsz}; Main.applySettings();
      Main.startRun('${mode}', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Main.run.ghost = { pts: new Float32Array(9), n: 3, score: 1, dist: 1, endT: null }; Main.run.dist = 1500; Main.run.bonus = 998499; /* (moving the sphere could drop it into a gap: the run would end) */
      Main.run.combo = 5; Main.run.mult = 2.5; Main.run.invincible = true; /* the run goes on while a check measures */ Render.ghost = ${mode === 'weekly' ? 'null' : '[Main.run.st.s - 23, 0, 0]'}; UI.updateHud(Main.run, 60);`;
    for (const mode of ['daily', 'weekly', 'practice', 'timetrial']) await check('hud-' + mode, new Function(hudRun(mode, 1, 1)), { hud: true });
    for (const mode of ['daily', 'timetrial']) await check('hud-' + mode + '-large', new Function(hudRun(mode, 1.6, 1.5)), { hud: true });
    // the countdown and a 'Go!' pop-up over a daily HUD at the largest scales (pass BP3, BP7)
    const cdRun = (hs, fsz) => `Main.quitToMenu(); Save.data.settings.access.hudScale = ${hs}; Save.data.settings.access.textSize = ${fsz}; Main.applySettings();
      Main.startRun('daily'); Main.cdT = -1e6; Main.run.ghost = { pts: new Float32Array(9), n: 3, score: 1, dist: 1, endT: null }; Render.ghost = [Main.run.st.s - 23, 0, 0]; UI.updateHud(Main.run, 60);`;
    await check('countdown-daily', new Function(cdRun(1, 1)), { hud: true });
    await check('countdown-daily-large', new Function(cdRun(1.6, 1.5)), { hud: true });
    await check('pop-timetrial-large', new Function(hudRun('timetrial', 1.6, 1.5) + " UI._pop0('Go!', true); UI._pop0('+500 near miss');"), { hud: true });
    // wide pop-ups, as a run makes them (shard, perfect landing), never under the speedometer (pass BT; seen on CI)
    await check('pop-wide-large', new Function(hudRun('timetrial', 1.6, 1.5) + " UI._pop0('Go!', true); UI._pop0('Shard +63'); UI._pop0('Perfect landing +1,250'); UI._pop0('Rooftop landing +2,400');"), { hud: true });
    await check('pop-longer-large', new Function(hudRun('classic', 1.6, 1.5) + " UI._pop0('Go!', true); UI._pop0('Rooftop landing +2,400 · combo ×3'); UI._pop0('Perfect landing +1,250 · combo ×4'); UI._pop0('Hurdle x3 combo bonus +3,600');"), { hud: true });
    // notifications (an achievement and a new best) during a run at the largest scales and on the results screen (pass BQ7);
    // the slide-in is skipped to its resting place
    const toastJs = "UI._toast0('Level 2 reached', 'Level up'); UI._toast0('Unlocked: Fifty kilometres in one sitting', 'Achievement'); UI._toast0('New best: 1,234,567'); UI._pop0('Go!', true); UI._pop0('+500 near miss'); document.querySelectorAll('#toasts .toast').forEach((t) => t.getAnimations().forEach((a) => { a.pause(); a.currentTime = 1000; }));";
    await check('toast-hud-daily-large', new Function(hudRun('daily', 1.6, 1.5) + toastJs), { hud: true });
    await check('toast-results', new Function("Main.quitToMenu(); Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('finish');" + toastJs), { keys: true, screen: 'results' });
    // large text, a new best and a long previous-best line: Retry still on screen without scrolling (seen on CI at 568×320)
    await check('results-newbest-large', new Function("Main.quitToMenu(); Save.data.settings.access.hudScale = 1.6; Save.data.settings.access.textSize = 1.5; Main.applySettings(); Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; Main.endRun('finish'); UI.show('results', { run, sum: { score: 12345678, newBest: true, prevBest: 9876543, dist: 12345, time: 754, maxSpeed: 60, xp: 1234, level: 12, levelUp: true, nearMisses: 12, perfects: 3, shards: 40, bestCombo: 9, last: { score: 1234 } } });"), { keys: true, screen: 'results' });
    // results notifications are not carried into the menu (pass BU3)
    await check('toast-results-menu', new Function("Main.quitToMenu(); Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('finish');" + toastJs.replace(/UI\._pop0\([^)]*\); /g, '') + " Main.quitToMenu();"), { keys: true, maxInline: 0 });
    // a notification and four pop-ups, as a busy run makes them: every pop-up on screen (pass BU2)
    await check('toast-pops-busy', new Function(hudRun('classic', 1, 1) + " UI._toast0('Level 2 reached', 'Level up'); UI._pop0('Go!', true); UI._pop0('+500 near miss'); UI._pop0('Perfect landing +1,250'); UI._pop0('Hurdle x3 combo bonus');"), { hud: true });
    await check('toast-menu', new Function("Main.quitToMenu();" + toastJs.replace(/UI\._pop0\([^)]*\); /g, '')), { keys: true });
    await check('toast-menu-reshow', new Function("Main.quitToMenu();" + toastJs.replace(/UI\._pop0\([^)]*\); /g, '') + " UI.show('menu');"), { keys: true, toasts: 3 });
    await page.evaluate(() => document.querySelectorAll('#toasts .toast').forEach((t) => t.remove()));
    // large text again for the three checks below: 'toast-pops-busy' above resets both scales through hudRun, so from
    // v1.12.57 to 2.1.6 the checks named text150 ran at 100 % (found in 2.1.7 when a new check could not fail)
    await page.evaluate(() => { Main.quitToMenu(); Save.data.settings.access.hudScale = 1.6; Save.data.settings.access.textSize = 1.5; Main.applySettings(); });
    await check('menu-text150', () => { Main.quitToMenu(); UI.show('menu'); }, { keys: true });
    await check('practice-results-text150', () => { Main.startRun('practice', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
      Main.run.cps = Main.run.cps.length ? Main.run.cps : [{ s: Main.run.st.s, x: 0, h: 0, t: 0 }]; Main.endRun('finish'); }, { keys: true, screen: 'results' });
    // a short first score with large text: the figure keeps to its share of a low screen and Restart stays on the first
    // screen (2.1.6 let it grow to 14 % of the width on a sideways phone: no check had a short score at this text size)
    await check('results-short-text150', new Function("Main.quitToMenu(); Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; Main.endRun('finish'); UI.show('results', { run, sum: { score: 1914, newBest: true, prevBest: 0, dist: 1114, time: 75, maxSpeed: 40, xp: 120, level: 3, levelUp: false, nearMisses: 2, perfects: 1, shards: 12, bestCombo: 3, last: { score: 1234 } } });"), { keys: true, screen: 'results' });
    await page.evaluate(() => { Main.quitToMenu(); Save.data.settings.access.hudScale = 1; Save.data.settings.access.textSize = 1; Main.applySettings(); });
    // 2.5.0 a friend's challenge: the first screen of a new player and of one who comes back, the run, its results lost and won, the
    // row in the menu; a name of twenty letters and scores of six digits, at 150 % text too
    for (const fs of [1, 1.5]) {
      const sfx = fs > 1 ? '-text150' : '';
      await page.evaluate((fs) => { Main.quitToMenu(); Save.data.settings.access.textSize = fs; Main.applySettings(); Main.autoPause = () => {}; window.__last = Race.last;
        window.__race = (mine) => { const pts = []; for (let i = 0; i < 900; i++) pts.push(4 + i * 1.5, 1, 0); return { ok: true, mode: 'timetrial', seed: 'LAYOUT', tt: 180, gen: Ghost.gen(), ph: '0', score: 654321, dist: 1300, steps: 10800, time: 90, revives: 0, ranked: true, day: 1, name: 'Alexandria-the-Great', lost: false,
          text: '', miss: '', mine: mine ? { score: mine, text: '' } : null, ghost: { pts, n: 900, endT: null, cut: false } }; }; }, fs);
      await check('race-first' + sfx, () => { Save.data.settings.tutorialDone = false; Race.on = __race(0); UI.show('race'); Save.data.settings.tutorialDone = true; }, fs > 1 && V.w < 360 ? {} : { first: '#race-go' });
      await check('race-again' + sfx, () => { Race.on = __race(412345); UI.show('race'); }, fs > 1 && V.w < 360 ? {} : { first: '#race-go' });
      await check('race-roof' + sfx, () => { Save.data.settings.tutorialDone = false; Race.on = Object.assign(__race(0), { mode: 'rooftop', tt: 0 }); UI.show('race'); Save.data.settings.tutorialDone = true; }, fs > 1 && V.w < 360 ? {} : { first: '#race-go' });
      await check('race-hud' + sfx, () => { Race.on = __race(0); Main.startRun('timetrial', { race: Race.on, instant: true }); for (let i = 0; i < 60; i++) Main.update(1 / 60); UI.updateHud(Main.run, 60); }, { hud: true });
      await check('race-lost' + sfx, () => { const on = Online.enabled; Online.enabled = () => true; Main.run.bonus = 412345; Main.endRun('finish'); Online.enabled = on; if (!document.getElementById('res-off')) throw Error('no word about the leaderboards'); }, { keys: true, screen: 'results', first: '#res-retry' });
      await check('race-won' + sfx, () => { Main.restart(false); for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.run.bonus = 712345; Main.endRun('finish'); }, { keys: true, screen: 'results', first: '#race-send' });
      await page.evaluate(() => { Main.quitToMenu(); Save.data.wallet.shards = 500; Race.on = Object.assign(__race(0), { name: 'WWWWWWWWWWWWWWWWWWWW' }); Main.startRun('timetrial', { race: Race.on, instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; run.bonus = 123456; run.shards = 0; Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60); });
      await check('race-revive' + sfx, () => { const e = document.querySelector('.rv-score .muted'), p = e.closest('.panel').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); if (!/short of/.test(e.textContent) || g.getBoundingClientRect().right > p.right - 8 || e.closest('.panel').scrollWidth > e.closest('.panel').clientWidth + 1) throw Error('the name leaves the panel: ' + Math.round(g.getBoundingClientRect().right) + ' of ' + Math.round(p.right)); }, { screen: 'revive', first: V.h <= 500 || fs === 1 ? '#revive .nav .btn' : null });
      await page.evaluate(() => { Main.declineRevive(); Main.quitToMenu(); document.querySelectorAll('.toast').forEach((t) => t.remove()); });
      await check('race-menu' + sfx, () => { Main.quitToMenu(); Race.last = () => __race(0); UI.show('menu'); }, { keys: true });
      await page.evaluate(() => { Race.last = __last; Race.on = null; Save.data.settings.access.textSize = 1; Main.applySettings(); });
    }
    await check('confirm', () => { Main.quitToMenu(); UI.show('settings', { tab: 'data' }); UI.confirm('Erase everything? This cannot be undone.', 'Erase'); });
    await page.evaluate(() => { UI.closeModal(); Main.quitToMenu(); });
    // the revive offer (2.1.7: no check showed it): with a rewarded ad on offer and too few shards, and with enough of them.
    // On a phone held sideways every button is on the first screen, at 150 % text too (with too few shards "No thanks" and
    // Restart are the only ones that work, and they were below it)
    for (const fs of [1, 1.5]) for (const [what, shards, ad] of [['short-ad', 3, true], ['short', 3, false], ['pays', 500, false]]) {
      await page.evaluate(({ fs, shards, ad }) => { Main.quitToMenu(); Save.data.settings.access.textSize = fs; Main.applySettings(); Save.data.wallet.shards = shards; Main.autoPause = () => {};
        Ads.use(ad ? { name: 'test', rewardReady: () => true, rewarded: async () => false } : null);
        Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; run.bonus = 123456; run.shards = 0;
        Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60); }, { fs, shards, ad });
      await check(`revive-${what}${fs === 1 ? '' : '-text150'}`, null, { screen: 'revive', first: V.h <= 500 || fs === 1 ? '#revive .nav .btn' : null });
      // (the run's achievement notices, which are not `UI.toast`, would float over the next screens on a computer for 4 s)
      await page.evaluate(() => { Main.declineRevive(); Ads.use(null); Main.quitToMenu(); document.querySelectorAll('.toast').forEach((t) => t.remove()); });
    }
    // A long-time player's save: large numbers on every screen that shows them. (2.1.7: the menu's "Personal best" was
    // broken over two lines from 12,345 on a 320 px phone and from 123,456 on phones up to 390 px, also in 2.1.6. No
    // check had a large number there; it was found when a short run's best happened to reach three digits at 150 %.)
    for (const fs of [1, 1.5]) {
      await page.evaluate((fs) => { const D = Save.data, big = 1234567, now = Date.now();
        for (const u of ['', 'u-']) for (const k of ['classic', 'hardcore', 'timetrial-30', 'timetrial-60', 'timetrial-90', 'timetrial-180', 'rooftop', 'nojump', 'precision', 'daily', 'weekly', 'zen', 'practice']) {
          D.records[u + k] = { best: big, dist: 54321, time: 3456.7, date: now, seed: 'ABCDEFGH', maxDist: 54321 };
          D.boards[u + k] = Array.from({ length: 10 }, (_, i) => ({ score: big - i * 11111, dist: 54321 - i * 100, time: 3456.7 - i, speed: 61.2, date: now - i * 864e5, seed: 'ABCDEFGH' })); }
        D.daily = { date: localDateKey(), best: big, attempts: 123, history: {} }; D.weekly = { week: isoWeekKey(), best: big, attempts: 123, history: {} };
        for (let i = 0; i < 14; i++) D.daily.history[localDateKey(new Date(now - i * 864e5))] = big - i * 1000;
        for (let i = 0; i < 8; i++) D.weekly.history[isoWeekKey(new Date(now - i * 7 * 864e5))] = big - i * 1000;
        D.wallet = { shards: 1234567, earned: 2345678, spent: 1111111 }; D.progress.xp = 98765432;
        // every achievement is seen both unlocked and locked: one half at each text size
        D.progress.achievements = {}; ACH.forEach((a, i) => { if (i % 2 === (fs === 1 ? 0 : 1)) D.progress.achievements[a[0]] = now - i * 864e5; });
        for (const k of Object.keys(D.stats)) D.stats[k] = k === 'biomesSeen' ? 255 : k === 'maxSpeed' ? 71.3 : 12345678;
        D.lastRun = { mode: 'classic', score: big, dist: 54321, time: 3456.7, speed: 61.2, date: now, k: 'classic', dev: false };
        D.settings.access.hudScale = 1; D.settings.access.textSize = fs; Main.applySettings(); Main.quitToMenu(); }, fs);
      const sfx = fs === 1 ? '' : '-text150';
      await check('veteran-menu' + sfx, () => UI.show('menu'), { keys: true });
      await check('veteran-modes' + sfx, () => { UI.show('modes'); document.querySelectorAll('#modes details').forEach((d) => { d.open = true; }); });
      await check('veteran-stats' + sfx, () => UI.show('stats'));
      await check('veteran-boards' + sfx, () => UI.show('boards', { key: 'daily' }));
      await check('veteran-achievements' + sfx, () => UI.show('achievements'));
    }
    await page.evaluate(() => { Save.data.settings.access.textSize = 1; Main.applySettings(); Main.quitToMenu(); });
    if (V.touch) {
      // browser toolbar showing / hiding (height changes) and an orientation change, without a reload
      await page.setViewportSize({ width: V.w, height: Math.round(V.h * 0.88) });
      await check('menu-toolbar', () => UI.show('menu'));
      await page.setViewportSize({ width: V.h, height: V.w });
      await check('menu-rotated', null);
      await page.evaluate(() => UI.show('settings', { tab: 'controls' }));
      await check('settings-rotated', null);
      await page.setViewportSize({ width: V.w, height: V.h });
      await check('menu-rotated-back', () => UI.show('menu'));
    }
    if (errors.length) { fail++; failures.push(`${V.name}: page errors: ${errors.join(' | ')}`); }
    await ctx.close();
    console.log(`${V.name} done (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  const extra = async (label, fn) => {
    if (ONLY && !ONLY.test(label)) return;
    try { const probs = await fn(); if (probs.length) { fail++; failures.push(label + ':\n    ' + probs.slice(0, 12).join('\n    ')); } else pass++; }
    catch (e) { fail++; failures.push(label + ': ' + e.message); }
  };
  // iPhone Safari has no element fullscreen: no Fullscreen buttons that could only fail
  await extra('no-fullscreen-api', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });
    await page.goto('file://' + FILE);
    await ready(page);
    const r = await page.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; const m = !!document.getElementById('menu-fullscreen'); Main.startRun('classic'); Main.pause(); const p = [...document.querySelectorAll('#ui button')].some((b) => /Fullscreen/.test(b.textContent)); Main.quitToMenu(); return { m, p }; });
    await ctx.close();
    return r.m || r.p ? ['Fullscreen buttons shown without a Fullscreen API: ' + JSON.stringify(r)] : [];
  });
  // the online screens (shown only with the online service on: the local mock here, not running, so boards say they are
  // unavailable): the menu's account line and buttons, the account screen, Online leaderboards, Settings → Online and the
  // results of a ranked run with its online side, on a phone (portrait, landscape, small) and a desktop
  for (const [w, h, phone] of [[390, 844, 1], [844, 390, 1], [360, 640, 1], [1280, 720, 0], [320, 568, 1], [430, 932, 1], [932, 430, 1]]) await extra(`online-${w}x${h}`, async () => {
    const ctx = await browser.newContext(phone ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    try { if (phone) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: w < h ? { top: 47, bottom: 34, left: 0, right: 0 } : { top: 0, bottom: 21, left: 47, right: 47 } }); } } catch (e) { /* older Chromium */ }
    await page.goto('file://' + FILE + '?online=local');
    await ready(page);
    const probs = [];
    const screens = [["UI.show('menu')", '#nav-account', '#nav-online', '#nav-daily'], ["UI.show('settings', { tab: 'online' })", '#online-signin'], ["UI.show('account')", '#acct-user', '#acct-submit'],
      ["UI.show('account', { tab: 'create' })", '#acct-pass2'], ["UI.show('online')", '#online-play', '.online-board'],
      ["Main.autoPause = () => {}; Main.startRun('classic', { instant: true }); Main.update(1 / 60); Main.endRun('crash')", '#res-retry', '#res-menu', '.res-online', '.res-online #nav-account, .res-online .acct-chip .btn']];
    for (const [js, ...want] of screens) {
      await page.evaluate(new Function('Save.data.settings.tutorialDone = true; UI.toast = () => {};' + js));
      await page.waitForTimeout(500); await fades(page);
      probs.push(...(await page.evaluate(audit, { touch: !!phone, touchOnly: !!phone })).map((x) => js.slice(0, 40) + ': ' + x));
      for (const sel of want) if (!(await page.evaluate((q) => !!document.querySelector('#ui ' + q.split(', ').join(', #ui ')), sel))) probs.push(js.slice(0, 40) + ': missing ' + sel);
      // every labelled field: the label's text fits its own box and sits clear of the input (pass CS b-P2-1: the account
      // form's labels were squeezed into a sliver beside the inputs and drawn over them on phones)
      probs.push(...(await page.evaluate(() => [...document.querySelectorAll('#ui .acct-form label.f')].map((l) => { const s = l.querySelector('span'), i = l.querySelector('input'); if (!s || !i) return null; const a = s.getBoundingClientRect(), b = i.getBoundingClientRect(); return s.scrollWidth > Math.ceil(a.width) + 1 || !(a.bottom <= b.top + 0.5 || a.right <= b.left + 0.5) ? 'label "' + s.textContent + '" overlaps its input' : null; }).filter(Boolean))).map((x) => js.slice(0, 40) + ': ' + x));
      if (SHOTS) await page.screenshot({ path: path.join(OUT, `online-${w}x${h}-${screens.findIndex((x) => x[0] === js)}.png`) });
    }
    // Restart is on screen without scrolling at the top of the results, whatever the online side holds
    const rr = await page.evaluate(() => { const b = document.querySelector('#res-retry').getBoundingClientRect(); return b.bottom <= innerHeight + 0.5 && b.top >= -0.5; });
    if (!rr) probs.push('Restart is not on screen on the results');
    // the signed-in account screen at 150 % text, its verified bests arriving after it is shown (2.1.7: a large one ran out
    // of its tile until the screen was opened again). The answer is set by hand; nothing is sent
    await page.evaluate(() => { Main.quitToMenu(); document.querySelectorAll('.toast').forEach((t) => t.remove()); // (the run's own notices)
      Save.data.settings.access.textSize = 1.5; Main.applySettings();
      Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {};
      Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester'; Online.my = {}; Online.myAt = 0;
      UI.show('account');
      Online.my = Object.fromEntries(SCREENS.onlineKeys().concat(SCREENS.onlineKeys(true)).map((k) => [k, { score: 12345678, rank: 12 }])); Online.myAt = Date.now(); Online.emit(); });
    await page.waitForTimeout(500); await fades(page);
    probs.push(...(await page.evaluate(audit, { touch: !!phone, touchOnly: !!phone })).map((x) => 'verified bests: ' + x));
    if (!(await page.evaluate(() => document.querySelectorAll('#ui .my-scores .kv > div').length > 5))) probs.push('the verified bests are not shown');
    // (at 150 %: a long score has the line to itself and its rank stands right below. Up to 2.1.11's review it stood beside it at any size, over the last digits)
    for (const x of await page.evaluate(() => [...document.querySelectorAll('#ui .my-scores .kv > div')].filter((d) => { const q = document.createRange(), e = d.querySelector('i'); if (!e || e.getClientRects().length !== 1) return true; q.selectNodeContents(d.querySelector('b')); const b = q.getBoundingClientRect(), i = e.getBoundingClientRect(), beside = i.left >= b.right + 2 && i.top < b.bottom - 4 && i.bottom > b.top + 4, below = i.top >= b.bottom - 6 && i.top < b.bottom + 14 && Math.abs(i.left - b.left) < 3; return !beside && !below; }).map((d) => d.textContent).slice(0, 3))) probs.push('the rank is neither beside its score nor below it: ' + x);
    if (SHOTS) await page.screenshot({ path: path.join(OUT, `online-${w}x${h}-bests.png`) });
    // a guest and a signed-in player at three text sizes: the Records with their button to the online boards, and the results
    // with the guest's line, or the player's own long figures (2.1.9). The board's answer is set by hand
    for (const fs of [1, 1.25, 1.5]) for (const guest of [true, false]) {
      await page.evaluate(({ fs, guest }) => { if (Main.state !== 'menu') Main.quitToMenu(); Save.data.settings.access.textSize = fs; Main.applySettings();
        Online.st.session = guest ? null : { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = guest ? '' : 'Tester'; Online.st.queue = []; Online.results = {};
        const row = (rank, me) => ({ rank, name: me ? 'Tester' : 'Player ' + rank, score: 2234567 - rank, me });
        Online.standing = async () => ({ mine: guest ? null : { verified: true, rank: 1234, score: 1234567 }, would: guest ? 1234 : 0, next: { gap: 123456, name: 'Somebody Else' }, top: Array.from({ length: 10 }, (_, i) => row(i + 1)), near: guest ? [] : [row(1233), row(1234, true), row(1235)] });
        Main.autoPause = () => {}; UI.show('boards'); }, { fs, guest });
      await page.waitForTimeout(120); await fades(page);
      const at = `text ${fs * 100} %, ${guest ? 'guest' : 'signed in'}: `;
      probs.push(...(await page.evaluate(audit, { touch: !!phone, touchOnly: !!phone })).map((x) => at + 'Records: ' + x));
      await page.evaluate(() => { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('crash'); });
      await page.waitForFunction(() => document.querySelectorAll('#ui .res-stat').length > 1, null, { timeout: 10000 }); await page.waitForTimeout(80); await fades(page);
      probs.push(...(await page.evaluate(audit, { touch: !!phone, touchOnly: !!phone })).map((x) => at + 'results: ' + x));
      const who = await page.evaluate(() => { const b = document.querySelector('#ui .res-online .acct-chip .acct-who b'); return b ? [b.textContent, b.scrollWidth <= b.clientWidth + 1] : null; });
      if (!who || !who[1]) probs.push(at + 'the account line is cut: ' + JSON.stringify(who));
      if (SHOTS) await page.screenshot({ path: path.join(OUT, `online-${w}x${h}-res-${fs * 100}-${guest ? 'guest' : 'in'}.png`), fullPage: false });
    }
    await ctx.close();
    return probs;
  });
  // the same screens with the boards answering, as a guest and signed in: the size of the owner's in-app browser (402x671, the
  // picture that came with "This is too cramped", 2.1.8), a small phone, a phone held sideways and a desktop, at 100 % and
  // 150 % text. The answers are set by hand; nothing is sent
  for (const [w, h, phone] of [[402, 671, 1], [320, 568, 1], [844, 390, 1], [1280, 720, 0], [430, 932, 1], [360, 640, 1]]) await extra(`boards-${w}x${h}`, async () => {
    const ctx = await browser.newContext(phone ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } }), page = await ctx.newPage(), probs = [];
    await page.goto('file://' + FILE + '?online=local');
    await ready(page);
    await page.evaluate(() => { Save.data.settings.tutorialDone = true; UI.toast = () => {}; Main.autoPause = () => {};
      Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {};
      Online.board = async () => [{ name: 'Tester', score: 13930, dist: 9120, time: 171 }, { name: 'Somebody Else', score: 9120, dist: 7120, time: 151 }];
      Save.data.boards.classic = [{ score: 13930, dist: 9120, time: 171, speed: 210, date: Date.now(), seed: 'ABCD2345' }, { score: 1393, dist: 912, time: 17, speed: 110, date: Date.now(), seed: 'ABCD2346' }]; });
    for (const fs of [1, 1.5]) for (const guest of [true, false]) for (const [label, js, want] of [['online boards', "UI.show('online')", '.online-board tbody tr'], ['unranked boards', "UI.show('online', { unr: true })", '.online-board tbody tr'],
      ['records', "UI.show('boards', { key: 'classic' })", 'tbody tr'], ['records of the Daily', "UI.show('boards', { key: 'daily' })", '#to-online'], ['account', "UI.show('account')", '.acct'], ['settings online', "UI.show('settings', { tab: 'online' })", '.acct-chip'], ['menu', "UI.show('menu')", '#nav-online']]) {
      if (label === 'menu' && fs > 1) continue; // (at 150 % text the account box leaves Play half under the edge of the two smallest screens: KNOWN_ISSUES)
      await page.evaluate(({ fs, guest }) => { Save.data.settings.access.textSize = fs; Main.applySettings();
        Online.st.session = guest ? null : { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = guest ? '' : 'Tester';
        Online.my = guest ? {} : Object.fromEntries(SCREENS.onlineKeys().concat(SCREENS.onlineKeys(true)).map((k) => [k, { score: 13930, rank: 1 }])); Online.myAt = Date.now(); Online.emit(); }, { fs, guest });
      await page.evaluate(new Function(js)); await page.waitForTimeout(80); await fades(page);
      const at = `${label}, ${guest ? 'guest' : 'signed in'}, text ${fs * 100} %: `;
      if (!(await page.evaluate((q) => !!document.querySelector('#ui ' + q), want))) probs.push(at + 'missing ' + want);
      probs.push(...(await page.evaluate(audit, { touch: !!phone, touchOnly: !!phone })).map((x) => at + x));
      // a name of 20 letters can be read whole in its field
      const cut = await page.evaluate(() => { const i = document.querySelector('#ui .name-row input'); if (!i) return 0; const v = i.value; i.value = 'Prismatic_Descent-20'; const d = i.scrollWidth - i.clientWidth; i.value = v; return d; }); if (cut > 1) probs.push(at + `a name of 20 letters is cut by ${cut} px in its field`);
      if (SHOTS) await page.screenshot({ path: path.join(OUT, `boards-${w}x${h}-${label.replace(/ /g, '-')}-${guest ? 'guest' : 'in'}-${fs * 100}.png`) });
    }
    await ctx.close(); return probs;
  });
  // The owner's own screen ("This is too cramped", an iPhone 390 px wide in its in-app browser, 651 px of it for the game):
  // signed in, first on a board of one, everything from the heading to the last button is on the first screen (up to 2.1.10
  // the last button was cut off), and no two rows stand closer than 8 px. The picture that came with the message shows the
  // phone's own typeface (Avenir Next): its texts are up to 5 % narrower than here and its rows as high, so what fits here
  // fits there. The typeface decides what fits, so this counts where the text is about as wide as on the phones (Inter, or
  // narrower: 229 px for the sample); in a wide one (DejaVu Sans: 269) only the room between the rows is checked
  await extra('owner-online-390x651', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), probs = [];
    await page.goto('file://' + FILE + '?online=local'); await ready(page);
    const wide = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.font = '600 16px ' + getComputedStyle(document.body).fontFamily; return c.measureText('Online leaderboards · verified').width; }) > 235;
    if (wide && /inter/i.test(FONT)) probs.push('Inter is wider than it was: this check has to be adjusted');
    // (four players on the board of the owner's phone, three for a guest; every further one had pushed the last button 34 px off the screen, 2.3.0)
    for (const [w, h, n, guest] of [[390, 651, 1], [390, 651, 2], [390, 651, 4], [360, 640, 2], [430, 740, 5], [390, 651, 3, true], [360, 640, 2, true], [430, 740, 5, true]]) for (const unr of [false, true]) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(([unr, n, guest]) => { Save.data.settings.tutorialDone = true; UI.toast = () => {}; UI.show('menu'); Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {};
        Online.board = async () => ['Admin', 'doubleB', 'ThirdPlayer', 'Fourth', 'Fifth_one'].slice(0, n).map((name, i) => ({ name, score: 13930 - i * 2400, dist: 9120 - i * 900, time: 171 - i * 9 })); Online.st.session = guest ? null : { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = guest ? null : 'Admin'; Online.ownResults();
        Online.my = guest ? {} : Object.fromEntries(SCREENS.onlineKeys().concat(SCREENS.onlineKeys(true)).map((k) => [k, { score: 13930, rank: 1 }])); Online.myAt = Date.now(); UI.show('online', { unr }); }, [unr, n, !!guest]);
      await page.waitForFunction(([n, guest]) => document.querySelectorAll('#ui .online-board tbody tr').length === n && !!document.querySelector('#ui .online-board tbody tr.me') === !guest && !!document.querySelector('#ui .acct-chip.guest') === guest, [n, !!guest]); await fades(page);
      const r = await page.evaluate(() => { const B = (e) => e.getBoundingClientRect(), last = document.querySelector('#ui .foot-row .btn:last-child'); let s = last; while (s && !/auto|scroll/.test(getComputedStyle(s).overflowY)) s = s.parentElement;
        const rows = ['.head', '.acct-chip', '.rank-tabs', '.tabstrip', '.board-head', '.online-board > p.small', '.online-board table', '.foot-row'].map((q) => [q, document.querySelector('#ui ' + q)]).filter((x) => x[1] && x[1].offsetParent).map(([q, e]) => [q, B(e).top, B(e).bottom]);
        const f = [...document.querySelectorAll('#ui .foot-row .btn')].map((e) => Math.round(B(e).top)), H = document.querySelector('#ui .head h2'), hl = Math.round(B(H).height / parseFloat(getComputedStyle(H).lineHeight) || B(H).height / parseFloat(getComputedStyle(H).fontSize) / 1.4);
        return { apart: f[0] !== f[1], hl, over: s.scrollHeight - s.clientHeight, cut: Math.round(B(last).bottom - B(s).bottom), rows, close: rows.slice(1).map((x, i) => [rows[i][0] + ' / ' + x[0], Math.round(x[1] - rows[i][2])]).filter((x) => x[1] < 8) }; });
      const at = `${w}x${h}, ${n} player${n > 1 ? 's' : ''}, ${unr ? 'unranked' : 'ranked'}${guest ? ', a guest' : ''}: `;
      if (!wide && (r.over > 0 || r.cut > 0)) probs.push(at + `${r.over} px do not fit, the last button is cut by ${r.cut} px`); if (!wide && (r.apart || r.hl !== 1)) probs.push(at + `the buttons are ${r.apart ? 'not ' : ''}side by side, the heading has ${r.hl} line(s)`); if (r.close.length) probs.push('closer than 8 px: ' + JSON.stringify(r.close)); if (r.rows.length < 7) probs.push('rows not found: ' + JSON.stringify(r.rows.map((x) => x[0])));
      if (SHOTS) await page.screenshot({ path: path.join(OUT, `owner-online-${w}x${h}-${n}-${unr ? 'unranked' : 'ranked'}${guest ? '-guest' : ''}.png`) });
    }
    await ctx.close(); return probs;
  });
  // photo mode gave the pause menu a button more: on a phone it still needs no scrolling, upright or held sideways (there up to
  // 178 px had to be scrolled before), and the two buttons that share a line keep to one line each. So it is with the two
  // buttons more that Practice has, and with the largest text on phones as large as the owner's; the panel is wider with
  // larger text (a computer's window of 1366 × 650: two columns, no scrolling)
  await extra('pause-fits', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), probs = [];
    await page.goto('file://' + FILE); await ready(page);
    await page.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; window.__toast = UI.toast; UI.toast = () => {}; Object.assign(Save.data.settings.practice, { checkpoints: true, invincible: true });
      window.__paused = (mode, fs) => { if (Main.run) Main.quitToMenu(); Save.data.settings.access.textSize = fs; Main.applySettings(); Main.startRun(mode, { instant: true, skipTutorial: true, seed: 'PAUSE' }); for (let i = 0; i < 60; i++) Main.update(1 / 60); Main.pause(); }; });
    for (const [mode, fs, note] of [['classic', 1, false], ['classic', 1, true], ['practice', 1, false], ['classic', 1.5, false], ['practice', 1.5, false]]) for (const [w, h] of [[320, 568], [360, 560], [375, 553], [390, 651], [430, 740], [568, 320], [667, 375], [740, 360], [844, 390], [932, 430], ...(fs > 1 ? [[1366, 650]] : [])]) {
      if (w === 320 && h === 568) await page.evaluate(([mode, fs]) => __paused(mode, fs), [mode, fs]);
      if (note && Math.min(w, h) === 320) continue; // (a notice that came during the run: a phone shows it in this menu for a few seconds; every button is still in view, but on the smallest phones)
      await page.setViewportSize({ width: w, height: h }); await page.evaluate((note) => { UI.show('settings'); document.querySelectorAll('.toast').forEach((t) => t.remove()); if (note) __toast.call(UI, 'New in the Studio: Neon', 'Level 2'); UI.show('pause'); }, note); await fades(page);
      const r = await page.evaluate(() => { const bs = [...document.querySelectorAll('#ui .nav .btn')], last = bs[bs.length - 1]; let e = last.parentElement; const over = []; while (e && e !== document.body) { if (/auto|scroll/.test(getComputedStyle(e).overflowY)) over.push(e.scrollHeight - e.clientHeight); e = e.parentElement; }
        const lines = (b) => { const q = document.createRange(); q.selectNodeContents(b); return new Set([...q.getClientRects()].map((x) => Math.round(x.top))).size; }; return { note: document.querySelectorAll('#ui .inline-toasts .toast').length, n: bs.length, full: UI.canFullscreen(), over: Math.max(0, ...over), out: Math.round(last.getBoundingClientRect().bottom - innerHeight), low: Math.min(...bs.map((b) => b.getBoundingClientRect().height)), two: bs.filter((b) => lines(b) > 1).map((b) => b.textContent) }; });
      // (large text: a phone as large as the owner's needs no scrolling upright, nor from 667 px on held sideways; Practice on the lowest screen is 28 px too long, with large text more)
      const whole = mode === 'classic' ? fs === 1 || h > 600 || w > 600 : fs === 1 ? w !== 568 && !(w === 320 && process.env.FONT) : w > 1000, prac = mode === 'practice';
      if (r.note !== +note || r.n !== (prac ? 10 : 8) - (r.full ? 0 : 1) || whole && (!note && r.over > 0 || r.out > 0) || r.low < 43.5 || r.two.some((x) => !(prac && (fs > 1 || w === 320) && (w < 480 || w > 1000) && x === 'Restart from checkpoint'))) probs.push(`${mode} ${w}x${h} text ${fs}: ` + JSON.stringify(r));
      if (SHOTS) await page.screenshot({ path: path.join(OUT, `pause-fits-${mode}-${w}x${h}-${fs}${note ? '-notice' : ''}.png`) });
    }
    await ctx.close(); return probs;
  });
  // a board fits at every phone width, not only at the sizes above: the results' board and the online one from 320 to 440 px
  // in steps of 5, at four text sizes, with seven-figure scores (2.1.9: between 361 and 415 px the score ran out by up to
  // 17 px with large text, while the sizes on either side were fine)
  await extra('board-widths', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), probs = []; let n = 0;
    await page.goto('file://' + FILE + '?online=local');
    await ready(page);
    await page.evaluate(() => { Save.data.settings.tutorialDone = true; UI.toast = () => {}; Main.autoPause = () => {};
      Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {};
      Online.st.session = { access: 'x', refresh: 'y', exp: Date.now() + 1e9, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester';
      const row = (rank, me) => ({ rank, name: me ? 'Tester' : 'Player ' + rank, score: 2234567 - rank, dist: 123456, time: 1711, me });
      Online.standing = async () => ({ mine: { verified: true, rank: 1234, score: 1234567 }, would: 0, next: { gap: 123456, name: 'Somebody Else' }, top: Array.from({ length: 10 }, (_, i) => row(i + 1)), near: [row(1233), row(1234, true), row(1235)] });
      Online.board = async () => Array.from({ length: 10 }, (_, i) => row(i + 1)); });
    for (const scr of ['results', 'online']) for (const fs of [1, 1.25, 1.3, 1.5]) {
      await page.evaluate(({ scr, fs }) => { if (Main.state !== 'menu') Main.quitToMenu(); Save.data.settings.access.textSize = fs; Main.applySettings();
        if (scr === 'online') UI.show('online'); else { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('crash'); } }, { scr, fs });
      await page.waitForFunction(() => document.querySelectorAll('#ui .board-table tr').length > 8, null, { timeout: 10000 });
      const bad = [];
      for (let w = 320; w <= 440; w += 5) { await page.setViewportSize({ width: w, height: 844 });
        const d = await page.evaluate(async () => { await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); const t = document.querySelector('#ui .board-table'); return [innerWidth, t.scrollWidth - t.parentElement.clientWidth]; });
        if (d[0] !== w) probs.push(`the window is ${d[0]} px wide, not ${w}`); n++; if (d[1] > 0) bad.push(`${d[1]} px at ${w}`); }
      if (bad.length) probs.push(`${scr}, text ${fs * 100} %: the board is cut at the side by ` + bad.join(', '));
    }
    await ctx.close(); if (n !== 200) probs.push(`only ${n} of 200 tables were measured`); return probs;
  });
  // a screen's header on the smallest phones: Back stands beside its title wherever both fit on one line, else under it, and
  // the title is never smaller than the text below it (2.1.10: with large text Back went under short titles, too). The studio's
  // title is whole beside its three buttons (up to 2.1.9 "Customisa…" at 320 px)
  await extra('headers-small', async () => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), probs = []; let n = 0, under = 0;
    await page.goto('file://' + FILE); await ready(page);
    await page.evaluate(() => { Save.data.settings.tutorialDone = true; UI.toast = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {}; });
    for (const w of [320, 344, 360, 375]) for (const fs of [1, 1.15, 1.25, 1.5]) { await page.setViewportSize({ width: w, height: 640 });
      const r = await page.evaluate(async (fs) => { Save.data.settings.access.textSize = fs; Main.applySettings(); const o = [], pen = document.createElement('canvas').getContext('2d');
        for (const scr of ['modes', 'themes', 'achievements', 'stats', 'boards', 'settings', 'howto', 'credits', 'online', 'account']) { UI.show(scr); await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
          const h = document.querySelector('#ui .wide > .head'), t = h.querySelector('h2'), b = h.lastElementChild, T = t.getBoundingClientRect(), B = b.getBoundingClientRect(), is = parseFloat(getComputedStyle(t).fontSize);
          const own = t.style.fontSize; t.style.fontSize = ''; pen.font = getComputedStyle(t).font; const full = pen.measureText(t.textContent).width; t.style.fontSize = own;
          o.push({ title: t.textContent, room: Math.round(h.clientWidth - full - B.width - parseFloat(getComputedStyle(h).columnGap)), under: B.top > T.bottom - 4, right: Math.round(h.getBoundingClientRect().right - B.right), px: is, text: 15 * fs }); }
        Studio.open(); UI.show('studio'); await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); const t = document.querySelector('.studio .head h2');
        return [innerWidth, o, t.scrollWidth - t.clientWidth, parseFloat(getComputedStyle(t).fontSize)]; }, fs);
      if (r[2] > 0 || r[3] < 11) probs.push(`${w} px, text ${Math.round(fs * 100)} %, the studio's title: ${r[2]} px cut off, ${r[3]} px high`);
      if (r[0] !== w || r[1].length !== 10) probs.push(`${w}: measured at ${r[0]}, ${r[1].length} screens`);
      for (const x of r[1]) { n++; if (x.under) under++; const at = `${w} px, text ${Math.round(fs * 100)} %, "${x.title}": `;
        if (x.under && x.room >= 2) probs.push(at + `Back stands under a title that leaves ${x.room} px beside it`); if (x.px < x.text * 0.98) probs.push(at + `the title is ${x.px} px, the text ${x.text.toFixed(1)} px`); if (Math.abs(x.right) > 1) probs.push(at + `Back ends ${x.right} px before the right edge`); } }
    await ctx.close(); if (n !== 160 || !under) probs.push(`${n} of 160 headers measured, ${under} with Back under the title`); return probs;
  });
  // a replay at the other text and HUD sizes: every control in reach and on the screen, the score free, the pop-ups above the
  // controls (2.3.0). The texts as wide as they get: a run of half an hour, a six-digit score
  for (const [w, h, touch] of [[390, 651, 1], [320, 568, 1], [360, 640, 1], [568, 320, 1], [844, 390, 1], [768, 1024, 1], [1280, 720, 0]]) await extra(`replay-${w}x${h}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), probs = [];
    await page.goto('file://' + FILE); await ready(page); // (the loading screen lies over the menu for a moment more)
    await page.evaluate(() => { Render._render = () => {}; Main.loop = () => {}; Main.autoPause = () => {}; UI.toast = () => {}; Save.data.settings.tutorialDone = true; Main.startRun('classic', { instant: true, seed: 'PHOTO' }); for (let i = 0; i < 90; i++) Main.update(1 / 60); Main.endRun('quit'); Main.run.time = 1799.9; });
    for (const fs of [1, 1.25, 1.5]) for (const hs of [0.75, 1, 1.5]) for (const turned of [0, 1]) {
      await page.evaluate(([fs, hs, turned]) => { const A = Save.data.settings.access; A.textSize = fs; A.hudScale = hs; Main.applySettings(); Replay.open(Main.run, Main.lastSummary); const W = Replay.on; for (let i = 0; i < 20; i++) Main.update(1 / 60); W.still = true; Main.run.bonus = 654321; W.ui = null; if (turned) { W.cam = true; UI.show('replay'); W.ui = null; }
        Main.update(1 / 60); document.querySelector('.replay-time').textContent = '29:59.9 / 29:59.9'; for (const t of ['Perfect landing +75', 'Rooftop shortcut +120', 'Shard ×12 +25']) UI.pop(t); }, [fs, hs, turned]);
      await page.waitForTimeout(30); const r = await page.evaluate(audit, { touch: !!touch, touchOnly: !!touch, hud: false }); if (await page.evaluate(() => !document.querySelector('#replay .replay-time').textContent.includes('29:59.9 / 29'))) r.push('the time was not measured');
      for (const x of r) probs.push(`text ${fs * 100} %, HUD ${hs * 100} %${turned ? ', turned' : ''}: ${x}`); if (SHOTS) await page.screenshot({ path: path.join(OUT, `replay-${w}x${h}-${fs}-${hs}-${turned}.png`) }); await page.evaluate(() => { Replay.close(); }); }
    await ctx.close(); return probs;
  });
  // a notification that is still showing when a screen is opened leaves its title and Back (the Studio: Done) free. Up to
  // 2.1.10 it covered both for the rest of its 4 s, on phones on nearly every screen. Where three of them find no room
  // below the heading they may stand higher, and the oldest may go: the newest is always whole on the screen (review
  // 2.1.11). Also when a board arrives after the screen and its panel grows, and on the screens of the pause menu. When one
  // of several ends the others move up by its room, on their side of the heading: they jumped over one that stands low
  for (const [w, h, touch, sizes] of [[1280, 720, 0, [1]], [402, 874, 1, [1]], [844, 390, 1, [1, 1.5]], [768, 1024, 1, [1, 1.5]], [1366, 768, 0, [1]], [390, 651, 1, [1, 1.5]], [320, 568, 1, [1, 1.5]], [568, 320, 1, [1, 1.5]]]) await extra(`toasts-head-${w}x${h}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE + '?online=local'); await ready(page);
    const r = await page.evaluate(async (sizes) => { const probs = [], T = document.getElementById('toasts'); let n = 0, high = 0, few = 0, ended = 0; Render._render = () => {}; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {};
      window.addEventListener('error', (e) => probs.push('an error: ' + e.message)); // (a ResizeObserver that starts over in its own answer)
      const frames = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))), seen = () => [...T.children].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
      const say = () => { T.textContent = ''; UI._inl = null; UI.toast('First Descent', 'Achievement unlocked'); UI.toast('Export your save from Settings → Data to keep it.', "Progress can't be saved (storage full)"); UI.toast('Free some space (Settings → Data) so it can be kept if the page closes.', 'Online: the waiting run could not be stored'); };
      const look = (at) => { const hd = document.querySelector('#ui .wide > .head, #ui .studio .head'), ts = seen(), end = document.getElementById('ui').getBoundingClientRect().bottom, last = ts[ts.length - 1];
        if (!hd || !last) { probs.push(`${at}: ${ts.length} notifications, ${hd ? 'a' : 'no'} heading`); return; } n++;
        if (last.top < 11 || last.bottom > end - 4) probs.push(`${at}: the newest notification stands at ${Math.round(last.top)}-${Math.round(last.bottom)} of ${Math.round(end)} px`);
        const cover = [...hd.children].filter((e) => { const q = e.getBoundingClientRect(); return ts.some((t) => t.left < q.right && t.right > q.left && t.top < q.bottom && t.bottom > q.top); }).map((e) => e.textContent.trim());
        const hb = hd.getBoundingClientRect().bottom + 6, own = last.bottom - ts[0].top; if (hb + own + 9 <= end) { if (cover.length) probs.push(`${at}: a notification covers "${cover.join('", "')}"`); if (ts[0].top > hb + 6 && ts[0].top > innerHeight / 2) probs.push(`${at}: the first notification stands at ${Math.round(ts[0].top)} px`); }
        for (const e of T.children) e.classList.remove('gone'); const all = seen().length, tall = T.offsetHeight; if (hb + tall + 9 > end) high++; // what all of them would need
        if (12 + tall + 9 <= end ? ts.length !== all : ts.length >= all && all > 1) probs.push(`${at}: ${ts.length} of ${all} notifications, ${tall} px together`); if (ts.length < all) few++; };
      for (const fs of sizes) { Save.data.settings.access.textSize = fs; Main.applySettings(); const px = fs === 1 ? '' : ` at ${fs * 100} %`;
        for (const s of ['modes', 'themes', 'achievements', 'stats', 'boards', 'online', 'account', 'settings', 'howto', 'credits', 'studio']) { UI.show('menu'); say(); if (s === 'studio') Studio.open(); UI.show(s); await frames(); look(s + px); }
        const b0 = Online.board; Online.board = () => new Promise((f) => setTimeout(() => f(Array.from({ length: 50 }, (_, i) => ({ name: 'player_' + i, score: 90000 - i * 100, dist: 9000 - i, time: 300 }))), 120)); UI.show('menu'); say(); UI.show('online'); await new Promise((f) => setTimeout(f, 300)); await frames(); if (document.querySelectorAll('.online-board tbody tr').length < 50) probs.push('the board did not arrive'); look('online, the board has arrived' + px); Online.board = b0;
        // the first one ends (here after 0.7 s): the others take the room that is free now
        UI.show('menu'); T.textContent = ''; UI.show('stats'); const st0 = window.setTimeout; window.setTimeout = (f, ms, ...a) => st0(f, ms === 4200 ? 700 : ms, ...a); UI.toast('Export your save from Settings → Data to keep it.', "Progress can't be saved (storage full)"); window.setTimeout = st0; UI.toast('First Descent', 'Achievement unlocked'); UI.toast('New best: 1,234,567'); await new Promise((f) => setTimeout(f, 900)); if (T.children.length !== 2) probs.push(T.children.length + ' notifications after the first has ended'); await frames(); look('stats, the first notification has ended' + px);
        { const ends = [], st1 = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms === 4200 ? (ends.push(f), 0) : st1(f, ms, ...a));
          for (const s of ['account', 'boards', 'credits', 'online', 'studio', 'modes']) for (const k of [2, 3]) { UI.show('menu'); T.textContent = ''; if (s === 'studio') Studio.open(); UI.show(s); await frames(); for (const m of [['First Descent', 'Achievement unlocked'], ['New best: 1,234,567'], ['Copied']].slice(0, k)) UI.toast(...m); await frames();
            while (ends.length > 1) { const a = seen(), all = T.children.length, hb = Math.ceil(document.querySelector('#ui .wide > .head, #ui .studio .head').getBoundingClientRect().bottom + 6); ends.shift()(); await frames(); const z = seen(); if (a.length < all || (a[0].top > 13 && Math.abs(a[0].top - hb) > 1)) continue; ended++; // (all of them had their place)
              if (z.length !== all - 1 || Math.abs(z[0].top - a[0].top) > 1.5) probs.push(`${s + px}: ${k} notifications, the first ends: the next goes from ${Math.round(a[1].top)} to ${z.length ? Math.round(z[0].top) : 'nowhere'} px, not to ${Math.round(a[0].top)}`); }
            ends.shift()(); if (T.children.length || (parseFloat(T.style.getPropertyValue('--headbot')) || 0) > 0) probs.push(`${s + px}: a place of ${T.style.getPropertyValue('--headbot')} is kept for ${T.children.length} notifications`); }
          // the heading grows with the text size, set while a notification is showing
          if (fs === 1) { UI.show('menu'); UI.show('settings', { tab: 'access' }); await frames(); UI.toast('First Descent', 'Achievement unlocked'); await frames(); const q = document.querySelector('#ui input[aria-label="Text size"]'), set = async (v) => { q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); await frames(); }; await set(1.5); look('settings, the text size set to 150 %'); await set(1); T.textContent = ''; }
          window.setTimeout = st1; ends.length = 0; }
        Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60);
        // a pop-up of the run goes below a new notification, not below the place an earlier one had on some screen
        const pop = (px) => { UI.clearPops(); T.textContent = ''; T.style.setProperty('--headbot', px); UI.pop('Perfect landing +500'); UI.toast('First Descent', 'Achievement unlocked'); const e = UI._hud.pops.firstElementChild; return e ? Math.round(e.getBoundingClientRect().top) : -1; }, at = [pop('0px'), pop('300px')]; if (at[0] !== at[1]) probs.push(`a pop-up beside a new notification stands at ${at[1]} px, not at ${at[0]}${px}`); UI.clearPops(); T.textContent = '';
        Main.pause(); for (const s of ['account', 'settings', 'howto']) { UI.show('pause'); say(); UI.show(s); await frames(); look(s + ' from the pause menu' + px); } Main.quitToMenu(); await frames(); }
      return { probs, n, high, few, ended }; }, sizes);
    await ctx.close(); const [H, F] = { '568x320': [20, 4], '320x568': [4, 0] }[`${w}x${h}`] || [0, 0]; if (r.n !== 16 * sizes.length + 1 || r.high < H || r.few < F || r.ended < 6) r.probs.push(`${r.n} of ${16 * sizes.length + 1} screens measured, ${r.high} without room below the heading, ${r.few} without room for all, ${r.ended} endings with room`); return r.probs;
  });
  // "Update to version …" in the menu (only a page on a server asks for it, tests/deploy.js): nothing moves when it comes, it
  // stands free of its neighbours with its words whole, and a finger has 44 px. Without a Fullscreen button (iPhone) the line
  // it lies over is much lower than a button (review 2.1.11: Play moved by up to 47 px)
  await extra('update-offer', async () => { const probs = [], texts = new Set(); let n = 0;
    for (const [w, h, touch] of [[390, 651, 1], [360, 740, 1], [320, 568, 1], [280, 653, 1], [430, 739, 1], [568, 320, 1], [844, 390, 1], [768, 1024, 1], [1280, 720, 0], [1366, 768, 0]]) for (const full of [0, 1]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, reducedMotion: 'reduce' }), page = await ctx.newPage();
      if (!full) await page.addInitScript(() => { for (const k of ['requestFullscreen', 'webkitRequestFullscreen']) Object.defineProperty(Element.prototype, k, { value: undefined, configurable: true }); });
      await page.goto('file://' + FILE + '?online=local'); await ready(page); // (the loading screen lies over the menu for a moment)
      const r = await page.evaluate(async ([full, touch]) => { const probs = [], texts = []; let n = 0; Render._render = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {};
        const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, all = () => JSON.stringify([...document.querySelectorAll('#menu *:not(#menu-update)')].map(R)), $$ = (q) => document.querySelector('#menu ' + q); if (!!$$('#menu-fullscreen') !== !!full) return { probs: ['the Fullscreen button'], n, texts };
        for (const fs of [1, 1.15, 1.25, 1.5]) for (const inn of [0, 1]) for (const busy of [false, true]) { Save.data.settings.access.textSize = fs; Main.applySettings(); if (inn) { Online.st.session = { sid: 'x', uid: 'u1', access: 'a', refresh: 'r', exp: Date.now() / 1e3 + 9e3 }; Online.st.name = 'TheTwinSagez'; } else Online.st.session = null;
          Newer.version = ''; Newer.busy = false; UI.show('menu'); const at = `${fs * 100} %, ${inn ? 'signed in' : 'guest'}${busy ? ', loading' : ''}`, a = all(); Newer.version = '2.13.12'; Newer.busy = busy; Newer.show(); if (a !== all()) probs.push(`${at}: the menu moves`);
          const b = $$('#menu-update'), u = R(b), g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(); texts.push(b.textContent); n++; if (!/2\.13\.12/.test(b.getAttribute('aria-label') || b.textContent)) probs.push(`${at}: the version is not named`);
          if (t.width < 8 || t.left < u[0] + 4 || t.right > u[2] - 4 || t.top < u[1] - 1 || t.bottom > u[3] + 1) probs.push(`${at}: "${b.textContent}" is ${Math.round(t.width)} px wide in ${Math.round(u[2] - u[0])}`); if (parseFloat(getComputedStyle(b).fontSize) < 13 * fs - 0.1) probs.push(`${at}: small letters`); if (getComputedStyle($$('.ver')).visibility !== 'hidden') probs.push(`${at}: the version line shines through`);
          for (const q of ['.logo', '.logo-row', '#menu-fullscreen', '.acct-chip', '#rank-switch-inline']) { const e = $$(q); if (!e || !e.getClientRects().length) continue; const r = R(e); if (u[0] < r[2] + 3 && u[2] > r[0] - 3 && u[1] < r[3] + 3 && u[3] > r[1] - 3) probs.push(`${at}: less than 3 px to ${q}`); }
          if (touch) { b.scrollIntoView({ block: 'center' }); const v = R(b), x = (v[0] + v[2]) / 2; let hit = 0; for (let y = Math.floor(v[1]) - 24; y < v[3] + 24; y++) { const e = document.elementFromPoint(x, y); if (e && e.closest('#menu-update')) hit++; } if (hit < 40) probs.push(`${at}: a finger has ${hit} px (${v.map(Math.round).join(' ')} of ${innerWidth}x${innerHeight}, there: ${(document.elementFromPoint(x, (v[1] + v[3]) / 2) || {}).outerHTML?.slice(0, 80)})`);
            // ... and takes nothing from any other button: 1 px inside each edge of every one is its own
            for (const e of document.querySelectorAll('#menu .btn:not(#menu-update), #menu [role="switch"], #menu .acct-chip')) { const r = R(e), X = (r[0] + r[2]) / 2, Y = (r[1] + r[3]) / 2; for (const [x, y] of [[X, r[1] + 1], [X, r[3] - 1], [r[0] + 1, Y], [r[2] - 1, Y]]) { const o = document.elementFromPoint(x, y); if (o && o.closest('#menu-update')) { probs.push(`${at}: the offer takes a part of "${e.textContent.trim().slice(0, 30)}"`); break; } } } } }
        return { probs, n, texts }; }, [full, touch]);
      for (const x of r.probs) probs.push(`${w}x${h}${full ? '' : ' without Fullscreen'}: ${x}`); for (const x of r.texts) texts.add(x); n += r.n; await ctx.close(); }
    if (n !== 320 || !['Update to version 2.13.12', 'Update to 2.13.12', 'Update', 'Loading version 2.13.12…', 'Loading 2.13.12…', 'Loading…'].every((x) => texts.has(x))) probs.push(`${n} of 320 measured: ${[...texts].join(', ')}`); return probs; });
  // Statistics: the mode of the previous run is a name, not a number: it takes two lines rather than letters smaller than its
  // own caption. The account's verified bests: a long score and its rank never lie over each other (review 2.1.11)
  await extra('tiles-large-text', async () => { const probs = []; let n = 0, line = 0;
    for (const [w, h] of [[390, 651], [320, 568], [360, 640], [430, 932], [844, 390]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage(); await page.goto('file://' + FILE + '?online=local'); await ready(page);
      const r = await page.evaluate(() => { const probs = []; let n = 0, line = 0; Render._render = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; Online.st.session = { sid: 'x', uid: 'u1', access: 'a', refresh: 'r', exp: Date.now() / 1e3 + 9e3 }; Online.st.name = 'TheTwinSagez'; Online.myAt = Date.now();
        const txt = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, px = (e) => parseFloat(getComputedStyle(e).fontSize);
        for (const fs of [1, 1.25, 1.5]) { Save.data.settings.access.textSize = fs; Main.applySettings();
          for (const mode of Object.keys(MODES)) { Save.data.lastRun = { mode, score: 12345678, dist: 12345, time: 754, speed: 40 }; UI.show('stats'); const b = [...document.querySelectorAll('#ui .kv')].pop().querySelector('b'), t = txt(b), q = b.parentElement.getBoundingClientRect(); n++; if (b.textContent !== MODES[mode].name) probs.push('not the mode: ' + b.textContent); if (px(b) < px(b.nextElementSibling)) probs.push(`Statistics at ${fs * 100} %: "${b.textContent}" ${px(b)} px over a caption of ${px(b.nextElementSibling)} px`); if (t.left < q.left + 5 || t.right > q.right - 5) probs.push(`Statistics at ${fs * 100} %: "${b.textContent}" leaves its tile`);
            const o = b.parentElement.nextElementSibling.querySelector('b'), c = (e) => e.nextElementSibling.getBoundingClientRect().top; if (t.height < px(b) * 1.8 && !b.style.fontSize && !o.style.fontSize && b.parentElement.offsetTop === o.parentElement.offsetTop) { line++; if (Math.abs(t.top + t.height / 2 - txt(o).top - txt(o).height / 2) > 1 /* (letters stand on whole pixels) */ || Math.abs(c(b) - c(o)) > 0.6) probs.push(`Statistics at ${fs * 100} %: "${b.textContent}" is not in line with the score beside it`); } }
          Online.my = {}; SCREENS.onlineKeys().forEach((k, i) => { Online.my[k] = { score: [12345678, 98765, 1234567][i % 3], rank: [12345, 7, 128][i % 3] }; }); UI.show('account'); const tiles = [...document.querySelectorAll('#ui .my-scores .kv > div')]; if (tiles.length < 3) probs.push(tiles.length + ' verified bests');
          for (const d of tiles) { const a = txt(d.querySelector('b')), i = txt(d.querySelector('i')), q = d.getBoundingClientRect(); n++; if (a.left < i.right && a.right > i.left && a.top < i.bottom - 4 && a.bottom > i.top + 4) probs.push(`account at ${fs * 100} %: ${d.textContent} lie over each other`); if (a.right > q.right - 5 || i.right > q.right - 5) probs.push(`account at ${fs * 100} %: ${d.textContent} leaves its tile`); } }
        return { probs, n, line }; });
      for (const x of r.probs) probs.push(`${w}x${h}: ${x}`); n += r.n; line += r.line; await ctx.close(); }
    if (n < 200 || line < 12) probs.push(`${n} measured, ${line} beside a score`); return probs; });
  // the menu in the small windows other sites have for the game (GitHub issue 1): the title was drawn under the Ranked switch
  // ("Desce" at 390 x 400), at 300 x 170 the first screen held a logo and no button, at 470 x 350 and on a phone held
  // sideways (667 x 281 with Safari's bars) Play was not on it
  await extra('small-windows', async () => { const probs = []; let n = 0;
    for (const [w, h, name] of [[300, 170], [320, 220], [320, 250], [420, 300], [568, 232], [667, 281], [740, 320], [440, 330], [470, 350], [470, 350, 'TheTwinSagezOfPrisms'], [500, 400], [390, 400], [360, 420], [320, 480]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), page = await ctx.newPage(), at = `${w}x${h}${name ? ' signed in' : ''}`;
      await page.goto('file://' + FILE + '?online=local'); await ready(page);
      if (name) await page.evaluate((name) => { Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; Online.st.session = { sid: 'x', uid: 'u1', access: 'a', refresh: 'r', exp: Date.now() / 1e3 + 9e3 }; Online.st.name = name; UI.show('menu'); }, name);
      await page.waitForTimeout(300); await fades(page); probs.push(...(await page.evaluate(audit, { touch: false, touchOnly: false })).map((x) => at + ': ' + x));
      const r = await page.evaluate(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), g = document.createRange(), word = document.querySelector('.logo .word'); g.selectNodeContents(word); const t = g.getBoundingClientRect(), c = word.getBoundingClientRect(), l = box('.logo'), b = box('.rank-bar.inline'), p = box('#nav-play'), out = [];
        if (t.right > Math.min(c.right, l.right) + 1) out.push(`the title is cut off: ${Math.round(t.right)} of ${Math.round(l.right)}`); if (b.height && t.right > b.left && t.left < b.right && t.bottom > b.top && t.top < b.bottom) out.push('the switch lies over the title');
        if (innerHeight > (innerWidth < 500 ? 244 : 184) && !(b.height > 0 && b.top >= 0 && b.bottom <= innerHeight)) out.push('the Ranked switch is not on the first screen');
        for (const e of document.querySelectorAll('.nav .btn')) { const q = document.createRange(); q.selectNodeContents(e.firstChild); const u = [...q.getClientRects()]; if (u.some((x) => Math.abs(x.left - u[0].left) > 1)) out.push('the lines of ' + e.id + ' do not start at the same place'); }
        if (p.top < 0 || p.bottom > innerHeight) out.push(`Play is not on the first screen: ${Math.round(p.top)} to ${Math.round(p.bottom)} of ${innerHeight}`); return out; });
      for (const x of r) probs.push(at + ': ' + x); n++; if (SHOTS) await page.screenshot({ path: path.join(OUT, `small-windows-${w}x${h}${name ? '-in' : ''}.png`) }); await ctx.close(); }
    // (in the lowest windows Play comes first of all, with large letters, too)
    for (const [w, h] of [[320, 200], [360, 220], [360, 240], [600, 180]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage(); await page.goto('file://' + FILE + '?online=local'); await ready(page);
      for (const fs of [1, 1.3, 1.5]) { const r = await page.evaluate(async (fs) => { Save.data.settings.access.textSize = fs; Main.applySettings(); UI.show('menu'); await new Promise((f) => setTimeout(f, 60)); const b = document.getElementById('nav-play').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom * 10) / 10, innerHeight]; }, fs); n++; if (r[0] < 0 || r[1] > r[2]) probs.push(`${w}x${h} at ${Math.round(fs * 100)} %: Play from ${r[0]} to ${r[1]}`); } await ctx.close(); }
    if (n !== 26) probs.push(n + ' windows measured'); return probs; });
  // ---- 2.4.0: a phone's own Back begins at the edges of the screen: what a finger drags sideways stays clear of them ----
  await extra('edges-clear', async () => { const probs = []; let n = 0;
    for (const [w, h] of [[320, 568], [360, 740], [390, 651], [430, 739], [844, 390]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage(); await page.goto('file://' + FILE + '?online=local'); await ready(page);
      for (const [name, js] of [['studio, colours', "Studio.tab = 'colors'; UI.show('studio')"], ['studio, sphere', "Studio.tab = 'sphere'; UI.show('studio')"], ['studio, trail', "Studio.tab = 'trail'; UI.show('studio')"], ['settings, audio', "UI.show('settings', { tab: 'audio' })"], ['settings, controls', "UI.show('settings', { tab: 'controls' })"], ['settings, accessibility', "UI.show('settings', { tab: 'access' })"], ['modes', "UI.show('modes')"]]) {
        const r = await page.evaluate(async (js) => { new Function(js)(); await new Promise((f) => setTimeout(f, 60)); document.querySelectorAll('#ui details').forEach((d) => { d.open = true; }); return [...document.querySelectorAll('#ui input[type=range], #ui .sv, #ui .hue')].map((e) => { const b = e.getBoundingClientRect(); return [(e.className || 'slider'), Math.round(b.left), Math.round(innerWidth - b.right), Math.round(b.width)]; }).filter((x) => x[3]); }, js); n += r.length;
        if (!r.length) probs.push(`${w}x${h} ${name}: nothing to drag`); for (const x of r) if (x[1] < 34 || x[2] < 34 || x[3] < 120) probs.push(`${w}x${h} ${name}: ${x[0]} ${x[1]} px from the left edge, ${x[2]} from the right, ${x[3]} wide`); }
      await ctx.close(); }
    if (n < 100) probs.push(n + ' measured'); return [...new Set(probs)].slice(0, 12); });
  // (a phone held sideways, the game opened from the Home Screen or as the app: Play was cut by 2 to 26 px from 105 % on, up to 2.3.1)
  await extra('play-sideways', async () => { const probs = []; for (const [w, h] of [[844, 390], [852, 393], [896, 414], [915, 412], [932, 430], [740, 360], [915, 340]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage(); await page.goto('file://' + FILE + '?online=local'); await ready(page);
      for (const fs of [1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.4, 1.5]) { const r = await page.evaluate(async (fs) => { Save.data.settings.access.textSize = fs; Main.applySettings(); UI.show('menu'); await new Promise((f) => setTimeout(f, 60)); const b = document.getElementById('nav-play').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom * 10) / 10, innerHeight]; }, fs); if (r[0] < 0 || r[1] > r[2]) probs.push(`${w}x${h} at ${Math.round(fs * 100)} %: Play from ${r[0]} to ${r[1]}`); } await ctx.close(); } return probs; });
  // (and upright on the smallest phones, with every step of the text size, as a guest and signed in: up to 87 px below the edge, up to 2.3.1)
  await extra('play-upright', async () => { const probs = [], room = /DejaVu/.test(process.env.FONT || '') || process.env.WIDE ? 28 : 0; /* (that typeface is wider than those of phones, as are the ones of a Linux without any other: half of Play is enough there) */ let n = 0; for (const [w, h] of [[280, 560], [280, 653], [320, 397], [320, 420], [320, 454], [320, 504], [320, 520], [340, 480], [360, 512], [375, 547]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage(); await page.goto('file://' + FILE + '?online=local'); await ready(page); await page.evaluate(() => { Render._render = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; });
      for (const who of [null, 'TheTwinSagezOfPrisms']) for (const fs of [1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.4, 1.5]) { const r = await page.evaluate(async ([fs, who]) => { Online.st.session = who ? { sid: 'x', uid: 'u1', access: 'a', refresh: 'r', exp: Date.now() / 1e3 + 9e3 } : null; Online.st.name = who; Save.data.settings.access.textSize = fs; Main.applySettings(); UI.show('menu'); await new Promise((f) => setTimeout(f, 40)); const b = document.getElementById('nav-play').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom * 10) / 10, innerHeight]; }, [fs, who]); n++; if (r[0] < 0 || r[1] > r[2] + room) probs.push(`${w}x${h} ${who ? 'signed in ' : ''}at ${Math.round(fs * 100)} %: Play from ${r[0]} to ${r[1]}`); } await ctx.close(); }
    if (n !== 180) probs.push(n + ' measured'); return probs.slice(0, 12); });
  // ---- 2.4.0: the Android app at the sizes of Android phones and tablets (upright with the browser's bar, whole, sideways) ----
  // the menu with its last card, the page with the steps (with progress to send, with each of its notes), the question before a
  // progress is replaced, and Settings > Data in the browser and in the app
  for (const [w, h] of [[320, 568], [360, 640], [360, 740], [412, 784], [412, 915], [568, 320], [784, 340], [800, 1208], [1280, 728]]) await extra(`android-${w}x${h}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36' }), page = await ctx.newPage(), probs = [], errors = []; let n = 0; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('file://' + FILE + '?online=local'); await ready(page);
    await page.evaluate(() => { Render._render = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; const D = Save.data; D.settings.tutorialDone = true; D.progress.xp = 24500; D.wallet.shards = 1234567; D.records.classic = { best: 1245210, dist: 5210, time: 131, speed: 60, date: 1, seed: 'A' };
      App.offer = () => true; /* (a copy on the disk offers no app) */ window.__ua = navigator.userAgent; window.__as = (ua, inside) => { Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true }); App.inside = inside; }; });
    for (const fs of [1, 1.3, 1.5]) for (const [label, js] of [['menu', "UI.show('menu')"], ['page', "UI.show('android')"], ['page, not there yet', "UI.show('android', { missing: true })"], ['page in another app', "__as(__ua.replace('K)', 'K; wv)'), 0); UI.show('android')"], ['page on an iPhone', "__as('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1', 0); UI.show('android')"],
      ['question', "UI.show('menu'); UI.confirm(`Take over the progress from your browser? ${App.sum(Save.data)}. It replaces everything in this app, settings and themes, too: ${App.sum(Save.data)}.`, 'Take it over', true)"], ['settings', "UI.show('settings', { tab: 'data' })"], ['settings in the app', "App.offer = () => false; __as(__ua + ' PrismDescentApp/1', 1); UI.show('settings', { tab: 'data' })"]]) {
      await page.evaluate(([fs, js]) => { __as(__ua, 0); App.offer = () => true; if (UI.modal) UI.closeModal(); Save.data.settings.access.textSize = fs; Main.applySettings(); new Function(js)(); }, [fs, js]); await page.waitForTimeout(120); await fades(page);
      const at = `${label}, text ${fs * 100} %`; probs.push(...(await page.evaluate(audit, { touch: true, touchOnly: true })).map((x) => at + ': ' + x)); n++;
      if (label === 'menu') { const r = await page.evaluate(() => { const m = document.getElementById('menu'), c = m.querySelector('.app-card'); if (!c) return 'no card'; m.scrollTop = 1e6; const b = c.getBoundingClientRect(), t = c.querySelector('.btn').getBoundingClientRect(); m.scrollTop = 0; return b.bottom > innerHeight + 0.5 ? `the card ends at ${Math.round(b.bottom)} of ${innerHeight}` : t.right > b.right - 8 ? 'the button leaves the card' : ''; }); if (r) probs.push(at + ': ' + r); }
      if (label === 'page') { const r = await page.evaluate(() => { const out = [], R = (e) => e.getBoundingClientRect(), g = R(document.getElementById('app-load')); if (g.bottom > innerHeight && innerHeight > 500) out.push(`the download is below the edge: ${Math.round(g.bottom)} of ${innerHeight}`);
          for (const li of document.querySelectorAll('#ui ol.steps > li')) { const c = document.createRange(); c.selectNodeContents(li.lastChild); const q = R(li), t = c.getBoundingClientRect(); if (t.left < q.left + 12 || t.right > q.right - 4) out.push('a step leaves its frame: ' + li.textContent.slice(0, 20)); const N = getComputedStyle(li, '::before'), num = q.left + parseFloat(N.left) + parseFloat(N.width), h = R(li.firstChild); { const d = document.createRange(); d.selectNodeContents(li.firstChild); if (d.getBoundingClientRect().left < num + 6) out.push('a heading lies under its number: ' + li.textContent.slice(0, 20)); } if (h.bottom < q.top + 12 + parseFloat(N.height) - 0.6 && t.left < num) out.push('the text lies under the number: ' + li.textContent.slice(0, 20)); if (q.width < 420 && R(li.lastChild).width - (parseFloat(getComputedStyle(li.lastChild).paddingLeft) || 0) < q.width * 0.7 && Save.data.settings.access.textSize >= 1.3) out.push('a narrow column of text'); }
          { const f = document.querySelector('#ui ol.steps .file'), line = f.parentElement, room = R(line).width; f.style.cssText = 'white-space:nowrap;max-width:none'; const one = R(f); f.style.cssText = ''; /* (whatever stands before it: at every width of the line that has room for the name) */ for (let w = room; w > one.width + 1; w -= 5) { line.style.maxWidth = w + 'px'; if (R(f).height > one.height + 1) { out.push(`the file's name is in two parts: ${Math.round(one.width)} wide, the line has ${Math.round(w)}`); break; } const stop = document.createRange(); stop.selectNodeContents(f.lastChild); if (f.lastChild.textContent !== '.' || Math.abs(stop.getBoundingClientRect().bottom - R(f).bottom) > 6) { out.push(`the full stop after the file's name stands alone, the line has ${Math.round(w)}`); break; } } line.style.maxWidth = ''; }
          if (document.querySelectorAll('#ui ol.steps > li').length !== 5 || document.querySelector('#app-bring[aria-disabled]')) out.push('steps, or no link to send the progress'); return out; }); probs.push(...r.map((x) => at + ': ' + x)); }
      if (SHOTS) await page.screenshot({ path: path.join(OUT, `android-${w}x${h}-${label.replace(/\W+/g, '-')}-${fs * 100}.png`) }); }
    probs.push(...errors.map((e) => 'page error: ' + e)); await ctx.close(); if (n !== 24) probs.push(n + ' of 24 screens'); return probs; });
  // ---- 2.3.1: what the audit of 2.3.0 found on the screens ----
  // the introduction: its button lay up to two screens below the edge on a phone. It is in view at every size now, the text
  // ends above it (nothing shows below or behind it) and can be scrolled to its end, with a finger, keys and a gamepad
  await extra('intro-button', async () => { const probs = []; let n = 0;
    for (const [w, h, touch] of [[320, 568, 1], [360, 640, 1], [390, 651, 1], [430, 739, 1], [568, 320, 1], [667, 281, 1], [844, 390, 1], [768, 1024, 1], [470, 350, 0], [1280, 720, 0]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, reducedMotion: 'reduce' }), page = await ctx.newPage();
      await page.goto('file://' + FILE); await ready(page);
      for (const fs of [1, 1.5]) { const r = await page.evaluate(async (fs) => { Save.data.settings.access.textSize = fs; Main.applySettings(); UI.show('tutorial'); await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); const out = [], R = (e) => e.getBoundingClientRect(), btn = [...document.querySelectorAll('#ui .btn.primary')].pop(), b = R(btn), scr = document.querySelector('#ui .screen'), cards = [...document.querySelectorAll('#ui .card')], last = cards[cards.length - 1];
          if (b.top < 0 || b.bottom > innerHeight + 0.5 || b.height < 43.5) out.push(`the button is at ${Math.round(b.top)}–${Math.round(b.bottom)} of ${innerHeight}`); if (scr.scrollHeight > scr.clientHeight + 1) out.push('the whole screen scrolls'); if (cards.length < 6) out.push(cards.length + ' cards');
          const body = last.closest('.body'); if (!body) return out.concat('no part of its own for the text'); const q = R(body), high = body.clientHeight; if (high < 90) out.push(`${high} px for the text`); if (b.top < q.bottom - 1 && b.bottom > q.top + 1) out.push('the button lies over the text');
          if (body.scrollHeight > high + 1) { btn.focus({ preventScroll: true }); btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true })); if (!(body.scrollTop > 30)) out.push('Page Down does not scroll'); body.scrollTop = 0; UI.padNav(1, 0); if (!(body.scrollTop > 30)) out.push('a gamepad does not scroll'); body.scrollTop = 1e6; if (R(last).bottom > R(body).bottom + 1) out.push('the end cannot be reached'); }
          return out; }, fs); n++; for (const x of r) probs.push(`${w}x${h} text ${fs * 100} %: ${x}`); }
      await ctx.close(); }
    if (n !== 20) probs.push(n + ' of 20 measured'); return probs; });
  // Statistics and Records: the tables were wider than a phone, "Race seed" lay outside, and the list had to be moved sideways
  await extra('tables-fit', async () => { const probs = []; let n = 0; const ctx = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page);
    await page.evaluate(() => { const D = Save.data, r = (best) => ({ best, dist: 123456, time: 3754.2, speed: 300, date: Date.now(), seed: 'ABCDEFGH12' }); for (const k of ['classic', 'hardcore', 'timetrial-180', 'rooftop', 'u-timetrial-180', 'precision']) { D.records[k] = r(12345678); D.boards[k] = Array.from({ length: 10 }, (_, i) => Object.assign(r(12345678 - i), { score: 12345678 - i })); } });
    for (const [w, h] of [[320, 568], [360, 640], [390, 651], [430, 739], [560, 800], [700, 900], [568, 320], [844, 390], [768, 1024]]) { await page.setViewportSize({ width: w, height: h });
      for (const fs of [1, 1.25, 1.5]) { const r = await page.evaluate(async (fs) => { const out = []; let n = 0; Save.data.settings.access.textSize = fs; Main.applySettings();
          for (const scr of ['stats', 'boards']) { UI.show(scr); await new Promise((f) => requestAnimationFrame(f)); for (const s of document.querySelectorAll('#ui .rec-table')) { n++; const box = s.closest('.scroll') || s.parentElement, q = box.getBoundingClientRect(); if (s.scrollWidth > box.clientWidth + 1) out.push(`${scr}: a table of ${s.scrollWidth} px in ${box.clientWidth}`);
              for (const b of s.querySelectorAll('button')) { const e = b.getBoundingClientRect(); if (e.right > q.right + 1 || e.left < q.left - 1) { out.push(`${scr}: "${b.textContent}" lies outside`); break; } if (e.height < 43.5) { out.push(`${scr}: a button of ${Math.round(e.height)} px`); break; } } } } return { out, n }; }, fs); n += r.n; for (const x of r.out) probs.push(`${w}x${h} text ${fs * 100} %: ${x}`); } }
    await ctx.close(); if (n < 54) probs.push(n + ' tables measured'); return probs; });
  // Themes had one card a row on phones (22 screens): two now, one where the text is large, and no name broken inside a word
  await extra('themes-rows', async () => { const probs = []; const ctx = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page);
    for (const [w, h] of [[320, 568], [360, 640], [390, 651], [430, 739]]) { await page.setViewportSize({ width: w, height: h });
      for (const fs of [1, 1.25, 1.5]) { const r = await page.evaluate(async (fs) => { Save.data.settings.access.textSize = fs; Main.applySettings(); UI.show('themes'); await new Promise((f) => requestAnimationFrame(f)); const c = [...document.querySelectorAll('.themes-grid .theme-card')], top = c[0].getBoundingClientRect().top, cut = []; for (const e of document.querySelectorAll('.themes-grid .nm')) { const t = e.firstChild, words = t.nodeValue.split(' '); let i = 0; for (const word of words) { const g = document.createRange(); g.setStart(t, i); g.setEnd(t, i + word.length); if (new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size > 1) cut.push(word); i += word.length + 1; } } return { n: c.length, row: c.filter((x) => Math.abs(x.getBoundingClientRect().top - top) < 1).length, cut }; }, fs);
        if (r.n !== 50 || r.row !== (fs === 1 ? 2 : fs === 1.5 ? 1 : r.row) || r.cut.length) probs.push(`${w}x${h} text ${fs * 100} %: ${JSON.stringify(r)}`); } }
    await ctx.close(); return probs; });
  // the chosen board stands in its row of tabs wherever that row begins (beside Ranked / Unranked on a phone held sideways)
  await extra('tabs-in-view', async () => { const probs = []; let n = 0; const ctx = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE + '?online=local'); await ready(page); await page.evaluate(() => { Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; Online.board = async () => []; });
    for (const [w, h] of [[320, 568], [390, 651], [568, 320], [667, 375], [740, 360], [844, 390]]) { await page.setViewportSize({ width: w, height: h });
      for (const fs of [1, 1.5]) { const r = await page.evaluate(async (fs) => { Save.data.settings.access.textSize = fs; Main.applySettings(); const out = [], two = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); let n = 0;
          for (const scr of ['online', 'boards']) for (const at of [0, 1, 4, -1]) { UI.show(scr); let all = [...document.querySelectorAll('#ui .tabstrip .btn')]; if (at) { all.at(at).click(); } await two(); const s = document.querySelector('#ui .tabstrip'), on = s.querySelector('.on'), q = s.getBoundingClientRect(), o = on.getBoundingClientRect(); n++; if (o.left < q.left - 1 || o.right > q.right + 1) out.push(`${scr}: "${on.textContent}" at ${Math.round(o.left)}–${Math.round(o.right)}, its row at ${Math.round(q.left)}–${Math.round(q.right)}`); } return { out, n }; }, fs); n += r.n; for (const x of r.out) probs.push(`${w}x${h} text ${fs * 100} %: ${x}`); } }
    await ctx.close(); if (n !== 96) probs.push(n + ' of 96 measured'); return probs; });
  // Statistics: two tiles a row on every phone (one below the other up to 375 px); the menu on upright tablets: the wallet and
  // the switch beside the panel, not over its corner, at any text size
  await extra('stats-tiles', async () => { const probs = []; const ctx = await browser.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page);
    for (const w of [320, 360, 375, 390, 430]) for (const hc of [false, true]) { await page.setViewportSize({ width: w, height: 651 }); const r = await page.evaluate(async (hc) => { Save.data.settings.access.highContrast = hc; Save.data.stats.dist = 123456789; Main.applySettings(); UI.show('stats'); await new Promise((f) => requestAnimationFrame(f)); return [...document.querySelectorAll('#ui .kv')].map((k) => { const c = [...k.children], y = c[0].getBoundingClientRect().top; return [c.filter((e) => Math.abs(e.getBoundingClientRect().top - y) < 1).length, c.filter((e) => [...e.children].some((x) => x.scrollWidth > x.clientWidth + 1)).length]; }); }, hc);
      if (r.length < 3 || r.some(([row, cut]) => row < 2 || cut)) probs.push(`${w} px${hc ? ', high contrast' : ''}: ${JSON.stringify(r)}`); }
    await ctx.close(); return probs; });
  await extra('menu-corner', async () => { const probs = []; let n = 0; const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page); await page.evaluate(() => { Render._render = () => {}; window.__css = [...document.querySelectorAll('style')].map((e) => [e, e.textContent]); });
    // tablets; phones held sideways, some with a notch (its room is put into the style sheet: every browser can do that; tests/iphone/webkit.js has written var(--test-inset-…) there); computers
    for (const [w, h, notch = 0] of [[768, 1024], [800, 1280], [810, 1080], [834, 1112], [1024, 768], [780, 360], [812, 375], [812, 325, 50], [844, 390, 47], [852, 340, 59], [873, 393], [874, 352, 62], [932, 430, 59], [956, 440, 62], [1200, 800], [1280, 720], [1920, 1080]]) { await page.setViewportSize({ width: w, height: h });
      await page.evaluate((notch) => { for (const [e, t] of window.__css) { const s = notch ? t.replace(/(?:env\(safe-area-inset-|var\(--\w+-inset-)(left|right)(, 0px)?\)/g, notch + 'px') : t; if (e.textContent !== s) e.textContent = s; } }, notch);
      for (const fs of [1, 1.2, 1.3, 1.4, 1.5]) { const r = await page.evaluate(async ([fs, notch]) => { Save.data.settings.access.textSize = fs; Save.data.wallet = { shards: 1234567, earned: 1234567, spent: 0 }; Main.applySettings(); UI.show('menu'); for (const e of document.querySelectorAll('.toast')) e.remove(); UI.toast('Unranked play'); await new Promise((f) => requestAnimationFrame(f)); const L = document.querySelector('#menu .menu-left').getBoundingClientRect(), T = [...document.querySelectorAll('.toast')].pop().getBoundingClientRect(), out = [], bar = [...document.querySelectorAll('.rank-bar.float > *')].map((e) => [e.className, e.getBoundingClientRect()]).filter((x) => x[1].height);
          for (const [c, q] of bar) { if (q.left < L.right - 0.5 && q.top < L.bottom && q.bottom > L.top) out.push(`${c} lies ${Math.round(L.right - q.left)} px over the panel`); if (T.left < q.right - 0.5 && T.right > q.left + 0.5 && T.top < q.bottom - 0.5 && T.bottom > q.top + 0.5) out.push(`a notice lies over ${c}`); if (q.right > innerWidth - notch + 0.5) out.push(c + ' lies under the notch'); } if (bar.length < 2) out.push(bar.length + ' parts in the corner'); if (!T.height) out.push('no notice'); return out; }, [fs, notch]); n++; for (const x of r) probs.push(`${w}x${h}${notch ? ', notch ' + notch : ''} text ${fs * 100} %: ${x}`); } }
    await ctx.close(); if (n !== 85) probs.push(n + ' of 85 measured'); return probs; });
  // held sideways, larger text, the switch on Unranked, a Daily streak: Play daily lay below the edge (2.5.0: at 150 % beside a notch, and in low windows;
  // 2.5.1 still with a streak, whose badge broke in two). The note on Unranked is a footnote there: whether it is there or not, the button stays where it is.
  // In higher windows the cards hang from the lower edge, and the note stands above the button for the same reason
  await extra('daily-in-view', async () => { const probs = []; let n = 0; const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page); await page.evaluate(() => { Render._render = () => {}; window.__css = [...document.querySelectorAll('style')].map((e) => [e, e.textContent]); });
    for (const [w, h, notch = 0] of [[761, 320], [780, 280], [788, 308], [802, 293], [780, 360], [812, 325, 50], [812, 375], [812, 375, 47], [844, 340, 47], [844, 390], [844, 390, 47], [874, 402, 62], [932, 430, 59], [1024, 560], [1024, 600], [768, 1024], [1024, 768], [1280, 720]]) { await page.setViewportSize({ width: w, height: h });
      await page.evaluate((notch) => { for (const [e, t] of window.__css) { const s = notch ? t.replace(/(?:env\(safe-area-inset-|var\(--\w+-inset-)(left|right)(, 0px)?\)/g, notch + 'px') : t; if (e.textContent !== s) e.textContent = s; } }, notch);
      const r = await page.evaluate(async () => { const S = Save.data.settings, out = [], day = (i) => { const d = new Date(); d.setDate(d.getDate() - i); return localDateKey(d); }; let n = 0; const g = document.createElement('canvas').getContext('2d'); g.font = '600 16px ' + getComputedStyle(document.body).fontFamily; const wide = g.measureText('Online leaderboards · verified').width > 260;
        for (const fs of [1, 1.2, 1.3, 1.4, 1.5]) for (const played of [false, true]) for (const days of [0, 3, 12]) { const H = {}, at = []; for (let i = 0; i < days; i++) H[day(i + (played ? 0 : 1))] = 5000; if (played) H[day(0)] = 12345; Save.data.wallet = { shards: 1234567, earned: 1234567, spent: 0 }; Object.assign(Save.data.daily, { date: played ? localDateKey() : '', best: played ? 12345 : 0, attempts: played ? 2 : 0, history: H }); S.access.textSize = fs; S.unranked = false; Main.applySettings(); UI.show('menu');
          for (const unr of [false, true]) { if (unr) document.querySelector('#rank-switch').click(); await new Promise((f) => requestAnimationFrame(f)); n++;
            const c = document.querySelector('.menu-cards .card'), b = [...c.querySelectorAll('button')].find((x) => /Play daily/.test(x.textContent)).getBoundingClientRect(), low = Math.round(b.bottom - innerHeight), note = c.querySelector('.rank-note'), s = c.querySelector('.streak'), say = (x) => out.push(`text ${fs * 100} %, ${unr ? 'Unranked' : 'Ranked'}, ${played ? 'played' : 'not played'}, ${days} days: ${x}`); at.push(b.top);
            const q = note.getBoundingClientRect(); if (note.hidden === unr || (unr && (innerHeight > 560 ? q.bottom > b.top : q.top < b.bottom))) say('the note'); if (!!s !== days > 2) say('the badge of the streak'); if (s) { const g = document.createRange(); g.selectNodeContents(s); if (new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size !== 1 || s.getBoundingClientRect().right > c.getBoundingClientRect().right - 8) say('the badge of the streak is not in one piece'); }
            if (low > (wide && innerHeight < 290 ? 30 : wide && fs === 1.5 && innerHeight < 330 ? 21 : 0)) /* (KNOWN_ISSUES: in a very wide typeface) */ say(`Play daily ends ${low} px below the edge`); if (unr && Math.abs(at[0] - at[1]) > 0.5) say(`Play daily moves by ${Math.round(at[1] - at[0])} px with the switch`); } } return { out, n }; }); n += r.n; for (const x of r.out) probs.push(`${w}x${h}${notch ? ', notch ' + notch : ''} ${x}`); }
    await ctx.close(); if (n !== 1080) probs.push(n + ' of 1080 measured'); return probs; });
  // the cards at the right begin 8 px below the wallet and the switch, however many there are: with the card of the Android app they are as
  // tall as a tablet held sideways, and the Daily card lay under the switch from 130 % text on (up to 2.4.0). What has no room is scrolled to.
  // And not further below than that: with room kept for a second line that was not there the last card left the window
  await extra('menu-cards-corner', async () => { const probs = []; let n = 0; const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page); await page.evaluate(() => { Render._render = () => {}; });
    for (const [w, h] of [[780, 360], [812, 375], [844, 390], [761, 540], [761, 601], [800, 650], [844, 620], [860, 640], [861, 640], [1024, 600], [1024, 650], [1024, 768], [1280, 720], [1280, 800], [1366, 768]]) { await page.setViewportSize({ width: w, height: h });
      const r = await page.evaluate(async () => { const out = []; let n = 0; for (const app of [true, false]) for (const last of [null, { mode: 'timetrial', score: 1234567, dist: 12345, time: 754, speed: 40, date: 1, k: 'x', dev: false }]) for (const coins of [1250, 1234567]) for (const fs of [1, 1.15, 1.25, 1.3, 1.5]) {
          App.offer = () => app; Save.data.lastRun = last; Save.data.wallet = { shards: coins, earned: coins, spent: 0 }; Save.data.settings.access.textSize = fs; Main.applySettings(); UI.show('menu'); await new Promise((f) => requestAnimationFrame(f)); n++;
          const R = (e) => e.getBoundingClientRect(), c = R(document.querySelector('.menu-cards')), at = `text ${Math.round(fs * 100)} %, ${coins} shards${app ? ', app' : ''}${last ? ', last run' : ''}: `, m = document.getElementById('menu'); let low = 0; for (const e of document.querySelectorAll('.rank-bar.float > *')) { const q = R(e); if (!q.height) continue; low = Math.max(low, q.bottom); if (q.right > c.left - 8 && c.top < q.bottom + 7.5) out.push(at + `the cards begin ${Math.round(c.top - q.bottom)} px below ${e.className}`); } if (!low || (c.top > low + 12 && c.bottom > innerHeight)) out.push(at + `${Math.round(c.top - low)} px of nothing above the cards, and the last one ends at ${Math.round(c.bottom)} of ${innerHeight}`);
          m.scrollTop = 1e6; const b = R(document.querySelector('.menu-cards')).bottom; m.scrollTop = 0; if (b > innerHeight - 8) out.push(at + `the last card cannot be reached: ${Math.round(b)} of ${innerHeight}`); if (document.querySelectorAll('.menu-cards > *').length < 2) out.push(at + 'no cards'); } return { out, n }; });
      n += r.n; for (const x of r.out) probs.push(`${w}x${h} ${x}`); }
    await ctx.close(); if (n !== 600) probs.push(n + ' of 600 measured'); return probs; });
  // the menu on computers: the Daily card and the last run lay below the edge of most laptop windows, and so did the
  // personal best. Notices come beside the cards, not over them
  await extra('menu-computers', async () => { const probs = [];
    for (const [w, h, inn] of [[1280, 720, 0], [1280, 720, 1], [1366, 657, 1], [1440, 789, 0], [1536, 730, 0], [1024, 768, 0], [1920, 969, 0], [1920, 1080, 1]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), page = await ctx.newPage();
      await page.goto('file://' + FILE + '?online=local'); await ready(page);
      const r = await page.evaluate(async (inn) => { Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = Online.whoami = async () => {}; if (inn) { Online.st.session = { sid: 'x', uid: 'u1', access: 'a', refresh: 'r', exp: Date.now() / 1e3 + 9e3 }; Online.st.name = 'TheTwinSagez'; } Save.data.lastRun = { mode: 'classic', score: 12345, dist: 1234, time: 75, speed: 40 }; Save.data.records.classic = { best: 98765, dist: 4321, time: 99, date: Date.now(), seed: 'A' };
        UI.show('menu'); await new Promise((f) => requestAnimationFrame(f)); const out = [], R = (e) => e.getBoundingClientRect(), daily = [...document.querySelectorAll('.menu-right .btn')].pop(), pb = [...document.querySelectorAll('#menu .menu-left *')].filter((e) => !e.children.length && /98,765/.test(e.textContent)).pop();
        if (!daily || R(daily).bottom > innerHeight - 8 || R(daily).top < 0) out.push('the Daily card: ' + (daily ? Math.round(R(daily).bottom) : 'none')); if (!pb) out.push('no personal best'); else if (R(pb).bottom > innerHeight && !(innerHeight < 700 && !inn)) out.push('the personal best ends at ' + Math.round(R(pb).bottom));
        for (let i = 0; i < 3; i++) UI.toast('Unlocked: Fifty kilometres in one sitting', 'Achievement'); await new Promise((f) => requestAnimationFrame(f)); const t = [...document.querySelectorAll('#toasts .toast')].filter((e) => R(e).height); if (!t.length) out.push('no notice'); for (const e of t) for (const c of document.querySelectorAll('.menu-right .card, .menu-left, .rank-bar.float')) { const a = R(e), b = R(c); if (b.height && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) out.push('a notice lies over ' + c.className); } return out; }, inn);
      for (const x of new Set(r)) probs.push(`${w}x${h}${inn ? ' signed in' : ''}: ${x}`); await ctx.close(); }
    return probs; });
  // the score block keeps clear of the pause button whatever the line about the ghost says (the button was measured while a
  // long line squeezed it), and the dark grounds of speed and combo do not meet
  await extra('hud-ghost-line', async () => { const probs = []; let n = 0;
    for (const [w, h] of [[320, 568], [360, 640], [390, 651], [568, 320], [844, 390]]) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), page = await ctx.newPage(); await page.goto('file://' + FILE); await ready(page);
      for (const hs of [1, 1.3, 1.6]) { const r = await page.evaluate((hs) => { const out = []; let n = 0; Render._render = () => {}; Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; Main.loop = () => {}; Save.data.settings.access.hudScale = hs; Main.applySettings(); if (Main.run) Main.quitToMenu(); Main.startRun('daily', { instant: true }); for (let i = 0; i < 40; i++) Main.update(1 / 60);
          const q = Main.run, H = UI._hud, R = (e) => e.getBoundingClientRect(); q.combo = 5; q.mult = 2.5; q.comboT = 3; q.ghost = { pts: new Float32Array(9), n: 3, score: 1, dist: 1, endT: null };
          for (const who of ['', 'Admin', 'WWWWWWWWWWWWWWWWWWWW']) for (const score of [900, 98000, 998500]) for (const d of [4, -25, 125, -1234]) { q.race = who ? { name: who, score: 654321 } : null; q.raceBy = q.racePast = true; q.bonus = score; Render.ghost = [q.st.s - d, 0, 0]; UI.updateHud(q, 60); const s = R(H.sbox), p = R(H.rbox), v = R(H.speedo), c = R(H.combo), k = parseFloat(getComputedStyle(UI.hudEl).getPropertyValue('--hs')) || 1; n++; if (s.right > p.left - 5 && s.bottom > p.top && s.top < p.bottom) out.push(`HUD ${hs * 100} %, ${score}, ${d} m${who && ', ' + who}: the score ends ${(p.left - s.right).toFixed(1)} px before the pause button`);
            if (who) { const g = H.mode.querySelector('.g'), m = H.mode.querySelector('.m'), at = `HUD ${hs * 100} %, ${score}, ${d} m, ${who}: `; if (!UI.hudEl.classList.contains('stack') || !g || !m || !R(m).width) out.push(at + 'no line under the score'); else { if (g.scrollWidth > g.clientWidth + 1 || R(g).right > innerWidth || R(g).left < 0) out.push(at + 'the metres are cut'); if (m.clientWidth < Math.min(m.scrollWidth - 1, 69)) out.push(at + `${m.clientWidth} px of the name`); if (R(m).right > innerWidth || R(m).left < 0) out.push(at + 'the name leaves the window'); } }
            if (c.right > v.left - 14 * k && c.bottom > v.top - 14 * k && c.top < v.bottom) out.push(`HUD ${hs * 100} %: the grounds of combo and speed meet`); } return { out: [...new Set(out)], n }; }, hs); n += r.n; for (const x of r.out) probs.push(`${w}x${h} ${x}`); }
      await ctx.close(); }
    if (n !== 540) probs.push(n + ' of 540 measured'); return probs; });
  // every text grows with the text size: the same elements at 100 and at 150 %, on every screen. (Up to 2.1.10 the captions in
  // the tiles of the results, Statistics and the online account, the names of themes and the buttons of the materials and
  // trails kept their 10 to 14 px: large numbers over tiny words.) Left out: texts that UI.fitLines /
  // fitWords bring down to their box, and headlines over 40 px, which the width of the window holds back
  for (const [w, h, touch] of [[402, 874, 1], [1280, 720, 0]]) await extra(`text-grows-${w}x${h}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch }), page = await ctx.newPage();
    await page.goto('file://' + FILE + '?online=local'); await ready(page);
    const r = await page.evaluate(async () => { const probs = [], two = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); let n = 0, screens = 0;
      Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; UI.toast = () => {}; Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {};
      Online.st.session = { access: 'x', refresh: 'y', exp: 9e15, uid: 'u1', sid: 's1' }; Online.st.name = 'Tester'; Online.my = { 'u-classic': { score: 12341, rank: 4 }, classic: { score: 9000, rank: 12 } };
      const row = (rank) => ({ rank, name: rank === 4 ? 'Tester' : 'Player ' + rank, score: 12345 - rank, dist: 2345, time: 71, me: rank === 4 }), rows = Array.from({ length: 10 }, (_, i) => row(i + 1));
      Online.board = async () => rows; Online.standing = async () => ({ mine: { verified: true, rank: 4, score: 12341 }, would: 0, next: { gap: 1, name: 'Player 3' }, top: rows, near: [] });
      const size = (v) => { Save.data.settings.access.textSize = v; Main.applySettings(); };
      const run = (mode) => { Main.startRun(mode, { instant: true }); for (let i = 0; i < 90; i++) Main.update(1 / 60); };
      const go = { pause: () => { run('practice'); Main.pause(); }, results: () => { run('classic'); Main.endRun('finish'); }, revive: () => { run('classic'); Save.data.wallet.shards = 500; Physics._die(Main.run.st, Main.ev, 'crash'); Main.die(Main.run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60); } };
      const list = ['menu', 'modes', 'themes', 'achievements', 'stats', 'boards', 'online', 'account', 'howto', 'credits', ...['graphics', 'audio', 'controls', 'access', 'data', 'online'].map((t) => 'settings:' + t), ...['colors', 'sphere', 'trail', 'theme'].map((t) => 'studio:' + t), 'pause', 'revive', 'results'];
      for (const s of list) { const [name, tab] = s.split(':'); size(1); if (Main.state !== 'menu') Main.quitToMenu(); if (name === 'studio') { Studio.open(); Studio.tab = tab; } if (go[name]) go[name](); else UI.show(name, tab ? { tab } : undefined); await two();
        document.querySelectorAll('#ui details').forEach((d) => { d.open = true; }); const all = [], tw = document.createTreeWalker(document.querySelector('#ui'), NodeFilter.SHOW_TEXT);
        while (tw.nextNode()) { const t = tw.currentNode, e = t.parentElement; if (t.data.trim() && e.getClientRects().length && !e.closest('[data-fit]')) all.push([e, parseFloat(getComputedStyle(e).fontSize), t.data.trim().slice(0, 30)]); }
        size(1.5); await two(); const said = new Set(); if (all.length) screens++;
        for (const [e, px, text] of all) { n++; const now = e.isConnected ? parseFloat(getComputedStyle(e).fontSize) : NaN, k = e.className || e.tagName; if (px <= 40 && !(now >= px * 1.2) && !said.has(k)) { said.add(k); probs.push(`${s}: "${text}" (${k} in .${e.parentElement.className}) stays at ${now} px, ${px} px at 100 %`); } } }
      return { probs, n, screens, of: list.length }; });
    await ctx.close(); if (r.screens !== r.of || r.n < 300) r.probs.push(`only ${r.n} texts on ${r.screens} of ${r.of} screens measured`); return r.probs;
  });
  // the player's name in the account box stands there whole, up to the 20 letters a name may have. Beside the Account button on
  // phones 360 to 390 px wide it was cut from 17 letters on ("TheTwinSagezOf…", up to 2.1.10); at 150 % on more sizes
  for (const [w, h] of [[320, 568], [360, 740], [375, 667], [390, 844], [430, 932], [844, 390]]) await extra(`long-name-${w}x${h}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), page = await ctx.newPage();
    await page.goto('file://' + FILE + '?online=local'); await ready(page);
    const r = await page.evaluate(async () => { const probs = [], two = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); let n = 0; Save.data.settings.tutorialDone = true; Main.autoPause = () => {};
      Online.req = async () => ({ status: 0, data: null }); Online.syncMine = async () => false; Online.flush = async () => {}; Online.whoami = async () => {}; Online.board = async () => []; Online.standing = async () => ({ mine: null, would: 0, next: null, top: [], near: [] });
      Online.st.session = { access: 'x', refresh: 'y', exp: 9e15, uid: 'u1', sid: 's1' };
      const go = { menu: () => UI.show('menu'), online: () => UI.show('online'), results: () => { Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); Main.endRun('crash'); } };
      for (const fs of [1, 1.5]) for (const s in go) { Save.data.settings.access.textSize = fs; Main.applySettings(); if (Main.state !== 'menu') Main.quitToMenu(); Online.st.name = 'Al'; go[s](); await two(); const e0 = document.querySelector('#ui .acct-chip .bname'); if (!e0) { probs.push(`${s}: no account box`); continue; }
        const short = parseFloat(getComputedStyle(e0).fontSize); Online.st.name = 'TheTwinSagezOfPrism1'; Online.emit(); await two(); const e = document.querySelector('#ui .acct-chip .bname'), px = parseFloat(getComputedStyle(e).fontSize); n++; // (the name arrives while the screen is open, as after a sign-in)
        if (e.scrollWidth > e.clientWidth + 1) probs.push(`${s}, text ${fs * 100} %: the name is cut (${e.scrollWidth} px in ${e.clientWidth})`); if (px < 11 || px > short) probs.push(`${s}, text ${fs * 100} %: the name is ${px} px, a short one ${short} px`); }
      return { probs, n }; });
    await ctx.close(); if (r.n !== 6) r.probs.push(r.n + ' of 6 boxes measured'); return r.probs;
  });
  // the revive offer on a small phone held sideways with the browser's bars (about 280 px left): every button on the first
  // screen and 44 px high at any text size, and without an ad button no text under its normal size (review of 2.1.7, F2)
  await extra('revive-640x280', async () => {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 280 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), probs = [];
    await page.goto('file://' + FILE); await ready(page);
    for (const fs of [1, 1.5]) for (const ad of [false, true]) {
      const r = await page.evaluate(({ fs, ad }) => { UI.toast = () => {}; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Main.quitToMenu(); Save.data.settings.access.textSize = fs; Main.applySettings(); Save.data.wallet.shards = 3;
        Ads.use(ad ? { name: 'test', rewardReady: () => true, rewarded: async () => false } : null);
        Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run; run.bonus = 123456; run.shards = 0;
        Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
        const bs = [...document.querySelectorAll('#revive .nav .btn')].map((e) => e.getBoundingClientRect()), px = (q) => parseFloat(getComputedStyle(document.querySelector('#ui ' + q)).fontSize);
        const o = { state: Main.state, n: bs.length, last: Math.round(Math.max(...bs.map((b) => b.bottom))), h: Math.round(Math.min(...bs.map((b) => b.height))), px: [px('#revive-no'), px('#revive-wallet'), px('.rv-head .tag')] }; Main.declineRevive(); Ads.use(null); return o; }, { fs, ad });
      const at = `${ad ? 'with' : 'without'} an ad button, text ${fs * 100} %: `;
      if (r.state !== 'revive' || r.n !== (ad ? 4 : 3)) probs.push(at + 'no offer to measure: ' + JSON.stringify(r));
      if (r.last > 280 || r.h < 44) probs.push(at + `the last button ends at ${r.last} of 280 px, the lowest is ${r.h} px high`);
      if (!ad && (r.px[0] < 14.9 || r.px[1] < 12.9 || r.px[2] < 11.9)) probs.push(at + 'text under its normal size (15 / 13 / 12 px): ' + r.px.join(' / '));
    }
    await ctx.close(); return probs;
  });
  // the offer where its buttons stand in two columns (laptop windows, tablets held sideways): "No thanks — see results" and
  // Restart each on one line and set alike (2.1.10: the first stood on two centred lines beside a left-aligned second)
  for (const [w, h, touch] of [[1280, 720, 0], [1366, 768, 0], [1024, 768, 1], [800, 600, 0]]) await extra(`revive-${w}x${h}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch }), page = await ctx.newPage();
    await page.goto('file://' + FILE); await ready(page);
    const r = await page.evaluate(() => { UI.toast = () => {}; Main.autoPause = () => {}; Save.data.settings.tutorialDone = true; Save.data.wallet.shards = 500; Main.startRun('classic', { instant: true }); for (let i = 0; i < 30; i++) Main.update(1 / 60); const run = Main.run;
      Physics._die(run.st, Main.ev, 'crash'); Main.die(run, 'crash', [0, 0, 0]); for (let i = 0; i < 200 && Main.state === 'dying'; i++) Main.update(1 / 60);
      return ['#revive-no', '#revive-restart'].map((q) => { const e = document.querySelector(q), g = document.createRange(); g.selectNodeContents(e); const rs = [...g.getClientRects()], b = e.getBoundingClientRect(), t = g.getBoundingClientRect(); return { lines: new Set(rs.map((x) => Math.round(x.top))).size, off: Math.round((t.left + t.right - b.left - b.right) / 2), px: parseFloat(getComputedStyle(e).fontSize), y: Math.round(b.top) }; }); });
    await fades(page); const probs = await page.evaluate(audit, { touch: !!touch, touchOnly: false });
    if (r[0].lines !== 1 || r[1].lines !== 1) probs.push('two lines in a button: ' + JSON.stringify(r)); if (r[0].y === r[1].y && Math.abs(Math.abs(r[0].off) - Math.abs(r[1].off)) > 3) probs.push('the two buttons are set differently: ' + JSON.stringify(r));
    await ctx.close(); return probs;
  });
  // embedded in a page on a phone (an iframe that fills a mobile page, as an in-app browser or a site embed shows it)
  await extra('embedded-390x844', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const host = path.join(require('os').tmpdir(), 'pd-layout-host.html');
    fs.writeFileSync(host, `<!DOCTYPE html><meta name=viewport content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:640px;display:block}</style><p style="height:120px;margin:0">Host page</p><iframe src="file://${FILE}"></iframe>`);
    await page.goto('file://' + host);
    const fr = await (await page.waitForSelector('iframe')).contentFrame();
    await fr.waitForFunction(() => typeof UI !== 'undefined' && UI.current === 'menu', null, { timeout: 30000 });
    const probs = [];
    for (const js of ["UI.show('menu')", "UI.show('settings',{tab:'controls'})", "UI.show('modes')"]) {
      await fr.evaluate(new Function('Save.data.settings.tutorialDone = true; UI.toast = () => {};' + js));
      await page.waitForTimeout(300); await fades(fr);
      probs.push(...(await fr.evaluate(audit, { touch: true, touchOnly: true })).map((x) => js + ': ' + x));
    }
    await ctx.close();
    return probs;
  });
  // the developer panel on a phone: inside the safe area, closes with its own button, touch-sized, no key wording (pass BO)
  await extra('developer-panel-390x844', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page); try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } }); } catch (e) { /* older Chromium */ }
    await page.goto('file://' + FILE);
    await ready(page);
    const r = await page.evaluate(() => {
      Save.data.settings.tutorialDone = true; UI.toast = () => {}; Main.toggleDebug();
      const d = document.getElementById('debug'), b = d && d.getBoundingClientRect(), x = d && d.querySelector('.dbg-x');
      const small = d ? [...d.querySelectorAll('button, select')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent || e.tagName) : [];
      const out = { open: !!d, inside: !!b && b.left >= 0 && b.right <= innerWidth && b.top >= 47 && b.bottom <= innerHeight - 34, close: !!x, small, text: d ? d.innerText : '' };
      if (x) x.click(); out.closed = !document.getElementById('debug') && !Main.debug; return out;
    });
    await ctx.close();
    const p = [];
    if (!r.open || !r.close || !r.closed) p.push('the panel must open and close with its own button: ' + JSON.stringify({ open: r.open, close: r.close, closed: r.closed }));
    if (!r.inside) p.push('the panel is not inside the safe area');
    if (r.small.length) p.push('controls under 44 px: ' + r.small.join(', '));
    if (/`|\bkey\b/.test(r.text)) p.push('keyboard wording in the panel: ' + r.text.slice(-80));
    return p;
  });
  await browser.close();
  for (const f of failures) console.log('FAIL ' + f);
  console.log(`\nlayout: ${pass} passed, ${fail} failed${pass || fail ? '' : ': nothing matches ONLY=' + process.env.ONLY}`);
  process.exit(pass && !fail ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
