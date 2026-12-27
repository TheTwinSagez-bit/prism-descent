// The way a player takes, in an emulator with Chrome: the card at the end of the menu, the page with the steps, the download, the
// questions of Chrome and of Android, the installed app, and (on a system built for development) the progress sent over from the
// browser. node tests/android/install.js <apk> [address of the game]   Without an address this checkout is served from this machine.
// Every window is photographed, and its texts are printed: the steps on the page have to use the same words.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { APP, adb, sh, quiet, sleep, until, Page, tap, key, nodes, texts, find, press, front, api, shot, check, done } = require('./device');
const APK = process.argv[2] || 'app/PrismDescent.apk', LIVE = process.argv[3] || '', ROOT = path.join(__dirname, '..', '..'), SITE = LIVE || 'http://127.0.0.1:8080/prism-descent/', CH = 'com.android.chrome';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', apk: 'application/vnd.android.package-archive' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = p === '/app/PrismDescent.apk' ? path.resolve(APK) : path.join(ROOT, path.normalize(p));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'content-length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r);
});
const dev = sh('getprop ro.build.type').trim() !== 'user', show = (name) => { shot(name); const t = texts(); console.log(`     [${front()}] ` + t.join(' | ').slice(0, 900)); return t; };
const say = (cond, text) => (cond ? '' : text); let page;

(async () => {
  await new Promise((r) => server.listen(8080, r)); if (!LIVE) adb('reverse', 'tcp:8080', 'tcp:8080'); quiet(() => adb('uninstall', APP));
  sh(`"echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"`); quiet(() => sh('am set-debug-app --persistent ' + CH)); quiet(() => sh(`pm grant ${CH} android.permission.POST_NOTIFICATIONS`));
  console.log(`Chrome ${(/versionName=(\S+)/.exec(sh('dumpsys package ' + CH)) || [])[1]}, Android API ${api()}, ${dev ? 'development' : 'user'} build`); sh('am force-stop ' + CH);

  await check('the card is the last thing on the menu', async () => {
    sh(`am start -W -a android.intent.action.VIEW -d '${SITE}?online=local' ${CH}`); page = await Page.of('chrome', (t) => t.type === 'page' && t.url.startsWith(SITE), 60000); if (!(await page.until(() => typeof Main !== 'undefined' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), 90000))) return 'no menu: ' + (await page.ev(() => document.body.innerText.slice(0, 300)));
    await page.ev(() => { const D = Save.data; D.settings.tutorialDone = true; D.progress.xp = 24500; D.wallet.shards = 909; D.records.classic = { best: 45210, dist: 5210, time: 131, speed: 60, date: Date.now(), seed: 'A' }; Save.write(); UI.show('menu'); const m = document.getElementById('menu'); m.scrollTop = 1e6; }); await sleep(1500); show('menu-end');
    const r = await page.ev(() => { const c = document.querySelector('.app-card'); if (!c) return 'no card: ' + navigator.userAgent; const b = c.getBoundingClientRect(); return [...document.querySelectorAll('#menu .btn, #menu a, #menu .card')].filter((e) => !c.contains(e) && e.getBoundingClientRect().bottom > b.bottom + 1 && e.offsetParent).map((e) => 'below it: ' + e.textContent).join('; ') || (b.bottom <= innerHeight + 1 && b.top >= 0 ? '' : `it is at ${b.top} to ${b.bottom} of ${innerHeight}`); }); return r;
  });
  await check('Get the app: the page with the steps', async () => { await press(/^Get the app$/); await sleep(800); show('the-steps'); return say((await page.ev(() => UI.current)) === 'android', 'the page did not open'); });
  await check('the download, with the warning of the browser', async () => {
    await press(/^Download the app$/); await sleep(2500); show('download-asks'); const n = await find(/^Download anyway$|^Keep$|^OK$|^Download$/i, 8000); if (n) { console.log(`     pressed "${n.text}"`); tap(...n.mid); await sleep(2500); show('downloaded'); } else console.log('     no question');
    const ok = await until(() => /PrismDescent.*\.apk/.test(quiet(() => sh('ls /sdcard/Download'))), 20000); return say(ok, 'the file is not in Downloads: ' + quiet(() => sh('ls /sdcard/Download')));
  });
  await check('open it, allow the browser to install, install', async () => {
    const out = []; let n = await find(/^Open$/i, 5000); if (n) tap(...n.mid); else { console.log('     no Open: by the list of downloads'); sh(`am start -a android.intent.action.VIEW_DOWNLOADS`); await sleep(2500); show('downloads'); await press(/PrismDescent/); } await sleep(3000); show('opened');
    n = await find(/^Settings$/, 4000); if (n) { tap(...n.mid); await sleep(2500); show('allow'); n = nodes().find((x) => /switch/i.test(x.cls) || /Allow from this source/i.test(x.text)); if (n) { tap(...n.mid); await sleep(1200); show('allowed'); } else out.push('no switch: ' + texts().join(' | ').slice(0, 300)); key('KEYCODE_BACK'); await sleep(2500); show('back-from-settings'); } else console.log('     not asked for it');
    n = await find(/^(Install|Update)$/, 8000); if (!n) return out.concat('no Install: ' + texts().join(' | ').slice(0, 400)); tap(...n.mid); await sleep(4000); show('installing');
    for (let i = 0; i < 3 && !quiet(() => sh('pm path ' + APP)); i++) { const m = await find(/^(Install anyway|Install without scanning|More details|Scan app|OK|Got it)$/i, 9000); if (!m) break; console.log(`     pressed "${m.text}"`); tap(...m.mid); await sleep(4000); show('play-protect-' + i); }
    const ok = await until(() => quiet(() => sh('pm path ' + APP)), 30000); show('installed'); if (!ok) out.push('it is not installed'); return out;
  });
  await check('the installed app opens', async () => { const n = await find(/^Open$/, 6000); if (n) tap(...n.mid); else sh(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`); await sleep(9000); const g = await find(/^Got it$/, 3000); if (g) { tap(...g.mid); await sleep(1500); } show('the-app'); return say(front().startsWith(APP), 'in front: ' + front()); });
  if (dev) await check('the browser sends the progress over', async () => {
    sh('am force-stop ' + APP); sh(`am start -W -n ${APP}/.MainActivity --es site ${SITE}`); let p = await Page.of('webview'); await p.until(() => typeof Main !== 'undefined' && UI.current === 'menu', 60000); const g = await find(/^Got it$/, 3000); if (g) tap(...g.mid); await sleep(500); const was = await p.ev(() => Save.data.wallet.shards); p.close();
    sh(`am start ${CH}/com.google.android.apps.chrome.Main`); await sleep(1500); page = await Page.of('chrome', (t) => t.type === 'page' && t.url.startsWith(SITE)); await page.ev(() => { if (UI.current !== 'android') UI.show('android'); document.querySelector('#app-bring').scrollIntoView({ block: 'center' }); }); await sleep(1200); show('send'); await press(/^Send my progress to the app$/); await sleep(2500); if (!front().startsWith(APP)) { show('chrome-asks'); const n = await find(/^(Continue|Open|Allow|OK)$/i, 4000); if (n) { console.log(`     pressed "${n.text}"`); tap(...n.mid); await sleep(2500); } }
    show('take-it-over'); if (!front().startsWith(APP)) return 'the app did not open: ' + front(); p = await Page.of('webview'); const t = await p.until(() => { const d = document.querySelector('.dialog'); return d && d.textContent; }, 8000); if (!/Level 45.*45,210.*909/.test(t || '')) return `it asks: ${t} (before: ${was})`; await p.ev(() => { [...document.querySelectorAll('.dialog .btn')].pop().click(); }); await sleep(900); shot('taken-over'); return say((await p.ev(() => Save.data.wallet.shards)) === 909, 'not taken over');
  });
  if (dev) await check('without the app the browser stays with the page, which says so', async () => { quiet(() => adb('uninstall', APP)); sh(`am start ${CH}/com.google.android.apps.chrome.Main`); await sleep(1500); page = await Page.of('chrome', (t) => t.type === 'page' && t.url.startsWith(SITE)); await page.ev(() => { if (UI.current !== 'android') UI.show('android'); document.querySelector('#app-bring').scrollIntoView({ block: 'center' }); }); await sleep(1200); await press(/^Send my progress to the app$/); await sleep(5000); show('no-app'); page = await Page.of('chrome', (t) => t.type === 'page' && t.url.startsWith(SITE)); const s = await page.until(() => typeof UI !== 'undefined' && UI.current === 'android' && /not on this phone yet/.test(document.body.textContent), 40000); return say(s, 'the page does not say it: ' + (await page.ev(() => location.href + ' ' + (typeof UI === 'undefined' ? '' : UI.current)))); });
  server.close(); done();
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
