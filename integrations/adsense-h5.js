// Optional Google Ad Placement API bridge for a separately approved H5 game.
// This module is not included in the offline, public or downloadable game. It
// neither loads a Google script nor makes a request until the host opts in.
// See https://developers.google.com/ad-placement/apis
'use strict';
function createH5Rewards(adBreak, allowed) {
  let offer = null;
  function eligible() {
    try { return typeof adBreak === 'function' && allowed() === true; }
    catch { return false; }
  }
  function cancelReward() {
    const old = offer;
    offer = null;
    if (old && old.resolve) old.resolve(false);
  }
  function rewardReady() {
    return !!(offer && !offer.resolve && offer.show && eligible());
  }
  return {
    name: 'Google H5 Games',
    cancelReward, rewardReady,
    prepareReward(placement) {
      cancelReward();
      if (placement !== 'revive' || !eligible()) return;
      const pending = offer = { show: null, resolve: null, viewed: false, skipped: false };
      try {
        adBreak({
          type: 'reward', name: 'revive',
          // The API supplies showAd synchronously if inventory is available.
          // Only the explicit revive button below may invoke it.
          beforeReward(showAd) {
            if (offer === pending && !pending.resolve && typeof showAd === 'function') pending.show = showAd;
          },
          adDismissed() { pending.skipped = true; },
          adViewed() { if (pending.resolve) pending.viewed = true; },
          adBreakDone() {
            if (offer !== pending) return;
            offer = null;
            if (pending.resolve) pending.resolve(pending.viewed && !pending.skipped);
          },
        });
      } catch { cancelReward(); }
    },
    rewarded(placement) {
      if (placement !== 'revive' || !rewardReady()) return Promise.resolve(false);
      const current = offer;
      return new Promise(resolve => {
        current.resolve = resolve;
        try { current.show(); } catch { cancelReward(); }
      });
    },
  };
}
if (typeof module !== 'undefined') module.exports = { createH5Rewards };
