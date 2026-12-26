// Runs a suite written for Chromium in Playwright's WebKit:  node -r ./tests/iphone/webkit.js tests/layout.js
// What WebKit cannot emulate is put into the text of the page and of the checks: a phone's safe areas (env() becomes a value
// the check sets) and, for pages with touch, a phone's answers to (pointer: coarse) and the like. ENGINE=chromium tries it out.
'use strict';
const Module = require('module'), fs = require('fs'), os = require('os'), path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-webkit-')); process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const touched = (t) => t.replaceAll('(any-pointer: fine)', '(max-width: 1px)').replaceAll('(hover: none)', '(min-width: 1px)').replaceAll('(pointer: coarse)', '(min-width: 1px)').replaceAll('(pointer: fine)', '(max-width: 1px)');
const swap = (t, touch) => (touch ? touched(t) : t).replace(/env\(safe-area-inset-(top|right|bottom|left)(,[^)]*)?\)/g, 'var(--test-inset-$1, 0px)');
const put = (i) => { const go = () => { if (!document.documentElement) return false; for (const k of ['top', 'right', 'bottom', 'left']) document.documentElement.style.setProperty('--test-inset-' + k, (i[k] || 0) + 'px'); return true; }; if (!go()) new MutationObserver((m, o) => { if (go()) o.disconnect(); }).observe(document, { childList: true }); };
function wrap(P) {
  const launch = async (type) => {
    const b = await type.launch(), nc = b.newContext.bind(b); let first = true;
    b.newContext = async (o = {}) => {
      const c = await nc(o), np = c.newPage.bind(c), touch = !!o.hasTouch; if (first) { first = false; console.log(`in ${type.name()} ${b.version()} on ${process.platform}`); }
      c.newPage = async () => {
        const p = await np(), go = p.goto.bind(p), ev = p.evaluate.bind(p), wf = p.waitForFunction.bind(p);
        p.goto = (url, x) => { const m = /^file:\/\/([^?#]*\.html)(.*)$/.exec(url); if (!m) return go(url, x); const f = decodeURI(m[1]), k = path.join(TMP, (touch ? 't-' : 'm-') + path.basename(f)); if (!fs.existsSync(k)) fs.writeFileSync(k, swap(fs.readFileSync(f, 'utf8'), touch)); return go('file://' + k + m[2], x); };
        const turn = (fn) => { const s = String(fn), t = swap(s, touch); return typeof fn === 'function' && t !== s ? new Function('return (' + t + '\n)')() : fn; };
        p.evaluate = (fn, a) => ev(turn(fn), a); p.waitForFunction = (fn, a, x) => wf(turn(fn), a, x); return p;
      };
      const cdp = c.newCDPSession.bind(c);
      c.newCDPSession = async (p) => { if (type.name() === 'chromium' && !process.env.ENGINE) return cdp(p); return { async send(what, a) { if (what !== 'Emulation.setSafeAreaInsetsOverride') throw new Error('not in WebKit: ' + what); await p.addInitScript(put, a.insets); await p.evaluate(put, a.insets).catch(() => {}); }, async detach() {} }; };
      return c;
    };
    return b;
  };
  return Object.assign(Object.create(P), { chromium: { launch: () => launch(P[process.env.ENGINE || 'webkit']) } });
}
const load = Module._load; let done = null;
Module._load = function (name, ...r) { const m = load.call(this, name, ...r); return name === 'playwright' ? (done = done || wrap(m)) : m; };
