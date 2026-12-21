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
      let made = 0; const mk = Render._createRenderer; if (mk) Render._createRenderer = function () { made++; return mk.apply(this, arguments); };
      const vs = (ms) => Math.ceil(ms / (1000 / 60) - 1e-9) * (1000 / 60); // shown at the next 60 Hz refresh
      const tierCost = [1, 1, 0.7, 0.5]; // assumed: lower tiers draw less
      const runCase = (interval, secs = 120) => {
        Main.resetAutoTier(); Main.applySettings(); const tier0 = Main.autoTier, made0 = made;
        Main.perfAcc = Main.perfN = Main.perfT = 0; Main.lastRender = Main.last = 0; Main.nextRender = null;
        let now = 0, full = 0, last = 0, slow = 0;
        while (now < secs * 1e3) { const d = interval(); now += d; if (Render.autoScale >= 0.99 && Main.autoTier === tier0) full += d; if (d > 17) slow += d; last = d; Main.loop(now); }
        return { tier0, tier: Main.autoTier, scale: +Render.autoScale.toFixed(2), fullShare: +(full / now).toFixed(2), slowShare: +(slow / now).toFixed(2), lastMs: +last.toFixed(1), contexts: made - made0 };
      };
      const px = () => { const g = Main.gfx || {}; return Math.pow((g.scale || 1) * Render.autoScale, 2); };
      return {
        hz30: runCase(() => 1000 / 30), hz40: runCase(() => 1000 / 40), hz45: runCase(() => 1000 / 45),
        // one stutter on a display-bound device must not pass for load (pass CW a-P3-1): six 100 ms frames after
        // 100 s, and four in the very first window
        stutter: (() => { let n = 0; return runCase(() => { n++; return n > 3000 && n <= 3006 ? 100 : 1000 / 30; }, 240); })(),
        // stutters in the first two windows running (pass CX a-P3-1)
        stutter2: (() => { let n = 0; return runCase(() => { n++; return (n > 20 && n <= 24) || (n > 95 && n <= 99) ? 100 : 1000 / 30; }, 240); })(),
        // load just past a refresh boundary: the climb back must not cross it every few seconds for good (pass CX a-P3-2)
        edge: runCase(() => vs(4 + 14 * Render.autoScale * Render.autoScale), 600),
        stutter0: (() => { let n = 0; return runCase(() => { n++; return n > 20 && n <= 24 ? 100 : 1000 / 30; }, 240); })(),
        // real load, shown at the display's refresh (pass CV a-F1): 4 ms of script and 24 ms of fill at full resolution
        vsync: runCase(() => vs(4 + 24 * px())),
        // heavy load that resolution alone cannot fix: lower tiers must be reached
        heavy: runCase(() => vs((6 + 70 * px()) * tierCost[Main.autoTier]), 240),
      };
    });
    console.log({ auto });
    for (const k of ['hz30', 'hz40', 'hz45']) assert(auto[k].tier === auto[k].tier0 && auto[k].fullShare >= 0.8 && auto[k].contexts === 0, `Automatic quality fell at a steady ${k}: ` + JSON.stringify(auto[k]));
    for (const k of ['stutter', 'stutter0', 'stutter2']) assert(auto[k].tier === auto[k].tier0 && auto[k].scale === 1 && auto[k].fullShare >= 0.85, `a stutter sent Automatic quality down the ladder (${k}): ` + JSON.stringify(auto[k]));
    assert(auto.edge.slowShare < 0.12 && auto.edge.tier === auto.edge.tier0, 'Automatic quality keeps crossing a refresh boundary: ' + JSON.stringify(auto.edge));
    assert(auto.vsync.lastMs < 17 && auto.vsync.scale < 0.95, 'Automatic quality must reach 60 fps under vsync-locked load: ' + JSON.stringify(auto.vsync));
    assert(auto.heavy.tier > auto.heavy.tier0 && auto.heavy.contexts <= 1, 'Automatic quality must drop features under heavy load, without rebuilding the context again and again: ' + JSON.stringify(auto.heavy));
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
