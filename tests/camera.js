// Measure the actual projected sphere on a straight with uneven display intervals.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 650 }, hasTouch: true });
    await page.setContent(fs.readFileSync(path.join(__dirname, '../dist/PrismDescent.html'), 'utf8'));
    await page.waitForFunction(() => Main.state === 'menu');
    const results = await page.evaluate(() => {
      Render._render = () => {}; // retain the camera and ball transforms, skip GPU drawing
      Input.touchAim = () => 235; // hold a finger 40 CSS pixels right of centre
      return [[16, 17, 16, 17, 18, 15], [8, 8, 9, 8], [16, 33, 17, 15, 17]].map(pattern => {
        Main.startRun('classic', { instant: true, skipTutorial: true, seed: 'camera-straight' });
        const y = [], v = new THREE.Vector3();
        for (let i = 0; Main.run.st.t < 1.65; i++) {
          Main.update(pattern[i % pattern.length] / 1000);
          Render.camera.updateMatrixWorld();
          if (Main.run.st.t > 0.85) y.push(v.copy(Render.S.group.position).project(Render.camera).y * 325);
        }
        if (Math.abs((v.x + 1) * 195 - 235) > 6) throw Error("Held touch drifted off target " + (v.x + 1) * 195);
        // Trigger a bump, then draw a second frame before the next physics tick.
        Render.gfx.shake = true;
        Render.gfx.reducedMotion = false;
        Render.shake = 0.3;
        Main.acc = 0;
        Main.update(SIM_DT);
        const first = Render.camera.position.clone();
        const offset = () => Render.camera.position.y - (Render.camPos[1] - Render.origin[1]);
        if (!(offset() > 0 && offset() < 0.03)) throw Error('Unexpected bump amplitude');
        Main.update(SIM_DT / 4);
        if (first.distanceTo(Render.camera.position) > 1e-7) throw Error('Impact moved between ticks');
        Render.gfx.reducedMotion = true;
        Main.update(SIM_DT);
        if (Math.abs(offset()) > 1e-7) throw Error('Reduced motion still shakes');
        Render.gfx.reducedMotion = false;
        for (let j = 0; j < 9; j++) Main.update(1 / 60);
        if (Render.shake || Math.abs(offset()) > 1e-7) throw Error('Bump did not settle');
        Main.quitToMenu();
        return Math.max(...y.slice(1).map((n, i) => Math.abs(n - y[i])));
      });
    });
    console.log('Peak vertical movement per frame (CSS px)', results);
    assert(results.every(d => d >= 0 && d < 0.5));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
