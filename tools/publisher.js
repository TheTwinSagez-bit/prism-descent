// Static, first-party offline version. Server rendering here keeps guides readable without JS.
'use strict';
const fs = require('fs');
const path = require('path');
const { edition } = require('./build');
const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const escape = str => str.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const pages = [
  ['first-run', 'Your first 500 metres', 'Steer through a bend, time a jump and practise a clean landing with touch, keyboard or gamepad.', 'corner', 'An open left turn with striped pillars on the outside edge'],
  ['scoring', 'How combos work', 'Try a Classic scoring calculator, see which moves reset your timer and learn when to spend shards.', 'hurdle', 'A violet track with a striped block on the left'],
  ['routes', 'Tunnels, rooftops and ghosts', 'Learn the upper route, compare two lines on the same seed and race your best run.', 'bridge', 'A narrow cyan track above the skyline'],
  ['studio', 'Design a readable theme', 'Make your own colours stand out at speed, from the track edges to the glow of the trail.', 'vapor', 'A gold trail and cyan track grid against a violet sky'],
  ['about', 'About Prism Descent', 'An original downhill arcade game by TheTwinSagez, built around speed, colour and choosing your route.'],
  ['support', 'Help and contact', 'Move a save, fix a stutter, play offline or get help with the game.'],
  ['privacy', 'Privacy and families', 'Where your progress lives, how to remove it and what to know before sharing a link.'],
  ['terms', 'Terms and credits', 'Playing, sharing, fair play, in-game shards and software licences.'],
];
const online = `<h2>The online version</h2>
<p>The online version has optional accounts and public leaderboards. If you’re under 13, use the <a href="play/">offline version</a> and skip sign-in. The two versions save progress separately.</p>
<p>The online version uses Supabase for accounts, public leaderboards and score checks. Reading a board sends a request even as a guest. Username accounts use a password, and older accounts may use email sign-in. Your initial username can appear publicly. Use a nickname without personal details. Other players can see your display name, score, distance and run time.</p>
<p>The browser stores session information and may queue runs, including guest runs, to submit when signed in. The service receives run inputs, course, mode, version and score information to verify results and keep records. It uses hashed network addresses to limit sign-up attempts. The service and host may retain security logs. See <a href="https://supabase.com/privacy">Supabase privacy information</a>.</p>
<p>A challenge link carries one run: its course, path, score, time, day and revives, whether it was ranked, and your display name if you are signed in. It goes only to the people you send it to. The last challenge you opened stays in your browser for about a week, with your best run on it. The game also keeps short codes there to recognise the links you sent.</p>
<p>The Android app shows the online version and keeps the same information on your phone. Your progress is also part of the phone’s own backup where that is switched on. To remove it from the phone, clear the app’s storage in Android’s settings, or uninstall the app without keeping its data.</p>
<p>To delete your online account and scores, sign in to the online version and choose Settings → Online → Delete online account. Your local progress stays on your device. Signing out or clearing browser data leaves your online account in place.</p>`;

function fill(source, fields) {
  return source.replace(/\{\{([A-Z]+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(fields, key)) throw Error('Unknown page field ' + key);
    return fields[key];
  });
}
function publisher(out, { base = '', github = false, publisherId = '', contact = '' } = {}) {
  if (publisherId && (github || !base || !/^ca-pub-\d{16}$/.test(publisherId) || /^ca-pub-(\d)\1+$/.test(publisherId))) throw Error('Expected a real AdSense ca-pub- ID on a dedicated domain');
  if (contact && !/^[a-z\d._+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(contact)) throw Error('Enter a valid public support email');
  if (base) {
    const url = new URL(base);
    if (url.protocol !== 'https:' || base !== url.origin + (github ? '/prism-descent/' : '/') || url.port || (!github && /\.github\.io$/.test(url.hostname)))
      throw Error('Use the HTTPS origin of your commercial domain with a trailing slash');
  }
  const guide = github ? base + 'guide/' : base;
  const { make, version, title, appName } = edition(true);
  function write(file, data) {
    const dest = path.join(out, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
  function copy(src, file) { write(file, fs.readFileSync(path.join(ROOT, src))); }
  // A distinct cache prefix prevents either edition's upgrade from deleting the other.
  write('play/index.html', make(false));
  write('play/dist/PrismDescent.html', make(true));
  write('play/sw.js', read('sw.js').replaceAll('prism-descent-', 'prism-family-'));
  const manifest = JSON.parse(read('manifest.webmanifest'));
  manifest.name = title;
  manifest.short_name = appName;
  write('play/manifest.webmanifest', JSON.stringify(manifest, null, 2));
  for (const icon of manifest.icons) copy(icon.src, 'play/' + icon.src);
  const template = read('publisher/layout.html');
  const guides = pages.filter(page => page[3]);
  const paths = ['','play/'];
  const CONTACT = contact ? `<p>For account or privacy help, adults can email <a href="mailto:${contact}">${contact}</a>.</p>` : '';
  function render(file, title, description, body, image = 'skyline', type = 'website') {
    const tags = [];
    if (guide) tags.push(`<link rel="canonical" href="${guide + file}">`, `<meta property="og:url" content="${guide + file}">`, `<meta property="og:image" content="${guide}images/${image}.jpg">`, '<meta name="twitter:card" content="summary_large_image">');
    if (!file && publisherId) tags.push(`<meta name="google-adsense-account" content="${publisherId}">`);
    if (file === 'scoring.html') tags.push('<script src="calculator.js" defer></script>');
    write(file || 'index.html', fill(template, { TITLE: escape(title), DESCRIPTION: escape(description), VERSION: version, TYPE: type, META: tags.join('\n'), MAIN: body }));
  }
  copy('publisher/guide.css', 'guide.css');
  copy('publisher/calculator.js', 'calculator.js');
  copy('publisher/images/skyline.jpg', 'images/skyline.jpg');
  const cards = guides.map(([slug, title, desc, img]) =>
    `<a class="card" href="${slug}.html"><img width="1440" height="900" loading="lazy" alt="" src="images/${img}.jpg"><h3>${title}<span aria-hidden="true"></span></h3><p>${desc}</p></a>`).join('\n');
  render('', 'Prism Descent | Play the free downhill game', 'Play Prism Descent in your browser. Find a route through a neon skyline, race your ghost and learn how to build combos. Free offline version with local saves.', fill(read('publisher/home.html'), { CARDS: cards }));
  for (const [i, [slug, title, desc, img, alt]] of pages.entries()) {
    const file = slug + '.html';
    paths.push(file);
    if (img) copy('publisher/images/' + img + '.jpg', 'images/' + img + '.jpg');
    const next = guides[(i + 1) % guides.length];
    const content = fill(read('publisher/articles/' + file), {
      CONTACT, LICENSE: escape(read('vendor/THREE-LICENSE')), ONLINE: github ? online : '',
      HOST: github ? 'GitHub Pages hosts these files. See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>.' : 'Contact the publisher for questions about hosting or retention.',
    });
    const body = `<article><a class="eyebrow" href="./#guides">${img ? 'Player guide 0' + (i + 1) : 'Prism Descent'}</a>
<h1>${escape(title)}</h1><p class="lede">${escape(desc)}</p>
${img ? `<img src="images/${img}.jpg" width="1440" height="900" alt="${alt}">` : ''}
${content}
${img ? `<a class="next" href="${next[0]}.html">Next guide · ${next[1]} <span aria-hidden="true">→</span></a>` : ''}
</article>`;
    render(file, title + ' | Prism Descent', desc, body, img, img ? 'article' : 'website');
  }
  if (guide) write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paths.map(page => '<url><loc>' + guide + page + '</loc></url>').join('\n') + '\n</urlset>\n');
  if (!github) {
    write('robots.txt', 'User-agent: *\nAllow: /\n' + (guide ? 'Sitemap: ' + guide + 'sitemap.xml\n' : ''));
    if (publisherId) write('ads.txt', 'google.com, ' + publisherId.slice(3) + ', DIRECT, f08c47fec0942fa0\n');
  }
}
module.exports = { publisher };
if (require.main === module) {
  // Fresh outputs prevent an old ads.txt or publisher ID surviving a preview build.
  const dest = path.resolve(process.argv[2] || '_commercial');
  if (fs.existsSync(dest) && fs.readdirSync(dest).length) throw Error('Choose a new or empty output directory');
  publisher(dest, { base: process.env.PD_SITE_URL, publisherId: process.env.PD_ADSENSE_ID, contact: process.env.PD_CONTACT_EMAIL });
  console.log('Built offline version in ' + dest + (process.env.PD_ADSENSE_ID ? ' (verification only)' : ' (no AdSense ID)'));
}
