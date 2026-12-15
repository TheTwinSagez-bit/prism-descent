// Usage: node tests/abbench.js <a.html url> <b.html url>   e.g. file:///path/old/index.html file:///path/new/index.html
// Interleaved A/B with each build in both page slots (cancels the slot bias seen in an A/A check).
const { chromium } = require('playwright');
const [A, B] = process.argv.slice(2);
async function session(first, second) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pages = [];
  for (const u of [first, second]) { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.goto(u); await p.waitForFunction(() => typeof Main !== 'undefined' && Main.state === 'menu', null, { timeout: 60000 }); pages.push(p); }
  const res = [[], []];
  for (let round = 0; round < 6; round++) for (const i of round % 2 ? [1, 0] : [0, 1]) {
    res[i].push(await pages[i].evaluate((seed) => {
      Save.data.settings.gfx.preset = 'medium'; Main.applySettings(); Save.data.settings.tutorialDone = true;
      Main.startRun('classic', { instant: true, seed: 'AB' + seed }); Main.autopilot = true; Main.run.invincible = true;
      for (let i = 0; i < 300; i++) Main.update(1 / 60);
      let u = 0; const N = 600;
      for (let i = 0; i < N; i++) { const t0 = performance.now(); Main.update(1 / 60); u += performance.now() - t0; }
      return u / N;
    }, round));
  }
  await b.close();
  return res;
}
(async () => {
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
  const r1 = await session(A, B), r2 = await session(B, A);
  const a = [...r1[0], ...r2[1]], b = [...r1[1], ...r2[0]];
  console.log(`A median ${med(a).toFixed(2)} ms (slot1 ${med(r1[0]).toFixed(2)}, slot2 ${med(r2[1]).toFixed(2)})`);
  console.log(`B median ${med(b).toFixed(2)} ms (slot2 ${med(r1[1]).toFixed(2)}, slot1 ${med(r2[0]).toFixed(2)})`);
  console.log(`B/A ${(med(b) / med(a)).toFixed(3)}`);
})();
