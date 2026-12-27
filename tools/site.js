// Assembles the GitHub Pages site into _site/ (used by .github/workflows/deploy.yml and tests/deploy.js).
// Usage: node tools/site.js [outDir]
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const FILES = ['index.html', 'manifest.webmanifest', 'sw.js', 'dist/PrismDescent.html', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/icon.svg', 'icons/preview.jpg', 'race/index.html', 'app/PrismDescent.apk'];

fs.rmSync(OUT, { recursive: true, force: true });
for (const f of FILES) {
  const src = path.join(ROOT, f);
  if (!fs.existsSync(src)) { console.error('missing ' + f); process.exit(1); }
  fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
  fs.copyFileSync(src, path.join(OUT, f));
}
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
require('./publisher').publisher(path.join(OUT, 'guide'), { github: true, base: 'https://thetwinsagez-bit.github.io/prism-descent/' });
// every asset the service worker pre-caches must exist in the site
const sw = fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8');
const assets = JSON.parse(sw.match(/const ASSETS = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
for (const a of assets) { const p = path.join(OUT, a === './' ? 'index.html' : a); if (!fs.existsSync(p)) { console.error('service worker asset missing from site: ' + a); process.exit(1); } }
console.log(`site assembled in ${path.relative(ROOT, OUT) || OUT}: ${FILES.length} game files plus guides and offline version`);
module.exports = { FILES };
