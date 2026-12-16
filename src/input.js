// input.js — keyboard (remappable), gamepad and touch, merged into one steering value + actions.
'use strict';
const ACTIONS = [
  ['left', 'Steer left'], ['right', 'Steer right'], ['start', 'Start / restart'], ['pause', 'Pause / back'],
  ['restart', 'Restart'], ['fullscreen', 'Fullscreen'], ['mute', 'Mute'], ['customize', 'Open customisation'],
  ['jump', 'Jump (Start keys also jump during a run)'], ['drop', 'Fast fall (hold in the air)'],
];
const KEY_NAMES = { Space: 'Space', Escape: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Enter', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', Backspace: 'Backspace', Tab: 'Tab' };
function keyName(code) { if (!code) return '—'; if (KEY_NAMES[code]) return KEY_NAMES[code]; return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num '); }

const Input = {
  down: new Set(), cfg: null, onAction: null, capturing: null,
  touch: { left: false, right: false, steer: 0, active: false, ids: new Map(), drop: false },
  pad: { steer: 0, prev: [], connected: false, navT: 0, drop: false },
  init(cfg) {
    Input.cfg = cfg;
    window.addEventListener('keydown', Input._kd, true);
    window.addEventListener('keyup', (e) => {
      Input.down.delete(e.code);
      // macOS sends no keyup for a key released while Cmd is held: releasing Cmd releases every held non-modifier key,
      // so steering or fast fall never sticks (pass AO)
      if (e.code === 'MetaLeft' || e.code === 'MetaRight' || e.code === 'OSLeft' || e.code === 'OSRight') for (const c of [...Input.down]) if (!Input.MOD_CODE.test(c)) Input.down.delete(c);
    });
    window.addEventListener('blur', () => { Input.down.clear(); Input.touch.left = Input.touch.right = Input.touch.drop = false; });
    window.addEventListener('gamepadconnected', () => { Input.pad.connected = true; if ((typeof UI !== 'undefined')) UI.toast('Gamepad connected'); });
    window.addEventListener('gamepaddisconnected', () => { Input.pad.connected = false; });
  },
  actionFor(code) {
    const k = Input.cfg.keys;
    for (const a of Object.keys(k)) if (k[a].includes(code)) return a;
    return null;
  },
  // only text entry counts as typing: toggles, sliders and colour inputs must not swallow Esc / game keys
  _typing(e) {
    const t = e.target; if (!t) return false;
    if (t.tagName === 'INPUT') return !['checkbox', 'radio', 'range', 'color', 'button', 'submit'].includes((t.type || '').toLowerCase());
    return t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
  },
  _kd(e) {
    if (Input.capturing) {
      e.preventDefault(); e.stopPropagation();
      const cb = Input.capturing; Input.capturing = null;
      cb(e.code === 'Escape' && !e.shiftKey ? null : e.code);
      return;
    }
    if (Input._typing(e)) { if (e.code === 'Escape') e.target.blur(); return; }
    const a = Input.actionFor(e.code);
    const playing = (typeof Main !== 'undefined') && Main.playing();
    // held steering / fast fall: recorded whatever modifiers are down (a modifier key may itself be bound) (pass AN)
    if (a === 'left' || a === 'right' || a === 'drop') { Input.down.add(e.code); if (playing) e.preventDefault(); if (a === 'drop') return; }
    // Ctrl/Cmd/Alt + another key belongs to the browser (reload, find, print, copy); a bound modifier key itself still acts (passes AL-b, AN)
    if ((e.ctrlKey || e.metaKey || e.altKey) && !Input.MOD_CODE.test(e.code)) return;
    // held keys auto-repeat: never re-trigger actions (no repeated jumps), but don't let them scroll an embedding page
    if (e.repeat) { if (playing && a) e.preventDefault(); return; }
    if (a && a !== 'left' && a !== 'right') {
      // Space/Enter on a focused button should click it, not start a run
      const fb = document.activeElement;
      if ((a === 'start') && fb && fb !== document.body && (fb.tagName === 'BUTTON' || fb.getAttribute('role') === 'button') && !((typeof Main !== 'undefined') && Main.playing())) return;
      if (Input.onAction && Input.onAction(a, e) !== false) e.preventDefault();
    }
  },
  MOD_CODE: /^(Control|Alt|Meta|OS)(Left|Right)$/,
  capture(cb) { Input.capturing = cb; },
  // steering in [-1, 1]
  steer() {
    let s = 0;
    const k = Input.cfg.keys;
    for (const c of k.left) if (Input.down.has(c)) { s -= 1; break; }
    for (const c of k.right) if (Input.down.has(c)) { s += 1; break; }
    if (Input.touch.left) s -= Input.cfg.touchSens; if (Input.touch.right) s += Input.cfg.touchSens;
    s += Input.pad.steer;
    s = clamp(s, -1, 1);
    return Input.cfg.invert ? -s : s;
  },
  // fast-fall control held (keyboard, touch ▼, gamepad d-pad down / stick down)
  drop() {
    for (const c of Input.cfg.keys.drop || []) if (Input.down.has(c)) return true;
    return Input.touch.drop || Input.pad.drop;
  },
  conflicts() {
    const seen = new Map(), dup = new Set();
    for (const [a, codes] of Object.entries(Input.cfg.keys)) for (const c of codes) { if (!c) continue; if (seen.has(c) && seen.get(c) !== a) { dup.add(c); } else seen.set(c, a); }
    return dup;
  },
  // ---- gamepad ----
  pollPad(dt = 1 / 60) {
    Input.pad.steer = 0; Input.pad.drop = false;
    if (!Input.cfg.gamepad || !navigator.getGamepads) return;
    let gp = null;
    try { for (const g of navigator.getGamepads()) if (g && g.connected) { gp = g; break; } } catch (e) { return; }
    if (!gp) return;
    const dz = Input.cfg.deadzone, ax = gp.axes[0] || 0;
    let s = Math.abs(ax) > dz ? Math.sign(ax) * (Math.abs(ax) - dz) / (1 - dz) : 0;
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    if (btn(14)) s = -1; if (btn(15)) s = 1;
    Input.pad.steer = clamp(s, -1, 1);
    const prev = Input.pad.prev;
    const edge = (i) => btn(i) && !prev[i];
    const playing = (typeof Main !== 'undefined') && Main.playing();
    if (edge(0)) { if (!playing && (typeof UI !== 'undefined') && UI.padActivate()) { /* clicked focused control */ } else Input.onAction && Input.onAction('start'); }
    if (edge(9)) Input.onAction && Input.onAction('pause');
    if (edge(1)) Input.onAction && Input.onAction(playing ? 'pause' : 'pause');
    if (edge(3)) Input.onAction && Input.onAction('restart');
    if (playing && edge(12)) Input.onAction && Input.onAction('jump');
    if (playing) Input.pad.drop = btn(13) || (gp.axes[1] || 0) > 0.6;
    if (!playing && (typeof UI !== 'undefined')) {
      Input.pad.navT -= dt; // real frame time: the same repeat rate at 30, 60 or 144 Hz (pass V)
      const ay = gp.axes[1] || 0;
      const up = btn(12) || ay < -0.6, down = btn(13) || ay > 0.6;
      const lr = btn(14) || ax < -0.6 ? -1 : btn(15) || ax > 0.6 ? 1 : 0;
      if ((up || down || lr) && Input.pad.navT <= 0) { UI.padNav(up ? -1 : down ? 1 : 0, up || down ? 0 : lr); Input.pad.navT = 0.2; }
      if (!up && !down && !lr) Input.pad.navT = 0;
    }
    Input.pad.prev = gp.buttons.map((b) => b.pressed);
  },
  // ---- touch ----
  bindTouch(layer) {
    const T = Input.touch;
    const upd = () => { let l = false, r = false; for (const side of T.ids.values()) { if (side < 0) l = true; else r = true; } T.left = l; T.right = r; };
    const start = (e) => {
      if (!((typeof Main !== 'undefined') && Main.playing())) return;
      T.active = true;
      for (const t of e.changedTouches) T.ids.set(t.identifier, t.clientX < window.innerWidth / 2 ? -1 : 1);
      upd(); e.preventDefault();
    };
    const move = (e) => { if (!T.ids.size) return; for (const t of e.changedTouches) if (T.ids.has(t.identifier)) T.ids.set(t.identifier, t.clientX < window.innerWidth / 2 ? -1 : 1); upd(); e.preventDefault(); };
    const end = (e) => { for (const t of e.changedTouches) T.ids.delete(t.identifier); upd(); };
    layer.addEventListener('touchstart', start, { passive: false });
    layer.addEventListener('touchmove', move, { passive: false });
    layer.addEventListener('touchend', end); layer.addEventListener('touchcancel', end);
    // jump button: one jump per press (holding it does not repeat)
    for (const b of $$('[data-jump]')) {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (Input.onAction) Input.onAction('jump'); });
    }
    // fast-fall button: held
    for (const b of $$('[data-drop]')) {
      const on = (e) => { e.preventDefault(); e.stopPropagation(); T.drop = true; try { b.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
      const off = () => { T.drop = false; };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    }
    // visible buttons (pointer events so mouse works too)
    for (const b of $$('[data-steer]')) {
      const dir = Number(b.dataset.steer);
      const on = (e) => { e.preventDefault(); e.stopPropagation(); T.ids.set('btn' + dir, dir); upd(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
      const off = () => { T.ids.delete('btn' + dir); upd(); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    }
  },
  isTouch() { return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches); },
};

// optional vibration (Settings → Controls → Vibration): 'auto' = touch devices only. Short pulses only, never during menus.
const Haptics = {
  ok: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
  last: 0,
  on() { const h = Save.data.settings.controls.haptics; return Haptics.ok && (h === 'on' || (h === 'auto' && Input.isTouch())); },
  pulse(p, force) {
    if (!Haptics.on()) return false;
    const now = performance.now(); if (!force && now - Haptics.last < 60) return false; // no buzzing on rapid events (a crash always plays: pass T)
    Haptics.last = now;
    try { navigator.vibrate(p); return true; } catch (e) { return false; }
  },
};
