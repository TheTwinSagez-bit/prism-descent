// Exercise the real HUD and loop with deterministic timestamps, independent of GPU speed.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await page.setContent(fs.readFileSync(path.join(__dirname, '../dist/PrismDescent.html'), 'utf8'));
    await page.waitForFunction(() => Main.state === 'menu');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'LayoutCount').value;
    await page.evaluate(() => {
      Main.startRun('classic', { instant: true, skipTutorial: true });
      window.requestAnimationFrame = () => 0;
      window._measure = Main.measure;
      Main.update = Main.measure = () => {};
      Main.run.dist = 1100;
      Main.run.time = 11;
      UI.updateHud(Main.run, 60);
    });
    const before = await layouts();
    const counts = await page.evaluate(() => {
      for (let i = 1; i <= 120; i++) {
        Main.run.dist = 1100 + i;
        UI.updateHud(Main.run, 60);
      }
      return [[144, 60], [120, 60], [90, 30], [60, 0], [60, 120]].map(([hz, limit]) => {
        Main.gfx.fpsLimit = limit;
        Main.lastRender = Main.last = 0;
        Main.nextRender = null;
        Main.frameNo = 0;
        let elapsed = 0;
        Main.update = dt => { elapsed += dt; };
        for (let i = 1; i <= hz * 5; i++) Main.loop(1000 * i / hz);
        return { hz, limit, frames: Main.frameNo, elapsed };
      });
    });
    const passes = (await layouts()) - before;
    console.log({ passes, counts });
    assert(passes < 10, 'Frequent synchronous layout during steady HUD updates');
    // whole-millisecond and jittered timestamps (pass CT a-F1): a cap equal to the refresh rate must not drop frames
    const rough = await page.evaluate(() => [[60, 60, 0], [120, 120, 0], [144, 60, 0], [59.94, 60, 1]].map(([hz, limit, jit]) => {
      Main.gfx.fpsLimit = limit; Main.lastRender = Main.last = 0; Main.nextRender = null; Main.frameNo = 0;
      let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (let i = 1; i <= hz * 10; i++) Main.loop(Math.floor(1000 * i / hz + (jit ? (rnd() - 0.5) * 2 : 0)));
      return { hz, limit, jit, frames: Main.frameNo };
    }));
    console.log({ rough });
    for (const { hz, limit, frames } of rough) assert(Math.abs(frames - Math.min(hz, limit) * 10) <= 6, `dropped frames at ${hz} Hz capped at ${limit}: ${frames}`);
    // Automatic quality judges load, not cadence (pass CU a-P2-1): zero-cost frames held at 30 or 40 per second keep
    // the starting quality; frames whose cost falls with the resolution still step down
    const auto = await page.evaluate(() => {
      Main.measure = window._measure; Main.update = () => {};
      const G = Save.data.settings.gfx; G.preset = 'auto'; G.fpsLimit = 0; Main.state = 'playing';
      const runCase = (interval) => {
        Main.resetAutoTier(); Main.applySettings(); const tier0 = Main.autoTier;
        Main.perfAcc = Main.perfN = Main.perfT = 0; Main.lastRender = Main.last = 0; Main.nextRender = null;
        let now = 0, minScale = 1;
        for (let i = 0; i < 120 * 60 && now < 120e3; i++) { now += interval(); Main.loop(now); minScale = Math.min(minScale, Render.autoScale); }
        return { tier0, tier: Main.autoTier, scale: +Render.autoScale.toFixed(2), minScale: +minScale.toFixed(2) };
      };
      return {
        hz30: runCase(() => 1000 / 30), hz40: runCase(() => 1000 / 40), hz45: runCase(() => 1000 / 45),
        load: runCase(() => 30 * Render.autoScale * Render.autoScale), // 33 fps at full resolution, 60+ at 0.75
      };
    });
    console.log({ auto });
    for (const k of ['hz30', 'hz40', 'hz45']) assert(auto[k].tier === auto[k].tier0 && auto[k].scale >= 0.99, `Automatic quality fell at a steady ${k}: ` + JSON.stringify(auto[k]));
    assert(auto.load.scale < 0.9 && auto.load.tier === auto.load.tier0, 'Automatic quality must still step down under real load: ' + JSON.stringify(auto.load));
    // the trail covers the same stretch of time at any frame rate (pass CU a-P4-3): a sphere moving 30 units a second
    const trail = await page.evaluate(() => [30, 60, 144].map((hz) => {
      Render.resetTrail(); const R = Render.R, st = { vs: 30 };
      for (let i = 1; i <= hz * 3; i++) Render._updTrail(st, 0, 0, -30 * i / hz, 1, 0, 0, 1 / hz, true);
      return { hz, n: R.n, length: +Math.abs(R.pts[(R.n - 1) * 3 + 2] - R.pts[2]).toFixed(2) };
    }));
    console.log({ trail });
    for (const t of trail) assert(Math.abs(t.length - trail[1].length) <= trail[1].length * 0.08, 'trail length depends on frame rate: ' + JSON.stringify(trail));
    for (const { hz, limit, frames, elapsed } of counts) {
      assert(Math.abs(frames - Math.min(hz, limit || hz) * 5) <= 1);
      assert(Math.abs(elapsed - 5) < 0.04);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
