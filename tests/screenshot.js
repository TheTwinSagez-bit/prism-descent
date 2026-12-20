// Exercise the actual PNG encoder and a simulated browser download refusal.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(fs.readFileSync(path.resolve(__dirname, '../dist/PrismDescent.html'), 'utf8'));
    await page.waitForFunction(() => Main.state === 'menu');
    await page.evaluate(() => {
      Main.startRun('classic', { skipTutorial: true, instant: true });
      Main.pause();
      Main.update(1 / 60);
      const capture = Render.screenshot, download = window.downloadDataURL;
      let attempts = 0;
      const count = () => Save.data.stats.screenshots || 0;
      const before = count();
      try {
        window.downloadDataURL = (name, url) => {
          if (!name.endsWith('.png') || !url.startsWith('data:image/png;base64,iVBOR')) throw Error('Invalid PNG');
          return ++attempts === 2;
        };
        for (const result of [null, 'data:,']) {
          Render.screenshot = () => result;
          Main.takeScreenshot();
        }
        Render.screenshot = capture;
        Main.takeScreenshot();
        if (attempts !== 1 || count() !== before) throw Error('Failed screenshot counted');
        Main.takeScreenshot();
        if (attempts !== 2 || count() !== before + 1) throw Error('Successful screenshot missed');
      } finally { Render.screenshot = capture; window.downloadDataURL = download; }
    });
    console.log('Screenshot checks passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
