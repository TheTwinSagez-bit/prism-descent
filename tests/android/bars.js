// what a swipe from the top does, moment by moment: node tests/android/bars.js <apk>
'use strict';
const { APP, sh, quiet, sleep, swipe, white, shot } = require('./device'), { begin, own, server } = require('./common');
const told = () => { const s = quiet(() => sh(`dumpsys activity ${APP}/.MainActivity`)); return [...s.matchAll(/InsetsSource[^\n]*type=(?:ITYPE_)?(statusBars|navigationBars|STATUS_BAR|NAVIGATION_BAR)\b[^\n]*?visible=(\w+)/g)].map((m) => m[1].replace(/BARS?|bars?|_/gi, '').toLowerCase() + ' ' + m[2]).join(', '); };
const focus = () => (/mCurrentFocus=(.*)/.exec(quiet(() => sh('dumpsys window'))) || [])[1] || '?';
(async () => {
  const page = await begin();
  for (const [what, a] of [['a swipe as in the tests', [540, 1, 540, 240, 260]], ['longer', [540, 1, 540, 700, 300]], ['slow', [540, 1, 540, 400, 900]], ['short and quick', [540, 1, 540, 150, 90]], ['at the left', [200, 1, 200, 400, 300]], ['at the right', [900, 1, 900, 400, 300]], ['from the bottom, a little', [540, 2398, 540, 2250, 300]]]) {
    quiet(() => sh('logcat -c')); await page.ev(() => { UI.show('menu'); }); await sleep(5500); const t0 = Date.now(), l = []; console.log(`     ${what}: before: ${focus().slice(0, 100)} · ${told()} · ${white().toFixed(2)} % white`);
    swipe(...a); while (Date.now() - t0 < 7000) { const t = ((Date.now() - t0) / 1000).toFixed(1), w = white(); l.push(`${t} ${w.toFixed(2)} % · ${told()} · ${focus().replace(/^Window\{\w+ u0 /, '').slice(0, 60)}`); if (l.length === 2) shot(what.replace(/\W+/g, '-')); }
    console.log(l.map((x) => '       ' + x).join('\n')); console.log(own().split('\n').slice(-12).join('\n')); quiet(() => sh('cmd statusbar collapse'));
  }
  console.log('\nandroid: looked'); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
