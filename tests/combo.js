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
        // Speed and pad feedback share the HUD with the combo. Check the rendered
        // fill without easing and verify that its track never changes width.
        const app = document.querySelector('#app'), reduced = app.classList.contains('reduced');
        app.classList.add('reduced');
        const width = H.vbar.parentElement.getBoundingClientRect().width;
        const { vs, boostT } = run.st;
        for (const [speed, expected, timer] of [[0, 0, 0], [0.5, 0.5, 1.2], [1.2, 1, 0.1], [0.005, 0.005, 0], [0, 0, -0.001]]) {
          run.st.vs = speed * run.P.vmax * 1.3;
          run.st.boostT = timer;
          UI.updateHud(run, 60);
          const style = getComputedStyle(H.vbar);
          if (style.transitionDuration !== '0s' || !width || Math.abs(H.vbar.getBoundingClientRect().width / width - expected) > 0.001) throw Error('Speed fill ' + speed);
          if ((style.backgroundImage !== 'none') !== (timer > 0)) throw Error('Boost cue');
          if (H.vbar.parentElement.getBoundingClientRect().width !== width) throw Error('Speed track resized');
        }
        Object.assign(run.st, { vs, boostT });
        app.classList.toggle('reduced', reduced);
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
