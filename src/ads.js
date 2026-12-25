// ads.js — the game's side of advertising (2.1), with no ad network in it. Nothing is shown and nothing is loaded
// unless an integration hands this file an ad provider with Ads.use(provider): a games portal's own SDK (CrazyGames,
// Poki) wrapped in a few lines, added in a portal build. There is none in this build, so players see no ads, the
// rewarded-ad revive button is not offered (revives are paid with shards), and the banner slots take no space.
// The offline download never shows ads. A provider is never chosen from the page address.
//
// provider = {
//   name: 'portal name',
//   rewarded(placement) -> Promise<boolean>   plays a rewarded video; true only when it was watched to the end
//   prepareReward(placement)                 (optional) synchronously request an offer without playing it
//   cancelReward()                           (optional) release an unused or timed-out offer
//   rewardReady() -> boolean                  (optional) whether a rewarded video can be shown now
//   banner(slot, el) -> number | Promise<number>   fills el ('top' or 'bottom' slot) with a banner; its height in px, 0 for none
//   hideBanner(slot, el)                      (optional) takes it away
// }
// Banners are shown only on touch / narrow screens (phones and small tablets), only on the menus, the pause screen and
// the results: never while a run is played, counted down, crashing or offering a revive. The game's screens move in by
// the banner's height, so a banner never covers a button.
'use strict';
const Ads = {
  provider: null,
  shown: { top: 0, bottom: 0 }, // height of the banner in each slot (px), 0 when empty
  _want: { top: false, bottom: false },
  use(p) {
    if (Ads.provider && Ads.provider !== p) {
      Ads.cancelReward();
      for (const slot of ['top', 'bottom']) Ads.hide(slot);
    }
    Ads.provider = p && typeof p === 'object' ? p : null;
    Ads.update();
  },
  prepareReward(name) {
    if (!Ads.enabled()) return;
    try { Ads.provider.prepareReward?.(name); } catch (e) { Log.err(e, 'ad offer'); }
  },
  cancelReward() {
    try { Ads.provider?.cancelReward?.(); } catch (e) { Log.err(e, 'ad cancel'); }
  },
  enabled() { return !!Ads.provider && !window.PD_STANDALONE; },
  canReward() {
    const p = Ads.provider;
    if (!Ads.enabled() || typeof p.rewarded !== 'function') return false;
    try { return typeof p.rewardReady === 'function' ? !!p.rewardReady() : true; } catch (e) { return false; }
  },
  // a rewarded video; resolves true only when the provider says it was watched in full. The game's sound is off meanwhile
  REWARD_TIMEOUT: 180000, // a provider that never answers does not lock the revive offer (pass 2.1-B9)
  async rewarded(placement) {
    if (!Ads.canReward()) return false;
    const au = Save.data.settings.audio, was = au.muted;
    if (!was) { au.muted = true; Save.heldMute = true; Sound.apply(au); } // not saved: only for the length of the ad (Save.heldMute keeps it out of every write, 2.1.7)
    const p = Ads.provider;
    let timer;
    try {
      const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(false), Ads.REWARD_TIMEOUT); });
      const watched = await Promise.race([p.rewarded(placement), timeout]);
      return p === Ads.provider && watched === true;
    } catch (e) { Log.err(e, 'rewarded ad'); return false; }
    finally {
      clearTimeout(timer);
      if (Ads.provider === p) Ads.cancelReward();
      // (heldMute is off when the player has set the sound meanwhile: that stays, 2.1.10. Other settings than at the start after a reset, which copied the held mute)
      if (!was && Save.heldMute) { Save.heldMute = false; const now = Save.data.settings.audio; au.muted = now.muted = false; Sound.apply(now); }
    }
  },
  // phones and small tablets (the owner's choice: banners at the top and bottom of the mobile screen)
  mobile() { try { return UI.touchOnly() || matchMedia('(max-width: 900px)').matches; } catch (e) { return false; } },
  // the screens a banner may show on: menus, pause and results
  bannerTime() {
    const st = typeof Main !== 'undefined' ? Main.state : 'menu';
    if (st === 'menu') return !!UI.current && UI.current !== 'tutorial' && UI.current !== 'nogl' && UI.current !== 'error';
    if (st === 'paused') return true;
    if (st === 'over') return true; // results (and screens opened from them)
    return false; // playing, countdown, dying, revive
  },
  slot(name) { return document.getElementById('ad-' + name); },
  // called whenever a screen changes and on resize
  update() {
    const want = Ads.enabled() && typeof Ads.provider.banner === 'function' && Ads.mobile() && Ads.bannerTime();
    for (const name of ['top', 'bottom']) {
      const el = Ads.slot(name); if (!el) continue;
      if (want === !!Ads._want[name]) continue;
      if (!want) { Ads.hide(name); continue; }
      // A late result from an old screen must never reveal or resize a newer banner.
      const request = Ads._want[name] = {};
      el.hidden = false;
      Promise.resolve().then(() => {
        if (Ads._want[name] === request) return Ads.provider.banner(name, el);
      }).then(h => {
        if (Ads._want[name] === request) Ads.set(name, Number.isFinite(h) && h > 0 ? Math.min(Math.round(h), 120) : 0);
      }, e => {
        if (Ads._want[name] === request) { Log.err(e, 'banner'); Ads.set(name, 0); }
      });
    }
  },
  hide(name) {
    if (!Ads._want[name]) return;
    Ads._want[name] = false;
    const el = Ads.slot(name);
    try { Ads.provider?.hideBanner?.(name, el); } catch (e) { Log.err(e, 'banner'); }
    el.replaceChildren();
    Ads.set(name, 0);
  },
  set(name, h) {
    Ads.shown[name] = h;
    const el = Ads.slot(name); if (el) { el.hidden = !h; el.style.height = h ? h + 'px' : ''; }
    const app = document.getElementById('app'); if (app) app.style.setProperty('--ad-' + name, h ? h + 'px' : '0px');
  },
};
window.addEventListener('resize', () => { if (Ads.provider) Ads.update(); });
