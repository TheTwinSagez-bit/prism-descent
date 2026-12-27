// The link that did nothing, again and again: node tests/android/links.js <apk>. What did the window and the page see of the finger? (Not part of the usual tests.)
'use strict';
const { APP, sh, quiet, sleep, until, Page, choose, tap, key, find, front, api, shot } = require('./device');
const { go, begin, game, server } = require('./common');
const log = () => quiet(() => sh('logcat -d -v time -s PrismDescent:* ActivityTaskManager:I ActivityManager:W chromium:* ViewRootImpl:* InputDispatcher:* Choreographer:I')).split('\n').filter((l) => /^\d/.test(l) && !/nfc|START u0 \{act=android.settings/.test(l)).map((l) => '     # ' + l.trim().slice(6, 260)).join('\n');
(async () => {
  let page = await begin(); const v = api(), out = { plain: [0, 0], file: [0, 0] }; console.log('     Android API ' + v);
  const listen = () => page.ev(() => { if (window.__e) return; window.__e = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel', 'click', 'contextmenu']) addEventListener(k, (e) => __e.push([k, Math.round(performance.now() - e.timeStamp) + ' ms old', e.target.tagName + ' ' + (e.target.textContent || '').slice(0, 14), Math.round(e.clientX || 0) + ',' + Math.round(e.clientY || 0), Math.round(performance.now())].join(' ')), true); let last = performance.now(); setInterval(() => { const n = performance.now(); if (n - last > 700) __e.push('the page stood still for ' + Math.round(n - last - 100) + ' ms'); last = n; }, 100); });
  await listen(); await page.ev(() => { Save.data.settings.gfx.preset = 'ultralow'; Main.applySettings(); Save.data.settings.tutorialDone = true; Save.data.wallet.shards = 4321; Save.write(); });
  if (v >= 29) { await page.ev(() => { UI.show('settings', { tab: 'data' }); }); await sleep(600); await page.ev(() => { [...document.querySelectorAll('#ui .btn')].find((b) => b.textContent === 'Download save').click(); }); await sleep(1500); }
  const T0 = Date.now();
  for (let i = 0; Date.now() - T0 < 17 * 60000; i++) {
    const kind = v >= 29 && i % 3 === 2 ? 'file' : 'plain';
    try {
      if (page.gone) { page = await game(); await listen(); }
      if (kind === 'file') {
        await page.ev(() => { UI.show('settings', { tab: 'data' }); }); await sleep(400); await page.ev(() => { [...document.querySelectorAll('#ui .btn')].find((x) => /^Import file/.test(x.textContent)).id = 'import-file'; }); await page.tap('#import-file'); await sleep(2500); let n = await find(/^prism-descent-save.*\.json/, 6000);
        if (!n) { const m = await find(/^(Show roots|Downloads?)$/i, 3000); if (m) { tap(...m.mid); await sleep(1500); const d = await find(/^Downloads?$/, 3000); if (d) { tap(...d.mid); await sleep(1500); } n = await find(/^prism-descent-save.*\.json/, 5000); } }
        if (!n) { console.log('     (no file in the list)'); key('KEYCODE_BACK'); await sleep(1000); if (!front().startsWith(APP)) go(); continue; }
        await choose(/^prism-descent-save.*\.json/, n); if (!(await page.until(() => !!document.querySelector('.dialog'), 8000))) { console.log('     (no question after the file)'); continue; } await page.ev(() => { document.querySelector('.dialog .btn.danger').click(); }); await sleep(900);
      }
      await page.ev(() => { __e.length = 0; UI.show('menu'); }); quiet(() => sh('logcat -c')); await sleep(300); const t = Date.now(); await page.tap('.site-links a[href$="privacy.html"]');
      const w = await until(() => { const f = front(); return f.startsWith(APP) ? '' : f; }, 8000); const ms = Date.now() - t; out[kind][w ? 0 : 1]++;
      if (!w) { console.log(`FAIL round ${i + 1} (${kind}): nothing in ${ms} ms`); console.log('     the page saw: ' + (await page.ev(() => __e.join(' | ')))); console.log(log()); shot('nothing-' + (i + 1)); console.log(quiet(() => sh('dumpsys input | grep -A14 -i "RecentQueue\\|focusedWindow\\|TouchStatesByDisplay\\|TouchedWindows" | cut -c1-240 | head -60'))); await sleep(3000); console.log('     3 s later in front: ' + front() + ', the page saw: ' + (await page.ev(() => __e.join(' | ')))); }
      else if (i < 3 || ms > 4000) console.log(`ok   round ${i + 1} (${kind}): ${w} after ${ms} ms` + (ms > 4000 ? '\n' + log() : ''));
      go(); await sleep(1200);
    } catch (e) { console.log('     (round ' + (i + 1) + ' stopped: ' + String(e.message).split('\n')[0].slice(0, 200) + ')'); go(); await sleep(2500); page.close(); page = await game(); await listen(); }
  }
  console.log(`\nandroid: plain ${out.plain.join(' good, ')} without an answer; after a file ${out.file.join(' good, ')} without an answer`); server.close(); process.exit(0);
})().catch((e) => { console.log('stopped: ' + e.stack); shot('stopped'); process.exit(2); });
