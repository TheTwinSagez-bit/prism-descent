// the page's process ends, in front and while the app is away, again and again: does the window go on answering? node tests/android/procs.js <apk>
'use strict';
const { APP, sh, quiet, sleep, key, front, shot } = require('./device'), { go, pid, game, begin, own, server } = require('./common');
const kill = () => { const l = sh('ps -A -o PID,NAME').split('\n').filter((x) => /sandboxed_process/.test(x) && /webview/.test(x)).map((x) => x.trim().split(/\s+/)[0]); if (l.length) quiet(() => sh('kill -9 ' + l.join(' '))); return l.length; };
const anr = () => quiet(() => sh('logcat -d -b events,system -v time')).split('\n').filter((l) => /am_anr|not responding|timed out/.test(l) && /prismdescent/.test(l)).length;
(async () => {
  let page = await begin(), bad = 0; const p0 = pid(); page.close();
  for (let i = 0; i < 14; i++) {
    const was = pid(); quiet(() => sh('logcat -c')); sh('rm -f /data/anr/*'); const t0 = Date.now(), t = () => ((Date.now() - t0) / 1000).toFixed(1), steps = [];
    try {
      steps.push(`${t()} killed ${kill()} in front`); await sleep(2500); page = await game(45000); page.close(); steps.push(t() + ' menu again');
      key('KEYCODE_HOME'); await sleep([2500, 300, 1200, 5000][i % 4]); steps.push(`${t()} away, killed ${kill()}`); await sleep(6500); go(); page = await game(45000); page.close(); steps.push(t() + ' back, menu');
    } catch (e) { steps.push(t() + ' stopped: ' + String(e.message).slice(0, 160)); }
    const now = pid(), a = anr(), ok = now === was && !a && front().startsWith(APP); console.log(`${ok ? 'ok  ' : 'BAD '} ${i + 1}: process ${was} → ${now || 'none'}, not answering: ${a}; ${steps.join(', ')}`);
    if (!ok) {
      bad++; shot('bad-' + bad); console.log(own());
      for (const f of quiet(() => sh('ls /data/anr')).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 2)) { const s = quiet(() => sh('cat /data/anr/' + f)).split('\n'); console.log('     file ' + f + ', ' + s.length + ' lines'); for (const n of ['"main" prio', '"RenderThread"', '"Chrome_InProcGp', '"Chrome_InProcRe', '"JavaBridge']) { const k = s.findIndex((l) => l.startsWith(n)); if (k >= 0) console.log(s.slice(k, k + (n.startsWith('"main') ? 60 : 24)).map((l) => '     : ' + l.slice(0, 200)).join('\n')); } }
      go(); try { page = await game(); page.close(); } catch (e) { console.log('     no menu: ' + e.message.slice(0, 200)); } await sleep(4000);
    }
    await sleep(3000);
  }
  console.log(`\nandroid: ${bad} times bad, first process ${p0}, last ${pid()}`); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
