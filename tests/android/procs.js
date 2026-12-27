// The page's process ends, in front and while the app is away: does the window go on answering? node tests/android/procs.js <apk>
// Each round begins with the app started anew: it counts the ended processes, and after more than three within a minute it stops loading the page and asks.
// The app's own thread is asked again and again how long it needs for an answer; where it takes longer than 1.5 s, its stack is written down at that very moment.
'use strict';
const { APP, sh, quiet, sleep, key, front, shot } = require('./device'), { go, pid, game, begin, own, server } = require('./common');
const kill = () => { const l = sh('ps -A -o PID,NAME').split('\n').filter((x) => /sandboxed_process/.test(x) && /webview/.test(x)).map((x) => x.trim().split(/\s+/)[0]); if (l.length) quiet(() => sh('kill -9 ' + l.join(' '))); return l.length; };
const anr = () => quiet(() => sh('logcat -d -b events,system -v time')).split('\n').filter((l) => /am_anr|not responding|timed out/.test(l) && /prismdescent/.test(l));
const stack = () => { const f = quiet(() => sh('ls -t /data/anr')).split('\n').map((x) => x.trim()).filter(Boolean)[0]; if (!f) return '     (no file)'; const s = quiet(() => sh('cat /data/anr/' + f)).split('\n'), out = ['     file ' + f + ', ' + s.length + ' lines']; for (const n of ['"main" prio', '"RenderThread"', '"Chrome_InProcGp', '"Chrome_InProcRe', '"JavaBridge', '"Chrome_IOThread', '"CrGpuMain']) { const k = s.findIndex((l) => l.startsWith(n)); if (k >= 0) out.push(...s.slice(k, k + (n.startsWith('"main') ? 60 : 24)).map((l) => '     : ' + l.slice(0, 200))); } return out.join('\n'); };
let slow = 0, worst = 0;
// how long the app's own thread needs for an answer, asked for `ms` milliseconds
const ask = async (label, ms, steps) => {
  const end = Date.now() + ms; let most = 0;
  while (Date.now() < end) {
    const t = Date.now(), said = quiet(() => sh(`timeout 1.5 dumpsys activity ${APP}/.MainActivity > /dev/null; echo $?`)).trim(), took = Date.now() - t; most = Math.max(most, took);
    if (said === '124') { const p = pid(), f = quiet(() => sh('ls /data/anr | wc -l')).trim(); quiet(() => sh('kill -3 ' + p)); await sleep(900); console.log(`     ${label}: no answer within 1.5 s (files before: ${f})`); if (slow++ < 6) console.log(stack()); const t1 = Date.now(); quiet(() => sh(`timeout 30 dumpsys activity ${APP}/.MainActivity > /dev/null`)); most = Math.max(most, Date.now() - t); console.log(`     ${label}: answered after ${((Date.now() - t) / 1000).toFixed(1)} s (the last question ${((Date.now() - t1) / 1000).toFixed(1)} s)`); }
    await sleep(120);
  }
  worst = Math.max(worst, most); steps.push(`${label} ${most} ms`);
};
(async () => {
  let page = await begin(), bad = 0; page.close(); quiet(() => sh('setprop persist.sys.dalvik.vm.lib.2 libart.so'));
  for (let i = 0; i < 12; i++) {
    const steps = []; let was = '?', ok = false; const t0 = Date.now(), t = () => ((Date.now() - t0) / 1000).toFixed(1);
    try {
      sh('am force-stop ' + APP); await sleep(1500); quiet(() => sh('logcat -c')); sh('rm -f /data/anr/*'); go(); page = await game(60000); page.close(); await sleep(1200); was = pid();
      const a = kill(); steps.push(`${t()} killed ${a} in front`); await ask('then', 1500, steps); page = await game(45000); page.close(); steps.push(t() + ' menu again');
      key('KEYCODE_HOME'); await ask('away', [2500, 300, 1200, 4000][i % 4], steps); const b = kill(); steps.push(`${t()} killed ${b} away`); await ask('then', 5000, steps); go(); await ask('back', 1500, steps); page = await game(45000); page.close(); steps.push(t() + ' menu');
      ok = a > 0 && b > 0 && pid() === was && !anr().length && front().startsWith(APP);
    } catch (e) { steps.push(t() + ' stopped: ' + String(e.message).slice(0, 160)); }
    console.log(`${ok ? 'ok  ' : 'BAD '} ${i + 1}: process ${was} → ${pid() || 'none'}; ${steps.join(', ')}`); for (const l of anr().slice(0, 4)) console.log('     # ' + l.slice(0, 260));
    if (!ok) { bad++; shot('bad-' + bad); console.log(own()); console.log(stack()); await sleep(4000); }
  }
  console.log(`\nandroid: ${bad} of 12 rounds bad, ${slow} times no answer within 1.5 s, the longest ${worst} ms`); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
