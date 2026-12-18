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
    const run = G.createRun('daily', S, null, { day });
    const steps = G.RunRec.play(run, inputs);
    if (steps === null) return bad('bad inputs');
    if (steps < 1) return bad('empty recording'); // the game never sends one; nothing to rank (pass BX b-8)
    // a run still going when the recording filled up was not recorded to the end (the game does not submit it either)
    if (steps >= G.RunRec.MAX && run.st.alive) return bad('too long');
    const score = G.Scoring.score(run);
    const out = { ok: true, day, score, dist: Math.floor(run.dist), time: run.time, steps, ended: run.st.alive ? 'quit' : run.st.cause };
    for (const k of STATS) out[k] = run[k];
    // kept but flagged for review when the client's claim disagrees (a modified client, or an engine difference); the game
    // always sends its claim, so a missing one is flagged too (pass BW F6)
    out.flagged = !Number.isFinite(sub.clientScore) || sub.clientScore !== score;
    return out;
  };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { STATS, openDays, makeVerifier };
