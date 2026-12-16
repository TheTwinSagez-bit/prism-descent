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
  // touch: ids = held on-screen steer buttons; pts = fingers on the playfield (drag steering + swipes); steer = drag value
  touch: { left: false, right: false, steer: 0, ids: new Map(), drop: false, pts: new Map(), dragId: null },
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
    window.addEventListener('blur', () => { Input.down.clear(); Input.clearTouch(); });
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
    s += Input.touch.steer; // drag steering (already scaled by touch sensitivity)
    s += Input.pad.steer;
    s = clamp(s, -1, 1);
    return Input.cfg.invert ? -s : s;
  },
  // fast-fall control held (keyboard, touch ▼, gamepad d-pad down / stick down)
  drop() {
    for (const c of Input.cfg.keys.drop || []) if (Input.down.has(c)) return true;
    return Input.touch.drop || Input.touchSwipeDrop() || Input.pad.drop;
  },
  // a swipe's fast fall lasts while the sphere is airborne: on landing it ends at once, whatever the frame timing
  touchSwipeDrop() {
    const st = (typeof Main !== 'undefined') && Main.run && Main.run.st;
    if (st && st.grounded) { Input.touchLanded(); return false; }
    for (const p of Input.touch.pts.values()) if (p.drop) return true;
    return false;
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
  // Playfield gestures (touch layout).
  // Drag: the steering finger's sideways movement steers through a rubber-band anchor: steer = (x - anchor) / R, the
  // anchor trailing the finger once it is a full deflection away. Moving back eases off through neutral into the
  // other direction without lifting; touching down steers nothing. The first finger steers; another finger takes over
  // only with a deliberate sideways move (more than TAKEOVER R within SWIPE_T s, mostly sideways, not in a swipe), and
  // then steers from where that move began: a resting or slowly slipping thumb never does. Lifting the steering finger
  // releases the steering.
  // Swipes: a quick, clearly vertical stroke (at least SWIPE px over the last SWIPE_T s, |dy| >= 2 |dx|) by any finger,
  // also mid-drag. Up = one jump through the normal jump action (its buffer included); down = fast fall while airborne,
  // held until that finger lifts, moves back up, or the sphere lands; a down swipe never jumps. Each stroke acts once;
  // after a swipe that finger makes no swipe for SWIPE_LOCK s, nor while it returns the other way (until it pauses for
  // SWIPE_PAUSE s or turns back), and steering holds still during a vertical stroke or a return.
  SWIPE_T: 0.16, SWIPE_DOM: 2, SWIPE_LOCK: 0.25, SWIPE_PAUSE: 0.1, TAKEOVER: 0.3,
  dragR() { return Math.max(18, 0.1 * Math.min(window.innerWidth, window.innerHeight) / (Input.cfg.touchSens || 1)); },
  swipeD() { return Math.max(30, 0.045 * window.innerHeight); },
  clearTouch() {
    const T = Input.touch; T.ids.clear(); T.pts.clear(); T.dragId = null; T.steer = 0; T.left = T.right = T.drop = false;
  },
  // the sphere landed: a swipe's fast fall ends (also checked in touchSwipeDrop, whatever the frame timing)
  touchLanded() { for (const p of Input.touch.pts.values()) p.drop = false; },
  _touchDown(id, x, y, t) {
    const T = Input.touch;
    T.pts.set(id, { x, y, ax: x, hist: [[t, x, y]], up: true, dn: true, top: y, bot: y, drop: false, lock: 0, blk: 0, mt: 0, ret: false });
    if (T.dragId == null) T.dragId = id;
    Input._touchSteer();
  },
  _touchMove(id, x, y, t) {
    const T = Input.touch, p = T.pts.get(id); if (!p) return;
    const mx = x - p.x, my = y - p.y; p.x = x; p.y = y;
    const W = Input.SWIPE_T, h = p.hist, D = Input.swipeD(), R = Input.dragR();
    // a swipe's return stroke (blk = its direction) is no stroke: it lasts until the finger pauses or turns back
    if (p.blk) {
      if (t - p.mt > Input.SWIPE_PAUSE) p.blk = 0;
      else if (Math.sign(my) === p.blk) { p.mt = t; p.ret = true; } // returning
      else if (Math.sign(my) === -p.blk) { if (p.ret && Math.abs(my) >= 2) p.blk = 0; else if (!p.ret) p.mt = t; } // still following through, or turned back
      if (p.blk) h.length = 0; // the next stroke starts where the return ends
    }
    h.push([t, x, y]);
    while (h.length > 2 && t - h[1][0] >= W) h.shift();
    // where the finger was SWIPE_T s ago (interpolated between the samples around that moment)
    let wx = h[0][1], wy = h[0][2];
    if (h.length > 1 && t - h[0][0] > W) { const k = (t - W - h[0][0]) / Math.max(1e-6, h[1][0] - h[0][0]); wx += (h[1][1] - wx) * k; wy += (h[1][2] - wy) * k; }
    // the current stroke: walked back through those samples while the steps stay vertical-ish and keep one direction
    // (a sideways drag just before an arc is not part of it), cut at the window's edge (one late move event after a
    // pause is no fast stroke). Repeated samples are skipped and one small stray step is tolerated (sensor jitter).
    let bx = x, by = y, sdir = 0, off = 0;
    for (let i = h.length - 1; i > 0; i--) {
      const a = h[i - 1], b = h[i], sdx = b[1] - a[1], sdy = b[2] - a[2];
      if (sdx || sdy) {
        const d = Math.sign(sdy);
        if (sdy !== 0 && Math.abs(sdy) >= Math.abs(sdx) && (!sdir || d === sdir)) sdir = d;
        else if (off++ || Math.hypot(sdx, sdy) > D * 0.25) break;
      }
      if (t - a[0] > W) { const k = (t - W - a[0]) / Math.max(1e-6, b[0] - a[0]); bx = a[1] + sdx * k; by = a[2] + sdy * k; break; }
      bx = a[1]; by = a[2];
    }
    const dx = x - bx, dy = y - by, vert = Math.abs(dy) >= Input.SWIPE_DOM * Math.abs(dx);
    // a vertical stroke or a swipe's return under way: steering holds still meanwhile
    const stroke = (vert && Math.abs(dy) >= D * 0.4) || (p.blk && Math.abs(my) >= Math.abs(mx));
    // steering: another finger takes over only with a deliberate sideways move, steering from where that move began
    const wdx = x - wx;
    if (T.dragId !== id && !stroke && !p.blk && t >= p.lock && Math.abs(wdx) > R * Input.TAKEOVER && Math.abs(wdx) > Math.abs(y - wy)) { T.dragId = id; p.ax = wx; }
    if (T.dragId === id) {
      if (stroke) p.ax += mx; // keep the steer value through a jump / fast-fall flick
      else if (x > p.ax + R) p.ax = x - R; else if (x < p.ax - R) p.ax = x + R; // rubber band
      Input._touchSteer();
    }
    // swipes
    p.top = Math.min(p.top, y); p.bot = Math.max(p.bot, y);
    if (t >= p.lock && !p.blk && p.up && dy <= -D && vert) {
      p.up = false; p.top = y; p.drop = false; p.lock = t + Input.SWIPE_LOCK; p.blk = 1; p.mt = t; p.ret = false; h.length = 0; h.push([t, x, y]);
      if (Input.onAction) Input.onAction('jump');
    } else if (t >= p.lock && !p.blk && p.dn && dy >= D && vert) {
      p.dn = false; p.bot = y; p.lock = t + Input.SWIPE_LOCK; p.blk = -1; p.mt = t; p.ret = false; h.length = 0; h.push([t, x, y]);
      const st = (typeof Main !== 'undefined') && Main.run && Main.run.st;
      p.drop = !!(st && st.alive && !st.grounded); // fast fall in the air only; on the ground a down swipe does nothing
    }
    if (!p.up && y - p.top >= D * 0.5) { p.up = true; p.top = y; } // moved back down: the next up stroke jumps again
    if (!p.dn && p.bot - y >= D * 0.5) { p.dn = true; p.bot = y; p.drop = false; } // moved back up: fast fall ends
  },
  _touchUp(id) {
    const T = Input.touch; T.pts.delete(id);
    if (T.dragId === id) T.dragId = null; // the steering finger lifted: steering is released until another finger steers
    Input._touchSteer();
  },
  _touchSteer() {
    const T = Input.touch, p = T.dragId != null && T.pts.get(T.dragId);
    T.steer = p ? clamp((p.x - p.ax) / Input.dragR(), -1, 1) : 0;
  },
  _th: null,
  // a canvas replaced during a run (Automatic quality dropping anti-aliasing) still receives the events of fingers that
  // touched down on it, but they no longer bubble to #stage: its own listeners take over once it is detached
  bindCanvas(c) {
    const H = Input._th; if (!H || !c || c._touchBound) return; c._touchBound = true;
    const off = (f) => (e) => { if (!c.isConnected) f(e); };
    c.addEventListener('touchmove', off(H.move), { passive: false });
    c.addEventListener('touchend', off(H.end)); c.addEventListener('touchcancel', off(H.cancel));
  },
  bindTouch(layer) {
    const T = Input.touch;
    const upd = () => { let l = false, r = false; for (const side of T.ids.values()) { if (side < 0) l = true; else r = true; } T.left = l; T.right = r; };
    const playing = () => (typeof Main !== 'undefined') && Main.playing();
    const ts = (e) => (e.timeStamp || performance.now()) / 1000;
    // a finger the browser no longer lists is gone, whatever happened to its events
    const prune = (e) => { if (!e.touches) return; const live = new Set([...e.touches].map((t) => t.identifier)); for (const id of [...T.pts.keys()]) if (!live.has(id)) Input._touchUp(id); };
    // playfield only: scrolling / zooming is prevented here during a run, never on menus
    const start = (e) => {
      if (!playing()) return;
      prune(e);
      for (const t of e.changedTouches) Input._touchDown(t.identifier, t.clientX, t.clientY, ts(e));
      e.preventDefault();
    };
    const move = (e) => {
      if (!T.pts.size) return;
      prune(e);
      for (const t of e.changedTouches) Input._touchMove(t.identifier, t.clientX, t.clientY, ts(e));
      e.preventDefault();
    };
    const end = (e) => { for (const t of e.changedTouches) Input._touchUp(t.identifier); };
    const cancel = () => Input.clearTouch(); // an interrupted touch releases everything held
    Input._th = { move, end, cancel };
    layer.addEventListener('touchstart', start, { passive: false });
    layer.addEventListener('touchmove', move, { passive: false });
    layer.addEventListener('touchend', end); layer.addEventListener('touchcancel', cancel);
    // turning the device remaps every finger's coordinates: release what is held
    window.addEventListener('orientationchange', cancel);
    if (window.screen && screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', cancel);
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
