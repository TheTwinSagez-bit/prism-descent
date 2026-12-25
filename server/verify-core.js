// Verifier core (leaderboard phases 2 and 4), shared word for word by the Node verifier (server/verify.js) and the
// Supabase Edge Functions (packaged into server/supabase/functions/_shared/game.mjs by tools/build-server.js).
// Plain script: no imports; G is the game's own logic (createRun, RunRec, Scoring, COURSE_GEN, DEFAULT_SAVE).
const STATS = ['hops', 'jumps', 'landings', 'perfects', 'nearMisses', 'hurdles', 'gapJumps', 'boosts', 'shards', 'roofLandings', 'bestRoofChain', 'shortcuts', 'fastFalls', 'bestCombo'];
const HOUR = 3600e3;
// the Daily course a player can be racing at time `now`: today's date somewhere between UTC-12 and UTC+14, plus a grace
// period for a run that started just before local midnight and a submission delayed by the network
function openDays(now, graceH = 2) {
  const days = new Set();
  for (let h = -12 - graceH; h <= 14; h++) days.add(new Date(now + h * HOUR).toISOString().slice(0, 10));
  return days;
}

function makeVerifier(G) {
  const S = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
  return function verify(sub, now = Date.now()) {
    const bad = (reason) => ({ ok: false, reason });
    if (!sub || typeof sub !== 'object') return bad('malformed');
    const { day, gen, inputs } = sub;
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return bad('bad day');
    if (!openDays(now).has(day)) return bad('day closed');
    // a page built from other game logic than this server's (pass CG b1): answered apart, with the server's version, so
    // the page can tell whether the server is behind (keep the run) or the page is (reload); a page from before 1.15.1
    // sends no revision and is checked by course version alone
    if ((sub.sim != null && sub.sim !== G.SIM_REV) || (sub.sim != null && gen !== G.COURSE_GEN)) return { ok: false, reason: 'update', version: G.VERSION };
    if (gen !== G.COURSE_GEN) return bad('course version');
    if (typeof inputs !== 'string' || inputs[0] !== '*' || inputs.length > G.RunRec.MAX * 1.05 + 3) return bad('bad inputs');
    const run = G.createRun('daily', S, null, { day, unranked: sub.unranked === true }); // unranked (2.1): up to three revives
    const steps = G.RunRec.play(run, inputs);
    if (steps === null) return bad('bad inputs');
    if (steps < 1) return bad('empty recording'); // the game never sends one; nothing to rank (pass BX b-8)
    // a run still going when the recording filled up was not recorded to the end (the game does not submit it either)
    if (steps >= G.RunRec.MAX && run.st.alive) return bad('too long');
    const score = G.Scoring.score(run);
    const out = { ok: true, day, score, dist: Math.floor(run.dist), time: run.time, steps, revives: run.revives || 0, ended: run.st.alive ? 'quit' : run.st.cause };
    for (const k of STATS) out[k] = run[k];
    // kept but flagged for review when the client's claim disagrees (a modified client, or an engine difference); the game
    // always sends its claim, so a missing one is flagged too (pass BW F6)
    out.flagged = !Number.isFinite(sub.clientScore) || sub.clientScore !== score;
    return out;
  };
}
// the Weekly Challenge weeks a player can be racing at time `now`: the ISO weeks of the open Daily days (local weeks
// everywhere from UTC-12 to UTC+14, plus the same grace period)
function openWeeks(G, now, graceH = 2) {
  const weeks = new Set();
  for (const d of openDays(now, graceH)) { const [y, m, dd] = d.split('-').map(Number); weeks.add(G.isoWeekKey(new Date(y, m - 1, dd))); }
  return weeks;
}
// every ranked mode (1.17): sub = { mode, seed, tt (Time Trial seconds), week (Weekly), day (Daily), gen, sim, inputs,
// clientScore, unranked }. The Daily Challenge is checked by verify() above; the other modes the same way, on the submitted course.
// The answer names the board the run belongs to: the mode, 'timetrial-<seconds>' or 'weekly-<week>'. An unranked run
// (2.1: up to three revives instead of one) goes to the same board name with 'u-' in front; an unranked Daily run to
// 'u-<day>'.
const BOARD_MODES = ['classic', 'hardcore', 'timetrial', 'rooftop', 'nojump', 'precision', 'weekly'];
const SEED_RE = /^[A-HJ-NP-Z2-9]{8}$/; // the game's own random seeds (randomSeed): a chosen word is not a ranked course
function makeRunVerifier(G) {
  const daily = makeVerifier(G), base = JSON.parse(JSON.stringify(G.DEFAULT_SAVE.settings));
  return function verifyRun(sub, now = Date.now()) {
    const bad = (reason) => ({ ok: false, reason });
    if (!sub || typeof sub !== 'object') return bad('malformed');
    const unranked = sub.unranked === true;
    if (sub.mode == null || sub.mode === 'daily') { const v = daily(sub, now); if (v.ok) { v.board = (unranked ? 'u-' : '') + v.day; v.mode = 'daily'; v.seed = 'DAILY-' + v.day + '-' + G.COURSE_GEN; } return v; }
    const { mode, gen, inputs } = sub;
    if (typeof mode !== 'string' || !BOARD_MODES.includes(mode)) return bad('bad mode');
    if ((sub.sim != null && sub.sim !== G.SIM_REV) || (sub.sim != null && gen !== G.COURSE_GEN)) return { ok: false, reason: 'update', version: G.VERSION };
    if (gen !== G.COURSE_GEN) return bad('course version');
    const S = JSON.parse(JSON.stringify(base));
    let board = mode, seed = null, week;
    if (mode === 'timetrial') {
      if (![30, 60, 90, 180].includes(sub.tt)) return bad('bad duration');
      S.timeTrial = sub.tt; board = 'timetrial-' + sub.tt;
    }
    if (mode === 'weekly') {
      week = sub.week;
      if (typeof week !== 'string' || !/^\d{4}-W\d{2}$/.test(week)) return bad('bad week');
      if (!openWeeks(G, now).has(week)) return bad('week closed');
      board = 'weekly-' + week;
    } else {
      if (typeof sub.seed !== 'string' || !SEED_RE.test(sub.seed)) return bad('bad seed');
      seed = sub.seed;
    }
    if (typeof inputs !== 'string' || inputs[0] !== '*' || inputs.length > G.RunRec.MAX * 1.05 + 3) return bad('bad inputs');
    const run = G.createRun(mode, S, seed, { week, unranked });
    if (unranked) board = 'u-' + board;
    // a Time Trial ends when its clock runs out: no step after it may count (the game never simulates past it)
    const cap = run.timeLimit ? Math.round(run.timeLimit * 120) : G.RunRec.MAX;
    if (G.RunRec.steps(inputs) > cap) return bad('too long');
    const played = G.RunRec.play(run, inputs);
    if (played === null) return bad('bad inputs');
    if (played < 1) return bad('empty recording');
    if (!run.timeLimit && played >= G.RunRec.MAX && run.st.alive) return bad('too long');
    if (run.timeLimit && played >= cap) run.time = run.timeLimit; // as the game ends it (main.js)
    const score = G.Scoring.score(run);
    const out = { ok: true, board, mode, seed: seed || run.seed, score, dist: Math.floor(run.dist), time: run.time, steps: played, revives: run.revives || 0,
      ended: run.st.alive ? (run.timeLimit && played >= cap ? 'time' : 'quit') : run.st.cause };
    for (const k of STATS) out[k] = run[k];
    out.flagged = !Number.isFinite(sub.clientScore) || sub.clientScore !== score;
    return out;
  };
}
// Runs played on an earlier release (2.1.10). A release that changes the game logic answers 'update' to every run still
// waiting on a device from the one before it (a guest who signs in later, a player who was offline), and those runs were
// lost. So a run the current logic does not know is put to the earlier releases, newest first: `now` and `older` are their
// packaged modules ({ G, verify, verifyRun }), `what` is 'verify' or 'verifyRun'. Only releases with the same courses
// (COURSE_GEN) count, so no run of an old course lands on a current board. If none knows it, the current one's answer stands.
// An older release set a revived run back to its last safe spot however far behind that was, and landings and roofs on the
// way count again: a rider who kept off the narrow safe strip on purpose could ride kilometres twice. So an older run may
// be revived only where the way back is at most MAX_BACK metres: far enough that no honest run is refused (the longest of
// about 2,900 simulated ordinary crashes: 579; of 10,522 with riders who keep up to 2.8 m beside the middle: 1,186).
const MAX_BACK = 1500;
function limitBack(G) {
  if (G.limitedBack || !G.createRun) return; G.limitedBack = true;
  const make = G.createRun;
  G.createRun = (...a) => { const run = make(...a), n = run.reviveMax; Object.defineProperty(run, 'reviveMax', { get: () => (run.st.s - run.st.lastSafe.s <= MAX_BACK ? n : 0) }); return run; };
}
function withOlder(now, older, what) {
  const same = older.filter((m) => m.G.COURSE_GEN === now.G.COURSE_GEN), list = [now, ...same].map((m) => m[what]);
  for (const m of same) limitBack(m.G);
  return (sub, t) => {
    let first = null;
    for (const v of list) { const r = v(sub, t); if (r.ok || r.reason !== 'update') return r; first = first || r; }
    return first;
  };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { STATS, openDays, openWeeks, makeVerifier, makeRunVerifier, withOlder, MAX_BACK, BOARD_MODES };
