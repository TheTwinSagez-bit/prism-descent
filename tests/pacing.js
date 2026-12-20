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
    for (const { hz, limit, frames, elapsed } of counts) {
      assert(Math.abs(frames - Math.min(hz, limit || hz) * 5) <= 1);
      assert(Math.abs(elapsed - 5) < 0.04);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
