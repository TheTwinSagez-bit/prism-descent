// Touch gesture state machine (src/input.js) driven alone on a fake clock: steering, swipes and multi-finger hand-overs.
// Run: node tests/fingers.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = path.join(__dirname, '..', 'src', 'input.js');
function mk() {
  const clock = { t: 0 };
  const ctx = { console, Math, JSON, performance: { now: () => clock.t * 1000 }, window: { innerHeight: 844, innerWidth: 390, addEventListener() {} }, navigator: {},
    matchMedia: () => ({ matches: true }), clamp: (v, a, b) => Math.max(a, Math.min(b, v)) };
  ctx.window.window = ctx.window; ctx.innerHeight = 844; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SRC, 'utf8') + ';globalThis.Input=Input;', ctx);
  const I = ctx.Input, acts = []; I.onAction = (a) => acts.push(a);
  I.cfg = { keys: { left: [], right: [], drop: [] }, touchSens: 1 };
  const M = { st: { grounded: true, alive: true } }; ctx.Main = { run: M, playing: () => true };
  const ev = {
    down: (id, x, y) => I._touchDown(id, x, y, clock.t), move: (id, x, y) => I._touchMove(id, x, y, clock.t), up: (id) => I._touchUp(id),
    wait: (s) => { clock.t += s; }, aim: () => I.touchAim(), drag: () => I.touch.dragId,
    // a finger glides at 60 Hz, the aim polled every frame as the game does
    glide: (id, x0, y0, x1, y1, T) => { const n = Math.max(1, Math.round(T * 60)); for (let i = 1; i <= n; i++) { clock.t += T / n; I._touchMove(id, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, clock.t); I.touchAim(); } },
    idle: (s) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { clock.t += 1 / 60; I.touchAim(); } },
  };
  return { I, M, acts, ev };
}
let pass = 0, fail = 0;
function test(name, fn) { try { fn(mk()); pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name + ':', e.message); } }
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}: ${a} !== ${b}`); };
test('one finger: a drag sets the aim, a swipe up jumps once', ({ ev, acts }) => {
  ev.down(1, 100, 600); ev.glide(1, 100, 600, 300, 600, 0.3); eq(ev.drag(), 1, 'drag');
  ev.glide(1, 300, 600, 300, 480, 0.08); eq(acts.filter((a) => a === 'jump').length, 1, 'jumps');
});
test('two thumbs: B swipes up while A steers: jump, A keeps steering', ({ ev, acts }) => {
  ev.down(1, 100, 600); ev.glide(1, 100, 600, 120, 600, 0.1); ev.wait(0.05);
  ev.down(2, 300, 700); ev.glide(2, 300, 700, 302, 560, 0.08);
  eq(acts.filter((a) => a === 'jump').length, 1, 'jumps'); eq(ev.drag(), 1, 'drag after the swipe');
});
// pass BT2: a second thumb that took the steering and then jumped soon after touching down hands the steering back,
// and must still be able to take it again by a clear slide
test('BT2: B takes by a slide, jumps quickly, then takes over again by sliding', ({ ev, acts }) => {
  ev.down(1, 100, 600); ev.idle(0.2); ev.down(2, 300, 700); ev.glide(2, 300, 700, 340, 700, 0.05); eq(ev.drag(), 2, 'B took by the slide');
  ev.glide(2, 340, 700, 341, 560, 0.08); eq(acts.filter((a) => a === 'jump').length, 1, 'jumps'); eq(ev.drag(), 1, 'A steers after the jump');
  ev.glide(2, 341, 560, 341, 700, 0.3); ev.idle(0.5); ev.glide(2, 341, 700, 200, 700, 0.6); ev.idle(0.3); eq(ev.drag(), 2, 'B steers again after a 140 px slide');
});
test('BT2: B takes by resting, jumps, then takes over again by sliding', ({ ev, acts }) => {
  ev.down(1, 100, 600); ev.idle(0.3); ev.down(2, 300, 700); ev.idle(11 / 60); eq(ev.drag(), 2, 'B took by resting');
  ev.glide(2, 300, 700, 300, 560, 0.08); eq(acts.filter((a) => a === 'jump').length, 1, 'jumps'); eq(ev.drag(), 1, 'A steers after the jump');
  ev.glide(2, 300, 560, 300, 700, 0.25); ev.idle(0.4); ev.glide(2, 300, 700, 150, 700, 0.5); ev.idle(0.5); eq(ev.drag(), 2, 'B steers again after a 150 px slide');
});
test('BT2: after the hand-back B does not take over by resting alone', ({ ev }) => {
  ev.down(1, 100, 600); ev.idle(0.2); ev.down(2, 300, 700); ev.glide(2, 300, 700, 340, 700, 0.05);
  ev.glide(2, 340, 700, 341, 560, 0.08); ev.glide(2, 341, 560, 341, 700, 0.3); ev.idle(1); eq(ev.drag(), 1, 'A keeps steering');
});
test('a diagonal stroke neither jumps nor fast-falls', ({ ev, acts, I }) => {
  ev.down(1, 200, 600); ev.glide(1, 200, 600, 300, 500, 0.1); eq(acts.length, 0, 'actions'); eq(!!I.drop(), false, 'drop');
});
// pass BU1: the hand-back after a quick jump goes only to the finger the jumping one took the steering from
test('BU1: the older thumb jumps at once while a newer one rests: the older keeps steering', ({ ev, acts, I }) => {
  ev.down(1, 120, 600); ev.idle(0.05); ev.down(2, 300, 700); ev.idle(0.05);
  ev.glide(1, 120, 600, 120, 480, 0.08); eq(acts.filter((a) => a === 'jump').length, 1, 'jumps'); eq(ev.drag(), 1, 'A keeps steering');
  ev.idle(0.02); eq(I.touch.pts.get(1).aim, 120, 'aim stays at A');
});
test('BU1: three fingers: B takes from A by a slide and jumps quickly: back to A, not to C', ({ ev, acts }) => {
  ev.down(1, 100, 600); ev.idle(0.1); ev.down(3, 250, 650); ev.glide(3, 250, 650, 251, 650, 0.05); ev.down(2, 300, 700); ev.glide(2, 300, 700, 340, 700, 0.05);
  eq(ev.drag(), 2, 'B took by the slide'); ev.glide(2, 340, 700, 341, 560, 0.08); eq(acts.filter((a) => a === 'jump').length, 1, 'jumps'); eq(ev.drag(), 1, 'back to A');
});
test('BX a-1: a new finger that reuses the id of the finger B took from never gets the hand-back', ({ ev, acts }) => {
  // browsers (Android) reuse a lifted finger's identifier: A (id 1) steers, B slides to take over, A lifts, C lands with id 1
  ev.down(1, 100, 600); ev.glide(1, 100, 600, 110, 600, 0.2); ev.down(2, 300, 700); ev.glide(2, 300, 700, 340, 700, 0.05);
  eq(ev.drag(), 2, 'B took by the slide'); ev.up(1); ev.down(1, 40, 650);
  ev.glide(2, 340, 700, 341, 560, 0.08); eq(acts.filter((a) => a === 'jump').length, 1, 'B jumps'); eq(ev.drag(), 2, 'B keeps steering, not C');
});
test('lifting the steering finger hands the steering to the other finger', ({ ev }) => {
  ev.down(1, 100, 600); ev.idle(0.3); ev.down(2, 300, 700); ev.idle(0.05); eq(ev.drag(), 1, 'A steers'); ev.up(1); eq(ev.drag(), 2, 'B steers after A lifts');
});
test('swipe down: nothing on the ground; in the air a fast fall that ends on landing, never a jump', ({ ev, acts, I, M }) => {
  ev.down(1, 200, 400); ev.glide(1, 200, 400, 200, 560, 0.08); eq(!!I.drop(), false, 'ground: no drop'); ev.up(1); ev.idle(0.3);
  M.st.grounded = false; if (I.touchAirborne) I.touchAirborne(0);
  ev.down(1, 200, 400); ev.glide(1, 200, 400, 200, 560, 0.08); eq(!!I.drop(), true, 'air: drop');
  M.st.grounded = true; if (I.touchLanded) I.touchLanded(); eq(!!I.drop(), false, 'landed: no drop'); eq(acts.filter((a) => a === 'jump').length, 0, 'no jump');
});
console.log(`fingers: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
