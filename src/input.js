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
  touch: { left: false, right: false, ids: new Map(), drop: false, pts: new Map(), order: [], dragId: null, air: false, groundT: 0, airT: 0 },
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
      // Space/Enter on a focused button should click it, not start a run (a link or a section that opens as well: Enter on "Privacy" started one, up to 2.3.0)
      const fb = document.activeElement;
      if ((a === 'start') && fb && fb !== document.body && (/^(BUTTON|A|SUMMARY)$/.test(fb.tagName) || fb.getAttribute('role') === 'button') && !((typeof Main !== 'undefined') && Main.playing())) return;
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
    if (edge(9)) Input.onAction && Input.onAction('pause', { code: 'Start' }); // (holds a replay as P does; B leaves it)
    if (edge(1)) Input.onAction && Input.onAction('pause');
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
  // Steering is absolute: the sphere steers toward the point of the track under the steering finger (Input.touchAim()
  // gives its screen x; Render.touchTarget maps it through the camera onto the track; Physics.aimSteer steers there
  // through the normal physics every step). Touching down sets a new target at once; dragging moves it; holding still
  // keeps it; lifting the finger stops touch steering. The newest finger steers (a finger added while another steers
  // takes over once it slides sideways or rests SWIPE_T s, so a second thumb's swipe never steers; pass BP1); when it
  // lifts, a finger still down takes over at its own position.
  // Swipes: a quick, clearly vertical stroke (at least swipeD() px within SWIPE_T s, |dy| >= SWIPE_DOM |dx|, judged by
  // the straight line from any point of that window to the finger, so jitter at any event rate does not matter) by any
  // finger, also mid-drag. Up = one jump through the normal jump action (its buffer included); down = fast fall while
  // airborne, held until that finger lifts, moves back up, or the sphere lands; a down swipe never jumps. Each stroke
  // acts once. After a swipe, that finger makes no swipe for SWIPE_LOCK s, and its return stroke never swipes: the
  // return lasts until the finger is back past where the swipe began, turns back deliberately, or holds still for
  // SWIPE_HOLD s; the opposite direction stays off until it is back past that start (pass BG1), or until the sphere has
  // been on the ground and the finger at the same height (sideways steering allowed) for SETTLE s (pass BH1). The aim holds still
  // during a vertical stroke or a return, so a swipe does not pull the sphere sideways; a swipe by a finger that has
  // just touched down while another finger steers hands the steering back to that finger (two-thumb play).
  SWIPE_T: 0.16, SWIPE_DOM: 2, SWIPE_LOCK: 0.25, SWIPE_HOLD: 0.25, SETTLE: 0.45,
  swipeD() { return Math.max(30, 0.045 * window.innerHeight); },
  clearTouch() {
    const T = Input.touch; T.ids.clear(); T.pts.clear(); T.order = []; T.dragId = null; T.left = T.right = T.drop = false;
  },
  // the sphere landed: a swipe's fast fall ends (also checked in touchSwipeDrop, whatever the frame timing)
  touchLanded(t) { const T = Input.touch; if (T.air) { T.air = false; T.groundT = t != null ? t : performance.now() / 1000; } for (const p of T.pts.values()) p.drop = false; },
  touchAirborne(t) { const T = Input.touch; if (!T.air) { T.air = true; T.airT = t != null ? t : performance.now() / 1000; } },
  _touchDown(id, x, y, t) {
    const T = Input.touch;
    T.pts.set(id, { x, y, aim: x, t0: t, vy: y, vt: t, hist: [[t, x, y]], up: true, dn: true, top: y, bot: y, drop: false, lock: 0, blk: 0, ry: 0, pk: 0, rt: 0, sx: 0, sy: 0, st: 0, ban: 0 });
    T.order = (T.order || []).filter((k) => k !== id && T.pts.has(k)).concat([id]);
    // a new touch is a new target at once, unless another finger already steers: then it is pending (pass BP1, two-thumb
    // play) and takes over only once it moves sideways (Input.TAKE) or stays down SWIPE_T s without a vertical stroke, so a
    // jump swipe by the second thumb never pulls the sphere toward it. A pending finger that has swiped stays a swipe finger.
    const p = T.pts.get(id); p.x0 = x; p.w0 = p.mw = performance.now() / 1000; p.fired = false; p.stroke = false; p.rx = null; p.from = null; p.sn = T.seq = (T.seq || 0) + 1; // sn: a touch's own serial (browsers reuse identifiers: pass BX a-1)
    p.pend = T.dragId != null && T.pts.has(T.dragId) && T.dragId !== id;
    if (!p.pend) T.dragId = id;
  },
  TAKE() { return Math.max(12, 0.4 * Input.swipeD()); },
  // a finger taking the steering settles every finger that touched down before it: an older one resting never takes it
  // back from a newer one that slid (pass BQ3)
  _take(id) {
    const T = Input.touch, p = T.pts.get(id); if (p) { p.pend = false; if (T.dragId !== id) { const q = T.pts.get(T.dragId); p.from = q ? { id: T.dragId, sn: q.sn } : null; } } T.dragId = id; // from: whom it took it from (pass BU1)
    for (const k of T.order) { if (k === id) break; const q = T.pts.get(k); if (q) q.pend = false; }
  },
  // the steering finger's screen x (CSS px), or null when no finger steers
  touchAim() {
    const T = Input.touch;
    if (T.pts.size > 1) { // a pending finger held still (no stroke, no swipe) for SWIPE_T s takes over
      const now = performance.now() / 1000;
      // (a stroke is stale once the finger has not moved for SWIPE_T s: a slow drift that came to rest; pass BQ5)
      for (let i = T.order.length - 1; i >= 0; i--) { const q = T.pts.get(T.order[i]); if (q && q.pend && !q.fired && (!q.stroke || now - q.mw >= Input.SWIPE_T) && now - q.w0 >= Input.SWIPE_T) { Input._take(T.order[i]); break; } }
    }
    const p = T.dragId != null && T.pts.get(T.dragId); return p ? p.aim : null;
  },
  _touchMove(id, x, y, t) {
    const T = Input.touch, p = T.pts.get(id); if (!p) return;
    const mx = x - p.x, my = y - p.y; p.x = x; p.y = y;
    const W = Input.SWIPE_T, h = p.hist, D = Input.swipeD();
    // a swipe's return stroke (blk = its direction, +1 down / -1 up; r = position along it): it ends once the finger
    // is back past where the swipe began (ry), turns back by 0.15 D after returning, or stays within 3 px for SWIPE_HOLD s
    // a swipe's opposite also comes back once the finger has settled at its new height with the sphere on the ground
    // (pass BH1): measured from the later of landing and the finger's last vertical move, so a re-centring right after a
    // fast fall's landing never jumps. This ends the return too, and the next stroke is measured from the resting point.
    if (p.ban && (T.air ? T.airT : t) - Math.max(p.vt, T.groundT) >= Input.SETTLE) { p.ban = 0; p.blk = 0; }
    const ret = !!p.blk; // this move belongs to a return (even the one that ends it)
    if (p.blk) {
      const r = p.blk * y;
      if (r < p.pk) { p.pk = r; p.rt = r; } else if (r > p.rt) p.rt = r; // still following through / returning
      // (the rest is judged before this move restarts its clock: a resting finger sends no events, so the first move after
      // a rest of SWIPE_HOLD s still ends the return; pass BQ4)
      const rested = t - p.st >= Input.SWIPE_HOLD;
      if (Math.hypot(x - p.sx, y - p.sy) > 3) { p.sx = x; p.sy = y; p.st = t; }
      if (r >= p.blk * p.ry || (p.rt - p.pk >= 0.15 * D && p.rt - r >= 0.15 * D) || rested) p.blk = 0;
      h.length = 0; // the next stroke starts here at the earliest
    }
    // the opposite of a swipe (ban, same sign convention) stays off for this finger until it is back past where the swipe
    // began (or lifts), whatever pauses or turns there were: a fast fall's return never jumps, a jump's return never
    // fast-falls (pass BG1). A hold or turn back above only re-enables the same direction. From there the opposite swipe
    // needs a full stroke of its own.
    if (p.ban && p.ban * y >= p.ban * p.ry) { p.ban = 0; h.length = 0; }
    if (Math.abs(y - p.vy) > 0.3 * D) { p.vy = y; p.vt = t; }
    h.push([t, x, y]);
    while (h.length > 2 && t - h[1][0] >= W) h.shift();
    // where the finger was at time u (interpolated between samples; the oldest sample if u is before it)
    const at = (u) => {
      if (u <= h[0][0]) return h[0];
      for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= u) { const a = h[i - 1], b = h[i], k = (u - a[0]) / Math.max(1e-6, b[0] - a[0]); return [u, a[1] + (b[1] - a[1]) * Math.min(1, k), a[2] + (b[2] - a[2]) * Math.min(1, k)]; }
      return h[0];
    };
    // the stroke: straight lines from every point of the last SWIPE_T s (window edge interpolated, so one late move after
    // a pause is no fast stroke) to the finger; a swipe needs one that is long and clearly vertical
    const starts = [at(t - W), ...h.slice(0, -1).filter((q) => q[0] > t - W)];
    let upY = null, dnY = null, hold = false;
    for (const q of starts) {
      const dx = x - q[1], dy = y - q[2];
      if (Math.abs(dy) < Input.SWIPE_DOM * Math.abs(dx)) continue;
      if (Math.abs(dy) >= D * 0.4) hold = true;
      if (dy <= -D && (upY === null || q[2] > upY)) upY = q[2];
      if (dy >= D && (dnY === null || q[2] < dnY)) dnY = q[2];
    }
    // a vertical stroke or a swipe's return under way: the aim holds still meanwhile; otherwise it follows the finger
    const stroke = hold || (ret && Math.abs(my) >= Math.abs(mx));
    if (!stroke) p.aim = x;
    p.stroke = stroke; p.mw = performance.now() / 1000;
    if (p.pend && !p.fired && !stroke && Math.abs(x - p.x0) >= Input.TAKE()) Input._take(id); // a sideways move takes over
    // a finger that has swiped can still take the steering by a clear sideways slide (twice TAKE), measured from where it
    // was once its swipe and return were over (pass BQ4)
    if (p.pend && p.fired && !p.blk && t >= p.lock && !stroke) { if (p.rx == null) p.rx = x; else if (Math.abs(x - p.rx) >= 2 * Input.TAKE()) Input._take(id); }
    // swipes
    p.top = Math.min(p.top, y); p.bot = Math.max(p.bot, y);
    const fired = (dir, from) => {
      p.fired = true; p.rx = null; p.lock = t + Input.SWIPE_LOCK; p.blk = p.ban = -dir; p.ry = from; p.pk = p.rt = -dir * y; p.sx = x; p.sy = y; p.st = t; p.vy = y; p.vt = t; h.length = 0; h.push([t, x, y]);
      // a quick swipe by a finger that has just touched down while another finger steers: that one keeps steering
      // only to the finger it took the steering from, if still down: never to a finger that has not steered (pass BU1)
      if (T.dragId === id && t - p.t0 <= 2 * W && p.from && T.pts.has(p.from.id) && T.pts.get(p.from.id).sn === p.from.sn) { T.dragId = p.from.id; p.pend = true; p.rx = null; } // it may take over again by a slide (pass BT2)
    };
    if (t >= p.lock && !p.blk && p.ban !== -1 && p.up && upY !== null) {
      p.up = false; p.top = y; p.drop = false; fired(-1, upY);
      if (Input.onAction) Input.onAction('jump');
    } else if (t >= p.lock && !p.blk && p.ban !== 1 && p.dn && dnY !== null) {
      p.dn = false; p.bot = y; fired(1, dnY);
      const st = (typeof Main !== 'undefined') && Main.run && Main.run.st;
      p.drop = !!(st && st.alive && !st.grounded); // fast fall in the air only; on the ground a down swipe does nothing
    }
    if (!p.up && y - p.top >= D * 0.5) { p.up = true; p.top = y; } // moved back down: the next up stroke jumps again
    if (!p.dn && p.bot - y >= D * 0.5) { p.dn = true; p.bot = y; p.drop = false; } // moved back up: fast fall ends
  },
  _touchUp(id) {
    const T = Input.touch; T.pts.delete(id); T.order = (T.order || []).filter((k) => k !== id && T.pts.has(k));
    // the steering finger lifted: a finger still down steers at its own position, otherwise touch steering stops
    // (through _take, so older pending fingers are settled too and never take it from the new one; pass BR3)
    if (T.dragId === id) { if (T.order.length) Input._take(T.order[T.order.length - 1]); else T.dragId = null; }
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
    // one clock for every touch time (landing / take-off times come from performance.now()): an event time stamp on a
    // different time base (some older mobile browsers use epoch milliseconds) is replaced by performance.now() (pass BI)
    const ts = (e) => { const n = performance.now(), s = e.timeStamp; return (s > 0 && Math.abs(s - n) < 5000 ? s : n) / 1000; };
    // a finger the browser no longer lists is gone, whatever happened to its events
    const prune = (e) => { if (!e.touches) return; const live = new Set([...e.touches].map((t) => t.identifier)); for (const id of [...T.pts.keys()]) if (!live.has(id)) Input._touchUp(id); };
    // playfield only: scrolling / zooming is prevented here during a run, never on menus
    const start = (e) => {
      // a tap begun while the sphere's death plays must not become a click on the results screen that replaces it (pass BK)
      if (!playing()) { if (Main.state === 'dying' && e.cancelable) e.preventDefault(); return; }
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
  on() { const h = Save.data.settings.controls.haptics; return Haptics.ok && !(typeof Replay !== 'undefined' && Replay.on) && (h === 'on' || (h === 'auto' && Input.isTouch())); },
  pulse(p, force) {
    if (!Haptics.on()) return false;
    const now = performance.now(); if (!force && now - Haptics.last < 60) return false; // no buzzing on rapid events (a crash always plays: pass T)
    Haptics.last = now;
    try { navigator.vibrate(p); return true; } catch (e) { return false; }
  },
};
