// studio.js — the customisation studio: every colour, gradients, rainbow cycling, locks, undo/redo,
// favourites, recents, contrast warnings, theme saving/sharing, sphere materials/patterns and trails.
'use strict';
// A theme names each of its rainbow colours once, whatever a file or a link says: a list with half a million of them kept the page busy for
// seconds at every start (2.4.0). Here and not in themes.js, which is part of what the server checks runs with
{ const clean = Themes.sanitize; Themes.sanitize = (...a) => { const t = clean.apply(Themes, a); if (t.rainbow && Array.isArray(t.rainbow.keys)) t.rainbow.keys = [...new Set(t.rainbow.keys)]; return t; }; }
const Studio = {
  draft: null, cat: 'player', tab: 'colors', target: null, undo: [], redo: [], lastPush: -1e9, base: null, from: null,
  hsv: [0, 0, 1], clip: null,

  open() {
    const D = Save.data;
    let t = Main.theme;
    // editing a built-in preset creates a working draft; custom themes are edited in place
    if (t.builtIn) {
      t = Themes.sanitize(t, t);
      t.id = 'draft'; t.name = cpSlice(Main.theme.name + ' (edited)', 40); t.base = Main.theme.id;
      Studio.isDraft = Studio.fresh = true; // (fresh: not stored yet, see keepOld)
    } else { Studio.isDraft = t.id === 'draft'; Studio.fresh = false; }
    Studio.draft = t; Studio.undo = []; Studio.redo = []; Studio.dirty = false; Studio.lastPush = -1e9; // the first edit always gets its undo step
    Studio.from = Main.state === 'paused' ? 'pause' : 'menu';
    // the picker always starts from the colour as it is now: it kept the last one picked, perhaps another theme's, so the
    // first brightness or hue change jumped to a wrong colour (pass CG b3)
    Studio.select(Studio.valid(Studio.target));
  },
  // the picker's target if it still exists (a colour, a stop of the theme's gradient, a stop of the sphere's gradient while
  // the sphere uses it), else the sphere's main colour (passes CG b3, CJ b-F3, b-F5)
  valid(tg) {
    const t = Studio.draft, C = Save.data.cosmetics;
    const ok = tg && (tg.kind === 'color' ? !!t.colors[tg.key] : tg.kind === 'grad' ? !!t.gradient[tg.i] : tg.kind === 'sgrad' && C.pattern === 'gradient' && !!C.gradient[tg.i]);
    return ok ? tg : { kind: 'color', key: 'ballPrimary' };
  },
  close() {
    Studio.flushPending();
    if (Studio.dirty) Studio.persist();
    // back to a paused run: redraw, so the pause screen (and its screenshot) shows the run as paused, not the studio's orbit view (passes AI, AJ)
    if (Studio.from === 'pause' && Main.state === 'paused') { UI.show('pause'); Render.dirty = true; } else UI.show('menu');
  },
  // keep edits: drafts are stored as the working theme; custom themes are already in the list
  persist() {
    const D = Save.data, t = Studio.draft;
    if (t.id === 'draft') { Studio.keepOld(); D.theme.draft = deepClone(t); D.theme.current = 'draft'; }
    else D.theme.current = t.id;
    Save.touch();
  },
  // there is one working copy: the first change to another built-in theme would write over the colours made before. They become a
  // theme of their own instead (they were gone without a word, up to 2.3.0)
  keepOld() {
    const D = Save.data, o = D.theme.draft; if (!Studio.fresh) return; Studio.fresh = false;
    if (!o || Studio.plain(o) || D.theme.custom.some((x) => Studio.same(o, x))) return;
    if (D.theme.custom.length >= MAX_THEMES) { UI.toast(`There was no room to keep them: the limit is ${MAX_THEMES} themes of your own.`, 'Your earlier colours are gone'); return; }
    const c = Themes.sanitize(o, o), taken = (n) => D.theme.custom.some((x) => x.name === n); c.id = 'custom-' + Date.now().toString(36); c.name = o.name; for (let i = 2; taken(c.name); i++) c.name = cpSlice(o.name, 36) + ' ' + i; c.base = o.base; D.theme.custom.push(c);
    UI.toast(`They are kept as “${c.name}” in Themes, under Your themes.`, 'Your earlier colours');
  },
  // a finger that scrolls began on a slider (UI.keepSliders): the slider is put back, and with the colours as they were the undo step
  // goes as well, and the built-in theme is no "(edited)" one
  mark() {
    const s = Studio.snapshot(), u = Studio.undo.slice(), r = Studio.redo.slice(), d = Studio.dirty, at = Save.data.theme.current;
    return () => { if (Studio.snapshot() !== s) return; Studio.undo = u; Studio.redo = r; Studio.lastPush = -1e9; Studio.updUndo(); if (d || !Studio._pt) return; clearTimeout(Studio._pt); Studio._pt = null; Studio.dirty = false; Main.setTheme(Main.findTheme(at), false); };
  },
  same: (a, b) => JSON.stringify([a.colors, a.ranges, a.gradient, a.rainbow]) === JSON.stringify([b.colors, b.ranges, b.gradient, b.rainbow]),
  plain: (t) => Studio.same(t, PRESET_BY_ID[t.base] || PRESETS[0]), // a working copy with the colours of its theme (changed and changed back)
  // the colours as a theme of the player's own, under a name they choose (null: cancelled, or no room)
  async saveAs(t) {
    const D = Save.data, n = await UI.prompt('Name your theme', t.id === 'draft' ? t.name.replace(/ \(edited\)$/, '') + ' remix' : t.name);
    if (!n) return null;
    if (D.theme.custom.length >= MAX_THEMES) { UI.toast(`Delete a theme first: the limit is ${MAX_THEMES}.`, 'Theme library full'); return null; }
    const c = Themes.sanitize(t, t); c.id = 'custom-' + Date.now().toString(36); c.name = cpSlice(n, 40); c.base = t.base;
    D.theme.custom.push(c); D.stats.themesCreated++; if (t === D.theme.draft || (t.id === 'draft' && !Studio.fresh)) D.theme.draft = null; // another theme's working copy stays (pass CG b6; also where the theme that is saved was only opened: it went, up to 2.3.0)
    return c;
  },
  apply() { Studio.dirty = true; Main.setTheme(Studio.draft, false); Studio.persistSoon(); },
  persistSoon() { clearTimeout(Studio._pt); Studio._pt = setTimeout(() => { Studio._pt = null; Studio.persist(); }, 500); },
  // run a pending delayed save now (closing the studio, leaving the page)
  flushPending() { if (Studio._pt) { clearTimeout(Studio._pt); Studio._pt = null; Studio.persist(); } },
  snapshot() { const t = Studio.draft; return JSON.stringify({ colors: t.colors, ranges: t.ranges, gradient: t.gradient, rainbow: t.rainbow, cos: Save.data.cosmetics }); },
  restore(s) {
    const o = JSON.parse(s), t = Studio.draft;
    // the theme is applied (and a built-in one becomes the working copy) only when the step changes the theme: undoing a
    // sphere-only edit made "Prism (edited)" and overwrote another theme's working copy (pass CH b-F3)
    const theme = (x) => JSON.stringify([x.colors, x.ranges, x.gradient, x.rainbow]), changed = theme(t) !== theme(o);
    t.colors = o.colors; t.ranges = o.ranges; t.gradient = o.gradient; t.rainbow = o.rainbow;
    Save.data.cosmetics = Cosmetics.sanitize(o.cos); Main.applyCosmetics(); Save.touch();
    // the picker follows the restored colour (pass CE b-F1), or leaves a stop the step took away (pass CJ b-F3)
    if (changed) Studio.apply(); if (Studio.target) Studio.select(Studio.valid(Studio.target)); Studio.render();
  },
  // call before any change; coalesces rapid changes (drags) into one undo step
  record(snap) { // snap: the state before the edit, when it was taken earlier (a drag records only once it changes something)
    const now = performance.now();
    if (now - Studio.lastPush > 700) { Studio.undo.push(snap || Studio.snapshot()); if (Studio.undo.length > 80) Studio.undo.shift(); Studio.redo.length = 0; }
    Studio.lastPush = now; Studio.updUndo();
  },
  // (drawn: an iPhone has the characters for these arrows only as hair-thin little hooks)
  arrow: (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  doUndo() { if (!Studio.undo.length) return; Studio.redo.push(Studio.snapshot()); Studio.restore(Studio.undo.pop()); Studio.lastPush = -1e9; Studio.updUndo(); },
  doRedo() { if (!Studio.redo.length) return; Studio.undo.push(Studio.snapshot()); Studio.restore(Studio.redo.pop()); Studio.lastPush = -1e9; Studio.updUndo(); },
  // the Undo / Redo buttons follow the stacks after every edit, picker or not (pass CL b-P3)
  updUndo() {
    const u = Studio.el && Studio.el.querySelector('#st-undo'), r = Studio.el && Studio.el.querySelector('#st-redo');
    if (u) u.disabled = !Studio.undo.length; if (r) r.disabled = !Studio.redo.length;
  },

  // ---- picker target ----
  get(tg = Studio.target) {
    if (!tg) return '#ffffff';
    if (tg.kind === 'color') return Studio.draft.colors[tg.key];
    if (tg.kind === 'grad') return (Studio.draft.gradient[tg.i] || {}).c || '#000000';
    if (tg.kind === 'sgrad') return (Save.data.cosmetics.gradient[tg.i] || {}).c || '#ffffff';
    return '#ffffff';
  },
  set(hex, tg = Studio.target, live = true) {
    hex = Color.norm(hex, Studio.get(tg));
    if (hex === Studio.get(tg)) return; // nothing changes: a built-in theme does not become an "(edited)" draft (pass CD b-P4-2)
    if (tg.kind === 'color') Studio.draft.colors[tg.key] = hex;
    else if (tg.kind === 'grad') { if (Studio.draft.gradient[tg.i]) Studio.draft.gradient[tg.i].c = hex; }
    else if (tg.kind === 'sgrad') { if (Save.data.cosmetics.gradient[tg.i]) Save.data.cosmetics.gradient[tg.i].c = hex; Main.applyCosmetics(); Save.touch(); }
    if (live && tg.kind !== 'sgrad') Studio.apply(); // a sphere gradient is a cosmetic, saved above: the theme is not edited (pass CG b5)
    Studio.refreshBits();
  },
  label(tg = Studio.target) {
    if (!tg) return '';
    if (tg.kind === 'color') return (THEME_COLORS.find((c) => c[0] === tg.key) || [0, tg.key])[1];
    if (tg.kind === 'grad') return `Background gradient stop ${tg.i + 1}`;
    return `Sphere gradient stop ${tg.i + 1}`;
  },
  select(tg) {
    Studio.target = tg;
    const h = Studio.get(tg); Studio.base = h; Studio.hsv = Color.hsv(h);
  },
  commit() {
    const h = Studio.get(); const R = Save.data.theme.recent;
    if (h === Studio.base) return; // nothing changed since it was selected or last committed: no edit (pass CD b-P4-1)
    const i = R.indexOf(h); if (i >= 0) R.splice(i, 1); R.unshift(h); R.length = Math.min(R.length, 16);
    Studio.base = h; Save.data.stats.colorEdits++; Save.touch();
    Progress.check();
    Studio.refreshPalettes();
  },
  randomize(keys) {
    const locks = Save.data.theme.locks;
    if (keys.every((k) => locks.includes(k))) return; // every colour locked: nothing changes, so no undo step (pass CM b-P4)
    Studio.record();
    const hue = Math.random() * 360;
    for (const k of keys) {
      if (locks.includes(k)) continue;
      // harmonious random: analogous / complementary around a base hue
      const [, , L0] = Color.hsl(Studio.draft.colors[k]);
      const hh = hue + [0, 30, 180, 210, 330][Math.floor(Math.random() * 5)] + (Math.random() - 0.5) * 30;
      Studio.draft.colors[k] = Color.fromHsl(hh, 50 + Math.random() * 50, clamp(L0 + (Math.random() - 0.5) * 30, 8, 92));
    }
    Studio.select(Studio.target); Studio.apply(); Studio.render();
  },
  resetKeys(keys) {
    const base = PRESET_BY_ID[Studio.draft.base] || PRESETS[0];
    // colours already at the base: nothing to reset, so no undo step and the theme stays as it is (a built-in theme
    // did not become an "(edited)" working copy over the existing one: pass CN b-P3)
    if (keys.every((k) => Studio.draft.colors[k] === base.colors[k])) return;
    Studio.record();
    for (const k of keys) Studio.draft.colors[k] = base.colors[k];
    Studio.select(Studio.target); Studio.apply(); Studio.render();
  },
  // an edit that may turn out to change nothing (Reset everything, Load a code): recorded and applied only if it did
  change(fn) { const before = Studio.snapshot(); fn(); if (Studio.snapshot() === before) return false; Studio.record(before); Studio.apply(); return true; },

  // ---------------------------------------------------------------- view
  el: null,
  pick(target, e) { Studio.select(target); Studio.render(e && e.detail ? 'square' : 'picker'); },
  // to: 'picker' or 'square' after a colour was chosen further down: its colour square comes into view (it lay up to 1,300 px above, up
  // to 2.3.0), and the keyboard goes on there, but not a mouse: Esc would only leave the field, and Ctrl+C copy it. Else the place
  // and the focus stay (after each choice Tab began at the top again), and what was pressed stays under the finger: the note on
  // readability above the list comes and goes, and the next tap at the same place met another button
  render(to) {
    if (UI.current !== 'studio' || !Studio.el) return;
    const body = Studio.el.querySelector('.side .body'), all = () => [...body.querySelectorAll(UI.CONTROLS)], y = (e) => e.getBoundingClientRect().top;
    const same = Studio.shown === Studio.tab, scroll = to || !same ? 0 : body.scrollTop; Studio.shown = Studio.tab; // (another tab starts at its top: it opened in its middle, up to 2.3.0)
    const at = all().indexOf(document.activeElement), hit = same && !to ? all().indexOf(Studio.hit) : -1, was = hit >= 0 ? y(Studio.hit) : 0; Studio.hit = null;
    [...Studio.el.querySelectorAll('.tabs .btn, .side > .seg .btn')].forEach((b, i) => { const on = Studio.TABS[i] && Studio.TABS[i][0] === Studio.tab; b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', String(!!on)); }); // (a colour button under Sphere or Trail opens Colours)
    body.textContent = '';
    if (Studio.tab === 'colors') body.append(...Studio.colorsTab());
    else if (Studio.tab === 'sphere') body.append(...Studio.sphereTab());
    else if (Studio.tab === 'trail') body.append(...Studio.trailTab());
    else body.append(...Studio.themeTab());
    Studio.refreshPalettes(); body.scrollTop = scroll; const now = all();
    if (to) { UI.into(body.querySelector('.picker')); UI.into(body.querySelector('.picker .sv')); } else if (now[hit]) body.scrollTop += y(now[hit]) - was;
    if (at >= 0 && !Input.isTouch()) { const f = to === 'picker' ? body.querySelector('[data-role=hex]') : same && now[at]; if (f && !f.disabled) UI.focus(f); }
    Studio.refreshBits(); Studio.updUndo();
  },
  TABS: [['colors', 'Colours'], ['sphere', 'Sphere'], ['trail', 'Trail'], ['theme', 'Save & share']],
  build() {
    Studio.open();
    const tabs = W.tabs(Studio.TABS, Studio.tab, (t) => { Studio.tab = t; Studio.render(); });
    const camBtn = el('button', { class: 'btn sm', onclick: () => { UI.studioCam = !UI.studioCam; camBtn.textContent = UI.studioCam ? 'Chase view' : 'Orbit view'; } }, UI.studioCam ? 'Chase view' : 'Orbit view');
    const node = el('div', { id: 'studio' },
      el('div', { class: 'studio' },
        (Render.viewEl = el('div', { class: 'view' }, el('div', { class: 'hint row' }, camBtn))),
        el('div', { class: 'side panel' },
          el('div', { class: 'head' }, el('h2', { 'data-fit': 'word', text: 'Customisation' }),
            el('button', { class: 'btn sm', id: 'st-undo', 'aria-label': 'Undo', html: Studio.arrow('M9.5 4.5 5 9l4.5 4.5M5 9h9a5 5 0 0 1 0 10H9.5'), onclick: () => Studio.doUndo() }),
            el('button', { class: 'btn sm', id: 'st-redo', 'aria-label': 'Redo', html: Studio.arrow('M14.5 4.5 19 9l-4.5 4.5M19 9h-9a5 5 0 0 0 0 10h4.5'), onclick: () => Studio.doRedo() }),
            el('button', { class: 'btn sm', onclick: () => UI.back() }, 'Done')),
          tabs, el('div', { class: 'body' }))));
    Studio.el = node; node.addEventListener('click', (e) => { Studio.hit = e.target.closest(UI.CONTROLS); }, true); // (what is pressed, see render)
    node.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !Input._typing(e)) { e.preventDefault(); if (e.shiftKey) Studio.doRedo(); else Studio.doUndo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !Input._typing(e)) { e.preventDefault(); Studio.doRedo(); }
    });
    setTimeout(() => Studio.render(), 0);
    return node;
  },

  // ---- Colours tab ----
  colorsTab() {
    const t = Studio.draft;
    // what the contrast protection of play does not reach (the score) is named as such: it was said to be fixed, up to 2.3.0
    const warn = Themes.warnings(t), protect = Save.data.settings.access.contrastProtect, left = warn.length ? Themes.warnings(Object.assign({}, t, { colors: Themes.resolve(t, 0, true) })).length : 0;
    const catSeg = W.seg(THEME_CATS, Studio.cat, (c) => { Studio.cat = c; const k = THEME_COLORS.find((x) => x[2] === c); if (k) Studio.select({ kind: 'color', key: k[0] }); Studio.render(); });
    const keys = THEME_COLORS.filter((c) => c[2] === Studio.cat);
    const locks = Save.data.theme.locks;
    const list = el('div', { class: 'swatches' }, keys.map(([k, label]) => {
      const sel = Studio.target && Studio.target.kind === 'color' && Studio.target.key === k;
      const locked = locks.includes(k), rb = t.rainbow.keys.includes(k);
      return el('div', { class: 'sw' + (sel ? ' sel' : ''), role: 'button', tabindex: '0', 'data-key': k,
        onclick: (e) => { if (e.target.closest('.lockbtn')) return; Studio.pick({ kind: 'color', key: k }, e); },
        onkeydown: (e) => { if (e.target.closest('.lockbtn')) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Studio.pick({ kind: 'color', key: k }); } } }, // (Enter on the lock locks: it chose the colour as well, up to 2.3.0)
        el('span', { class: 'chip', style: { background: t.colors[k] }, 'data-chip': k }),
        el('span', null, el('b', { text: label }), el('div', { class: 'small muted', 'data-hex': k, text: t.colors[k] + (rb ? ' · rainbow' : '') })),
        el('button', { class: 'lockbtn' + (locked ? ' on' : ''), 'aria-label': (locked ? 'Unlock ' : 'Lock ') + label, title: 'Lock during randomise', 'aria-pressed': String(locked),
          onclick: () => { const i = locks.indexOf(k); if (i >= 0) locks.splice(i, 1); else locks.push(k); Save.touch(); Studio.render(); } }, locked ? '🔒︎' : '🔓︎'));
    }));
    const ranges = THEME_RANGES.filter((r) => r[2] === Studio.cat).map(([k, label, , lo, hi, step]) =>
      W.slider(label, t.ranges[k], lo, hi, step, (v) => { Studio.record(); t.ranges[k] = v; Studio.apply(); }, (v) => k === 'fogDensity' ? (v * 1000).toFixed(1) : Math.round(v * 100) + '%'));
    const out = [
      warn.length ? el('div', { class: 'warn' }, el('b', null, 'Readability: '), warn.join('; '), '.', !protect ? (left < warn.length ? ` Turn on contrast protection in Accessibility to fix ${left ? 'part of this' : 'it'} automatically.` : '') : !left ? ' Contrast protection is fixing this in play.' : left < warn.length ? ' Contrast protection is fixing part of this in play, but not the colour of the score.' : ' Contrast protection does not change the colour of the score.') : null,
      Studio.picker(),
      el('h3', { text: 'Colours' }), catSeg,
      el('div', { style: { height: '8px' } }), list, ...ranges,
      Studio.cat === 'env' ? Studio.gradientEditor('Background gradient', t.gradient, 'grad', 6, () => Studio.apply()) : null,
      el('div', { class: 'row', style: { marginTop: '10px' } },
        el('button', { class: 'btn sm', onclick: () => Studio.randomize(keys.map((k) => k[0])) }, `Randomise ${THEME_CATS.find((c) => c[0] === Studio.cat)[1].toLowerCase()}`),
        el('button', { class: 'btn sm', onclick: () => Studio.resetKeys(keys.map((k) => k[0])) }, 'Reset category')),
      el('h3', { text: 'Whole theme' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn sm', onclick: () => Studio.randomize(COLOR_KEYS) }, 'Randomise everything'),
        el('button', { class: 'btn sm danger', onclick: async () => { if (await UI.confirm('Reset every colour to the base theme? (Undo can bring them back.)', 'Reset all')) { const b = PRESET_BY_ID[t.base] || PRESETS[0]; if (!Studio.change(() => { Object.assign(t.colors, deepClone(b.colors)); Object.assign(t.ranges, deepClone(b.ranges)); t.gradient = deepClone(b.gradient); t.rainbow = deepClone(b.rainbow); })) return; /* already the base: no edit (pass CN b-P3) */ Studio.select(Studio.valid(Studio.target)); Studio.render(); } } }, 'Reset everything')), // the picked stop may be gone (pass CK b-P3)
      W.slider('Rainbow cycling speed', t.rainbow.speed, 0.05, 3, 0.05, (v) => { Studio.record(); t.rainbow.speed = v; Studio.apply(); }, (v) => '×' + v.toFixed(2)),
      el('p', { class: 'small muted', text: `${t.rainbow.keys.length} colour${t.rainbow.keys.length === 1 ? '' : 's'} cycling. Toggle rainbow for the selected colour in the picker above.` }),
      W.toggle('Automatic contrast protection', Save.data.settings.access.contrastProtect, (v) => { Save.data.settings.access.contrastProtect = v; Save.touch(); Main.refreshColors(); Studio.render(); }),
    ];
    return out.filter(Boolean);
  },
  picker() {
    const tg = Studio.target;
    const hex = Studio.get();
    const sv = el('div', { class: 'sv' }, el('canvas', { width: 240, height: 140 }), el('span', { class: 'dot' }));
    const hue = el('div', { class: 'hue', role: 'slider', 'aria-label': 'Hue', 'aria-valuemin': '0', 'aria-valuemax': '360', tabindex: '0' }, el('span', { class: 'dot' }));
    const hexIn = el('input', { type: 'text', value: hex, maxlength: 7, 'aria-label': 'HEX colour', 'data-role': 'hex' });
    const rgbIn = ['R', 'G', 'B'].map((c, i) => el('input', { type: 'number', min: 0, max: 255, value: Color.rgb(hex)[i], 'aria-label': c, 'data-role': 'rgb' + i }));
    const bright = el('input', { type: 'range', min: -60, max: 60, step: 1, value: 0, 'aria-label': 'Brightness' });
    const sat = el('input', { type: 'range', min: -100, max: 100, step: 1, value: 0, 'aria-label': 'Saturation' });
    const setHex = (h) => { if (Color.norm(h, null) === Studio.get()) return; Studio.record(); Studio.hsv = Color.hsv(h); Studio.set(h); Studio.drawSV(); };
    hexIn.addEventListener('change', () => { const h = Color.norm(hexIn.value, null); if (h) { setHex(h); Studio.commit(); } else { hexIn.value = Studio.get(); Sound.play('error'); } });
    rgbIn.forEach((inp) => inp.addEventListener('change', () => { const v = rgbIn.map((x) => clamp(Number(x.value) || 0, 0, 255)); setHex(Color.hex(...v)); Studio.commit(); }));
    // an undo step only when the colour changes (pass CE b-F2)
    const adj = () => { const h = Color.adjust(Studio.base, Number(bright.value), Number(sat.value)); if (h === Studio.get()) return; Studio.record(); Studio.hsv = Color.hsv(h); Studio.set(h); Studio.drawSV(); };
    bright.addEventListener('input', adj); sat.addEventListener('input', adj);
    const done = () => { bright.value = 0; sat.value = 0; Studio.commit(); };
    bright.addEventListener('change', done); sat.addEventListener('change', done);
    const drag = (node, fn) => {
      // the undo step is added at the first change, so a tap that changes nothing adds none and keeps redo (pass CC b-P4)
      const go = (e) => { const r = node.getBoundingClientRect(); fn(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); if (node._snap && Studio.get() !== Studio.base) { Studio.record(node._snap); node._snap = null; } };
      // (a field with the focus keeps what is typed in it: after a tap on a colour that was HEX, which stood still while the square was dragged)
      node.addEventListener('pointerdown', (e) => { const f = document.activeElement; if (f === hexIn || rgbIn.includes(f)) f.blur(); node._snap = Studio.snapshot(); try { node.setPointerCapture(e.pointerId); } catch (x) { /* already lifted */ } go(e); e.preventDefault(); });
      node.addEventListener('pointermove', (e) => { if (node.hasPointerCapture(e.pointerId)) go(e); });
      // a tap that changes nothing is no edit (pass CB b-S1); a cancelled drag keeps (and commits) what it changed (pass CC b-P4)
      const end = () => { node._snap = null; if (Studio.get() !== Studio.base) Studio.commit(); };
      node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end);
    };
    drag(sv, (x, y) => { Studio.hsv[1] = x; Studio.hsv[2] = 1 - y; Studio.set(Color.fromHsv(...Studio.hsv)); Studio.posDots(); });
    drag(hue, (x) => { Studio.hsv[0] = x * 360; Studio.set(Color.fromHsv(...Studio.hsv)); Studio.drawSV(); });
    // arrow keys: an undo step only when the colour changes, and committed (recents, edit count) when the key is let go (pass CE b-F2)
    hue.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); Studio.hsv[0] = (Studio.hsv[0] + (e.key === 'ArrowLeft' ? -4 : 4) + 360) % 360; const h = Color.fromHsv(...Studio.hsv); if (h !== Studio.get()) { Studio.record(); Studio.set(h); } Studio.drawSV(); /* the hue shows even when a grey stays grey (pass CF b-F1) */ } });
    hue.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') Studio.commit(); });
    const rb = tg && tg.kind === 'color' && Studio.draft.rainbow.keys.includes(tg.key);
    const tools = el('div', { class: 'row' },
      el('button', { class: 'btn sm', onclick: () => { setHex(Color.random()); Studio.commit(); } }, 'Random'),
      el('button', { class: 'btn sm', onclick: async () => { Studio.clip = Studio.get(); const ok = await copyText(Studio.clip); UI.toast(`Copied ${Studio.clip}${ok ? '' : ' (inside the studio only)'}`); } }, 'Copy'),
      el('button', { class: 'btn sm', onclick: async () => { let v = Studio.clip; try { const t = await navigator.clipboard.readText(); if (Color.norm(t, null)) v = Color.norm(t); } catch (e) { /* clipboard read may be blocked */ } if (v) { setHex(v); Studio.commit(); } else UI.toast('Nothing to paste — copy a colour first'); } }, 'Paste'),
      el('button', { class: 'btn sm', onclick: () => { const F = Save.data.theme.favorites, h = Studio.get(); if (!F.includes(h)) { F.unshift(h); F.length = Math.min(F.length, 24); Save.touch(); Studio.refreshPalettes(); UI.toast(`${h} added to favourites`); } } }, '☆ Favourite'),
      tg && tg.kind === 'color' ? el('button', { class: 'btn sm' + (rb ? ' on' : ''), 'aria-pressed': String(rb), onclick: () => { Studio.record(); const K = Studio.draft.rainbow.keys, i = K.indexOf(tg.key); if (i >= 0) K.splice(i, 1); else K.push(tg.key); Studio.apply(); Studio.render(); } }, 'Rainbow') : null,
      tg && tg.kind === 'color' ? el('button', { class: 'btn sm', onclick: () => Studio.resetKeys([tg.key]) }, 'Reset') : null);
    const node = el('div', { class: 'picker', 'data-picker': '1' },
      el('div', { class: 'row' }, el('span', { class: 'chip', 'data-cur': '1', style: { background: hex } }), el('b', { text: Studio.label() }), el('span', { class: 'spacer' }), hexIn),
      sv, hue,
      el('div', { class: 'rgb' }, ...rgbIn.map((inp, i) => el('label', null, ['Red', 'Green', 'Blue'][i], inp)), el('label', null, 'HEX', el('span', { class: 'small', 'data-hexlabel': '1', text: hex }))),
      el('label', { class: 'f' }, el('span', { class: 'lab', text: 'Brightness' }), el('span'), bright),
      el('label', { class: 'f' }, el('span', { class: 'lab', text: 'Saturation' }), el('span'), sat),
      tools,
      el('div', null, el('div', { class: 'small muted', text: 'Recent' }), el('div', { class: 'palette', 'data-pal': 'recent' })),
      el('div', null, el('div', { class: 'row small muted' }, 'Favourites', el('span', { class: 'spacer' }), el('button', { class: 'btn sm ghost', onclick: () => { Save.data.theme.favorites = []; Save.touch(); Studio.refreshPalettes(); } }, 'Clear')), el('div', { class: 'palette', 'data-pal': 'fav' })));
    Studio.pk = { node, sv, hue, hexIn, rgbIn };
    setTimeout(() => Studio.drawSV(), 0);
    return node;
  },
  drawSV() {
    const P = Studio.pk; if (!P || !P.sv.isConnected) return;
    const cv = P.sv.querySelector('canvas'), g = cv.getContext('2d');
    if (!g) return;
    const w = cv.width, h = cv.height;
    g.fillStyle = Color.fromHsv(Studio.hsv[0], 1, 1); g.fillRect(0, 0, w, h);
    const a = g.createLinearGradient(0, 0, w, 0); a.addColorStop(0, '#fff'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    Studio.posDots();
  },
  posDots() {
    const P = Studio.pk; if (!P) return;
    const d = P.sv.querySelector('.dot'); d.style.left = Studio.hsv[1] * 100 + '%'; d.style.top = (1 - Studio.hsv[2]) * 100 + '%';
    const hd = P.hue.querySelector('.dot'); hd.style.left = Studio.hsv[0] / 360 * 100 + '%';
    P.hue.setAttribute('aria-valuenow', Math.round(Studio.hsv[0])); P.hue.setAttribute('aria-valuetext', Math.round(Studio.hsv[0]) + ' degrees');
  },
  // update small bits without rebuilding (live while dragging)
  refreshBits() {
    const P = Studio.pk; if (!P || !P.node.isConnected) return;
    const h = Studio.get();
    if (document.activeElement !== P.hexIn) P.hexIn.value = h;
    Color.rgb(h).forEach((v, i) => { if (document.activeElement !== P.rgbIn[i]) P.rgbIn[i].value = v; });
    P.node.querySelector('[data-cur]').style.background = h;
    P.node.querySelector('[data-hexlabel]').textContent = h;
    const tg = Studio.target;
    if (tg && tg.kind === 'color') {
      const chip = Studio.el.querySelector(`[data-chip="${tg.key}"]`); if (chip) chip.style.background = h;
      const lab = Studio.el.querySelector(`[data-hex="${tg.key}"]`); if (lab) lab.textContent = h + (Studio.draft.rainbow.keys.includes(tg.key) ? ' · rainbow' : '');
    } else if (tg) {
      const chip = Studio.el.querySelector(`[data-gchip="${tg.kind}${tg.i}"]`); if (chip) chip.style.background = h;
      const bar = Studio.el.querySelector(`[data-gbar="${tg.kind}"]`); if (bar) bar.style.background = Studio.gradCss(tg.kind === 'grad' ? Studio.draft.gradient : Save.data.cosmetics.gradient);
    }
    Studio.updUndo();
  },
  refreshPalettes() {
    const P = Studio.pk; if (!P) return;
    const f = document.activeElement, box = P.node.contains(f) && f.closest('[data-pal]'), pal = box && box.dataset.pal, c = f && f.title; // (a chip with the focus is made again: the same colour has it then)
    const fill = (name, list) => {
      const box = P.node.querySelector(`[data-pal="${name}"]`); if (!box) return;
      box.textContent = '';
      if (!list.length) box.append(el('span', { class: 'small muted', text: name === 'fav' ? 'Press ☆ to keep colours here.' : 'Colours you use appear here.' }));
      for (const c of list) box.append(el('button', { style: { background: c }, title: c, 'aria-label': `Use ${c}`, onclick: () => { if (c === Studio.get()) return; /* the current colour: no edit (pass CD b-P4-1) */ Studio.record(); Studio.hsv = Color.hsv(c); Studio.set(c); Studio.drawSV(); Studio.commit(); } }));
    };
    fill('recent', Save.data.theme.recent); fill('fav', Save.data.theme.favorites);
    if (pal) UI.focus([...P.node.querySelectorAll(`[data-pal=${pal}] button`)].find((b) => b.title === c));
  },
  gradCss(stops) { return 'linear-gradient(90deg,' + stops.map((s) => `${s.c} ${Math.round(s.p * 100)}%`).join(',') + ')'; },
  gradientEditor(title, stops, kind, max, onChange) {
    const wrap = el('div');
    wrap.append(el('h3', { text: title }), el('div', { class: 'gradbar', 'data-gbar': kind, style: { background: Studio.gradCss(stops) } }));
    const list = el('div', { class: 'gstops', style: { marginTop: '8px' } });
    stops.forEach((s, i) => {
      const pos = el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: s.p, 'aria-label': `Stop ${i + 1} position` });
      pos.addEventListener('input', () => {
        // the picker follows its stop when a move re-sorts the stops (it edited the neighbour that took the index: pass CG b4)
        const T = Studio.target, mine = T && T.kind === kind ? stops[T.i] : null;
        Studio.record(); s.p = Number(pos.value); stops.sort((a, b) => a.p - b.p);
        if (mine && stops.indexOf(mine) !== T.i) Studio.select({ kind, i: stops.indexOf(mine) });
        onChange(); wrap.querySelector('.gradbar').style.background = Studio.gradCss(stops); });
      pos.addEventListener('change', () => Studio.render());
      list.append(el('div', { class: 'row' },
        el('button', { class: 'chip', 'data-gchip': kind + i, style: { background: s.c }, 'aria-label': `Edit colour of stop ${i + 1}`, onclick: (e) => { if (kind === 'sgrad') { Studio.select({ kind, i }); Studio.render(); UI.into(Studio.el.querySelector('.picker')); } else Studio.pick({ kind, i }, e); } }),
        el('div', { style: { flex: 1 } }, pos),
        el('button', { class: 'btn sm', disabled: stops.length <= 2, 'aria-label': `Remove stop ${i + 1}`, onclick: () => {
          // the picker leaves only the stop removed; on another stop it keeps it, at its new index (pass CJ b-F5)
          const T = Studio.target, mine = T && T.kind === kind ? stops[T.i] : null;
          Studio.record(); stops.splice(i, 1);
          if (mine) Studio.select(stops.includes(mine) ? { kind, i: stops.indexOf(mine) } : { kind: 'color', key: kind === 'sgrad' ? 'ballPrimary' : 'sky' });
          onChange(); Studio.render(); } }, '✕')));
    });
    wrap.append(list, el('button', { class: 'btn sm', style: { marginTop: '6px' }, disabled: stops.length >= max, onclick: () => {
      const T = Studio.target, mine = T && T.kind === kind ? stops[T.i] : null; // the picker keeps its stop (pass CH b-F2)
      Studio.record(); let gi = 0, gap = 0;
      for (let i = 0; i < stops.length - 1; i++) if (stops[i + 1].p - stops[i].p > gap) { gap = stops[i + 1].p - stops[i].p; gi = i; }
      stops.splice(gi + 1, 0, { p: (stops[gi].p + stops[gi + 1].p) / 2, c: Color.mix(stops[gi].c, stops[gi + 1].c, 0.5) });
      if (mine) Studio.select({ kind, i: stops.indexOf(mine) });
      onChange(); Studio.render();
    } }, '+ Add stop'));
    return wrap;
  },

  // ---- Sphere tab ----
  sphereTab() {
    const C = Save.data.cosmetics, L = Progress.level(), A = Save.data.progress.achievements;
    const grid = (list, cur, key) => el('div', { class: 'mats' }, list.map((m) => {
      const ok = Cosmetics.unlocked(m, L, A);
      return el('button', { class: 'btn' + (cur === m[0] ? ' on' : ''), disabled: !ok, 'aria-pressed': String(cur === m[0]), title: ok ? (m[3] || m[1]) : 'Locked: ' + Cosmetics.lockText(m),
        onclick: () => { if (C[key] === m[0]) return; /* already chosen: no undo step (pass CN b-P4) */ Studio.record(); C[key] = m[0]; Save.touch(); Main.applyCosmetics(); Studio.render(); } }, m[1], el('small', { text: ok ? (m[3] || '') : Cosmetics.lockText(m) }));
    }));
    const quick = ['ballPrimary', 'ballSecondary', 'ballGrid', 'ballOutline', 'ballGlow'];
    // a sphere-gradient stop is edited only while the sphere uses the gradient: another pattern took the editor away, not
    // the picker (pass CJ b-F5)
    if (Studio.target && Studio.target.kind === 'sgrad' && C.pattern !== 'gradient') Studio.select(Studio.valid(Studio.target));
    return [
      el('p', { class: 'small muted', text: `Level ${L}. Materials, patterns and trails unlock as you level up, and a few are achievement rewards — they are purely cosmetic and never change the sphere's size or handling.` }),
      el('h3', { text: 'Material' }), grid(MATERIALS, C.material, 'material'),
      el('h3', { text: 'Pattern' }), grid(PATTERNS, C.pattern, 'pattern'),
      C.pattern === 'gradient' ? Studio.gradientEditor('Custom sphere gradient', C.gradient, 'sgrad', 4, () => { Main.applyCosmetics(); Save.touch(); }) : null,
      (Studio.target && Studio.target.kind === 'sgrad') ? Studio.picker() : null,
      el('h3', { text: 'Sphere colours' }),
      el('div', { class: 'row' }, quick.map((k) => el('button', { class: 'btn sm', onclick: (e) => { Studio.tab = 'colors'; Studio.cat = 'player'; Studio.pick({ kind: 'color', key: k }, e); } },
        el('span', { class: 'chip sm', style: { background: Studio.draft.colors[k] } }), THEME_COLORS.find((c) => c[0] === k)[1]))),
      ...THEME_RANGES.filter((r) => r[0] === 'ballAlpha' || r[0] === 'ballGlowAmt').map(([k, label, , lo, hi, step]) => W.slider(label, Studio.draft.ranges[k], lo, hi, step, (v) => { Studio.record(); Studio.draft.ranges[k] = v; Studio.apply(); }, (v) => Math.round(v * 100) + '%')),
    ].filter(Boolean);
  },
  // ---- Trail tab ----
  trailTab() {
    const C = Save.data.cosmetics, L = Progress.level(), A = Save.data.progress.achievements;
    return [
      el('h3', { text: 'Trail style' }),
      el('div', { class: 'mats' }, TRAILS.map((m) => {
        const ok = Cosmetics.unlocked(m, L, A);
        return el('button', { class: 'btn' + (C.trail === m[0] ? ' on' : ''), disabled: !ok, 'aria-pressed': String(C.trail === m[0]), title: ok ? (m[3] || m[1]) : 'Locked: ' + Cosmetics.lockText(m),
          onclick: () => { if (C.trail === m[0]) return; Studio.record(); C.trail = m[0]; Save.touch(); Main.applyCosmetics(); Studio.render(); } }, m[1], el('small', { text: ok ? '' : Cosmetics.lockText(m) }));
      })),
      el('h3', { text: 'Trail shape' }),
      ...TRAIL_SHAPE.map(([k, label, lo, hi, step]) => W.slider(label, C.trailShape[k], lo, hi, step, (v) => { Studio.record(); C.trailShape[k] = v; Save.touch(); Main.applyCosmetics(); }, (v) => k === 'width' ? '×' + v.toFixed(2) : Math.round(v * 100) + '%')),
      el('button', { class: 'btn sm', onclick: () => { Studio.record(); C.trailShape = deepClone(TRAIL_SHAPE_DEFAULT); Save.touch(); Main.applyCosmetics(); Studio.render(); } }, 'Reset trail shape'),
      ...[['jumpFx', 'Jump effect'], ['landFx', 'Landing effect']].flatMap(([key, title]) => [
        el('h3', { text: title }),
        el('div', { class: 'mats' }, FX_STYLES.map((m) => {
          const ok = Cosmetics.unlocked(m, L, A);
          return el('button', { class: 'btn' + (C[key] === m[0] ? ' on' : ''), disabled: !ok, 'aria-pressed': String(C[key] === m[0]),
            onclick: () => { if (C[key] === m[0]) { Main.previewFx(key); return; } Studio.record(); C[key] = m[0]; Save.touch(); Main.previewFx(key); Studio.render(); } }, m[1], el('small', { text: ok ? '' : `Level ${m[2]}` }));
        }))]),
      el('h3', { text: 'Trail & effect colours' }),
      el('div', { class: 'row' }, ['trail', 'trail2', 'particles', 'jumpFx', 'landFx', 'deathFx'].map((k) => el('button', { class: 'btn sm', onclick: (e) => { Studio.tab = 'colors'; Studio.cat = 'player'; Studio.pick({ kind: 'color', key: k }, e); } },
        el('span', { class: 'chip sm', style: { background: Studio.draft.colors[k] } }), THEME_COLORS.find((c) => c[0] === k)[1]))),
    ];
  },
  // ---- Save & share tab ----
  themeTab() {
    const t = Studio.draft, D = Save.data;
    const code = el('textarea', { readonly: true, 'aria-label': 'Theme code' }); code.value = Themes.encode(t);
    const inCode = el('input', { type: 'text', placeholder: 'Paste a PD1. theme code', 'aria-label': 'Paste theme code', style: { flex: 1 } });
    return [
      el('p', null, 'Editing: ', el('b', { text: t.name }), t.id === 'draft' ? el('span', { class: 'muted', text: ' (unsaved working copy)' }) : null),
      el('div', { class: 'row' },
        el('button', { class: 'btn primary', onclick: async () => {
          const c = await Studio.saveAs(t); if (!c) return;
          Studio.draft = c; Studio.fresh = false; Main.setTheme(c); Save.touch(); Progress.check(); UI.toast(`Saved “${c.name}”`); Studio.render();
        } }, 'Save as new theme'),
        t.id !== 'draft' ? el('button', { class: 'btn', onclick: async () => { const n = await UI.prompt('Rename theme', t.name); if (n) { t.name = cpSlice(n, 40); Save.touch(); Studio.render(); } } }, 'Rename') : null,
        el('button', { class: 'btn', onclick: () => UI.show('themes') }, 'All themes…')),
      el('h3', { text: 'Share code' }), code,
      el('div', { class: 'row', style: { marginTop: '8px' } },
        el('button', { class: 'btn', onclick: async () => { const ok = await copyText(code.value); if (ok) Progress.stat('themesShared'); /* only a copy that worked counts (pass AS) */ UI.toast(ok ? 'Theme code copied' : 'Select the code above and copy it'); } }, 'Copy code'),
        el('button', { class: 'btn', onclick: () => downloadText(`${t.name.replace(/[^a-z0-9]+/gi, '-')}.prism-theme.json`, Themes.toJSON(t)) }, 'Export JSON')),
      el('h3', { text: 'Load a code into the editor' }),
      el('div', { class: 'row' }, inCode, el('button', { class: 'btn', onclick: () => {
        try { const n = Themes.decode(inCode.value); Studio.change(() => { Object.assign(t.colors, n.colors); Object.assign(t.ranges, n.ranges); t.gradient = n.gradient; t.rainbow = n.rainbow; }); /* the same colours: no edit (pass CN b-P3) */ if (Studio.target) Studio.select(Studio.valid(Studio.target)); D.stats.themesImported++; Progress.check(); UI.toast(`Loaded “${n.name}” into the editor`); Studio.render(); }
        catch (e) { UI.toast(e.message, 'Invalid code'); Sound.play('error'); }
      } }, 'Load')),
    ];
  },
};
SCREENS.studio = () => Studio.build();
UI.Studio = Studio;
