// ui.js — DOM menus, HUD, dialogs, toasts. Screens are built on demand from Save.data.
'use strict';
const UI = {
  current: null, data: null, shownAt: 0, aloneAt: -1, trail: [], root: null, hudEl: null, ready: false, studioCam: true, dbgEl: null, _hud: {}, modal: null,
  init() {
    UI.root = $('#ui'); UI.hudEl = $('#hud');
    UI.buildHud();
    UI.ready = true;
    Progress.onUnlock = (a) => UI.toastAch(a);
    Progress.onLevel = (lv, before) => {
      const items = [...MATERIALS, ...PATTERNS, ...TRAILS, ...FX_STYLES].filter((m) => !m[4] && m[2] > before && m[2] <= lv).map((m) => m[1]);
      UI.toast(items.length ? 'New in the Studio: ' + items.join(', ') : 'Keep going for more unlocks.', `Level ${lv}`);
    };
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); UI.installEvt = e; });
    document.addEventListener('fullscreenchange', () => Render.resize());
    window.addEventListener('resize', () => { UI.fitLines(); UI.toastsClear(); Newer.show(); });
    // moving the window to a screen with another pixel density fires no resize event: watch the ratio itself (pass W)
    const watchDpr = () => {
      if (!window.matchMedia) return;
      const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      const off = (f) => (mq.removeEventListener ? mq.removeEventListener('change', f) : mq.removeListener && mq.removeListener(f));
      const on = () => { off(on); Render.resize(); watchDpr(); };
      if (mq.addEventListener) mq.addEventListener('change', on); else if (mq.addListener) mq.addListener(on); // older Safari (pass X)
    };
    watchDpr();
    let mouseAt = ''; const moved = (e) => { const at = e.screenX + ' ' + e.screenY; if (e.pointerType !== 'mouse' || at === mouseAt) return; if (!mouseAt) { mouseAt = at; return; } document.removeEventListener('pointermove', moved); UI.mouse = true; UI.touchButtons(); }; document.addEventListener('pointermove', moved); // (see touchOnly)
    // (a laptop is folded into a tablet, a tablet is put on its keyboard)
    for (const m of ['(pointer: coarse)', '(hover: none)', '(any-pointer: fine)']) { const q = window.matchMedia && matchMedia(m); if (q && q.addEventListener) q.addEventListener('change', () => UI.touchButtons()); }
    // UI sounds
    document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest && e.target.closest('.btn')) Sound.play('hover'); });
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.btn,.sw,.theme-card')) Sound.play('click'); }, true);
    // Taps that carry over (2.1.10). A quick series of taps at one place belongs to the screen on which it began: what a new
    // screen brings under the finger is not pressed by it (a double tap on "No thanks" pressed Restart, one on the results'
    // "Main menu" started a run). Quick is under half a second apart (ordinary double taps take up to 0.44 s) by the time of
    // the taps themselves, or under 0.2 s after the new screen came: a slow device handles the second one late. After 1.5 s
    // the screen has been seen and every tap counts. A screen that comes by itself (UI.byItself: the revive offer, the
    // results of a crash) takes no tap in its first half second, wherever it lands: a finger still busy with the run could
    // buy a revive. Back after Back stays: two levels up at once
    const ser = [], isBack = (t) => !!(t.closest && t.closest('.head .btn[aria-label="Back"]'));
    const when = (e) => { const now = performance.now(); return Math.abs(now - e.timeStamp) < 5000 ? e.timeStamp : now; };
    const near = (s, e) => Math.hypot(e.clientX - s.x, e.clientY - s.y) < 30;
    // (a tap belongs to what was on the screen when it was made: a slow device handles it after the next screen has come)
    const seenAt = (t) => { const T = UI.trail; let i = T.length - 1; while (i > 0 && T[i].at > t) i--; return T[i] || { scr: UI.current, modal: UI.modal }; };
    const press = (e) => {
      const t = when(e), k = ser.findIndex((s, i) => near(s, e) && (t - s.t < 500 || (!i && t - UI.shownAt < 200))), v = seenAt(t);
      const s = k < 0 ? { scr: v.scr, modal: v.modal, back: false } : ser.splice(k, 1)[0];
      s.x = e.clientX; s.y = e.clientY; s.t = s.down = t; s.open = true; ser.unshift(s); if (ser.length > 8) ser.pop();
      return s;
    };
    // (also in a run, where nothing is clicked. Only the newest press is open: a touch that steered or scrolled never becomes a
    // click, and the second click that a tap on a switch's text sends to the switch was taken for it, and swallowed)
    window.addEventListener('pointerdown', (e) => { if (!e.button) { for (const s of ser) s.open = false; press(e); } }, true);
    window.addEventListener('pointercancel', () => { for (const s of ser) s.open = false; }, true);
    window.addEventListener('click', (e) => {
      if (!e.detail || (e.target.closest && e.target.closest('#hud'))) return; // pressed with the keyboard, or by the game itself; or the run's own Pause (held across "Go!" the click belonged to the countdown)
      const s = ser.find((s) => s.open && near(s, e)) || press(e); s.open = false; s.t = Math.max(s.t, when(e));
      const other = (s.scr !== UI.current || s.modal !== UI.modal) && s.down - UI.shownAt < 1500 && !(s.back && isBack(e.target));
      if (other || (UI.aloneAt === UI.shownAt && s.down - UI.shownAt < 500)) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      s.scr = UI.current; s.modal = UI.modal; s.back = isBack(e.target);
    }, true);
    // the developer panel: one toggle per press, never with a modifier, never when ` is bound to a game action (pass AO)
    window.addEventListener('keydown', (e) => { if (e.code === 'Backquote' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !Input._typing(e) && !Input.actionFor(e.code)) Main.toggleDebug(); });
  },
  // a line marked data-fit stays whole in the room its parent gives it, whatever font the device draws it in. The style
  // sheet sizes it from its character count for an average font; the first fonts of the stack are not on every device,
  // so the line is measured where it sits and a wider one is brought down (owner's phone, 2.1.6; wide-font pass, 2.1.7)
  fitLines(root) {
    UI.fitWords(root);
    { const bar = document.querySelector('.rank-bar.float'), col = document.querySelector('.menu-right'); if (bar && col && bar.offsetHeight) for (const e of [col, document.getElementById('toasts')]) if (e) e.style.setProperty('--rank-h', bar.getBoundingClientRect().height + 'px'); } // (the menu's cards, and the notices, begin below the wallet and the switch: one line, or two)
    const ns = [...(root || UI.root || document).querySelectorAll('[data-fit=""]')];
    const pair = (n) => n.closest('.acct-chip, .my-scores .kv > div'); // a line with a neighbour beside it, which may go below
    for (const n of ns) { n.style.fontSize = ''; const c = pair(n); if (c) c.classList.remove('long'); } // every box at its own width first: one line's fit never moves another's room
    const fit = (n) => {
      let box = n.parentElement, cs = getComputedStyle(box);
      while (cs.display === 'contents' && box.parentElement) { box = box.parentElement; cs = getComputedStyle(box); } // (a wrapper without a box of its own: the results header off phones)
      const room = box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (let k = 0; k < 8 && room > 0; k++) { // (measured again: a font set on whole pixels does not shrink in proportion)
        const w = rg.getBoundingClientRect().width; if (w <= room + 0.5) break;
        n.style.fontSize = Math.max(8, Math.floor(parseFloat(getComputedStyle(n).fontSize) * room / w * 10) / 10) + 'px';
      }
    };
    for (const n of ns) {
      fit(n); const box = n.style.fontSize && pair(n), px = parseFloat(n.style.fontSize); if (!box) continue;
      // (a player's name that would get much smaller beside the Account button has the line to itself, and the button goes below it: 20 letters in a wide font. A verified score and its rank with large text likewise, 2.1.11)
      n.style.fontSize = ''; if (px < parseFloat(getComputedStyle(n).fontSize) * 0.72) box.classList.add('long'); fit(n);
    }
  },
  // a text marked data-fit="word" may wrap, but not inside a word: it is brought down as far as its longest word needs
  // (2.1.7: the heading "Achievement / s" on a 320 px phone, "Persona / l best" on the menu at 150 %). The marked element
  // is a box whose width does not depend on its text. A broken word measures as the sum of its pieces, so nothing is
  // laid out differently to measure it (a list at its end would jump). All are measured, then all are set
  fitWords(root) {
    let ns = [...(root || UI.root || document).querySelectorAll('[data-fit="word"]')]; const rg = document.createRange();
    for (const n of ns) if (n.style.fontSize) n.style.fontSize = '';
    for (let k = 0; k < 8 && ns.length; k++) { // (a font set on whole pixels does not shrink in proportion: those brought down are measured again)
      const px = ns.map((n) => {
        const room = n.getBoundingClientRect().width, tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let w = 0;
        while (tw.nextNode()) for (const m of tw.currentNode.data.matchAll(/\S+/g)) { rg.setStart(tw.currentNode, m.index); rg.setEnd(tw.currentNode, m.index + m[0].length); let x = 0; for (const r of rg.getClientRects()) x += r.width; w = Math.max(w, x); }
        return room > 0 && w > room ? Math.max(8, Math.floor(parseFloat(getComputedStyle(n).fontSize) * room / w * 10) / 10) : 0;
      });
      ns = ns.filter((n, i) => { if (px[i]) n.style.fontSize = px[i] + 'px'; return px[i] > 8; });
    }
  },
  // ---------------------------------------------------------------- screen management
  show(name, data) {
    UI.closeModal();
    Input.capturing = null; // never leave a key rebind armed on another screen
    // notifications in a panel stay when the same screen is shown again (pass BT1: the menu lost them); otherwise they
    // close with their screen, as they have been seen (pass BU3: the results' ones followed the player into the menu)
    const carry = UI._inl && UI._inl.isConnected && UI.current === name ? [...UI._inl.children] : [];
    UI.root.textContent = '';
    if (UI.current === 'revive' && name !== 'revive' && typeof Ads !== 'undefined') Ads.cancelReward?.();
    Main._stale = false; UI.current = name; UI.data = data; UI._inl = null; UI.ret = null; // (openAccount sets it again after showing the account screen)
    if (typeof Ads !== 'undefined') Ads.update(); // banners only on menus, pause and results (2.1; nothing without an ad provider)
    for (const c of ['photo', 'replay']) $('#app').classList.toggle(c, name === c); $('#app').classList.toggle('dress', name === 'studio');
    { const T = document.getElementById('toasts'); if (T) { T.classList.toggle('below-rank', name === 'menu'); T.classList.toggle('low', name === 'results'); } } // clear of the Ranked / Unranked switch; on the results at the bottom, where they do not cover the online rank (up to 2.3.0)
    if (Main.state === 'menu' || (!Main.run && name !== 'nogl')) Render.camMode = name === 'menu' || name === 'studio' ? 'showcase' : 'follow';
    const build = SCREENS[name]; if (!build) { UI.shown(); return; }
    let node;
    try { node = build(data || {}); } catch (e) { Log.err(e, 'screen ' + name); node = SCREENS.error({ msg: `The ${name} screen failed to open: ${e.message}` }); }
    node.classList.add('screen');
    node.id = node.id || name;
    UI.root.append(node);
    if (name === 'menu') { Race.tidy(); Newer.show(); Newer.look(); } // (a newer version of the game: main.js)
    // on a phone the system's Back leads from a screen of the main menu to the menu, as it does in a run (it left the game, up to 2.3.0)
    // (not from a friend's challenge that has opened this page: from there Back leads to where the link was)
    if (Main.state === 'menu' && !['nogl', 'error'].includes(name) && !(data && data.first)) { if (name === 'menu') Main.releaseBack(); else Main.guardBack(); }
    UI.fitLines(node); UI.toastsClear();
    // on a phone the results and pause screens fill the screen: notifications go into the panel, at its top, in the flow
    // (those already showing move in), and stay until the screen closes, so they cover nothing (passes BQ7, BR5)
    // (on results below Retry / Same seed / Menu, which stay above the fold in landscape, pass BS1; on the main menu right
    // under Play, where they are seen without scrolling, cover nothing and never push Play down, passes BS2, BT1; on pause at the top)
    // (results and pause up to tablet width, where the centred panel meets the floating notifications at the top right)
    if ((name === 'results' || name === 'pause' || name === 'menu' || name === 'race') && matchMedia(name === 'menu' || name === 'race' ? '(max-width: 760px), (max-height: 500px)' : '(max-width: 900px), (max-height: 500px)').matches) {
      const panel = node.querySelector('.panel');
      const main = name === 'results' && panel && (panel.querySelector('.res-tip') || panel.querySelector('.res-main')); // right under Restart / Main menu (pass BX b-0), and the line for somebody new
      if (panel) { UI._inl = el('div', { class: 'inline-toasts', role: 'status' }); if (main) main.after(UI._inl); else if (name === 'race') panel.querySelector('.race-do').append(UI._inl); else if (name === 'menu' && panel.querySelector('#nav-play')) panel.querySelector('#nav-play').after(UI._inl); else panel.prepend(UI._inl); UI._inl.append(...carry); for (const t of [...$('#toasts').children]) { UI._inl.append(t.cloneNode(true)); t.remove(); } }
    }
    // (notifications that moved into the panel made it taller: where that brings a scrollbar the fitted lines have less
    // room than when they were measured above. Review of the 2.1.7 work)
    if (UI._inl && UI._inl.children.length) UI.fitLines(node);
    // a tab press rebuilds the screen: focus stays on the chosen tab, not on Back (pass CU b-P3-3)
    const f = (data && data.focusTab && node.querySelector('.seg .btn.on')) || (data && data.focusSel && node.querySelector(data.focusSel)) || (data && data.focusAt >= 0 && node.querySelectorAll(UI.CONTROLS)[data.focusAt]) || node.querySelector('[data-autofocus]') || [...node.querySelectorAll('.btn.primary')].find((b) => !b.closest('[hidden]')) || node.querySelector('.btn');
    if (f && !Input.isTouch()) setTimeout(() => { if (!UI.modal) { UI.focus(f); if (!(data && (data.stay || data.focusAt >= 0))) UI.into(f); } }, 30); // (a dialog that has opened since has the focus)
    UI.shown();
  },
  CONTROLS: 'button, input, select, textarea, summary, a, [tabindex="0"]',
  // the open screen built again after a choice in it (a theme renamed, a duration, a course loaded): its place in the list, the
  // open sections and the focus stay as they are. (Each of these choices went back to the top and closed the sections, up to 2.3.0)
  again() {
    const old = UI.root.querySelector('.screen'), body = () => UI.root.querySelector('.wide > .body'), top = (body() || {}).scrollTop || 0;
    const at = old ? [...old.querySelectorAll(UI.CONTROLS)].indexOf(document.activeElement) : -1, open = [...UI.root.querySelectorAll('details')].map((d) => d.open);
    UI.show(UI.current, Object.assign({}, UI.data, { stay: true, focusAt: at, focusSel: null, focusTab: false }));
    UI.root.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
    if (body()) body().scrollTop = top;
  },
  // brings something into view within its own list. (scrollIntoView would move a page the game is embedded in as well)
  into(node) {
    const b = node && node.closest('.wide > .body, .studio .side .body'); if (!b) return;
    const r = node.getBoundingClientRect(), q = b.getBoundingClientRect();
    if (r.bottom > q.bottom || r.top < q.top) b.scrollTop += r.height > q.height - 16 ? r.top - q.top - 8 : r.bottom > q.bottom ? r.bottom - q.bottom + 8 : r.top - q.top - 8;
  },
  // floating notifications keep clear of the title and Back (the Studio: Done) of the open screen: where they would cover
  // the heading they stand below it (up to 2.1.10 they covered both for 4 s, on phones on nearly every screen). Measured
  // within the screen, which moves up a little while it fades in. The newest is always whole: where several find no room
  // below the heading they stand as much higher as they need, and where the screen is too low even for that the oldest go.
  // Once below it they stay there: when the first of two ends, the other would find room above a heading that stands low,
  // and jumped over it while it was being read (review 2.1.11)
  toastsClear() {
    const T = document.getElementById('toasts'), h = UI.root && UI.root.querySelector('.wide > .head, .studio .head'), s = h && h.closest('.screen'); if (!T || !UI.root) return;
    const put = (y) => T.style.setProperty('--headbot', Math.max(0, Math.ceil(y)) + 'px'), box = () => T.getBoundingClientRect(), over = () => box().bottom - (UI.root.getBoundingClientRect().bottom - 8);
    // (a panel in the middle of the screen moves its heading up when it grows: the online board arrives after the screen. The
    // heading itself grows with the text size)
    const p = s && T.children.length ? h.parentElement : null; let low = false;
    if (UI._grow !== p) { UI._grow = p; UI._low = false; if (!UI._grows) UI._grows = new ResizeObserver(() => UI.toastsClear()); UI._grows.disconnect(); if (p) { UI._grows.observe(p); UI._grows.observe(h); } }
    if (!T.children.length) { put(0); return; } // (nor may its place be left behind: pop-ups in a run go below it)
    for (const t of T.children) t.classList.remove('gone');
    const place = () => {
      let y = 0; put(0);
      if (s) { const H = h.getBoundingClientRect(), up = s.getBoundingClientRect().top, B = box(); low = UI._low || (B.right > H.left && B.left < H.right && B.bottom > H.top - up && B.top < H.bottom - up); if (low) put(y = H.bottom - up + 6); }
      if (over() > 0) put(y - over()); return over() <= 1;
    };
    for (const t of [null, ...[...T.children].slice(0, -1)]) { if (t) t.classList.add('gone'); if (place()) break; }
    UI._low = low;
  },
  // the screen or dialog has changed: from now on the player can see it (not from the start of building it, which takes most
  // of a second on a slow device)
  shown() { if (UI.fingersAway()) UI.unzoom(); UI.shownAt = performance.now(); UI.trail.push({ at: UI.shownAt, scr: UI.current, modal: UI.modal }); if (UI.trail.length > 12) UI.trail.shift(); },
  // calls fill() when key() changes (day / ISO week) and tick() every second, while node is on the page
  onDayChange(node, fill, key, tick) {
    let k = key();
    const iv = setInterval(() => {
      if (!node.isConnected) return clearInterval(iv);
      const now = key(); if (now !== k) { k = now; fill(); }
      if (tick) tick();
    }, 1000);
    return iv;
  },
  // Programmatic focus is only allowed once the player has interacted when the game is embedded
  // in a cross-origin frame (Google Sites); focusing earlier makes the browser log errors.
  canFocus() {
    let top = true; try { top = window.top === window; } catch (e) { top = false; }
    return top || !navigator.userActivation || navigator.userActivation.hasBeenActive;
  },
  // a finger that scrolls a screen may begin on a slider: the browser moves the knob to the finger first and takes the gesture
  // over then (pointercancel). The slider goes back to where it was: a scroll turned the sound down or the picture coarse
  // without a word (up to 2.3.0). So does the quality preset, which any change in Graphics turns to Custom
  keepSliders() {
    let held = null; const G = () => Save.data.settings.gfx, beside = (r) => [...(r.closest('details, .body') || r).querySelectorAll('input[type=range]')].filter((x) => x !== r).map((x) => [x, x.value]); // (the starting speed pushes the maximum speed up)
    document.addEventListener('pointerdown', (e) => { const r = e.target; held = r && r.type === 'range' && e.pointerType !== 'mouse' ? [r, r.value, G().preset, Render.autoScale, beside(r), UI.current === 'studio' && Studio.mark()] : null; }, true);
    document.addEventListener('pointercancel', () => {
      const h = held; held = null; if (!h || !h[0].isConnected || h[0].value === h[1]) return;
      for (const [x, v] of [h, ...h[4]]) if (x.value !== v) { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }
      if (h[5]) h[5]();
      if (G().preset !== h[2]) { G().preset = h[2]; Render.autoScale = h[3]; Save.touch(); Main.applySettings(); UI.markPreset(); }
    }, true);
  },
  // the button of the quality preset in use is the one marked
  markPreset() { for (const b of document.querySelectorAll('#gfx-preset .btn')) { const on = b.textContent === GFX_NAMES[Save.data.settings.gfx.preset]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } },
  focus(node) { if (!node || !UI.canFocus()) return; try { node.focus({ preventScroll: true }); } catch (e) { /* ignore */ } },
  // the account screen, coming back to `from` (the run's results, the online boards) once signed in or on Back
  openAccount(from) { UI.show('account'); UI.ret = from || null; },
  back() {
    const c = UI.current;
    Sound.play('back');
    if (UI.modal) { UI.closeModal(); return; }
    if ((c === 'account' || c === 'android') && UI.ret) { const r = UI.ret; UI.ret = null; r(); return; }
    if (c === 'studio' && UI.Studio && UI.Studio.close) { UI.Studio.close(); return; }
    if (Main.state === 'paused') { if (c === 'pause') Main.resume(); else UI.show('pause'); return; }
    if (Main.state === 'replay') { Replay.close(); return; }
    if (c === 'results') { Main.quitToMenu(); return; }
    if (c === 'revive' || Main.state === 'revive') { Main.declineRevive(); return; } // no thanks: on to the results
    if (c === 'tutorial') { UI.show('menu'); return; }
    if (Main.state === 'over') { Main.quitToMenu(); return; } // never a menu over a finished run (pass CP b-F4)
    if (c && c !== 'menu' && Main.state !== 'playing') UI.show('menu');
  },
  // a back/close header used by most screens
  header(title, extra) {
    return el('div', { class: 'head' }, el('h2', { 'data-fit': 'word', text: title }), extra || null,
      el('button', { class: 'btn sm', onclick: () => UI.back(), 'aria-label': 'Back' }, '← Back'));
  },
  wide(title, ...body) { const o = title.title ? title : { title }; return el('div', { class: 'center dim' }, el('div', { class: 'panel wide' + (o.top ? ' top' : '') /* (hangs from the top: what changes in it moves nothing above) */ }, UI.header(o.title), el('div', { class: 'body' }, ...body))); },
  // Reader pages are a separate destination. Do not send seeds, sign-in links or player data.
  familyLink() {
    if (window.PD_FAMILY || window.PD_STANDALONE || !/^https?:$/.test(location.protocol)) return null;
    return el('a', { class: 'family-link', href: window.PD_GUIDE + 'play/', target: '_blank', rel: 'noopener noreferrer' }, 'Offline version');
  },
  siteLinks(compact = false) {
    if (window.PD_STANDALONE || !/^https?:$/.test(location.protocol)) return null;
    const link = (file, text) => el('a', { href: window.PD_GUIDE + file, target: '_blank', rel: 'noopener noreferrer' }, text);
    return el('nav', { class: 'site-links', 'aria-label': 'Game information (opens in a new tab)' },
      compact ? null : link('', 'Player guide'), compact ? null : UI.familyLink(), link('privacy.html', 'Privacy'), link('terms.html', 'Terms'),
      compact ? null : link('support.html', 'Support'));
  },
  // a notification: floating for 4 s, or in the open phone results / pause panel until it closes (UI.show)
  _putToast(t) {
    const box = UI._inl && UI._inl.isConnected ? UI._inl : $('#toasts');
    for (const o of box.children) if (o.textContent === t.textContent) o.remove();
    const long = Math.max(0, t.textContent.length - 90) * 70; // (a long one stands longer: that a challenge had arrived cut could be read for 3 s, behind the loading screen)
    box.append(t); if (box.id === 'toasts') { if (long) t.style.animationDuration = 4000 + long + 'ms'; setTimeout(() => { t.remove(); UI.toastsClear(); }, 4200 + long); } else UI.fitLines(); // (in the panel: its lines may have less room now)
    while (box.children.length > 3) box.firstChild.remove();
    if (box.id !== 'toasts') return;
    UI.toastsClear();
    // (the HUD is not built yet when a save write is refused while the save is being loaded: without the check the game did not start, review 2.1.6-A1)
    if (UI._hud && UI._hud.pops && UI._hud.pops.children.length) { UI._placePops(); UI._popFit(); } // below it, also for pop-ups already showing (pass BS3)
  },
  pieces: (...list) => list.map((t) => String(t).replace(/ /g, '\u00a0')).join(' · '), // a line that breaks only between its pieces
  // a short answer on the button that was pressed, for two seconds. (A notice stood out of view on a phone, and pushed the
  // buttons down under the finger, up to 2.3.0)
  said(b, text) {
    const hold = (w, pad) => Object.assign(b.style, { minWidth: w, maxWidth: w, paddingLeft: pad, paddingRight: pad });
    if (b._was == null) { b._was = b.textContent; hold(getComputedStyle(b).width, '2px'); /* (exactly: a part of a pixel more moved the buttons beside it, and a longer word the board below) */ b.setAttribute('aria-live', 'polite'); }
    clearTimeout(b._back); b.textContent = text; b._back = setTimeout(() => { b.textContent = b._was; hold('', ''); b._was = null; }, 2000);
  },
  // the kind of a run in words: the mode, the length of a Time Trial, unranked (and, with its results, the revives)
  // (up to 2.3.0 only the results said Unranked: the play screen, the pause menu and the last run did not)
  lastLabel(L) { const k = /^k:(u-|timetrial)/.test(L.k || '') ? L.k.slice(2) : ''; return k ? Modes.label(k) : MODES[L.mode] ? MODES[L.mode].name : L.mode; },
  // the keys set for some actions, each named once: "↑ / W / Space"
  firstKey(act) { const c = Save.data.settings.controls.keys[act].find(Boolean); return c ? keyName(c) : ''; }, // (for a label on a button)
  keyNames(...acts) { return [...new Set(acts.flatMap((a) => Save.data.settings.controls.keys[a] || []).filter(Boolean).map(keyName))].join(' / ') || '—'; },
  runLabel(run, sum) { return MODES[run.mode].name + (run.timeLimit ? ` ${run.timeLimit}s` : '') + (run.unranked ? ' · Unranked' : '') + (sum && sum.revives ? ` · ${sum.revives} revive${sum.revives > 1 ? 's' : ''}` : ''); },
  toast(msg, title) {
    const t = el('div', { class: 'toast' }, el('div', null, title ? el('b', { text: title }) : null, el('span', { text: msg })));
    UI._putToast(t);
  },
  // Custom → Course codes: name, per-course best, copy code / link, load a code
  coursePanel(C) {
    const name = el('input', { type: 'text', value: C.name || '', placeholder: 'Untitled course', maxlength: 32, 'aria-label': 'Course name' });
    name.addEventListener('change', () => { C.name = cpSlice(name.value, 32); name.value = C.name; Save.touch(); });
    // the best follows the rules as they are edited (sliders, seed, segments): see the Custom card's listeners
    const bestP = el('p', { class: 'small' });
    const updBest = () => { const best = Save.data.courseBests[CourseCode.key(C)]; bestP.textContent = best ? `Best on these rules: ${fmtNum(best.best)} (${fmtNum(best.dist)} m)` : 'No best on these rules yet.'; };
    updBest(); UI.updateCourseBest = updBest;
    const input = el('input', { type: 'text', placeholder: 'Paste a PC1. code or link', 'aria-label': 'Course code to load' });
    const load = () => {
      try {
        const r = CourseCode.decode(input.value);
        Object.assign(C, r.custom, { name: r.name }); Save.touch();
        UI.again(); UI.toast(`“${r.name || 'Untitled course'}” loaded into Custom`, 'Course loaded');
      } catch (e) { UI.toast(e.message, 'Could not load course'); Sound.play('error'); }
    };
    const code = () => CourseCode.encode(C, C.name || '');
    return el('details', null, el('summary', { text: 'Course code' }),
      el('p', { class: 'small muted', text: 'Share these rules as a code or link. Anyone who opens it gets the same course rules (and the same layout if a seed is set). Each set of rules keeps its own best.' }),
      W.field('Course name', name),
      bestP,
      el('div', { class: 'row' },
        el('button', { class: 'btn sm', onclick: async () => UI.toast((await copyText(code())) ? 'Course code copied' : 'Copy failed') }, 'Copy course code'),
        el('button', { class: 'btn sm', onclick: async () => UI.toast((await copyText(`${pageUrl()}?course=${code()}`)) ? 'Course link copied' : 'Copy failed') }, 'Copy course link')),
      W.field('Load a course', el('div', { class: 'row' }, input, el('button', { class: 'btn sm', onclick: load }, 'Load'))));
  },
  // cosmetic only: a small badge for daily-challenge streaks of 3+ days (gold from 7)
  streakBadge(n) { return n >= 3 ? el('span', { class: 'streak' + (n >= 7 ? ' gold' : ''), title: `Daily streak: ${n} days in a row`, text: `${n}-day streak` }) : null; },
  rewards(id) { return [[PATTERNS, 'pattern'], [TRAILS, 'trail'], [MATERIALS, 'material']].flatMap(([list, kind]) => list.filter((m) => m[4] === id).map((m) => `${m[1]} ${kind}`)); },
  rewardText(id) { const r = UI.rewards(id); return r.length ? ` Reward: ${r.join(', ')}.` : ''; },
  toastAch(a) {
    const rewards = UI.rewards(a[0]);
    const t = el('div', { class: 'toast' }, el('span', { html: Progress.icon(a, 34, true) }), el('div', null, el('b', { text: 'Achievement unlocked' }), el('span', { text: a[1] }),
      rewards.length ? el('small', { style: { display: 'block', opacity: 0.85 }, text: 'Reward: ' + rewards.join(', ') + ' (Studio)' }) : null));
    UI._putToast(t);
    Sound.play('achieve');
  },
  // dismiss the open dialog as if cancelled (its promise always settles)
  closeModal() { const m = UI.modal; if (m) { if (m._cancel) m._cancel(); else m.remove(); UI.modal = null; UI.shown(); } },
  // the screen shown last came by itself, not by a press (see the taps in init)
  byItself() { UI.aloneAt = UI.shownAt; },
  // open a dialog: keeps Tab inside it, Esc cancels, focus returns to where it was (after a button of the dialog as well: a list
  // built again afterwards went to its top, up to 2.3.0)
  _openModal(m, cancel) {
    UI.closeModal();
    const back = document.activeElement;
    m._back = () => { if (back && back.isConnected) try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }; m._cancel = () => { cancel(); m._back(); };
    m.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); UI.closeModal(); return; }
      if (e.key !== 'Tab') return;
      const f = [...m.querySelectorAll('button, input, select, textarea, [tabindex]')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    UI.modal = m; UI.root.append(m); UI.shown();
  },
  confirm(msg, ok = 'Confirm', danger = true) {
    return new Promise((res) => {
      const close = (v) => { m.remove(); if (UI.modal === m) { UI.modal = null; UI.shown(); } m._back(); res(v); };
      const m = el('div', { class: 'screen center dim', style: { zIndex: 20 }, role: 'dialog', 'aria-modal': 'true', 'aria-label': String(ok), 'aria-describedby': 'dlg-msg' }, // named (pass CK b-P4)
        el('div', { class: 'panel dialog' }, el('p', { text: msg, id: 'dlg-msg' }),
          el('div', { class: 'row end' }, el('button', { class: 'btn', onclick: () => close(false) }, 'Cancel'), el('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => close(true) }, ok))));
      UI._openModal(m, () => close(false));
      setTimeout(() => UI.focus(m.querySelector('.btn')), 20);
    });
  },
  // a picture for the player to keep, on a phone without a sheet to pass it to (UI.give): held with a finger, the browser offers to save it
  picture(url, load, closed) {
    const close = () => { m.remove(); if (UI.modal === m) { UI.modal = null; UI.shown(); } m._back(); closed(); };
    const msg = el('p', { text: 'Press and hold the picture to save it.', id: 'dlg-msg', role: 'status' }); // (Download answers here: in an app's own browser it may end nowhere)
    const m = el('div', { class: 'screen center dim', style: { zIndex: 20 }, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your picture', 'aria-describedby': 'dlg-msg' },
      el('div', { class: 'panel dialog' }, msg, el('img', { class: 'keep', src: url, alt: 'Your picture' }),
        el('div', { class: 'row end' }, el('button', { class: 'btn', id: 'picture-load', onclick: () => { msg.textContent = (load() ? 'Download requested. If nothing arrives, press' : 'Your browser blocked the download. Press') + ' and hold the picture to save it.'; } }, 'Download'), el('button', { class: 'btn primary', onclick: close }, 'Done'))));
    UI._openModal(m, close); setTimeout(() => UI.focus(m.querySelector('.btn.primary')), 20);
  },
  prompt(title, value, okLabel = 'Save') {
    return new Promise((res) => {
      const inp = el('input', { type: 'text', value: value || '', maxlength: 40, 'aria-label': title, style: { width: '100%' } });
      const close = (v) => { m.remove(); if (UI.modal === m) { UI.modal = null; UI.shown(); } m._back(); res(v); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') close(inp.value.trim()); });
      const m = el('div', { class: 'screen center dim', style: { zIndex: 20 }, role: 'dialog', 'aria-modal': 'true', 'aria-label': String(title) },
        el('div', { class: 'panel dialog' }, el('h3', { text: title, style: { marginTop: 0 } }), inp,
          el('div', { class: 'row end', style: { marginTop: '12px' } }, el('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), el('button', { class: 'btn primary', onclick: () => close(inp.value.trim()) }, okLabel))));
      UI._openModal(m, () => close(null));
      setTimeout(() => { UI.focus(inp); inp.select(); }, 20);
    });
  },
  flash(color) {
    const f = el('div', { style: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, background: color, opacity: 0.5, pointerEvents: 'none', transition: 'opacity .5s', zIndex: 4 } });
    $('#app').append(f); requestAnimationFrame(() => { f.style.opacity = 0; }); setTimeout(() => f.remove(), 600);
  },
  // running as an installed / home-screen app (refinement E1)
  // (display-mode: fullscreen) also matches an ordinary tab in element fullscreen, so it counts only outside that (pass BY b-3)
  standalone() { if (App.inside) return true; try { const q = (m) => !!window.matchMedia && matchMedia(m).matches; return navigator.standalone === true || q('(display-mode: standalone)') || (q('(display-mode: fullscreen)') && !(document.fullscreenElement || document.webkitFullscreenElement)); } catch (e) { return false; } },
  // iPhone / iPad Safari in a browser tab: no install prompt exists there, only Share → Add to Home Screen
  // (iPadOS reports a Mac, so a touch Mac counts as an iPad)
  // where an emailed sign-in link cannot finish: it opens in the browser, whose storage this page does not share — the
  // iPhone / iPad Home Screen app (its own storage) and a page embedded from another site (partitioned storage) (pass CK b-P3)
  linkBlocked() {
    const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (ios && UI.standalone()) return 'Sign-in links open in Safari, and the Home Screen app keeps its own storage, so a link cannot sign this app in. Sign in from Safari to play on the online board there.';
    // a Mac Safari "Add to Dock" web app keeps its own storage too (pass CL b-P4)
    const macSafari = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(ua);
    if (macSafari && UI.standalone()) return 'Sign-in links open in Safari, and the Dock app keeps its own storage, so a link cannot sign this app in. Sign in from Safari to play on the online board there.';
    if (App.inside) return 'Sign-in links open in your browser, and this app keeps its own storage, so a link cannot sign the app in. Sign in with a username and password instead.';
    let cross = false; try { cross = window.top !== window && !window.top.location.href; } catch (e) { cross = true; }
    if (cross) return 'Sign-in links open in a new browser tab, which this embedded page cannot share a sign-in with. Open the game on its own page to sign in.';
    return '';
  },
  iosBrowser() {
    // Safari itself only: not Chrome / Firefox / Edge / Opera / Google app / in-app browsers, not inside an embed (it would add
    // the host page), not the one-file copy (no manifest or offline cache) (pass BY b-2)
    const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    let top = true; try { top = window.top === window; } catch (e) { top = false; }
    return ios && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|FBAN|FBAV|Instagram|Line\/|Snapchat|Twitter|DuckDuckGo/.test(ua)
      && top && !window.PD_STANDALONE && !UI.standalone() && /^https?:$/.test(location.protocol);
  },
  // iPhone Safari has no element fullscreen at all: its Fullscreen buttons are left out rather than shown and failing
  canFullscreen() { const a = document.documentElement; return !App.inside && !!(/* the Android app has the whole screen already */ a.requestFullscreen || a.webkitRequestFullscreen); },
  // a touchscreen with no mouse or trackpad (keyboard labels and keyboard-only help are hidden there, class .fingers): no hover with a coarse pointer, or (pass BP6: some phones report hover) a coarse
  // primary pointer and no fine pointer at all. A tablet with a trackpad has a fine pointer and keeps the computer options.
  // On Android the browser's word about a mouse is worth nothing: Samsung's phones tell those older than Chrome 149 of one that they do not have (in old ones their
  // touchscreen passes for one), and newer ones (133 already) name the finger first even where a mouse is in use. There a mouse counts once it has moved (2.4.0), and as long as it is there.
  mouse: false,
  touchOnly() {
    if (!window.matchMedia) return false; const q = (m) => matchMedia(m).matches;
    if (UI.android()) return !(UI.mouse && q('(any-pointer: fine)'));
    return q('(hover: none) and (pointer: coarse)') || (q('(pointer: coarse)') && !q('(any-pointer: fine)'));
  },
  // a phone or tablet with Android and a touchscreen: it has a Back of its own, whatever else is in use. (A tablet whose browser asks for pages as a computer does says at least that a finger comes first)
  android() { const ua = navigator.userAgent; return /Android/.test(ua) ? navigator.maxTouchPoints > 0 : /X11; Linux/.test(ua) && !!window.matchMedia && matchMedia('(pointer: coarse)').matches; },
  fullscreen() {
    if (App.inside) return; try {
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { const a = $('#app'); const fn = a.requestFullscreen || a.webkitRequestFullscreen; if (!fn) throw new Error('no fullscreen'); const r = fn.call(a); if (r && r.catch) r.catch(() => UI.toast('Fullscreen is not allowed here — open the game in its own tab.')); }
    } catch (e) { UI.toast('Fullscreen is not available in this browser frame.'); }
  },
  applyColors(c, r) {
    const s = document.documentElement.style, G = UI.grounds(c, r.uiAlpha), light = G.light, day = G.day;
    s.setProperty('--accent', c.menuAccent); s.setProperty('--hud', G.hud ? c.score : c.hudAccent); s.setProperty('--btn', c.button);
    s.setProperty('--score', c.score); s.setProperty('--speedo', G.speedo ? '#ffffff' : c.speedo); s.setProperty('--combo', G.combo ? '#ffffff' : c.hudAccent); s.setProperty('--text', G.text || c.text); s.setProperty('--panel', c.panel);
    s.setProperty('--ui-alpha', r.uiAlpha);
    // text boxes: darker than the panel, as always; a theme with dark text gets a light box instead (2.1.10)
    s.setProperty('--field', light ? '#ffffffa6' : '#0006'); s.setProperty('--field-line', light ? '#00000059' : '#ffffff33');
    s.setProperty('--tile', light ? '#0000000f' : '#0003'); s.setProperty('--tile2', light ? '#0000001a' : '#0004'); // boxes inside a panel: dirty grey on the ten light themes, up to 2.3.0
    // over a light sky (the score is dark there): the wallet's gold needs a darker ground, dark letters a light glow (2.0:1 and 1.0:1, up to 2.3.0)
    s.setProperty('--pill', day ? '#000a' : '#0006'); s.setProperty('--shade', day ? '#fffa' : '#000a');
    s.setProperty('--off', light ? '#00000073' : '#ffffff2a'); // a switched-off switch: on a light panel it was white on white (2.1.10)
    if (G.big) s.setProperty('--big', G.text || c.text); else s.removeProperty('--big');
    s.setProperty('--on-accent', G.accent); s.setProperty('--on-btn', G.btn || G.text || c.text);
    document.documentElement.classList.toggle('dim-accent', G.dim);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', c.sky);
  },
  // Which colour the letters take on their grounds. In a theme whose colours cycle that is judged once, for the whole turn: by the
  // colour of the moment letters turned from one colour to another and back in every turn (Play and the headings up to 2.1.10)
  grounds(c, alpha = 0.86) {
    const T = Main.theme, K = (T && T.rainbow && T.rainbow.keys) || [], A = Save.data.settings.access, P = A.contrastProtect || A.highContrast, sig = K.length ? JSON.stringify([T.colors, K, P, alpha]) : '';
    if (sig && UI._grounds && UI._grounds.sig === sig) return UI._grounds;
    const all = (protect) => Array.from({ length: 24 }, (_, i) => Themes.resolve(T, i / 6 / (T.rainbow.speed || 0.6), protect)), turn = sig ? all(P) : [c];
    const k = Color.contrast, low = (f) => Math.min(...turn.map(f)), dark = (key) => low((x) => k(x[key], '#000000')) < low((x) => k(x[key], '#ffffff')); // (letters that dark stand on a light ground)
    const G = { sig, light: false, day: false, accent: '#0b0816', btn: null, text: null, dim: false, big: false, hud: false, speedo: false, combo: false };
    try {
      // where contrast protection would have to change the text for a part of the turn: one colour for all of it (white, black and back)
      if (P && (K.includes('panel') || K.includes('text')) && Math.min(...all(false).map((x) => k(x.text, x.panel))) < 5) G.text = low((x) => k('#ffffff', x.panel)) >= low((x) => k('#0b0816', x.panel)) ? '#ffffff' : '#0b0816';
      G.light = G.text ? G.text !== '#ffffff' : dark('text');
      G.day = dark('score');
      // on the accent colour (Play, the chosen switch side, tags): dark as always, white where the accent itself is dark (Whiteout: pass 2.1.4-B)
      if (low((x) => k('#0b0816', x.menuAccent)) < low((x) => k('#ffffff', x.menuAccent))) G.accent = '#ffffff';
      // the label of a button: the theme's text colour, or white or nearly black where that cannot be read on the button colour (own
      // colours, above all "Randomise everything": white on white in every menu, up to 2.3.0)
      if (low((x) => k(G.text || x.text, x.button)) < 3) G.btn = low((x) => k('#ffffff', x.button)) >= low((x) => k('#0b0816', x.button)) ? '#ffffff' : '#0b0816';
      // high contrast draws panels black: an accent with little contrast against black is replaced by white there (style sheet, review 2.1.6-B7)
      G.dim = low((x) => k(x.menuAccent, '#000000')) < 4.5;
      // the score in large digits (results, revive offer, a friend's challenge): in the colour of the text where the accent is pale on its
      // panel, which lets some of the picture behind it through, darkened by 45 % (8 of the ten light themes, up to 2.4.0: 1.7:1 in Citrus Pop)
      const on = (x, col) => Math.min(...[x.sky, x.horizon].map((y) => k(col, Color.mix(Color.mix(y, '#000000', 0.45), x.panel, alpha))));
      G.big = !K.includes('menuAccent') && low((x) => on(x, x.menuAccent)) < 3.5 && low((x) => on(x, G.text || x.text) - on(x, x.menuAccent)) > 0;
      // the texts over the sky (pop-ups, "Best", timer, 3-2-1): the theme's own colour where it can be read there, else that of the
      // score, which each theme chooses for its sky. In 14 of the 50 themes the pop-ups were nearly the colour of the horizon behind
      // them (Prism 2.0:1, Tropical Sunset 1.3:1, up to 2.3.0). A colour that cycles itself stays as it is, here and below
      G.hud = !K.includes('hudAccent') && low((x) => Math.min(k(x.hudAccent, x.horizon), k(x.hudAccent, Color.mix(x.sky, x.horizon, 0.5)))) < 3.2;
      // the speed and the combo lie on the course, often in the same colour (green on green: 1.3:1, up to 2.3.0): they stand on a dark
      // ground, as the wallet does, in the theme's own colour where that can be read on it, else white
      const dull = (key) => !K.includes(key) && low((x) => Math.min(...['trackPrimary', 'trackSecondary', 'boost'].map((g) => k(x[key], Color.mix(x[g], '#000000', 0.53))))) < 2.6;
      G.speedo = dull('speedo'); G.combo = dull('hudAccent');
    } catch (e) { /* (an own colour that cannot be read as one) */ }
    return (UI._grounds = G);
  },
  touchButtons() {
    // phones and tablets (touch only) play by touch alone: the sphere follows the finger, swipe up jumps, swipe down in the
    // air fast-falls; no gameplay buttons and no button option (owner request 2026-12-17). The saved choice is kept for
    // computers: there On-screen buttons (Automatic / Always / Never) works as before, mouse arrows included.
    const mode = UI.touchOnly() ? 'off' : Save.data.settings.controls.touchButtons;
    // steering buttons only when set to Always (desktop / mouse layout unchanged); a touchscreen laptop keeps them on Automatic
    const steerBtns = mode === 'on' || (mode === 'auto' && Input.isTouch() && matchMedia('(pointer: fine)').matches);
    const anyBtn = mode !== 'off'; // Never hides every button; swipes still jump and fast-fall (pass BD-b1)
    const jumpBtn = anyBtn && Save.data.settings.controls.manualJump !== false && (steerBtns || Input.isTouch());
    // fast fall has its own button: it works with Manual jump off too
    const dropBtn = anyBtn && Save.data.settings.controls.fastFall !== false && (steerBtns || Input.isTouch());
    UI.showTouch = steerBtns || jumpBtn || dropBtn;
    const tp = $('#touchpad');
    const runNoJump = !!(Main.run && Main.run.P && Main.run.P.jump === false); // the No-Jump Challenge
    tp.classList.toggle('zones', !steerBtns); tp.classList.toggle('nojump', !jumpBtn || runNoJump);
    tp.classList.toggle('nodrop', !dropBtn);
    tp.hidden = !(UI.showTouch && Main.playing());
    $('#app').classList.toggle('touchui', !!UI.showTouch); $('#app').classList.toggle('fingers', UI.touchOnly());
  },
  // gamepad focus navigation
  padNav(dir, h) {
    const scr = UI.modal || UI.root.lastElementChild; if (!scr) return;
    // left / right on a focused slider change its value (pass AL-b); horizontal is passed as h = -1 / 1
    const a = document.activeElement;
    if (h && a && a.type === 'range' && !a.disabled && scr.contains(a)) {
      const before = a.value; if (h < 0) a.stepDown(); else a.stepUp();
      if (a.value !== before) { a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); }
      return;
    }
    // <summary> is included so collapsed sections (Practice options, Custom rules, Course code) can be opened with A
    const items = $$('button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex="0"]', scr).filter((e) => e.offsetParent !== null);
    if (!items.length) return;
    let i = items.indexOf(a);
    // where the next control is far away, or there is none, the list moves by half a screen: Achievements have no control
    // among them and could not be scrolled at all, Statistics jumped over most of theirs (up to 2.3.0)
    if (i >= 0 && !h) {
      let b = scr.querySelector('.wide > .body, .tut > .body') || a.closest('.body') || scr; if (!(b.scrollHeight > b.clientHeight + 1)) b = scr;
      const q = b.getBoundingClientRect(), next = items[i + dir], r = next && next.getBoundingClientRect(), room = dir > 0 ? b.scrollHeight - b.clientHeight - b.scrollTop : b.scrollTop;
      if (room > 1 && (!next || (dir > 0 ? r.top - q.bottom : q.top - r.bottom) > q.height / 2)) { b.scrollTop += dir * Math.max(40, q.height / 2); return; }
    }
    if (!dir) dir = h;
    const to = i < 0 ? 0 : clamp(i + dir, 0, items.length - 1); if (to === i) return; // (at the end the list stays where it is)
    items[to].focus(); items[to].scrollIntoView({ block: 'nearest' });
  },
  padActivate() { const a = document.activeElement; if (a && a !== document.body && UI.root.contains(a)) { a.click(); return true; } return false; },

  // ---------------------------------------------------------------- HUD
  buildHud() {
    const H = UI._hud;
    H.score = el('div', { class: 'sc' }, '0'); H.sub = el('div', { class: 'sub' }); H.pb = el('div', { class: 'pb' });
    H.left = el('div', { class: 'hl-text' }); H.mode = el('div', { class: 'mode' }); H.timer = el('div', { class: 'timer' }); H.timer2 = el('div', { class: 'timer t2' }); H.fps = el('div', { class: 'fps' });
    H.wallet = el('div', { class: 'hud-wallet', title: 'Shard wallet' }); // the shard wallet, top left of the play screen (2.1.4)
    // also on the lift of a touch: a browser may make no click of a tap while another finger is down (pass BT)
    H.pause = el('button', { class: 'hud-pause', 'aria-label': 'Pause', onclick: () => Main.pause(), onpointerup: (e) => { if (e.pointerType === 'touch') Main.pause(); } }, 'II');
    H.v = el('span', { class: 'v' }, '0'); H.vbar = el('i');
    H.combo = el('div', { class: 'combo' });
    H.pops = el('div', { id: 'pops' });
    UI.hudEl.append(
      el('div', { class: 'hud-top' }, H.lbox = el('div', { class: 'hud-left' }, H.wallet, H.timer, H.left, H.fps), H.sbox = el('div', { class: 'hud-score' }, H.timer2, H.score, H.sub, H.pb, H.mode), H.rbox = el('div', { class: 'hud-right' }, H.pause)),
      H.speedo = el('div', { class: 'speedo' }, el('div', null, H.v, el('span', { class: 'u' }, ' km/h')), el('div', { class: 'bar' }, H.vbar)),
      H.combo, H.pops);
  },
  // pop-ups belong to one run: a quick quit-and-replay must not show the last run's "Go!" over the countdown (pass BV9)
  clearPops() { if (UI._hud && UI._hud.pops) { UI._hud.pops.replaceChildren(); UI._hud.pops.style.top = ''; } },
  // Two fingers zoom a menu. In a run, a replay and photo mode every finger belongs to the game, and the page stayed as it was, zoomed
  // in, with no way back (up to 2.5.1). No browser has a call for it. Safari: a page that stands at the smallest scale it may have goes along
  // when that is lowered; Chromium: the page begins anew when its first scale changes. (By widths: with Safari's own page zoom the scale is never 1)
  // (and a browser brings the zoom back with an entry of its history: Back in a run, or a run started right behind the menu, main.js)
  // (a dialog over photo mode or a replay, the picture to keep, is there to be looked at: zoomed as one likes)
  fingersAway: () => !UI.modal && (!UI.current || /^(countdown|photo|replay)$/.test(UI.current)),
  unzoom() {
    const m = document.querySelector('meta[name=viewport]'), v = window.visualViewport, z = v ? document.documentElement.clientWidth / v.width : 1;
    if (!m || !(z > 1.01) || UI._zoomT) return;
    const own = m.content; m.content = `${own}, minimum-scale=${z}, maximum-scale=${z}`; m.content = own.replace('initial-scale=1', 'initial-scale=1.0002');
    UI._zoomT = setTimeout(() => { UI._zoomT = 0; m.content = own; }, 100);
  },
  hud(on) {
    UI.hudEl.hidden = !on;
    if (!on) UI.clearPops();
    $('#toasts').classList.toggle('below-hud', !!on); // keep notifications clear of the pause button
    UI._hud.cache = {};
    $('#touchpad').hidden = !(on && UI.showTouch);
    $('#app').classList.toggle('theater', !!Save.data.settings.theater);
  },
  _set(k, node, v) { const c = UI._hud.cache || (UI._hud.cache = {}); if (c[k] !== v) { c[k] = v; node.textContent = v; } },
  // the mode / ghost line: the ghost gap in a span of its own that never shrinks, the mode name after it, cut short with
  // an ellipsis if the line is too long (pass BP4)
  _setLine(k, node, gap, rest, join = '\u00a0· ') {
    const c = UI._hud.cache || (UI._hud.cache = {}), v = gap + '|' + rest; if (c[k] === v) return; c[k] = v;
    node.replaceChildren(...(gap ? [el('span', { class: 'g' }, gap)] : []), ...(rest ? [el('span', { class: 'm' }, (gap ? join : '') + rest)] : []));
  },
  updateHud(run, fps) {
    if (UI.hudEl.hidden) return;
    const H = UI._hud, st = run.st;
    const score = Scoring.score(run);
    UI._set('score', H.score, fmtNum(score));
    // the wallet as it will be when this run is banked: what is saved plus the shards of this run, where the run counts (Progress.have)
    { const n = Progress.have(run), cut = (v) => String(Math.floor(v * 10) / 10); // from 100,000 a short form, rounded down, so the pill stays clear of the score (pass 2.1.4-A1)
      UI._set('wallet', H.wallet, '◆ ' + (n < 1e5 ? fmtNum(n) : n < 1e6 ? Math.floor(n / 1e3) + 'K' : n < 1e9 ? cut(n / 1e6) + 'M' : '1B')); }
    UI._set('sub', H.sub, `${fmtNum(Math.floor(run.dist))} m · ${fmtTime(run.time)}`); // whole metres, as results and records (pass AH)
    const rec = run.courseKey ? (Save.data.courseBests || {})[run.courseKey] : Save.data.records[run.key];
    const pb = run.unranked ? (rec ? rec.best : 0) : run.mode === 'daily' ? Progress.dailyBest(run.dailyKey) : run.mode === 'weekly' ? Progress.weeklyBest(run.weekKey) : rec ? rec.best : 0;
    if (run.race) Race.watch(run, score);
    UI._set('pb', H.pb, run.race ? Race.goal(run.race, score) : run.mode === 'practice' ? 'Practice — not recorded' : run.debugUsed ? 'Developer tools — not recorded' : !pb ? (run.mode === 'daily' || run.mode === 'weekly' ? '' : UI.runLabel(run)) /* the mode line names those (pass BT3) */ : score > pb ? 'New best!' : `${run.unranked ? 'Unranked best' : 'Best'} ${fmtNum(pb)}`);
    if (run.timeLimit) { const left = Math.max(0, Math.round((run.timeLimit - run.time) * 1e6) / 1e6); /* no float error below exact tenths (pass AW) */ UI._set('timer', H.timer, fmtTime(left)); H.timer.classList.toggle('low', left < 10); H.timer2.classList.toggle('low', left < 10); } else UI._set('timer', H.timer, '');
    if (H.timer2.textContent !== H.timer.textContent) H.timer2.textContent = H.timer.textContent; // the copy shown above the score when stacked
    let gap = '', whose = '';
    if (run.race && Render.ghost && st.alive) [gap, whose] = Race.gap(run.race, Math.round(st.s - Render.ghost[0])); // (a long name loses its end, never the metres)
    else if (run.ghost && Render.ghost && st.alive) { /* no gap once the run has crashed (pass AX) */ const d = Math.round(st.s - Render.ghost[0]); gap = d === 0 ? 'Level with ghost' : `${fmtNum(Math.abs(d))} m ${d > 0 ? 'ahead of' : 'behind'} ghost`; /* ("Ghost: 12 m behind" stood there while the ghost was in front, up to 2.3.0) */ }
    // the ghost gap first: where the line is cut short with an ellipsis, it is the mode name that loses letters (pass BP4)
    const name = run.mode === 'practice' ? (run.checkpoints ? `Checkpoints ${run.cps.length - 1}` : '') : run.mode === 'daily' || run.mode === 'weekly' ? (run.mode === 'daily' ? 'Daily challenge' : 'Weekly: ' + Modes.weeklyTwist(run.weekKey).name) + (run.unranked && !pb ? ' · Unranked' : '') /* (else it stands before the best) */ : '', mn = gap && H.short === run ? '' : name;
    // on a narrow screen the mode / ghost line sits under the score instead of beside it, where it ran under the score (pass BO)
    for (const [k, n] of [['left', H.left], ['mode', H.mode]]) UI._setLine(k, n, gap, whose || mn, whose ? '\u00a0' : undefined);
    const kmh = Math.floor(st.vs * KMH); // rounded down like every speed shown (pass AY)
    UI._set('v', H.v, String(kmh));
    // Quantise to half a percent, including both endpoints. The fill never changes layout.
    const fill = Math.round(clamp(st.vs / Math.max(1, run.P.vmax * 1.3), 0, 1) * 200) / 200;
    if (H._fill !== fill) { H._fill = fill; H.vbar.style.transform = 'scaleX(' + fill + ')'; }
    const boosted = st.boostT > 0;
    if (H._boosted !== boosted) { H._boosted = boosted; H.vbar.classList.toggle('boosted', boosted); }
    UI._set('combo', H.combo, run.combo > 1 ? `×${run.mult.toFixed(2)}` : '');
    // Follow the simulation's four-second window, including pauses and slow motion.
    if (run.combo > 1) {
      const remaining = Math.ceil(clamp(run.comboT / 4, 0, 1) * 100);
      if (H._comboPct !== remaining) {
        H._comboPct = remaining;
        H.combo.style.setProperty('--remaining', remaining / 100);
      }
    }
    UI._set('fps', H.fps, Save.data.settings.gfx.showFps ? `${Math.round(fps)} FPS` : '');
    // (where the name of the mode is not whole beside the distance it is left out, for the rest of the run: "Daily c…" said nothing)
    if (UI.hudFit(H) && gap && mn && [H.left, H.mode].some((n) => { const m = n.querySelector('.m'); return m && m.scrollWidth > m.clientWidth && m.clientWidth; })) H.short = run;
  },
  // Lays the HUD out from measurements (pass BO: fixed offsets let the mode / ghost line, the timer, the score, the
  // speedometer and the combo overlap on phones, at large HUD scales and with long scores). Runs only when something
  // that changes the layout changes: text lengths, the viewport, the scales or the touch layout.
  hudFit(H) {
    const A = Save.data.settings.access, app = $('#app');
    // The stage fills #app. Use its cached viewport to avoid flushing layout after HUD text writes.
    const key = [H.score.textContent.length, H.sub.textContent.length, H.pb.textContent.length, H.left.textContent.length, H.timer.textContent.length, H.fps.textContent.length, H.wallet.textContent.length,
      H.combo.textContent ? 1 : 0, Render.W, Render.H, A.hudScale, A.textSize, app.classList.contains('touchui')].join();
    if (H._fit === key) return false; H._fit = key;
    const hud = UI.hudEl, box = (e) => e.getBoundingClientRect(), gap = 8;
    const btns = [...document.querySelectorAll('#touchpad .tbtn')].map(box).filter((r) => r.height);
    const hit = (r) => r.height && btns.some((t) => r.right > t.left && r.left < t.right && r.bottom > t.top && r.top < t.bottom);
    // a screen too short for the chosen HUD scale (a small phone in landscape at 160 %): the HUD steps down in size (to 60 %
    // at most) until the top bar, speedometer, combo and any touch buttons no longer meet
    hud.style.removeProperty('--hs');
    for (let hs = Number(A.hudScale) || 1, k = 0; ; k++) {
      const clash = UI._hudFit(H, hs, box, gap, hit);
      if (!clash || hs <= 0.6 || k > 8) break;
      hs = Math.max(0.6, hs * 0.9); hud.style.setProperty('--hs', hs.toFixed(3));
    }
    return true;
  },
  _hudFit(H, hs, box, gap, hit) {
    const app = $('#app'), hud = UI.hudEl;
    hud.classList.remove('stack', 'stack-t', 'wlow', 'pbwrap'); hud.style.removeProperty('--wtop'); hud.style.setProperty('--scfit', '1'); hud.style.removeProperty('--subfit'); hud.style.removeProperty('--pbfit'); hud.style.removeProperty('--modew'); hud.style.removeProperty('--combotop'); hud.style.removeProperty('--speedotop'); hud.style.removeProperty('--vs'); hud.style.removeProperty('--scx');
    const R0 = box(app); let L = box(H.lbox), S = box(H.sbox), R = box(H.rbox);
    // the mode / ghost line moves under the score, and the Time Trial timer above it, when they would run into the score
    // (in a friend's race always: it changed sides whenever it grew by a letter, and what the race is about stands together there)
    const race = !!(Main.run && Main.run.race); hud.classList.toggle('race', race);
    if (H.left.textContent && (L.right > S.left - gap || race)) { hud.classList.add('stack'); L = box(H.lbox); }
    if (H.timer.textContent && L.right > S.left - gap) { hud.classList.add('stack', 'stack-t'); L = box(H.lbox); S = box(H.sbox); }
    // the score block (score digits, and the mode line when it is under the score) fits between the left column and the
    // pause button: the line is cut short with an ellipsis, the digits shrink down to 45 %
    // centred if it fits; otherwise centred in the free space between the left column (or the screen edge) and the pause button
    const fitScore = () => {
      hud.style.setProperty('--scfit', '1'); hud.style.removeProperty('--scx'); hud.style.removeProperty('--modew'); L = box(H.lbox); S = box(H.sbox); R = box(H.rbox); // (R as well: a long line at the left squeezed the pause button until it moved under the score, and the score was given up to 8 px too much, up to 2.3.0)
      const side = Math.max(L.width ? L.right - R0.left : 0, R.width ? R0.right - R.left : 0) + gap;
      const lo = L.width ? L.right + gap : R0.left + Math.max(gap, parseFloat(getComputedStyle(H.lbox.parentNode).paddingLeft) || 0), hi = R.width ? R.left - gap : R0.right - gap;
      let avail = Math.max(60, R0.width - 2 * side);
      hud.style.setProperty('--modew', Math.floor(avail / hs) + 'px'); S = box(H.sbox);
      // (also where a line of text needs the room: "Practice — not recorded" stood on three lines beside free space, 2.1.11)
      if ((S.width > avail || [H.sub, H.pb].some((e) => e.scrollWidth > e.clientWidth)) && hi - lo > avail) { avail = hi - lo; hud.style.setProperty('--scx', Math.round((lo + hi) / 2 - R0.left) + 'px'); hud.style.setProperty('--modew', Math.floor(avail / hs) + 'px'); S = box(H.sbox); }
      let fit = 1;
      if (S.width > avail) { fit = Math.max(0.45, 1 - (S.width - avail) / box(H.score).width); hud.style.setProperty('--scfit', String(fit.toFixed(3))); S = box(H.sbox); }
      // (and the distance / time line whole: it is capped to the room, so the block "fitted" with the line cut short, review 2.1.6-A3;
      // the line below it at 80 % of its size at least, or the wallet makes room for it, too: 2.1.11)
      return fit >= 0.8 && S.width <= avail + 0.5 && (!L.width || S.left >= L.right + gap - 0.5) && (!R.width || S.right <= R.left - gap + 0.5) && H.sub.scrollWidth <= H.sub.clientWidth && H.pb.scrollWidth * 0.8 <= H.pb.clientWidth;
    };
    // where the score does not fit beside the wallet (a small phone at a large HUD scale, a long score), the wallet goes
    // under the score block, still at the left edge, and the score has the row to itself as before 2.1.4 (pass 2.1.4-A1/B1)
    if (!fitScore() && H.wallet.textContent) { hud.classList.add('wlow'); fitScore(); }
    // a distance / time line that is wider than the row even so gets smaller, it is not cut short. The line below it (best,
    // mode name, "Practice — not recorded") by itself: a little smaller, or on two lines where that is not enough (2.1.11)
    { const room = (e) => (e.scrollWidth > e.clientWidth ? (e.clientWidth / e.scrollWidth) * 0.99 : 1), put = (e, name) => { const k = room(e); if (k < 1) hud.style.setProperty(name, Math.max(0.6, k).toFixed(3)); return k < 1; };
      const a = put(H.sub, '--subfit'), two = room(H.pb) < 0.8; if (two) hud.classList.add('pbwrap'); const b = put(H.pb, '--pbfit');
      // (two lines at most: in a wide font "Developer tools — not recorded" took three on the smallest phones)
      for (let k = parseFloat(hud.style.getPropertyValue('--pbfit')) || 1; two && k > 0.6 && H.pb.clientHeight > parseFloat(getComputedStyle(H.pb).fontSize) * 2.6;) hud.style.setProperty('--pbfit', (k -= 0.1).toFixed(2));
      if (a || b || two) S = box(H.sbox); }
    // a ghost gap wider than the whole mode line (a narrow phone at a large HUD scale): it wraps onto a second line rather
    // than being cut (pass BP4); the mode name after it stays one line, cut short. A friend's name gets a line of its own where it would
    // be cut down to a few letters (a large display on a narrow phone: "128 m ahead of .")
    hud.classList.remove('gwrap');
    if (hud.classList.contains('stack')) { const g = H.mode.querySelector('.g'), m = race && H.mode.querySelector('.m'); if (g && (g.scrollWidth > H.mode.clientWidth + 0.5 || (m && m.clientWidth < Math.min(m.scrollWidth - 0.5, 70)))) { hud.classList.add('gwrap'); S = box(H.sbox); } }
    // with touch controls the speedometer and combo sit at the top, each below whatever of the top bar is above it (only
    // what it shares columns with, so in landscape the speedometer stays beside the score); the combo goes under the
    // speedometer if the two would meet (narrow screens at large HUD scales)
    if (hud.classList.contains('wlow')) hud.style.setProperty('--wtop', Math.ceil((S.bottom - box(H.lbox.parentNode).top) / hs + 4) + 'px');
    const top = [L, S, R].concat(hud.classList.contains('wlow') ? [box(H.wallet)] : []).filter((r) => r.height);
    const below = (E) => Math.ceil(Math.max(0, ...top.filter((r) => r.right > E.left - gap && r.left < E.right + gap).map((r) => r.bottom)) - R0.top + gap);
    hud.style.setProperty('--hudtop', below({ left: R0.left, right: R0.right }) + 'px');
    if (app.classList.contains('touchui')) {
      let V = box(H.speedo), vt = below(V);
      // no room below the score above the touch buttons (landscape at large HUD scales): beside the score, smaller
      const tb = [...document.querySelectorAll('#touchpad .tbtn')].map(box).filter((r) => r.height && r.right > V.left && r.left < V.right);
      const floor = Math.min(R0.bottom, ...tb.map((r) => r.top)) - R0.top - gap;
      if (vt + V.height > floor) {
        const room = V.right - S.right - gap - 1; // from the score's right edge to the speedometer's right edge
        hud.style.setProperty('--vs', String(Math.max(0.5, Math.min(hs, room / (V.width / hs))).toFixed(3)));
        V = box(H.speedo); vt = below(V);
      }
      hud.style.setProperty('--speedotop', vt + 'px');
      if (H.combo.textContent) {
        const C = box(H.combo); let ct = below(C);
        const V2 = box(H.speedo); if (C.right > V2.left - gap && ct < V2.bottom - R0.top + gap && ct + C.height > V2.top - R0.top) ct = Math.ceil(V2.bottom - R0.top + gap);
        hud.style.setProperty('--combotop', ct + 'px');
      }
    }
    else if (H.combo.textContent) { // at the bottom (computers, and phones now that they have no buttons): the combo goes above
      // the speedometer if the two would meet (narrow screens at large HUD scales)
      hud.style.removeProperty('--combobot');
      const C = box(H.combo), V = box(H.speedo), room = 14 * hs + 4; // (each stands on a dark ground 7 px larger than itself)
      if (C.right > V.left - room && C.bottom > V.top - room && C.top < V.bottom) hud.style.setProperty('--combobot', Math.ceil(R0.bottom - V.top + room) + 'px');
    }
    // the countdown and its touch hint (in #ui) keep clear of the top bar and of the speedometer / combo at the bottom
    // (pass BP3): the space between them, as variables on #app
    { const lowR = [box(H.speedo), H.combo.textContent ? box(H.combo) : null].filter((r) => r && r.height && r.top > R0.top + R0.height / 2);
      app.style.setProperty('--hudbot', below({ left: R0.left, right: R0.right }) + 'px');
      app.style.setProperty('--hudlow', Math.ceil(Math.max(0, ...lowR.map((r) => R0.bottom - r.top + gap + 7 * hs))) + 'px'); }
    const meet = (a, b) => a.height && b.height && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
    const S2 = box(H.sbox), V2 = box(H.speedo), C2 = H.combo.textContent ? box(H.combo) : { height: 0 };
    return hit(S2) || hit(V2) || hit(C2) || meet(S2, V2) || meet(S2, C2) || meet(box(H.lbox), C2); // too short a screen: smaller HUD
  },
  // pop-ups go below any notification showing in a run (they rise 24 px as they fade; pass BR6)
  _placePops() {
    // below the notifications the pop-up column meets, measured at the pop-ups' widths (pass BU2: in landscape the
    // notification sits at the top right, beside them, and pushing the pop-ups below it sent them off the screen)
    const T = $('#toasts'), P = UI._hud.pops, h = UI.hudEl.getBoundingClientRect(), cx = h.left + h.width / 2;
    const half = Math.max(60, ...[...P.children].map((c) => c.offsetWidth / 2));
    const vis = T.classList.contains('below-hud') ? [...T.children].filter((c) => { if (c.offsetParent === null) return false; const r = c.getBoundingClientRect(); return r.right > cx - half && r.left < cx + half; }) : [];
    UI._hud.pops.style.top = vis.length ? `max(32%, calc(var(--hudtop, 0px) + 30px), ${Math.ceil(Math.max(...vis.map((c) => c.getBoundingClientRect().bottom)) - h.top + 30)}px)` : '';
  },
  // key: what the line is about; a later one with the same key takes its place (a row of shards counts up on one line instead of
  // filling the screen). A screen held sideways has room for two lines above the sphere, the others for four: the lines lay
  // over the sphere in 15 % of the time there (up to 2.3.0)
  pop(text, big, key) {
    const P = UI._hud.pops, p = el('div', { class: 'pop' + (big ? ' big' : ''), 'data-key': key || null }, text), old = key && [...P.children].find((c) => c.dataset.key === key);
    if (old) { p.classList.add('on'); old.replaceWith(p); } else P.append(p);
    setTimeout(() => p.remove(), 1150);
    while (P.children.length > (Render.H <= 460 ? 2 : 4)) P.firstChild.remove();
    UI._placePops(); UI._popFit();
  },
  // Pop-ups never cover the speedometer, the combo counter or a notification and never run off the screen (passes BT, BU2; seen on CI in a
  // short landscape view with a large HUD). Measured at their final size (layout boxes: the scale-in starts at 80 %), with
  // their 24 px rise. Tried in turn: where they are, below the speedometer, the usual place; then with fewer pop-ups (the
  // oldest go); with no room at all (a 320 px tall view, large HUD and text, while a notification shows) none shows.
  _popFit() {
    const P = UI._hud.pops; if (!P.children.length) return;
    const RISE = 24, S = UI._hud.speedo, room = innerHeight - 8 - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0);
    const C = UI._hud.combo; // the combo counter too (bottom left on phones; pass BU2, seen on CI at 320×568)
    const block = [...[S, C].filter((e) => e && e.offsetParent !== null && e.textContent), ...[...$('#toasts').children, ...$$('#replay .photo-bar, #replay .photo-hint:not(.off), #replay .replay-view')].filter((c) => c.offsetParent !== null)].map((e) => e.getBoundingClientRect());
    const bad = () => { const pr = P.getBoundingClientRect(); return [...P.children].some((c) => { const l = pr.left + c.offsetLeft, t = pr.top + c.offsetTop, r = l + c.offsetWidth, b = t + c.offsetHeight;
      return b > room || t - RISE < 0 || block.some((s) => r > s.left - 4 && l < s.right + 4 && b > s.top - 4 && t - RISE < s.bottom + 4); }); };
    if (!bad()) return;
    const tops = [P.style.top, ''];
    if (S && S.offsetParent !== null) tops.splice(1, 0, Math.ceil(S.getBoundingClientRect().bottom - UI.hudEl.getBoundingClientRect().top + RISE + 8) + 'px');
    for (;;) {
      for (const top of tops) { P.style.top = top; if (!bad()) return; }
      if (P.children.length <= 1) { P.textContent = ''; P.style.top = tops[0]; return; }
      P.firstChild.remove();
    }
  },
  // modes whose course a seed (plus mode) reproduces: Zen, Custom and Practice also depend on their own settings
  seedLinkable(m) { return !!MODES[m] && !['daily', 'weekly', 'zen', 'custom', 'practice'].includes(m); },
  // a developer tool is about to change the active run: refuse in competitive runs, otherwise mark the run unranked
  dbgTouch() {
    const run = Main.run;
    if (!run || (run.over && !Main.canCheckpoint())) return true; // a crashed Practice run can be reopened: mark it (pass AS)
    if (run.competitive) { UI.toast('Developer tools are disabled during competitive modes.'); return false; }
    run.debugUsed = true; return true;
  },
  debugPanel(on) {
    if (UI.dbgEl) { UI.dbgEl.remove(); UI.dbgEl = null; }
    if (Render.T && Render.T.corr) Render.T.corr.visible = !!(on && Main.dbg.corridor); // the route button and the view always agree (pass AS)
    if (!on) return;
    const D = Main.dbg;
    const tog = (k, label, fn) => el('button', { class: 'btn' + (D[k] ? ' on' : ''), onclick: (e) => { D[k] = !D[k]; e.currentTarget.classList.toggle('on', D[k]); if (fn) fn(D[k]); } }, label);
    const segSel = el('select', { 'aria-label': 'Spawn segment' }, SEGMENTS.map((s) => el('option', { value: s.id, text: s.name })));
    UI.dbgEl = el('div', { id: 'debug' },
      el('div', { class: 'dbg-head' }, el('b', null, 'Developer tools'), el('button', { class: 'btn sm dbg-x', 'aria-label': 'Close developer tools', onclick: () => Main.toggleDebug() }, '×')), el('pre', { class: 'dbg-info', style: { margin: '6px 0', whiteSpace: 'pre-wrap' } }),
      el('div', { class: 'row' },
        tog('corridor', 'Collision / route view', (v) => { Render.T.corr.visible = v && UI.dbgTouch(); }),
        tog('invincible', 'Invincible'), tog('slow', 'Slow motion'), tog('autopilot', 'Autopilot')),
      el('div', { class: 'row', style: { marginTop: '6px' } },
        el('button', { class: 'btn', onclick: () => { if (!UI.dbgTouch()) return; const st = Main.run ? Main.run.st : Main.demo.st; st.vs = Math.min(st.vs + 10, 150); } }, 'Speed +10'),
        el('button', { class: 'btn', onclick: () => { if (!UI.dbgTouch()) return; const st = Main.run ? Main.run.st : Main.demo.st; st.vs = Math.max(8, st.vs - 10); } }, 'Speed −10'),
        el('button', { class: 'btn', onclick: () => { if (Main.run && Main.run.mode === 'practice') Main.restartCheckpoint(); else UI.toast('Checkpoint teleport works in Practice'); } }, 'Last checkpoint')),
      el('div', { class: 'row', style: { marginTop: '6px' } }, segSel,
        el('button', { class: 'btn', onclick: () => { if (!UI.dbgTouch()) return; const s = SEG_BY_ID[segSel.value]; Track._forceSeg = s.id; UI.toast(`Next segment: ${s.name}`); } }, 'Spawn next')),
      el('p', { class: 'small muted', style: { marginTop: '6px' } }, UI.touchOnly() ? 'Disabled during competitive runs.' : 'Close with × or the ` key. Disabled during competitive runs.'));
    $('#app').append(UI.dbgEl);
  },
};

// ---------------------------------------------------------------- small builders
const GFX_NAMES = { ultralow: 'Ultra Low', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', auto: 'Automatic', custom: 'Custom' };
const W = {
  slider(label, val, min, max, step, onInput, fmt = (v) => v) {
    const out = el('span', { class: 'val', text: fmt(val), 'aria-hidden': 'true' });
    const inp = el('input', { type: 'range', min, max, step, value: val, 'aria-label': label });
    inp.setAttribute('aria-valuetext', out.textContent);
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      out.textContent = fmt(v);
      inp.setAttribute('aria-valuetext', out.textContent);
      onInput(v);
    });
    return el('label', { class: 'f' }, el('span', { class: 'lab', text: label }), out, inp);
  },
  // show a value a slider's neighbour clamped (e.g. maximum speed raised with the starting speed)
  setSlider(lab, v, fmt = (x) => x) {
    const inp = lab.querySelector('input'), text = fmt(v);
    inp.value = v;
    inp.setAttribute('aria-valuetext', text);
    lab.querySelector('.val').textContent = text;
  },
  toggle(label, val, onChange, hint) {
    const inp = el('input', { type: 'checkbox', class: 'switch', checked: !!val, 'aria-label': label });
    inp.addEventListener('change', () => onChange(inp.checked));
    return el('label', { class: 'f' }, el('span', null, el('span', { class: 'lab', text: label }), hint ? el('div', { class: 'small muted', text: hint }) : null), inp);
  },
  seg(options, val, onPick) {
    const wrap = el('div', { class: 'seg', role: 'group' });
    for (const [v, label] of options) {
      const b = el('button', { class: 'btn sm' + (v === val ? ' on' : ''), 'aria-pressed': v === val ? 'true' : 'false', onclick: () => { $$('.btn', wrap).forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); onPick(v); } }, label);
      wrap.append(b);
    }
    return wrap;
  },
  field(label, ctl) {
    // (a control that wraps its group, as the segment picker, is named on the group inside: pass CT b-P4-11)
    const grp = ctl.getAttribute('role') === 'group' ? ctl : ctl.querySelector('[role="group"]');
    if (grp) grp.setAttribute('aria-label', label);
    return el('div', { class: 'f', style: { display: 'grid', gap: '6px' } }, el('span', { class: 'lab', text: label, style: { fontWeight: 600 } }), ctl);
  },
  tabs(names, cur, onPick, label) { const t = W.seg(names, cur, onPick); if (label) t.setAttribute('aria-label', label); return t; },
  segPicker(list, onChange) {
    // grouped by family, in a scrollable box (39 segment types)
    const FAMS = [['flow', 'Flow'], ['turn', 'Turns'], ['speed', 'Speed'], ['narrow', 'Narrow'], ['wave', 'Waves'], ['drop', 'Drops'], ['field', 'Obstacle fields'], ['branch', 'Branches'], ['air', 'Jumps'], ['moving', 'Moving'], ['floor', 'Floors'], ['tunnel', 'Tunnels']];
    const wrap = el('div', { class: 'seg segpick', role: 'group' }), btns = [];
    for (const [fam, label] of FAMS) {
      const segs = SEGMENTS.filter((s) => s.fam === fam);
      if (!segs.length) continue;
      const row = el('div', { class: 'seg-row' });
      for (const s of segs) {
        const on = list.includes(s.id);
        const b = el('button', { class: 'btn sm' + (on ? ' on' : ''), 'aria-pressed': String(on), title: `Intensity ${Math.round(s.int * 10)}/10`, onclick: () => { const i = list.indexOf(s.id); if (i >= 0) list.splice(i, 1); else list.push(s.id); b.classList.toggle('on'); b.setAttribute('aria-pressed', String(list.includes(s.id))); onChange(list); } }, s.name);
        b.dataset.seg = s.id; btns.push(b); row.append(b);
      }
      wrap.append(el('div', { class: 'seg-fam' }, el('span', { class: 'small muted', text: label }), row));
    }
    const clear = el('button', { class: 'btn sm', onclick: () => { list.length = 0; for (const b of btns) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); } onChange(list); } }, 'Clear selection');
    return el('div', null, el('div', { class: 'row', style: { alignItems: 'center', justifyContent: 'space-between', gap: '8px' } }, el('p', { class: 'small muted', text: 'None selected = every segment, introduced as difficulty rises.' }), clear), wrap);
  },
};

const LOGO_SVG = `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><path d="M32 6 58 54H6z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 30 60 41v6L31 37z" fill="var(--accent)"/><path d="M31 37 60 47v5L32 43z" fill="var(--hud)"/><path d="M32 43 60 52v4L33 48z" fill="var(--speedo)"/><circle cx="21" cy="44" r="5" fill="var(--score)"/></svg>`;

// ---------------------------------------------------------------- screens
  // side cards on wide screens: today's daily challenge, the last run, a rotating tip
// the menu's Daily card; refreshes its own content in place at midnight (pass V)
function dailyCard() {
  const D = Save.data, card = el('div', { class: 'card panel' }), info = el('div', { style: { display: 'contents' } }); // keeps the card's grid gap
  // the button is built once: refreshing must never remove a focused control (pass W)
  const btn = el('button', { class: 'btn sm primary', onclick: () => Main.startRun('daily') }, 'Play daily');
  card.append(info, btn);
  const fill = () => {
    const today = D.daily.date === localDateKey();
    info.replaceChildren(el('h4', { text: 'Daily challenge' }), // (the badge beside the number: with larger letters it took a line of its own below the heading)
      el('div', { class: 'big' }, today ? fmtNum(D.daily.best) : 'Not played', UI.streakBadge(dailyStreaks(D.daily.history).current)), el('span', { class: 'small muted', text: today ? `Today's best · ${D.daily.attempts || 0} attempt${(D.daily.attempts || 0) === 1 ? '' : 's'}` : 'Same course for everyone today' })); info.lastChild.classList.toggle('same', !today);
    // with the switch on Unranked a Daily run goes to the unranked board and does not count here (pass 2.1.2-B3)
    const note = el('span', { class: 'small rank-note', text: 'Unranked runs do not count for today or the streak.' }); note.hidden = !Save.data.settings.unranked; info.append(note); info.classList.toggle('days', !!info.querySelector('.streak')); // (it stands below the button, style.css)
  };
  fill(); UI.onDayChange(card, fill, () => localDateKey());
  return card;
}
function menuCards() {
    const D = Save.data, lr = D.lastRun;
    const tips = [UI.touchOnly() ? 'Swipe down in the air to fast-fall onto a landing.' : `Hold ${UI.keyNames('drop')} in the air to fast-fall onto a landing.`, 'Rooftops score double distance — take the ramp beside a tunnel.', `Jump at the edge: you still have ${Math.round(PHYS.COYOTE * 1000)} ms after rolling off.`, 'Near misses and hurdles build your combo multiplier.', 'Share any theme as a short PD1 code from the studio.', 'Practice lets you pick segments and tunnel styles to train.'];
    const tip = tips[Math.floor(Date.now() / 86400000) % tips.length];
    return el('div', { class: 'menu-cards' },
      dailyCard(),
      lr ? el('div', { class: 'card panel' }, el('h4', { text: 'Last run' }), el('div', { class: 'big', text: fmtNum(lr.score) }),
        el('span', { class: 'small muted', text: UI.pieces(UI.lastLabel(lr), fmtNum(lr.dist) + ' m', fmtTime(lr.time)) })) : null,
      el('div', { class: 'card panel tip' }, el('h4', { text: 'Tip' }), el('span', { class: 'small', text: tip })), App.offer() ? App.card() : null);
  }

// Lifetime statistics, grouped. Every tracked counter appears somewhere here.
UI.statGroups = (S, D) => {
  const n = fmtNum, ds = dailyStreaks(D.daily.history), nb = BIOMES.length, seen = popcount(S.biomesSeen & ((1 << nb) - 1));
  return [
    ['Overall', [['Runs (Zen not included)', n(S.runs)], ['Total distance', n(S.distance) + ' m'], ['Time played', fmtTime(S.time)], ['Best distance', n(S.bestDistance) + ' m'],
      ['Longest run', fmtTime(S.longestRun)], ['Top speed', Math.floor(S.maxSpeed * KMH) + ' km/h'], ['Level', String(Progress.level())], ['Experience', n(D.progress.xp)]]],
    ['Skill', [['Near misses', n(S.nearMisses)], ['Perfect landings', n(S.perfectLandings)], ['Best combo', n(S.bestCombo)], ['Shards', n(S.shards)], ['Boosts', n(S.boosts)],
      ['Time trials survived', n(S.ttFinished)]]],
    ['Air & rooftops', [['Ramp launches', n(S.jumps)], ['Manual jumps', n(S.hops)], ['Fast-fall landings', n(S.fastFalls)], ['Hurdles', n(S.hurdles)], ['Gap jumps', n(S.gapJumps)],
      ['Air time', fmtTime(S.airTime)], ['Rooftop landings', n(S.roofLandings)], ['Best rooftop chain', n(S.bestRoofChain)], ['Rooftop distance', n(S.roofDistance) + ' m']]],
    ['Zen', [['Time in Zen', fmtTime(S.zenTime || 0)], ['Distance in Zen', n(S.zenDistance || 0) + ' m'], ['Zen best distance', n(Progress.maxDist('zen')) + ' m']]],
    ['Wipeouts', [['Deaths', n(S.falls + S.crashes)], ['Falls', n(S.falls)], ['Crashes', n(S.crashes)], ['Restarts', n(S.restarts)]]],
    ['Daily challenge', [['Current streak', ds.current + (ds.current === 1 ? ' day' : ' days')], ['Best streak', ds.best + (ds.best === 1 ? ' day' : ' days')], ['Days played', n(ds.days)], ['Daily runs', n(S.dailyPlayed)]]],
    ['Weekly challenge', [['Weeks played', n(Object.keys(D.weekly.history || {}).length)], ['Weekly runs', n(S.weeklyPlayed || 0)], ['This week\'s best', D.weekly.week === isoWeekKey() ? n(D.weekly.best) : '—']]],
    ['Biomes', [['Biomes discovered', seen + ' / ' + nb], ['Most in one run', n(S.bestBiomes)]]],
    ['Customisation', [['Themes created', n(S.themesCreated)], ['Themes imported', n(S.themesImported)], ['Themes shared', n(S.themesShared)], ['Colour edits', n(S.colorEdits)], ['Screenshots', n(S.screenshots)]]],
  ];
};

const SCREENS = {
  menu() {
    const D = Save.data, L = Progress.levelInfo();
    const best = Math.max(0, ...Object.entries(D.records).filter(([k]) => k !== 'practice' && k !== 'custom' && k !== 'zen' && !k.startsWith('u-')).map(([, r]) => r.best || 0)); // Zen keeps its own record; unranked runs theirs (2.1)
    const nav = [
      ['play', 'Play', () => Main.startRun(Main.lastMode || 'classic'), UI.firstKey('start')],
      ['daily', 'Daily Challenge', () => Main.startRun('daily')],
      Online.enabled() ? ['online', 'Online leaderboards', () => UI.show('online')] : null,
      ['modes', 'Game modes', () => UI.show('modes')], ['studio', 'Customisation', () => UI.show('studio'), UI.firstKey('customize')],
      ['themes', 'Themes', () => UI.show('themes')], ['achievements', 'Achievements', () => UI.show('achievements')],
      ['stats', 'Statistics', () => UI.show('stats')], ['boards', 'Records', () => UI.show('boards')],
      ['settings', 'Settings', () => UI.show('settings')], ['howto', 'How to play', () => UI.show('howto')], ['credits', 'Credits', () => UI.show('credits')],
    ];
    const lastName = MODES[Main.lastMode || 'classic'].name;
    const btns = nav.filter(Boolean).map(([id, label, fn, key]) => el('button', { class: 'btn' + (id === 'play' ? ' primary play' : id === 'daily' || id === 'online' ? ' feature' : ''), id: 'nav-' + id, 'data-autofocus': id === 'play', onclick: fn },
      id === 'play' ? `Play · ${lastName}` : label, key ? el('span', { class: 'key', text: key }) : null));
    if (btns.length % 2 === 0) btns.push(el('div', { class: 'trio' }, btns.splice(-3))); // (an odd number under Play: in two columns the last three share a line, else one would stand alone on it)
    // the last challenge of a friend, right under Play, until it is beaten (at most a week)
    { const c = Race.last(); if (c && !(c.mine && c.mine.score > c.score)) btns.splice(1, 0, el('button', { class: 'btn feature', id: 'nav-race', onclick: () => Race.open(c) }, el('span', null, UI.pieces(`Race ${Race.who(c)}`, fmtNum(c.score))))); }
    return el('div', { id: 'menu', class: '' },
      el('div', { class: 'menu-wrap' },
        el('div', { class: 'menu-left panel' },
          el('div', { class: 'logo-row' }, el('div', { class: 'logo' }, el('span', { html: LOGO_SVG }), el('div', { class: 'word' }, 'Prism', el('span', null, 'Descent'))), SCREENS.rankSwitch('inline')),
          el('div', { class: 'row', style: { alignItems: 'center', gap: '8px' } },
            el('div', { class: 'ver-slot' }, el('div', { class: 'ver' }, window.PD_FAMILY ? 'Offline version · ' : null, el('span', { class: 'nb', text: 'v' + VERSION }), window.PD_FAMILY ? null : ` · ${D.theme.current && Main.theme ? Main.theme.name : ''} theme`), Newer.button()),
            UI.canFullscreen() ? el('button', { class: 'btn sm', id: 'menu-fullscreen', title: 'Fullscreen' + (UI.firstKey('fullscreen') && ` (${UI.firstKey('fullscreen')})`), 'aria-label': 'Toggle fullscreen', onclick: () => UI.fullscreen() }, '⛶ Fullscreen') : null),
          Online.enabled() ? SCREENS.accountChip({ id: 'nav-account' }) : null,
          el('div', { class: 'nav' }, btns),
          el('div', { class: 'menu-stats' },
            el('div', { class: 'stat' }, el('b', { 'data-fit': '', text: fmtNum(best) }), el('span', { 'data-fit': 'word' }, 'Personal best')),
            el('div', { class: 'stat' }, el('b', { 'data-fit': '', text: 'Lv ' + L.level }), el('span', { 'data-fit': 'word' }, L.max ? 'Max level' : `${fmtNum(L.into)} / ${fmtNum(L.need)} XP`)),
            (() => { const b = el('b', { 'data-fit': '' }), f = () => { b.textContent = D.daily.date === localDateKey() ? fmtNum(D.daily.best) : '—'; }; f(); UI.onDayChange(b, f, () => localDateKey()); return el('div', { class: 'stat' }, b, el('span', { 'data-fit': 'word' }, 'Daily best')); })()),
          el('div', { class: 'bar', title: 'Experience' }, el('i', { style: { width: (L.pct * 100).toFixed(1) + '%' } })),
          UI.siteLinks()),
        el('div', { class: 'menu-right' }, menuCards())),
      SCREENS.rankSwitch('float'));
  },
  // the Ranked / Unranked switch (2.1), top right of the main menu, with the shard wallet beside it: floating at the top
  // right of the screen where there is room ('float'), in the logo row of the menu panel on phones ('inline'); CSS shows one
  rankSwitch(kind) {
    const S = Save.data.settings;
    const btn = el('button', { class: 'btn sm rank-switch', id: kind === 'inline' ? 'rank-switch-inline' : 'rank-switch', role: 'switch', 'aria-label': 'Ranked play' });
    const wallet = el('span', { class: 'wallet', title: 'Shards to spend on revives' });
    const fill = () => {
      const u = !!S.unranked;
      btn.setAttribute('aria-checked', String(!u));
      btn.title = u ? 'Unranked: up to 3 revives per run, with separate records. Click for ranked play.' : 'Ranked: 1 revive per run. Click for unranked play (up to 3 revives, separate records).';
      btn.replaceChildren(el('span', { class: 'rs-opt' + (u ? '' : ' on'), text: 'Ranked' }), el('span', { class: 'rs-opt' + (u ? ' on' : ''), text: 'Unranked' }));
      wallet.textContent = '◆ ' + fmtNum(Save.data.wallet.shards);
    };
    btn._fill = fill;
    btn.onclick = () => {
      S.unranked = !S.unranked; Save.touch(); for (const b of document.querySelectorAll('.rank-switch')) if (b._fill) b._fill(); Sound.play('click');
      for (const t of document.querySelectorAll('#toasts .toast, .inline-toasts .toast')) { const h = t.querySelector('b'); if (h && /^(Unranked|Ranked) play$/.test(h.textContent)) t.remove(); } // the switch's own earlier notice goes (pass 2.1.2-B2)
      for (const n of document.querySelectorAll('.rank-note')) n.hidden = !S.unranked;
      UI.toast(S.unranked ? 'Unranked: up to 3 revives per run. Scores count toward separate unranked records.' : 'Ranked: 1 revive per run. Scores count toward ranked records.', S.unranked ? 'Unranked play' : 'Ranked play');
    };
    fill();
    return el('div', { class: 'rank-bar ' + kind }, wallet, btn);
  },
  modes() {
    const S = Save.data.settings, D = Save.data;
    const card = (m) => {
      const M = MODES[m], unr = !!S.unranked && M.competitive, rec = D.records[(unr ? 'u-' : '') + Modes.key(m, S)]; // (the switch of the main menu says what Play starts: the cards said Ranked all the same, up to 2.3.0)
      const opts = el('div');
      if (m === 'timetrial') opts.append(W.field('Duration', W.seg([[30, '30 s'], [60, '60 s'], [90, '90 s'], [180, '180 s']], S.timeTrial, (v) => { S.timeTrial = v; Save.touch(); UI.again(); })));
      if (m === 'zen') opts.append(W.slider('Speed', S.zenSpeed, 10, 70, 1, (v) => { S.zenSpeed = v; Save.touch(); }, (v) => Math.floor(v * KMH) + ' km/h'));
      // Daily / Weekly cards update their own text in place at rollover: no screen rebuild, so focus, scroll and
      // open sections stay as they are (pass V)
      if (m === 'daily') {
        const cd = el('span', { class: 'tag' }), box = el('div');
        const fill = () => {
          const today = D.daily.date === localDateKey();
          box.replaceChildren(el('div', { class: 'row small' }, el('span', { class: 'tag acc', text: localDateKey() }), cd),
            el('p', { class: 'small', text: today ? `Today: best ${fmtNum(D.daily.best)} in ${D.daily.attempts} attempt${D.daily.attempts === 1 ? '' : 's'}` : 'Not played today yet.' }));
        };
        const tick = () => { const ms = Modes.msToMidnight(); cd.textContent = `Next course in ${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m ${Math.floor(ms / 1000) % 60}s`; };
        fill(); tick(); UI.onDayChange(box, fill, () => localDateKey(), tick);
        opts.append(box); if (unr) opts.append(el('p', { class: 'small rank-note', text: 'Unranked runs do not count for today or the streak.' }));
      }
      if (m === 'weekly') {
        const cd = el('span', { class: 'tag' }), box = el('div'), W = D.weekly;
        const fill = () => {
          const wk = isoWeekKey(), now = W.week === wk;
          box.replaceChildren(el('div', { class: 'row small' }, el('span', { class: 'tag acc', text: wk }), el('span', { class: 'tag', text: Modes.weeklyTwist(wk).name }), cd),
            el('p', { class: 'small', text: now ? `This week: best ${fmtNum(W.best)} in ${W.attempts} attempt${W.attempts === 1 ? '' : 's'}` : 'Not played this week yet.' }));
        };
        const tick = () => { const ms = Modes.msToNextWeek(); cd.textContent = `Next course in ${Math.floor(ms / 864e5)}d ${Math.floor(ms / 3600000) % 24}h ${Math.floor(ms / 60000) % 60}m`; };
        fill(); tick(); UI.onDayChange(box, fill, () => isoWeekKey(), tick);
        opts.append(box); if (unr) opts.append(el('p', { class: 'small rank-note', text: 'Unranked runs do not count for this week.' }));
      }
      if (m === 'practice') {
        const P = S.practice;
        opts.append(el('details', null, el('summary', { text: 'Practice options' }),
          W.slider('Starting speed', P.startSpeed, 10, 70, 1, (v) => { P.startSpeed = v; Save.touch(); }, (v) => Math.floor(v * KMH) + ' km/h'),
          W.slider('Acceleration', P.accel, 0, 3, 0.1, (v) => { P.accel = v; Save.touch(); }, (v) => '×' + v.toFixed(1)),
          W.slider('Gravity', P.gravity, 0.4, 2, 0.05, (v) => { P.gravity = v; Save.touch(); }, (v) => '×' + v.toFixed(2)),
          W.slider('Jump height', P.jumpH, 0.8, 3, 0.05, (v) => { P.jumpH = v; Save.touch(); }, (v) => v.toFixed(2) + ' m'),
          W.toggle('Invincibility', P.invincible, (v) => { P.invincible = v; Save.touch(); }),
          W.toggle('Checkpoints', P.checkpoints, (v) => { P.checkpoints = v; Save.touch(); }, UI.touchOnly() ? 'Saved every 300 m; Pause → Restart from checkpoint returns to the last one.' : 'Saved every 300 m; press R (or Pause → Restart from checkpoint) to return to the last one.'),
          W.field('Track segments', W.segPicker(P.segments, () => Save.touch())),
          W.field('Tunnel style', (() => {
            const sel = el('select', { 'aria-label': 'Tunnel style' }, el('option', { value: '', text: 'Any (random)' }),
              ...TUNNEL_VARIANTS.map((v) => el('option', { value: v, text: TUNNEL_PLANS[v].name })));
            sel.value = P.tunnel || '';
            sel.addEventListener('change', () => { P.tunnel = sel.value; Save.touch(); });
            return sel;
          })())));
      }
      if (m === 'custom') {
        const C = S.custom;
        const seed = el('input', { type: 'text', value: C.seed, placeholder: 'Random', maxlength: 24, 'aria-label': 'Course seed' });
        seed.addEventListener('change', () => { C.seed = cleanSeed(seed.value); seed.value = C.seed; Save.touch(); });
        const kmh = (v) => Math.floor(v * KMH) + ' km/h';
        const spd0 = W.slider('Starting speed', C.startSpeed, 10, 70, 1, (v) => { C.startSpeed = v; if (C.maxSpeed < v) { C.maxSpeed = v; W.setSlider(spd1, v, kmh); } Save.touch(); }, kmh);
        const spd1 = W.slider('Maximum speed', C.maxSpeed, 10, 90, 1, (v) => { C.maxSpeed = Math.max(v, C.startSpeed); if (C.maxSpeed !== v) W.setSlider(spd1, C.maxSpeed, kmh); Save.touch(); }, kmh);
        const refresh = () => { if (UI.updateCourseBest) UI.updateCourseBest(); };
        for (const evName of ['input', 'change', 'click']) opts.addEventListener(evName, refresh);
        opts.append(el('details', null, el('summary', { text: 'Custom rules' }),
          spd0, spd1,
          W.slider('Acceleration', C.accel, 0, 3, 0.1, (v) => { C.accel = v; Save.touch(); }, (v) => '×' + v.toFixed(1)),
          W.slider('Gravity', C.gravity, 0.4, 2, 0.05, (v) => { C.gravity = v; Save.touch(); }, (v) => '×' + v.toFixed(2)),
          W.slider('Jump height', C.jumpH, 0.8, 3, 0.05, (v) => { C.jumpH = v; Save.touch(); }, (v) => v.toFixed(2) + ' m'),
          W.slider('Track width', C.width, 0.6, 1.6, 0.05, (v) => { C.width = v; Save.touch(); }, (v) => '×' + v.toFixed(2)),
          W.slider('Obstacle density', C.obstacles, 0, 2, 0.1, (v) => { C.obstacles = v; Save.touch(); }, (v) => '×' + v.toFixed(1)),
          W.slider('Jump frequency', C.jumps, 0, 2, 0.1, (v) => { C.jumps = v; Save.touch(); }, (v) => '×' + v.toFixed(1)),
          W.slider('Moving obstacle frequency', C.moving, 0, 2, 0.1, (v) => { C.moving = v; Save.touch(); }, (v) => '×' + v.toFixed(1)),
          W.field('Course seed', el('div', { class: 'row' }, seed, el('button', { class: 'btn sm', onclick: () => { seed.value = C.seed = randomSeed(); Save.touch(); } }, 'Random'), el('button', { class: 'btn sm', onclick: () => { seed.value = C.seed = ''; Save.touch(); } }, 'Clear'))),
          W.field('Track segments', W.segPicker(C.segments, () => Save.touch()))),
          UI.coursePanel(C));
      }
      return el('div', { class: 'card' + (Main.lastMode === m ? ' sel' : '') },
        el('div', { class: 'row' }, el('h3', { text: M.name }), M.competitive && !unr ? el('span', { class: 'tag acc' }, 'Ranked') : el('span', { class: 'tag' }, 'Unranked')),
        el('p', { class: 'small muted', text: M.desc }),
        rec && m !== 'practice' && m !== 'custom' ? el('p', { class: 'small', text: `Best ${fmtNum(rec.best)} · ${fmtNum(rec.dist)} m` }) : null,
        opts, el('div', { class: 'spacer' }),
        el('button', { class: 'btn primary', onclick: () => Main.startRun(m) }, `Play ${M.name}`));
    };
    return UI.wide('Game modes', el('div', { class: 'grid modes-grid' }, MODE_ORDER.map(card)));
  },
  // the order the built-in themes are shown in (owner's request, 1.17.9): Rainbow Rush third, Midnight Purple fourth.
  // Shown order only: PRESETS itself is part of the verified game logic and stays as it is
  themeOrder() {
    const pick = ['Rainbow Rush', 'Midnight Purple'].map((n) => PRESETS.find((p) => p.name === n)).filter(Boolean);
    const rest = PRESETS.filter((p) => !pick.includes(p));
    return rest.slice(0, 2).concat(pick, rest.slice(2));
  },
  themes() {
    const D = Save.data; if (typeof Studio !== 'undefined') Studio.flushPending(); // (the last change made in Customisation is stored: the list shows it)
    // the rebuilt list keeps its place and the applied card the focus (it jumped to the top: pass CX b-P3-3)
    const plain = D.theme.draft && Studio.plain(D.theme.draft), draft = plain ? null : D.theme.draft, at = Main.theme.id === 'draft' && plain ? D.theme.draft.base : Main.theme.id; // (changed and changed back: it is the built-in theme itself)
    const apply = (t) => { const own = at === 'draft' && t.id !== 'draft'; Main.setTheme(t); UI.again(); UI.toast(`${t.name} applied.` + (own ? ' Your own colours are kept under Your themes.' : '')); };
    const presetGrid = el('div', { class: 'grid themes-grid' },
      SCREENS.themeOrder().map((t) => el('button', { class: 'card theme-card' + (at === t.id ? ' sel' : ''), 'data-autofocus': at === t.id, onclick: () => apply(t), 'aria-label': `Apply ${t.name}` },
        Themes.thumb(t), el('span', { class: 'nm', text: t.name }), t.tags.includes('colorblind') ? el('span', { class: 'tag' }, 'Accessibility') : null)));
    const customs = D.theme.custom;
    const own = (t, ...kids) => el('div', { class: 'card theme-card' + (at === t.id ? ' sel' : ''), 'data-own': t.id },
        el('button', { class: 'btn ghost', style: { padding: 0, border: 0, display: 'block' }, onclick: () => apply(t), 'aria-label': `Apply ${t.name}` }, Themes.thumb(t)),
        el('span', { class: 'nm', text: t.name }), t === draft ? el('span', { class: 'tag' }, 'Not saved yet') : null,
        el('div', { class: 'row' },
          el('button', { class: 'btn sm primary', 'data-autofocus': at === t.id, onclick: () => apply(t) }, 'Apply'),
          el('button', { class: 'btn sm', onclick: () => { Main.setTheme(t); UI.show('studio'); } }, 'Edit'), ...kids));
    // colours changed in Customisation and not saved as a theme: they were nowhere to be found once another theme was chosen (up to 2.3.0)
    const unsaved = draft && own(draft,
          el('button', { class: 'btn sm', onclick: async () => { const c = await Studio.saveAs(draft); if (!c) return; if (Main.theme.id === 'draft') Main.setTheme(c); Save.touch(); Progress.check(); UI.again(); UI.toast(`Saved “${c.name}”`); } }, 'Save…'),
          el('button', { class: 'btn sm danger', onclick: async () => { if (await UI.confirm('Discard these colours? This cannot be undone.', 'Discard')) { D.theme.draft = null; if (Main.theme.id === 'draft') Main.setTheme(PRESET_BY_ID[draft.base] || PRESETS[0]); Save.touch(); UI.again(); } } }, 'Discard'));
    const customGrid = el('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))' } },
      unsaved, customs.length ? customs.map((t) => own(t,
          el('button', { class: 'btn sm', onclick: async () => { const n = await UI.prompt('Rename theme', t.name); if (n) { t.name = cpSlice(n, 40); Save.touch(); UI.again(); } } }, 'Rename'),
          el('button', { class: 'btn sm', onclick: () => { if (customs.length >= MAX_THEMES) { UI.toast(`You already have ${MAX_THEMES} themes. Delete some first.`); return; } const c = deepClone(t); c.id = 'custom-' + Date.now().toString(36); c.name = cpSlice(t.name + ' copy', 40); customs.splice(customs.indexOf(t) + 1, 0, c); /* (beside its original, where it is seen) */ Save.touch(); UI.again(); } }, 'Duplicate'),
          el('button', { class: 'btn sm', onclick: async () => { const ok = await copyText(Themes.encode(t)); if (ok) Progress.stat('themesShared'); /* only a copy that worked counts (pass AS) */ UI.toast(ok ? 'Theme code copied' : 'Copy failed — select the code in Export instead'); } }, 'Share code'),
          el('button', { class: 'btn sm', onclick: () => { downloadText(`${t.name.replace(/[^a-z0-9]+/gi, '-')}.prism-theme.json`, Themes.toJSON(t)); } }, 'Export'),
          el('button', { class: 'btn sm danger', onclick: async () => { if (await UI.confirm(`Delete the theme “${t.name}”? This cannot be undone.`, 'Delete')) { D.theme.custom = customs.filter((x) => x !== t); if (D.theme.current === t.id) Main.setTheme(PRESETS[0]); Save.touch(); UI.again(); } } }, 'Delete')))
        : draft ? null : el('p', { class: 'muted', text: 'No custom themes yet. Open Customisation and change some colours; Save & share keeps them as a theme of your own.' }));
    const code = el('textarea', { placeholder: 'Paste a theme code (PD1.…) or theme JSON', 'aria-label': 'Theme code or JSON' });
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    const importText = (txt) => {
      try {
        txt = txt.trim(); if (!txt) throw new Error('Paste a theme code or theme JSON into the box first.');
        if (txt.startsWith('PC1.')) throw new Error('That is a course code: load it under Game modes, in Custom.');
        if (!/^(PD1\.|[{[])/.test(txt)) throw new Error('That is neither a theme code (PD1.…) nor theme JSON.');
        // (fromJSON takes 50 at a time: a file with more is read in parts. Export all wrote every theme, and the rest was left out without a word, up to 2.3.0)
        let all = null; try { all = JSON.parse(txt); all = Array.isArray(all) ? all : all.themes; } catch (e) { all = null; }
        let list = txt.startsWith('PD1.') ? [Themes.decode(txt)] : Array.isArray(all) && all.length > 50 ? Array.from({ length: Math.ceil(Math.min(all.length, 500) / 50) }, (_, i) => all.slice(i * 50, i * 50 + 50).filter((t) => t && typeof t === 'object' && t.colors && typeof t.colors === 'object')).flatMap((x) => (x.length ? Themes.fromJSON(JSON.stringify(x)) : [])) : Themes.fromJSON(txt);
        if (!list.length) throw new Error('No themes found in that JSON (each theme needs a "colors" object)');
        const room = MAX_THEMES - customs.length;
        if (room <= 0) throw new Error(`You already have ${MAX_THEMES} themes. Delete some first.`);
        if (list.length > room) { UI.toast(`Only ${room} more fit (limit ${MAX_THEMES}); the rest were skipped.`); list = list.slice(0, room); }
        for (const t of list) { t.id = 'custom-' + hashStr(Math.random() + t.name).toString(36); customs.push(t); }
        D.stats.themesImported += list.length; Save.touch(); Progress.check();
        Main.setTheme(list[0]); UI.again(); UI.into($(`#ui [data-own="${list[0].id}"]`)); UI.toast(`Imported ${list.length} theme${list.length > 1 ? 's' : ''}`);
      } catch (e) { UI.toast(/^The file is not valid JSON/.test(e.message) ? 'That is not valid JSON.' : e.message, 'Import failed'); Sound.play('error'); }
    };
    file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; if (!f) return; if (f.size > 500000) { UI.toast('That file is too large to be a theme'); return; } f.text().then(importText); });
    // (50 themes come first: the two parts below them are a tap away)
    const mine = el('h3', { text: 'Your themes' }), imp = el('h3', { text: 'Import' }), n = customs.length + (draft ? 1 : 0);
    const go = (h) => { const b = h.closest('.body'); if (!b) return; b.scrollTop += h.getBoundingClientRect().top - b.getBoundingClientRect().top - 8; const f = h.nextElementSibling; if (!Input.isTouch()) UI.focus(f.matches(UI.CONTROLS) ? f : f.querySelector(UI.CONTROLS)); };
    return UI.wide('Themes',
      el('div', { class: 'row' }, el('button', { class: 'btn sm', id: 'to-mine', onclick: () => go(mine) }, 'Your themes' + (n ? ` (${n})` : '')), el('button', { class: 'btn sm', id: 'to-import', onclick: () => go(imp) }, 'Import')),
      el('h3', { text: 'Built-in themes' }), presetGrid,
      mine, customGrid,
      imp, code,
      el('div', { class: 'row', style: { marginTop: '8px' } }, el('button', { class: 'btn primary', onclick: () => importText(code.value) }, 'Import code / JSON'), el('button', { class: 'btn', onclick: () => file.click() }, 'Import file…'), file,
        el('button', { class: 'btn', onclick: () => { downloadText('prism-descent-themes.json', JSON.stringify({ format: 'prism-descent-theme', version: 1, themes: customs.map((t) => JSON.parse(Themes.toJSON(t))) }, null, 2)); } , disabled: !customs.length }, 'Export all')));
  },
  achievements(data) {
    const filter = data.filter || 'all', got = Save.data.progress.achievements, comp = Progress.completion();
    const list = ACH.filter((a) => filter === 'all' || (filter === 'got' ? got[a[0]] : !got[a[0]]));
    return UI.wide('Achievements',
      el('div', { class: 'row' }, el('b', { text: `${comp.n} / ${comp.total} unlocked (${Math.round(comp.pct * 100)}%)` }), el('div', { class: 'spacer' }),
        W.tabs([['all', 'All'], ['got', 'Unlocked'], ['locked', 'Locked']], filter, (v) => UI.show('achievements', { filter: v, focusTab: true }), 'Show achievements')),
      el('div', { class: 'bar', style: { margin: '10px 0 14px' } }, el('i', { style: { width: comp.pct * 100 + '%' } })),
      list.length ? null : el('p', { class: 'muted', text: filter === 'got' ? 'None unlocked yet. The first ones come with your first runs.' : 'All of them are unlocked!' }),
      el('div', { class: 'list' }, list.map((a) => {
        const u = got[a[0]], [v, t] = Progress.progressOf(a), hid = a[6] && !u;
        return el('div', { class: 'ach' + (u ? ' got' : '') },
          el('span', { html: Progress.icon(a, 40, !!u) }),
          el('div', null, el('b', { 'data-fit': 'word', text: hid ? 'Hidden achievement' : a[1] }), el('div', { class: 'small muted', text: hid ? 'Keep playing to discover it.' : a[2] + UI.rewardText(a[0]) }),
            !u && !hid ? el('div', { class: 'bar', style: { marginTop: '6px', height: '5px' } }, el('i', { style: { width: clamp(v / t, 0, 1) * 100 + '%' } })) : null),
          el('div', { class: 'small ach-rw' }, u ? el('span', null, '✓ ', fmtDate(u)) : hid ? '' : `${fmtNum(Math.floor(v))} / ${fmtNum(t)}` /* rounded down: never shows the target before it is reached (pass AY) */, el('div', { class: 'muted', text: `+${ACH_XP[a[4]]} XP` })));
      })));
  },
  stats() {
    const S = Save.data.stats, D = Save.data;
    const kv = (rows) => el('div', { class: 'kv' }, rows.map(([k, v]) => el('div', null, el('b', { 'data-fit': /\d/.test(v) ? '' : 'word', text: v }), el('span', { text: k })))); // (a mode's name may take two lines; a number wider than its tile is brought down to it: 12,345,678 at 150 % ran into the next tile and made the page scroll sideways on phones, 2.1.7)
    const recRows = Object.entries(D.records).filter(([k]) => k.length <= 40).sort(); // (a save made by hand can hold names that no mode has, of any length)
    const last = D.lastRun;
    return UI.wide('Statistics',
      el('h3', { text: 'This session' }),
      kv([['Runs', fmtNum(Session.runs)], ['Best score', fmtNum(Session.best)], ['Best distance', fmtNum(Session.bestDist) + ' m'], ['Distance', fmtNum(Session.distance) + ' m'], ['Time played', fmtTime(Session.time)]]),
      ...UI.statGroups(S, D).flatMap(([title, rows]) => [el('h3', { text: title }), kv(rows)]),
      el('h3', { text: 'Records by mode' }),
      recRows.length ? el('div', { class: 'scroll rec-box' }, el('table', { class: 'rec-table modes' }, el('thead', null, el('tr', null, ['Mode', 'Best', 'Distance', 'Time', 'Date', ''].map((h, i) => el('th', { class: i > 1 && i < 5 ? 'opt' : null, text: h })))),
        el('tbody', null, recRows.map(([k, r]) => el('tr', null, el('td', null, Modes.label(k), el('div', { class: 'more', text: UI.pieces(fmtNum(r.dist) + ' m', fmtTime(r.time)) })), el('td', { text: fmtNum(r.best) }), el('td', { class: 'opt', text: fmtNum(r.dist) + ' m' }),
          el('td', { class: 'opt', text: fmtTime(r.time) }), el('td', { class: 'opt', text: r.date ? fmtDate(r.date) : '' }),
          el('td', null, SCREENS.raceSeed(k, r.seed)))))))
        : el('p', { class: 'muted', text: 'No records yet — go play!' }),
      last ? el('div', null, el('h3', { text: 'Previous run' }), kv([['Mode', UI.lastLabel(last)], ['Score', fmtNum(last.score)], ['Distance', fmtNum(last.dist) + ' m'], ['Time', fmtTime(last.time)], ['Top speed', Math.floor(last.speed * KMH) + ' km/h']])) : null);
  },
  // "Race seed" beside a record: its course once more, as the kind of run the record is of, whatever the switch in the main menu
  // says; where the switch has to be turned it says so. Null where there is no course to choose (Daily, Weekly, Zen, Custom)
  raceSeed(key, seed) {
    const unr = key.startsWith('u-'), base = unr ? key.slice(2) : key, mode = base.startsWith('timetrial') ? 'timetrial' : base;
    if (!seed || !UI.seedLinkable(mode)) return null;
    return el('button', { class: 'btn sm', onclick: () => {
      const S = Save.data.settings; if (mode === 'timetrial') S.timeTrial = Number(base.split('-')[1]) || S.timeTrial;
      if (!!S.unranked !== unr) { UI.toast(unr ? 'The main menu switch is now on Unranked.' : 'The main menu switch is now on Ranked.', unr ? 'Unranked play' : 'Ranked play'); S.unranked = unr; Save.touch(); }
      Main.startRun(mode, { seed });
    }, 'aria-label': 'Race seed' }, el('span', null, 'Race', el('span', { class: 'opt', text: ' seed' }))); // (only "Race" on a phone)
  },
  // a line that follows the online state while it is on screen
  live(node, fill) { fill(); const off = Online.on(() => { if (!node.isConnected) return off(); fill(); }); return node; },
  onlineLine(day) {
    const n = el('div', { class: 'small online-line', role: 'status', 'aria-live': 'polite', style: { marginTop: '6px' } }); // read out as the send goes (pass CK b-P4)
    return SCREENS.live(n, () => { n.textContent = Online.statusText(day); });
  },
  // the online board keys shown in Online leaderboards, in order (today's Daily, this week's Weekly, then the modes)
  onlineKeys(unr) { return [localDateKey(), 'weekly-' + isoWeekKey(), 'classic', 'hardcore', 'timetrial-30', 'timetrial-60', 'timetrial-90', 'timetrial-180', 'rooftop', 'nojump', 'precision'].map((k) => (unr ? 'u-' : '') + k); },
  // Ranked | Unranked tabs over the boards and records (2.1); the main menu's switch picks which side opens first
  rankTabs(unr, onPick) { const t = W.tabs([['r', 'Ranked'], ['u', 'Unranked']], unr ? 'u' : 'r', (v) => onPick(v === 'u'), 'Ranked or unranked'); t.classList.add('rank-tabs'); return t; },
  // the account line: who is signed in, or a Sign in / Create account button (opens the account screen)
  accountChip(opts = {}) {
    // rebuilt only when what it shows changes: every online event would otherwise replace a focused button (pass CP b-F5,
    // the rule of pass W); on the account screen itself it has no Account button (it would lose the way back, pass CP b-F4)
    const box = el('div', { class: 'acct-chip', role: 'status' });
    let shown = null;
    return SCREENS.live(box, () => {
      const key = JSON.stringify([Online.enabled(), Online.enabled() && Online.signedIn(), (Online.st && Online.st.name) || '', Online.enabled() && !!Online.uid()]); // Online.st is null when online play is off (pass CQ b-P4-7)
      if (key === shown) return; shown = key;
      box.classList.toggle('guest', Online.enabled() && !Online.signedIn()); // (its longer text and button share a line only where both fit: style.css)
      box.hidden = opts.guest === false && Online.enabled() && !Online.signedIn(); // (guest false: only for an account)
      if (!Online.enabled()) { box.replaceChildren(el('span', { class: 'small muted', text: 'Online play is not available in this copy of the game. Everything else works offline.' })); return; }
      if (Online.signedIn()) {
        box.replaceChildren(el('span', { class: 'dot on', 'aria-hidden': 'true' }),
          el('span', { class: 'acct-who' }, el('b', { class: 'bname', 'data-fit': '', text: Online.st.name || (Online.uid() ? 'Player' : 'Signing in…') }), el('span', { class: 'small muted', text: Online.uid() ? 'Signed in · verified scores sync to any device' : 'Checking the account…' })),
          opts.here ? '' : el('button', { class: 'btn sm', id: opts.id || null, onclick: () => UI.openAccount(opts.from) }, 'Account')); // ('' and not null: replaceChildren prints "null", pass CV b-P3-3)
        if (box.isConnected) UI.fitLines(box); // (a long name stays whole beside the button: from 17 letters it ended in "…" on phones 360 to 390 px wide, up to 2.1.10)
      } else {
        const family = opts.id === 'nav-account' && UI.familyLink();
        box.replaceChildren(el('span', { class: 'dot', 'aria-hidden': 'true' }),
          el('span', { class: 'acct-who' }, el('b', { text: 'Playing as a guest' }), family
            ? el('span', { class: 'small muted' }, 'Under 13? Play the ', family, '.')
            : el('span', { class: 'small muted', text: opts.why || 'Sign in to put your runs on the online leaderboards (optional).' })),
          el('button', { class: 'btn sm primary', id: opts.id || null, onclick: () => UI.openAccount(opts.from) }, 'Sign in / Create account'));
      }
    });
  },
  // sign in / create an account (username + password), or manage the signed-in account
  account(data) {
    const body = el('div', { class: 'acct' });
    const msg = el('p', { class: 'small online-msg', role: 'status', 'aria-live': 'polite' });
    const say = (r) => { msg.textContent = r.msg; msg.classList.toggle('bad', !r.ok); if (!r.ok) Sound.play('error'); const b = msg.nextElementSibling; if (b) UI.into(b); UI.into(msg); };
    let mode = data.tab === 'create' ? 'create' : 'signin', was = null;
    const form = () => {
      const user = el('input', { type: 'text', id: 'acct-user', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: '20', 'aria-label': 'Username', placeholder: 'Username' });
      const pw = el('input', { type: 'password', id: 'acct-pass', autocomplete: mode === 'create' ? 'new-password' : 'current-password', maxlength: '64', 'aria-label': 'Password', placeholder: 'Password' });
      const pw2 = mode === 'create' ? el('input', { type: 'password', id: 'acct-pass2', autocomplete: 'new-password', maxlength: '64', 'aria-label': 'Repeat password', placeholder: 'Repeat password' }) : null;
      let busy = false;
      const go = async () => {
        if (busy) return;
        if (pw2 && pw.value !== pw2.value) { say({ ok: false, msg: 'The passwords do not match.' }); return; }
        busy = true; submit.disabled = true; msg.textContent = mode === 'create' ? 'Creating the account…' : 'Signing in…'; msg.classList.remove('bad'); UI.into(submit);
        const r = mode === 'create' ? await Online.createAccount(user.value, pw.value) : await Online.signIn(user.value, pw.value);
        if (r.wrong && mode === 'signin') r.msg += ' No account yet? Choose Create account above.'; // (somebody new fills in the form that is open)
        busy = false; submit.disabled = false; say(r);
        // back to where the sign-in was asked for (the results of a run, the online boards) once it worked
        if (r.ok) { Sound.play('record'); if (UI.ret) setTimeout(() => { if (UI.current === 'account' && UI.ret) UI.back(); }, 900); }
      };
      const submit = el('button', { class: 'btn primary', id: 'acct-submit', type: 'submit' }, mode === 'create' ? 'Create account' : 'Sign in');
      const kids = [W.tabs([['signin', 'Sign in'], ['create', 'Create account']], mode, (m) => { mode = m; fill(); }, 'Account'),
        el('form', { class: 'acct-form', onsubmit: (e) => { e.preventDefault(); e.stopPropagation(); go(); } },
          el('label', { class: 'f' }, el('span', { class: 'lab', text: 'Username' }), user),
          el('label', { class: 'f' }, el('span', { class: 'lab', text: 'Password' }), pw),
          pw2 ? el('label', { class: 'f' }, el('span', { class: 'lab', text: 'Repeat password' }), pw2) : null,
          msg, submit), // (the answer above the button: below it, it was out of view on phones, and Create account seemed to do nothing, up to 2.3.0)
        // replaceChildren converts a missing link group to the text "null" in offline copies.
        UI.siteLinks(true) || document.createDocumentFragment(),
        el('p', { class: 'small muted', text: mode === 'create'
          ? 'No email needed. Usernames are 3–20 letters, digits, dashes or underscores and are shown on the boards; passwords are 8–64 characters. There is no password reset, so keep it somewhere safe. Sign in with the same username on any device to see your verified scores there.'
          : 'Sign in with the username and password of your online account, on any device.' })];
      // the earlier e-mail link sign-in stays for accounts made with it (team addresses only, until an e-mail service is set up)
      if (!UI.linkBlocked()) {
        const email = el('input', { type: 'email', placeholder: 'you@example.com', 'aria-label': 'Email', autocomplete: 'email', maxlength: '200' });
        const send = async () => say(await Online.requestLink(email.value));
        email.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); send(); } });
        kids.push(el('details', { class: 'acct-link' }, el('summary', { text: 'Made your account with an email link?' }), el('div', { class: 'row' }, email, el('button', { class: 'btn', onclick: send }, 'Email me a sign-in link'))));
      }
      return kids;
    };
    const fill = () => {
      if (!Online.enabled()) { body.replaceChildren(el('p', { text: 'Online play is not available in this copy of the game (the one-file download, or a page opened from disk). Use the published game page to sign in. Playing never needs an account.' })); return; }
      if (Online.signedIn()) { body.replaceChildren(SCREENS.accountChip({ here: true }), SCREENS.onlinePanel(), SCREENS.myScores()); return; }
      const family = UI.familyLink();
      body.replaceChildren(el('p', null,
        family ? ['Under 13? Skip sign-in and play the ', family, '. '] : null,
        'Accounts are optional. The server replays your inputs to verify public scores. Choose a nickname that keeps your identity private.'), ...form());
      if (!Input.isTouch()) setTimeout(() => { const u = $('#acct-user'); if (u && UI.current === 'account') UI.focus(u); }, 40);
    };
    // (signed in, or out again: from the top, with the form to sign in and nothing of the last answer in it)
    SCREENS.live(body, () => { if (Online.signedIn() === was) return; if (was) { mode = 'signin'; msg.textContent = ''; msg.classList.remove('bad'); } was = Online.signedIn(); const here = body.contains(document.activeElement); fill(); if (!body.isConnected) return; body.closest('.body').scrollTop = 0; if (here && was) UI.focus(body.closest('.wide').querySelector('.btn')); /* (on Back: the form that had the keyboard's place is gone) */ });
    return UI.wide('Online account', body);
  },
  // the signed-in player's verified bests on every board (from the server: the same on every device)
  myScores() {
    const box = el('div', { class: 'my-scores' });
    let asked = false, tries = 0;
    // asked again a few times while the screen is open: a failed first read left "Loading…" for good (pass CW b-P4-4)
    const ask = () => { if (!Online.signedIn() || !Online.uid() || Online.myAt || (tries && !box.isConnected)) return; if (tries++ < 4) { Online.syncMine(); setTimeout(ask, 8000); } else Online.emit(); };
    return SCREENS.live(box, () => {
      if (!Online.signedIn()) { box.replaceChildren(); return; }
      if (!asked && Online.uid()) { asked = true; ask(); }
      const keys = SCREENS.onlineKeys().concat(SCREENS.onlineKeys(true)).filter((k) => Online.my[k]);
      box.replaceChildren(el('h3', { text: 'Your verified online bests' }),
        keys.length ? el('div', { class: 'kv' }, keys.map((k) => el('div', null, el('div', { class: 'sc' }, el('b', { 'data-fit': '', text: fmtNum(Online.my[k].score) })), el('i', { title: 'Your rank', text: '#' + fmtNum(Online.my[k].rank) }), el('span', { text: Online.label(k) }))))
          : el('p', { class: 'small muted', text: Online.myAt ? 'No verified runs on the current boards yet.' : tries > 4 ? 'Could not load your verified bests right now.' : 'Loading…' }));
      if (box.isConnected) UI.fitLines(box); // (they arrive after the screen is shown)
    });
  },
  // the table of one online board; rows from the server only (a row marked run is this run's own, unverified score)
  boardTable(rows, opts = {}) {
    return el('table', { class: 'board-table' },
      el('thead', null, el('tr', null, ['#', 'Player', 'Score'].concat(opts.short ? [] : ['Distance', 'Time']).map((h, k) => el('th', { text: h, scope: 'col', class: k > 2 ? 'opt' : null })))),
      el('tbody', null, rows.map((r) => el('tr', { class: (r.me ? 'me' : '') + (r.run ? ' run' : '') + (r.gap ? ' gap' : ''), 'aria-hidden': r.gap ? 'true' : null },
        el('td', { text: r.gap ? '⋮' : r.rank ? String(r.rank) : '—' }),
        // the name gives way (an ellipsis), its tag and the score never do (pass CV b-P3-4)
        el('td', { class: 'bcell' }, r.gap ? '' : el('div', { class: 'bwrap' + (r.run ? ' tg-run' : r.me ? ' tg-you' : '') }, el('span', { class: 'bname', text: r.name }), r.me && !r.run ? el('span', { class: 'btag', text: ' (you)' }) : r.run ? el('span', { class: 'btag', text: ' (not verified)' }) : null)),
        el('td', { text: r.gap ? '' : fmtNum(r.score) }),
        opts.short ? null : el('td', { class: 'opt', text: r.gap || r.dist == null ? '' : fmtNum(r.dist) + ' m' }),
        opts.short ? null : el('td', { class: 'opt', text: r.gap || r.time == null ? '' : fmtTime(r.time) })))));
  },
  // many tabs on a phone: one row that scrolls sideways, opened at the chosen tab, instead of filling the first screen
  // (pass CS b-P4-8); wider screens wrap as before
  tabStrip(seg) {
    seg.classList.add('tabstrip');
    let w = 0;
    const edge = () => { const more = seg.scrollWidth - seg.clientWidth; seg.classList.toggle('more-l', more > 2 && seg.scrollLeft > 2); seg.classList.toggle('more-r', more > 2 && seg.scrollLeft < more - 2); }; // fades out where more boards wait
    const mid = () => { const on = seg.querySelector('.on'); w = seg.clientWidth; if (on && seg.scrollWidth > w) seg.scrollLeft += on.getBoundingClientRect().left - seg.getBoundingClientRect().left - (w - on.offsetWidth) / 2; edge(); };
    requestAnimationFrame(mid);
    seg.addEventListener('scroll', edge, { passive: true });
    // again when the phone is turned (only then: a browser bar that comes or goes must not undo the player's own scrolling)
    const turned = () => { if (!seg.isConnected) window.removeEventListener('resize', turned); else if (seg.clientWidth !== w) mid(); };
    window.addEventListener('resize', turned);
    return seg;
  },
  // one online board (top 50), with the player's own verified best
  onlineBoard(day) {
    const box = el('div', { class: 'online-board' });
    const mine = el('p', { class: 'small' });
    const list = el('div', { class: 'scroll' }, el('p', { class: 'small muted', text: 'Loading the online board…' }));
    let at = null; // where the own row stands in the list shown (null: not there yet, -1: not on it)
    // where the marked row is on the first screen it says it all: the line above the table would only repeat it, and take a player's room on a phone (2.3.0)
    const seen = () => { const r = at >= 0 && list.querySelector('tr.me'), p = r && r.closest('.body'); return !!p && r.getBoundingClientRect().bottom - p.getBoundingClientRect().top + p.scrollTop <= p.clientHeight; };
    const say = () => { mine.hidden = true; mine.hidden = !mine.textContent || at === null || seen(); };
    const load = async (force) => {
      try {
        const rows = await Online.board(day, force); at = Online.mineAt(rows, day); // the row of the verified best, not any row with the name (pass CS b-P3-1)
        Online.freshen();
        list.replaceChildren(rows.length ? SCREENS.boardTable(rows.map((r, i) => Object.assign({ rank: i + 1, me: i === at }, r)))
          : el('p', { class: 'small muted', text: Online.isDay(day) ? 'No verified runs on today\'s course yet. Be the first!' : 'No verified runs on this board yet. Be the first!' }));
      } catch (e) { list.replaceChildren(el('p', { class: 'small muted online-off', text: 'Online rankings unavailable: you are offline, or the service cannot be reached. Your records on this device are not affected.' })); at = -1; }
      say(); return at !== -1 || !list.querySelector('.online-off');
    };
    let sig = null; // the own row is marked again when the verified best or the name arrives or changes
    SCREENS.live(mine, () => { const m = Online.bestAt(day); /* the same source as the marked row (pass CU b-P4-4) */ const g = JSON.stringify([m || null, Online.signedIn() && Online.st.name]); if (sig !== null && g !== sig) load(false); sig = g; mine.textContent = Online.signedIn() && m ? `Your verified best here: ${fmtNum(m.score)} · rank #${fmtNum(m.rank)}` : ''; say(); });
    box.append(el('div', { class: 'board-head' }, el('div', { class: 'bh' }, el('h3', { text: Online.label(Online.base(day)) }), el('span', { class: 'tag online-tag', text: 'Online · verified' + (Online.unranked(day) ? ' · unranked' : '') })), el('button', { class: 'btn sm', onclick: async (e) => { const b = e.currentTarget, off = 'aria-disabled'; if (b.getAttribute(off)) return; b.setAttribute(off, 'true'); /* (not disabled: that would take the focus from the keyboard and the gamepad) */ const ok = await load(true); b.removeAttribute(off); if (ok) UI.said(b, 'Updated'); } }, 'Refresh'), mine), list); // (it gave no sign that anything had happened, up to 2.3.0)
    load(false);
    return box;
  },
  // Online leaderboards: every ranked mode's verified board; anyone can look, signing in is only needed to be on it
  online(data) {
    const unr = data.key ? Online.unranked(data.key) : data.unr != null ? !!data.unr : !!Save.data.settings.unranked;
    const keys = SCREENS.onlineKeys(unr), cur = keys.includes(data.key) ? data.key : keys[0];
    const short = (k) => { k = Online.base(k); return Online.isDay(k) ? 'Daily' : /^weekly-/.test(k) ? 'Weekly' : Modes.label(k); };
    const modeOf = (k) => { k = Online.base(k); return Online.isDay(k) ? 'daily' : /^weekly-/.test(k) ? 'weekly' : k.startsWith('timetrial-') ? 'timetrial' : k; };
    const chip = SCREENS.accountChip({ from: () => UI.show('online', { key: cur }), why: 'Sign in to be listed (optional).' }), low = matchMedia('(max-height: 460px) and (min-width: 560px) and (pointer: coarse)');
    const page = UI.wide('Online leaderboards',
      // (on a phone the screen goes without it: with it the last button was cut off at the lower edge, 2.1.11; guests: 2.3.0)
      el('p', { class: 'small muted online-intro', text: 'Worldwide boards. The server replays every run to verify it. Your own runs are under Records.' }),
      chip,
      SCREENS.rankTabs(unr, (u) => UI.show('online', { unr: u, focusSel: '.rank-tabs .btn.on' })),
      SCREENS.tabStrip(W.tabs(keys.map((k) => [k, short(k)]), cur, (k) => UI.show('online', { key: k, focusSel: '.tabstrip .btn.on' }), 'Board')),
      Online.enabled() ? SCREENS.onlineBoard(cur) : el('p', { class: 'muted online-off', text: 'Online rankings are unavailable in this copy of the game.' }),
      el('div', { class: 'row foot-row' },
        el('button', { class: 'btn primary', id: 'online-play', onclick: () => { const m = modeOf(cur), S = Save.data.settings; if (m === 'timetrial') S.timeTrial = Number(Online.base(cur).split('-')[1]); if (!!S.unranked !== unr) UI.toast(unr ? 'The main menu switch is now on Unranked.' : 'The main menu switch is now on Ranked.', unr ? 'Unranked play' : 'Ranked play'); S.unranked = unr; Save.touch(); Main.startRun(m); } }, 'Play ' + short(cur), unr ? el('span', { class: 'opt', text: ' (unranked)' }) : null),
        el('button', { class: 'btn', onclick: () => UI.show('boards', { key: (unr ? 'u-' : '') + (modeOf(cur) === 'timetrial' ? Online.base(cur) : modeOf(cur)) }) }, 'My records', el('span', { class: 'opt', text: ' on this device' }))));
    page.querySelector('.head h2').classList.add('snug'); // on one line on a phone
    // a phone held sideways: the players first, the account below the buttons (nobody of the board was in view with the browser's bar)
    const place = () => { if (low.matches) page.querySelector('.foot-row').after(chip); else page.querySelector('.online-intro').after(chip); }, turned = () => { if (page.isConnected) place(); else low.removeEventListener('change', turned); };
    if (low.matches) place(); low.addEventListener('change', turned);
    return page;
  },
  onlinePanel() {
    const box = el('div'), msg = el('p', { class: 'small online-msg', role: 'status' });
    // (an account deleted on the account screen: the panel is gone with it, so the answer comes as a notice)
    const say = (r) => { if (!msg.isConnected) { UI.toast(r.msg); return; } msg.textContent = r.msg; msg.classList.toggle('bad', !r.ok); if (!r.ok) Sound.play('error'); UI.into(msg); };
    let name = null, queued = null; // updated in place (a name found after sign-in, the queue count) without a rebuild
    const queueText = () => { const n = Online.st.queue.filter(Online.mine).length; return n ? `${n} ${n === 1 ? 'run' : 'runs'} waiting to be sent.` : ''; }; // this account's only (pass BZ b-6)
    const fill = () => {
      name = null; queued = null;
      const kids = [el('p', { class: 'small muted', text: 'An account is used only for the online leaderboards; playing never needs one. The server re-plays your recorded inputs to verify each score, so only verified scores are ranked. Re-playing stops forged scores; it cannot tell a flawless bot from a player.' })];
      if (!Online.signedIn()) {
        kids.push(el('div', { class: 'row' }, el('button', { class: 'btn primary', id: 'online-signin', onclick: () => { const at = UI.current; UI.openAccount(at === 'settings' ? () => UI.show('settings', { tab: 'online' }) : null); } }, 'Sign in / Create account')));
      } else {
        name = el('input', { type: 'text', value: Online.st.name || '', 'aria-label': 'Display name', maxlength: '20', oninput: () => { name.dataset.typed = '1'; } });
        queued = el('p', { class: 'small muted', text: queueText() }); queued.hidden = !queued.textContent;
        kids.push(W.field('Display name on the board', el('div', { class: 'row name-row' }, name, el('button', { class: 'btn', onclick: async () => say(await Online.setName(name.value)) }, 'Save name'))),
          msg, // (below its button: at the end of the panel it was out of view on phones, up to 2.3.0)
          Online.loginName() ? el('p', { class: 'small muted', id: 'acct-login', text: `Sign-in username: ${Online.loginName()}. It stays the same when you change the display name; there is no password reset.` }) : null,
          queued,
          el('div', { class: 'row' },
            el('button', { class: 'btn', onclick: async () => { const gone = await Online.signOut(); say({ ok: true, msg: gone !== false && !Online.signedIn() ? 'Signed out.' : 'Another sign-in on this device (from another tab) is kept.' }); } }, 'Sign out'),
            el('button', { class: 'btn danger', onclick: async () => { if (await UI.confirm('Delete your online account and all your online scores? Your progress on this device is not affected.', 'Delete online account')) say(await Online.deleteAccount()); } }, 'Delete online account')));
      }
      if (!kids.includes(msg)) kids.push(msg);
      box.replaceChildren(...kids.filter(Boolean));
    };
    let was = null;
    return SCREENS.live(box, () => {
      if (Online.signedIn() !== was) { was = Online.signedIn(); fill(); return; }
      if (queued) { queued.textContent = queueText(); queued.hidden = !queued.textContent; }
      if (name && !name.dataset.typed && document.activeElement !== name) name.value = Online.st.name || '';
    });
  },
  boards(data) {
    const unr = data.key ? data.key.startsWith('u-') : data.unr != null ? !!data.unr : !!Save.data.settings.unranked, u = unr ? 'u-' : '';
    const keys = ['classic', 'hardcore', 'timetrial-30', 'timetrial-60', 'timetrial-90', 'timetrial-180', 'rooftop', 'nojump', 'precision', 'daily', 'weekly'].map((k) => u + k);
    const cur = keys.includes(data.key) ? data.key : keys[0], base = cur.slice(u.length);
    const rows = Save.data.boards[cur] || [];
    return UI.wide({ title: 'Records on this device', top: true },
      el('div', { class: 'row foot-row' }, el('p', { class: 'small muted', text: 'Your own top 10 runs per ranked mode, stored only on this device (not online).' }),
        Online.enabled() ? el('button', { class: 'btn sm', id: 'to-online', onclick: () => UI.show('online', { key: u + (base === 'daily' ? localDateKey() : base === 'weekly' ? 'weekly-' + isoWeekKey() : base) }) }, 'Online leaderboards\u00a0→') : null),
      SCREENS.rankTabs(unr, (v) => UI.show('boards', { unr: v, focusSel: '.rank-tabs .btn.on' })),
      SCREENS.tabStrip(W.tabs(keys.map((k) => [k, Modes.label(k.slice(u.length))]), cur, (k) => UI.show('boards', { key: k, focusSel: '.tabstrip .btn.on' }), 'Mode')),
      base === 'daily' ? el('h3', { text: `Your top 10${unr ? ' unranked' : ''} Daily runs on this device (all days)` }) : null,
      rows.length ? el('div', { class: 'scroll rec-box' }, el('table', { class: 'rec-table' },
        el('thead', null, el('tr', null, ['#', 'Score', 'Distance', 'Time', 'Top speed', 'Date', ''].map((h, i) => el('th', { class: i > 1 && i < 6 ? 'opt' : null, text: h })))),
        el('tbody', null, rows.map((r, i) => el('tr', null, el('td', { text: String(i + 1) }), el('td', null, fmtNum(r.score), el('div', { class: 'more', text: UI.pieces(fmtNum(r.dist) + ' m', fmtTime(r.time), (r.speed || 0) + ' km/h', fmtDate(r.date)) })), el('td', { class: 'opt', text: fmtNum(r.dist) + ' m' }),
          el('td', { class: 'opt', text: fmtTime(r.time) }), el('td', { class: 'opt', text: (r.speed || 0) + ' km/h' }), el('td', { class: 'opt', text: fmtDate(r.date) }),
          el('td', null, SCREENS.raceSeed(cur, r.seed)))))))
        : el('p', { class: 'muted', style: { marginTop: '12px' }, text: 'No runs recorded here yet.' }));
  },
  settings(data) {
    const tab = data.tab || 'graphics';
    const S = Save.data.settings;
    const apply = () => { Save.touch(); Main.applySettings(); };
    const tabs = W.tabs([['graphics', 'Graphics'], ['audio', 'Audio'], ['controls', 'Controls'], ['access', 'Accessibility'], ['data', 'Data']].concat(Online.enabled() ? [['online', 'Online']] : []), tab, (t) => UI.show('settings', { tab: t, focusTab: true }));
    tabs.setAttribute('aria-label', 'Settings sections');
    const body = el('div');
    const G = S.gfx;
    const custom = (fn) => (v) => { fn(v); G.preset = 'custom'; apply(); UI.markPreset(); };
    if (tab === 'graphics') {
      const presetSeg = W.seg(Object.entries(GFX_NAMES), G.preset, (p) => {
        G.preset = p; if (GFX_PRESETS[p]) Object.assign(G, GFX_PRESETS[p]); if (p === 'auto') { Object.assign(G, GFX_PRESETS.medium); Main.resetAutoTier(); } // Automatic starts again from its first tier
        apply(); UI.show('settings', { tab: 'graphics' });
        if (!Input.isTouch()) setTimeout(() => { const on = document.querySelector('#gfx-preset .btn.on'); if (on) UI.focus(on); }, 40); // focus stays on the preset, not Back (pass CV b-P4-1)
      });
      presetSeg.id = 'gfx-preset';
      body.append(W.field('Quality preset', presetSeg),
        el('p', { class: 'small muted', text: 'Automatic starts at Medium and lowers the resolution if the frame rate drops. Low and Ultra Low suit Chromebooks.' }),
        W.slider('Render resolution', G.scale, 0.35, 2, 0.05, custom((v) => { G.scale = v; }), (v) => Math.round(v * 100) + '%'),
        W.slider('Render distance', G.dist, 60, 320, 10, custom((v) => { G.dist = v; }), (v) => v + ' m'),
        W.slider('Particle density', G.particles, 0, 2, 0.1, custom((v) => { G.particles = v; }), (v) => Math.round(v * 100) + '%'),
        W.toggle('Anti-aliasing', G.aa, custom((v) => { G.aa = v; })),
        W.toggle('Bloom', G.bloom, custom((v) => { G.bloom = v; }), 'Post-processing glow. Costly on Chromebooks.'),
        W.toggle('Glow', G.glow, custom((v) => { G.glow = v; })),
        W.toggle('Shadows', G.shadows, custom((v) => { G.shadows = v; })),
        W.toggle('Reflections', G.reflections, custom((v) => { G.reflections = v; })),
        W.field('Environmental detail', W.seg([[0, 'Minimal'], [1, 'Low'], [2, 'Medium'], [3, 'High']], G.detail, custom((v) => { G.detail = v; }))),
        W.toggle('Motion blur', G.motionBlur, custom((v) => { G.motionBlur = v; })),
        W.toggle('Camera shake', G.shake, (v) => { G.shake = v; apply(); }),
        W.toggle('Ghost of your best run', G.ghost !== false, (v) => { G.ghost = v; Save.touch(); if (typeof Render !== 'undefined') Render.dirty = true; }, 'When you race the same seed again (Race seed, the Daily Challenge on the same day, or the Weekly Challenge in the same week), a translucent sphere replays your best run and the HUD shows the gap.'),
        W.toggle('Biomes', G.biomes !== false, (v) => { G.biomes = v; apply(); }, 'The scenery changes as you travel (Neon City, Crystal Spires, Aurora Heights…). Off keeps one look. Your theme colours are used either way.'),
        W.slider('Field of view', G.fov, 55, 100, 1, (v) => { G.fov = v; apply(); }, (v) => v + '°'),
        W.field('Frame rate limit', W.seg([[0, 'Unlimited'], [30, '30'], [60, '60'], [120, '120']], G.fpsLimit, (v) => { G.fpsLimit = v; apply(); })),
        W.toggle('FPS counter', G.showFps, (v) => { G.showFps = v; apply(); }),
        W.toggle('Reduced motion', G.reducedMotion, (v) => { G.reducedMotion = v; apply(); }, 'No camera shake, speed zoom or motion blur; calmer menus.'));
    } else if (tab === 'audio') {
      const A = S.audio;
      const sa = () => { Sound.init(); Sound.apply(A); Save.touch(); };
      body.append(W.toggle('Mute all', A.muted, (v) => { Save.heldMute = false; A.muted = v; sa(); }),
        W.slider('Master volume', A.master, 0, 1, 0.01, (v) => { A.master = v; sa(); }, (v) => Math.round(v * 100) + '%'),
        W.slider('Music volume', A.music, 0, 1, 0.01, (v) => { A.music = v; sa(); }, (v) => Math.round(v * 100) + '%'),
        W.slider('Effects volume', A.sfx, 0, 1, 0.01, (v) => { A.sfx = v; sa(); }, (v) => Math.round(v * 100) + '%'),
        W.slider('Interface volume', A.ui, 0, 1, 0.01, (v) => { A.ui = v; sa(); Sound.play('click'); }, (v) => Math.round(v * 100) + '%'),
        W.toggle('Music', A.musicOn, (v) => { A.musicOn = v; sa(); }), W.toggle('Sound effects', A.sfxOn, (v) => { A.sfxOn = v; sa(); }),
        W.toggle('Interface sounds', A.uiOn, (v) => { A.uiOn = v; sa(); }), W.toggle('Rolling sound', A.rollOn, (v) => { A.rollOn = v; sa(); }),
        W.toggle('Wind sound', A.windOn, (v) => { A.windOn = v; sa(); }),
        el('p', { class: 'small muted', text: 'All music and sound is generated live by your browser. ' + (UI.touchOnly() ? 'Audio starts after your first tap.' : 'Audio starts after your first click or key press.') }));
    } else if (tab === 'controls') {
      const C = S.controls, dup = Input.conflicts();
      const rows = ACTIONS.map(([a, label]) => {
        const keys = C.keys[a];
        const slot = (i) => {
          const code = keys[i];
          return el('button', { class: 'btn sm' + (code && dup.has(code) ? ' danger' : ''), 'aria-label': `${label} key ${i + 1}: ${keyName(code)}`, onclick: (e) => {
            const b = e.currentTarget; for (const o of body.querySelectorAll('[data-was]')) { o.textContent = o.dataset.was; delete o.dataset.was; } // (one slot waits at a time: two could say so, up to 2.3.0)
            b.dataset.was = keyName(code); b.textContent = 'Press a key…';
            Input.capture((c) => { if (c) { if (c === 'Backspace' || c === 'Delete') keys.splice(i, 1); else if (i >= keys.length) keys.push(c); else keys[i] = c; } Save.touch(); UI.again(); }); // (the focus stays on the slot)
          } }, keyName(code));
        };
        return el('tr', null, el('td', { text: label }), el('td', null, slot(0)), el('td', null, slot(1)));
      });
      // keyboard rebinding: hidden on touch-only devices (no keyboard to bind)
      body.append(...[el('div', { class: 'kbd-only' }, dup.size ? el('p', { class: 'warn', text: `Duplicate bindings: ${[...dup].map(keyName).join(', ')} — the first action listed wins. Rebind one of them.` }) : null,
        el('p', { class: 'small muted', text: 'Click a key slot, then press the new key. Backspace clears a slot, Escape cancels.' }),
        el('div', { class: 'scroll' }, el('table', null, el('thead', null, el('tr', null, el('th', { text: 'Action' }), el('th', { text: 'Key 1' }), el('th', { text: 'Key 2' }))), el('tbody', null, rows))),
        el('div', { class: 'row', style: { margin: '10px 0' } }, el('button', { class: 'btn', onclick: () => { C.keys = deepClone(DEFAULT_KEYS); Input.cfg = C; Save.touch(); UI.show('settings', { tab: 'controls' }); UI.toast('Default controls restored'); } }, 'Restore defaults'))),
        W.slider('Steering sensitivity', C.sensitivity, 0.3, 2.5, 0.05, (v) => { C.sensitivity = v; Save.touch(); }, (v) => '×' + v.toFixed(2)),
        W.toggle('Invert steering', C.invert, (v) => { C.invert = v; Save.touch(); }),
        W.toggle('Manual jump', C.manualJump !== false, (v) => { C.manualJump = v; Save.touch(); if (Main.run && !Main.run.P.forceNoJump) Main.run.P.jump = v; UI.touchButtons(); UI.touchHintSet(); }, (UI.touchOnly() ? 'Swipe up anywhere to jump; steering carries on (gamepad: A).' : `Jump with ${UI.keyNames('jump', 'start')} during a run (touch: swipe up or the ▲ button, gamepad: A).`) + ' Courses never require it — the safe route always stays on the ground.'),
        W.toggle('Fast fall', C.fastFall !== false, (v) => { C.fastFall = v; Save.touch(); if (Main.run) Main.run.P.fastFall = v; UI.touchButtons(); UI.touchHintSet(); }, (UI.touchOnly() ? 'Swipe down while in the air to drop faster and choose where you land (gamepad: d-pad or stick down).' : `Hold ${UI.keyNames('drop')} in the air to drop faster and choose where you land (touch: swipe down in the air or the ▼ button, gamepad: d-pad or stick down).`) + ' It never adds forward speed.'),
        W.slider('Touch sensitivity', C.touchSens, 0.3, 2.5, 0.05, (v) => { C.touchSens = v; Save.touch(); }, (v) => '×' + v.toFixed(2)),
        UI.touchOnly() ? null : W.field('On-screen buttons', W.seg([['auto', 'Automatic'], ['on', 'Always'], ['off', 'Never']], C.touchButtons, (v) => { C.touchButtons = v; apply(); })),
        Haptics.ok ? W.field('Vibration', W.seg([['auto', 'Touch devices'], ['on', 'On'], ['off', 'Off']], C.haptics || 'auto', (v) => { C.haptics = v; Save.touch(); Haptics.pulse(30); })) : null,
        W.toggle('Gamepad', C.gamepad, (v) => { C.gamepad = v; Save.touch(); }, 'Left stick or D-pad steers; A starts, Start pauses, Y restarts, B goes back.'),
        W.slider('Gamepad dead zone', C.deadzone, 0.05, 0.6, 0.01, (v) => { C.deadzone = v; Save.touch(); }, (v) => Math.round(v * 100) + '%'),
        el('p', { class: 'small muted touch-hint-set', text: 'Touch: ' + touchHint() })].filter(Boolean));
    } else if (tab === 'access') {
      const A = S.access;
      body.append(W.toggle('High-contrast mode', A.highContrast, (v) => { A.highContrast = v; apply(); }, 'Solid panels, stronger outlines, guaranteed hazard contrast.'),
        W.toggle('Automatic contrast protection', A.contrastProtect, (v) => { A.contrastProtect = v; apply(); }, 'Quietly adjusts hazards, the sphere and text if a theme makes them hard to see.'),
        W.toggle('Reduced motion', S.gfx.reducedMotion, (v) => { S.gfx.reducedMotion = v; apply(); }),
        W.toggle('Camera shake', S.gfx.shake, (v) => { S.gfx.shake = v; apply(); }),
        W.toggle('Flash reduction', A.flashReduce, (v) => { A.flashReduce = v; apply(); }, 'No full-screen flashes on crashes.'),
        // (it stays under the finger that pulls it: the text above it grows, too)
        W.slider('Text size', A.textSize, 0.8, 1.5, 0.05, (v) => { const r = document.querySelector('#ui input[aria-label="Text size"]'), at = () => r.getBoundingClientRect().top, y = r && at(); A.textSize = v; apply(); UI.fitLines(); if (r) r.closest('.body').scrollTop += at() - y; }, (v) => Math.round(v * 100) + '%'),
        W.slider('HUD scale', A.hudScale, 0.6, 1.6, 0.05, (v) => { A.hudScale = v; apply(); }, (v) => Math.round(v * 100) + '%'),
        W.toggle('Theater mode', !!S.theater, (v) => { S.theater = v; Save.touch(); $('#app').classList.toggle('theater', v); }, 'Hides the HUD during runs for a clean view — handy for embeds and recording.'),
        W.field('Colour-blind friendly themes', el('div', { class: 'row' }, PRESETS.filter((p) => p.tags.includes('colorblind')).map((p) => el('button', { class: 'btn sm', onclick: () => { Main.setTheme(p); UI.toast(`${p.name} applied`); } }, p.name)))),
        el('p', { class: 'small muted', text: 'Hazards always carry diagonal stripes and pulsing markers, so they can be recognised without relying on colour.' }));
    } else if (tab === 'online' && Online.enabled()) {
      body.append(SCREENS.accountChip({ from: () => UI.show('settings', { tab: 'online' }), guest: false }), SCREENS.onlinePanel()); // (for a guest the button of the panel below: it stood there twice, up to 2.3.0)
    } else if (tab === 'data') {
      const txt = el('textarea', { placeholder: 'Paste exported save data here', 'aria-label': 'Save data' });
      const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
      const doImport = async (t) => {
        if (!t.trim()) { UI.toast('Paste your exported save into the box first.'); return; } // (it asked whether to replace everything first, up to 2.3.0)
        if (!(await UI.confirm('Importing replaces all current progress, settings and themes on this device. Continue?', 'Import'))) return;
        try { Main.takeSave(t); UI.toast('Save data imported'); UI.show('settings', { tab: 'data' }); }
        catch (e) { UI.toast(e.message, 'Import failed'); Sound.play('error'); }
      };
      file.addEventListener('change', () => { const f = file.files[0]; if (f) f.text().then(doImport); file.value = ''; }); // (emptied, or choosing the same file again after Cancel did nothing, 2.1.10)
      body.append(
        el('p', { text: Store.ok || App.inside ? `Progress is saved automatically in this ${App.inside ? 'app' : 'browser'}.` : 'Browser storage is unavailable here, so progress lasts only until you close the page. Export your save to keep it.' }),
        el('div', { class: 'row' },
          el('button', { class: 'btn', onclick: () => { const ok = downloadText(`prism-descent-save-${localDateKey()}.json`, Save.exportText()); if (!ok || !App.inside) UI.toast(ok ? 'Save downloaded' : 'Download blocked — use Copy instead'); } }, 'Download save'),
          el('button', { class: 'btn', onclick: async () => UI.toast((await copyText(Save.exportText())) ? 'Save data copied' : 'Copy failed') }, 'Copy save data')),
        el('h3', { text: 'Import save' }), txt,
        el('div', { class: 'row', style: { marginTop: '8px' } }, el('button', { class: 'btn', onclick: () => doImport(txt.value) }, 'Import pasted data'), el('button', { class: 'btn', onclick: () => file.click() }, 'Import file…'), file),
        el('h3', { text: 'Reset' }),
        el('div', { class: 'row' },
          el('button', { class: 'btn danger', onclick: async () => { if (await UI.confirm('Reset ALL progress — records, achievements, levels, shards, statistics, unlocked cosmetics and custom themes? Your settings (controls, graphics, audio, accessibility) are kept. This cannot be undone.', 'Reset everything')) { Save.reset(); Race.wipe(); resetSession(); Main.applySettings(); Main.setTheme(PRESETS[0], false); Main.applyCosmetics(); UI.toast('Progress reset'); if (Main.run && Main.state !== 'menu') Main.quitToMenu(); else UI.show('menu'); } } }, 'Reset progress'),
          el('button', { class: 'btn', onclick: async () => { if (await UI.confirm('Restore every setting to its default? Progress, themes and your mode setups (Custom course, Practice, Zen speed, Time Trial length) are kept.', 'Restore settings', false)) { Save.data.settings = Save.defaultSettings(Save.data.settings); /* a loaded course is not lost (passes BA, BC) */ Main.resetAutoTier(); Save.touch(); Main.applySettings(); UI.show('settings', { tab: 'data' }); UI.toast('Settings restored'); } } }, 'Restore default settings')),
        el('h3', { text: 'Offline & install' }),
        el('div', { class: 'row' },
          App.offer() ? el('button', { class: 'btn', id: 'data-app', onclick: () => { UI.show('android'); UI.ret = () => UI.show('settings', { tab: 'data' }); } }, App.inside ? 'Update the app' : 'Android app') : null,
          App.inside ? null : !window.PD_STANDALONE && /^https?:$/.test(location.protocol) ? el('a', { class: 'btn', href: 'dist/PrismDescent.html', download: 'PrismDescent.html', onclick: (e) => { if (navigator.onLine === false) { e.preventDefault(); UI.toast('The download needs a connection. The game itself keeps working offline.', 'Offline'); } } }, 'Download standalone HTML') : window.PD_STANDALONE ? el('span', { class: 'small muted', text: 'You are running the standalone file — it works offline as is.' }) : '', // (pass CF b-F5)
          UI.installEvt ? el('button', { class: 'btn', onclick: () => { UI.installEvt.prompt(); UI.installEvt = null; } }, App.offer() ? 'Install from the browser' /* (beside "Android app") */ : 'Install app') : null),
        UI.standalone() ? el('p', { class: 'small muted', id: 'install-state', text: App.inside ? 'This is the Android app. It starts without a connection, too, and new versions of the game arrive in it by themselves.' : 'Running as an installed app: it opens full screen and plays offline.' })
          : UI.iosBrowser() ? el('p', { class: 'small', id: 'ios-install', text: 'In Safari, play full screen from your Home Screen: tap Share, then “Add to Home Screen”. The Home Screen app keeps its own save, so to bring your progress along, use “Copy save data” above here and “Import pasted data” in the app.' }) : '', // never null: append() would print it (pass CC b-1)
        el('h3', { text: 'Developer tools' }),
        el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { Main.toggleDebug(); UI.show('settings', { tab: 'data' }); } }, UI.dbgEl ? 'Hide developer panel' : 'Show developer panel'), el('span', { class: 'small muted', text: (UI.touchOnly() ? '' : 'Also toggled with the ` key. ') + 'Unavailable during ranked runs.' })));
    }
    return UI.wide('Settings', tabs, body);
  },
  howto() {
    const k = (a) => Save.data.settings.controls.keys[a].map((c) => el('kbd', { text: keyName(c) }));
    const row = (label, keys) => el('tr', null, el('td', { text: label }), el('td', null, ...keys.flatMap((x) => [x, ' '])));
    return UI.wide('How to play',
      el('p', { text: 'Your sphere rolls downhill on its own and keeps getting faster. Steer to stay on the track, dodge hazards and use ramps to clear gaps. Leave the track or hit a hazard and the run ends.' }),
      el('h3', { text: 'Controls' }),
      el('table', { class: 'kbd-only' }, el('tbody', null, row('Steer left', k('left')), row('Steer right', k('right')), row('Start / restart', k('start')), row('Pause / back', k('pause')),
        row('Jump', k('jump').concat([el('span', { class: 'small muted', text: `(+ ${UI.keyNames('start')} during a run)` })])), row('Restart', k('restart')), row('Fullscreen', k('fullscreen')), row('Mute', k('mute')), row('Customise (from menus)', k('customize')))),
      UI.touchOnly() ? el('ul', { class: 'race-help' }, touchHints().map((x) => UI.gesture(...x))) : null, // (they stood in the smallest letters of the page, up to 2.5.0)
      el('p', { class: 'small muted', text: (UI.touchOnly() ? '' : 'Touch: ' + touchHint() + ' ') + 'Gamepad: stick or D-pad to steer, A or D-pad up to jump.' }),
      el('h3', { text: 'Reading the track' }),
      el('ul', null, ['Striped blocks, pillars and spinning bars are hazards; a pulsing diamond floats above each one.', 'Chevron-marked surfaces are ramps — they launch you. You can still steer in the air, but less.',
        'Cracked tiles collapse just after you roll over them, so keep moving.', 'Glowing pads give a speed boost. Floating shards are worth bonus points.', 'Banked turns lean into the curve; flat curves push you outward.',
        `Jump over low striped blocks, sliders and spinners — pillars are too tall. You can jump up to ${Math.round(PHYS.COYOTE * 1000)} ms after rolling off an edge, and a press up to ${Math.round(PHYS.JUMP_BUF * 1000)} ms before landing still counts. ${UI.touchOnly() ? 'Swipe down in the air' : `Hold ${Save.data.settings.controls.keys.drop.map(keyName).join(' / ') || 'the fast-fall key'} in the air`} to fast-fall and pick your landing spot.`,
        'Tunnels can be ridden through or on top: jump onto the roof for shards, boosts and rooftop chains — but the edges are open.']
        .map((t) => el('li', { text: t }))),
      el('h3', { text: 'Scoring' }),
      el('p', { text: 'You earn a point per metre (Hardcore doubles it). Near misses, perfect landings (from ramps and drops), hurdles (jumping over a hazard), gap jumps, rooftop landings, shards and boosts add bonuses. Chain them within 4 seconds to raise the combo multiplier up to ×5. The bar under the multiplier shows the time left. Shards score at the current multiplier but do not extend the chain.' }),
      window.PD_FAMILY ? null : el('h3', { text: 'Challenge a friend' }),
      window.PD_FAMILY ? null : el('p', { text: `With the results of a run, Challenge a friend sends it as a link, with your score${Race.me() ? ' and your name' : ''}. Your friend races your ghost on the same course and can challenge you back. Races are not on the online leaderboards.` }),
      el('h3', { text: 'Revives and unranked play' }),
      el('p', { text: `In eligible runs you can spend shards as you collect them. Finish the run to save the rest. Quitting from pause gives up unbanked shards. After a crash or fall, a revive takes you back to the last safe spot. Ranked runs allow one revive (◆\u00a0${Progress.REVIVE_COST.ranked[0]}). Unranked runs have separate records and up to three revives (◆\u00a0${Progress.REVIVE_COST.unranked.join('\u00a0/\u00a0')}). Revives are unavailable in Zen, Practice and Custom or with less than three seconds left in Time Trial.` }),
      el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => UI.show('tutorial', { then: () => UI.show('menu') }) }, 'Show the tutorial again')));
  },
  credits() {
    return UI.wide('Credits',
      el('p', null, el('b', null, 'Prism Descent'), ` v${VERSION}`),
      el('p', { text: 'Designed and developed by TheTwinSagez.' }),
      UI.siteLinks(),
      el('p', { text: 'Rendering with three.js (MIT licence, © three.js authors). Everything else — tracks, art, effects, music and sound — is generated procedurally by the game’s own code. No external assets or trackers.' + (Online.enabled() ? ' An account is used only for the optional online leaderboards.' : ' No accounts.') }), // (pass CF b-F6)
      el('p', { class: 'small muted', text: 'An original arcade game in the endless-downhill genre.' }));
  },
  pause() {
    const run = Main.run;
    return el('div', { class: 'center dim' }, el('div', { class: 'panel narrow pause-panel' },
      el('h2', null, 'Paused ', run && run.unranked ? el('span', { class: 'tag', style: { marginLeft: '6px' } }, 'Unranked') : null),
      run ? el('p', { class: 'muted', text: `${MODES[run.mode].name}${run.timeLimit ? `\u00a0${run.timeLimit}s` : ''} · ${fmtNum(Scoring.score(run))}\u00a0points · ${fmtNum(Math.floor(run.dist))}\u00a0m` }) : null,
      el('div', { class: 'nav' },
        el('button', { class: 'btn primary', 'data-autofocus': '', onclick: () => Main.resume() }, 'Resume'),
        run && run.mode === 'practice' && run.checkpoints ? el('button', { class: 'btn across', onclick: () => Main.restartCheckpoint() }, 'Restart from checkpoint') : null,
        el('button', { class: 'btn', onclick: () => Main.restart(false) }, 'Restart'),
        // runs that cannot end by crashing (Zen, invincible Practice) end here, and count
        run && (!run.lethal || run.invincible) ? el('button', { class: 'btn', onclick: () => Main.endRun('finish') }, 'Finish run') : null,
        el('div', { class: 'pair' }, el('button', { class: 'btn', onclick: () => UI.show('settings') }, 'Settings'), el('button', { class: 'btn', onclick: () => UI.show('studio') }, 'Customise')),
        el('div', { class: 'pair' }, el('button', { class: 'btn', onclick: () => { Main.wantShot = true; } }, 'Screenshot'),
          run ? el('button', { class: 'btn', id: 'pause-photo', onclick: () => UI.show('photo') }, 'Photo mode') : null),
        UI.canFullscreen() ? el('button', { class: 'btn', onclick: () => UI.fullscreen() }, 'Fullscreen') : null,
        el('button', { class: 'btn danger', onclick: async () => { if (await UI.confirm('Quit this run and return to the main menu? It will not be recorded.', 'Quit run')) Main.quitToMenu(); } }, 'Main menu'))));
  },
  // photo mode: the paused run without the HUD. A finger or the mouse turns the camera around the sphere; two fingers, the
  // wheel or + and − move it nearer or away; the arrow keys turn it, too. Nothing of the run changes: it is paused all the time
  photo() {
    Render.photoStart(Main.run.st);
    return el('div', { id: 'photo' }, ...cameraPad(), el('div', { class: 'photo-bar' },
      el('button', { class: 'btn primary', id: 'photo-save', onclick: () => { Main.wantShot = true; } }, 'Save picture'), el('button', { class: 'btn', id: 'photo-done', onclick: () => UI.back() }, 'Done')));
  },
  // a run once more (Replay in main.js), with photo mode's camera as soon as the player turns it
  replay() {
    const W = Replay.on, all = fmtTime(W.of.time);
    const view = el('button', { class: 'btn sm replay-view', id: 'replay-view', hidden: !W.cam, onclick: () => { Replay.behind(); view.hidden = true; pad.focus({ preventScroll: true }); } }, 'Camera behind');
    const play = el('button', { class: 'btn primary', id: 'replay-play', onclick: () => Replay.toggle() }), time = el('span', { class: 'replay-time' });
    const pace = () => (W.speed === 0.5 ? '½' : W.speed) + '×', speed = el('button', { class: 'btn', id: 'replay-speed', onclick: () => { W.speed = Replay.SPEEDS[(Replay.SPEEDS.indexOf(W.speed) + 1) % Replay.SPEEDS.length]; rate(); } });
    const rate = () => { speed.textContent = pace(); speed.setAttribute('aria-label', 'Speed ' + pace()); }; rate();
    // (a slider stops at its steps only: its end is the first one that is not before the last step of the run)
    const place = el('input', { type: 'range', id: 'replay-place', min: 0, max: Math.ceil(W.n / 12) * 12, step: 12, 'aria-label': 'Place in the run', oninput: () => { W.drag = true; W.to = Math.min(W.n, Number(place.value)); W.at = performance.now(); show(); }, onchange: () => { W.drag = false; } });
    for (const t of ['pointerup', 'pointercancel', 'blur']) place.addEventListener(t, () => { W.drag = false; });
    const set = (n, t) => { if (n.textContent !== t) n.textContent = t; };
    const show = () => { if (!W.drag) place.value = W.k < W.n ? W.k : place.max; const now = fmtTime(W.to == null ? W.run.time : W.to * SIM_DT); set(time, `${now} / ${all}`); place.setAttribute('aria-valuetext', now); set(play, W.end ? 'Again' : W.still ? 'Play' : 'Pause'); };
    W.ui = show; show();
    const [pad, hint] = cameraPad(() => { Replay.turn(); view.hidden = false; }, () => Replay.toggle()); if (W.cam) hint.classList.add('off');
    return el('div', { id: 'replay' }, pad, hint, view, Render.barEl = el('div', { class: 'photo-bar' }, el('div', { class: 'replay-line' }, place, time), play, speed,
      el('button', { class: 'btn', id: 'replay-save', onclick: () => { W.still = !W.end; Main.wantShot = true; show(); } }, 'Save picture'), el('button', { class: 'btn', id: 'replay-done', onclick: () => UI.back() }, 'Done')));
  },
  // the revive offer (2.1): after a crash, while the run can still be revived (Main.offerRevive)
  revive(d) {
    const run = d.run, cost = Progress.reviveCost(run), have = Progress.have(run), afford = have >= cost, mine = Math.max(0, Math.min(have, Progress.pending(run)));
    // (no ad button while an earlier run's ad has not answered yet: Main.revive takes one ad at a time, 2.1.7)
    const ad = typeof Ads !== 'undefined' && Ads.canReward() && (!Main._adRun || Main._adRun === run), busy = !!Main.reviveBusy;
    const left = run.reviveMax - run.revives;
    const cause = run.st.cause === 'fall' ? 'fall' : 'crash';
    const pips = el('span', { class: 'rv-pips', 'aria-hidden': 'true' }); for (let k = 0; k < run.reviveMax; k++) pips.append(el('i', { class: k < left ? 'on' : '' }));
    return el('div', { class: 'center dim' }, el('div', { class: 'panel narrow revive-panel' + (ad ? ' with-ad' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'revive-title', 'aria-describedby': 'revive-wallet', tabindex: '-1', 'data-autofocus': '' },
      el('div', { class: 'rv-head' },
        el('h2', { id: 'revive-title', text: cause === 'fall' ? 'Fell! Keep going?' : 'Crashed! Keep going?' }),
        run.race ? el('span', { class: 'tag', text: Race.mode(run.race) }) /* (it is on no leaderboard) */ : el('span', { class: 'tag' + (run.unranked ? '' : ' acc'), text: run.unranked ? 'Unranked' : 'Ranked' })),
      el('div', { class: 'rv-score' }, el('b', { text: fmtNum(Scoring.score(run)) }), el('span', { class: 'sr', text: ' points · ' }),
        el('span', { class: 'muted', text: run.race ? Race.short(run.race, Scoring.score(run)) : `${MODES[run.mode].name}${run.timeLimit ? ` ${run.timeLimit}s` : ''} · ${fmtNum(Math.floor(run.dist))} m` })),
      el('div', { class: 'rv-left' }, pips, el('span', { class: 'small', text: left === 1 ? (run.reviveMax === 1 ? `One revive ${run.race ? 'in this race' : 'per ranked run'}` : `Last revive of this ${run.race ? 'race' : 'run'}`) : `${left} revives left in this ${run.race ? 'race' : 'run'}` })),
      busy ? el('p', { class: 'small', role: 'status', text: 'Playing the ad…' }) : null,
      el('div', { class: 'nav' },
        ad ? el('button', { class: 'btn primary', id: 'revive-ad', disabled: busy, onclick: () => Main.revive('ad') }, 'Watch an ad to revive') : null,
        el('button', { class: 'btn rv-buy' + (ad ? '' : ' primary'), id: 'revive-shards', 'aria-describedby': 'revive-wallet', disabled: busy || !afford, onclick: () => Main.revive('shards') },
          el('span', { class: 'rv-lbl' }, 'Revive for ', el('span', { class: 'rv-cost' }, '◆ ' + fmtNum(cost)), ' shards')),
        // the wallet: what is there, and with too few shards a bar toward the price
        el('div', { class: 'rv-wallet' + (afford ? '' : ' short') },
          afford ? null : el('div', { class: 'rv-bar', 'aria-hidden': 'true' }, el('i', { style: { width: Math.round(100 * have / cost) + '%' } })),
          el('p', { class: 'small', id: 'revive-wallet' }, `You have ◆ ${fmtNum(have)} shards` + (mine > 0 ? ` (◆ ${fmtNum(mine)} from this run)` : '') + (afford ? '' : `: ◆ ${fmtNum(cost - have)} more for this revive`) + '.', afford ? null : el('span', { class: 'rv-tip', text: ' Collect shards in runs to buy revives.' }))),
        el('button', { class: 'btn', id: 'revive-no', disabled: busy, onclick: () => Main.declineRevive() }, 'No thanks — see results'),
        el('button', { class: 'btn', id: 'revive-restart', disabled: busy, onclick: () => Main.restart(false) }, 'Restart')),
      // the explanation comes after the buttons, so they stay on the first screen of a small phone at large text (pass 2.1.2-B5)
      el('p', { class: 'small muted', id: 'revive-how', text: `A revive goes on from the last safe spot, ${fmtNum(Math.max(1, Math.round(run.dist + 4 - run.st.lastSafe.s)))} m back: that ground is ridden again. Shards from this run are saved when the run ends.` }),
      Input.isTouch() ? null : el('p', { class: 'small muted', id: 'revive-keys', text: ['Tab chooses a button', UI.firstKey('pause') && UI.firstKey('pause') + ': no thanks', UI.firstKey('restart') && UI.firstKey('restart') + ': restart'].filter(Boolean).join(' · ') })));
  },
  countdown(d) { return el('div', { class: 'center cd', style: { pointerEvents: 'none', flexDirection: 'column' } }, Input.isTouch() && !Main.cdStill /* (after a pause or a revive they are known, and the course is what matters) */ ? el('div', { class: 'touch-hint' }, touchHint()) : null, el('div', { class: 'cnt' }, el('div', { class: 'count', 'aria-live': 'assertive' }, String(d.n)))); },
  // the online side of the results: rank, the top 10, the player's place with the runs around it and the points to the
  // next one. Built at once with a loading line and filled in when the board arrives; nothing waits for it (Retry works
  // at once). Every number comes from the server's board or this run's own score (said as not verified).
  resultsOnline(run, sum) {
    if (window.PD_FAMILY) return null;
    const key = Online.boardOf(run);
    const box = el('section', { class: 'res-online', 'aria-label': 'Online ranking' });
    const head = (sub) => el('div', { class: 'row res-on-head' }, el('h3', { text: 'Online ranking', style: { margin: 0 } }), el('span', { class: 'spacer' }), el('span', { class: 'tag online-tag', text: sub }));
    if (!key) { box.append(head('No board'), el('p', { class: 'small muted', text: `${MODES[run.mode].name} has no online leaderboard. Ranked modes: Classic, Hardcore, Time Trial, Rooftop, No-Jump, Precision, Daily and Weekly.` })); return box; }
    if (!Online.enabled()) { box.append(head('Offline copy'), el('p', { class: 'small muted online-off', text: 'Online rankings are unavailable in this copy of the game. Your personal best on this device is kept.' })); return box; }
    const label = Online.label(key);
    const why = run.seeded ? 'This run was on a chosen course (a seed link or Same seed), so it is not sent to the online board.'
      : run.debugUsed ? 'Developer tools were used: this run is not sent online.'
        : run.rec && run.rec.full ? 'This run was too long to record in full, so it cannot be verified.' : '';
    const stand = el('div', { class: 'res-stand' }), table = el('div', { class: 'res-board', role: 'group', 'aria-label': 'Online board' }, el('p', { class: 'small muted', text: 'Loading the online board…' }));
    const tail = el('div', { class: 'res-on-foot' });
    box.append(head(label), stand, table, tail);
    const eligible = Online.eligible(run);
    let seq = 0, lastRes = '';
    const load = async (force) => {
      const n = ++seq;
      let S;
      try { S = await Online.standing(key, sum.score, force); } catch (e) { S = null; }
      if (n !== seq || !box.isConnected) return;
      if (!S) {
        stand.replaceChildren(el('p', { class: 'small online-off', text: 'Online rankings unavailable: you are offline or the service cannot be reached. Your run is kept on this device' + (eligible ? ' and sent when the service is back.' : '.') }),
          el('button', { class: 'btn sm', onclick: () => load(true) }, 'Try again'));
        table.replaceChildren(); return;
      }
      const big = (v, k, cls) => el('div', { class: 'res-stat' + (cls ? ' ' + cls : '') }, el('b', { 'data-fit': '', text: v }), el('span', { text: k }));
      const st = [];
      if (S.mine && S.mine.verified) st.push(big(S.mine.rank ? '#' + fmtNum(S.mine.rank) : '—', 'Your global rank', 'hl'), big(fmtNum(S.mine.score), 'Your verified best'));
      else if (S.refused) st.push(big('—', 'This run was not verified, so it has no place here'));
      else if (S.would) st.push(big('#' + fmtNum(S.would), 'This score would place (not verified)'));
      else if (S.more) st.push(big('50+', 'This score would place below the top 50'));
      if (S.next) st.push(big('+' + fmtNum(S.next.gap), `to pass ${S.next.name}`));
      else if (S.mine && S.mine.rank === 1) st.push(big('1st', 'You lead this board', 'hl'));
      else if (S.would === 1) st.push(big('1st', 'Would top this board'));
      stand.replaceChildren(st.length ? el('div', { class: 'res-stats' }, st) : el('p', { class: 'small muted', text: 'No runs on this board yet.' }));
      SCREENS.resRank(box, !why && S.mine && S.mine.verified && S.mine.score === sum.score && S.mine.rank); // (after a run below the best that would be the rank of another run)
      UI.fitLines(stand);
      // the top 10, then (when the player's place is further down) a gap and the rows around it
      const rows = S.top.slice();
      const inTop = S.near.some((r) => r.me) && S.near.filter((r) => r.me).every((r) => r.rank && r.rank <= 10);
      if (inTop) {
        for (const r of S.near) if (r.run && r.rank && r.rank <= 10) { rows.splice(r.rank - 1, 0, r); rows.length = Math.min(rows.length, 11); }
      } else if (S.near.length) {
        if (!S.near.some((r) => r.rank === rows.length + 1 || (r.rank && r.rank <= 10))) rows.push({ gap: true }); // no gap mark when the rows follow the top 10 directly (pass CV b-P4-2)
        for (const r of S.near) if (!(r.rank && r.rank <= 10 && !r.me)) rows.push(r);
      }
      table.replaceChildren(rows.length ? SCREENS.boardTable(rows, { short: true }) : el('p', { class: 'small muted', text: 'No verified runs on this board yet' + (eligible ? '. Yours can be the first.' : '.') }));
      // a focus stop only where the box scrolls (on narrow screens it grows instead: change review CY-3)
      requestAnimationFrame(() => { if (table.isConnected) { if (table.scrollHeight > table.clientHeight + 1) table.tabIndex = 0; else table.removeAttribute('tabindex'); } });
    };
    // the account line and the run's own status; the board reloads when a send is verified (or the player signs in)
    const line = eligible ? SCREENS.onlineLine(key) : null;
    if (why) tail.append(el('p', { class: 'small muted', text: why }));
    tail.append(SCREENS.accountChip({ from: () => UI.show('results', { run, sum }), why: eligible ? 'Sign in or create an account to verify and rank this run. It waits on this device until ' + (run.mode === 'daily' ? 'tomorrow.' : run.mode === 'weekly' ? 'the week ends.' : 'then.') : undefined }));
    if (line) box.insertBefore(line, stand);
    SCREENS.live(table, () => {
      Online.ownResults();
      const r = Online.results[key], sig = (r ? r.status + '|' + r.best + '|' + r.rank : '') + '|' + Online.signedIn() + '|' + (Online.st.name || '') + '|' + JSON.stringify(Online.my[key] || null);
      if (sig !== lastRes) { const first = !lastRes; lastRes = sig; load(!first); }
    });
    return box;
  },
  // the verified rank also in the line under the score, where the online ranking stands below the first screen (phones): only as
  // far as that line has room for it, as Restart below it must not move under a finger; instead of the comparison if need be
  resRank(box, rank) {
    const line = document.getElementById('res-line'); if (!line) return;
    for (const e of line.querySelectorAll('.rk')) e.remove(); const cmp = line.querySelector('.cmp'); if (cmp) cmp.hidden = false;
    if (!rank || box.getBoundingClientRect().top < line.getBoundingClientRect().bottom) return;
    const h = line.offsetHeight, e = el('span', { class: 'rk' }, ' · ', el('b', { text: '#' + fmtNum(rank) + ' online' })); line.append(e);
    if (line.offsetHeight > h && cmp) cmp.hidden = true; if (line.offsetHeight > h) { e.remove(); if (cmp) cmp.hidden = false; }
  },
  results(d) {
    const { run, sum } = d;
    const cause = run.result === 'finish' ? 'Run finished' : run.result === 'time' ? 'Time!' : run.result === 'fall' ? 'You fell into the void' : run.result === 'quit' ? 'Run ended' : 'Crashed';
    const kv = (k, v) => el('div', null, el('b', { 'data-fit': '', text: v }), el('span', { text: k })); // (a value wider than its tile is brought down to it, UI.fitLines)
    // (not where the run before was the best: that says the line before it. The same number stood there twice, up to 2.3.0)
    const compare = sum.last && sum.last.score !== sum.prevBest ? `${sum.score >= sum.last.score ? '+' : '−'}${fmtNum(Math.abs(sum.score - sum.last.score))} vs previous run` : '';
    const recorded = run.mode !== 'practice' && !run.debugUsed;
    const best = Math.max(sum.prevBest || 0, recorded ? sum.score : 0);
    const pbText = run.mode === 'practice' ? 'Practice runs are not recorded.' : run.debugUsed ? 'Developer tools — not recorded.'
      : sum.newBest && sum.prevBest ? `Previous best ${fmtNum(sum.prevBest)}`
        : sum.prevBest ? (sum.prevBest === sum.score ? 'Level with your best' : `${fmtNum(sum.prevBest - sum.score)} short of your best`)
          // (a course or a set of rules played for the first time: it said "Your first record for this mode." for them as well, up to 2.3.0)
          : run.mode === 'daily' ? 'Your first run on today\'s course' : run.mode === 'weekly' ? 'Your first run on this week\'s course' : run.mode === 'custom' ? 'Your first run with these rules' : 'Your first record for this mode'; // (no full stop: the rank may follow)
    // after a friend's challenge: who has won, the friend's score beside the own one, and the way to send it back. No online board (a
    // chosen course is on none) and no tag (the mode came with the link)
    const R = run.race, edge = R ? sum.score - R.score : 0, big = (on) => (on ? ' primary big' : '');
    const raced = R && [edge ? `${fmtNum(Math.abs(edge))} point${Math.abs(edge) === 1 ? '' : 's'} ${edge > 0 ? 'ahead' : 'short'}` : 'Exactly the same score', R.mine && R.mine.score > sum.score ? `Your best here ${fmtNum(R.mine.score)}` : sum.newBest && sum.prevBest ? 'New personal best' : ''].filter(Boolean);
    const again = el('button', { class: 'btn' + big(!R || edge <= 0), id: 'res-retry', 'data-autofocus': '', 'aria-describedby': 'res-title res-score res-line' /* (what a screen reader says first: how it went) */, onclick: () => Main.restart(false) }, R ? 'Race again' : 'Restart'), menu = el('button', { class: 'btn', id: 'res-menu', onclick: () => Main.quitToMenu() }, 'Main menu');
    const back = R ? Race.sendBack(R, big(edge > 0)) : null;
    const two = (b) => el('div', { class: 'res-two' }, b, menu); // (the two smaller buttons share a line, beside the big one or below it: none of them is ever the widest of the three)
    // how to jump, for somebody who has never done it, in their first runs: the start of a challenge and the countdown say it once, for a
    // second and a half, and Restart and Race again begin without a word (2.5.1)
    const D = Save.data.stats, keys = [...new Set(['start', 'jump'].map(UI.firstKey))].filter(Boolean).join(' or '), how = UI.touchOnly() ? 'Swipe up' : keys && 'Press ' + keys;
    const tip = how && !run.st.alive && run.P.jump && !run.hops && !D.hops && D.runs < 6 ? el('ul', { class: 'race-help res-tip' }, UI.gesture('jump', how + ' to jump over low hazards and gaps')) : null;
    const left = el('div', { class: 'res-left' },
      R ? el('h2', { 'data-fit': 'word', id: 'res-title', text: edge > 0 ? `You beat ${Race.who(R)}!` : !edge ? 'It’s a draw!' : -edge < R.score * 0.05 ? 'So close!' : 'Not this time', style: { margin: 0 } })
        : el('div', { class: 'row' }, el('h2', { id: 'res-title', text: cause, style: { margin: 0 } }), el('span', { class: 'spacer' }), el('span', { class: 'tag' }, UI.runLabel(run))),
      // (--n: the length of the score, for the sizes in the style sheet. On a phone the score's box and the new-best row
      // stand directly in the row of the two scores, see .res-big and .newbest-row there)
      el('div', { class: 'res-scores', style: '--n: ' + fmtNum(sum.score).length },
        el('div', { class: 'res-final' }, el('span', { class: 'lab', text: 'Final score' }), el('div', { class: 'res-big' }, el('div', { class: 'big-score', id: 'res-score', 'data-fit': '', text: fmtNum(sum.score) })), sum.newBest && !R ? el('div', { class: 'newbest-row' }, el('span', { class: 'newbest' }, 'New personal best!')) : null),
        R ? el('div', { class: 'res-pbbox res-rival' }, el('span', { class: 'lab', text: Race.Who(R) }), el('b', { 'data-fit': '', text: fmtNum(R.score) })) : recorded ? el('div', { class: 'res-pbbox' + (sum.newBest ? ' new' : '') }, el('span', { class: 'lab' }, el('span', { class: 'lab-long', text: 'Personal ' }), 'best'), el('b', { 'data-fit': '', text: best ? fmtNum(best) : '—' }), el('span', { class: 'small muted', text: 'on this device' })) : null),
      R ? el('div', { class: 'small muted', id: 'res-line', text: UI.pieces(...raced) }) : el('div', { class: 'small muted', id: 'res-line' }, pbText, compare ? el('span', { class: 'cmp' }, ' · ' + compare) : null),
      // primary actions first, so Restart is always on screen (phones included); they never wait for the online board
      R ? el('div', { class: 'row res-main' }, edge > 0 ? [back, two(again)] : [again, two(back)])
        : el('div', { class: 'row res-main' }, again, Main.canCheckpoint() ? el('button', { class: 'btn', onclick: () => Main.restartCheckpoint() }, 'Restart from checkpoint') : null,
          Race.can(run) ? two(el('button', { class: 'btn feature', id: 'res-challenge', onclick: (e) => Race.send(e.currentTarget, Race.invite(run)) }, 'Challenge a friend')) : menu),
      tip,
      el('div', { class: 'kv res-kv' }, kv('Distance', fmtNum(sum.dist) + ' m'), kv('Time', fmtTime(sum.time)), kv('Top speed', Math.floor(sum.maxSpeed * KMH) + ' km/h'),
        kv('Experience', '+' + fmtNum(sum.xp) + (sum.levelUp ? ` · Lv ${sum.level}!` : '')), kv('Near misses', String(sum.nearMisses)), kv('Perfect landings', String(sum.perfects)),
        kv('Shards', String(sum.shards)), kv('Best combo', String(sum.bestCombo)),
        sum.revives ? kv('Revives', `${sum.revives} of ${run.reviveMax}`) : null, sum.revives && Number.isFinite(run.crashScore) ? el('div', { class: 'kv-gain' }, el('b', { 'data-fit': '', text: (sum.score >= run.crashScore ? '+' : '−') + fmtNum(Math.abs(sum.score - run.crashScore)) }), el('span', { text: 'Since the revive' })) : null, run.reviveMax ? kv('Shard wallet', '◆ ' + fmtNum(Number.isFinite(sum.wallet) ? sum.wallet : Save.data.wallet.shards)) : null,
        run.hops ? kv('Jumps', String(run.hops)) : null, run.roofLandings ? kv('Rooftop landings', String(run.roofLandings)) : null,
        run.roofDist >= 1 ? kv('On rooftops', fmtNum(Math.floor(run.roofDist)) + ' m') : null, run.hurdles ? kv('Hurdles', String(run.hurdles)) : null),
      el('div', { class: 'row res-more' },
        R ? null : el('button', { class: 'btn sm', onclick: () => Main.restart(true) }, 'Same seed'), // (after a race Race again is that)
        el('button', { class: 'btn sm', onclick: () => { Main.quitToMenu(); UI.show('studio'); } }, 'Customise'),
        Replay.can(run) ? el('button', { class: 'btn sm', id: 'res-replay', onclick: () => Replay.open(run, sum) }, 'Watch replay') : null,
        el('button', { class: 'btn sm', onclick: () => UI.shareCard(run, sum) }, 'Share results'),
        R ? null : el('button', { class: 'btn sm', id: 'res-seed', onclick: async (e) => { const b = e.currentTarget; UI.said(b, (await copyText(`${pageUrl()}?seed=${encodeURIComponent(run.seed)}&mode=${run.mode}${run.timeLimit ? '&tt=' + run.timeLimit : ''}`)) ? 'Link copied' : 'Copy failed'); }, disabled: !UI.seedLinkable(run.mode) }, 'Copy seed link'),
        el('button', { class: 'btn sm', onclick: () => Main.takeScreenshot(run) }, 'Screenshot'), // (of the run, a moment before its end)
        el('span', { class: 'small muted', text: `Seed ${run.seed}` }), R && Online.enabled() ? el('span', { class: 'small muted', id: 'res-off', text: 'Races are not on the online leaderboards.' }) : null),
      el('p', { class: 'small muted kbd-only', style: { marginTop: '10px' } }, 'Press ', el('kbd', { text: keyName(Save.data.settings.controls.keys.start[0]) }), ' or ', el('kbd', { text: keyName(Save.data.settings.controls.keys.restart[0]) }), Main.canCheckpoint() ? ' to restart from the start (R: last checkpoint).' : ' to restart instantly.'));
    return el('div', { class: 'center dim' }, el('div', { class: 'panel results' + (R ? ' race-over' : window.PD_FAMILY ? '' : ' with-online') }, left, R ? null : SCREENS.resultsOnline(run, sum)));
  },
  // a friend's challenge (race.js): whom and what to beat, and one button. Somebody who has never played gets three lines of help here
  // instead of How to play (two screens on a small phone)
  race() {
    const c = Race.on, m = c.mine, touch = UI.touchOnly(), roofs = c.mode === 'rooftop';
    return el('div', { class: 'center dim' }, el('div', { class: 'panel narrow race-panel' },
      el('div', { class: 'race-what' },
        el('div', { class: 'race-brand' }, el('span', { class: 'race-logo', html: LOGO_SVG }), el('span', { text: 'Prism Descent' }), el('span', { class: 'spacer' }), el('span', { class: 'tag', text: Race.mode(c) })),
        el('h2', { 'data-fit': 'word', id: 'race-title', text: `Can you beat ${Race.who(c)}?` }),
        el('div', { class: 'race-score', id: 'race-score' }, el('b', { 'data-fit': '', text: fmtNum(c.score) }), el('span', { text: 'points' })),
        m ? el('p', { class: 'race-mine', text: m.score > c.score ? `You did, with ${fmtNum(m.score)}.` : `Your best here: ${fmtNum(m.score)}` }) : null,
        // (in the Rooftop Challenge the one who gets further may well lose: somebody who has never played it has to know why, also after the first try)
        m && c.ghost && !roofs ? null : el('p', { class: 'muted', text: [m && c.ghost ? '' : c.ghost ? `Race ${Race.who(c)}’s ghost${roofs ? '' : ' on the same course'}.` : c.miss === 'gen' ? 'The courses have changed since then. No ghost this time, just the score.' : 'The link was cut short, so there is no ghost. Same course, same score to beat.', roofs ? 'The points are on the roofs, not on the ground.' : ''].filter(Boolean).join(' ') })),
      el('div', { class: 'race-do' },
        Save.data.settings.tutorialDone ? null : el('ul', { class: 'race-help' }, UI.gesture('steer', touch ? 'Slide a finger to steer' : '← and → to steer'),
          c.mode === 'nojump' ? null : UI.gesture('jump', touch ? 'Swipe up to jump' : 'Space to jump'), UI.gesture('avoid', 'Avoid striped shapes')),
        el('div', { class: 'nav race-nav' },
          el('button', { class: 'btn primary big', id: 'race-go', 'data-autofocus': '', 'aria-describedby': 'race-title race-score', onclick: () => Race.go() }, m ? 'Race again' : 'Race'),
          Race.sendBack(c),
          el('button', { class: 'btn', id: 'race-menu', onclick: () => UI.back() }, 'Main menu')))));
  },
  tutorial(d) {
    const done = () => { Save.data.settings.tutorialDone = true; Save.touch(); (d.then || (() => UI.show('menu')))(); };
    const step = (icon, title, text) => el('div', { class: 'card step' }, el('div', { html: icon, style: { color: 'var(--accent)' } }), el('div', null, el('b', { text: title }), el('span', { class: 'small', text: text })));
    const both = (a, b) => { const K = Save.data.settings.controls.keys, n = Math.max(K[a].length, K[b].length); return Array.from({ length: n }, (_, i) => [K[a][i], K[b][i]].filter(Boolean).map(keyName).join(' / ')).filter(Boolean).join(' or '); };
    const svg = (p) => `<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><path d="${p}" fill="currentColor"/></svg>`;
    // (the button has its own place below the text, which scrolls: it lay two screens down on a phone, up to 2.3.0)
    const body = el('div', { class: 'body' },
      el('p', { class: 'muted', text: Save.data.settings.controls.manualJump !== false ? 'The sphere rolls by itself and speeds up. You steer — and jump when you want to.' : 'The sphere rolls by itself and speeds up. You only steer.' }),
      el('div', { class: 'grid' },
        step(svg('M10 6l-6 6 6 6zM14 6l6 6-6 6z'), 'Steer', UI.touchOnly() ? 'Put a finger anywhere and slide it left or right: the sphere follows your finger.' : `Hold ${both('left', 'right')} (or use a gamepad).` + (Input.isTouch() ? ' On the touchscreen: slide a finger left or right.' : '')),
        step(svg(ICONS.hard), 'Avoid hazards', 'Striped shapes under a pulsing diamond end your run.'),
        step(svg('M3 18L21 8v4L3 22z'), 'Ramps & gaps', 'Chevron ramps launch you over gaps. Steering in the air is weaker.'),
        Save.data.settings.controls.manualJump !== false ? step(svg(ICONS.jump), 'Jump', (UI.touchOnly() ? 'Swipe up (you keep steering)' : `Press ${[...new Set(['jump', 'start'].map((a) => Save.data.settings.controls.keys[a][0]).filter(Boolean).map(keyName))].join(' or ') || '—'}` + (Input.isTouch() ? ' (or swipe up on the touchscreen)' : '')) + ' to hop over low hazards and gaps, or onto tunnel roofs. Tall pillars are too high to clear.' + (Input.isTouch() && Save.data.settings.controls.fastFall !== false ? ' Swipe down in the air to drop faster.' : '')) : null,
        step(svg(ICONS.roof), 'Tunnels', 'Drive through the tunnel (safe), or take the ramp beside it onto the roof: double distance points, boosts and shards — but the edges are open.'),
        step(svg(ICONS.combo), 'Bonuses', 'Near misses, perfect landings, hurdles, gap jumps, rooftop landings and boosts chain into combos; shards add points at the current multiplier.')));
    const keys = (e) => { const d = { ArrowDown: 48, ArrowUp: -48, PageDown: 200, PageUp: -200 }[e.key]; if (d && !body.contains(e.target)) { body.scrollTop += d; e.preventDefault(); } }; // (the button has the focus)
    return el('div', { class: 'center dim', onkeydown: keys }, el('div', { class: 'panel tut' }, el('h2', { text: 'Welcome to Prism Descent' }), body,
      el('div', { class: 'row end tut-foot' }, el('button', { class: 'btn primary', 'data-autofocus': '', onclick: done }, 'Got it — let’s go'))));
  },
  nogl() {
    return el('div', { class: 'center' }, el('div', { class: 'panel err' },
      el('h2', { text: '3D graphics are unavailable' }),
      el('p', { text: 'Prism Descent needs WebGL, which this browser has turned off or does not support.' }),
      el('ul', null, ['Turn on hardware acceleration (Chrome: Settings → System → “Use graphics acceleration when available”), then restart the browser.', 'Update your browser, or try Chrome, Edge, Firefox or Safari.', 'On a school or work device, WebGL may be blocked by policy.'].map((t) => el('li', { text: t }))),
      el('div', { class: 'row' }, el('button', { class: 'btn primary', onclick: () => location.reload() }, 'Try again'))));
  },
  error(d) {
    return el('div', { class: 'center dim' }, el('div', { class: 'panel err' },
      el('h2', { text: 'Something went wrong' }),
      el('p', { text: 'The game hit an unexpected error. Your progress up to the last run is saved.' }),
      el('pre', { text: String(d.msg || Log.errors.join('\n')).slice(0, 2000) }),
      el('div', { class: 'row' },
        el('button', { class: 'btn primary', onclick: () => location.reload() }, 'Reload'),
        el('button', { class: 'btn', onclick: () => { Save.data.settings.gfx = Object.assign(Save.data.settings.gfx, GFX_PRESETS.low, { preset: 'low' }); Save.write(); location.reload(); } }, 'Lower graphics and reload'),
        el('button', { class: 'btn danger', onclick: () => { const keep = Save.data; keep.settings = Save.defaultSettings(keep.settings); Save.write(); location.reload(); } }, 'Reset settings and reload'))));
  },
};

// the finger or mouse that turns the camera around the sphere, with its hint (photo mode, and a replay: begin() is called before
// every move; tap() on a tap or click that turned nothing, and for a gamepad's A)
function cameraPad(begin, tap) {
  const P = Render.photo, at = new Map(); let gap = 0, used = false;
  const moved = () => { P.left = 1; hint.classList.add('off'); }, start = () => { if (begin) begin(); };
  const turn = (dx, dy) => { start(); P.yaw = clamp(P.yaw - dx * 0.007, -2.5, 2.5); P.pitch = clamp(P.pitch + dy * 0.005, Render.photoLow(P.yaw), 1.45); moved(); }, zoom = (k) => { start(); P.dist = clamp(P.dist * k, 2.4, 20); moved(); };
  const hint = el('p', { class: 'photo-hint' }, UI.touchOnly() ? 'Drag to turn · pinch to zoom' : 'Drag to turn · scroll to zoom');
  const box = el('div', { class: 'photo-view', role: 'application', tabindex: '0', 'data-autofocus': '', 'aria-label': 'Camera: arrow keys turn it, plus and minus move it nearer or away' });
  box.addEventListener('pointerdown', (e) => { try { box.setPointerCapture(e.pointerId); } catch (x) { /* already lifted */ } used = at.size > 0; at.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
  box.addEventListener('pointermove', (e) => { const p = at.get(e.pointerId); if (!p) return; if (!used && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 6) return; /* a tap is never quite still */ used = true; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (at.size === 1) return turn(dx, dy);
    const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap > 0 && d > 0) zoom(gap / d); gap = d; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(t, (e) => { at.delete(e.pointerId); gap = 0; });
  box.addEventListener('click', (e) => { if (tap && !(used && e.detail)) tap(); });
  box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -200, 200) * 0.0015)); }, { passive: false });
  box.addEventListener('keydown', (e) => { const k = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 18], ArrowDown: [0, -18] }[e.key]; if (k) turn(...k); else if (e.key === '+' || e.key === '=') zoom(0.9); else if (e.key === '-') zoom(1.1); else return; e.preventDefault(); e.stopPropagation(); });
  return [box, hint];
}
// a picture for the player to keep or to send on, with a text. On a phone or tablet the system's own sheet puts it among the
// photos ("Save Image") or passes it to a friend; a download ends in a folder there, and in an app's own browser, which may have
// no such sheet either, nowhere: then the picture is shown, to be held (but not over a run, where the player has gone on by
// then). A computer downloads it, one with a touchscreen too: its sheet may have no place to save a file.
// done(how): 'sent', 'shown' (when it is closed: a notice would lie over it), 'loaded' or 'blocked'; closed by the player: nothing
// the sheet itself: 'sent'; 'shut' by the player, or a second tap while it is on its way; or 'none' where it does not open. That is also
// where the browser still takes a sheet for open that is long gone: it refuses every later call, and the button did nothing any more
UI.sheet = async function (d) {
  const t = performance.now(), last = UI._sheetAt; UI._sheetAt = t;
  try { await navigator.share(d); return 'sent'; } catch (e) { const n = e && e.name; if (n === 'InvalidStateError') UI._sheetAt = last; /* (refused: it opened none. Somebody who taps on and on would wait for ever) */ return n === 'AbortError' || (n === 'InvalidStateError' && t - last < 3000) ? 'shut' : 'none'; }
}; UI._sheetAt = -1e9;
UI.give = function (name, url, text, done) {
  if (App.inside) return App.give(name, url, text, done);
  const at = UI.current, load = () => downloadDataURL(name, url);
  const none = () => { if (UI.touchOnly() && UI.current === at && !UI.modal) UI.picture(url, load, () => done('shown')); else done(load() ? 'loaded' : 'blocked'); };
  if (UI.touchOnly()) try {
    const bin = atob(url.slice(url.indexOf(',') + 1)), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const d = { files: [new File([u8], name, { type: 'image/png' })] }; if (text) d.text = text;
    if (navigator.canShare && navigator.canShare(d)) { UI.sheet(d).then((how) => { if (how === 'sent') done('sent'); else if (how === 'none') none(); }); return; }
  } catch (e) { /* no sheet for files */ }
  none();
};
// shareable results card (PNG) + text. The picture is of the run itself, a moment before its end (2.3.1); where that cannot be
// drawn, a track in the colours of the theme
UI.shareCard = function (run, sum) {
  const c = Main.colors, w = 1200, h = 630, X = 64, font = (weight, px) => `${weight} ${px}px system-ui, sans-serif`;
  const panel = Color.norm(c.panel, '#0c0a1a'), ink = Color.ensureContrast(c.text, panel, 7), accent = Color.ensureContrast(c.menuAccent, panel, 5.8); // (more than the 4 it needs: the ground gets thinner to the right)
  const cv = el('canvas', { width: w, height: h }), g = cv.getContext('2d'), pic = Render.moment(run, w, h);
  if (pic) {
    g.drawImage(pic, 0, 0);
    const dark = g.createLinearGradient(0, 0, w * 0.7, 0); for (const [at, a] of [[0, 'f2'], [0.5, 'e6'], [0.74, 'c0'], [1, '00']]) dark.addColorStop(at, panel + a);
    g.fillStyle = dark; g.fillRect(0, 0, w, h);
  } else {
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, c.sky); grad.addColorStop(1, c.horizon);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = c.trackPrimary; g.beginPath(); g.moveTo(w * 0.62, h * 0.38); g.lineTo(w * 0.7, h * 0.38); g.lineTo(w, h); g.lineTo(w * 0.35, h); g.fill();
    g.strokeStyle = c.trackBorder; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.62, h * 0.38); g.lineTo(w * 0.35, h); g.moveTo(w * 0.7, h * 0.38); g.lineTo(w, h); g.stroke();
    g.fillStyle = c.ballPrimary; g.beginPath(); g.arc(w * 0.68, h * 0.8, 42, 0, TAU); g.fill();
    g.fillStyle = panel; g.globalAlpha = 0.85; g.fillRect(32, 32, 620, 566); g.globalAlpha = 1;
  }
  // a line of text; wider than there is room, it gets smaller
  const line = (t, x, y, weight, px, color, alpha = 1, max = 560) => { g.font = font(weight, px); const n = g.measureText(t).width; if (n > max) g.font = font(weight, Math.floor(px * max / n)); g.fillStyle = color; g.globalAlpha = alpha; g.fillText(t, x, y); g.globalAlpha = 1; return Math.min(n, max); };
  line('Prism Descent', X, 104, 800, 44, ink);
  line(UI.runLabel(run, sum), X, 148, 600, 28, ink, 0.85);
  line(fmtNum(sum.score), X - 4, 300, 900, 150, accent);
  line(sum.newBest ? 'points · new personal best!' : 'points', X, 372, 600, 28, sum.newBest ? accent : ink, sum.newBest ? 1 : 0.85);
  [[`${fmtNum(sum.dist)} m`, 'distance'], [fmtTime(sum.time), 'time'], [`${Math.floor(sum.maxSpeed * KMH)} km/h`, 'top speed']].forEach(([v, k], i) => { line(v, X + i * 190, 462, 700, 36, ink, 1, 174); line(k, X + i * 190, 496, 500, 22, ink, 0.85, 174); });
  if (/^https?:$/.test(location.protocol)) line(pageUrl().replace(/^https?:\/\/|\/(index\.html)?$/g, ''), X, 562, 600, 24, ink, 0.95);
  line(`Seed ${run.seed} · ${run.day || localDateKey()} · v${VERSION}`, X, 590, 400, 18, ink, 0.75);
  // (the kind of run as on the results: an unranked run with two revives read like a ranked one, up to 2.3.0)
  const text = `Prism Descent — ${UI.runLabel(run, sum)}: ${fmtNum(sum.score)} points, ${fmtNum(sum.dist)} m in ${fmtTime(sum.time)}, top speed ${Math.floor(sum.maxSpeed * KMH)} km/h. Seed ${run.seed}.`;
  const done = async (how) => {
    if (how === 'sent') return; // (the text went with it)
    const copied = await copyText(text), said = [how === 'loaded' && 'Result card downloaded.', copied && 'Result text copied to the clipboard.'].filter(Boolean).join(' ');
    if (said || how !== 'shown') UI.toast(said || 'Could not download or copy the result on this browser.', 'Share');
  };
  let url = null; try { url = cv.toDataURL('image/png'); } catch (e) { return done('blocked'); }
  UI.give(`prism-descent-result-${Date.now() % 100000}.png`, url, text, done);
};

// Settings → Controls: the touch line follows the Manual jump / Fast fall toggles at once
UI.touchHintSet = () => { const q = document.querySelector('#ui .touch-hint-set'); if (q) q.textContent = 'Touch: ' + touchHint(); };
// a line of help with its sign in front
UI.gesture = (sign, text) => el('li', null, el('span', { html: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${{ steer: 'M7 6l-6 6 6 6v-4h10v4l6-6-6-6v4H7z', jump: ICONS.jump, fall: 'M12 21l-7-7h4V3h6v11h4z', avoid: 'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z' }[sign]}" fill="currentColor"/></svg>` }), text);
// what a finger does (parts follow the Manual jump / Fast fall settings): gesture by gesture, or in one line
function touchHints() {
  const C = Save.data.settings.controls, R = Main.run, noJump = !!(R && R.P && R.P.jump === false); // the No-Jump Challenge (pass BD)
  return [['steer', 'Slide a finger anywhere to steer'], C.manualJump !== false && !noJump && ['jump', 'Swipe up to jump'], C.fastFall !== false && ['fall', 'Swipe down in the air to fast-fall']].filter(Boolean);
}
const touchHint = () => touchHints().map((x) => x[1]).join(' • ') + '.';
