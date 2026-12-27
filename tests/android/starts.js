// Cold starts of the app, again and again: node tests/android/starts.js <apk> [how many]. By its icon, by a long link, and by one with the game open in Chrome
// behind it. Does the menu come, and is it in view? Where not: what every part of the app is doing at that moment. (Not part of the usual tests.)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { APP, adb, sh, quiet, sleep, until, Page, tap, native, find, front, api, shot } = require('./device');
const ADB = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb') : 'adb';
const APK = process.argv[2] || 'app/PrismDescent.apk', N = +process.argv[3] || 24, ROOT = path.join(__dirname, '..', '..'), SITE = 'http://127.0.0.1:8080/prism-descent/';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
// the brightest point of the screen, 0 to 100: a screen that shows anything at all is far from 0
const bright = () => { const f = path.join(os.tmpdir(), 'b.png'); try { fs.writeFileSync(f, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27, timeout: 60000 })); return Math.round(+execFileSync('convert', [f, '-colorspace', 'Gray', '-format', '%[fx:maxima*100]', 'info:'], { encoding: 'utf8' })); } catch (e) { return -1; } };
const cut = (s, n) => String(s).split('\n').slice(0, n).map((l) => '       ' + l.slice(0, 230)).join('\n');
function tell() {
  const pid = quiet(() => sh('pidof ' + APP)).trim().split(' ')[0]; console.log('     --- the app is ' + pid + ', in front: ' + front());
  console.log(cut(quiet(() => sh(`dumpsys window windows | grep -A14 'prismdescent.*MainActivity}:' | head -30`)), 30)); console.log(cut(quiet(() => sh(`dumpsys SurfaceFlinger | grep -i -A6 'prismdescent' | head -50`)), 50));
  const stacks = (p, all) => { const t = quiet(() => sh(`debuggerd -b ${p}`), 'no stacks'), parts = t.split(/\n(?="[^"]+" sysTid=)/); console.log(`     stacks of ${p}: ${parts.length} threads`); for (const x of parts) { const name = (/^"([^"]+)"/.exec(x) || [])[1]; if (!name) { if (parts.length < 2) console.log(cut(t, 20)); continue; } if (all || /prismdescent|RenderThread|InProcGp|Compositor|hwui|main|JavaBridge|Gpu|Renderer/i.test(name)) console.log(cut(x, 16)); } };
  if (pid) stacks(pid); for (const l of quiet(() => sh('ps -A -o PID,PPID,NAME')).split('\n')) if (/webview.*sandboxed|sandboxed_process/.test(l) && !/chrome:/.test(l)) stacks(l.trim().split(/\s+/)[0]);
  console.log('     --- log'); console.log(cut(quiet(() => sh('logcat -d -t 900')).split('\n').filter((l) => (pid && l.includes(` ${pid} `)) || /EGL|gralloc|goldfish|HostConnection|emugl|OpenGLRenderer|lowmemory|SurfaceFlinger|webview/i.test(l)).slice(-70).join('\n'), 70));
  console.log('     --- the emulator'); console.log(cut(quiet(() => fs.readFileSync('/tmp/emulator.txt', 'utf8')).split('\n').slice(-12).join('\n'), 12)); console.log(cut(quiet(() => sh('cat /proc/loadavg; free -m; dumpsys meminfo ' + APP + ' | head -30')), 40));
}
(async () => {
  await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); quiet(() => adb('root')); await sleep(2500); quiet(() => adb('wait-for-device')); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', APK);
  const go = (extra) => sh(`am start -W -n ${APP}/.MainActivity --es site ${SITE} ${extra || ''}`), at = async (f, ms) => { const t = Date.now(); let p = null, e = ''; while (Date.now() - t < ms) { try { p = p && !p.gone ? p : await Page.of('webview', (x) => x.type === 'page', 5000); if (await p.ev(f)) return Date.now() - t; } catch (x) { e = String(x.message).split('\n')[0]; if (p) p.close(); p = null; } await sleep(250); } return -1; };
  const ready = () => typeof Main !== 'undefined' && Main.state === 'menu' && UI.current === 'menu' && document.getElementById('loading').classList.contains('done');
  go(); await at(ready, 90000); const g = await find(/^Got it$/, 6000, native); if (g) tap(...g.mid); await sleep(1500);
  let p = await Page.of('webview'); const link = await p.ev(async () => { const D = Save.data, noise = (n) => Array.from({ length: n }, () => (Math.random() * 36 | 0).toString(36)).join(''); D.progress.xp = 24500; D.wallet.shards = 909; const o = JSON.parse(Save.exportText()); o.save.ghosts = { classic: { noise: noise(110000) } }; return 'prismdescent://bring?d=' + await App.pack(JSON.stringify(o)); }); p.close(); console.log(`     Android API ${api()}, a link of ${link.length} characters`);
  // (the shell takes no argument longer than 128 KB)
  const file = path.join(os.tmpdir(), 'go.sh'); fs.writeFileSync(file, `am start -W -n ${APP}/.MainActivity --es site ${SITE} -a android.intent.action.VIEW -d '${link.slice(0, 120000)}'\n`); adb('push', file, '/data/local/tmp/go.sh');
  const chrome = async () => { quiet(() => sh('settings put global adb_enabled 1; echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome')); sh(`am start -W -a android.intent.action.VIEW -d '${SITE}?online=local' -p com.android.chrome`); await sleep(9000); };
  const bad = [], times = {}; let behind = false;
  for (let i = 0; i < N; i++) {
    const how = i < N / 3 ? 'icon' : i < 2 * N / 3 ? 'link' : 'link from Chrome'; if (how === 'link from Chrome') { if (!behind) { await chrome(); behind = true; shot('chrome'); } else { quiet(() => sh('am start -W -n com.android.chrome/com.google.android.apps.chrome.Main')); await sleep(2500); } }
    sh('am force-stop ' + APP); await sleep(700 + (i % 4) * 400); quiet(() => sh('logcat -c')); const t0 = Date.now(); let asked = '';
    if (how === 'icon') go(); else quiet(() => sh('sh /data/local/tmp/go.sh')); const opened = Date.now() - t0; await sleep(Math.max(0, 2200 - (Date.now() - t0))); const first = bright();
    const ms = await at(how === 'icon' ? ready : () => typeof Main !== 'undefined' && !!document.querySelector('.dialog'), 28000); await sleep(1200); const then = bright(); const ok = ms >= 0 && then > 20; (times[how] = times[how] || []).push(ok ? Date.now() - t0 : -1);
    console.log(`${ok ? 'ok  ' : 'FAIL'} start ${i + 1}, ${how}: opened after ${opened} ms, there after ${ms < 0 ? '—' : Date.now() - t0 - 1200} ms, brightest point ${first} then ${then}${asked}`);
    if (!ok || first === 0) { bad.push(i + 1); shot(`start-${i + 1}`); tell(); await sleep(15000); const late = bright(); let is = ''; try { p = await Page.of('webview', (x) => x.type === 'page', 5000); is = await p.ev(() => (typeof Main === 'undefined' ? 'no Main, ' + document.readyState + ' ' + (document.getElementById('load-txt') || {}).textContent : Main.state + ' ' + (window.UI ? UI.current : '')) + ' ' + document.visibilityState); p.close(); } catch (e) { is = String(e.message).split('\n')[0]; } console.log(`     15 s later: brightest point ${late}, the page: ${is}`); shot(`start-${i + 1}-later`); }
  }
  for (const [k, l] of Object.entries(times)) { const g = l.filter((x) => x > 0).sort((a, b) => a - b); console.log(`${k}: ${g.length} of ${l.length} good, ${g.length ? `${g[0]} to ${g[g.length - 1]} ms, the middle one ${g[g.length >> 1]}` : ''}`); }
  console.log(`\nandroid: ${N - bad.length} passed, ${bad.length} failed`); for (const b of bad) console.log('FAILED start ' + b); server.close(); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); tell(); process.exit(2); });
