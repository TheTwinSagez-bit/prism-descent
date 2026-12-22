// Never request a real ad or spend money in tests.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { createH5Rewards } = require('../integrations/adsense-h5');

(async () => {
  for (const allowed of [null, () => false, () => { throw Error(); }, () => Promise.resolve(true)]) {
    let requests = 0;
    const provider = createH5Rewards(() => requests++, allowed);
    provider.prepareReward('revive');
    assert(!provider.rewardReady() && !requests);
  }
  let permit = true, callback, played = 0;
  const provider = createH5Rewards(options => {
    callback = options;
    callback.beforeReward(() => played++);
  }, () => permit);
  provider.prepareReward('revive');
  assert(provider.rewardReady());
  assert.equal(played, 0);
  permit = false;
  assert.equal(await provider.rewarded('revive'), false);
  assert.equal(played, 0);
  permit = true;
  const expired = callback;
  provider.prepareReward('revive');
  const pending = provider.rewarded('revive');
  assert.equal(await provider.rewarded('revive'), false);
  expired.adViewed(); expired.adBreakDone();
  callback.adBreakDone();
  assert.equal(await pending, false);
  assert.equal(played, 1);
  console.log('No permission, revoked permission, duplicate and stale calls passed');

  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await page.route('**/*', route => route.abort());
    await page.setContent(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'));
    await page.waitForFunction(() => Main.state === 'menu');
    await page.addScriptTag({path: path.join(__dirname, '../integrations/adsense-h5.js')});
    await page.evaluate(async () => {
      const check = (test, msg) => { if (!test) throw Error(msg); };
      let stale, hidden = 0;
      Ads.use({banner: name => new Promise(resolve => { if (name === 'top') stale = resolve; }), hideBanner: () => hidden++});
      await Promise.resolve();
      Ads.use({banner: () => 46});
      stale(99);
      await new Promise(r => setTimeout(r, 10));
      check(Ads.shown.top === 46 && hidden === 2, 'old banner affected replacement');
      Ads.use(null);
      check(Ads.shown.top === 0 && Ads.slot('top').hidden, 'banner after disconnect');
      Save.data.settings.tutorialDone = true;
      Save.data.wallet.shards = 0;
      Main.autoPause = () => {};
      for (const result of ['empty', 'skipped', 'watched', 'timeout']) {
        let plays = 0, muted = false;
        const adapter = createH5Rewards(options => {
          if (result === 'empty') return options.adBreakDone();
          options.beforeReward(() => {
            plays++;
            muted = Save.data.settings.audio.muted;
            if (result === 'timeout') return;
            if (result === 'skipped') options.adDismissed();
            else options.adViewed();
            options.adBreakDone();
          });
        }, () => true);
        Ads.use(adapter);
        Ads.REWARD_TIMEOUT = 50;
        Main.startRun('classic', {instant:true});
        const run = Main.run;
        Physics._die(run.st, Main.ev, 'crash');
        check(Main.offerRevive(run), 'no revive screen');
        check(!plays, 'reward opened automatically');
        const button = document.querySelector('#revive-ad');
        check(!!button === (result !== 'empty'), 'inventory mismatch');
        if (button) {
          button.click();
          await new Promise(r => setTimeout(r, 90));
          check(plays === 1 && muted && !Save.data.settings.audio.muted, 'audio or opt-in');
          check(run.revives === Number(result === 'watched') && !Main.reviveBusy, 'reward ' + result);
          check(!Save.data.wallet.shards && !adapter.rewardReady(), 'offer not cleared');
        }
        if (Main.state === 'revive') Main.declineRevive();
        Main.quitToMenu();
      }
    });
    console.log('Banners, no inventory, explicit opt-in, skip, complete, sound and timeout passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
