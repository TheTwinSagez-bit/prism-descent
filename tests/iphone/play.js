// The game in the iPhone simulator, in Safari as a visitor opens it: how long it takes, what the page is told about the phone, a run
// up to its results, with pictures of the whole screen, Safari's own bars included. (What fingers do: fingers.js)
//   DEVICE="iPhone 17e" node tests/iphone/play.js
'use strict';
const path = require('path'), { start, devices, pick, simulator, sleep, ROOT } = require('./driver');
const OUT = path.join(ROOT, 'tests', 'out', 'iphone'); require('fs').mkdirSync(OUT, { recursive: true }); let good = 0, bad = 0, seen = 0;
const say = (k, name, v) => console.log(`${k} ${name}${v === undefined ? '' : ': ' + (typeof v === 'string' ? v : JSON.stringify(v))}`);
const step = async (name, fn) => { const t = Date.now(); try { const v = await fn(); if (v === false) { bad++; say('FAIL', name); } else if (v && v.bad) { bad++; say('FAIL', name, v.bad); } else { good++; say('ok  ', name, v === undefined || v === true ? `${Date.now() - t} ms` : v); } return v; } catch (e) { bad++; say('FAIL', name, String(e.message).slice(0, 500)); } };

(async () => {
  const L = devices(); console.log('simulators: ' + L.map((d) => `${d.name} (${d.ios})`).join(', '));
  const D = await start(), dev = pick(process.env.DEVICE || 'iPhone 17e', process.env.IOS) || pick('iPhone 16e') || L[0]; await simulator(D, dev);
  const pic = async (n) => { if (await D.picture(path.join(OUT, String(++seen).padStart(2, '0') + '-' + n + '.png'))) return n; };
  const ready = "typeof Main !== 'undefined' && Main.booted && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done')";

  // ---- Safari as it is ----
  const P = D.page([], true); let t0 = Date.now();
  await step('opened in Safari', async () => { try { await P.open(); } catch (e) { await pic('not-opened'); throw e; } await P.until(ready, undefined, 240000); return `menu ${Date.now() - t0} ms after the tap on the link, ${await P.evaluate(() => Math.round(performance.now()))} ms after the page began`; });
  await sleep(1500);
  const look = () => P.evaluate(() => { const h = (v) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;height:' + v; document.body.append(d); const r = d.getBoundingClientRect().height; d.remove(); return Math.round(r * 10) / 10; }, q = (m) => matchMedia(m).matches;
    const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(p); const s = getComputedStyle(p), safe = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' '); p.remove();
    const c = document.createElement('canvas').getContext('2d'), w = (f, t) => { c.font = f; return Math.round(c.measureText(t).width * 10) / 10; }, own = getComputedStyle(document.body).fontFamily, g = Render.renderer && Render.renderer.getContext(), x = g && g.getExtension('WEBGL_debug_renderer_info'), a = document.getElementById('app').getBoundingClientRect();
    return { inner: [innerWidth, innerHeight], outer: [outerWidth, outerHeight], screen: [screen.width, screen.height], visual: [visualViewport.width, visualViewport.height, visualViewport.offsetTop, visualViewport.scale].map((v) => Math.round(v * 10) / 10), dpr: devicePixelRatio, app: [a.top, a.left, a.width, a.height].map(Math.round), vh: { vh: h('100vh'), dvh: h('100dvh'), svh: h('100svh'), lvh: h('100lvh') }, safe, scroll: [scrollX, scrollY],
      touchOnly: UI.touchOnly(), coarse: q('(pointer: coarse)'), hoverNone: q('(hover: none)'), anyFine: q('(any-pointer: fine)'), reduced: q('(prefers-reduced-motion: reduce)'), ua: navigator.userAgent, share: !!navigator.share, shareFiles: !!(navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(4)], 'a.png', { type: 'image/png' })] })), vibrate: !!navigator.vibrate, fullscreen: !!(Element.prototype.requestFullscreen || Element.prototype.webkitRequestFullscreen), audio: Sound && Sound.ctx ? Sound.ctx.state : 'none yet',
      gl: Render.ok && g ? [g.getParameter(g.VERSION), x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)] : 'none', font: own.slice(0, 60), sample: w('600 16px ' + own, 'Online leaderboards · verified'), avenir: w('600 16px "Avenir Next", serif', 'Online leaderboards · verified'), digits: w('800 100px ' + own, '0123456789') / 1000,
      has: ['container-type: inline-size', 'color: color-mix(in srgb, red 50%, blue)', 'text-wrap: balance', 'selector(:has(a))', 'backdrop-filter: blur(2px)'].map((v) => [v.split(':')[0], CSS.supports(v.startsWith('selector') ? v : v)].join('=')), quality: Save.data.settings.gfx.preset, px: Render.renderer ? Render.renderer.getPixelRatio() : 0 }; });
  await step('what the page sees', look);
  await step('frames a second in the menu (a simulator without a graphics card says nothing about a phone)', () => P.evaluate(() => new Promise((f) => { let n = 0; const t = performance.now(); (function g() { n++; if (performance.now() - t > 2000) f(Math.round(n / 2)); else requestAnimationFrame(g); })(); })));
  await P.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => {}; });
  const still = (on) => P.evaluate((v) => { if (v) { window.__loop = window.__loop || Main.loop; Main.loop = () => {}; } else if (window.__loop) { Main.loop = window.__loop; requestAnimationFrame(Main.loop); } }, on); /* (without a graphics card the drawing takes the whole machine, and no picture gets done) */
  await step('a run in Safari', async () => { await P.evaluate(() => { UI.show('menu'); Main.startRun('classic', { instant: true, seed: 'IPHONE' }); Main.autopilot = true; Main.run.invincible = true; }); await sleep(6000); await still(true); await sleep(300); await pic('safari-run'); await still(false); const r = await P.evaluate(() => [Main.state, Math.round(Main.run.dist), Math.round(Main.run.time * 10) / 10]); await P.evaluate(() => { Main.pause(); }); await sleep(500); await pic('safari-pause'); return r; });
  await step('results in Safari', async () => { await P.evaluate(() => { Main.resume(); Main.state = 'playing'; UI.show(null); Main.endRun('crash'); }); await P.until("UI.current === 'results'"); await sleep(900); await still(true); await sleep(300); return pic('safari-results'); });
  await step('the picture of the results card', async () => { const u = await P.evaluate(() => { let got = null; const was = UI.give; UI.give = (n, url) => { got = url; }; try { UI.shareCard(Main.run, Main.lastSummary); } finally { UI.give = was; } return got; }, undefined, 90000); if (!u) return false; require('fs').writeFileSync(path.join(OUT, 'card.png'), Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')); return `${Math.round(u.length * 0.75 / 1024)} KB`; });
  await step('no error in the page', async () => { const e = await P.evaluate(() => __errs); return e.length ? { bad: e } : true; });

  await D.close(); console.log(`iphone: ${good} ok, ${bad} failed (${dev.name}, iOS ${dev.ios}, simulator)`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('stopped: ' + (e && e.stack || e)); process.exit(1); });
