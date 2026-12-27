// Runs a suite written for Chromium in Playwright's WebKit:  node -r ./tests/iphone/webkit.js tests/layout.js
// or in its Firefox (ENGINE=firefox; it draws nothing in 3D without a screen: xvfb-run -a node -r …)
// What they cannot emulate is put into the text of the page and of the checks: a phone's safe areas (env() becomes a value
// the check sets) and, for pages with touch, a phone's answers to (pointer: coarse) and the like. ENGINE=chromium tries it out.
'use strict';
const Module = require('module'), fs = require('fs'), os = require('os'), path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-webkit-')); process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const touched = (t) => t.replaceAll('(any-pointer: fine)', '(max-width: 1px)').replaceAll('(hover: none)', '(min-width: 1px)').replaceAll('(pointer: coarse)', '(min-width: 1px)').replaceAll('(pointer: fine)', '(max-width: 1px)');
const swap = (t, touch) => (touch ? touched(t) : t).replace(/env\(safe-area-inset-(top|right|bottom|left)(,[^)]*)?\)/g, 'var(--test-inset-$1, 0px)');
const put = (i) => { const go = () => { if (!document.documentElement) return false; for (const k of ['top', 'right', 'bottom', 'left']) document.documentElement.style.setProperty('--test-inset-' + k, (i[k] || 0) + 'px'); return true; }; if (!go()) new MutationObserver((m, o) => { if (go()) o.disconnect(); }).observe(document, { childList: true }); };
// fingers, as Chromium's devtools send them: pointer and touch events in the page, in a browser's order; a short still touch
// ends in a click (made by script: such a click counts as the player's own nowhere, so no sheet and no sound can be opened by it)
const FINGERS = ({ type, pts }) => {
  const F = window.__fingers = window.__fingers || new Map(), at = (x, y) => document.elementFromPoint(x, y) || document.documentElement, say = (f, k) => f.el.dispatchEvent(new PointerEvent(k, { pointerId: f.id + 2, pointerType: 'touch', isPrimary: f.first, clientX: f.x, clientY: f.y, button: k === 'pointermove' ? -1 : 0, buttons: k === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, composed: true }));
  const list = (a) => a.map((f) => new Touch({ identifier: f.id, target: f.el, clientX: f.x, clientY: f.y, pageX: f.x, pageY: f.y, screenX: f.x, screenY: f.y, radiusX: 1, radiusY: 1, force: 1 })), make = (k, l) => new TouchEvent(k, { ...l, bubbles: true, cancelable: true, composed: true });
  const send = (k, changed) => { if (!changed.length) return true; let go = true; for (const el of new Set(changed.map((f) => f.el))) { const now = [...F.values()]; go = el.dispatchEvent(make(k, { touches: list(now), targetTouches: list(now.filter((f) => f.el === el)), changedTouches: list(changed.filter((f) => f.el === el)) })) && go; } return go; };
  const want = new Map(pts.map((p) => [p.id || 0, p])), fresh = [], moved = [], gone = [];
  if (type === 'touchCancel') { gone.push(...F.values()); F.clear(); for (const f of gone) say(f, 'pointercancel'); send('touchcancel', gone); return; }
  for (const [id, f] of [...F]) if (!want.has(id)) { gone.push(f); F.delete(id); }
  for (const [id, p] of want) { const f = F.get(id); if (!f) { const n = { id, x: p.x, y: p.y, x0: p.x, y0: p.y, t: performance.now(), el: at(p.x, p.y), first: F.size === 0 }; F.set(id, n); fresh.push(n); } else if (f.x !== p.x || f.y !== p.y) { f.x = p.x; f.y = p.y; moved.push(f); } }
  for (const f of fresh) say(f, 'pointerdown'); send('touchstart', fresh); for (const f of moved) say(f, 'pointermove'); send('touchmove', moved);
  for (const f of gone) say(f, 'pointerup'); const go = send('touchend', gone);
  if (go) for (const f of gone) if (Math.hypot(f.x - f.x0, f.y - f.y0) < 10 && performance.now() - f.t < 700) f.el.dispatchEvent(new MouseEvent('click', { clientX: f.x, clientY: f.y, bubbles: true, cancelable: true, composed: true, detail: 1, view: window }));
};
function wrap(P) {
  const launch = async (type) => {
    const fx = type.name() === 'firefox', b = await type.launch(fx ? { headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } } : {}), nc = b.newContext.bind(b); let first = true;
    b.newContext = async (o = {}) => {
      if (fx) { o = { ...o }; delete o.isMobile; } // (Firefox emulates no phone: only its window and its touch)
      const c = await nc(o), np = c.newPage.bind(c), touch = !!o.hasTouch; if (first) { first = false; console.log(`in ${type.name()} ${b.version()} on ${process.platform}`); }
      c.newPage = async () => {
        const p = await np(), on = p.on.bind(p), go = p.goto.bind(p), ev = p.evaluate.bind(p), wf = p.waitForFunction.bind(p);
        p.goto = (url, x) => { const m = /^file:\/\/([^?#]*\.html)(.*)$/.exec(url); if (!m) return go(url, x); const f = decodeURI(m[1]), k = path.join(TMP, touch ? 't' : 'm', path.basename(f)); fs.mkdirSync(path.dirname(k), { recursive: true }); if (!fs.existsSync(k)) fs.writeFileSync(k, swap(fs.readFileSync(f, 'utf8'), touch)); return go('file://' + k + m[2], x); };
        p.on = (k, fn) => on(k, k === 'console' ? (m) => { if (!/Not allowed to load local resource|too many active WebGL contexts|context already lost|WebGL context was lost/.test(m.text())) fn(m); } : fn); // (the manifest beside a page opened from a file; the renderers that tests build one after the other)
        await p.addInitScript(() => { if (!navigator.vibrate) navigator.vibrate = () => true; // (WebKit has no vibration: the tests listen in on it)
          // Playwright's WebKit has touch events without constructors: plain ones, for the tests that make their own fingers
          try { new Touch({ identifier: 0, target: document }); } catch (e) { window.Touch = function (o) { Object.assign(this, { clientX: 0, clientY: 0 }, o); }; window.TouchEvent = class extends Event { constructor(k, l = {}) { super(k, l); for (const n of ['touches', 'targetTouches', 'changedTouches']) Object.defineProperty(this, n, { value: l[n] || [] }); } }; } });
        const turn = (fn) => { const s = String(fn), t = swap(s, touch); return typeof fn === 'function' && t !== s ? new Function('return (' + t + '\n)')() : fn; };
        p.evaluate = (fn, a) => ev(turn(fn), a); p.waitForFunction = (fn, a, x) => wf(turn(fn), a, x); return p;
      };
      const cdp = c.newCDPSession.bind(c);
      c.newCDPSession = async (p) => { const ev = (fn, a) => p.evaluate(fn, a); if (type.name() === 'chromium' && !process.env.ENGINE) return cdp(p); return { async send(what, a) { if (what === 'Input.dispatchTouchEvent') return ev(FINGERS, { type: a.type, pts: a.touchPoints || [] });
        if (what === 'Input.dispatchMouseEvent') { const due = a.timestamp ? a.timestamp * 1000 - Date.now() : 0; if (due > 0) await new Promise((f) => setTimeout(f, due)); return Promise.all([p.mouse.move(a.x, a.y), a.type === 'mousePressed' ? p.mouse.down() : a.type === 'mouseReleased' ? p.mouse.up() : null]); } /* (sent at its time and in order; nobody waits until a busy page has taken it) */ if (what !== 'Emulation.setSafeAreaInsetsOverride') throw new Error('not in WebKit: ' + what); await p.addInitScript(put, a.insets); await p.evaluate(put, a.insets).catch(() => {}); }, async detach() {} }; };
      return c;
    };
    return b;
  };
  return Object.assign(Object.create(P), { chromium: { launch: () => launch(P[process.env.ENGINE || 'webkit']) } });
}
const load = Module._load; let done = null;
Module._load = function (name, ...r) { const m = load.call(this, name, ...r); return name === 'playwright' ? (done = done || wrap(m)) : m; };
