// Test only: the first seconds of a cold start as a film, picture by picture: is the screen ever empty, how long, and is it the app? node tests/android/film.js <apk> [starts each]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { execFileSync, spawn } = require('child_process');
const { APP, adb, sh, quiet, sleep, Page, tap, native, find, api } = require('./device');
const ADB = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb') : 'adb';
const APK = process.argv[2], N = +process.argv[3] || 14, ROOT = path.join(__dirname, '..', '..'), SITE = 'http://127.0.0.1:8080/prism-descent/';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
// the pictures of a film: when, the brightest point and the mean, 0 to 100
const pictures = (f) => { const t = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'signalstats,metadata=print:file=-', '-fps_mode', 'passthrough', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000 }), L = []; for (const b of t.split(/^frame:/m).slice(1)) { const g = (k) => +(new RegExp(k + '=([\\d.]+)').exec(b) || [0, NaN])[1]; L.push({ t: +(/pts_time:([\d.]+)/.exec(b) || [0, 0])[1], max: Math.max(0, Math.round((g('YMAX') - 16) / 2.19)), avg: Math.max(0, Math.round((g('YAVG') - 16) / 2.19)) }); } return L; };
const kind = (p) => p.max <= 3 ? 'BLACK' : p.max <= 30 ? 'EMPTY' : p.avg <= 9 && p.max > 60 ? 'start or loading picture' : `other ${p.max}/${p.avg}`;
(async () => {
  await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); quiet(() => adb('root')); await sleep(2500); quiet(() => adb('wait-for-device')); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', APK); console.log('Android API ' + api() + ', ' + path.basename(APK));
  sh(`am start -n ${APP}/.MainActivity --es site ${SITE}`); { const p = await Page.of('webview', (x) => x.type === 'page', 60000); await p.until(() => typeof Main !== 'undefined' && Main.state === 'menu', 60000); p.close(); } const g = await find(/^Got it$/, 6000, native); if (g) tap(...g.mid); await sleep(4000);
  for (const scale of [0, 1]) {
    for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) sh(`settings put global ${k} ${scale}`); let bad = 0, longest = 0; const seen = {};
    for (let n = 1; n <= N; n++) {
      sh('am force-stop ' + APP); await sleep(1500); quiet(() => sh('rm -f /sdcard/f.mp4')); const rec = spawn(ADB, ['shell', 'screenrecord --time-limit 7 --size 540x1200 --bit-rate 6000000 /sdcard/f.mp4'], { stdio: 'ignore' }), over = new Promise((f) => rec.on('close', f)); await sleep(1800); sh(`am start -n ${APP}/.MainActivity --es site ${SITE}`); await over; await sleep(600);
      const f = path.join(os.tmpdir(), 'f.mp4'); quiet(() => fs.unlinkSync(f)); quiet(() => adb('pull', '/sdcard/f.mp4', f)); let P = []; try { P = pictures(f); } catch (e) { console.log(`     ${n}: no film: ${String(e.message).slice(0, 160)}`); continue; }
      const S = []; for (const p of P) { const k = kind(p), l = S[S.length - 1]; if (l && l.k === k) l.n++; else S.push({ k, t: p.t, n: 1 }); } S.forEach((s, i) => { s.ms = Math.round(1000 * ((S[i + 1] ? S[i + 1].t : P[P.length - 1].t) - s.t)); });
      const e = S.filter((s) => /BLACK|EMPTY/.test(s.k)), ms = e.reduce((a, s) => a + s.ms, 0); if (e.length) bad++; longest = Math.max(longest, ...e.map((s) => s.ms), 0); for (const s of e) (seen[s.k] = seen[s.k] || []).push(s.ms); console.log(`     ${n}: ${P.length} pictures · ` + S.slice(0, 14).map((s) => `${s.t.toFixed(2)} ${s.k} ${s.ms} ms`).join(' · ') + (ms ? `   ← ${ms} ms` : ''));
    }
    console.log(`animations ${scale ? 'on' : 'off'}: ${bad} of ${N} starts with an empty picture, the longest ${longest} ms; ${JSON.stringify(seen)}`);
  }
  server.close(); process.stdout.write('', () => process.exit(0));
})().catch((e) => { console.log('stopped: ' + e.stack); process.exit(2); });
