// Verify combo timing and placement on the standalone build.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const [width, height] of [[320, 568], [844, 390], [1280, 720]]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000 });
      await page.setContent(fs.readFileSync(path.resolve(__dirname, '../dist/PrismDescent.html'), 'utf8'));
      await page.waitForFunction(() => Main.state === 'menu');
      await page.evaluate(() => {
        Main.startRun('classic', { instant: true, skipTutorial: true });
        const run = Main.run, H = UI._hud;
        function check(fraction) {
          UI.updateHud(run, 60);
          const style = getComputedStyle(H.combo, '::after');
          if (!fraction) {
            if (H.combo.textContent || style.content !== 'none') throw Error('Inactive combo visible');
            return;
          }
          if (style.height !== '4px' || new DOMMatrix(style.transform).a !== fraction) throw Error('Incorrect time left');
          const a = H.combo.getBoundingClientRect(), b = H.speedo.getBoundingClientRect();
          if (!a.width || a.left < 0 || a.bottom > innerHeight || a.right > innerWidth || a.top < 0) throw Error('Offscreen');
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) throw Error('Speedometer overlap');
        }
        Scoring.bonus(run, 10); check(0);
        Scoring.bonus(run, 10); check(1);
        Scoring.tick(run, 2); check(0.5);
        Scoring.bonus(run, 10, 'Shard', true); check(0.5);
        Main.pause(); Main.update(1 / 60); check(0.5);
        Scoring.bonus(run, 10); check(1);
        Scoring.tick(run, 4); check(0);
      });
      await page.close();
      console.log('Combo HUD passed', width, height);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
