// The layout suite in the iPhone simulator's Safari, unchanged:  ONLY='^390x844$' node -r ./tests/iphone/shim.js tests/layout.js
// It stands in for Playwright. A phone has one size: whatever size a check asks for, it gets the phone's own (upright), so
// only checks for about that size say anything, and the turned ones repeat the upright ones. The safe areas are the phone's.
// TURN=1 holds the simulator sideways (then ask for ^844x390$). With FRAMES=1 the game stands in a frame of the size asked for instead: any size, held sideways too, without safe areas.
'use strict';
const Module = require('module'), fs = require('fs'), { start, pick, simulator, sleep } = require('./driver');
async function launch() {
  const D = await start();
  if (process.env.OPEN) { const { spawn } = require('child_process'); D.openUrl = async (u) => { spawn(process.env.OPEN, [u], { stdio: 'ignore', shell: true }); }; } // (to try this code out without a Mac)
  else { const dev = pick(process.env.DEVICE, process.env.IOS); if (!dev) throw new Error('no such simulator: ' + process.env.DEVICE); await simulator(D, dev); }
  let size = null;
  class Page {
    constructor(ctx) { this.ctx = ctx; this.on_ = {}; const v = process.env.FRAMES && ctx.o.viewport; this.P = D.page([], true, v ? [v.width, v.height] : null); this.seen = 0; this.keyboard = { press: async () => { throw new Error('no keyboard here'); } }; }
    on(e, f) { (this.on_[e] = this.on_[e] || []).push(f); return this; } context() { return this.ctx; }
    async addInitScript(fn, arg) { this.P.init.push(typeof fn === 'function' ? `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)});` : fn.content || fn); }
    async goto(url) { const q = /\.html(.*)$/.exec(url); await this.P.open(q ? q[1] : ''); if (process.env.TURN && !size && D.turned && !(await D.turned(this.P))) throw new Error('the simulator cannot be held sideways'); if (!size) { size = await this.P.evaluate(() => [innerWidth, innerHeight, devicePixelRatio, navigator.userAgent]); console.log('the page is ' + size.slice(0, 3).join(' × ') + ' | ' + size[3]); } }
    async evaluate(fn, arg) { try { const v = await this.P.evaluate(fn, arg); return v; } finally { if (this.on_.pageerror) { const e = await this.P.evaluate(() => __errs.splice(0)).catch(() => []); for (const x of e || []) for (const f of this.on_.pageerror) f(new Error(x)); } } }
    async waitForFunction(fn, arg, o = {}) { return this.P.until(fn, arg === null ? undefined : arg, o.timeout || 30000); }
    waitForTimeout(ms) { return sleep(ms); }
    async setViewportSize(v) { await this.P.size(v.width, v.height); /* (without FRAMES a phone has the size it has) */ }
    async screenshot(o = {}) { const f = o.path || require('path').join(require('os').tmpdir(), 'shot.png'); if (D.picture) await D.picture(f); return fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0); }
    async close() {}
  }
  const newContext = async (o = {}) => { const init = [], ctx = { o, async newPage() { const p = new Page(ctx); for (const s of init) await p.addInitScript(...s); return p; }, async addInitScript(...s) { init.push(s); }, async newCDPSession() { return { async send() {}, async detach() {} }; }, async close() {} }; return ctx; };
  return { version: () => (D.sim ? `${D.sim.name}, iOS ${D.sim.ios}` : 'a browser'), newContext, async newPage(o) { return (await newContext(o)).newPage(); }, async close() { await D.close(); } };
}
const fake = { chromium: { launch }, webkit: { launch }, devices: {} }, load = Module._load;
Module._load = function (name, ...r) { return name === 'playwright' ? fake : load.call(this, name, ...r); };
