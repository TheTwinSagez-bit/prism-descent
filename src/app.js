'use strict';
// ---------- the Android app (2.4.0) ----------
// android/ holds a small app that shows this very page in a window of its own, so a new version of the game is in it as soon as
// it is published. In a browser on Android the last card of the menu offers it, with the steps to install it (App.offer). Inside
// the app (App.inside) this file puts what the app lends to the page (window.PrismApp, android/README.md) in the place of what a
// browser would do: the phone's share sheet, saving a file, the Back gesture, a screen that stays on.
const App = {
  // the file on offer, and what it is (tests/deploy.js compares them with the file). BRIDGE is the number of that app: a lower one is offered the new file
  FILE: 'app/PrismDescent.apk', ID: 'io.github.thetwinsagez_bit.prismdescent', BRIDGE: 1, SIZE: '0.5 MB',
  // the number of the app that shows this page, 0 in a browser
  inside: (() => { const m = /\bPrismDescentApp\/(\d+)/.exec(navigator.userAgent || ''); return m && window.PrismApp ? +m[1] : 0; })(),
  // one call to the app. That it cannot do something, or does not know it, is no reason for the game to stop
  ask(name, ...args) { try { return PrismApp[name](...args); } catch (e) { return ''; } },

  // an Android phone or tablet with a touchscreen. A tablet's Chrome calls itself a Linux computer. (Not a headset, nor a Chromebook:
  // that one runs Android apps, but does not install a file)
  android() {
    const ua = navigator.userAgent || ''; if (!(navigator.maxTouchPoints > 0) || /OculusBrowser|Quest|Pico|CrOS|Windows/.test(ua)) return false;
    return /Android/.test(ua) || (/X11; Linux/.test(ua) && !!window.matchMedia && matchMedia('(pointer: coarse)').matches); // (a finger is its first pointer: a tablet has a pen or a keyboard with it at times, and a computer with a touchscreen has a mouse)
  },
  // on the game's own page only: not in the one-file copy, and not in another site's frame. Inside the app: when there is a newer one
  offer() {
    if (App.inside) return App.inside < App.BRIDGE;
    let top = true; try { top = window.top === window; } catch (e) { top = false; }
    return App.android() && top && !window.PD_STANDALONE && /^https?:$/.test(location.protocol);
  },
  card() {
    return el('div', { class: 'card panel app-card' }, el('h4', { text: 'Android app' }), el('span', { class: 'small', text: App.inside ? 'There is a newer version of this app.' : 'The game as an app: whole screen, and it starts without a connection, too.' }),
      el('button', { class: 'btn sm', id: 'menu-app', onclick: () => UI.show('android') }, App.inside ? 'Update the app' : 'Get the app'));
  },
  // what somebody has reached, in one line
  sum(D) {
    const best = Math.max(0, ...Object.entries(D.records).filter(([k]) => !/^(practice|custom|zen|u-)/.test(k)).map(([, r]) => r.best || 0));
    return UI.pieces('Level ' + Modes.level(D.progress.xp), ...(best ? ['best ' + fmtNum(best)] : []), fmtNum(D.wallet.shards) + (D.wallet.shards === 1 ? ' shard' : ' shards'));
  },

  // ---- from the browser into the app: the progress as a link that only the app opens ----
  async pack(text) {
    const raw = new TextEncoder().encode(text);
    try { return 'z' + b64uEncode(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())); } catch (e) { return 'j' + b64uEncode(raw); }
  },
  async unpack(d) {
    const raw = b64uDecode(d.slice(1)); if (d[0] === 'j') return new TextDecoder().decode(raw); if (d[0] !== 'z') throw new Error('unknown');
    const from = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await from.read(); if (done) break; n += value.length; if (n > 8e6) { from.cancel(); throw new Error('too large'); } parts.push(value); }
    return new Blob(parts).text();
  },
  // Android passes on links up to a size: a save that is larger goes without the ghosts of the best runs. '' when that does not help
  async link() {
    const back = encodeURIComponent(pageUrl() + '?android=missing'), text = Save.exportText();
    const make = async (t) => `intent://bring?d=${await App.pack(t)}#Intent;scheme=prismdescent;package=${App.ID};S.browser_fallback_url=${back};end`;
    let l = await make(text); if (l.length > 180000) { const o = JSON.parse(text); o.save.ghosts = {}; l = await make(JSON.stringify(o)); }
    return l.length > 180000 ? '' : l;
  },

  // ---- inside the app ----
  // before the save is read
  start() {
    if (!App.inside) return;
    App.restore(); const write = Save.write, valid = Save.validate; Save.write = () => { const ok = write(); App.keep(ok); return ok; };
    Save.validate = (o) => { const d = valid(o); if (o && o.v > d.v) d.v = o.v; App.carry(d, o, DEFAULT_SAVE); return d; };
    downloadText = (name, text, type = 'application/json') => App.save(name, type, btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join('')));
    downloadDataURL = (name, url) => App.save(name, 'image/png', url.slice(url.indexOf(',') + 1));
    window.PrismBack = () => Main.goBack(); window.PrismIncoming = () => { App.receive(); };
    Ads.provider = null; Ads.use = () => {}; // no frame of another site in here, also when there are ads some day: it would see PrismApp, too
  },
  // A web view stores the page's data some seconds late, and an app can be swiped away before that. So the app keeps a copy of the
  // save, at once, which is also part of the player's own Android backup: on a new phone the page's storage is empty, and the copy
  // is there. Both count the writes, and the one that is further on is used; the page's own counts only what it could write
  n: 0,
  keep(ok) { const raw = Store.mem[SAVE_KEY]; if (!raw) return; App.n++; if (ok) Store.set(SAVE_KEY + '-n', App.n); App.ask('keep', 'save', App.n + ' ' + raw); },
  restore() {
    const k = String(App.ask('kept', 'save') || ''), i = k.indexOf(' '), n = +k.slice(0, i) || 0, have = +Store.get(SAVE_KEY + '-n', 0) || 0; App.n = Math.max(n, have);
    let whole = true; try { const raw = Store.raw(SAVE_KEY), o = raw == null || JSON.parse(raw); whole = !!o && (o === true || typeof o === 'object'); } catch (e) { whole = false; }
    // (no room in the page's storage: this time from memory, and the app keeps what comes)
    if (n > have || !whole) try { const o = JSON.parse(k.slice(i + 1)); if (o && typeof o === 'object') { if (Store.set(SAVE_KEY, o)) Store.set(SAVE_KEY + '-n', n); else Store.ok = false; } } catch (e) { /* a copy that cannot be read: the page's own */ }
  },
  // The copy of this page inside the app is as old as the app, and it can meet a save that a later version has written: on a new phone, at
  // a first start without a connection. What it does not know in there it leaves in, where a browser's page drops it
  carry(to, from, known) {
    const is = (x) => !!x && typeof x === 'object' && !Array.isArray(x); if (!is(to) || !is(from) || known === DEFAULT_KEYS) return; // (the keys are gone through one by one: an action that is not known has none)
    for (const k of Object.keys(from)) if (!(k in known)) { if (!(k in to)) to[k] = from[k]; } else if (is(known[k]) && Object.keys(known[k]).length) App.carry(to[k], from[k], known[k]);
  },
  // the save has been read, and the window is there
  ready() {
    if (!App.inside) return;
    const t = Math.round((App.ask('textSize') || 1) * 20) / 20; if (Save.status === 'new' && t > 1) { Save.data.settings.access.textSize = Math.min(1.5, t); } // (the phone's own text size, once)
    App.ask('ready');
  },
  // a file for the player to keep. The app says where it is; true when it is there
  save(name, type, data) {
    const at = App.ask('save', name, type, data);
    if (at && at !== 'ask') UI.toast('Saved in ' + (at === 'Download' ? 'Downloads' : at.replace('/', ' › '))); // (before Android 10 the phone asks for a place itself)
    return !!at;
  },
  // a picture (UI.give): with a text it goes to somebody, on its own it goes to the player's photos
  give(name, url, text, done) {
    const data = url.slice(url.indexOf(',') + 1); done((text ? App.ask('share', name, 'image/png', data, text) : App.save(name, 'image/png', data)) ? 'sent' : 'blocked');
  },
  // a text, or a link, by the phone's own sheet: a web view has none for a page (navigator.share). False in a browser
  text(t) { return !!App.inside && App.ask('share', '', '', '', t) === true; },
  // during a run the edges of the screen belong to the finger that steers, not to the phone's Back gesture; and where a finger turns the camera
  playing: false,
  tick() { if (App.inside && App.playing !== (Main.playing() || UI.current === 'photo' || UI.current === 'replay')) App.ask('play', App.playing = !App.playing); },
  // the screen stays on though nobody touches it. False in a browser, which has a way of its own
  awake(on) { if (App.inside) App.ask('awake', on); return !!App.inside; },
  // a question that comes by itself takes no tap in its first moment: the finger was busy with something else
  asks(...a) { const q = UI.confirm(...a); UI.byItself(); return q; },
  // what another app has handed over: the progress made in the browser, or a link to the game
  async receive() {
    if (!App.inside) return; if (Main.playing() || Main.state === 'dying' || Main.state === 'boot') { setTimeout(App.receive, 500); return; }
    const s = App.ask('incoming'); if (!s) return;
    if (/^https?:/.test(s)) { if (['menu', 'over', 'replay'].includes(Main.state) || await App.asks('Open the link? The run that waits here ends.', 'Open it')) { Save.flush(); location.href = s; } return; }
    const m = /^prismdescent:\/\/bring\/?\?d=([\w-]+)$/.exec(s); if (!m) return;
    let text, D; try { text = await App.unpack(m[1]); const o = JSON.parse(text); if (o.format !== 'prism-descent-save' || !o.save || typeof o.save !== 'object' || Array.isArray(o.save)) throw new Error('not a save'); D = Save.validate(o.save); } catch (e) { UI.toast('What the browser handed over could not be read. Please try once more.', 'Progress not taken over'); Sound.play('error'); return; }
    if (!(await App.asks(`Take over the progress from your browser? ${App.sum(D)}. It replaces everything in this app, settings and themes, too: ${App.sum(Save.data)}.${['menu', 'over', 'replay'].includes(Main.state) ? '' : ' The run that waits here ends.'}`, 'Take it over', App.sum(Save.data) !== App.sum(Save.validate({}))))) return;
    const t = Save.data.settings.access.textSize; Main.takeSave(text); // (the phone's own large letters stay, where the browser's save has none)
    if (t > 1 && Save.data.settings.access.textSize === 1) { Save.data.settings.access.textSize = t; Save.write(); Main.applySettings(); }
    UI.show('menu'); UI.toast('Your progress from the browser is here.'); Sound.play('achieve');
  },
};

// the page with the steps
SCREENS.android = (o = {}) => {
  const ua = navigator.userAgent || '', D = Save.data, up = !!App.inside, step = (title, ...text) => el('li', null, el('b', { text: title }), el('span', null, ...text)), say = (t) => el('b', { text: t }), dots = /SamsungBrowser/.test(ua) ? '≡' : '⋮'; // (what the browser's menu looks like)
  const kids = [];
  kids.push(el('p', { text: App.inside ? 'There is a newer version of this app. The game in it is always the newest; the window around it gets better, too. Your progress stays.'
    : 'The game as an app: its own icon, the whole screen, and it starts without a connection, too. New versions arrive by themselves.' }));
  if (o.missing) kids.push(el('p', { class: 'app-note', role: 'status', text: 'The app is not installed yet. Install it first, then send your progress once more.' }));
  // the browser inside another app (a link opened from a message) often cannot download anything
  if (!App.inside && App.android() && /; wv\)|FBAN|FBAV|Instagram|Line\/|Snapchat|musical_ly|Bytedance|TikTok|Twitter|Pinterest|GSA\//.test(ua)) kids.push(el('p', { class: 'app-note' }, 'You are looking at this page inside another app, which may refuse the download. Open it in your browser first. ', el('button', { class: 'btn sm', onclick: async (e) => { UI.said(e.currentTarget, (await copyText(pageUrl() + '?android')) ? 'Copied' : 'Copy failed'); } }, 'Copy link')));
  else if (!App.inside && !App.android()) kids.push(el('p', { class: 'app-note' }, 'This is for Android phones and tablets: open this page there. ', el('button', { class: 'btn sm', onclick: async (e) => { UI.said(e.currentTarget, (await copyText(pageUrl() + '?android')) ? 'Copied' : 'Copy failed'); } }, 'Copy link')));
  kids.push(el('div', { class: 'app-get' }, el('a', { class: 'btn primary', id: 'app-load', href: App.FILE, download: App.inside ? null : 'PrismDescent.apk' /* (the app gives the address to the browser, which says what is wrong if anything is) */, onclick: (e) => { if (navigator.onLine === false) { e.preventDefault(); UI.toast('The download needs a connection.', 'Offline'); } else if (document.fullscreenElement || document.webkitFullscreenElement) UI.fullscreen(); /* (the browser's messages and its menu are needed now) */ } }, 'Download the app'), el('span', { class: 'small muted', text: App.SIZE + ' · Android 8 or newer' })),
    el('h3', { text: up ? 'How to update it' : 'How to install it' }),
    el('ol', { class: 'steps' },
      step('Download', 'Tap ', say('Download the app'), '. Your browser may warn you: it does so with every app that is not from the Play Store. Tap ', say('Download anyway'), ' or ', say('OK'), '.'),
      step('Open', 'When the file is there, tap ', say('Open'), ' in the message. No message? Tap the browser’s menu (' + dots + '), then ', say('Downloads'), '. In that list, tap ', el('span', { class: 'file' }, el('b', null, 'Prism', el('wbr'), 'Descent', el('wbr'), '.apk'), '.')),
      step('Allow', 'Android asks if your browser may install apps. Tap ', say('Settings'), ' and switch on ', say('Allow from this source'), '. No new window? Go back. The newest Android: tap ', say('Only this time'), '.'),
      step(up ? 'Update' : 'Install', 'Tap ', say(up ? 'Update' : 'Install'), '. Google Play Protect may want to look at a new app: tap ', say('Scan app'), ', then ', say('Install'), '. If it blocks the app instead, tap ', say('More details'), ', not “Got it”, then ', say('Install anyway'), '.'),
      step('Play', 'Tap ', say('Open'), up ? '.' : '. From now on, Prism Descent is among your apps.')));
  if (!App.inside && App.android() && D.progress.xp > 0) {
    kids.push(el('h3', { text: 'Take your progress with you' }));
    // (where the app is not installed yet, the browser loads this page anew: a run that waits would be gone)
    if (Main.state === 'paused') kids.push(el('p', { text: 'Finish your run first, then send your progress from here.' }));
    else {
      const send = el('a', { class: 'btn', id: 'app-bring', 'aria-disabled': 'true' }, 'Send my progress to the app');
      // (its address, up to 180,000 characters, only for the tap: a screen reader is told every address on a page, and with one that long it was told nothing at all)
      App.link().then((l) => { if (l) { send.href = '#'; send.onclick = () => { send.href = l; setTimeout(() => { send.href = '#'; }); }; send.removeAttribute('aria-disabled'); } else send.replaceWith(el('p', { class: 'small', text: 'It is too much for a link: use “Copy save data” under Settings → Data here, and “Import pasted data” there.' })); }, () => {});
      kids.push(el('p', { text: `The app keeps its own progress. When it is installed, send yours over: ${App.sum(D)}.${Online.enabled() && Online.signedIn() ? ' Your account is not sent: sign in again in the app.' : ''}` }), el('div', { class: 'row' }, send));
    }
  }
  kids.push(el('h3', { text: 'Good to know' }), el('ul', null, ...[
    'The app asks for no permissions. It shows this game and nothing else.',
    'It keeps your progress on the phone, and in the phone’s own backup where that is switched on.',
    'It does not come from the Play Store. Take it from this page only.',
    'If you switched on “Allow from this source”, you can switch it off again afterwards.',
    'On newer Samsung phones, Auto Blocker may stop the installation. Switch it off for that moment under Settings › Security and privacy › Auto Blocker, and on again afterwards.'].map((t) => el('li', { text: t }))));
  if (!App.inside && App.android() && !UI.standalone()) kids.push(el('h3', { text: 'Without a file' }), el('p', { text: 'Your browser can put the game on the Home screen, too: tap its menu (' + dots + '), then “Add to Home screen” or “Install app”. It looks much the same and goes on with the progress of this browser.' }),
    UI.installEvt ? el('div', { class: 'row' }, el('button', { class: 'btn', onclick: (e) => { UI.installEvt.prompt(); UI.installEvt = null; e.currentTarget.remove(); } }, 'Install from the browser')) : null);
  return UI.wide('Android app', ...kids);
};
