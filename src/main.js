// main.js — boot, state machine, fixed-timestep loop, run events → score / FX / audio.
'use strict';
// A page that stays open (an app's browser on a phone, a tab on a Chromebook) keeps its version for days, and nothing said so.
// While the menu is open the game asks its own site which version is published, at most every ten minutes, and offers a newer
// one there (2.1.11). Nothing about the player is sent. A file on disk, the offline and the family edition never ask, nor
// does a page without a connection or in a frame that may not read its own site (either would only fill the console)
const Newer = {
  next: 0, version: '', busy: false,
  after(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; },
  async get(url, mode) { // the text at this address, or '' (no connection, an error, nothing within 20 s)
    const cut = new AbortController(), timer = setTimeout(() => cut.abort(), 20e3);
    try { const r = await fetch(url, { cache: mode, signal: cut.signal }); return r.ok ? await r.text() : ''; } catch (e) { return ''; } finally { clearTimeout(timer); }
  },
  async look() {
    if (window.PD_STANDALONE || window.PD_FAMILY || !/^https?:$/.test(location.protocol) || window.origin === 'null' || navigator.onLine === false || document.hidden || UI.current !== 'menu' || Date.now() < Newer.next) return;
    Newer.next = Date.now() + 600e3;
    const v = /'prism-descent-(\d+\.\d+\.\d+)'/.exec(await Newer.get('sw.js', 'no-cache'));
    if (!v) return;
    Newer.version = Newer.after(v[1], VERSION) ? v[1] : ''; Newer.show(); // (a version that was withdrawn is not offered any longer)
    // a friend's challenge waits for it: then without a tap. Only once: a page that has just been loaded again (and is still the old one) leaves it to the button
    if (Newer.version && Race.wait && !Newer.auto) { Newer.auto = true; const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; if (n && n.type === 'navigate' && Save.write()) Newer.load(); }
  },
  // over the version line, which keeps its place: the answer comes while the menu is open, and nothing may move under a
  // finger that is on its way to Play (up to 47 px on phones in the first draft, review 2.1.11)
  button() { return el('button', { class: 'btn sm', id: 'menu-update', hidden: true, onclick: Newer.load }); },
  show() { // (not while a shared seed waits for Play: starting the page again would lose it)
    const b = $('#menu-update'); if (!b) return;
    const v = Newer.version, on = !!v && !Main.pendingSeed, texts = Newer.busy ? [`Loading version ${v}…`, `Loading ${v}…`, 'Loading…', '↻'] : [`Update to version ${v}`, `Update to ${v}`, 'Update', '↻'];
    b.hidden = !on; b.parentElement.classList.toggle('offer', on); b.setAttribute('aria-busy', String(Newer.busy)); b.removeAttribute('aria-label');
    for (const t of texts) { b.textContent = t; if (b.offsetWidth <= b.parentElement.clientWidth) break; } // (as much of it as the line has room for: Fullscreen stands beside it, and the text may be large)
    if (!b.textContent.includes(v)) b.setAttribute('aria-label', texts[0]);
  },
  // is everything of this player stored? (Storage may be off, or full: then this page holds the only copy)
  kept() { if (Main.syncSave()) UI.show('menu', { focusSel: '#menu-update' }); if (Online._unsaved && Online._unsaved.length) Online.save(); return Save.write() && !(Online._unsaved && Online._unsaved.length); },
  async load() {
    if (Newer.busy) return;
    if (!Newer.kept() && !(await UI.confirm('This browser could not store all of your progress: its storage is off or full. The update loads the page again, and what is not stored is lost. Settings → Data can export it first.', 'Update anyway'))) return;
    Newer.busy = true; Newer.show();
    // The page starts again only when the new one has arrived: a bad connection leaves the player with the game, not with an
    // error page. (On a slow one the copy kept for offline play answers first, and the new page takes its place meanwhile)
    let got = false;
    for (let i = 0; i < 4 && !got; i++) { const t = await Newer.get(location.pathname, 'reload'), v = /VERSION = '(\d+\.\d+\.\d+)'/.exec(t); if (!t) break; got = !!v && Newer.after(v[1], VERSION); }
    Newer.busy = false; Newer.show();
    if (!got) { Newer.next = 0; UI.toast('The new version could not be loaded. Please try again in a few minutes.'); } // (the menu asks again when it opens next)
    else if (UI.current === 'menu' && !UI.modal) { Save.flush(); location.reload(); } // (a player who has gone on meanwhile is offered it again)
  },
};
const Main = {
  state: 'boot', run: null, demo: null, theme: null, colors: null, time: 0, last: 0, acc: 0, timeScale: 1,
  deadT: 0, frameN: 0, fps: 60, fpsAcc: 0, fpsN: 0, perfAcc: 0, perfN: 0, perfT: 0, lastRender: 0,
  debug: false, dbg: { invincible: false, slow: false, corridor: false }, cdT: 0, cdN: 0, cdStill: false, ev: [], fxq: [],
  params: new URLSearchParams(location.search),

  boot() {
    if (Main.booted) return;
    Main.booted = true;
    PD_LOAD(100, 'boot');
    App.start(); Save.load();
    const race = Race.take(); // a friend's challenge in the address (race.js), before Online.init reads it
    const S = Save.data.settings;
    Input.init(S.controls);
    Input.onAction = Main.onAction;
    Sound.cfg = S.audio;
    const ok = typeof THREE !== 'undefined' && Render.init($('#stage'));
    UI.init(); UI.keepSliders();
    try { Online.init(); } catch (e) { Log.err(e, 'online init'); } // optional online leaderboard: off unless configured
    App.ready();
    Main.applySettings();
    Main.setTheme(Main.findTheme(Save.data.theme.current), false);
    Main.applyCosmetics();
    Input.bindTouch($('#stage')); Main.rebindCanvas();
    // unlock audio on the first gesture (autoplay rules)
    const unlock = () => { Sound.init(); Sound.apply(Save.data.settings.audio); };
    window.addEventListener('pointerdown', unlock, { once: false, passive: true });
    window.addEventListener('keydown', unlock, { once: false });
    // hidden tab: pause, save, and silence the audio clock (throttled timers would otherwise play note bursts)
    document.addEventListener('visibilitychange', () => {
      Sound.hidden = document.hidden;
      if (document.hidden) { Main.autoPause(); if (typeof Studio !== 'undefined') Studio.flushPending(); Save.flush(); Main.park(); if (Sound.ctx) Sound.ctx.suspend().catch(() => {}); } else { if (Sound.ctx) Sound.ctx.resume().catch(() => {}); Main.comeBack(); Newer.look(); }
    });
    window.addEventListener('focus', () => Main.comeBack());
    window.addEventListener('pageshow', (e) => { if (e.persisted) Main.comeBack(); });
    // another page of the game has saved: taken over at once, not only when the player comes back. Changing tabs, the browser
    // tells the one they go to first, and only then does the one they leave store its save: at 'focus' it was not there yet.
    // Not during a run (pause and endRun do it)
    window.addEventListener('storage', (e) => { if (e.key !== SAVE_KEY || Main.playing()) return; if (typeof Studio !== 'undefined') Studio.flushPending(); Main.comeBack(); Main.parkAgain(); });
    // a run waiting on the revive offer is not finished yet: when the page goes away (closed, reloaded, or hidden for 30 s,
    // after which a phone may discard it) it goes on to its results, so the run is recorded (pass 2.1.2-B1)
    // (2.1.7: the second of the crash animation counts as well. A page closed right at the crash lost the run, its record
    // and its shards. And while a rewarded ad is playing: its answer will not come any more; one that does come later is
    // ignored, as the offer is over. Review 2.1.6-A5)
    document.addEventListener('visibilitychange', () => Replay.awake());
    document.addEventListener('visibilitychange', () => Main.armHidden());
    window.addEventListener('pagehide', () => { Main.finishDead(true); if (typeof Studio !== 'undefined') Studio.flushPending(); Save.flush(); try { Online.unlease(); } catch (e) { /* no online side */ } }); // (what was being sent is cut off with the page: the next one need not wait for this one's lock, 2.1.10)
    window.addEventListener('blur', () => { Main.autoPause(); if (typeof Studio !== 'undefined') Studio.flushPending(); Save.flush(); }); // (a change still waiting to be stored is stored now: another window of the game reads the save when it is chosen, 2.1.10)
    // a reload mid-run keeps the run's history entry: no run now, so it is marked as an ordinary entry (pass BR2). Not taken
    // back with history.back() as before: a traversal asked for while the page loads can be dropped, and one asked for by
    // the page before the reload can still arrive, so two backs left the page (pass BT). The cost: after such a reload, the
    // first back on the menu lands on that entry and the next one leaves.
    try { if (history.state && history.state.pdRun) history.replaceState(Object.assign({}, history.state, { pdRun: 0 }), ''); } catch (e) { /* history unavailable */ }
    // a back gesture during a run (Android gesture navigation, an iOS edge swipe) pauses the run instead of leaving (pass BP2)
    // on the pause screen it keeps the guard (the run stays paused; pass BQ1); on the results screen it goes to the menu, as
    // the app's own back (pass BQ2); the entry left by a run is taken back when the run is left for the menu
    window.visualViewport?.addEventListener('resize', () => { if (UI.fingersAway() || (Main.run && performance.now() - Main._popT < 700)) UI.unzoom(); });
    window.addEventListener('popstate', () => {
      Main._popT = performance.now(); if (Race.other()) return; Race.tidy(); // (a new link in this tab; or the entry the browser went back to still has the challenge in its address)
      if (Main.skipping()) { Main._bkSkip = 0; if (Main.playing() || Main.state === 'paused' || (Main.state === 'menu' && UI.current && UI.current !== 'menu')) Main.guardBack(); return; }
      // during the crash animation the run is not over yet: it stays guarded and goes on to its results (pass BR1)
      // guarded again wherever the next back has somewhere to go: everywhere but on the menu (the results stay guarded: the next
      // back goes to the menu, pass 2.1.2-A1; only while the run is still over, pass CQ a-P4)
      if (Main.goBack() && !(Main.state === 'menu' && UI.current === 'menu')) Main.guardBack();
    });
    window.addEventListener('unhandledrejection', (e) => Log.err(e.reason, 'promise'));
    window.addEventListener('error', (e) => Log.err(e.error || e.message, 'window'));
    if (Main.params.get('debug') === '1') Main.debug = true;
    setTimeout(() => $('#loading').classList.add('done'), 250);
    if (!ok) { UI.show('nogl'); return; }
    Main.state = 'menu';
    Main.startDemo();
    const seed = race && (race.why !== 'broken' || !UI.seedLinkable(Main.params.get('mode'))) ? '' : cleanSeed(Main.params.get('seed') || ''); // (a challenge brings its own course. One of a newer version waits in the address for the page after the update; of one that was cut within the seed or the mode another course would be left)
    if (race && race.ok) Race.open(race, true); else UI.show('menu');
    UI.debugPanel(!!Main.debug); // ?debug=1 shows the panel at once (pass AR)
    if (race && !race.ok) UI.toast(race.why === 'newer' ? 'It needs the newest version of the game. Update in the menu, or open the link again.' : 'The link is incomplete. Ask your friend to send it again.' + (seed ? ' You can still play its course: press Play.' : ''), 'Challenge not loaded');
    if (Online.notice) { UI.toast(Online.notice); Online.notice = ''; } // returning from an email sign-in link
    if (Save.status === 'recovered') UI.toast('Your save data was damaged and has been reset.' + (Save.backedUp ? ' A backup copy was kept.' : ''), 'Save recovered');
    Save.tellFull(); // a write refused while the save was loaded
    if (document.hidden) document.addEventListener('visibilitychange', Main.tellParked, { once: true }); else Main.tellParked(); // (a tab opened in the background: when it is looked at)
    if (Save.status === 'unavailable' && !App.inside) UI.toast('Browser storage is unavailable — progress will not be kept after you close this page.', 'Storage off');
    const course = Main.params.get('course');
    if (course) {
      try { const r = CourseCode.decode(course); Object.assign(Save.data.settings.custom, r.custom, { name: r.name }); Save.touch(); UI.toast(`“${r.name || 'Untitled course'}” is ready under Game modes, in Custom.`, 'Shared course'); }
      catch (e) { UI.toast(e.message, 'Shared course not loaded'); }
      // load it once: a reload or bookmark must not overwrite later Custom edits
      try { const u = new URL(location.href); u.searchParams.delete('course'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* file:// or sandboxed frames may refuse; harmless */ }
    }
    if (seed) {
      Main.pendingSeed = seed;
      const lm = Main.params.get('mode'), tt = Number(Main.params.get('tt'));
      if (lm && UI.seedLinkable(lm)) { Main.lastMode = lm; Main.pendingSeedMode = lm; if (lm === 'timetrial' && [30, 60, 90, 180].includes(tt)) Save.data.settings.timeTrial = tt; if (UI.current === 'menu') UI.show('menu'); } // the Play button names the link's mode
      // apply a seed link once: a reload or bookmark must not re-queue it or reset the Time Trial duration (pass AL-b)
      try { const u = new URL(location.href); for (const k of ['seed', 'mode', 'tt']) u.searchParams.delete(k); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* file:// or sandboxed frames may refuse; harmless */ }
      if (!race) UI.toast(`Course seed ${seed} loaded${lm && UI.seedLinkable(lm) ? ' for ' + MODES[lm].name : ''} — press Play to race it.`, 'Shared seed'); // (of a challenge that could not be read, its own notice says it)
    }
    // …/?android opens the page with the steps for the Android app: a link to pass on, and where the browser returns to without the app
    if (Main.params.has('android') && !window.PD_FAMILY && !App.inside) {
      try { const u = new URL(location.href); u.searchParams.delete('android'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* harmless */ }
      UI.show('android', { missing: Main.params.get('android') === 'missing' }); // (only now: it makes an entry of its own in the history, and Back leads to the one before)
    }
    App.receive();
    Main.last = performance.now(); Main.nextRender = null;
    requestAnimationFrame(Main.loop);
    Main.registerSW(); setTimeout(Newer.look, 4000);
  },
  // the page was thrown away with a crashed run waiting (Main.park): said once. (Not when another run has been played since;
  // the mark begins with the time the run was parked.) That it has been told is noted beside the save, not in it: a page that
  // is only opened writes nothing into the save, or it would write over the page whose run waits
  tellParked() {
    Main.comeBack(); const D = Save.data, L = D.lastRun, id = D.parked.split(' ').pop(), KEY = SAVE_KEY + '-told', told = String(Store.get(KEY) || '').split(' '); if (!id || told.includes(id)) return;
    Store.set(KEY, told.concat(id).slice(-13).join(' ')); if (L && MODES[L.mode] && Math.abs(L.date - parseInt(id.slice(0, -6), 36)) < 1000) UI.toast(`${MODES[L.mode].name}: ${fmtNum(L.score)} points. Its results had not been shown yet.`, 'Your last run is saved');
  },
  // what another page of the game saved meanwhile is taken over (Save.sync): before a run, before a run or a revive is
  // booked, and whenever the player comes back to this page. Not while a crashed run of this page waits (Main.park) and the
  // stored save is still the one it was parked in: then this page's own save is the one in use, all the time
  syncSave() {
    if (Main.state === 'boot' || Main.state === 'error') return false;
    const p = Main._parked; if (p && Main._untouched(p)) { Save.seen = Store.raw(SAVE_KEY); if (Save.data !== p.own) { Save.data = p.own; Main.useSave(); } return false; }
    if (!Save.sync()) return false;
    Main.useSave(); return true;
  },
  // another save object is in use now: everything that points into it is set anew
  useSave() {
    Main.applySettings(); Main.setTheme(Main.findTheme(Save.data.theme.current), false); Main.applyCosmetics();
    Main._stale = true; // the open screen, until another one is shown (UI.show)
  },
  comeBack() {
    // back at a crashed run that was stored: it goes on, or ends here when another page has booked it (whichever of the browser's events comes first)
    if (!document.hidden && Main.unpark() && !Main.reviveBusy) { Main.endRun(Main.run.st.cause); return; }
    Main.syncSave();
    if (document.hidden || !Main._stale) return; // (a hidden page takes the save over, and shows it when it is seen again)
    if (!Main.reviveBusy && Main.booked()) { Main.endRun(Main.run.st.cause); return; }
    // the open screen shows, and would change, the save as it was: it is built again (not the results, which are of their own run, nor a form)
    const scr = UI.current; if (!scr || ['results', 'account', 'tutorial', 'countdown', 'replay'].includes(scr)) return;
    if (scr === 'studio') Studio.open();
    const alone = UI.aloneAt === UI.shownAt, ret = UI.ret; UI.show(scr, UI.data); UI.ret = ret; /* (where its Back leads) */ if (alone) UI.byItself(); // (the offer that has just come by itself is still protected from a stray tap)
  },
  // a save from elsewhere takes the place of this one (Settings → Data; the progress that a browser hands over to the Android
  // app). Throws with the reason when it cannot be read
  takeSave(text) {
    Save.importText(text); resetSession(); if (Main.run && Main.state !== 'menu') Main.quitToMenu(); /* the open run belonged to the old profile */
    Main.resetAutoTier(); Main.applySettings(); Main.setTheme(Main.findTheme(Save.data.theme.current), false); Main.applyCosmetics();
  },
  registerSW() {
    // optional: offline support must never stop the game from starting (sandboxed embeds forbid service workers)
    try {
      if (window.PD_STANDALONE || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline cache unavailable; the game still runs */ });
    } catch (e) { /* service workers unavailable here (e.g. sandboxed iframe): play online only */ }
  },
  // touch listeners live on #stage; each canvas also keeps its own for fingers that outlive it (pass BD)
  rebindCanvas() { Input.bindCanvas(Render.canvas); },
  playing() { return Main.state === 'playing' || Main.state === 'countdown'; },

  // ------------------------------------------------------------ settings / theme
  // Automatic quality starts again from its first tier (new settings: Restore defaults, Import; pass BB)
  resetAutoTier() { Main.autoTier = null; Render.autoScale = 1; Main.autoTry = null; Main.autoHold = 0; Main.autoWait = 0; Main.autoBack = 0; Main.autoLoad = false; Main.autoSkip = 0; Main.autoPrev = 0; Main.autoSlow = 0; Main.autoGap = 0; Main.autoCeil = 0; Main.autoCeilN = 0; Main.autoCeilT = 0; Main.autoFast = 0; Main.perfAcc = Main.perfN = Main.perfT = 0; Main.perfD = []; },
  // the switches of Settings > Controls, into a run
  switches(run) { const C = Save.data.settings.controls; if (!run.P.forceNoJump) run.P.jump = C.manualJump !== false; run.P.fastFall = C.fastFall !== false; },
  applySettings() {
    const S = Save.data.settings, root = document.documentElement;
    // Automatic = a tier ladder: medium → medium without AA → low → ultra low (see Main.measure)
    if (S.gfx.preset !== 'auto') Render.autoScale = 1; // automatic down-scaling belongs to Automatic only
    if (Main.autoTier == null) Main.autoTier = (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 0;
    const autoBase = ['medium', 'medium', 'low', 'ultralow'][Main.autoTier];
    // always a copy: overrides below (reduced motion, Automatic) must never be written into the saved settings
    const g = Object.assign({}, S.gfx, S.gfx.preset === 'custom' ? {} : GFX_PRESETS[S.gfx.preset === 'auto' ? autoBase : S.gfx.preset] || {});
    if (S.gfx.preset === 'auto' && Main.autoTier >= 1) g.aa = false;
    if (S.gfx.reducedMotion) { g.motionBlur = false; g.reducedMotion = true; }
    g.shake = S.gfx.shake; g.fov = S.gfx.fov; g.reducedMotion = S.gfx.reducedMotion;
    Main.biomes = S.gfx.biomes !== false; Render.flashOK = !S.access.flashReduce && !g.reducedMotion;
    Main.gfx = g;
    Render.applyGfx(g);
    Sound.apply(S.audio);
    root.style.setProperty('--fs', S.access.textSize); root.classList.toggle('large-text', S.access.textSize >= 1.3); root.classList.toggle('more-text', S.access.textSize > 1);
    root.style.setProperty('--hs', S.access.hudScale);
    root.classList.toggle('hc', S.access.highContrast);
    root.classList.toggle('reduced', S.gfx.reducedMotion);
    $('#app').classList.toggle('theater', !!S.theater); // also after Restore defaults / Import
    Input.cfg = S.controls;
    // a live run follows Restore defaults / Import too (the Controls toggles already update it)
    if (Main.run && !Main.run.over) Main.switches(Main.run); // (not the one of a replay: it has the switches it was played with)
    UI.touchButtons();
    if (Main.theme) Main.refreshColors();
  },
  findTheme(id) { if (id === 'draft' && Save.data.theme.draft) return Save.data.theme.draft; return PRESET_BY_ID[id] || Save.data.theme.custom.find((t) => t.id === id) || PRESETS[0]; },
  // apply a theme object (preset or custom, possibly an unsaved studio draft)
  setTheme(t, remember = true) {
    if (remember && typeof Studio !== 'undefined') Studio.flushPending(); // a pending studio save must not override this choice later
    Main.theme = t;
    if (remember && t.id) { Save.data.theme.current = t.id; Save.touch(); if (t.id !== 'draft') Progress.markTheme(t.id); }
    Main.refreshColors();
  },
  refreshColors() {
    const t = Main.theme, S = Save.data.settings;
    const protect = S.access.contrastProtect || S.access.highContrast;
    const c = Themes.resolve(t, Main.time, protect);
    if (S.access.highContrast) { c.hazardEdge = Color.lum(c.hazard) > 0.4 ? '#000000' : '#ffffff'; c.trackBorder = Color.ensureContrast(c.trackBorder, c.trackPrimary, 3); }
    Main.colors = c;
    Render.applyTheme(c, t.ranges, Main._grad(t));
    UI.applyColors(c, t.ranges);
  },
  _grad(t) {
    if (!t.rainbow || !t.rainbow.keys.includes('horizon') && !t.rainbow.keys.includes('sky')) return t.gradient;
    const c = Main.colors; return [{ p: 0, c: c.horizon }, { p: 0.5, c: Color.mix(c.horizon, c.sky, 0.6) }, { p: 1, c: c.sky }];
  },
  applyCosmetics() { Render.applyCosmetics(Save.data.cosmetics); },

  // ------------------------------------------------------------ demo (menu background)
  startDemo() {
    Replay.leave();
    const P = { v0: 30, vmax: 30, accel: 0, fixedSpeed: true, obstacles: 0.8, lethal: false };
    Track.reset('DEMO-' + Math.floor(Math.random() * 1e6), P);
    Main.demo = { st: Physics.create(Track.P), P: Track.P };
    Main.run = null;
    Render.resetTrail(); Render.clearParticles(); Render.resetView(); Render.touchCam = false; Render.camK = 1; // the menu demo: the full follow camera (pass BJ)
    Main._snap = true;
    Music.set('menu');
  },

  // ------------------------------------------------------------ runs
  // the phone's Back, a button or a gesture: one step back from where the player is. False when there is nowhere to go back to
  goBack() {
    if (Main.playing()) Main.pause();
    else if (Replay.on) UI.back();
    else if (Main.state === 'revive') Main.declineRevive(); // No thanks (while an ad plays it stays) (pass 2.1-A5)
    // during the crash animation the run is not over yet and goes on to its results; a screen opened from the pause menu goes back to it (passes BR1, CS a-F4)
    else if (Main.state === 'paused' || Main.state === 'dying') { if (Main.state === 'paused' && (UI.current !== 'pause' || UI.modal)) UI.back(); }
    else if (Main.state === 'over' && (UI.current !== 'results' || UI.modal)) UI.back(); // the account screen opened from the results, or a picture shown over them, goes back to them (pass CP a-F1; review of 2.2.0, 3)
    else if (Main.state === 'over') Main.quitToMenu();
    // a screen opened from the main menu, or a question over it, goes back to the menu; it left the game (up to 2.3.0)
    else if (Main.state === 'menu' && (UI.modal || (UI.current && UI.current !== 'menu' && UI.current !== 'nogl'))) UI.back();
    else return false;
    return true;
  },
  // touch-only devices, and Android with a mouse in use as well (2.4.0), top-level page only: one extra history entry while a run may be under way, so a back gesture
  // lands on this page (popstate pauses the run) rather than leaving it. The URL is not changed. (The Android app asks goBack itself)
  guardBack() {
    try { if (App.inside || Main.skipping()) return; /* a release is on its way: its popstate guards a run again */ if (window.top !== window || !(UI.touchOnly() || UI.android()) || (history.state && history.state.pdRun)) return; history.pushState(Object.assign({}, history.state, { pdRun: 1 }), ''); } catch (e) { /* history unavailable (sandboxed frame): nothing to guard */ }
  },
  // the run's history entry is taken back when the run is left for the menu, so the next back leaves the page at once (pass BQ2)
  // (once: while that back is still on its way, history.state has not changed yet, and a second back would leave the page)
  // A release whose back never happened does not switch the guard off for good (pass BT): after three 1 s timer hops (real
  // event-loop progress, not wall time: a busy page delivers the popstate late, and a second back would leave the page)
  // with the entry still current, the back was dropped and the release is forgotten.
  releaseBack() {
    try {
      if (Main.skipping() || !(history.state && history.state.pdRun)) return;
      const id = Main._bkSkip = (Main._bkN = (Main._bkN || 0) + 1); history.back();
      const chk = (n) => setTimeout(() => { if (Main._bkSkip !== id || !(history.state && history.state.pdRun)) return; if (n) chk(n - 1); else Main._bkSkip = 0; }, 1000);
      chk(2);
    } catch (e) { /* nothing to release */ }
  },
  skipping() { return !!Main._bkSkip; },
  startRun(mode, opts = {}) {
    if (Main.graphicsLost()) return;
    Replay.leave();
    Main.syncSave();
    Sound.init(); Render.resetView(); Input.clearTouch(); UI.clearPops(); // a new run starts with no touch steering held and no pop-ups
    Render.touchCam = false; Render.camK = 1; // and with the full follow camera until a finger steers (pass BJ)
    const S = Save.data.settings;
    if (!S.tutorialDone && !opts.skipTutorial) { UI.show('tutorial', { then: () => Main.startRun(mode, Object.assign({}, opts, { skipTutorial: true })) }); return; }
    Main.guardBack();
    Race.wait = false; const race = opts.race || null; // a friend's challenge: its course, its kind of run (ranked or not) and its ghost, whatever is set here
    let seed = race ? race.seed : opts.seed || null;
    // a shared seed goes only to a mode that can reproduce the course (and to the mode the link names, if it names one)
    if (!seed && Main.pendingSeed && UI.seedLinkable(mode) && (!Main.pendingSeedMode || Main.pendingSeedMode === mode)) { seed = Main.pendingSeed; Main.pendingSeed = null; Main.pendingSeedMode = null; }
    if (!MODES[mode]) mode = 'classic';
    const debugOn = Main.debug && !MODES[mode].competitive;
    Progress.markMode(mode); // playing a mode counts toward Well Rounded even if the run is quit
    if (MODES[mode].competitive) Render.T.corr.visible = false; // the route view never carries into a ranked run
    Main.run = createRun(mode, race && race.tt ? Object.assign({}, S, { timeTrial: race.tt }) : S, seed, { debug: debugOn, courseKey: opts.courseKey, unranked: race ? !race.ranked : !!S.unranked });
    // the countdown generates no track: the towers' window ahead is generated now, or towers 90–120 m ahead appeared at
    // "Go!" (pass CC a-1); how far ahead the track exists never changes the course or its results
    Track.ensure(Main.run.st.s + Math.max(Main.gfx.dist || 160, Render.viewDist(Main.run.st.vs)) + 40 + Render.midAhead());
    Main.run.mirrored = !!S.controls.invert;
    Ghost.begin(Main.run);
    if (race) { Main.run.race = race; Main.run.ghost = race.ghost; } Render.ghostName = race ? race.name || 'Friend' : ''; // (never two ghosts: the friend's, not the own best one)
    UI.touchButtons(); // the No-Jump Challenge hides the jump button
    Main.demo = null;
    if (!race) Main.lastMode = mode; // (what Play starts is the player's own choice, not a friend's)
    Render.camMode = 'follow'; Render.resetTrail(); Render.clearParticles();
    Main._snap = true; Main.acc = 0; Main.deadT = 0; Main.deadClock = 0; Main.timeScale = 1;
    // held steering keys stay held across an instant restart (keyup / blur already clear stale keys) (pass Z)
    // a focused menu button would otherwise also react to Space during the run
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
    UI.hud(true);
    Music.set(mode === 'zen' ? 'zen' : 'run');
    if (opts.instant) { Main.state = 'playing'; UI.show(null); UI.pop('Go!', true); Sound.play('go'); }
    else { Main.state = 'countdown'; Main.cdT = 0; Main.cdN = 3; Main.cdStill = false; UI.show('countdown', { n: 3 }); Sound.play('count'); }
    if (Main.debug) UI.debugPanel(!MODES[mode].competitive);
    if (Render.T && Render.T.corr) Render.T.corr.visible = !!(debugOn && Main.dbg.corridor);
  },
  restart(sameSeed) {
    if (!Main.run && !Main.lastMode) return;
    if (Main.graphicsLost()) return; // before counting a restart or finishing a dying run: nothing would start (pass AO)
    const mode = Main.run ? Main.run.mode : Main.lastMode;
    const seed = sameSeed && Main.run ? Main.run.seed : null;
    const courseKey = sameSeed && Main.run ? Main.run.courseKey : undefined; // Same seed replays the same Custom course: same course best
    const race = Main.run ? Main.run.race : null; // a challenge goes on, however it is started again (R, Space, pause, the revive offer)
    // restarting during the death animation: the run still counts (record, ghost, daily, stats, XP)
    if (Main.run && (Main.state === 'dying' || Main.state === 'revive') && !Main.run.over) {
      const run = Main.run, sum = Main.book(run, run.st.cause); Main.lastSummary = sum; try { Online.submit(run, sum.score); } catch (e) { Log.err(e, 'online submit'); } // the optional online side never costs a run its results (pass CS b-P4-7)
      if (sum.newBest) { Sound.play('record'); UI.toast('New best: ' + fmtNum(sum.score)); }
    }
    if (Main.run && !Main.run.over && (Main.state === 'playing' || Main.state === 'paused') && Main.run.mode !== 'practice' && Main.run.mode !== 'zen' && !Main.run.debugUsed) Progress.stat('restarts'); // R or the pause menu
    Main.startRun(mode, { seed, courseKey, race, instant: true, skipTutorial: true });
  },
  // a Practice run with checkpoints can go back to its last one, also after a crash (from the results screen)
  canCheckpoint() { const r = Main.run; return !!(r && r.mode === 'practice' && r.checkpoints && r.cps.length); },
  restartCheckpoint() {
    const run = Main.run; if (!Main.canCheckpoint() || Main.graphicsLost()) return;
    Main.guardBack();
    if (run.over) { run.over = false; run.result = ''; UI.hud(true); Main.switches(run); } // reopen a crashed Practice run at its checkpoint (with today's switches: another tab may have changed them)
    Main.acc = 0; // the crash frame's unsimulated time is not replayed after the restore (pass AW)
    const cp = run.cps[run.cps.length - 1];
    const st = run.st;
    Render.resetView(); // no crash shake / zoom carried into the restored run (pass AF)
    Input.clearTouch(); run.steerS = 0; // a finger held through the crash does not steer the restored run (pass BL), nor does the ramped key steering
    const top = st.maxSpeed; // the run's top speed survives the restore (pass AP)
    Object.assign(st, Physics.create(run.P, cp.s)); st.maxSpeed = Math.max(top || 0, st.maxSpeed); st.x = cp.x; st.h = cp.h || 0; st.vs = cp.vs; st.t = run.time;
    for (let i = Math.floor(cp.s / ROW) - 2; i < Track.base + Track.rows.length; i++) {
      const r = Track.row(i); if (!r) continue;
      for (const t of r.tiles) { t.trig = -1; t.fall = 0; }
      for (const o of r.obs) { o.hit = false; o.bumped = false; o.nm = false; o.md = null; o.broken = false; o.over = false; }
      r.hurdled = 0; // flight numbers restart with the restored sphere
      for (const p of r.pads) p.used = false;
      for (const sh of r.shards) sh.taken = false;
    }
    Render.resetTrail(); Main._snap = true; Main.deadT = 0; Main.deadClock = 0; Main.state = 'playing';
    run.lastInput = run.time; // restoring is a deliberate action: a fresh idle window (pass AN)
    run.combo = 0; run.comboT = 0; run.mult = 1; run.roofChain = 0; run.onRoof = false; run.shardChain = 0; run.shardAt = null; // no combo, rooftop or shard chain carried over the crash (passes AZ, BY P3-4)
    UI.show(null); UI.hud(true); UI.pop('Checkpoint', true);
  },
  pause() {
    if (Main.state !== 'playing' && Main.state !== 'countdown') return;
    Main.prevState = Main.state; Main.state = 'paused';
    Input.clearTouch(); // no finger, drag or swipe carries through a pause
    Render.dropCam(); Main._camSave = true; Main._camAway = false; // saved once the first paused frame is drawn (passes AJ, AL)
    Main.syncSave(); UI.show('pause'); Sound.update(0, false, false, null, true);
  },
  // while the browser has taken the graphics context away, no run starts or resumes: it would be played blind (pass AN)
  graphicsLost() { if (!Render.lost) return false; UI.toast('Waiting for the graphics to recover — if this persists, reload the page.'); return true; },
  resume() {
    if (Main.state !== 'paused' || Main.graphicsLost()) return;
    // a run steered by touch counts 3-2-1 again, as after a revive: the thumb that pressed Resume has to go back to its place, and
    // the pause panel hid the track, at over 200 km/h (up to 2.3.0). With keys the hands are where they were: it goes on at once
    Main.state = Main.prevState === 'countdown' || UI.touchOnly() ? 'countdown' : 'playing';
    Main.guardBack(); // a back on the pause screen used the entry: the resumed run is guarded again (pass BQ1)
    if (Main.run) Main.run.lastInput = Main.run.time; // resuming is a deliberate action: a fresh Zen idle window (pass S)
    if (Main.state === 'countdown') { Main.cdT = 0; Main.cdN = 3; if (Main.prevState === 'playing') Main.cdStill = true; UI.show('countdown', { n: 3 }); Sound.play('count'); } else UI.show(null);
    UI.touchButtons(); // a settings change while paused may have hidden them
    Main._camSave = false;
    if (Main._camAway) { Render.restoreCam(Main.run && Main.run.st); Main._camAway = false; } // resume from the camera as it was at the pause, whatever was shown since (passes AI, AJ)
    Main.last = performance.now(); Main.nextRender = null;
  },
  // where the sphere was in the last three seconds, step by step (time, distance, sideways, height, on the track or not): the
  // picture on the results card is of a moment before the end (Render.moment). After a revive it begins again
  trace(run, st) { const T = run.tail || (run.tail = { N: 360, n: 0, a: new Float64Array(1800) }), i = (T.n++ % T.N) * 5, a = T.a; a[i] = st.t; a[i + 1] = st.s; a[i + 2] = st.x; a[i + 3] = st.h; a[i + 4] = st.grounded ? 1 : 0; },
  // after a run ends (crash animation, results behind it) physics stops, but the world keeps moving: moving platforms,
  // sliders, spinners and falling tiles run on a render clock that carries on from the physics clock (pass AP)
  // Only after a crash: a run that ends with the sphere alive (Time Trial time-out, Finish run) keeps a still picture,
  // or its platform would move or fall away from under the drawn sphere (pass AQ)
  afterRun(st, dt) { if (st.alive) return; Main.deadClock = (Main.deadClock || 0) + dt; Physics.collapse(st, st.t + Main.deadClock); },
  // one frame of the crash animation; true when it is over
  crashing(st, dt, view) {
    Main.deadT += dt; Main.afterRun(st, dt);
    view.dead = true; view.showDead = st.cause === 'fall';
    if (st.cause === 'fall') { st.vh -= PHYS.GRAV * dt; st.h += st.vh * dt; st.s += st.vs * dt * 0.6; st.spin += st.vs * dt * 0.6 / PHYS.R; }
    else view.hideBall = true;
    return Main.deadT > (st.cause === 'fall' ? 1.1 : 0.85);
  },
  ZEN_IDLE: 30, // seconds
  IDLE_MODES: ['zen', 'custom', 'practice'], // unranked modes that can run unattended and still earn something: stats, XP (passes AK, AM)
  // Zen idle activity, measured on run time so it is the same at any frame rate: the steering must have moved by more
  // than IN_RANGE within an IN_WINDOW-second window, or fast fall pressed (press edge; jumps count in onAction).
  // A held or stuck key/stick (range 0) and a drifting, noisy stick (range ~0.01) are idle; gentle corrections are not.
  // (passes S, T, U)
  IN_WINDOW: 1.5, IN_RANGE: 0.12,
  zenActivity(run, raw, drop) {
    const edge = drop && !run.dropPrev; run.dropPrev = drop;
    if (run.inT0 == null || run.time - run.inT0 > Main.IN_WINDOW) { run.inT0 = run.time; run.inMin = run.inMax = raw; }
    if (raw < run.inMin) run.inMin = raw; if (raw > run.inMax) run.inMax = raw;
    if (run.inMax - run.inMin > Main.IN_RANGE || edge) { run.inT0 = run.time; run.inMin = run.inMax = raw; return true; }
    return false;
  },
  autoPause() { if (Main.state === 'playing' || Main.state === 'countdown') Main.pause(); else if (Replay.on) Replay.on.still = true; },
  quitToMenu() {
    Main.releaseBack();
    Main.state = 'menu'; Main.run = null; UI.hud(false); UI.debugPanel(!!Main.debug); // the panel's state and what is shown stay in step; it works on the menu demo (pass AQ)
    if (Render.T && Render.T.corr) Render.T.corr.visible = !!(Main.debug && Main.dbg.corridor); // the route button and the view agree again (pass AR)
    Main.startDemo(); UI.show('menu');
  },
  endRun(result) {
    const run = Main.run; if (!run || run.over) return;
    const sum = Main.book(run, result);
    Main.state = 'over';
    Main.lastSummary = sum;
    try { Online.submit(run, sum.score); } catch (e) { Log.err(e, 'online submit'); } // a ranked Daily run is queued for the online board (does nothing when online play is off)
    if (run.race ? sum.score > run.race.score : sum.newBest) Sound.play('record');
    UI.hud(false);
    UI.show('results', { run, sum });
  },

  // ---- revives (2.1): after the crash animation a run that can still be revived offers it (shards, or a rewarded ad when
  // the game has an ad provider); No thanks, Esc or back go on to the results, R restarts. Nothing is simulated or recorded
  // while the offer is open; the revive itself is a mark in the recording that the leaderboard re-plays (RunSim.revive)
  // whether a crashed run will be offered a revive
  canOffer(run) {
    if (!run || run.over || !RunSim.canRevive(run) || run.noRevive) return false;
    // offered whenever the run has a revive left, also with too few shards: the screen then says how many are missing (owner, 2.1.2)
    if (run.timeLimit && run.timeLimit - run.st.t < 3) return false; // a Time Trial with under 3 s left: nothing a revive could still win (pass 2.1-A3)
    return true;
  },
  offerRevive(run) {
    if (!Main.canOffer(run)) return false;
    Main.state = 'revive'; Main.reviveBusy = false;
    Ads.prepareReward('revive');
    Input.clearTouch(); UI.hud(false);
    UI.show('revive', { run });
    return true;
  },
  declineRevive() {
    const run = Main.run; if (Main.state !== 'revive' || !run || Main.reviveBusy) return;
    run.noRevive = true; Main.endRun(run.st.cause);
  },
  // A crashed run that is not finished yet (in its crash animation, or waiting on the offer) goes on to its results, so it
  // is recorded. `closing`: the page is going away, so a rewarded ad that is playing will not answer any more either.
  finishDead(closing) {
    const run = Main.run; if (!run || run.over) return;
    if (Main.state === 'dying') { run.noRevive = true; Main.endRun(run.st.cause); }
    else if (Main.state === 'revive') { if (closing) Main.reviveBusy = false; Main.declineRevive(); }
  },
  // Hidden with such a run: a phone may throw the page away without a word, and an iPhone stops its timers, so the 30 s
  // below never end there. The save as it would be if the run ended here is stored at once, and the run waits for the online
  // board. The page itself keeps everything as it was: when the player is back, its own save is stored again and the run
  // goes on or is offered its revive (2.1.10)
  park() {
    const run = Main.run; if (!Store.ok || Main._parked || !run || run.over || !(Main.state === 'dying' || Main.state === 'revive')) return;
    Main.syncSave(); if (Main.booked()) return; // (the page the player goes to may have taken its own parked run back a moment ago)
    const own = Save.data, keep = Object.assign({}, Session), { onUnlock, onLevel } = Progress, { result, shardDebt, xpGiven } = run, id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8).padEnd(6, '0');
    let sum = null, online = null, xp = 0;
    try {
      Save.data = deepClone(own); Save.data.parked = `${own.parked} ${id}`.trim().slice(-195); Progress.onUnlock = Progress.onLevel = null; run.over = true; run.result = run.st.cause;
      sum = Progress.finishRun(run); xp = run.xpGiven;
    } catch (e) { Log.err(e, 'park'); }
    finally { Save.data = own; Object.assign(Session, keep); Object.assign(Progress, { onUnlock, onLevel }); Object.assign(run, { over: false, result, shardDebt, xpGiven }); }
    if (!sum) return;
    Race.done(run); // (goes on after all: only a better score takes its place)
    try { online = Online.hold(run, sum.score); } catch (e) { Log.err(e, 'park online'); }
    run.parks = { ids: (run.parks ? run.parks.ids : []).concat(id), sum, xp, online };
    Main._parked = { online, text: Store.raw(SAVE_KEY), own };
  },
  // the stored save is still the parked one, so the run can go on: at most the marks differ. Another crashed run has ended (its
  // mark is gone); this page's save takes that on
  _untouched(p) {
    const raw = Store.raw(SAVE_KEY); if (raw === p.text) return true;
    try {
      const read = (t) => { const d = Save.validate(JSON.parse(t)), marks = d.parked; d.parked = ''; return [JSON.stringify(d), marks]; }, [now, marks] = read(raw), ids = Main.run.parks.ids;
      if (now !== read(p.text)[0] || !Main._marked(marks, ids)) return false;
      p.own.parked = Main._without(marks, ids); return true;
    } catch (e) { return false; }
  },
  _marked(marks, ids) { return marks.split(' ').some((x) => ids.includes(x)); },
  _without(marks, ids) { return marks.split(' ').filter((x) => !ids.includes(x)).join(' '); },
  // hidden and parked, and another page has stored a save without this run (hidden at the same moment, a tab of an older
  // release, an import): it is stored once more, on top of that one
  parkAgain() {
    const p = Main._parked; if (!p || !document.hidden || Main._untouched(p) || Main.booked()) return;
    Main._parked = null; try { Online.release(p.online); } catch (e) { Log.err(e, 'park again'); } Main.park();
  },
  // The player is back, or the run goes on or ends while the page is hidden: the stored save is this page's own again. Only
  // when another page of the game went on from the parked one the run has been booked: true, and it ends where it crashed
  unpark() {
    const p = Main._parked; if (!p) return Main.booked();
    const mine = Main._untouched(p); Main.syncSave(); Main._parked = null; if (mine) Save.write();
    if (Main.booked()) return true;
    try { Online.release(p.online); } catch (e) { Log.err(e, 'unpark online'); }
    return false;
  },
  // whether the save as it is now holds this page's crashed run already: parked, and another page went on from that save (the
  // mark is in it, maybe with that page's own marks after it)
  booked() { const run = Main.run; return !!(run && !run.over && run.parks && Main._marked(Save.data.parked, run.parks.ids)); },
  // a finished run goes into the save, once
  book(run, result) {
    Main.unpark(); Main.syncSave();
    const P = Main.booked() ? run.parks : null; run.parks = null;
    run.over = true; run.result = result; Race.done(run);
    if (!P) return Progress.finishRun(run);
    // booked by another page: this one has seen it end, so the next start of the game has nothing to say about it; and a
    // practice run that goes on from its checkpoint has had these points of experience. For the online board it is queued
    // anew when it ends (Main.endRun), for whoever is signed in then, as every run: not for the player it was held for as well
    run.xpGiven = P.xp; Save.data.parked = Main._without(Save.data.parked, P.ids); Save.write();
    try { Online.release(P.online); } catch (e) { Log.err(e, 'book online'); }
    return P.sum;
  },
  // hidden for 30 s with such a run (a phone may discard a hidden page): the same. Asked again when an ad fails while hidden
  armHidden() {
    clearTimeout(Main._hideT); Main._hideT = null;
    if (document.hidden && (Main.state === 'revive' || Main.state === 'dying')) Main._hideT = setTimeout(() => { Main._hideT = null; if (document.hidden) Main.finishDead(false); }, 30000);
  },
  // how: 'shards' | 'ad'. Returns true once the run goes on
  async revive(how) {
    const run = Main.run; if (Main.state !== 'revive' || !run || Main.reviveBusy || !RunSim.canRevive(run)) return false;
    if (Main.graphicsLost()) return false;
    const held = () => { Main.syncSave(); if (!Main.unpark()) return false; Main.endRun(run.st.cause); return true; }; // (the save holds the run already, taken on by another page)
    if (how === 'shards') { if (held()) return false; if (!Progress.spendShards(Progress.reviveCost(run), run)) { UI.toast('Not enough shards for a revive.'); Main.comeBack(); return false; } }
    else if (how === 'ad') {
      // one ad at a time: an ad that has not answered yet (its run was ended when the page was hidden, and the page came
      // back) would, with its late answer, unlock the offer under a second ad and switch the sound back on during it
      if (Main._adRun) return false;
      Main.reviveBusy = true; Main._adRun = run; UI.show('revive', { run });
      let ok = false; try { ok = await Ads.rewarded('revive'); } catch (e) { ok = false; }
      Main._adRun = null; Main.reviveBusy = false;
      if (Main.run !== run || Main.state !== 'revive') { // restarted or left meanwhile; an offer that is up now gets its ad button back
        if (Main.state === 'revive' && Main.run && UI.current === 'revive' && !UI.modal) UI.show('revive', { run: Main.run });
        return false;
      }
      if (!ok) { if (Main.booked()) { Main.endRun(run.st.cause); return false; } UI.show('revive', { run }); UI.byItself(); UI.toast('The ad did not finish, so there is no revive this time.'); Main.armHidden(); return false; }
    } else return false;
    if (held()) return false; // (an ad may answer while the page is hidden)
    run.parks = null;
    if (!Number.isFinite(run.crashScore)) run.crashScore = Scoring.score(run); // for the results: what the revive gained (display only)
    RunRec.revive(run); RunSim.revive(run); if (run.tail) run.tail.n = 0;
    const R = run.ghostRec; if (R && R.ended) { R.pts.length -= 3; R.ended = false; delete R.endT; } // the ghost recording goes on
    Main.guardBack();
    Render.resetView(); Render.resetTrail(); Input.clearTouch(); UI.clearPops(); run.steerS = 0; // (the ramped key steering of the crash does not go on after the countdown)
    Main.acc = 0; Main.deadT = 0; Main.deadClock = 0; Main._snap = 'ride'; // (as far behind as it will be at this speed: a finger put on the sphere during the 3-2-1 was beside it at Go, up to 2.3.0)
    run.lastInput = run.time;
    Sound.play('recover');
    UI.hud(true);
    Main.state = 'countdown'; Main.cdT = 0; Main.cdN = 3; Main.cdStill = true; UI.show('countdown', { n: 3 });
    if (Render.lost) Main.pause(); else Sound.play('count'); // the browser took the graphics away while the ad played: never go on blind (2.1.10)
    return true;
  },

  // ------------------------------------------------------------ input actions
  onAction(a, e) {
    const st = Main.state, scr = UI.current;
    if (a === 'fullscreen') { UI.fullscreen(); return; }
    if (a === 'mute') { const au = Save.data.settings.audio; Save.heldMute = false; /* the player's own choice from here on, whatever an ad does */ au.muted = !au.muted; Sound.apply(au); Save.touch(); UI.toast(au.muted ? 'Sound muted' : 'Sound on'); return; }
    if (a === 'pause') {
      if (UI.modal) { UI.closeModal(); return; } // Esc in a dialog closes the dialog, nothing else
      if (st === 'playing' || st === 'countdown') return Main.pause();
      if (st === 'paused' && scr === 'pause') return Main.resume();
      if (st === 'revive' && scr === 'revive') return Main.declineRevive();
      if (st === 'replay' && scr === 'replay' && e && e.code !== 'Escape') return Replay.toggle(); // P holds a replay as it does a run; Esc leaves it
      return UI.back();
    }
    if (a === 'restart') {
      if (st === 'paused' && (scr !== 'pause' || UI.modal)) return false; // not from Settings / Customise / a dialog over a paused run (pass Y)
      if (st === 'over' && scr !== 'results') return false; // the account screen opened from the results (1.17)
      if (st === 'revive' && (scr !== 'revive' || UI.modal || Main.reviveBusy)) return false; // not while a rewarded ad plays
      if (st === 'playing' || st === 'over' || st === 'dying' || st === 'paused' || st === 'revive') { if (Main.canCheckpoint()) return Main.restartCheckpoint(); return Main.restart(false); }
      return false;
    }
    if (a === 'jump' || (a === 'start' && (st === 'playing' || st === 'countdown'))) {
      // Space / Enter keep starting and restarting everywhere else; during a run they jump
      if (st === 'playing' && Main.run) {
        if (Save.data.settings.controls.manualJump === false) return true; // still swallow the key: no page scrolling
        Physics.requestJump(Main.run.st); Main.run.lastInput = Main.run.time; if (Main.run.rec) Main.run.rec.jump = true; return true;
      }
      if (st === 'countdown') return true; // swallow (no page scroll), nothing to jump yet
      if (a === 'jump') return false;
    }
    if (a === 'start') {
      // Space / Enter mashed around a crash do not throw away a revive the run is about to offer; R still restarts (pass 2.1-B1)
      // (only when a revive can be paid for: with an empty wallet Space restarts at once, as before, pass 2.1.2-A3)
      if (st === 'dying' && Main.run && Main.canOffer(Main.run) && (Progress.canAfford(Main.run) || Ads.canReward())) return true;
      if (st === 'revive') return true; // on the offer Space / Enter do nothing unless a button was chosen with Tab (pass 2.1.2-A4)
      if (st === 'replay') { if (scr !== 'replay' || UI.modal) return false; return Replay.toggle(); } // hold it, or let it go on
      if ((st === 'over' && scr === 'results') || st === 'dying') return Main.restart(false);
      if (st === 'menu' && scr === 'race') return Race.go();
      if (st === 'menu' && (scr === 'menu' || scr === null)) return Main.startRun(Main.lastMode || 'classic');
      if (scr === 'tutorial' && !UI.modal) { const b = UI.root.querySelector('.tut-foot .btn'); if (b) { b.click(); return true; } } // (with a touchscreen nothing has the focus, and the keys did nothing here, up to 2.3.1)
      if (st === 'paused' && scr === 'pause') return Main.resume();
      return false;
    }
    if (a === 'customize') { if (UI.current === 'studio') return; if (st === 'over' && scr !== 'results') return false; /* not from the account screen over the results (pass CP a-F2) */ if (st === 'menu' || st === 'over') { if (st === 'over') Main.quitToMenu(); UI.show('studio'); } return; }
    return false;
  },

  // ------------------------------------------------------------ events from physics
  // one recorded step of a ranked run (RunRec): a settings token when the controls changed, then the quantised step
  record(run, steer, opts) { return RunRec.record(run, Number.isFinite(steer) ? steer : 0, opts); }, // a non-finite steer (a degenerate touch projection) records as straight ahead, not as a run the server must refuse (pass CR a-F1) // (the encoder lives in modes.js: pass CH a-F3)
  // plays a RunSim presentation item: sound, pop-ups, effects (scoring already happened in RunSim)
  present(run, it) {
    const st = run.st, c = Main.colors, g = Main.gfx;
    const wp = Track.world(st.s, st.x, st.h + PHYS.R, [0, 0, 0]);
    switch (it[0]) {
      case 'roof': UI.pop(it[2] ? `Rooftop shortcut +${it[1]}` : it[3] > 1 ? `Rooftop chain ×${it[3]} +${it[1]}` : `Rooftop landing +${it[1]}`); Sound.play('roof', it[3]); break;
      case 'gap': UI.pop(`Gap jump +${it[1]}`); Sound.play('perfect'); break;
      case 'land': {
        const air = it[1], impact = it[2], manual = it[3], caught = it[4];
        Sound.play(manual ? 'hop' : 'land', impact);
        if (air > 0.5 && !caught) Haptics.pulse(Math.round(clamp(impact, 8, 24)));
        if (!g.reducedMotion) Render.shake = Math.min(1, Render.shake + impact * (manual ? 0.008 : 0.02));
        Main.fx('landFx', wp[0], wp[1] - PHYS.R, wp[2], 1 + impact / 20);
        break;
      }
      case 'perfect': UI.pop(`Perfect landing +${it[1]}`); Sound.play('perfect'); break;
      case 'launch': Sound.play('launch'); break;
      case 'drop': Sound.play('drop'); break;
      case 'ceiling': Sound.play('bump'); if (!g.reducedMotion) Render.shake = Math.min(1, Render.shake + 0.15); break;
      case 'jump': Sound.play('jump'); Main.fx('jumpFx', wp[0], wp[1] - PHYS.R, wp[2], 1); break;
      case 'hurdle': UI.pop(`Hurdle +${it[1]}`); Sound.play('hurdle'); break;
      case 'near':
        UI.pop(`Near miss +${it[1]}`); Sound.play('nearmiss');
        Render.emit(8, wp[0], wp[1], wp[2], c.particles, { spread: 5, up: 2, life: 0.4, size: 0.12 });
        break;
      case 'boost':
        UI.pop('Boost!'); Sound.play('boost'); if (!g.reducedMotion) Render.fovKick = 8;
        Render.emit(16, wp[0], wp[1] - 0.3, wp[2], c.boost, { spread: 4, up: 3, life: 0.5, size: 0.15 });
        break;
      case 'shard': {
        // refinement C1: shards taken in quick succession form a chain: a rising chime, a count in the pop-up,
        // and a ring that grows with the chain (presentation only: the score already came from the physics event)
        const tNow = run.st.t || 0; // this step's clock, not the frame's (pass BZ a-4)
        run.shardChain = run.shardAt != null && tNow - run.shardAt < 1.5 ? (run.shardChain || 1) + 1 : 1;
        run.shardAt = tNow;
        const n = run.shardChain;
        UI.pop(n > 1 ? `Shard ×${n} +${it[1]}` : `Shard +${it[1]}`, false, 'shard'); Sound.play('shard', n);
        Render.emit(14, wp[0], wp[1] + 0.4, wp[2], c.boost, { spread: 5, up: 4, life: 0.6, size: 0.14 });
        if (g.particles > 0) Render.ring(wp[0], wp[1], wp[2], c.boost, g.reducedMotion ? { follow: true, size: 0.5, dur: 0.25 } : { follow: true, size: 0.9 + Math.min(4, n) * 0.2, dur: 0.35 });
        Main.shardFx = (Main.shardFx || 0) + 1; // test hook: effects played (one per pickup)
        break;
      }
      case 'bump': Sound.play('bump'); if (!g.reducedMotion) Render.shake = Math.min(1, Render.shake + 0.3); break;
      case 'recover': Sound.play('recover'); UI.pop('Caught!'); Render.resetTrail(); break;
      case 'die': Main.die(run, it[1], wp); break;
      case 'roofSeen': UI.pop(it[1] === 2 ? 'Rooftop: double distance points' : `Rooftop: ${it[1]}× distance points`); break;
    }
  },
  // jump / landing particles in the player's chosen style and theme colour
  fx(key, x, y, z, k = 1) {
    const style = Save.data.cosmetics[key] || 'burst', col = Main.colors[key];
    if (!col || style === 'none') return;
    const n = (m) => Math.round(m * k);
    if (style === 'burst') Render.emit(n(14), x, y, z, col, { spread: 5, up: 2.5, life: 0.45, size: 0.15 });
    else if (style === 'ring') Render.emit(n(22), x, y + 0.05, z, col, { spread: 9, up: 0.25, life: 0.35, size: 0.12, grav: 0 });
    else if (style === 'cloud') Render.emit(n(10), x, y + 0.1, z, col, { spread: 2.2, up: 0.8, life: 0.8, size: 0.32, grav: -0.4 });
    else if (style === 'sparks') Render.emit(n(18), x, y, z, col, { spread: 7, up: 6, life: 0.35, size: 0.07, grav: 9 });
  },
  previewFx(key) {
    const st = Main.run ? Main.run.st : Main.demo && Main.demo.st; if (!st) return;
    const wp = Track.world(st.s + 2, st.x, st.h, [0, 0, 0]);
    Main.fx(key, wp[0], wp[1], wp[2], 1.4);
    Sound.play(key === 'jumpFx' ? 'jump' : 'hop', 4);
  },
  die(run, cause, wp) {
    const c = Main.colors, st = run.st, S = Save.data.settings;
    if (!Replay.on) Main.state = 'dying'; Main.deadT = 0; Main.deadClock = 0;
    if (cause === 'crash' || cause === 'wall') {
      Sound.play('crash'); Haptics.pulse([45, 30, 70], true);
      Render.shatter(wp[0], wp[1], wp[2], [c.ballPrimary, c.ballSecondary, c.ballGrid], 28, 10, 0.16);
      const o = st.hitObs;
      if (o) {
        o.broken = true;
        const os = st.hitOs != null ? st.hitOs : st.s; // the obstacle's own row, not the sphere's (pass AB)
        const op = Track.world(os, Physics._obsX(o, st.t), o.hb + o.ht / 2, [0, 0, 0]);
        Render.shatter(op[0], op[1], op[2], [c.hazard, c.hazard2, c.hazardEdge], 26, 12, 0.24);
      }
      Render.emit(40, wp[0], wp[1], wp[2], c.deathFx, { spread: 14, up: 8, life: 0.9, size: 0.2 });
      if (!(S.gfx.reducedMotion)) Render.shake = 1;
      if (!S.access.flashReduce) UI.flash(c.deathFx);
    } else {
      Sound.play('fall'); Haptics.pulse(60, true);
      Render.emit(20, wp[0], wp[1], wp[2], c.deathFx, { spread: 4, up: 1, life: 1.2, size: 0.14, grav: 3 });
    }
  },

  // ------------------------------------------------------------ loop
  loop(now) {
    requestAnimationFrame(Main.loop); App.tick();
    let dt = (now - Main.last) / 1000;
    if (!(dt > 0)) return;
    const lim = Main.gfx && Main.gfx.fpsLimit;
    if (lim) {
      // Keep the target cadence across refreshes that don't divide evenly (e.g. 144 Hz at 60 fps).
      // Only the deadline carries over. Physics always uses actual elapsed time.
      const interval = 1000 / lim;
      if (Main.lastLimit !== lim || Main.nextRender == null) Main.nextRender = Main.last + interval;
      Main.lastLimit = lim;
      // slack of up to 2 ms: browsers that report whole-millisecond timestamps land just short of a fractional deadline,
      // and half a millisecond skipped that whole refresh (60 Hz capped at 60 drew 523 of 600 frames: pass CT a-F1)
      // (not after a resize: it cleared the canvas, and until the next frame the browser would show it black, 2.1.10. Such a
      // frame comes between two of the cadence and moves no deadline: dragging a colour for 2 s, one at every refresh, put
      // the deadline 2 s ahead, and the game stood still until then)
      const early = now + Math.min(2, interval * 0.2) < Main.nextRender; if (early && !Render.dirty) return;
      if (!early) Main.nextRender = now - Main.nextRender >= interval ? now + interval : Main.nextRender + interval;
    } else Main.lastLimit = 0;
    Main.last = Main.lastRender = now;
    Main.frameNo = (Main.frameNo || 0) + 1;
    dt = Math.min(dt, 0.1); // clamp long stalls
    // before the frame is drawn, not after: Automatic quality changes the resolution there, which clears the canvas, and
    // the browser showed that frame black (2.1.10)
    Main.measure(dt);
    const w0 = performance.now();
    try { Main.update(dt); Main.crashCount = 0; } catch (e) { if (Main.state !== 'error') Log.err(e, 'update'); Main.crashCount = (Main.crashCount || 0) + 1; if (Main.crashCount > 30 && Main.state !== 'error') { UI.show('error', { msg: String(e && e.stack || e) }); Main.state = 'error'; } } // shown once: rebuilt every frame, its buttons could not be clicked with a mouse (pass CS a-F2)
    Main.workAcc = (Main.workAcc || 0) + (performance.now() - w0) / 1000; Main.workN = (Main.workN || 0) + 1; // script time per frame, for Automatic quality
  },
  measure(dt) {
    Main.fpsAcc += dt; Main.fpsN++;
    if (Main.fpsAcc >= 0.5) { Main.fps = Main.fpsN / Main.fpsAcc; Main.fpsAcc = 0; Main.fpsN = 0; }
    // automatic performance scaling
    if (Save.data.settings.gfx.preset !== 'auto' || Main.state === 'paused' || Replay.held()) { Main.workAcc = Main.workN = 0; return; } // (script time is not carried into the next measured window: pass CW a-P4-4)
    Main.perfAcc += dt; Main.perfN++; Main.perfT += dt; (Main.perfD || (Main.perfD = [])).push(dt);
    if (Main.perfT >= 2.5) {
      // rob: the mean without the slowest 8 % of frames. Probes are judged on it, so a few long frames in a window (a
      // stutter, even in two windows running) cannot pass for load that the probe then seems to cure (pass CX a-P3-1)
      const D = Main.perfD.sort((a, b) => a - b), keep = Math.max(1, D.length - Math.floor(D.length * 0.08)); let rs = 0; for (let i = 0; i < keep; i++) rs += D[i];
      const rob = rs / keep; Main.perfD = [];
      const avg = Main.perfAcc / Main.perfN, lim = Main.gfx && Main.gfx.fpsLimit;
      const target = 1 / Math.min(lim || 60, 60); // a 30 fps cap is not "slow"; a cap above the display's refresh is not a target (pass CT a-F2)
      Main.perfAcc = Main.perfN = Main.perfT = 0;
      const work = Main.workN ? Main.workAcc / Main.workN : 0; Main.workAcc = Main.workN = 0; // script time per frame
      if (Main.autoSkip) { Main.autoSkip = 0; return; } // the window after a resolution change holds its hitch: not judged (pass CV a-F3)
      // Slow frames are the game's load only if less work speeds them up. A cadence held by the display or the browser
      // (30 fps in Low Power Mode, a 40 Hz screen, an energy saver) does not change (pass CU a-P2-1). So before the
      // ladder runs, one probe: straight to the lowest resolution, judged a window later against the frames before it.
      // Faster by 8 %, or scripts filling half the frame: the load is the game's, and the ladder runs as it always did,
      // unjudged. Otherwise the resolution is put back and the ladder holds, probing again after 30 s, then 60, 120,
      // 240 and at most every 12 minutes. A probe changes the resolution only, never the feature tier, so it never rebuilds the
      // graphics context (pass CV a-F1, a-F2).
      const t = Main.autoTry; Main.autoTry = null;
      if (t) {
        if (rob <= t.avg * 0.92 || work > avg * 0.5) { Main.autoLoad = true; Main.autoBack = 0; }
        else {
          Render.autoScale = t.scale; Render.resize(); Main.autoSkip = 1;
          Main.autoBack = Math.min(24, (Main.autoBack || 0) ? Main.autoBack * 2 : 1);
          Main.autoHold = t.avg; Main.autoWait = 12 * Main.autoBack; Main.autoFast = 0;
          return;
        }
      }
      if (Main.autoHold) {
        // a hold ends early when frames get 15 % slower (more load) or reach the target
        // (slower for two windows running: one stutter does not end it. Pass CW a-P3-1)
        const slower = rob > Main.autoHold * 1.15; Main.autoSlow = slower ? (Main.autoSlow || 0) + 1 : 0;
        if (avg < target * 1.05) { Main.autoHold = 0; Main.autoBack = 0; } // at full speed again: the next slow spell starts from a short hold (pass CW a-P4-3)
        else if (Main.autoSlow >= 2 || --Main.autoWait <= 0) Main.autoHold = 0;
        else return;
        Main.autoSlow = 0; Main.autoPrev = 0;
      }
      if (avg > target * 1.24) { // (1.24: three refreshes a frame at 144 Hz are exactly 1.25. Pass CX a-P4-2)
        Main.autoFast = 0;
        if (!Main.autoLoad) {
          if (work > avg * 0.5) Main.autoLoad = true; // scripts alone fill the frame: no probe needed
          else if (Render.autoScale > 0.62) {
            // the probe is judged against the better of two slow windows in a row, so a stutter in one of them cannot
            // pass for load that the probe then seems to cure (pass CW a-P3-1)
            // (one window that is not slow may come between the two: load in bursts is still probed. Pass CX a-P4-1)
            const prev = Main.autoPrev; Main.autoPrev = rob; Main.autoGap = 0; if (!prev) return;
            Main.autoPrev = 0; Main.autoTry = { avg: Math.min(prev, rob), scale: Render.autoScale }; Render.autoScale = 0.6; Render.resize(); Main.autoSkip = 1; return;
          }
          else Main.autoLoad = true; // already at the lowest resolution: only features are left to drop
        }
        if (Render.autoScale > 0.62) {
          // the resolution that was just too much is remembered: the climb back stops short of it for a while, longer
          // each time, instead of crossing it every few seconds for good (pass CX a-P3-2)
          Main.autoCeil = Render.autoScale; Main.autoCeilN = Math.min(48, (Main.autoCeilN || 3) * 2); Main.autoCeilT = Main.autoCeilN;
          Render.autoScale = Math.max(0.6, Render.autoScale * 0.86); Render.resize();
        }
        else if (Main.autoTier < 3) { Main.autoTier++; Render.autoScale = 0.9; Main.autoCeil = 0; Main.applySettings(); } // resolution floor reached: drop features
      } else if (avg < target * 1.05) {
        if (Main.autoPrev && ++Main.autoGap > 1) Main.autoPrev = 0;
        if (Render.autoScale < 1) {
          const next = Math.min(1, Render.autoScale + 0.05), near = Main.autoCeil && next > Main.autoCeil - 0.045;
          if (near && Main.autoCeilT-- > 0) { /* wait below the resolution that was too much */ }
          else { if (near) Main.autoCeil = 0; Render.autoScale = next; Render.resize(); }
        }
        // plenty of headroom for a while: climb back one tier (never back to anti-aliasing: that recreates the context)
        else if (++Main.autoFast >= 6) {
          if (Main.autoTier > 1) { Main.autoTier--; Main.autoFast = 0; Render.autoScale = 0.85; Main.autoCeil = 0; Main.applySettings(); }
          else { Main.autoLoad = false; Main.autoCeilN = 0; } // back at full quality with room to spare: the next slow spell is probed afresh
        }
      } else { Main.autoFast = 0; if (Main.autoPrev && ++Main.autoGap > 1) Main.autoPrev = 0; }
    }
  },
  update(dt) {
    Main.time += dt;
    Main.frameN++;
    Input.pollPad(dt);
    const t = Main.theme;
    if (t && t.rainbow && t.rainbow.keys.length && Main.time - (Main.rainbowAt || 0) >= Math.max(0.05, dt * 2.5) && !(Main.state === 'paused' && (UI.current === 'pause' || UI.current === 'photo')) && !Replay.held()) { Main.rainbowAt = Main.time; Main.refreshColors(); } // every 50 ms at 60 fps and above, every third frame below that as before (passes CU a-P4-4, CV a-F6) // the pause screen freezes the frame (pass X), and photo mode with it; the studio opened from it keeps cycling (pass Y)
    const S = Save.data.settings;
    if (Replay.on) Replay.seek();
    const run = Main.run, held = Main.state === 'paused' || Replay.held(); // held: time stands still
    let st, view = { dt, time: Main.time, snap: Main._snap, dead: false, showDead: false };
    view.trackT = null; // set below for a run: the render clock of the track (pass AP)
    Main._snap = false;
    if (Main.state === 'menu' || !run) {
      // attract mode
      const D = Main.demo || (Main.startDemo(), Main.demo);
      st = D.st;
      // fixed steps from an accumulator, as in a run: the demo keeps its speed at any refresh rate, and above 240 Hz it no
      // longer stands still (Math.round of under half a step was 0: pass CO a-P4)
      D.acc = Math.min((D.acc || 0) + dt, 30 * SIM_DT); let steps = 0; while (D.acc >= SIM_DT) { D.acc -= SIM_DT; steps++; }
      Track.ensure(st.s + (Main.gfx.dist || 160) + 20 + Render.midAhead()); // rows ahead before the first steps (pass CR a-F2)
      // the menu demo rides the rooftop routes (and jumps where they need it) to show them off
      for (let i = 0; i < steps; i++) { if (Bot.wantJump(st, D.P)) Physics.requestJump(st); Physics.step(st, Bot.steer(st, D.P, true), SIM_DT, D.P, { lethal: false }, Main.ev); Main.ev.length = 0; }
      if (!st.alive) Physics.recover(st);
      Track.ensure(st.s + (Main.gfx.dist || 160) + 20 + Render.midAhead()); Track.trim(Math.min(st.s - 30, st.lastSafe.s - 2 * ROW));
      Sound.update(0, false, false);
    } else {
      st = run.st;
      if (Main.state === 'countdown') {
        if (Main.cdStill) { view.followDt = 0; view.still = true; } // (after a pause or a revive the camera stays as far behind as the sphere will have it at Go: it ran up to it and fell back again; and the trail stays as it was: it shrank to nothing)
        Main.cdT += dt;
        if (Main.cdT >= 0.45) { Main.cdT = 0; Main.cdN--; if (Main.cdN > 0) { UI.show('countdown', { n: Main.cdN }); Sound.play('count'); } else { Main.state = 'playing'; Main.cdStill = false; UI.show(null); UI.pop('Go!', true); Sound.play('go'); } }
      } else if (Main.state === 'playing') {
        const scale = Main.debug && Main.dbg.slow && !run.competitive ? 0.35 : 1;
        // developer tools switched on mid-run (unranked modes only) mark the run so it never counts
        if (!run.competitive && Main.debug && (Main.dbg.slow || Main.dbg.invincible || Main.dbg.autopilot)) run.debugUsed = true;
        // digital steering (keys / touch) ramps in over ~0.1 s so a quick tap at high speed is a nudge, not a lunge;
        // releasing and reversing stay fast. Analogue sticks pass through unchanged.
        if (!Input.cfg.invert) run.mirrored = false; // Mirror World needs inverted steering for the whole run
        const raw = Input.steer(), cur = run.steerS || 0;
        const fast = Math.abs(raw) < Math.abs(cur) || raw * cur < 0 || Input.pad.steer !== 0;
        const rate = (fast ? 1 / 0.035 : 1 / 0.1) * dt * scale; // game time, so slow motion ramps the same (pass AX)
        run.steerS = Input.pad.steer !== 0 ? raw : cur + clamp(raw - cur, -rate, rate);
        const steer = run.steerS;
        // absolute touch steering: the target under the steering finger (keys and gamepad override it while held)
        // touchAim() runs every frame (it also hands steering to a resting second finger), even while a key is held, so a
        // hybrid device's take-over is not held back until the keys are released (pass CN a-P4)
        const tAim = Input.touchAim(), aim = raw === 0 && Input.pad.steer === 0 ? tAim : null;
        // Mirror World: the target is mirrored before it is kept on the track (pass BJ)
        // the touch camera is switched on before the first touch is mapped, so that touch maps through it (pass BL)
        if (aim != null && !(Main.autopilot || (Main.debug && Main.dbg.autopilot && !run.competitive))) Render.touchCam = true;
        const xt = aim == null ? null : Render.touchTarget(st, aim, Input.cfg.invert);
        // the camera follows the sphere only partly sideways while touch steers (Render.camKT), so the sphere can sit under
        // the finger; keys, arrows or a gamepad bring back the full follow camera (pass BI)
        const opts = { lethal: run.lethal, invincible: run.invincible || (Main.debug && Main.dbg.invincible && !run.competitive), sens: S.controls.sensitivity };
        // Main.autopilot is a test hook; the debug toggle is unavailable in competitive runs
        const auto = Main.autopilot || (Main.debug && Main.dbg.autopilot && !run.competitive);
        if (aim == null && (raw !== 0 || Input.pad.steer !== 0)) Render.touchCam = false;
        if (st.grounded) Input.touchLanded(); else Input.touchAirborne(); // a swipe's fast fall ends when the sphere lands
        st.drop = !auto && Input.drop();
        // Zen and Custom can be survived with no input (Zen catches falls; Custom can have no obstacles or gaps): after
        // ZEN_IDLE seconds with no steering, jump or drop they pause themselves, so an unattended tab does not pile up
        // lifetime distance/time, statistics or achievements (passes R, AK). See Main.zenActivity. A finger counts by its own
        // screen position, not the target it maps to (which drifts with the track), so a still finger is idle too (pass BK)
        if (Main.zenActivity(run, aim != null ? clamp(aim / Math.max(1, innerWidth) * 2 - 1, -1, 1) : raw, st.drop) || auto) run.lastInput = run.time;
        if (Main.IDLE_MODES.includes(run.mode) && run.time - (run.lastInput || 0) > Main.ZEN_IDLE) { run.lastInput = run.time; Main.pause(); UI.toast(MODES[run.mode].name + ' paused: no input for ' + Main.ZEN_IDLE + ' s.'); return; }
        Main.acc += dt * scale; // after the idle check, so a paused frame's time is never simulated later (pass AL)
        // Time Trial: never simulate past the time limit, so no distance or crash after the clock runs out counts,
        // whatever the frame rate (pass AE)
        const left = run.timeLimit ? run.timeLimit - st.t : Infinity;
        let n = 0, used = 0;
        while (Main.acc >= SIM_DT && n++ < 40 && used + SIM_DT <= left + 1e-9) {
          used += SIM_DT;
          const s0 = st.s, roofBot = auto && Main.autopilot === 'roof'; // test hook: ride rooftop routes
          if (roofBot && Bot.wantJump(st, run.P)) { Physics.requestJump(st); if (run.rec) run.rec.jump = true; }
          let sv = auto ? Bot.steer(st, run.P, roofBot) : xt != null ? Physics.aimSteer(st, run.P, xt, Input.cfg.touchSens, opts.sens) : steer;
          if (!Number.isFinite(sv)) { sv = 0; run.steerS = 0; } // every mode, not only recorded ones: a NaN steer broke a Zen run for good (pass CS a-F1)
          if (run.rec) sv = Main.record(run, sv, opts); // a ranked run: the physics gets exactly what is recorded
          Main.ev.length = 0; Main.fxq.length = 0; // nothing left over from a step an exception cut short (pass BH)
          const air0 = run.airTime; // grows on any landing in this step, even one the sphere leaves again before it ends
          RunSim.step(run, sv, opts, Main.ev, Main.fxq); // scoring: shared with the leaderboard verifier
          Main.acc -= SIM_DT;
          for (const it of Main.fxq) Main.present(run, it);
          Main.fxq.length = 0;
          if (st.alive) { Ghost.sample(run, st); Main.trace(run, st); } // every step: s, x and h of a sample all belong to its own time (pass AX)
          if (!st.alive) break;
          // a swipe's fast fall ends on the step the sphere lands, not at the next frame: landing and rolling off an edge
          // within one frame carried it into the next flight (pass CL a-P3), and so did landing and leaving within one
          // step (a ramp lip, a stair edge; pass CM a-P3); a held key or button keeps it
          if ((st.grounded || run.airTime !== air0) && st.drop) { Input.touchLanded(); st.drop = !auto && Input.drop(); }
        }
        // the run clock is the physics clock: a crash stops it on the step it happened, and a Time Trial ends on the
        // same step at any frame rate (the frame clock ran ahead by the unsimulated remainder; pass AU)
        // rounded to a microsecond: summed 1/120 steps drift just below exact tenths (19.9999999999995 shown as 19.9; pass AV)
        view.followDt = used; // advance the chase camera only as far as the ball advanced
        RunSim.clock(run);
        if (!st.alive) Ghost.end(run, st); // the ghost ends where the run ended, not at its last 0.1 s sample (pass AX)
        if (st.alive && Main.state === 'playing' && run.timeLimit && run.timeLimit - st.t < SIM_DT - 1e-9) { run.time = run.timeLimit; Main.acc = 0; Main.endRun('time'); UI.byItself(); } // a crash in the last frame stays a crash
        if (run.checkpoints && st.s > run.nextCp && st.grounded) {
          const r = Track.rowAt(st.s);
          if (r && st.x >= r.safe0 - 0.2 && st.x <= r.safe1 + 0.2) { run.cps.push({ s: st.s, x: (r.safe0 + r.safe1) / 2, h: st.h, vs: st.vs, t: run.time }); run.nextCp = st.s + 300; UI.pop('Checkpoint saved'); }
        }
        // keep enough track behind for checkpoints in practice
        // further still while mid-ground towers are drawn: each is checked against the track this far beyond it before it is
        // shown (pass CB a-P3-1). Course generation does not depend on how far ahead it runs (replay goldens)
        Track.ensure(st.s + Math.max(Main.gfx.dist, Render.viewDist(st.vs)) + 40 + Render.midAhead());
        // keep the track behind checkpoints (practice) and behind the recovery point (non-lethal / invincible runs)
        let keep = st.s - Render.BEHIND; // (photo mode looks back: with 30 m the course ended in mid-air close behind the sphere, review of 2.2.0, 7)
        if (run.checkpoints) keep = Math.min(keep, run.cps[run.cps.length - 1].s - 20);
        // (and of every run that can be revived: the revive goes back to the last safe spot as the verifier's replay does, pass 2.1)
        if (!run.lethal || run.invincible || run.reviveMax || (Main.debug && Main.dbg.invincible)) keep = Math.min(keep, st.lastSafe.s - 2 * ROW);
        Track.trim(keep);
      } else if (Main.state === 'dying') {
        if (Main.crashing(st, dt, view)) { if (!Main.offerRevive(run)) Main.endRun(st.cause); UI.byItself(); }
      } else if (Main.state === 'replay') { Replay.tick(dt, view);
      } else if (Main.state === 'over' || Main.state === 'paused' || Main.state === 'revive') {
        if (Main.state === 'over' || Main.state === 'revive') Main.afterRun(st, dt);
        view.dead = !st.alive; view.hideBall = !st.alive && st.cause !== 'fall'; view.showDead = st.cause === 'fall';
        if (Main.state === 'paused') {
          view.dt = 0;
          if (UI.current !== 'pause') { view[UI.current === 'photo' ? 'camDt' : 'fxDt'] = dt; Main._camAway = true; } // Customise / Settings: the camera may move (photo mode: only the camera; the sparks of a landing stay as they are)
          else if (Main._camAway) { Render.restoreCam(st); Main._camAway = false; Render.dirty = true; } // back on the pause screen: the paused picture again (pass AJ)
        }
      }
      Sound.update(st.vs, st.grounded && st.alive, Main.state === 'playing' || Replay.moving(), run, held);
      Render.ghost = Main.ghostPos(); // this frame's ghost, before the HUD measures the gap to it (pass AU)
      UI.updateHud(run, Main.fps);
    }
    if (Main.debug) Main.dbgFrame(st);
    Render.still = held && ['pause', 'photo', 'replay'].includes(UI.current); // the frozen pause picture: no motion-blur blend (pass AK)
    Render.camMode = UI.current === 'photo' || (Replay.on && Replay.on.cam) ? 'photo' : UI.current === 'studio' && UI.studioCam ? 'showcase' : 'follow'; // (from the main menu "Chase view" changed only its own words, up to 2.3.0)
    Render.streakOK = (Main.state === 'playing' || Replay.moving()) && !!Main.run && st === Main.run.st;
    Render.biomesOn = Main.biomes !== false && UI.current !== 'studio'; // the studio previews the theme exactly
    Render.routeOn = UI.current !== 'studio'; // ... and without the developer route view (pass AS)
    // paused: the picture is frozen, so stop redrawing once it is on screen (saves battery / heat);
    // anything that changes the picture (resize, theme, graphics, cosmetics) marks Render.dirty
    // (photo mode: once the camera has come to rest)
    const rest = UI.current === 'pause' || (UI.current === 'replay' && !Replay.on.cam) ? Main.pauseDrawn >= 2 : (UI.current === 'photo' || UI.current === 'replay') && Render.camMode === 'photo' && Render.photo.left < 0.003;
    if (held && rest && !Render.dirty) { if (Main.wantShot) { Main.wantShot = false; Main.takeScreenshot(); } return; }
    Main.pauseDrawn = held ? (Main.pauseDrawn || 0) + 1 : 0; Render.dirty = false;
    // ghost of the best run on this seed (Ghost in modes.js)
    Render.ghost = Main.ghostPos();
    if (Main.run && st === Main.run.st) view.trackT = st.t + (Main.state === 'dying' || Main.state === 'over' || Main.state === 'revive' || (Replay.on && !st.alive) ? (Main.deadClock || 0) : 0);
    Render.frame(st, view);
    if (Main._camSave && Main.state === 'paused') { Main._camSave = false; Render.saveCam(st); } // the camera as the paused picture shows it (pass AL)
    // announce a new biome once it dominates the view
    if (Main.run && Main.state === 'playing' && Render.biome != null) {
      const run = Main.run;
      if (Render.biomesOn) run.biomeMask = (run.biomeMask || 0) | (1 << Render.biome);
      if (run.biome == null) run.biome = Render.biome;
      else if (Render.biome !== run.biome) { run.biome = Render.biome; run.biomes = (run.biomes || 1) + 1; if (Render.biomesOn) UI.pop(Biomes.name(Render.biome)); }
    }
    if (Main.wantShot) { Main.wantShot = false; Main.takeScreenshot(); }
  },
  // run: of the results, the run a moment before its end. (The picture behind the results showed the empty space after a fall, up to 2.3.0)
  takeScreenshot(run) {
    let url = null; if (run) { const pr = Render.renderer.getPixelRatio(), k = Math.max(pr, Math.min(3, Math.sqrt(3.2e6 / Math.max(1, Render.W * Render.H)))), cv = Render.moment(run, Math.round(Render.W * k), Math.round(Render.H * k), true); try { if (cv) url = cv.toDataURL('image/png'); } catch (e) { url = null; } }
    if (!url) url = Render.screenshot(true);
    if (!url || !url.startsWith('data:image/png;base64,')) { UI.toast('Screenshot failed'); return; }
    UI.give(`prism-descent-${localDateKey()}-${Date.now() % 100000}.png`, url, '', (how) => {
      if (how === 'blocked') { UI.toast('Your browser blocked the download'); return; }
      Progress.stat('screenshots'); if (how === 'loaded') UI.toast('Screenshot download requested');
    });
  },
  // where the ghost of the best run on this seed is now (on the physics clock), or null when none is shown
  ghostPos() {
    const R0 = Main.run;
    // hidden once the run has crashed: the world moves on during the death animation and the ghost would stand still (pass AY)
    if (!(R0 && R0.ghost && R0.st.alive && (R0.race || Save.data.settings.gfx.ghost !== false) && ['countdown', 'playing', 'paused'].includes(Main.state))) return null;
    const gp = Main._gp || (Main._gp = [0, 0, 0]);
    // a record longer than the recording cap (10 min) went on past its last sample: hide it rather than park it (pass AW)
    if (!Ghost.at(R0.ghost, R0.st.t, gp) && (R0.ghost.cut || R0.ghost.n >= Ghost.MAX_SAMPLES)) return null; // (cut: a challenge of a run too long for a link)
    return gp;
  },
  // ------------------------------------------------------------ developer tools
  toggleDebug() {
    if (!Render.ok) return; // no 3D graphics: nothing for the tools to work on (pass AS)
    // a live ranked run hides the tools without switching them off: the key only explains why (pass AR)
    if (Main.run && Main.run.competitive && !Main.run.over) { UI.toast('Developer tools are disabled during competitive modes.'); return; }
    if (Main.debug && !UI.dbgEl) { UI.debugPanel(true); return; } // on but hidden (after a ranked run ends): show it, not a silent switch-off
    Main.debug = !Main.debug;
    UI.debugPanel(Main.debug);
    if (!Main.debug) { Render.T.corr.visible = false; Main.dbg.corridor = false; Main.dbg.slow = false; Main.dbg.invincible = false; Main.dbg.autopilot = false; }
  },
  dbgFrame(st) {
    if (!UI.dbgEl || Main.frameN % 6) return;
    const r = Track.rowAt(st.s), R = Render.stats;
    UI.dbgEl.querySelector('.dbg-info').textContent = [
      `FPS ${Main.fps.toFixed(0)}  frame ${(1000 / Math.max(1, Main.fps)).toFixed(1)} ms`,
      `draw calls ${R.calls}  tris ${R.tris}`, `objects ${R.objects}  rows ${Track.rows.length}`,
      `pos s=${st.s.toFixed(1)} x=${st.x.toFixed(2)} h=${st.h.toFixed(2)}`,
      `vel v=${st.vs.toFixed(1)} vx=${st.vx.toFixed(1)} vh=${st.vh.toFixed(1)}`,
      `seed ${Track.seed}`, `segment ${r ? r.seg : '-'}  difficulty ${(Track.G ? Track.G.d : 0).toFixed(2)}`,
      `corridor ${r ? r.safe0.toFixed(2) + '…' + r.safe1.toFixed(2) : '-'}`, `scale ${Render.autoScale.toFixed(2)}  errors ${Log.errors.length}`,
    ].join('\n');
  },
};

// ---------------------------------------------------------------- a run once more (2.3.0)
// The results of a recorded run (RunRec: every mode with an online board) offer it. A second run on the same course gets the
// recorded inputs step by step, as the leaderboard's verifier does (RunRec.play), here with picture and sound. The player can
// stop it, go to any place of it, and turn the camera as in photo mode. That second run is `over` from the start and has no
// recording: it is never booked, parked, revived for shards or sent. The finished run is left alone; its course is set aside
// meanwhile and is back when the replay is closed.
const Replay = {
  on: null, SPEEDS: [1, 2, 4, 0.5],
  can(run) { const R = run && run.over && run.rec; return !!R && !R.full && R.inputs.length > 40; }, // (a third of a second at least)
  held() { const W = Replay.on; return !!W && (W.still || W.drag); }, // time stands still
  moving() { const W = Replay.on; return !!W && !W.still && !W.drag && !W.end && W.run.st.alive; },
  open(run, sum) {
    if (!Replay.can(run) || Main.graphicsLost()) return;
    let n = 0; for (const e of run.rec.inputs) if (e[0] !== '*' && e !== '!') n++; // (settings and revives are no steps)
    Render.saveCam(run.st);
    Replay.on = { of: run, sum, I: run.rec.inputs, n, track: Object.assign({}, Track), dead: Main.deadClock, touchCam: Render.touchCam, camK: Render.camK, speed: 1, still: false, drag: false, cam: false, chase: null, anew: false, to: null, at: 0, cost: 0, wake: false, lock: null, ui: null };
    Main.state = 'replay'; Replay.start(); UI.hud(true); UI.show('replay'); Replay.awake();
  },
  // nobody touches the phone while a replay plays: its screen must not go dark (a browser that does not know this, or does not
  // allow it here: as before). Held, or at its end, it may: asked for once each time it plays
  awake() {
    const W = Replay.on, on = !!W && !W.still && !W.end && !document.hidden; if (!W || W.wake === on) return; W.wake = on;
    if (App.awake(on)) return;
    if (!on) { if (W.lock) W.lock.release().catch(() => {}); W.lock = null; return; } if (!navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((l) => {
      if (Replay.on === W && W.wake && !W.lock) { W.lock = l; l.addEventListener('release', () => { if (W.lock === l) W.lock = null; }); } else return l.release();
    }).catch(() => { /* not allowed here */ });
  },
  close() {
    const W = Replay.on, gen = Track.gen; if (!W) return;
    Replay.leave(); Object.assign(Track, W.track); Track.gen = gen + 1;
    Main.run = W.of; Main.state = 'over'; Replay.fresh(); Main._snap = false; Main.deadClock = W.dead;
    Render.restoreCam(W.of.st); Render.touchCam = W.touchCam; Render.camK = W.camK;
    UI.hud(false); UI.show('results', { run: W.of, sum: W.sum });
  },
  leave() { const W = Replay.on; Replay.on = null; if (W && W.wake) App.awake(false); if (W && W.lock) W.lock.release().catch(() => {}); },
  // the camera: the player's (photo mode's), from where the picture is taken at that moment, and the one of the run again
  turn() { const W = Replay.on; if (W.cam) return; if (Main._snap) { Main._snap = false; Render.chase(W.run.st, 0, true); } /* (before its first picture) */ W.cam = true; W.chase = { pos: Render.camPos.slice(), look: Render.camLook.slice(), fadeA: Render.fadeA, snap: false }; Render.photoStart(W.run.st); },
  behind() { const W = Replay.on; W.cam = false; Replay.runCam(); W.chase = null; Main.pauseDrawn = 0; Render.dirty = true; },
  runCam() { const A = Replay.on.chase; if (A) { Render.camPos.set(A.pos); Render.camLook.set(A.look); Render.fadeA = A.fadeA; } else Main._snap = true; },
  toggle() { const W = Replay.on; if (W.end) { W.to = 0; W.still = false; } else W.still = !W.still; W.ui(); }, // Play, Pause or Again
  start() { // at its first step
    const W = Replay.on, o = W.of, run = createRun(o.mode, Save.data.settings, o.dailyKey || o.weekKey ? null : o.seed, { unranked: o.unranked, day: o.dailyKey, week: o.weekKey });
    Object.assign(run, { over: true, rec: null, timeLimit: o.timeLimit, key: o.key });
    Object.assign(W, { run, i: 0, k: 0, end: false, opts: { lethal: run.lethal, invincible: false, sens: 1 } });
    Main.run = run; Replay.fresh();
  },
  // after a jump to another place: nothing of the one before is left in the picture
  fresh(trail) { Render.resetView(); if (!trail) Render.resetTrail(); Render.clearParticles(); UI.clearPops(); Render.touchCam = false; Render.camK = 1; Render.dirty = true; Main._snap = true; Main.acc = Main.deadT = Main.deadClock = Main.pauseDrawn = 0; },
  // one recorded step, after the settings and the revive before it; false when there is none
  step(quiet) {
    const W = Replay.on, run = W.run, st = run.st; let e;
    for (; (e = W.I[W.i]) !== undefined; W.i++) {
      if (e[0] === '*') { const f = e.charCodeAt(2) - 0x30; W.opts.sens = (e.charCodeAt(1) - 0x30) / 20; if (!run.P.forceNoJump) run.P.jump = !!(f & 1); run.P.fastFall = !!(f & 2); }
      else if (e === '!') { RunSim.revive(run); Render.resetTrail(); W.anew = true; }
      else break;
    }
    if (e === undefined || !st.alive) return false;
    const n = e.charCodeAt(0) - 0x30, f = Math.floor(n / 41); W.i++; W.k++;
    if (f & 1) Physics.requestJump(st); st.drop = !!(f & 2);
    Main.ev.length = Main.fxq.length = 0;
    RunSim.step(run, ((n % 41) - 20) / 20, W.opts, Main.ev, Main.fxq); RunSim.clock(run); // (here, as the leaderboard does: a sphere that falls goes on, its distance and score do not)
    if (!quiet) for (const it of Main.fxq) Main.present(run, it);
    else if (!st.alive && st.cause !== 'fall' && st.hitObs) st.hitObs.broken = true; // (as Main.die does)
    Main.fxq.length = 0;
    return true;
  },
  // the slider has been moved: once a frame, to where it is now. Going back means from the start; where that takes long (a
  // run of many minutes) it waits until the finger rests
  seek() {
    const W = Replay.on; if (W.to == null) return;
    const t0 = performance.now(), k = clamp(Math.round(W.to), 0, W.n); if (W.drag && k < W.k && W.cost * k / W.n > 60 && t0 - W.at < 180) return;
    const back = k < W.k, from = back ? 0 : W.k; W.to = null;
    if (back) Replay.start();
    // quietly, but the trail of the last second is laid, and the camera goes the way of the last two: a sphere that is held there
    // would have no trail, and the camera would stand as near as behind one that rests
    const lay = k - 96, way = k - 240, B = new Float64Array(9), p = [0, 0, 0]; if (W.k < lay) Render.resetTrail();
    let due = 0, snap = back || Main._snap || W.k < way; if (!snap && W.cam) Replay.runCam();
    while (W.k < k && Replay.step(true)) {
      const st = W.run.st; Track.ensure(st.s + 200); Track.trim(Math.min(st.s - Render.BEHIND, st.lastSafe.s - 2 * ROW));
      if (W.k > lay && W.k % 2 === 0 && st.alive) { Track.world(st.s, st.x, st.h + PHYS.R, p, B); Render._updTrail(st, p[0], p[1], p[2], B[3], B[4], B[5], 2 * SIM_DT, true); }
      if (W.anew) { W.anew = false; snap = 'ride'; due = 1; } if (W.k > way && (++due === 2 || W.k === k || !st.alive)) { Render.chase(st, due * SIM_DT, snap); snap = false; due = 0; } // (two steps are a picture)
    }
    if (snap) Render.chase(W.run.st, 0, true);
    if (W.cam) W.chase = { pos: Render.camPos.slice(), look: Render.camLook.slice(), fadeA: Render.fadeA, snap: false };
    if (k - from > 600) W.cost = (performance.now() - t0) * W.n / (k - from); // ms for the whole run
    W.end = W.k >= W.n; Replay.fresh(true); Main._snap = W.cam; Render.drawDist = Render.viewDist(W.run.st.vs);
  },
  tick(dt, view) {
    const W = Replay.on, run = W.run, st = run.st, held = Replay.held(); view.dt = held ? 0 : dt * W.speed; if (W.cam) { view.camDt = dt; view.chase = W.chase; } // the camera turns at its own pace, also while time stands still
    if (held) { /* nothing moves */ } else if (W.end) Main.afterRun(st, view.dt);
    else if (!st.alive) {
      if (Main.crashing(st, view.dt, view)) {
        if (W.I[W.i] === '!') { Replay.step(); Replay.fresh(); Main._snap = W.anew = false; view.snap = 'ride'; if (W.chase) W.chase.snap = 'ride'; view.dead = view.hideBall = view.showDead = false; UI.pop('Revived', true); Sound.play('recover'); }
        else W.end = true;
      }
    } else {
      let used = 0; Main.acc += view.dt;
      while (Main.acc >= SIM_DT && st.alive) { Main.acc -= SIM_DT; if (!Replay.step()) { W.end = true; break; } used += SIM_DT; }
      view.followDt = used; // the camera goes as far as the sphere did
    }
    if (!st.alive && (held || W.end)) { view.dead = !view.snap; view.showDead = st.cause === 'fall'; view.hideBall = !view.showDead; } // (snap: behind the place of the crash)
    Track.ensure(st.s + Math.max(Main.gfx.dist, Render.viewDist(st.vs)) + 40 + Render.midAhead()); Track.trim(Math.min(st.s - Render.BEHIND, st.lastSafe.s - 2 * ROW));
    Replay.awake(); if (W.ui) W.ui();
  },
};

window.addEventListener('DOMContentLoaded', () => { try { Main.boot(); } catch (e) { Log.err(e, 'boot'); try { UI.show('error', { msg: String(e && e.stack || e) }); } catch (x) { document.body.textContent = 'Prism Descent failed to start: ' + e; } } });
if (document.readyState !== 'loading') setTimeout(() => { if (!Main.booted) { try { Main.boot(); } catch (e) { Log.err(e, 'boot'); } } }, 0);
