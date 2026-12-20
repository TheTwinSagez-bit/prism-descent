const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    await page.setContent(fs.readFileSync(path.resolve(__dirname, '../dist/PrismDescent.html'), 'utf8'));
    await page.waitForFunction(() => Main.state === 'menu');
    await page.evaluate(() => {
      function verify() {
        const controls = document.querySelectorAll('label.f input[type=range]');
        if (!controls.length) throw Error('Missing sliders');
        for (const slider of controls) {
          if (slider.getAttribute('aria-valuetext') !== slider.closest('label').querySelector('.val').textContent)
            throw Error('Incorrect value for ' + slider.getAttribute('aria-label'));
        }
      }
      function change(slider, value) {
        slider.value = value;
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        verify();
      }
      for (const tab of ['controls', 'audio', 'access', 'graphics']) {
        UI.show('settings', { tab });
        verify();
      }
      const quality = document.querySelector('#gfx-preset');
      if (quality.getAttribute('aria-label') !== 'Quality preset') throw Error('Unnamed quality group');
      change(document.querySelector('[aria-label="Render distance"]'), 200);
      const pressed = quality.querySelectorAll('[aria-pressed=true]');
      if (pressed.length !== 1 || pressed[0].textContent !== 'Custom') throw Error('Stale quality preset');
      // every button group on these screens has a name (pass CT b-P4-11)
      for (const screen of ['achievements', 'boards', 'modes', 'settings']) {
        UI.show(screen);
        for (const g of document.querySelectorAll('.screen [role=group], #ui [role=group]'))
          if (!g.getAttribute('aria-label')) throw Error('Unnamed group on ' + screen + ': ' + g.textContent.slice(0, 40));
      }
      UI.show('modes');
      verify();
      const max = document.querySelector('[aria-label="Maximum speed"]');
      change(max, 10);
      const start = [...document.querySelectorAll('[aria-label="Starting speed"]')].pop();
      change(start, 70);
      if (max.value !== '70' || !max.getAttribute('aria-valuetext').includes('km/h')) throw Error('Linked speed sliders');
    });
    console.log('Settings and course accessibility checks passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
