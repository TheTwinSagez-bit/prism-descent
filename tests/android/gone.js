// Does the app stay when the system makes its window anew, and what does the screen show meanwhile? node tests/android/gone.js <apk>. (Not part of the usual tests.)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { APP, adb, sh, quiet, sleep, until, Page, tap, native, find, front, api, shot } = require('./device');
const ADB = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb') : 'adb';
const APK = process.argv[2] || 'app/PrismDescent.apk', ROOT = path.join(__dirname, '..', '..'), SITE = 'http://127.0.0.1:8080/prism-descent/';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
// brightest point, mean brightness (0 to 100), the colour in the middle and at the top
const look = () => { const f = path.join(os.tmpdir(), 'b.png'); try { fs.writeFileSync(f, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27, timeout: 60000 })); return execFileSync('convert', [f, '-alpha', 'off', '-format', '%[fx:round(maxima*100)] %[fx:round(mean*100)] %[pixel:p{540,1300}] %[pixel:p{540,20}]', 'info:'], { encoding: 'utf8' }).trim().replace(/s?rgba?/g, ''); } catch (e) { return '? ' + String(e.message).slice(0, 80); } };
const name = (l) => /^0 /.test(l) ? 'BLACK' : /\(18,18,18.*\) \(18,18,18/.test(l) ? 'GREY' : /\(18,12,44.*\) \(18,12,4/.test(l) ? 'start picture' : /\((3[0-9]),(1[0-9]),(6[0-9])/.test(l) ? 'loading' : 'other';
const covered = () => { const t = quiet(() => sh('dumpsys activity ' + APP + '/.MainActivity')), m = [...t.matchAll(/^(\s*)([\w.$]*(?:ImageView|View|FrameLayout|WebView))\{\w+ ([VGI])\S* \S+ (-?\d+),(-?\d+)-(\d+),(\d+)/gm)]; return m.map((x) => x[2].split('.').pop() + ':' + x[3]).join(' ') || t.slice(0, 200).replace(/\s+/g, ' '); };
const cut = (s, n) => String(s).split('\n').slice(-n).map((l) => '       ' + l.slice(0, 260)).join('\n');
(async () => {
  await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); quiet(() => adb('root')); await sleep(2500); quiet(() => adb('wait-for-device')); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', APK); const v = api();
  const go = () => sh(`am start -W -n ${APP}/.MainActivity --es site ${SITE}`), pid = () => quiet(() => sh('pidof ' + APP)).trim();
  const settled = async (ms = 60000) => { const p = await Page.of('webview', (x) => x.type === 'page', ms).catch(() => null); if (!p) return false; const ok = await p.until(() => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu', ms).catch(() => false); p.close(); return ok; };
  const film = async (what, ms) => { const t0 = Date.now(), l = []; while (Date.now() - t0 < ms) { const t = Date.now() - t0, s = look(); l.push([t, name(s), s]); await sleep(60); } console.log(`     ${what}: ` + l.map((x) => `${(x[0] / 1000).toFixed(1)} ${x[1]}${x[1] === 'other' ? ' ' + x[2] : ''}`).join(' · ')); };
  console.log(`     Android API ${v}, memory ${quiet(() => sh('head -3 /proc/meminfo')).replace(/\s+/g, ' ')}`); go(); await settled(); const g = await find(/^Got it$/, 6000, native); if (g) tap(...g.mid); await sleep(4000);
  const CUT = 'com.android.internal.display.cutout.emulation.tall'; let bad = 0;
  for (let i = 0; i < 10; i++) {
    quiet(() => sh('logcat -c')); sh(`cmd overlay enable ${CUT}`); await sleep(3500); await settled(); await sleep(9000);
    const p = await Page.of('webview', (x) => x.type === 'page', 20000), h = await p.ev(() => Math.round(innerHeight * devicePixelRatio)); p.close(); const told = h < 2350; if (!told) bad++;
    const wm = quiet(() => sh('dumpsys window displays')).split('\n').filter((l) => /cutout/i.test(l)).map((l) => l.trim().slice(0, 260)), dm = quiet(() => sh('dumpsys display')).split('\n').filter((l) => /cutout/i.test(l)).map((l) => l.trim().replace(/^.*?(DisplayCutout\{insets=Rect\([^)]*\)).*$/, '$1').slice(0, 200)), own = quiet(() => sh('dumpsys activity ' + APP + '/.MainActivity')).split('\n').filter((l) => /cutout/i.test(l)).map((l) => l.trim().slice(0, 260));
    console.log(`${told ? 'ok  ' : 'NOT TOLD'} ${i + 1}: the page is ${h} high`); if (!told || i < 2) { console.log('     window: ' + [...new Set(wm)].join('\n       ')); console.log('     display: ' + dm.join(' | ')); console.log('     app: ' + [...new Set(own)].join('\n       ')); }
    console.log(quiet(() => sh('logcat -d -v time -s PrismDescent:*')).split('\n').filter((l) => /ROOM|COMMIT|DRAWN/.test(l)).map((l) => '     # ' + l.trim().slice(0, 220)).join('\n')); if (!told) shot('not-told-' + bad);
    sh(`cmd overlay disable ${CUT}`); await sleep(3500); await settled(); await sleep(5000);
  }
  const gone = bad;
  console.log(quiet(() => sh('logcat -d -v time -s PrismDescent:*')).split('\n').slice(-120).map((l) => '     # ' + l.trim()).join('\n'));
  console.log(`\nandroid: ${gone} times gone`); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
