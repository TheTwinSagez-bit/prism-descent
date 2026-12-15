// Track reachability: static corridor checks + autopilot survival over many seeds and modes.
'use strict';
const { load } = require('./lib');
const G = load();
const argv = process.argv.slice(2);
const SEEDS = Number(argv[0] || 40), DIST = Number(argv[1] || 6000);
const MODES = {
  classic: { v0: 24, vmax: 72, accel: 1 },
  hardcore: { v0: 34, vmax: 90, accel: 1.6, width: 0.78, obstacles: 1.5, moving: 1.4, d0: 0.35, rampDist: 3000 },
  rooftop: { v0: 26, vmax: 74, accel: 1, bias: { tunnel: 6, air: 1.5 } },
  precision: { v0: 24, vmax: 66, accel: 0.9, width: 0.85, bias: { narrow: 6, turn: 1.5 } },
  zen: { v0: 18, vmax: 18, accel: 0, fixedSpeed: true },
  slowgrav: { v0: 14, vmax: 40, accel: 0.5, gravity: 0.5 },
  highgrav: { v0: 40, vmax: 90, accel: 2.5, gravity: 2 },
};
// every Weekly Challenge twist (the base rules plus the week's twist)
for (const tw of G.Modes.WEEKLY_TWISTS) MODES['weekly-' + tw.id] = G.Modes.weeklyParams(tw);
let maxErr = 0, fails = 0, staticProbs = 0, total = 0;
const segDeaths = {};
for (const [mode, p] of Object.entries(MODES)) {
  for (let i = 0; i < SEEDS; i++) {
    const seed = mode + '-' + i;
    G.Track.reset(seed, p);
    const P = G.Track.P;
    const st = G.Physics.create(P);
    const ev = [];
    G.Track.ensure(st.s + 200);
    const probs = G.Track.check(G.Track.base, G.Track.base + G.Track.rows.length);
    let checkedTo = G.Track.base + G.Track.rows.length;
    let steps = 0;
    while (st.alive && st.s < DIST && steps < 2e6) {
      G.Physics.step(st, G.Bot.steer(st, P), G.SIM_DT, P, { lethal: true }, ev);
      ev.length = 0;
      const rr = G.Track.rowAt(st.s); if (rr && st.grounded) { const e = Math.max(rr.safe0 - st.x, st.x - rr.safe1, 0); if (e > maxErr) maxErr = e; }
      if (steps++ % 60 === 0) {
        G.Track.ensure(st.s + 200);
        const end = G.Track.base + G.Track.rows.length;
        probs.push(...G.Track.check(checkedTo - 1, end)); checkedTo = end;
        G.Track.trim(st.s - 40);
      }
    }
    total++;
    if (probs.length) { staticProbs += probs.length; if (staticProbs < 30) console.log('STATIC', seed, probs.slice(0, 4).map((p) => p.join(':')).join(' | ')); }
    if (!st.alive) {
      fails++;
      const r = G.Track.rowAt(st.deathS);
      const key = (r ? r.seg : '?') + '/' + st.cause;
      segDeaths[key] = (segDeaths[key] || 0) + 1;
      if (fails < 25) console.log('DEATH', seed, st.cause, 's=' + st.deathS.toFixed(1), 'x=' + st.deathX.toFixed(2), 'h=' + st.deathH.toFixed(2), 'v=' + st.vs.toFixed(1), 'seg=' + (r && r.seg), 'safe=' + (r && r.safe0.toFixed(2) + '..' + r.safe1.toFixed(2)), st.hitObs ? JSON.stringify({ t: st.hitObs.type, x: st.hitObs.x, w: st.hitObs.w }) : '');
    }
  }
}
console.log(`reach: max corridor deviation ${maxErr.toFixed(2)}; ${total} runs, ${fails} autopilot deaths, ${staticProbs} static corridor problems`, JSON.stringify(segDeaths));
process.exit(fails || staticProbs ? 1 : 0);
