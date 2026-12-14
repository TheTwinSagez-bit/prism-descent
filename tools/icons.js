// Renders the app icons (PNG) from the original SVG logo using the pre-installed Chromium.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const SVG = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${pad ? 0 : 14}" fill="#120c2c"/><g transform="${pad ? 'translate(9.6 9.6) scale(.7)' : ''}"><path d="M32 8 56 52H8z" fill="none" stroke="#f6f1ff" stroke-width="4" stroke-linejoin="round"/><path d="M30 30 58 40v6L31 36z" fill="#ff4fa0"/><path d="M31 36 58 46v5L32 42z" fill="#ffd34d"/><path d="M32 42 58 51v4L33 47z" fill="#36e2d0"/><circle cx="22" cy="45" r="6" fill="#ffd34d"/></g></svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [name, size, pad] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['maskable-512.png', 512, true]]) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${SVG(pad).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: path.join(__dirname, '..', 'icons', name), omitBackground: true });
  }
  require('fs').writeFileSync(path.join(__dirname, '..', 'icons', 'icon.svg'), SVG(false));
  await b.close();
  console.log('icons written');
})();
