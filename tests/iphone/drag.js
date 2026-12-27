// where does a finger get lost when the canvas is replaced? node -r ./tests/iphone/webkit.js tests/iphone/drag.js <index.html>…
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const first = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); await first.goto('file://' + path.resolve(process.argv[2])); await first.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu');
  for (const f of process.argv.slice(2)) for (let k = 0; k < 3; k++) {
    const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: k !== 1, hasTouch: true }), p = await m.newPage(); await p.goto('file://' + path.resolve(f)); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu' && document.getElementById('loading').classList.contains('done'));
    await p.evaluate(() => { window.__ev = []; const t0 = performance.now(), say = (x) => __ev.push(Math.round(performance.now() - t0) + ' ' + x); window.__say = say; for (const t of ['blur', 'focus']) window.addEventListener(t, () => say('window ' + t), true); const ct = Input.clearTouch; Input.clearTouch = function () { say('clearTouch ' + (new Error().stack || '').split('\n').slice(1, 5).map((l) => l.trim().slice(0, 60)).join(' < ')); return ct.apply(this, arguments); }; for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) document.addEventListener(t, (e) => say(t + ' on ' + (e.target.id || e.target.className || e.target.tagName) + ' ' + Main.state + ' pts ' + Input.touch.pts.size), true); });
    const cdp = await m.newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) }), look = (what) => p.evaluate((w) => { const e = document.elementFromPoint(195, 500); __say(`${w}: aim ${Input.touchAim()}, ${Main.state}, pts ${Input.touch.pts.size}, at the finger ${e && (e.id || e.className || e.tagName)}, focus ${document.hasFocus()}, screen ${UI.current}`); }, what);
    await p.evaluate(() => { Save.data.settings.tutorialDone = true; Main.autoPause = () => { __say('autoPause'); }; Main.startRun('classic', { instant: true }); Main.run.invincible = true; }); await look('started');
    await touch('touchStart', [[195, 500]]); await look('down'); await touch('touchMove', [[235, 500]]); await look('moved');
    await p.evaluate(() => { const old = Render.canvas; Render._createRenderer(!Render.aa); __say('made'); Main.rebindCanvas(); __say('bound ' + (old !== Render.canvas) + ' ' + old.isConnected); }); await look('replaced');
    await touch('touchMove', [[155, 500]]); await look('moved again'); await touch('touchEnd', []); await look('up');
    console.log(`== ${f} ${k}\n   ` + (await p.evaluate(() => __ev)).join('\n   ')); await m.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
