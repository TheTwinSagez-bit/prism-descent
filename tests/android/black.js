// What the screen shows while the system makes the app's window anew: node tests/android/black.js <apk>. (Not part of the usual tests.)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { APP, adb, sh, quiet, sleep, until, Page, tap, native, find, front, api, shot } = require('./device');
const ADB = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb') : 'adb';
const APK = process.argv[2] || 'app/PrismDescent.apk', ROOT = path.join(__dirname, '..', '..'), SITE = 'http://127.0.0.1:8080/prism-descent/';
const TYPE = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/prism-descent/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
// brightest point and mean brightness, 0 to 100, and the colour in the middle
const look = () => { const f = path.join(os.tmpdir(), 'b.png'); try { fs.writeFileSync(f, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27, timeout: 60000 })); return execFileSync('convert', [f, '-format', '%[fx:round(maxima*100)] %[fx:round(mean*100)] %[pixel:p{540,1300}] %[pixel:p{540,20}]', 'info:'], { encoding: 'utf8' }).trim(); } catch (e) { return '? ' + String(e.message).slice(0, 80); } };
const state = () => (typeof Main === 'undefined' ? document.readyState + ' ' + ((document.getElementById('load-txt') || document.body || {}).textContent || '').slice(0, 20) : Main.state + '/' + (typeof UI === 'undefined' ? '' : UI.current)) + ' age ' + Math.round(performance.now()) + ' born ' + Math.round(performance.timeOrigin % 1e6);
const cut = (s, n) => String(s).split('\n').slice(0, n).map((l) => '       ' + l.slice(0, 230)).join('\n');
(async () => {
  await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); quiet(() => adb('root')); await sleep(2500); quiet(() => adb('wait-for-device')); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', APK); const v = api();
  const go = () => sh(`am start -W -n ${APP}/.MainActivity --es site ${SITE}`); let p = null;
  const asks = async () => { try { p = p && !p.gone ? p : await Page.of('webview', (x) => x.type === 'page', 1500); return await Promise.race([p.ev(state), sleep(1500).then(() => 'no answer')]); } catch (x) { if (p) p.close(); p = null; return 'no page'; } };
  const settled = async () => { for (let i = 0; i < 60; i++) { if (/^menu\/menu/.test(await asks())) return true; await sleep(500); } return false; };
  let black = 0, said = false;
  const watch = async (what, ms, ours = true) => { const t0 = Date.now(), log = []; let dark = 0; while (Date.now() - t0 < ms) { const t = Date.now() - t0, l = look(), s = ours ? await asks() : ''; log.push(`${String(t).padStart(6)} ms  ${l}  ${s}`); if (/^0 /.test(l)) { dark++; if (dark === 6 && !said) { said = true; shot('black'); console.log('     front: ' + front()); console.log(cut(quiet(() => sh('dumpsys window windows | grep -E "Window #|mHasSurface|mDrawState|isReadyForDisplay|mViewVisibility|Surface:|mAnimating" | head -90')), 90)); console.log(cut(quiet(() => sh('dumpsys SurfaceFlinger | sed -n "/Visible layers/,/Total/p" | grep -vE "^ *(Region|metadata)" | head -120')), 120)); console.log(cut(quiet(() => sh('logcat -d -t 400')).split('\n').slice(-160).join('\n'), 160)); } } } console.log(`     ${what}: black in ${log.filter((l) => /ms {2}0 /.test(l)).length} of ${log.length}`); for (const l of log) console.log('       ' + l); if (dark) black++; };
  console.log(`     Android API ${v}`); go(); await settled(); const g = await find(/^Got it$/, 6000, native); if (g) tap(...g.mid); await sleep(2500); console.log('     in the menu: ' + look() + ' ' + (await asks())); shot('menu');
  const CUT = 'com.android.internal.display.cutout.emulation.tall';
  for (let i = 0; i < 2; i++) { sh('cmd overlay enable ' + CUT); await watch(`the cutout comes (${i + 1})`, 30000); shot('cutout-' + (i + 1)); sh('cmd overlay disable ' + CUT); await watch(`the cutout goes (${i + 1})`, 24000); }
  // another app, for comparison
  sh('am start -W -a android.settings.SETTINGS'); await sleep(3000); sh('cmd overlay enable ' + CUT); await watch('the cutout comes, the phone\'s own settings in front', 14000, false); shot('settings'); sh('cmd overlay disable ' + CUT); await watch('the cutout goes, the phone\'s own settings in front', 10000, false);
  // what a player can do: other colours for the whole phone, dark and light, a cold start
  go(); await settled(); await sleep(1500);
  if (v >= 31) { const c = "'{\"android.theme.customization.system_palette\":\"FF5722\",\"android.theme.customization.accent_color\":\"FF5722\",\"android.theme.customization.color_source\":\"preset\"}'"; quiet(() => sh('settings put secure theme_customization_overlay_packages ' + c)); await watch('other colours for the whole phone', 24000); shot('colours'); }
  sh('cmd uimode night yes'); await watch('dark', 8000); sh('cmd uimode night no'); await watch('light', 8000);
  sh('am force-stop ' + APP); await sleep(800); if (p) p.close(); p = null; const t = Date.now(); execFileSync(ADB, ['shell', `am start -n ${APP}/.MainActivity --es site ${SITE}`]); await watch('a cold start', 22000);
  // the live game, as the installer's "Open" shows it
  sh('am force-stop ' + APP); await sleep(800); if (p) p.close(); p = null; sh(`am start -W -n ${APP}/.MainActivity`); await watch('the live game', 16000); shot('live'); try { p = await Page.of('webview', (x) => x.type === 'page', 5000); console.log('     ' + await p.ev(() => [location.href, VERSION, innerWidth + 'x' + innerHeight, 'the screens ' + document.getElementById('ui').getBoundingClientRect().height, document.body.innerText.replace(/\s+/g, ' ').slice(0, 160)].join(' | '))); } catch (e) { console.log('     ' + e.message.split('\n')[0]); }
  console.log(`\nandroid: ${black} times black`); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
