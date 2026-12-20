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
    for (const { hz, limit, frames, elapsed } of counts) {
      assert(Math.abs(frames - Math.min(hz, limit || hz) * 5) <= 1);
      assert(Math.abs(elapsed - 5) < 0.04);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
