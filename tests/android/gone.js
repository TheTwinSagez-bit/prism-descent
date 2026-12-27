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
  for (let i = 0; i < 8; i++) { sh('am force-stop ' + APP); await sleep(1500); execFileSync(ADB, ['shell', `am start -n ${APP}/.MainActivity --es site ${SITE}`]); await film(`cold start ${i + 1}`, 14000); await settled(); await sleep(2500); }
  for (let i = 0; i < 4; i++) { sh('am force-stop ' + APP); await sleep(1500); const t0 = Date.now(), l = []; execFileSync(ADB, ['shell', `am start -n ${APP}/.MainActivity --es site ${SITE}`]); while (Date.now() - t0 < 9000) { const t = Date.now() - t0; l.push((t / 1000).toFixed(1) + ' ' + covered()); await sleep(40); } console.log(`     views ${i + 1}: ` + l.filter((x, k) => !k || x.replace(/^\S+ /, '') !== l[k - 1].replace(/^\S+ /, '')).join(' · ')); await settled(); await sleep(2000); }
  let gone = 0; const CUT = 'com.android.internal.display.cutout.emulation.tall';
  for (let i = 0; i < 2; i++) for (const way of ['enable', 'disable']) {
    const was = pid(); sh(`cmd overlay ${way} ${CUT}`); if (i < 2) await film(`the cutout ${way === 'enable' ? 'comes' : 'goes'} (${i + 1})`, 26000); else await sleep(26000);
    const now = pid(), f = front(), ok = f.startsWith(APP) && now === was; console.log(`${ok ? 'ok  ' : 'GONE'} ${way} ${i + 1}: process ${was} → ${now || 'none'}, in front: ${f}`);
    if (!ok) { gone++; shot('gone-' + gone); console.log('     free: ' + quiet(() => sh('grep -E "MemAvail|MemFree|SwapFree" /proc/meminfo')).replace(/\s+/g, ' ')); console.log(cut(quiet(() => sh('logcat -d -v time -b main,system,crash,events')).split('\n').filter((l) => /prismdescent|PrismDescent|lowmemory|lmkd|am_kill|am_proc_died|am_crash|am_anr|am_low|AndroidRuntime|FATAL|DEBUG|libc|Killing|died|ActivityTaskManager|wm_|webview|chromium|SystemUI.*(crash|restart)|Watchdog/i.test(l) && !/wm_task_moved|Displayed/.test(l)).join('\n'), 150)); go(); await settled(); await sleep(4000); }
  }
  console.log(quiet(() => sh('logcat -d -v time -s PrismDescent:*')).split('\n').slice(-120).map((l) => '     # ' + l.trim()).join('\n'));
  console.log(`\nandroid: ${gone} times gone`); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
