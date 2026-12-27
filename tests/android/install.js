// The way a player takes, in an emulator with Chrome: the card at the end of the menu, the page with the steps, the download, the
// questions of Chrome and of Android, the installed app, and (on a system built for development) the progress sent over from the
// browser. node tests/android/install.js <apk> [address of the game]   Without an address this checkout is served from this machine.
// Every window is photographed, and its texts are printed: the steps on the page have to use the same words.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { APP, adb, sh, quiet, sleep, until, Page, tap, key, nodes, native, texts, find, press, front, api, shot, check, done } = require('./device');
const APK = process.argv[2] || 'app/PrismDescent.apk', LIVE = process.argv[3] || '', ROOT = path.join(__dirname, '..', '..'), SITE = LIVE || 'http://127.0.0.1:8080/prism-descent/', CH = 'com.android.chrome';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', apk: 'application/vnd.android.package-archive' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = p === '/app/PrismDescent.apk' ? path.resolve(APK) : path.join(ROOT, path.normalize(p));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'content-length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r);
});
// (Every window: a picture, and its own texts, without those of the page.) A page that moves is never at rest, and the system waits up to ten
// seconds for that before it tells what is on the screen: the game stands still while nothing is asked of it
const dev = sh('getprop ro.build.type').trim() !== 'user', show = (name) => { shot(name); console.log(`     [${front()}] ` + texts(native()).join(' | ').slice(0, 900)); };
const still = () => page.ev(() => { Main.loop = () => {}; });
// a finger on something of the page: where the page is on the screen, and where that is on the page
// (the browser tells of its page only some time after it was asked for the first time)
const touch = async (sel) => { const w = await until(() => nodes().filter((n) => /WebView$/.test(n.cls)).sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]))[0], 25000, 1500); if (!w) throw new Error('no page on the screen'); const p = await page.at(sel); if (!p) throw new Error('not on the page: ' + sel); tap(w.box[0] + p[0], w.box[1] + p[1]); await sleep(900); };
const say = (cond, text) => (cond ? '' : text); let page, steps = ''; const pressed = [];

(async () => {
  await new Promise((r) => server.listen(8080, r)); if (!LIVE) adb('reverse', 'tcp:8080', 'tcp:8080'); quiet(() => adb('uninstall', APP));
  sh("echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"); quiet(() => sh('am set-debug-app --persistent ' + CH)); quiet(() => sh(`pm grant ${CH} android.permission.POST_NOTIFICATIONS`));
  console.log(`Chrome ${(/versionName=(\S+)/.exec(sh('dumpsys package ' + CH)) || [])[1]}, Android API ${api()}, ${dev ? 'development' : 'user'} build`); sh('am force-stop ' + CH);
  const chrome = async () => { page = await Page.of('chrome', (t) => t.type === 'page' && t.url.startsWith(SITE), 60000); return page; };
  // the second way to the file, as the page says it: the browser's menu, Downloads
  const byList = async () => { await press(/^(Customize and control Google Chrome|More options)/, 8000, native); await sleep(800); show('browser-menu'); await press(/^Downloads$/, 8000, native); await sleep(1500); show('downloads'); await press(/^PrismDescent.*apk/, 8000, native); await sleep(3000); };
  const again = async () => { sh(`am start ${CH}/com.google.android.apps.chrome.Main`); await sleep(1500); await chrome(); await page.ev(() => { if (UI.current !== 'android') UI.show('android'); document.querySelector('#app-bring').scrollIntoView({ block: 'center' }); }); await still(); await sleep(1200); };

  await check('the card is the last thing on the menu', async () => {
    sh(`am start -W -a android.intent.action.VIEW -d '${SITE}${LIVE ? '' : '?online=local'}' ${CH}`); await chrome(); if (!(await page.until(() => typeof Main !== 'undefined' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done'), 90000))) return 'no menu: ' + (await page.ev(() => document.body.innerText.slice(0, 300)));
    await page.ev(() => { UI.touchOnly = () => true; /* (the emulator has a mouse and keys, a phone has not) */ const D = Save.data; D.settings.tutorialDone = true; D.progress.xp = 24500; D.wallet.shards = 909; D.records.classic = { best: 45210, dist: 5210, time: 131, speed: 60, date: Date.now(), seed: 'A' }; Save.write(); UI.show('menu'); const m = document.getElementById('menu'); m.scrollTop = 1e6; }); await sleep(1500); await still(); await sleep(500); show('menu-end');
    const r = await page.ev(() => { const c = document.querySelector('.app-card'); if (!c) return 'no card: ' + navigator.userAgent; const b = c.getBoundingClientRect(); return [...document.querySelectorAll('#menu .btn, #menu a, #menu .card')].filter((e) => !c.contains(e) && e.getBoundingClientRect().bottom > b.bottom + 1 && e.offsetParent).map((e) => 'below it: ' + e.textContent).join('; ') || (b.bottom <= innerHeight + 1 && b.top >= 0 ? '' : `it is at ${b.top} to ${b.bottom} of ${innerHeight}`); }); return r;
  });
  await check('Get the app: the page with the steps', async () => { await press(/^Get the app$/); await sleep(800); show('the-steps'); steps = await page.ev(() => [...document.querySelectorAll('.steps b')].map((b) => b.textContent).join('|')); return say((await page.ev(() => UI.current)) === 'android', 'the page did not open'); });
  await check('the download with the warning of the browser; its Open leads to the installer', async () => {
    // (the question, or the message with Open already: that stays for some seconds only)
    await press(/^Download the app$/); let o = await find(/^(Download anyway|Keep|OK|Download|Open)$/i, 20000, native); show('download-asks'); if (o && !/^Open$/i.test(o.text)) { console.log(`     pressed "${o.text}"`); pressed.push(o.text); tap(...o.mid); o = await find(/^Open$/i, 12000, native); show('downloaded'); } else console.log('     no question'); const ok = await until(() => /PrismDescent.*\.apk/.test(quiet(() => sh('ls /sdcard/Download'))), 20000); if (!ok) return 'the file is not in Downloads: ' + quiet(() => sh('ls /sdcard/Download'));
    if (o) tap(...o.mid); await sleep(3000); if (o && !front().startsWith(CH)) { show('opened'); return ''; }
    console.log('     Open was not there in time: by the browser\'s list of downloads'); await byList(); show('opened'); return say(!front().startsWith(CH), 'the file does not open: ' + front());
  });
  await check('allow the browser to install apps, then install', async () => {
    const out = []; let n = await find(/^(Settings|Only this time)$/, 5000, native); if (n) pressed.push(n.text); if (n && /Only/.test(n.text)) { tap(...n.mid); await sleep(2500); show('allowed-once'); } else if (n) { tap(...n.mid); await sleep(2500); show('allow'); n = (await until(() => native().find((x) => /switch/i.test(x.cls)), 8000)) || (await find(/Allow from this source/i, 3000)); if (n) { tap(...n.mid); await sleep(1500); show('allowed'); } else out.push('no switch: ' + texts().join(' | ').slice(0, 300)); if (!(await find(/^(Install|Update)$/, 2500, native))) { key('KEYCODE_BACK'); await sleep(2500); } show('back-from-settings'); } else console.log('     not asked for it');
    n = await find(/^(Install|Update)$/, 10000, native); if (!n) return out.concat('no Install: ' + texts().join(' | ').slice(0, 400)); tap(...n.mid); await sleep(3000); show('installing');
    // Play Protect has not seen the app before. Its large button gives up; the way on is behind "More details": on newer phones the last
    // line of a text there, not a button of its own (tried from the bottom of the text upwards)
    let line = 0;
    for (let i = 0; i < 9 && !quiet(() => sh('pm path ' + APP)); i++) {
      const list = (await until(() => { const l = native(); return l.some((x) => /Play Protect|Install anyway|More details|Scan app/i.test(x.text + x.desc)) && l; }, i ? 8000 : 20000)) || []; if (!list.length) break; const pick = (re) => list.find((x) => re.test(x.text) || re.test(x.desc));
      const w = list.find((x) => /\s(Install anyway|Install without scanning)$/i.test(x.text)), m = pick(/^Install anyway$/i) || pick(/^Install without scanning$/i) || (w && line < 5 && { text: /(\S+ (anyway|without scanning))$/i.exec(w.text)[1], mid: [w.box[0] + 90, w.box[3] - 16 - 18 * line++] }) || pick(/^More details/i) || pick(/^(Scan app|OK|Got it)$/i); if (!m) { show('play-protect-' + i); break; } console.log(`     pressed "${m.text || m.desc}" at ${m.mid.map(Math.round)}` + (m === w || !w ? '' : ' of the text in ' + w.box)); pressed.push(m.text || m.desc); tap(...m.mid); await sleep(3000); show('play-protect-' + i);
    }
    const ok = await until(() => quiet(() => sh('pm path ' + APP)), 30000); await sleep(1500); show('installed'); if (!ok) out.push('it is not installed'); return out;
  });
  await check('the installed app opens', async () => { if (!quiet(() => sh('pm path ' + APP))) return 'it is not there'; const n = await find(/^Open$/, 6000, native); if (n) tap(...n.mid); else { console.log('     no Open'); sh(`am start -W -n ${APP}/.MainActivity`); } await sleep(9000); const g = await find(/^Got it$/, 4000, native); if (g) { tap(...g.mid); await sleep(1500); } show('the-app'); return say(front().startsWith(APP), 'in front: ' + front()); });
  await check('later the file is in the browser\'s menu under Downloads', async () => { sh(`am start ${CH}/com.google.android.apps.chrome.Main`); await sleep(2000); await byList(); show('opened-again'); const f = front(); for (let i = 0; i < 4 && !/ChromeTabbedActivity|chrome\.Main/.test(front()); i++) { key('KEYCODE_BACK'); await sleep(1200); } return [say(/packageinstaller/.test(f), 'the file does not open: ' + f), say(steps.split('|').includes('Downloads'), 'the page does not name it')]; });
  await check('the steps on the page name every button that had to be pressed', () => { console.log('     ' + pressed.join(' · ') + ' — on the page: ' + steps); return pressed.filter((p) => !steps.split('|').some((s) => s.toLowerCase() === p.toLowerCase())).map((p) => `"${p}" is not on the page`); });
  if (dev) await check('the browser sends the progress over', async () => {
    if (!quiet(() => sh('pm path ' + APP))) adb('install', APK);
    sh('am force-stop ' + APP); sh(`am start -W -n ${APP}/.MainActivity --es site ${SITE}`); let p = await Page.of('webview'); await p.until(() => typeof Main !== 'undefined' && UI.current === 'menu', 60000); const g = await find(/^Got it$/, 3000, native); if (g) tap(...g.mid); await sleep(500); const was = await p.ev(() => Save.data.wallet.shards); p.close();
    // (with the ghosts of many long runs, as large as such a link gets)
    await again(); const long = await page.ev(async () => { const D = Save.data, noise = (n) => Array.from({ length: n }, () => (Math.random() * 36 | 0).toString(36)).join(''), text = Save.exportText; Save.exportText = () => { const o = JSON.parse(text()); o.save.ghosts = { classic: { noise: noise(200000) } }; return JSON.stringify(o); }; UI.show('android'); await new Promise((f) => setTimeout(f, 1500)); document.querySelector('#app-bring').scrollIntoView({ block: 'center' }); return (await App.link()).length; }); console.log(`     the link has ${long} characters`); await sleep(800);
    show('send'); await touch('#app-bring'); await sleep(3000); if (!front().startsWith(APP)) { show('chrome-asks'); const n = await find(/^(Continue|Open|Allow|OK)$/i, 5000, native); if (n) { console.log(`     pressed "${n.text}"`); tap(...n.mid); await sleep(3000); } }
    show('take-it-over'); if (!front().startsWith(APP)) return 'the app did not open: ' + front(); p = await Page.of('webview'); const t = await p.until(() => { const d = document.querySelector('.dialog'); return d && d.textContent; }, 8000); if (!/Level\s45.*45,210.*909/.test(t || '')) return `it asks: ${t} (before: ${was})`; await p.ev(() => { [...document.querySelectorAll('.dialog .btn')].pop().click(); }); await sleep(1200); shot('taken-over'); return [say((await p.ev(() => Save.data.wallet.shards)) === 909, 'not taken over'), say(long > 100000, 'the link was short: ' + long)];
  });
  if (dev) await check('without the app the browser stays with the page, which says so', async () => { quiet(() => adb('uninstall', APP)); await again(); await touch('#app-bring'); await sleep(5000); await chrome(); const s = await page.until(() => typeof UI !== 'undefined' && UI.current === 'android' && /not on this phone yet/.test(document.body.textContent), 40000); show('no-app'); return say(s, 'the page does not say it: ' + (await page.ev(() => location.href + ' ' + (typeof UI === 'undefined' ? '' : UI.current)))); });
  server.close(); done();
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
