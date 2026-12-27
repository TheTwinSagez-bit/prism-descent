// what the throw-away tests share: the page over http, the app started with it, the page of it
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { APP, adb, sh, quiet, sleep, Page, tap, native, find } = require('./device');
const ROOT = path.join(__dirname, '..', '..'), SITE = 'http://127.0.0.1:8080/prism-descent/', APK = process.argv[2] || 'app/PrismDescent.apk';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
const go = () => sh(`am start -W -n ${APP}/.MainActivity --es site ${SITE}`), pid = () => quiet(() => sh('pidof ' + APP)).trim();
const game = async (ms = 60000) => { const p = await Page.of('webview', (x) => x.type === 'page', ms); await p.until(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', ms); return p; };
const begin = async () => { await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); quiet(() => adb('root')); await sleep(2500); quiet(() => adb('wait-for-device')); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', APK); go(); const p = await game(); const g = await find(/^Got it$/, 6000, native); if (g) tap(...g.mid); await sleep(4000); return p; };
const own = () => quiet(() => sh('logcat -d -v time -s PrismDescent:*')).split('\n').filter((l) => /^\d/.test(l)).map((l) => '     # ' + l.trim().slice(0, 230)).join('\n');
module.exports = { SITE, go, pid, game, begin, own, server };
