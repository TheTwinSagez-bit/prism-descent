// Does the web view of Android 8 to 10 tell when it has drawn the page's first picture? node tests/android/drawn.js <apk>. (Not part of the usual tests.)
'use strict';
const { APP, adb, sh, quiet, sleep, find, native, tap, api, shot, bright } = require('./device');
const { SITE, go, own, server } = require('./common');
(async () => {
  await new Promise((r) => server.listen(8080, r)); quiet(() => adb('uninstall', APP)); adb('reverse', 'tcp:8080', 'tcp:8080'); adb('install', process.argv[2]); console.log('     Android API ' + api() + ' ' + SITE);
  for (let i = 0; i < 8; i++) { sh('am force-stop ' + APP); quiet(() => sh('logcat -c')); await sleep(900); go(); const seen = []; for (let k = 0; k < 9; k++) { seen.push(bright()); await sleep(300); } if (!i) { const g = await find(/^Got it$/i, 5000, native); if (g) tap(...g.mid); } await sleep(4000); console.log(`     start ${i + 1}: ${seen.join(' ')}\n` + own().split('\n').filter((l) => /COMMIT|ASKED|DRAWN|STOOD/.test(l)).join('\n')); }
  shot('end'); console.log('\nandroid: done'); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
