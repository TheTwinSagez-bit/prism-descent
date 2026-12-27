// Is what an older WebKit shows really black, or only the picture that is taken of it? A series of pictures after the start and in a run, each measured in a page of its own.
//   node tests/iphone/series.js <folder for pictures> <index.html> [<another.html> …]
'use strict';
const PW = require('playwright'), fs = require('fs'), path = require('path'), OUT = path.resolve(process.argv[2]), E = process.env.ENGINE || 'webkit'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await PW[E].launch(E === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {}); console.log('engine: ' + E + ' ' + b.version() + ', Playwright ' + require('playwright/package.json').version);
  const eye = await (await b.newContext()).newPage(); await eye.setContent('<canvas width=39 height=65></canvas>');
  // the middle of the picture (without the display at the top and the bottom): how many of its points are black, how bright it is
  const see = (jpg) => eye.evaluate(async (u) => { const i = new Image(); i.src = u; await new Promise((r) => { i.onload = r; }); const g = document.querySelector('canvas').getContext('2d'); g.drawImage(i, 0, 0, 39, 65); const d = g.getImageData(4, 14, 31, 38).data; let dark = 0, sum = 0; for (let k = 0; k < d.length; k += 4) { const v = d[k] + d[k + 1] + d[k + 2]; if (v < 20) dark++; sum += v / 3; } return [Math.round(100 * dark / (d.length / 4)), Math.round(sum / (d.length / 4))]; }, 'data:image/jpeg;base64,' + jpg.toString('base64'));
  for (const file of process.argv.slice(3)) {
    const c = await b.newContext({ viewport: { width: 390, height: 651 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), p = await c.newPage(), name = path.basename(file, '.html'); await p.goto('file://' + path.resolve(file)); let t0 = Date.now();
    for (let i = 0; i < 90; i++) { if (await p.evaluate(() => typeof Main !== 'undefined' && UI.current === 'menu').catch(() => false)) break; await p.waitForTimeout(100); }
    console.log(name + ': menu after ' + (Date.now() - t0) + ' ms'); t0 = Date.now();
    for (let i = 0; i < 14; i++) { const s = await p.evaluate(() => { const l = document.getElementById('loading'), s = getComputedStyle(l); return [l.className, +(+s.opacity).toFixed(2), s.visibility, Main.fps && Math.round(Main.fps)].join(' '); }); const at = Date.now() - t0, j = await p.screenshot({ type: 'jpeg', quality: 40 }), v = await see(j); console.log(`  start ${at}..${Date.now() - t0} ms: #loading ${s} | black ${v[0]} %, brightness ${v[1]}`); if (i === 13) fs.writeFileSync(path.join(OUT, name + '-menu.jpg'), j); await p.waitForTimeout(150); }
    const go = (how) => p.evaluate((how) => { UI.show('menu'); Save.data.settings.tutorialDone = true; Main.canOffer = () => false; Main.autoPause = () => {}; Main.startRun('classic', { instant: true, seed: 'BLUEFOX7' }); Main.run.invincible = true; Main.autopilot = true; window.__n = 0; if (!Render.__old) { Render.__old = Render._render; Render._render = function () { window.__n++; return Render.__old.apply(this, arguments); }; } }, how);
    for (const round of [1, 2]) { await go(round); t0 = Date.now(); const all = []; for (let i = 0; i < 16; i++) { await p.waitForTimeout(280); const j = await p.screenshot({ type: 'jpeg', quality: 40 }), v = await see(j), s = await p.evaluate(() => [window.__n, Math.round(Main.run.dist), Render.canvas.width + 'x' + Render.canvas.height, Math.round(Main.fps)].join('/')); all.push(`${Date.now() - t0} ms: black ${v[0]} %, ${v[1]} (${s})`); if ([5, 15].includes(i)) fs.writeFileSync(path.join(OUT, `${name}-run${round}-${i}.jpg`), j); } console.log(`  run ${round}: ` + all.join(' | ')); }
    await c.close();
  }
  await b.close();
})().catch((e) => { console.error('stopped: ' + (e && e.stack || e)); process.exit(1); });
