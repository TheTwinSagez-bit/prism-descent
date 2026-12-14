// Boots the built game in headless Chromium, checks for console errors, takes screenshots.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..', '.shots');
(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(OUT, 'menu.png') });
  const st = await p.evaluate(() => ({ state: Main.state, screen: UI.current, ok: Render.ok, errors: Log.errors }));
  console.log(JSON.stringify(st));
  await p.keyboard.press('Space');
  await p.waitForTimeout(400);
  await p.evaluate(() => { if (UI.current === 'tutorial') document.querySelector('.btn.primary').click(); });
  await p.waitForTimeout(2600);
  await p.keyboard.down('KeyA'); await p.waitForTimeout(500); await p.keyboard.up('KeyA');
  await p.screenshot({ path: path.join(OUT, 'play.png') });
  console.log(JSON.stringify(await p.evaluate(() => ({ state: Main.state, s: Main.run && Main.run.st.s, alive: Main.run && Main.run.st.alive, errors: Log.errors }))));
  console.log(errs.slice(0, 20).join('\n') || 'no console errors');
  await b.close();
})();
