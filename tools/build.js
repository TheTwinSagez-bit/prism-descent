#!/usr/bin/env node
// Prism Descent build: inlines vendor/three.min.js, src/style.css and src/*.js (in ORDER)
// into one self-contained HTML file. Output: index.html (GitHub Pages) and
// dist/PrismDescent.html (standalone download, works from file:// and offline).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const ORDER = [
  'util.js', 'themes.js', 'cosmetics.js', 'save.js', 'audio.js', 'track.js', 'biomes.js', 'physics.js',
  'render.js', 'modes.js', 'progression.js', 'race.js', 'online.js', 'ads.js', 'input.js', 'ui.js', 'studio.js', 'app.js', 'main.js',
];
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const SCRIPT_END = '<' + '/script';
// What a link to the game looks like in a message (Messages, WhatsApp, Discord …): its picture (tools/preview.js) has to be a full address. There is
// no og:url on purpose: some services put that address in the place of the link that was sent, and its course would be lost.
const SITE = 'https://thetwinsagez-bit.github.io/prism-descent/';
const PREVIEW = '<meta property="og:type" content="website"><meta property="og:site_name" content="Prism Descent"><meta property="og:title" content="Prism Descent">' +
  '<meta property="og:description" content="Roll down an endless neon course and race the ghost of your best run, or a friend\'s. Free, right in the browser, no account needed.">' +
  `<meta property="og:image" content="${SITE}icons/preview.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` +
  '<meta property="og:image:alt" content="Prism Descent: a glowing sphere jumps along a neon track, a city at dusk behind it"><meta name="twitter:card" content="summary_large_image">';

// race/index.html: where a friend's challenge link leads (src/race.js). A page of about 1 KB with a preview of its own: Messages reads the tags
// of a page of up to 1 MB (Apple's figure; the game has 1.4 MB) and runs no scripts for it. It goes on to the game at once, with the whole link,
// and leaves no entry in the history
// (without anything behind the # it says so: the link was cut short on the way, and the game tells the player)
const GO_ON = "location.replace('../' + location.search + (/race(=|%3D)./i.test(location.hash) ? location.hash : '#race='));";
const RACE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Race my ghost</title>
${PREVIEW.replace(/(og:title" content=")[^"]*/, '$1Race my ghost').replace(/(og:description" content=")[^"]*/, '$1Same course, same start. Plays in your browser: no download, no account.')}
<meta name="theme-color" content="#120c2c">
<style>html { background: #120c2c; color: #fff; font: 18px system-ui, sans-serif; } a { color: inherit; }</style>
<script>${GO_ON}</script>
</head>
<body><noscript><p><a href="../">Prism Descent</a> needs JavaScript.</p></noscript></body>
</html>
`;

// Browsers from before 2023 cannot mix colours (an iPhone that stays on iOS 15, an Android web view that is not updated). They take such a rule
// for none, and panels and buttons stood on the course without a ground (up to 2.3.1). So a second rule follows each of them, for these browsers
// alone: with the colour that has the larger share, and a grey in the place of a thin tint.
const NO_MIX = '@supports not (color: color-mix(in srgb, red, blue))';
function wholeColours(css) {
  const split = (s) => { const out = ['']; let deep = 0; for (const c of s) { if (c === '(') deep++; if (c === ')') deep--; if (c === ',' && !deep) out.push(''); else out[out.length - 1] += c; } return out.map((x) => x.trim()); };
  const plain = (v) => { for (let i; (i = v.indexOf('color-mix(')) >= 0;) {
    let e = i + 10, deep = 1; while (deep) { if (v[e] === '(') deep++; if (v[e] === ')') deep--; e++; }
    const [, a, b] = split(v.slice(i + 10, e - 1)), m = /^(.*?)\s+(?:([\d.]+)%|calc\(.*\))$/.exec(a); if (!m) throw new Error('wholeColours: no share in ' + a);
    const share = m[2] ? +m[2] : 100, second = b.replace(/\s+[\d.]+%$/, '');
    v = v.slice(0, i) + (share >= (second === 'transparent' ? 40 : 50) ? m[1] : second !== 'transparent' ? second : '#888888' + Math.round(Math.min(100, share * 2) * 2.55).toString(16).padStart(2, '0')) + v.slice(e);
  } return v; };
  return css.replace(/([^{}]*)\{([^{}]*color-mix\([^{}]*)\}/g, (rule, sel, body) => `${rule} ${NO_MIX} { ${sel.replace(/\/\*[\s\S]*?\*\//g, '').trim()} { ${body.replace(/\/\*[\s\S]*?\*\//g, '').split(';').filter((d) => d.includes('color-mix(')).map((d) => plain(d).trim()).join('; ')}; } }`);
}

// `inset` is younger than some browsers that can play (Chrome 87, Safari 14.1): there every screen was as narrow as its longest word. Its four sides, which all know
const foursides = (css) => css.replace(/([\s{;])inset:\s*([^;}]+)/g, (m, before, v) => { const [t, r = t, b = t, l = r] = v.trim().match(/(?:[^\s()]|\([^()]*\))+/g); return `${before}top: ${t}; right: ${r}; bottom: ${b}; left: ${l}`; });

function edition(family = false) {
  const version = /const VERSION\s*=\s*'([^']+)'/.exec(read('src/util.js'))[1];
  const title = family ? 'Prism Descent – Offline version' : 'Prism Descent';
  const appName = family ? 'Prism Offline' : 'Prism Descent';
  const three = read('vendor/three.min.js');
  if (three.toLowerCase().includes(SCRIPT_END)) throw new Error('three.min.js contains a script end tag');
  const parts = [`<script>const SIM_REV = '${require('./simrev').simRev()}'; // the game logic's revision, sent with Daily runs (tools/simrev.js)</script>`];
  ORDER.forEach((f, i) => {
    let code = read('src/' + f);
    // Offline builds contain neither a live backend nor an ad SDK hook, even for ?online=local.
    if (family && f === 'online.js') code = 'const Online = { init() {}, enabled: () => false, submit() {} };';
    if (family && f === 'ads.js') code = 'const Ads = { update() {}, prepareReward() {}, enabled: () => false, canReward: () => false };';
    if (family && f === 'race.js') code = 'const Race = { take: () => null, can: () => false, last: () => null, other: () => false, done() {}, tidy() {}, wipe() {} };'; // (no challenges there)
    if (family && f === 'app.js') code = 'const App = { inside: 0, offer: () => false, start() {}, ready() {}, tick() {}, awake: () => false, receive() {} };';
    if (family && f === 'save.js') {
      // Keep the original storage key so existing offline players retain progress after the rename.
      const namespaced = code.replace("const SAVE_KEY = 'prism-descent-save'", "const SAVE_KEY = 'prism-family-save'");
      if (code === namespaced) throw Error('Check the offline save namespace');
      code = namespaced;
    }
    if (code.toLowerCase().includes(SCRIPT_END)) throw new Error(`src/${f} contains a literal script end tag; split the string`);
    const pct = Math.round(30 + 70 * (i + 1) / ORDER.length);
    parts.push(`<script>/* ${f} */\n${code}\n;PD_LOAD(${pct},${JSON.stringify(f)});</script>`);
  });
  const license = read('vendor/THREE-LICENSE');
  if (license.includes('*/')) throw Error('Invalid three.js licence comment');
  const shell = read('src/shell.html');
  const css = foursides(wholeColours(read('src/style.css')));
  const make = (standalone) => shell
    .split('{{VERSION}}').join(version)
    .replace('{{CSS}}', () => css)
    .replace('{{FAMILY}}', String(family)).split('{{PARTS}}').join(ORDER.length + 1) // (three.js is one, too)
    .replace('{{TITLE}}', title)
    .replace('{{POLICY}}', family ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">` : '')
    .replace('{{STANDALONE}}', standalone ? 'true' : 'false')
    .replace('{{HEADLINKS}}', standalone ? '' : '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/icon-192.png">' +
      // iPhone / iPad home-screen app: full screen, dark translucent status bar (the layout already pads the safe areas)
      '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">' +
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="' + appName + '">' + (family ? '' : PREVIEW))
    .replace('{{THREE}}', () => `<script>/* three.js r149 (MIT)\n${license}*/\n${three}\n;PD_LOAD(30,'three.js');</script>`)
    .replace('{{SCRIPTS}}', () => parts.join('\n'));
  return { make, version, title, appName };
}
function build() {
  const { make, version } = edition();
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'index.html'), make(false));
  fs.mkdirSync(path.join(ROOT, 'race'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'race/index.html'), RACE);
  fs.writeFileSync(path.join(ROOT, 'dist/PrismDescent.html'), make(true));
  // keep the service worker cache name in step with the version
  const swPath = path.join(ROOT, 'sw.js');
  if (fs.existsSync(swPath)) {
    const sw = read('sw.js').replace(/const CACHE = '[^']*'/, `const CACHE = 'prism-descent-${version}'`);
    fs.writeFileSync(swPath, sw);
  }
  const kb = (fs.statSync(path.join(ROOT, 'index.html')).size / 1024).toFixed(0);
  require('./build-server').buildServer(); // the leaderboard Edge Functions' copy of the game logic (phase 4)
  console.log(`built Prism Descent v${version}: index.html + dist/PrismDescent.html (${kb} KB)`);
}
if (require.main === module) build();
module.exports = { build, edition, ORDER };
