// Test only: is the app still there twelve seconds after its start, and never an empty screen in between? Again and again: node tests/android/opens.js <apk> [minutes].
// Where the app has gone: what Android says of the end of its process.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { APP, adb, sh, quiet, sleep, Page, tap, native, find, front, api, shot, bright, ends } = require('./device');
const APK = process.argv[2], MIN = +process.argv[3] || 27, ROOT = path.join(__dirname, '..', '..'), SITE = 'http://127.0.0.1:8080/prism-descent/';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
const pid = () => quiet(() => sh('pidof ' + APP)).trim(), cut = (s, n) => String(s).split('\n').filter(Boolean).slice(-n).map((l) => '       ' + l.trim().slice(0, 260)).join('\n');
(async () => {
  await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); quiet(() => adb('root')); await sleep(2500); quiet(() => adb('wait-for-device')); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', APK); console.log('Android API ' + api() + ', ' + path.basename(APK));
  sh(`am start -n ${APP}/.MainActivity --es site ${SITE}`); { const p = await Page.of('webview', (x) => x.type === 'page', 60000); await p.until(() => typeof Main !== 'undefined' && Main.state === 'menu', 60000); p.close(); } const g = await find(/^Got it$/, 6000, native); if (g) tap(...g.mid); await sleep(4000);
  const T = Date.now(); let n = 0, gone = 0, dark = 0; while (Date.now() - T < MIN * 60000) {
    n++; sh('am force-stop ' + APP); await sleep(1200); quiet(() => sh('logcat -b all -c')); sh(`am start -n ${APP}/.MainActivity --es site ${SITE}`); const t0 = Date.now(), seen = []; let was = ''; while (Date.now() - t0 < 12000) { seen.push(bright()); was = was || pid(); await sleep(150); }
    const is = pid(), ok = is && is === was; if (ok && Math.min(...seen) > 40) { if (n % 10 === 0) console.log(`${n} starts, ${gone} gone, ${dark} dark; the last one: ${seen.join(' ')}`); continue; }
    if (Math.min(...seen) <= 40 && ok) dark++; if (!ok) gone++; console.log(`${ok ? 'DARK' : 'GONE'} start ${n}: ${seen.join(' ')} · the process ${was || 'none'}, then ${is || 'none'} · in front: ${front()}`); shot(`start-${n}`);
    if (!ok) { for (const e of ends(2)) console.log('     ended: ' + e); console.log(cut(quiet(() => sh('logcat -d -b all -v time')).split('\n').filter((l) => /lowmemorykiller|am_kill|am_proc_died|am_crash|am_anr|am_low_memory|Zygote|tombstoned|Fatal signal|FATAL|has died|Killing/.test(l) || (was && l.includes(was.split(' ')[0]))).join('\n'), 70)); console.log(cut(quiet(() => sh('cat /proc/meminfo | head -5; cat /proc/loadavg')), 7)); }
  }
  console.log(`${n} starts, ${gone} gone, ${dark} dark`); const how = {}; for (const e of ends(99).filter((x) => !/sandboxed_process/.test(x))) { const w = (/reason=(\d+ \((?:[^()]|\([^()]*\))*\))/.exec(e) || [0, '?'])[1]; how[w] = (how[w] || 0) + 1; } console.log('how the app ended, as the system has it: ' + JSON.stringify(how));
  server.close(); process.stdout.write('', () => process.exit(gone || dark ? 1 : 0));
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
