// Baseline / comparison captures for the refinement directive: a seeded Classic run driven by the autopilot
// (invincible), screenshots at fixed distances, at phone portrait (390x844, DPR 2) and desktop (1280x720),
// plus the median JS cost of Main.update (which includes Render.frame) per frame on the Medium preset.
// usage: node shots.js <index.html> <outdir>
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const [FILE, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const DIST = [0, 600, 2000, 5000];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const res = {};
  for (const [tag, vp, extra] of [['phone', { width: 390, height: 844 }, { deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['desk', { width: 1280, height: 720 }, {}]]) {
    const ctx = await b.newContext({ viewport: vp, ...extra });
    const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error' || (/shader|WebGL: /i.test(m.text()) && !/ReadPixels/.test(m.text()))) console.error('[page]', m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.error('[pageerror]', e.message));
    await p.goto('file://' + path.resolve(FILE));
    await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 60000 });
    await p.evaluate(() => { Save.data.settings.tutorialDone = true; Save.data.settings.gfx.preset = 'medium'; Main.applySettings(); Main.autoPause = () => {}; /* a function: blur and visibility handlers call it (pass CK a-P4) */
      Main.startRun('classic', { instant: true, seed: 'BASELINE-1' }); Main.autopilot = true; Main.run.invincible = true; });
    res[tag] = {};
    for (const d of DIST) {
      await p.evaluate((d) => { let n = 0; while (Main.run.st.s < d && n++ < 200000) { if (Main.state === 'paused') Main.resume(); Main.update(1 / 60); } }, d);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: path.join(OUT, `${tag}-${d}m.png`) });
      res[tag][d] = await p.evaluate(() => { const t = []; for (let i = 0; i < 120; i++) { const a = performance.now(); Main.update(1 / 60); t.push(performance.now() - a); } t.sort((x, y) => x - y);
        const gl = Render.renderer.getContext(), px = new Uint8Array(4), g = []; for (let i = 0; i < 60; i++) { const a = performance.now(); Main.update(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); g.push(performance.now() - a); } g.sort((x, y) => x - y);
        const inf = Render.renderer.info.render;
        return { syncMs50: +g[30].toFixed(1), calls: inf.calls, tris: inf.triangles, speedKmh: Math.round(Main.run.st.vs * KMH), ms50: +t[60].toFixed(2), ms90: +t[108].toFixed(2), biome: typeof Biomes !== 'undefined' ? Biomes.cur.idx : null, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null }; });
    }
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res));
})();
