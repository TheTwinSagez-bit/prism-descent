// Run with node tests/audio.js. Set CHROMIUM to use a system browser.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage();
    await page.setContent(fs.readFileSync(path.resolve(__dirname, '../dist/PrismDescent.html'), 'utf8'));
    await page.waitForFunction(() => Main.state === 'menu');
    await page.evaluate(() => {
      Main.startRun('classic', { skipTutorial: true, instant: true });
      if (!Sound.ok) throw Error('Audio unavailable');
      const rowAt = Track.rowAt;
      try {
        Track.rowAt = () => ({ tubes: [[-2, 2, 5, 0]] });
        const run = { st: { s: 10, x: 0, h: 1 }, combo: 8 };
        Sound.update(60, true, true, run);
        if (!Sound._insideTube(run.st) || Music.chain !== 1) throw Error('Tunnel / combo');
        // Exercise all four offbeats of every chord with the combo layer active.
        const step = Music.step;
        try {
          for (Music.step = 0; Music.step < Music.prog.length * 16; Music.step++) {
            Music._note(Sound.ctx.currentTime + 30 + Music.step / 8);
          }
        } finally { Music.step = step; }
        run.st.h = 6;
        if (Sound._insideTube(run.st)) throw Error('Roof');
        run.st.h = 1;
        run.st.x = 3;
        if (Sound._insideTube(run.st)) throw Error('Outside wall');
      } finally { Track.rowAt = rowAt; }
      Main.pause();
      Sound.apply({ ...Sound.cfg, musicOn: true, music: 0.8 });
    });
    await page.waitForFunction(() => !Music.chain && Math.abs(Sound.bus.music.gain.value - 0.16) < 0.01);
    await page.evaluate(() => {
      Main.quitToMenu();
      Sound.apply({ ...Sound.cfg, musicOn: true, music: 0.8 });
    });
    await page.waitForFunction(() => Math.abs(Sound.bus.music.gain.value - 0.4) < 0.01);
    await page.evaluate(() => Sound.apply({ ...Sound.cfg, musicOn: false }));
    await page.waitForFunction(() => Sound.bus.music.gain.value < 0.01);
    console.log('Audio transitions passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
