// progression.js — achievements, XP / levels, lifetime + session stats, records, local leaderboards.
'use strict';
const KMH = 3.6; // display speeds as km/h (1 unit = 1 m)

// icon glyphs (original 24x24 SVG paths)
const ICONS = {
  dist: 'M3 5l18 6-18 8 5-7z', speed: 'M3 6l7 6-7 6zM12 6l7 6-7 6z', time: 'M12 3a9 9 0 110 18 9 9 0 010-18zm-1 4v6l5 3 1-1.6-4-2.4V7z',
  runs: 'M12 4V1L7 6l5 5V7a6 6 0 11-6 6H4a8 8 0 108-9z', total: 'M2 20l7-12 4 6 3-4 6 10z', near: 'M13 2L4 14h6l-1 8 9-12h-6z',
  land: 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 4a6 6 0 100 12 6 6 0 000-12zm0 3a3 3 0 110 6 3 3 0 010-6z', combo: 'M4 4l6 6-6 6h4l6-6-6-6zm8 0l6 6-6 6h4l6-6-6-6z',
  theme: 'M12 3a9 9 0 000 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15 15h2a4 4 0 004-4c0-4.4-4-8-9-8zM7 12a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z',
  eye: 'M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8z', modes: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  daily: 'M5 4h2V2h2v2h6V2h2v2h2a1 1 0 011 1v15a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zm-1 6v10h16V10z', hard: 'M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5L5.5 21l2-7.5L2 9h7z',
  hidden: 'M12 2a10 10 0 110 20 10 10 0 010-20zm-1 14v2h2v-2zm1-10a4 4 0 00-4 4h2a2 2 0 114 0c0 2-3 1.8-3 5h2c0-2.3 3-2.5 3-5a4 4 0 00-4-4z',
  shard: 'M12 2l7 9-7 11-7-11z',
  jump: 'M12 2l6 7h-4v5h-4V9H6zM4 18c2.5-2 5.5-3 8-3s5.5 1 8 3v3H4z',
  roof: 'M2 20V10h20v10h-4v-6H6v6zM2 8l2-3h16l2 3z',
};
// [id, name, description, icon, tier(1-3), progress(D, run) -> [value, target], hidden]
const ACH = [
  ['first', 'First Descent', 'Finish your first run.', 'runs', 1, (D) => [D.stats.runs, 1]],
  ['d500', 'Warming Up', 'Travel 500 m in one run.', 'dist', 1, (D) => [D.stats.bestDistance, 500]],
  ['d1000', 'Kilometre Club', 'Travel 1,000 m in one run.', 'dist', 1, (D) => [D.stats.bestDistance, 1000]],
  ['d2500', 'Long Way Down', 'Travel 2,500 m in one run.', 'dist', 2, (D) => [D.stats.bestDistance, 2500]],
  ['d5000', 'Deep Descent', 'Travel 5,000 m in one run.', 'dist', 3, (D) => [D.stats.bestDistance, 5000]],
  ['d10000', 'Bottomless', 'Travel 10,000 m in one run.', 'dist', 3, (D) => [D.stats.bestDistance, 10000]],
  ['v150', 'Picking Up Pace', 'Reach 150 km/h.', 'speed', 1, (D) => [D.stats.maxSpeed * KMH, 150]],
  ['v220', 'Blur', 'Reach 220 km/h.', 'speed', 2, (D) => [D.stats.maxSpeed * KMH, 220]],
  ['v280', 'Terminal Velocity', 'Reach 280 km/h.', 'speed', 3, (D) => [D.stats.maxSpeed * KMH, 280]],
  ['v320', 'Light Bender', 'Reach 320 km/h.', 'speed', 3, (D) => [D.stats.maxSpeed * KMH, 320]],
  ['t60', 'One Minute', 'Survive 60 seconds in one run.', 'time', 1, (D) => [D.stats.longestRun, 60]],
  ['t180', 'Three Minutes', 'Survive 3 minutes in one run.', 'time', 2, (D) => [D.stats.longestRun, 180]],
  ['t300', 'Five Minutes Flat', 'Survive 5 minutes in one run.', 'time', 3, (D) => [D.stats.longestRun, 300]],
  ['r10', 'Persistent', 'Play 10 runs.', 'runs', 1, (D) => [D.stats.runs, 10]],
  ['r50', 'Dedicated', 'Play 50 runs.', 'runs', 2, (D) => [D.stats.runs, 50]],
  ['r250', 'Unstoppable', 'Play 250 runs.', 'runs', 3, (D) => [D.stats.runs, 250]],
  ['td10k', 'Explorer', 'Travel 10 km in total.', 'total', 1, (D) => [D.stats.distance, 10000]],
  ['td50k', 'Voyager', 'Travel 50 km in total.', 'total', 2, (D) => [D.stats.distance, 50000]],
  ['td250k', 'Odyssey', 'Travel 250 km in total.', 'total', 3, (D) => [D.stats.distance, 250000]],
  ['nm10', 'Close Shave', 'Make 10 near misses.', 'near', 1, (D) => [D.stats.nearMisses, 10]],
  ['nm100', 'Daredevil', 'Make 100 near misses.', 'near', 2, (D) => [D.stats.nearMisses, 100]],
  ['nm500', 'Hair’s Breadth', 'Make 500 near misses.', 'near', 3, (D) => [D.stats.nearMisses, 500]],
  ['nmrun', 'Threading the Needle', 'Make 10 near misses in one run.', 'near', 2, (D, r) => [r ? r.nearMisses : 0, 10]],
  ['pl10', 'Stuck the Landing', 'Make 10 perfect landings.', 'land', 1, (D) => [D.stats.perfectLandings, 10]],
  ['pl50', 'Featherweight', 'Make 50 perfect landings.', 'land', 2, (D) => [D.stats.perfectLandings, 50]],
  ['plrun', 'Gymnast', 'Make 5 perfect landings in one run.', 'land', 2, (D, r) => [r ? r.perfects : 0, 5]],
  ['c5', 'Combo', 'Chain 5 bonuses into one combo.', 'combo', 1, (D) => [D.stats.bestCombo, 5]],
  ['c10', 'Chain Reaction', 'Chain 10 bonuses into one combo.', 'combo', 2, (D) => [D.stats.bestCombo, 10]],
  ['c20', 'Unbroken', 'Chain 20 bonuses into one combo.', 'combo', 3, (D) => [D.stats.bestCombo, 20]],
  ['th1', 'Painter', 'Save your first custom theme.', 'theme', 1, (D) => [D.stats.themesCreated, 1]],
  ['th5', 'Palette Collector', 'Save 5 custom themes.', 'theme', 2, (D) => [D.stats.themesCreated, 5]],
  ['thimp', 'Borrowed Light', 'Import a theme from a code or file.', 'theme', 1, (D) => [D.stats.themesImported, 1]],
  ['thshare', 'Show and Tell', 'Copy a theme share code.', 'theme', 1, (D) => [D.stats.themesShared, 1]],
  ['edits', 'Colour Theorist', 'Change 50 colours in the studio.', 'theme', 2, (D) => [D.stats.colorEdits, 50]],
  ['see5', 'Window Shopping', 'Try 5 different themes.', 'eye', 1, (D) => [D.progress.seenThemes.length, 5]],
  ['see15', 'Spectrum', 'Try 15 different themes.', 'eye', 2, (D) => [D.progress.seenThemes.length, 15]],
  ['seeall', 'Full Prism', 'Try every built-in theme.', 'eye', 3, (D) => [PRESETS.filter((p) => D.progress.seenThemes.includes(p.id)).length, PRESETS.length]],
  ['modes', 'Well Rounded', 'Play every game mode.', 'modes', 2, (D) => [MODE_ORDER.filter((m) => D.progress.seenModes.includes(m)).length, MODE_ORDER.length]],
  ['tt', 'Against the Clock', 'Survive until the clock runs out in a Time Trial.', 'time', 1, (D) => [D.stats.ttFinished || 0, 1]],
  ['zen1k', 'Inner Peace', 'Travel 1,000 m in one Zen run.', 'eye', 1, (D) => [Progress.maxDist('zen', D), 1000]],
  ['zen5k', 'Still Waters', 'Travel 5,000 m in one Zen run.', 'eye', 2, (D) => [Progress.maxDist('zen', D), 5000]],
  ['zen30', 'Meditation', 'Spend 30 minutes in Zen in total.', 'eye', 2, (D) => [D.stats.zenTime || 0, 1800]],
  ['daily1', 'Daily Ritual', 'Play a Daily Challenge.', 'daily', 1, (D) => [D.stats.dailyPlayed, 1]],
  ['daily7', 'Habit Forming', 'Play the Daily Challenge on 7 different days.', 'daily', 2, (D) => [Object.keys(D.daily.history || {}).length, 7]],
  ['hc1k', 'Hardened', 'Travel 1,000 m in Hardcore.', 'hard', 2, (D) => [Progress.maxDist('hardcore', D), 1000]],
  ['hc3k', 'Diamond Edge', 'Travel 3,000 m in Hardcore.', 'hard', 3, (D) => [Progress.maxDist('hardcore', D), 3000]],
  ['hc10k', 'Prismatic', 'Score 10,000 points in Hardcore.', 'hard', 3, (D) => [(D.records.hardcore || {}).best || 0, 10000]],
  ['shards25', 'Shard Hoarder', 'Collect 25 shards in one run.', 'shard', 2, (D, r) => [r ? r.shards : 0, 25], true],
  ['quick', 'Gravity Wins', 'Fall off within 3 seconds of the start.', 'hidden', 1, (D, r) => [r && !r.st.alive && r.st.cause === 'fall' && r.time < 3 && r.mode !== 'practice' ? 1 : 0, 1] /* a fall, as it says, not a crash (pass BB) */, true],
  ['owl', 'Night Owl', 'Play a run between midnight and 4 a.m.', 'hidden', 1, (D, r) => [r && new Date().getHours() < 4 ? 1 : 0, 1], true],
  ['snap', 'Snapshot', 'Take a screenshot.', 'hidden', 1, (D) => [D.stats.screenshots, 1], true],
  ['mirror', 'Mirror World', 'Travel 500 m in one run with inverted steering.', 'hidden', 2, (D, r) => [r && r.mirrored ? r.dist : 0, 500], true],
  ['air', 'Frequent Flyer', 'Spend 60 seconds airborne in total.', 'hidden', 2, (D) => [D.stats.airTime, 60], true],
  // manual jumping (1.1)
  ['hop1', 'Lift Off', 'Jump for the first time.', 'jump', 1, (D) => [D.stats.hops, 1]],
  ['hop500', 'Spring Loaded', 'Jump 500 times.', 'jump', 2, (D) => [D.stats.hops, 500]],
  ['hurdle1', 'Over the Top', 'Clear an obstacle with a jump.', 'jump', 1, (D) => [D.stats.hurdles, 1]],
  ['hurdle50', 'Hurdler', 'Clear 50 obstacles with jumps.', 'jump', 2, (D) => [D.stats.hurdles, 50]],
  ['hurdlerun', 'Steeplechase', 'Clear 5 obstacles with jumps in one run.', 'jump', 3, (D, r) => [r ? r.hurdles : 0, 5]],
  ['gap10', 'Mind the Gap', 'Jump across 10 gaps.', 'jump', 2, (D) => [D.stats.gapJumps, 10]],
  // tunnel rooftops (1.1)
  ['roof1', 'Rooftop Rider', 'Land on a tunnel roof.', 'roof', 1, (D) => [D.stats.roofLandings, 1]],
  ['roof3', 'Roof Runner', 'Land on 3 tunnel roofs in a row.', 'roof', 2, (D) => [D.stats.bestRoofChain, 3]],
  ['roof100', 'Skyline Sprinter', 'Land on tunnel roofs 100 times.', 'roof', 3, (D) => [D.stats.roofLandings, 100]],
  ['roofkm', 'Up on the Roof', 'Roll 1,000 m on tunnel roofs in total.', 'roof', 2, (D) => [D.stats.roofDistance, 1000]],
  ['roofch', 'Head for the Roofs', 'Score 3,000 in the Rooftop Challenge.', 'roof', 2, (D) => [(D.records.rooftop || {}).best || 0, 3000]],
  ['nojump1k', 'Grounded', 'Travel 1,000 m in the No-Jump Challenge.', 'hard', 2, (D) => [Progress.maxDist('nojump', D), 1000]],
  ['prec1k', 'Steady Hands', 'Travel 1,000 m in Precision.', 'hard', 2, (D) => [Progress.maxDist('precision', D), 1000]],
  ['biome3', 'Sightseer', 'Discover 3 different biomes.', 'eye', 1, (D) => [popcount(D.stats.biomesSeen), 3]],
  ['biomeall', 'World Tour', 'Discover every biome.', 'eye', 3, (D) => [popcount(D.stats.biomesSeen & ((1 << BIOMES.length) - 1)), BIOMES.length]],
  ['weekly1', 'Week One', 'Play a Weekly Challenge.', 'daily', 1, (D) => [D.stats.weeklyPlayed || 0, 1]],
  ['weekly4', 'Season Ticket', 'Play the Weekly Challenge in 4 different weeks.', 'daily', 2, (D) => [Object.keys((D.weekly && D.weekly.history) || {}).length, 4]],
  ['streak3', 'Regular', 'Play the Daily Challenge 3 days in a row.', 'daily', 2, (D) => [dailyStreaks(D.daily.history).best, 3]],
];
const ACH_XP = [0, 100, 250, 500];

const Session = { runs: 0, best: 0, distance: 0, time: 0, bestDist: 0 };
// a new profile (Reset progress, Import) starts a new session too (pass BC)
function resetSession() { Object.assign(Session, { runs: 0, best: 0, distance: 0, time: 0, bestDist: 0 }); }

const Progress = {
  onUnlock: null, onLevel: null,
  get D() { return Save.data; },
  level() { return Modes.level(Save.data.progress.xp); },
  levelInfo() {
    const xp = Save.data.progress.xp, L = Modes.level(xp), a = Modes.xpFor(L), b = Modes.xpFor(L + 1);
    if (L >= 99) return { level: L, xp, into: 0, need: 0, pct: 1, max: true }; // level cap
    return { level: L, xp, into: xp - a, need: b - a, pct: clamp((xp - a) / Math.max(1, b - a), 0, 1) };
  },
  addXP(n) {
    const before = Progress.level();
    Save.data.progress.xp += Math.max(0, Math.round(n));
    const after = Progress.level();
    if (after > before && Progress.onLevel) Progress.onLevel(after, before);
    return after > before;
  },
  // evaluate achievements; returns newly unlocked definitions
  check(run) {
    const D = Save.data, got = D.progress.achievements, out = [];
    for (const a of ACH) {
      if (got[a[0]]) continue;
      let v = [0, 1];
      try { v = a[5](D, run); } catch (e) { continue; }
      if (v[0] >= v[1]) { got[a[0]] = Date.now(); out.push(a); }
    }
    if (out.length) {
      for (const a of out) Progress.addXP(ACH_XP[a[4]]);
      Save.touch();
      if (Progress.onUnlock) out.forEach((a) => Progress.onUnlock(a));
    }
    return out;
  },
  progressOf(a, run) { try { const [v, t] = a[5](Save.data, run); return [Math.min(v, t), t]; } catch (e) { return [0, 1]; } },
  completion() { const n = Object.keys(Save.data.progress.achievements).filter((k) => ACH.some((a) => a[0] === k)).length; return { n, total: ACH.length, pct: n / ACH.length }; },
  markTheme(id) { const s = Save.data.progress.seenThemes; if (!s.includes(id)) { s.push(id); Save.touch(); Progress.check(); } },
  // today's Daily best (0 when the stored day is another one)
  // (another day's or week's from the history: after a run with the device's clock on another date the stored day is not today's, 2.1.10)
  weeklyBest(wk) { const w = Save.data.weekly, k = wk || isoWeekKey(); return !w ? 0 : w.week === k ? w.best || 0 : (w.history || {})[k] || 0; },
  dailyBest(dk) { const d = Save.data.daily, k = dk || localDateKey(); return !d ? 0 : d.date === k ? d.best || 0 : (d.history || {})[k] || 0; },
  markMode(m) { const s = Save.data.progress.seenModes; if (!s.includes(m)) { s.push(m); Save.touch(); } },
  stat(k, n = 1) { Save.data.stats[k] = (Save.data.stats[k] || 0) + n; Save.touch(); Progress.check(); },
  // finalize a run: stats, records, boards, xp. Returns a summary for the results screen.
  // furthest any run of a mode went (records keep the record run's own distance in dist)
  maxDist(m, D = Save.data) { const r = D.records[m]; return r ? Math.max(r.maxDist || 0, r.dist || 0) : 0; },
  finishRun(run) {
    const D = Save.data, S = D.stats;
    const score = Scoring.score(run), dist = Math.floor(run.dist);
    // practice and developer-tool runs never touch statistics. Zen adds to lifetime time and distance (and its own
    // totals) only: runs, skill counters, best-ofs and per-run achievements come from the other modes (owner decision, 1.9.19)
    const lifetime = run.mode !== 'practice' && !run.debugUsed, counts = lifetime && run.mode !== 'zen';
    if (lifetime) {
      S.distance += dist; S.time += run.time; Session.distance += dist; Session.time += run.time;
      if (run.mode === 'zen') { S.zenTime = (S.zenTime || 0) + run.time; S.zenDistance = (S.zenDistance || 0) + dist; }
    }
    if (counts) {
      S.runs++; S.nearMisses += run.nearMisses; S.perfectLandings += run.perfects;
      S.maxSpeed = Math.max(S.maxSpeed, run.st.maxSpeed); S.bestCombo = Math.max(S.bestCombo, run.bestCombo);
      S.shards += run.shards; S.boosts += run.boosts; S.airTime += run.airTime; S.jumps += run.jumps;
      S.hops += run.hops; S.fastFalls += run.fastFalls || 0; S.hurdles += run.hurdles; S.gapJumps += run.gapJumps; S.roofLandings += run.roofLandings || 0;
      S.bestRoofChain = Math.max(S.bestRoofChain, run.bestRoofChain || 0); S.roofDistance += Math.floor(run.roofDist || 0);
      if (!run.st.alive) { if (run.st.cause === 'fall') S.falls++; else S.crashes++; }
      S.bestDistance = Math.max(S.bestDistance, dist); S.longestRun = Math.max(S.longestRun, run.time);
      if (run.mode === 'timetrial' && run.result === 'time') S.ttFinished = (S.ttFinished || 0) + 1;
      if (run.mode === 'daily') S.dailyPlayed++;
      if (run.mode === 'weekly') S.weeklyPlayed = (S.weeklyPlayed || 0) + 1;
      if (run.biomeMask) { S.biomesSeen |= run.biomeMask; S.bestBiomes = Math.max(S.bestBiomes, popcount(run.biomeMask)); }
      Session.runs++; Session.best = Math.max(Session.best, score); Session.bestDist = Math.max(Session.bestDist, dist);
      // the shard wallet (2.1): every shard collected in a counted run can be spent on revives
      // less what a revive already spent out of this run's shards (2.1.5)
      const w = D.wallet, got = Math.max(0, Math.floor(run.shards || 0)); w.shards = clamp(w.shards + got - (run.shardDebt || 0), 0, 1e9); w.earned = Math.min(1e9, w.earned + got); run.shardDebt = 0;
    }
    Progress.markMode(run.mode);
    const key = run.key;
    // Custom keeps a best per set of rules (course bests), separate from records
    const cbest = run.courseKey && D.courseBests && D.courseBests[run.courseKey];
    const recPrev = D.records[key] ? D.records[key].best : 0;
    // what "best" means to the player: the course best (Custom), today's best (Daily, "Beat your daily best"), else the record
    const prev = run.courseKey ? (cbest ? cbest.best : 0) : run.unranked ? recPrev : run.mode === 'daily' ? Progress.dailyBest(run.dailyKey) : run.mode === 'weekly' ? Progress.weeklyBest(run.weekKey) : recPrev;
    const keepRecord = run.mode !== 'practice' && !run.debugUsed && !run.courseKey;
    // the day's first Daily run has nothing to beat yet: it is not announced as a new best
    const newBest = (keepRecord || (run.courseKey && !run.debugUsed)) && score > prev && (prev > 0 ? true : ((run.mode !== 'daily' && run.mode !== 'weekly') || run.unranked) && score > 0);
    if (keepRecord && score > recPrev) {
      // dist / time / date / seed describe the record run; maxDist is the furthest any run of this mode went (achievements, Zen best distance) (passes AG, AH)
      const prevMax = D.records[key] ? Math.max(D.records[key].maxDist || 0, D.records[key].dist || 0) : 0;
      D.records[key] = { best: score, dist, maxDist: Math.max(prevMax, dist), time: Math.floor(run.time * 10) / 10, date: Date.now(), seed: run.seed };
      if (typeof Ghost !== 'undefined') Ghost.save(run, score);
    } else if (keepRecord && D.records[key]) D.records[key].maxDist = Math.max(D.records[key].maxDist || 0, D.records[key].dist || 0, dist);
    if (run.courseKey && !run.debugUsed) {
      const cb = D.courseBests || (D.courseBests = {}), c = cb[run.courseKey];
      if (!c || score > c.best) cb[run.courseKey] = { best: score, dist, name: D.settings.custom.name || '', date: Date.now() };
      const keys = Object.keys(cb); if (keys.length > 200) keys.sort((a, b) => cb[a].date - cb[b].date).slice(0, keys.length - 200).forEach((k) => delete cb[k]);
    }
    if (keepRecord && run.competitive) {
      const b = D.boards[key] || (D.boards[key] = []);
      b.push({ score, dist, time: Math.floor(run.time * 10) / 10, speed: Math.floor(run.st.maxSpeed * KMH), date: Date.now(), seed: run.seed });
      b.sort((x, y) => y.score - x.score); b.length = Math.min(b.length, 10);
    }
    if (run.mode === 'daily' && !run.unranked) {
      const dk = run.dailyKey || localDateKey(); // the day whose course was raced (a run can end after midnight)
      if (D.daily.date !== dk) { D.daily.date = dk; D.daily.best = D.daily.history[dk] || 0; D.daily.attempts = 0; } // (a day that comes back, after a run with the device's clock on another date, keeps its best, 2.1.10)
      D.daily.attempts++;
      if (score > D.daily.best) { D.daily.best = score; if (typeof Ghost !== 'undefined' && !run.debugUsed) Ghost.save(run, score); } // today's best is today's ghost
      D.daily.history[dk] = Math.max(D.daily.history[dk] || 0, score);
    }
    if (run.mode === 'weekly' && !run.debugUsed && !run.unranked) {
      const wk = run.weekKey || isoWeekKey(), W = D.weekly;
      if (W.week !== wk) { W.week = wk; W.best = W.history[wk] || 0; W.attempts = 0; }
      W.attempts++;
      if (score > W.best) { W.best = score; if (typeof Ghost !== 'undefined') Ghost.save(run, score); } // this week's best is this week's ghost
      W.history[wk] = Math.max(W.history[wk] || 0, score);
    }
    // 'vs previous run' only against a run of the same competition (record key, Custom course, Daily day, Weekly week),
    // and never with developer tools on either side (passes BB, BC)
    const cmpKey = run.courseKey ? 'c:' + run.courseKey : run.unranked ? 'k:' + run.key : run.mode === 'daily' ? 'd:' + (run.dailyKey || '') : run.mode === 'weekly' ? 'w:' + (run.weekKey || isoWeekKey()) : 'k:' + run.key;
    // Practice setups (speed, gravity, segments) are free-form, so a Practice run is never compared (pass BD-b2)
    const L0 = D.lastRun, last = L0 && L0.k === cmpKey && !L0.dev && !run.debugUsed && run.mode !== 'practice' ? L0 : null;
    // a Practice run reopened at a checkpoint and finished again earns only the XP it has not earned yet
    const xpFull = Scoring.xp(run), xp = run.debugUsed ? 0 : Math.max(0, xpFull - (run.xpGiven || 0));
    run.xpGiven = Math.max(run.xpGiven || 0, xpFull);
    const lvlBefore = Progress.level();
    if (xp > 0) Progress.addXP(xp); // developer-tool runs earn nothing
    // per-run achievements need a real run: not practice, not invincible (lifetime totals still count)
    // an unranked Daily / Weekly run (2.1) has its own record ('u-daily' / 'u-weekly'), not today's or this week's best
    const ach = Progress.check(run.mode === 'practice' || run.mode === 'zen' || run.invincible || run.debugUsed ? null : run);
    D.lastRun = { score, dist, time: run.time, mode: run.mode, speed: run.st.maxSpeed, date: Date.now(), k: cmpKey, dev: !!run.debugUsed };
    Save.write();
    return { score, dist, time: run.time, maxSpeed: run.st.maxSpeed, prevBest: prev, newBest, xp, levelUp: Progress.level() > lvlBefore, level: Progress.level(), ach, last, nearMisses: run.nearMisses, perfects: run.perfects, shards: run.shards, bestCombo: run.bestCombo, revives: run.revives || 0, wallet: D.wallet.shards };
  },
  // ---- revives (2.1): paid with shards from the wallet (or a rewarded ad, when the game has an ad provider). A ranked
  // run has one revive; an unranked run three, each dearer than the one before. About two minutes of good play collects
  // the first unranked one (a careful player picks up 20 to 40 shards a minute)
  REVIVE_COST: { ranked: [100], unranked: [50, 100, 200] },
  reviveCost(run) { const c = Progress.REVIVE_COST[run && run.unranked ? 'unranked' : 'ranked']; return c[Math.min(c.length - 1, run ? run.revives || 0 : 0)]; },
  // Shards count as they are collected (owner, 2.1.5): a run's shards can pay for a revive in that same run. They are
  // saved when the run ends (finishRun); a run that is left unfinished gives them up. `pending` is what this run would
  // add: its shards less what a revive already took from them; nothing in runs that do not count, or once it is banked
  pending(run) { return !run || run.over || run.mode === 'practice' || run.mode === 'zen' || run.debugUsed ? 0 : Math.max(0, Math.floor(run.shards || 0)) - (run.shardDebt || 0); },
  have(run) { return clamp(Save.data.wallet.shards + Progress.pending(run), 0, 1e9); },
  canAfford(run) { return Progress.have(run) >= Progress.reviveCost(run); },
  // the saved wallet pays first, the run's own shards the rest (noted on the run and taken off when it is banked)
  spendShards(n, run) {
    const w = Save.data.wallet; n = Math.floor(n);
    if (!(n > 0) || Progress.have(run) < n) return false;
    const fromWallet = Math.min(w.shards, n);
    w.shards -= fromWallet; if (run && n > fromWallet) run.shardDebt = (run.shardDebt || 0) + n - fromWallet;
    w.spent = Math.min(1e9, w.spent + n); Save.write();
    return true;
  },
  icon(a, size = 40, unlocked = true) {
    const tier = a[4];
    const ring = ['#888', '#c98b4c', '#cfd6e0', '#ffd34d'][tier];
    return `<svg class="ach-ic${unlocked ? '' : ' locked'}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .8l10.4 6v10.4L12 23.2 1.6 17.2V6.8z" fill="none" stroke="${ring}" stroke-width="1.3"/><g transform="translate(5.4 5.4) scale(.55)"><path d="${ICONS[a[3]] || ICONS.hidden}" fill="currentColor"/></g></svg>`;
  },
};

// The shard wallet's own copy (2.1.1). A 2.0 page left open across the update writes the save without the wallet (it keeps
// only the keys it knows); the next load would then give the starting shards again, or lose a bigger wallet. Every save
// write also keeps the wallet under its own key, and a save loaded without one gets it back from there (pass 2.1-A4).
// Kept here, outside save.js, so the leaderboard's game logic (SIM_REV) is unchanged.
const WALLET_KEY = SAVE_KEY + '-wallet';
{
  const load = Save.load, write = Save.write, sync = Save.sync, obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v); // (an array is no wallet either, review 2.1.6-A4)
  // gives d, read from the text raw, the wallet of the copy if the text has none; true when it did
  const back = (raw, copy, d) => {
    let o = null; try { o = raw == null ? null : JSON.parse(raw); } catch (e) { o = null; }
    if (raw == null || (obj(o) && obj(o.wallet)) || !obj(copy) || !d || !d.wallet) return false;
    for (const k of ['shards', 'earned', 'spent']) d.wallet[k] = clamp(Math.floor(Number(copy[k]) || 0), 0, 1e9);
    return true;
  };
  Save.load = function () {
    // (read before the inner load: a corrupt save is rewritten there, which would zero the copy, pass 2.1.2-A5)
    const raw = Store.raw(SAVE_KEY), copy = Store.get(WALLET_KEY), d = load.apply(Save, arguments);
    // and written back at once: the save rewritten by the inner load held an empty wallet, which the next load would have taken as the real one (pass 2.1.4-A2)
    if (back(raw, copy, d)) { if (Save.data === d) Save.write(); else Store.set(WALLET_KEY, d.wallet); }
    return d;
  };
  // the same for a save another page wrote meanwhile (2.1.10)
  Save.sync = function () {
    const copy = Store.get(WALLET_KEY), ok = sync.apply(Save, arguments);
    if (ok && back(Save.seen, copy, Save.data)) Save.write();
    return ok;
  };
  Save.write = function () {
    const ok = write.apply(Save, arguments);
    if (Save.data && Save.data.wallet) Store.set(WALLET_KEY, Save.data.wallet);
    return ok;
  };
}
