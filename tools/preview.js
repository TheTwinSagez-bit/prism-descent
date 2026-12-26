// The picture that goes with a link to the game where it is sent to (icons/preview.jpg, 1200 × 630), made of the game itself:
// node tools/preview.js  (needs Playwright, as the tests do). To be run again when the look of the game changes.
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || path.join(ROOT, 'icons', 'preview.jpg');
const SEED = 'PREVIEW-3', AT = 6.683; // a jump over the course, with two shards ahead and the city behind it
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  try {
    await page.goto('file://' + path.join(ROOT, 'index.html'));
    await page.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', null, { timeout: 90000 });
    const url = await page.evaluate(async ([seed, at]) => {
      Main.autoPause = () => {}; Main.loop = () => {}; Main.canOffer = () => false; UI.toast = () => {}; Save.data.settings.tutorialDone = true;
      Object.assign(Save.data.settings.gfx, GFX_PRESETS.high, { preset: 'high' }); Main.applySettings(); Main.setTheme(PRESETS[0], false);
      const draw = Render._render; Render._render = () => {}; Main.startRun('classic', { instant: true, seed }); Main.run.invincible = true; Main.autopilot = 'roof';
      while (Main.run.st.t < at - 1e-6 && Main.state === 'playing') Main.update(1 / 60); Render._render = draw;
      const w = 1200, h = 630, X = 72, c = Main.colors, cv = Render.moment(Main.run, w, h), g = cv.getContext('2d'), dark = g.createLinearGradient(0, 0, w * 0.62, 0);
      for (const [p, a] of [[0, 'ee'], [0.5, 'c8'], [0.78, '70'], [1, '00']]) dark.addColorStop(p, Color.norm(c.panel, '#0c0a1a') + a); g.fillStyle = dark; g.fillRect(0, 0, w, h);
      const logo = new Image(), svg = LOGO_SVG.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/width="64" height="64"/, 'width="132" height="132"').replace(/currentColor/g, c.text).replace(/var\(--accent\)/g, c.menuAccent).replace(/var\(--hud\)/g, c.hudAccent).replace(/var\(--speedo\)/g, c.speedo).replace(/var\(--score\)/g, c.score);
      await new Promise((f, r) => { logo.onload = f; logo.onerror = r; logo.src = 'data:image/svg+xml,' + encodeURIComponent(svg); }); g.drawImage(logo, X - 14, 64, 132, 132);
      const line = (t, y, weight, px, color) => { g.font = `${weight} ${px}px system-ui, sans-serif`; g.fillStyle = color; g.fillText(t, X, y); };
      line('Prism', 312, 800, 118, c.text); line('Descent', 420, 800, 118, c.menuAccent); line('Roll. Jump. Beat the ghost.', 508, 600, 40, c.text); line('Free, right in the browser', 560, 500, 30, c.text);
      return cv.toDataURL('image/jpeg', 0.88);
    }, [SEED, AT]);
    fs.writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64')); console.log(`${path.relative(ROOT, OUT)}: ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
