// Compare direct bloom with the previous full-size intermediate on the same frozen scene.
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
    console.log(await page.evaluate(() => {
      const g = Render.gfx;
      Object.assign(g, { bloom: true, motionBlur: false, reducedMotion: false });
      Render._render();
      const P = Render._post, gl = Render.renderer.getContext();
      const read = () => {
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const pixels = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      };
      const direct = read();
      if (P.quad.material !== P.comp || !P.fresh) throw Error('Unexpected copy or stale history');
      Render._pass(P.comp, P.out);
      P.copy.uniforms.t.value = P.out.texture;
      Render._pass(P.copy, null);
      const reference = read();
      let peak = 0, maxDelta = 0;
      for (let i = 0; i < direct.length; i++) {
        if (i % 4 !== 3) peak = Math.max(peak, direct[i]);
        maxDelta = Math.max(maxDelta, Math.abs(direct[i] - reference[i]));
      }
      if (!peak || maxDelta > 1) throw Error(JSON.stringify({ peak, maxDelta }));
      g.motionBlur = true;
      for (const [reduced, expected] of [[false, 0], [false, 0.42], [true, 0], [false, 0]]) {
        g.reducedMotion = reduced;
        Render._render();
        if (P.comp.uniforms.mb.value !== expected) throw Error('Incorrect history after motion change');
      }
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error');
      return { pixels: direct.length / 4, peak, maxDelta };
    }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
