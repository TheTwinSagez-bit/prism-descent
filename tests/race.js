// Challenge links (src/race.js): real runs through the link and back, links that were sent long ago, links cut off or changed on
// the way, addresses as messengers hand them over, and hostile texts. Pure logic, no browser (about 40 s). FUZZ=200000 SEED=7: more, other texts.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), SRC = path.join(process.env.ROOT || path.join(__dirname, '..'), 'src');
const ctx = { console, setTimeout, clearTimeout, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary') }; vm.createContext(ctx);
vm.runInContext(['util.js', 'themes.js', 'cosmetics.js', 'save.js', 'track.js', 'biomes.js', 'physics.js', 'modes.js', 'race.js'].map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n') + '\n;globalThis.__x = { Race, Ghost, Scoring, MODES, Track, TRACK_DEFAULTS, COURSE_GEN, Save, DEFAULT_SAVE, createRun, RunSim, Physics, Bot, RNG, ROW, SIM_DT, clamp, hashStr, cleanSeed };', ctx, { filename: 'game.js' });
const G = ctx.__x, { Race, Ghost } = G; G.Save.data = JSON.parse(JSON.stringify(G.DEFAULT_SAVE)); const S = G.Save.data.settings;
let bad = 0, good = 0; const ok = (name, v, more = '') => { if (v) good++; else if (++bad < 20) console.log('FAIL', name, more); };
const now = () => Number(process.hrtime.bigint()) / 1e6;

// a run steered by a finger: strokes to where the autopilot would go, tremor, hops, fast falls, now and then a revive; or, from second
// `edge` on, a key held down until it falls off the side
function ride(mode, seed, secs, o = {}) {
  const run = G.createRun(mode, Object.assign({}, S, { timeTrial: o.tt || 60 }), seed, { unranked: o.revives > 1 }), st = run.st, rng = G.RNG('finger-' + seed), ev = [], fx = []; Ghost.begin(run);
  let a = 0, b = 0, t0 = 0, d = 0.1, next = 0, off = 0, hop = 2 + rng.next() * 6, drop = 1e9, left = o.revives || 0, x = 0; const lim = run.timeLimit || secs;
  for (let i = 0; st.t < lim - G.SIM_DT / 2; i++) {
    if (!st.alive) { if (!left) break; left--; G.RunSim.revive(run); const R = run.ghostRec; if (R.ended) { R.pts.length -= 3; R.ended = false; delete R.endT; } } // (as Main.revive does)
    if (i % 2 === 0) {
      const u = G.clamp((st.t - t0) / d, 0, 1); x = a + (b - a) * u * u * u * (10 - 15 * u + 6 * u * u);
      if (st.t >= next) { if (rng.next() < 0.1) off = (rng.next() - 0.5) * 1.6; const c = G.Bot.corr(st.s + st.vs * 0.36, false), want = (c == null ? 0 : c) + off; if (Math.abs(want - x) > 0.25) { a = x; b = want; t0 = st.t; d = 0.09 + 0.05 * Math.sqrt(Math.abs(b - a)) + rng.next() * 0.08; next = t0 + d + 0.05; } else next = st.t + 0.08; }
      if (st.grounded && run.P.jump !== false && (st.t >= hop || G.Bot.wantJump(st, run.P))) { G.Physics.requestJump(st); if (st.t >= hop) { hop = st.t + 3 + rng.next() * 8; if (rng.next() < 0.5) drop = st.t + 0.3 + rng.next() * 0.3; } }
      x += 0.025 * Math.sin(st.t * 58);
    }
    st.drop = !st.grounded && st.t >= drop && st.t < drop + 0.6;
    G.RunSim.step(run, o.edge && st.t >= o.edge ? 1 : Math.round(G.clamp(G.Physics.aimSteer(st, run.P, x, 1, 1), -1, 1) * 20) / 20, { lethal: true, sens: 1 }, ev, fx); ev.length = fx.length = 0;
    if (st.alive) Ghost.sample(run, st); G.Track.ensure(st.s + 300); G.Track.trim(Math.min(st.s - 40, st.lastSafe.s - 2 * G.ROW));
  }
  G.RunSim.clock(run); if (run.timeLimit && st.alive) run.time = run.timeLimit; else Ghost.end(run, st); const R = run.ghostRec;
  return { mode, seed, tt: run.timeLimit, score: G.Scoring.score(run), dist: run.dist, time: run.time, t: st.t, revives: run.revives, unranked: run.unranked, endT: R.ended ? R.endT : null, n: R.pts.length / 3, pts: R.pts, P: run.P };
}
// the first of 60 seeds whose run lives long enough
const live = (name, mode, secs, o = {}) => { for (let k = 0; k < 60; k++) { const r = ride(mode, `RACE${k}`, o.revives ? 400 : secs * 1.2, o); if (r.t >= secs * 0.9 && r.revives === (o.revives || 0)) return Object.assign(r, { name }); } throw Error('no run of ' + secs + ' s: ' + name); };
const asRun = (r) => ({ mode: r.mode, seed: r.seed, timeLimit: r.tt, time: r.time, dist: r.dist, revives: r.revives, unranked: r.unranked, M: { mul: 0 }, bonus: r.score, P: r.P, ghostRec: { pts: r.pts, ended: r.endT != null, endT: r.endT } });
const runs = [['finger-classic-30', 'classic', 30], ['finger-classic-60', 'classic', 60], ['finger-classic-120', 'classic', 110], ['finger-classic-300', 'classic', 260], ['finger-hardcore-60', 'hardcore', 55], ['finger-rooftop-90', 'rooftop', 90], ['finger-nojump-60', 'nojump', 50], ['finger-precision-60', 'precision', 50],
  ...[30, 60, 90, 180].map((tt) => ['finger-timetrial-' + tt, 'timetrial', tt, { tt }]), ['revives-classic', 'classic', 70, { revives: 3 }], ['edge-classic', 'classic', 20, { edge: 20 }]].map((a) => live(...a));

// the largest difference between two ghosts read as the game reads them, 60 times a second
function apart(r, g) { const A = { pts: r.pts, n: r.n, endT: r.endT }, a = [0, 0, 0], b = [0, 0, 0], m = [0, 0, 0], end = g.cut ? (g.n - 1) / 10 : r.t; for (let t = 0; t < end; t += 1 / 60) { Ghost.at(A, t, a); Ghost.at(g, t, b); for (let j = 0; j < 3; j++) m[j] = Math.max(m[j], Math.abs(a[j] - b[j])); } return m; }
function there() { // and back: the facts, and a ghost beside the one that was recorded
  for (const r of runs) {
    const t0 = now(), t = Race.encode(asRun(r), { name: 'Admin', day: 20813 }), c = Race.decode(t), g = c.ghost, e = g ? apart(r, g) : [9, 9, 9], fine = Race.coder(Race.whole(t, 7 + Race.whole(t, 1).length)); fine.uni(6001); const level = fine.uni(8), lim = [[0.16, 0.06, 0.06], [0.26, 0.23, 0.08], [0.41, 0.5, 0.11], [0.71, 0.5, 0.15], [1.01, 0.6, 0.21]][level];
    ok('there and back: ' + r.name, c.ok && !c.lost && c.mode === r.mode && c.seed === r.seed && c.tt === (r.tt || 0) && c.score === r.score && c.dist === Math.floor(r.dist) && Math.abs(c.time - r.time) < 1e-5 && c.revives === r.revives && c.ranked === !r.unranked && c.name === 'Admin' && c.day === 20813 && Race.fits(c), JSON.stringify(c).slice(0, 200));
    ok('the ghost of ' + r.name, g && e.every((x, j) => x <= lim[j]) && (r.t < 120 ? level === Race.FINE : level >= Race.FINE) && (g.cut ? r.t > 150 && g.n > 1500 : g.n === r.n && (g.endT === null) === (r.endT === null)), JSON.stringify([level, e.map((x) => x.toFixed(2)), g && g.n, r.n])); ok('short: ' + r.name, t.length <= 840, t.length);
    // (exactly the facts are missing: the path in their place is no challenge, and not one of a newer version either. In 2.5.0 one in 25 was read as some other run)
    { const x = Race.decode(t[0] + t.slice(7 + Race.whole(t, 1).length)); ok('without its first part: ' + r.name, !x.ok && x.why === 'broken', JSON.stringify(x).slice(0, 200)); }
    console.log('  ' + r.name.padEnd(22), (r.t.toFixed(0) + ' s').padStart(6), (t.length + ' characters').padStart(15), ' off by at most', e.map((x) => x.toFixed(2)).join(' / '), 'm (s / x / h)', g && g.cut ? ` ghost of the first ${((g.n - 1) / 10).toFixed(0)} s` : '', ` ${(now() - t0).toFixed(0)} ms`);
  }
  const r = runs[0], none = Race.decode(Race.encode(Object.assign(asRun(r), { ghostRec: null }), {})); ok('a run without a ghost', none.ok && !none.lost && none.ghost === null && none.score === r.score && none.name === '');
}

// names: only what an account's name can hold (server: 3 to 20 of A-Z a-z 0-9 space _ . -)
function names() {
  const B = String.fromCodePoint, cases = [['Admin', 'Admin'], ['  doubleB  ', 'doubleB'], ['a.b_c-d 9', 'a.b_c-d 9'], ['a  b', 'a b'], ['a\nb\tc', 'abc'], ['a\u0000b\u0007c\u001bd', 'abcd'], ['\u202eevil\u202c', 'evil'], ['\u2067abc\u2069\u200f', 'abc'], ['a\u200b\u200db\ufeffc', 'abc'], ['e' + '\u0301'.repeat(50), 'e'], ['<b onclick=alert(1)>', 'b onclickalert1'], ['<img src=x onerror=alert(1)>', 'img srcx onerroraler'], ['&lt;script&gt;', 'ltscriptgt'], ['\u0623\u062d\u0645\u062f', ''], [B(0x1F600) + 'Max' + B(0x1F468) + '\u200d' + B(0x1F469), 'Max'], ['\ud83d', ''], ['\u3164\u2800', ''], ['x'.repeat(500), 'x'.repeat(20)], ['x'.repeat(19) + ' y', 'x'.repeat(19)], ['...', ''], [' _-. ', ''], [null, ''], [undefined, ''], [42, '42'], ['', '']];
  const run = asRun(runs.find((x) => x.name === 'finger-classic-30'));
  for (const [a, b] of cases) { const n = Race.name(a), c = Race.decode(Race.encode(run, { name: a })); ok('name ' + JSON.stringify(String(a)).slice(0, 40), n === b && c.ok && c.name === b && Race.name(n) === n, JSON.stringify([n, c.name, b])); }
}

// texts that have been sent stay readable: these were written once and are never written anew. If one of these checks fails, the
// format has changed, and that needs a new Race.V (the texts of the old one then have to be read as before)
const SENT = [
  ['Classic, about 30 s, the finest path', '10VpJl90nOR3bTZI4FUTY7fEF9njU6MDG5Xst23aslHI2z7mfa8BghMaC0V2UanIZYlRtrYobLoIXo4KLJTCF9boeCkCAGiyIu0qysPjcOVXf37pliXpmt1RXDr3wHqIiNMSlDVulL7RqbBbkTK2qW0yzFhsUG77mT9oAuOX1pA2xidMrtPHAMT6Q8Fr3XPdsklk017Y5PAjFABMdMv2PdPYPB9zHhuq7GBzYilbTfq9bMmJU2NPoaN1yEkRDqDNii3HLPWmxI', '["classic","FGR2C",0,2266,1511,3461,0,true,20813,"Admin","1.9","1kcydsc",false,290,false,"bw1xr1"]'],
  ['Time Trial of 30 s, no name', '10SFWXr8rCl183gbiQn3gKNNl0xl0dIYvqj3X3Scy36oNcJI7yAxnnxlRW3vY4Kk5vpkKCzncPQ02oETObp652ku0GWdzY7oBmUnt1X4Yf8KYSUxvaTb5MRfF6s0IT7K5SJG4fFJJQswFgPhGHZGOg8lM0PabkZBLOnCXsrflQJqJM3BX13A05JvbF2QWkqh1M7aSrzU8TuY4sjNojEJ0FdKjN9M2HlCFk2z3OUr6mFouBhb9dPtXFBuOXbHFcRxAN2e', '["timetrial","FTT30K0",30,2203,1521,3600,0,true,20813,"","1.9","1p6imkx",false,301,false,"1sduxhs"]'],
  ['with revives, unranked, a coarse path', '10eiDSa0qUqmQhAsgFUTYU1ExVdcwDch4LGCfSrJ0RQuOdD4uxspP5PkoEDtWTQKGOxbxPeMfhvExys2QFbuNCquHOPkxW8OJSCwR12tXU9fzeZG8JtTAqnsBFSRkyvbiwVdFholF2mRDKbRlrEiNhpQPvMWvgFuwVHKrVxWfY018Hnc1k9NCJ5yTnSXFhi79BzZVaW155WuTlRZnh1AjH2czWm7uPGmaeKPLbW2F5zYDOcEemxvdtp2H3cHNe9tXxCQz6OWBPY9EXk6pPxTWhzXhvzCKE1Y7fuscyfGeozq2PAvxTbjdXTSXviiJSPMWcYNJaY7mMi2CaePmq9HiW1Flpexb73g8A7Xb', '["classic","REV0C",0,4213,2876,6284,1,true,20813,"double B_2.0-x","1.9","1kcydsc",false,525,false,"c31n4w"]'],
  ['Rooftop, ten minutes, only the first part of the ghost', '10VCpaMCuXph84FDAdhXgrnDdgBvve2xAX30Qn5eX3MP74SyTtXc1vJDPejxeFVGoaTnwk27eVS3K3k3uNhgOc3mwHW4Cs3WE2kdIqwNTVo3380OJUBciJjVVtrGuWvZAEy7xfldC9qKVNr2LYlgwU4Hp9DyD5xRGXVmjbTRCs7NCJZRd0nIOjjRDf3ypZLV19O8kHE1u91a7QOi7FceRveDxsX55INvRSI1bZCPBrhVLnFcNIJlRKRWLDG5QQcy62hLVXuSHjgCLCohwieepoqzKVDFg6qvCgAMVPkuN6mLBOHW5Vv5ywWx5iN8NlQRqq9hpdfw24ONtXRgkGcOQw74wGC2igLsamsNcoPfxPoiX8n9u5ak8BJXjti3ocNQNF7vCMoKFc', '["rooftop","LINK600R",0,30076,44344,72000,0,true,20813,"A","1.9","1dj7xby",false,684,true,"1psw7o1"]'],
  ['the end lost on the way', '10Ws6ji4fdw2XwmoUDaOdxZAsHu5bzxbRwA8Fdk3zxYdt3HhbiV7wcl4Lhr1AlIaXmYqOfJkL3cuCiqVFbATOMA4ta', '["hardcore","FGR1H",0,5627,2000,3816,0,true,20813,"doubleB","1.9","12nu131",true,null,null,null]'],
];
const mark = (g) => (g ? G.hashStr(Array.from(g.pts, (v) => Math.round(v * 1000)).join()).toString(36) : null);
function sent() {
  for (const [name, t, want] of SENT) { const c = Race.decode(t); const got = c.ok ? [c.mode, c.seed, c.tt, c.score, c.dist, c.steps, c.revives, c.ranked, c.day, c.name, c.gen, c.ph, c.lost, c.ghost && c.ghost.n, c.ghost && c.ghost.cut, mark(c.ghost)] : [c.why]; ok('sent once, still read: ' + name, JSON.stringify(got) === want, JSON.stringify(got)); }
}

// the height: every sample within half a step, wherever the last digits of a number fall. (On half a step, a tunnel's roof at 2.9 m for
// one, writer and reader went on from different heights, and the ghost stayed a step beside its path until it landed)
function heights() {
  const rng = G.RNG('heights'); let worst = 0, at = '', n = 0;
  for (let k = 0; k < 4000; k++) {
    const q = Race.STEPS[k % 5][2], T = [0, 0], tiny = () => (rng.next() - 0.5) * (k % 2 ? 4e-13 : 4e-7); let h = 0;
    while (T.length < 60) { const m = 1 + Math.floor(rng.next() * 9), to = rng.next() < 0.3 ? 0 : Math.round(rng.next() * 30 - 8) * q / 2; for (let i = 1; i <= m; i++) T.push(h + (to - h) * i / m + tiny()); h = to; for (let i = Math.floor(rng.next() * 14); i > 0; i--) T.push(h + tiny()); }
    const io = Race.coder(); Race.height(io, T.length, q, Float64Array.from(T)); const got = Race.height(Race.coder(io.end()), T.length, q, null); for (let i = 0; i < T.length; i++) { n++; const d = Math.abs(got[i] - T[i]) / q; if (d > worst) { worst = d; at = `column ${k}, sample ${i}`; } }
  }
  ok('every height within half a step', worst < 0.5 + 1e-5, `${worst.toFixed(3)} steps off: ${at}`); console.log(`heights: ${n} samples, at most ${worst.toFixed(3)} of a step off`);
}

// LINKS=<file>: the messages the game makes of these runs go there, for the test on a Mac (tests/iphone/detect.js), and that is all
if (process.env.LINKS) {
  ctx.window = { PD_STANDALONE: true }; ctx.Online = { enabled: () => true, signedIn: () => true, st: { name: 'Admin' }, defaultForm: () => false };
  fs.writeFileSync(process.env.LINKS, JSON.stringify(runs.map((r) => ({ name: r.name, text: Race.invite(asRun(r)) })))); console.log(`links: ${runs.length} written`); process.exit(0);
}

// Apple's data detector, which makes the links in Messages, takes 600 letters and digits in a row for a part of an address, and 650 no
// more (tests/iphone/detect.js). A challenge was one row of up to 840: that of a run of more than about a minute and a half ended right
// behind "#race", and the friend got the course alone (up to 2.5.0)
function hyphens() {
  ctx.window = { PD_STANDALONE: true }; ctx.Online = { STAFF_RE: { test: () => false }, enabled: () => true, signedIn: () => true, st: { name: 'WMWMWMWMWMWMWMWMWMWM' }, defaultForm: () => false }; let row = 0, most = 0, bare = 0;
  for (const r of runs) for (const seed of [r.seed, 'A'.repeat(24)]) {
    const run = Object.assign(asRun(r), { seed }), said = Race.invite(run), link = said.split('\n')[1], text = link.split('#race=')[1], plain = text.replace(/-/g, ''), rows = text.match(/[^-]+/g).map((x) => x.length), c = Race.find(link), d = Race.decode(plain); row = Math.max(row, ...rows); most = Math.max(most, link.length); bare = Math.max(bare, plain.length);
    ok('no long row of letters in the link of ' + r.name, Math.max(...rows) <= 80 && /^[0-9A-Za-z]+(-[0-9A-Za-z]+)*$/.test(text), rows.join()); ok('the whole link of ' + r.name + ' with its hyphens', link.length <= 940, link.length);
    ok('the hyphens mean nothing: ' + r.name, c.ok && !c.lost && c.text === plain && c.seed === seed && c.score === r.score && c.name === 'WMWMWMWMWMWMWMWMWMWM' && JSON.stringify(Race.decode(text)) === JSON.stringify(d) && JSON.stringify(d.ghost.pts) === JSON.stringify(c.ghost.pts), c.why);
    // 2.5.0 read up to the first hyphen: course, score, time and name must be whole there
    { const c = Race.decode(text.split('-')[0]); ok('a page of 2.5.0 reads the facts: ' + r.name, c.ok && c.lost && c.score === r.score && c.seed === seed && c.name.length === 20, JSON.stringify(c)); }
    // Challenge back, and the address the page is given
    { const mine = Object.assign(Race.decode(plain), { text: plain }), back = Race.reply(Object.assign({}, c, { mine })), t = back.split('#race=')[1]; ok('Challenge back has them too: ' + r.name, Race.bare(t) === plain && Math.max(...t.match(/[^-]+/g).map((x) => x.length)) <= 80, t); }
  }
  ok('a long run uses the room a link has', most > 920, most); console.log(`hyphens: at most ${row} letters and digits in a row, a link has ${most} characters at most, ${bare} of them the text without its hyphens`);
  // what 2.5.0 sent has none, and is read as before
  const old = '10VpJl90nOR3bTZI4FUTY7fEF9njU6MDG5Xst23aslHI2z7mfa8BghMaC0V2UanIZYlRtrYobLoIXo4KLJTCF9boeCkCAGiyIu0qysPjcOVXf37pliXpmt1RXDr3wHqIiNMSlDVulL7RqbBbkTK2qW0yzFhsUG77mT9oAuOX1pA2xidMrtPHAMT6Q8Fr3XPdsklk017Y5PAjFABMdMv2PdPYPB9zHhuq7GBzYilbTfq9bMmJU2NPoaN1yEkRDqDNii3HLPWmxI'; { const c = Race.find('https://thetwinsagez-bit.github.io/prism-descent/race/?seed=FGR2C&mode=classic#race=' + old); ok('a link that 2.5.0 has sent', c && c.ok && !c.lost && c.ghost && c.text === old && Race.bare(Race.dress(old)) === old, JSON.stringify(c && { ok: c.ok, why: c.why, lost: c.lost })); }
  // hyphens that a messenger adds, changes or takes away
  const link = Race.invite(asRun(runs[1])).split('\n')[1], [at, t] = link.split('#race='), whole = (a) => { const c = Race.find(a); return c && c.ok && !c.lost && c.score === runs[1].score; };
  for (const [n, a] of Object.entries({ 'taken away': at + '#race=' + t.replace(/-/g, ''), 'doubled': at + '#race=' + t.replace(/-/g, '--'), 'one after every 30 letters': at + '#race=' + t.replace(/(.{30})/g, '$1-'), 'soft hyphens': at + '#race=' + t.replace(/(.{25})/g, '$1\u00ad'), 'soft hyphens, written out': at + '#race=' + t.replace(/(.{25})/g, '$1%C2%AD'), 'typographic ones': at + '#race=' + t.replace(/-/g, '\u2010'), 'typographic ones, written out': at + '#race=' + t.replace(/-/g, '%E2%80%91'), 'one at the end': link + '-', 'a line break behind each': at + '#race=' + t.replace(/-/g, '-%0A'),
    ...Object.fromEntries(['\u2012', '\u2013', '\u2014', '\u2015', '\u2212', '\ufe63', '\uff0d', '\u200c', '\u200d', '\u200e', '\u2060', '\ufeff', '\u00a0', '\u{1f517}', '\u000b', '\u000c', '\u001b', '\u007f'].flatMap((x) => { const n = 'as U+' + x.codePointAt(0).toString(16).padStart(4, '0'); return [[n, at + '#race=' + t.replace(/-/g, x) + x + x + 'Have fun!'], [n + ', written out', at + '#race=' + t.replace(/-/g, encodeURIComponent(x))]]; })), 'as %2D': at + '#race=' + t.replace(/-/g, '%2D') })) ok('hyphens ' + n, whole(a));
  delete ctx.window; delete ctx.Online;
}

// the game around it: the whole link with the longest name an account can have, the names of the game's staff, courses that have changed
function links() {
  const RE = eval('({ ' + /STAFF_RE: \{ test: .*?\} \}/.exec(fs.readFileSync(path.join(SRC, 'online.js'), 'utf8'))[0] + ' })').STAFF_RE; let most = 0; ctx.window = { PD_STANDALONE: true }; ctx.Online = { STAFF_RE: RE, enabled: () => true, signedIn: () => true, st: { name: 'WMWMWMWMWMWMWMWMWMWM' }, defaultForm: () => false };
  for (const r of runs) { const run = asRun(r), l = Race.at({ seed: 'A'.repeat(24), mode: run.mode, tt: run.timeLimit }).length + Race.encode(Object.assign({}, run, { seed: 'A'.repeat(24) }), { name: Race.me(), max: Math.max(400, Race.MAX - Race.at({ seed: 'A'.repeat(24), mode: run.mode, tt: run.timeLimit }).length) }).length, whole = Race.at({ seed: run.seed, mode: run.mode, tt: run.timeLimit }) + Race.pack(run), c = Race.find(whole); most = Math.max(most, l, whole.length); ok('the whole link of ' + r.name, l <= 940 && whole.length <= 940 && c && c.ok && !c.lost && c.name === 'WMWMWMWMWMWMWMWMWMWM', `${l} ${whole.length}`); }
  ok('a long run uses the room a link has', most > 900, most); console.log(`links: at most ${most} characters with the address`);
  const r = asRun(runs[0]), name = (n) => Race.decode(Race.encode(r, { name: n })).name; for (const [a, b] of [['Admin', 'Admin'], ['ADMIN', ''], ['admin2', ''], ['Moderator', ''], ['Prism Descent Team', ''], ['Supp0rt', ''], ['TheTwinSagez', ''], ['Zoe', 'Zoe'], ['Modesty', 'Modesty'], ['Devon', 'Devon']]) ok('a name that passes for the staff: ' + a, name(a) === b, name(a));
  delete ctx.window; delete ctx.Online;
  const c = Race.decode(Race.encode(r, {})); ok('its ghost may run here', Race.fits(c)); ok('other rules of the mode: not its ghost', !Race.fits(Object.assign({}, c, { ph: Ghost.paramHash(Object.assign({}, r.P, { speed0: (r.P.speed0 || 0) + 1 })) }))); ok('another course generator: not its ghost', !Race.fits(Object.assign({}, c, { gen: '1.8' })));
}

function broken() {
  const B = 'https://thetwinsagez-bit.github.io/prism-descent/', r = runs.find((x) => x.name === 'finger-classic-60'), t = Race.encode(asRun(r), { name: 'Admin', day: 20813 }), L = B + '?seed=' + r.seed + '&mode=classic#race=' + t, F = (a) => Race.find(a), same = (c) => c && c.ok && c.score === r.score && c.text === t.slice(0, c.text.length);
  ok('the link as it is', same(F(L))); ok('no challenge', F(B) === null && F(B + '?seed=ABC&mode=classic') === null && F(B + '?course=PC1.abc') === null && F(B + '#embrace=1') === null);
  for (const [n, a] of Object.entries({ '?fbclid at the end': L + '?fbclid=IwAR0abcDEF_123-xyz', '&fbclid at the end': L + '&fbclid=IwAR0abc', 'fbclid in the query': L.replace('#', '&fbclid=IwAR0abc#'), '# as %23': L.replace('#', '%23'), '= as %3D': L.replace('race=', 'race%3D'), 'both': L.replace('#race=', '%23race%3D'), 'twice': L + L, 'twice with a space': L + ' ' + L, 'twice with %20': L + '%20' + L, 'full stop behind': L + '.', 'bracket behind': L + ')', 'text behind': L + '%20Beat%20my%20run', 'line breaks inside': L.replace(/(.{76})/g, '$1%0A'), 'spaces inside': L.replace(/(.{60})/g, '$1 '), 'zero-width space inside': L.slice(0, 300) + '%E2%80%8B' + L.slice(300), 'behind a sign-in': B + '#access_token=abc&refresh_token=def&race=' + t, 'before a sign-in': L + '&access_token=abc&refresh_token=def', 'RACE': L.replace('#race', '#RACE'), 'the query lost': B + '#race=' + t, 'text letters glued on': L + 'abcdef', 'the first of two cut off': L.slice(0, 400) + ' ' + L })) { const c = F(a); ok(n, c && c.ok && c.score === r.score && c.seed === r.seed, JSON.stringify(c && { ok: c.ok, why: c.why })); }
  { const cut = [L.slice(0, L.indexOf('#') + 5), L.slice(0, L.indexOf('#') + 6)].map(F); ok('cut right behind the word race, with its = or without: a broken challenge, not none', cut.every((c) => c && !c.ok)); ok('no challenge', [B, B + '#races', B + '?seed=race', B + '#racer=1', B + '#rac'].every((a) => !F(a))); ok('#race by itself, which 2.5.0 left in the address bar after such a link: no challenge', ['#race', '?daily#race', '?debug=1#race', '#access_token=abc&race'].every((a) => !F(B + a))); }
  for (const [n, a] of Object.entries({ 'sign-in': B + '#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=magiclink', 'sign-in error': B + '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid' })) ok(n + ' is no challenge', F(a) === null);
  for (const x of ['Beat', 'beatme', '0', 'https', L, ' Beat me']) { const c = F(L + x); ok('the same challenge with ' + x.slice(0, 8) + ' glued on', c && c.ok && !c.lost && c.text === t && Race.decode(t + x).text === t, c && c.text.slice(-12)); } { const x = t.slice(0, 200), c = F(B + '#race=' + x); ok('a cut one keeps what has arrived', c.ok && c.lost && c.text === x); }
  // cut off at every place; one letter changed at every place; two swapped: either nothing is taken, or the facts are right and the ghost is said to be lost
  const facts = t.length - Race.whole(t, 7 + Race.whole(t, 1).length).length - 6, still = (c) => c.ok && c.lost && c.ghost === null && c.score === r.score && c.name === 'Admin' && c.seed === r.seed, sum = (list) => { const o = { 'nothing taken': 0, 'score without ghost': 0, 'called newer': 0, WRONG: 0 }; for (const [i, c] of list) o[!c.ok ? (c.why === 'newer' ? 'called newer' : 'nothing taken') : still(c) && i >= facts ? 'score without ghost' : 'WRONG']++; return o; };
  const say = (name, o) => { ok(name, !o.WRONG && !o['called newer'], JSON.stringify(o)); console.log(`${name}: ${JSON.stringify(o)}`); }; console.log(`the facts end after ${facts} of ${t.length} characters`);
  { const l = []; for (let i = 0; i < t.length; i++) l.push([i, Race.decode(t.slice(0, i))]); say('cut off at every place', sum(l)); ok('cut off anywhere behind the facts, the score arrives', l.slice(facts).every(([, c]) => still(c))); }
  { const l = []; for (let i = 0; i < t.length; i++) for (const x of 'A0z') if (t[i] !== x) l.push([i, Race.decode(t.slice(0, i) + x + t.slice(i + 1))]); say('one letter changed at every place', sum(l)); }
  { const l = []; for (let i = 0; i + 1 < t.length; i++) if (t[i] !== t[i + 1]) l.push([i + 1, Race.decode(t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2))]); say('two neighbours swapped at every place', sum(l)); }
  ok('all lower case, all upper case', !Race.decode(t.toLowerCase()).ok && !Race.decode(t.toUpperCase()).ok);
  // a newer format in the same frame; a mode, a length and a fineness this version does not know
  { const v = Race.V; Race.V = 2; const x = '2' + Race.part('abc') + 'whatever'; Race.V = v; ok('a newer format', Race.decode(x).why === 'newer' && Race.decode(x.replace('abc', 'abd')).why === 'broken'); }
  { const io = Race.coder(); io.uni(16, 9); for (let i = 0; i < 9; i++) io.uni(60000, 7); ok('a mode of a newer version', Race.decode('1' + Race.part(io.end()) + Race.part('')).why === 'newer'); }
  { const g = Ghost.gen; Ghost.gen = () => '1.10'; const x = Race.encode(asRun(r), {}); Ghost.gen = g; ok('a newer course generator', Race.decode(x).why === 'newer'); Ghost.gen = () => '1.8'; const y = Race.encode(asRun(r), {}); Ghost.gen = g; const c = Race.decode(y); ok('an older course generator: read, but its ghost may not run', c.ok && c.ghost && !Race.fits(c)); }
  { const io = Race.coder(); io.uni(6001, 100); io.uni(8, 7); const c = Race.decode(t.slice(0, facts) + Race.part(io.end())); ok('a fineness of a newer version: the score without the ghost', still(c)); }
  for (const x of [undefined, null, '', ' ', '1', 5, {}, [], 'race', '#race=', NaN, true, '1' + '0'.repeat(3999)]) { const c = Race.decode(x); ok('no text at all ' + String(x).slice(0, 10), c.ok === false && c.why === 'broken'); }
}

// a whole challenge with numbers chosen to hurt: the game's own writer, fed with nonsense (a forger can compute the check, so only
// the limits in the reader are left)
function forged(rnd) {
  const R = (n) => Math.floor(rnd() * n), pick = (a) => a[R(a.length)], big = () => pick([0, 1, 16777215, R(16777216), R(20000), R(3000)]);
  const steps = pick([0, 1, 12, 3600, 14400, 72000, 4320000, 16777215, R(80000)]), n = pick([0, 1, 2, 3, 300, 1200, 6000, R(6001)]), wild = rnd() < 0.6;
  const names = ['', 'A', '\u202e', '\u0301'.repeat(9), '<script>', '\ud83d\ude00', '\u0000', 'x'.repeat(20)], io = Race.coder();
  const c = { mode: pick(Race.MODES), seed: pick(['', 'ABC', 'Z'.repeat(24)]), tt: pick(Race.TIMES), gen: pick(['1.9', '1.9', '1.9', '1.9', '', '0', '9.9.9']), ph: pick(['0', 'zzzzzz', '1z141z3']), score: big(), dist: big(), steps, revives: R(4), ranked: rnd() < 0.5, day: R(65536), name: pick(names) };
  Race.facts(io, c); let tail = null; if (n) { const io = tail = Race.coder(), fine = R(8); io.uni(6001, n); io.uni(8, fine); if (Race.STEPS[fine]) {
    // every answer the reader can ask for, at random or at its limit
    const odd = () => { const k = R(5); if (k === 0) return io.uni(2, 1); if (k === 1) return io.uni(256, 255); if (k === 2) return io.uni(6001, R(6001)); if (k === 3) return io.big(16777215); return io.int('x' + R(6), pick([8190, -8190, 1, -1, 0]), 0.5, [0.5]); };
    if (wild) for (let i = 0, m = R(400); i < m; i++) odd();
    else { const pts = []; let s = 4, x = 0, h = 0, vs = 2 + rnd() * 10, vx = 0, vh = 0; const mad = rnd() < 0.5; for (let i = 0; i < n; i++) { pts.push(s, x, h); vx += (rnd() - 0.5) * (mad ? 6 : 0.4); vh += (rnd() - 0.5) * (mad ? 6 : 0.4); s += vs * (mad ? rnd() * 3 : 1); x += vx; h += vh; if (mad && rnd() < 0.01) s = Math.max(0, s - rnd() * 500); if (!mad) { x = Math.max(-5, Math.min(5, x)); h = Math.max(0, Math.min(8, h)); } } if (n > 1 && n < 1300) Race.path(io, n, fine, c, pts.concat([s, x, h]), rnd() < 0.5); }
  } }
  return '1' + Race.part(io.end()) + Race.part(tail === null ? '' : tail.end());
}
function sound(c, tell) { // is everything that came out something the game can take?
  if (c.ok === false) return ['broken', 'newer'].includes(c.why) || tell('why ' + c.why);
  if (c.ok !== true) return tell('ok ' + c.ok); const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  if (!Race.MODES.includes(c.mode) || !/^[A-Z0-9-]{1,24}$/.test(c.seed) || G.cleanSeed(c.seed) !== c.seed) return tell('course');
  if (!(c.mode === 'timetrial' ? Race.TIMES.includes(c.tt) : c.tt === 0) || !/^[0-9.]{1,7}$/.test(c.gen) || !/^[0-9a-z]{1,7}$/.test(c.ph)) return tell('rules');
  if (!int(c.score, 9999999) || !int(c.dist, 45e5) || !int(c.steps, 432e4) || !(c.time >= 0 && c.time <= 36000) || !int(c.revives, 3) || typeof c.ranked !== 'boolean' || !int(c.day, 65535)) return tell('numbers');
  if (typeof c.name !== 'string' || !/^[A-Za-z0-9 _.-]{0,20}$/.test(c.name) || Race.name(c.name) !== c.name) return tell('name ' + JSON.stringify(c.name));
  const g = c.ghost; if (typeof c.lost !== 'boolean' || (c.lost && g)) return tell('lost'); if (g === null) return true;
  if (!int(g.n, 6001) || g.n < 2 || g.pts.length !== g.n * 3 || !(g.endT === null || (Number.isFinite(g.endT) && g.endT >= 0 && g.endT <= 36000)) || typeof g.cut !== 'boolean') return tell('ghost');
  for (let i = 0; i < g.pts.length; i++) if (!Number.isFinite(g.pts[i]) || g.pts[i] < [0, -100, -30][i % 3] || g.pts[i] > [8e4, 100, 40][i % 3]) return tell('path ' + g.pts[i]);
  const o = [0, 0, 0]; for (const t of [0, 0.05, 1, g.n / 20, g.n / 10 - 0.15, g.n / 10, (g.endT || 5) - 1e-3, 1e4]) { Ghost.at(g, t, o); if (!o.every(Number.isFinite)) return tell('Ghost.at ' + t); }
  return true;
}
function fuzz() {
  let seed = Number(process.env.SEED || 1); const rnd = () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; let z = seed; z = Math.imul(z ^ (z >>> 16), 0x21f0aaad) >>> 0; z = Math.imul(z ^ (z >>> 15), 0x735a2d97) >>> 0; return ((z ^ (z >>> 15)) >>> 0) / 4294967296; };
  const R = (n) => Math.floor(rnd() * n), N = Number(process.env.FUZZ || 20000), base = runs.filter((r) => /-(30|60|90|120)$/.test(r.name)).map((r) => Race.encode(asRun(r), { name: 'Admin', day: 20813 }));
  let from = ''; const one = () => (from = base[R(base.length)]), score = new Map(base.map((t) => [t, Race.decode(t).score]));
  const any = () => { const k = R(5); return k < 3 ? Race.ABC[R(62)] : k === 3 ? String.fromCharCode(R(128)) : String.fromCodePoint(R(0x110000)); }, kinds = {
    'cut off': () => { const t = one(); return t.slice(0, R(t.length)); },
    'some letters changed': () => { const t = one().split(''); for (let i = 1 + R(4); i > 0; i--) t[R(t.length)] = any(); return t.join(''); },
    'a piece missing, doubled or moved': () => { const t = one(), a = R(t.length), b = a + 1 + R(40), k = R(3); return k === 0 ? t.slice(0, a) + t.slice(b) : k === 1 ? t.slice(0, b) + t.slice(a) : t.slice(b) + t.slice(a, b) + t.slice(0, a); },
    'random text': () => { let s = ''; for (let i = R(1200); i > 0; i--) s += any(); return s; },
    'random letters in a right frame': () => { let s = '', f = ''; for (let i = R(900); i > 0; i--) s += Race.ABC[R(62)]; for (let i = 1 + R(60); i > 0; i--) f += Race.ABC[R(62)]; return '1' + Race.part(f) + Race.part(s); },
    'right facts, then random letters in a right frame': () => { let s = ''; for (let i = R(900); i > 0; i--) s += Race.ABC[R(62)]; const t = one(); from = ''; return t.slice(0, 7 + Race.whole(t, 1).length) + Race.part(s); },
    'the same letter over and over, framed': () => { const t = one(); from = ''; return t.slice(0, 7 + Race.whole(t, 1).length) + Race.part(Race.ABC[R(62)].repeat(R(3700))); },
    'a real path with letters changed, framed anew': () => { const t = one(), h = Race.whole(t, 1), p = Race.whole(t, 7 + h.length).split(''); from = ''; for (let i = 1 + R(3); i > 0; i--) p[R(p.length)] = Race.ABC[R(62)]; return '1' + Race.part(h) + Race.part(p.join('')); },
    'real facts with letters changed, framed anew': () => { const t = one(), h = Race.whole(t, 1).split(''), p = Race.whole(t, 7 + h.length); from = ''; for (let i = 1 + R(3); i > 0; i--) h[R(h.length)] = Race.ABC[R(62)]; return '1' + Race.part(h.join('')) + Race.part(p); },
    'forged by the writer itself': () => forged(rnd),
  };
  const names = Object.keys(kinds), sum = {}; let worst = 0, wt = '', thrown = 0; const slow = Array.from({ length: 30 }, () => [0, '']);
  for (let i = 0; i < N; i++) {
    const kind = names[i % names.length]; let t; try { t = kinds[kind](); } catch (e) { t = null; sum[kind + ' (the forger failed)'] = (sum[kind + ' (the forger failed)'] || 0) + 1; }
    let c; const t0 = now(); try { c = Race.decode(t); } catch (e) { thrown++; ok('threw', false, kind + ' ' + e.message); continue; } const ms = now() - t0; if (ms > worst) { worst = ms; wt = kind; } if (ms > slow[slow.length - 1][0]) { slow[slow.length - 1] = [ms, t]; slow.sort((a, b) => b[0] - a[0]); }
    const s = sum[kind] || (sum[kind] = {}), whole = !!from && String(t).startsWith(from); // (nothing was lost: a letter changed into itself, or something added behind the end)
    const w = whole ? 'whole' : c.ok ? (c.ghost ? 'with a ghost' : 'without the ghost') : c.why; s[w] = (s[w] || 0) + 1; if (whole && !(c.ok && !c.lost)) ok('a whole text is taken', false, kind);
    if (from && !whole && c.ok && !(c.lost && c.score === score.get(from))) ok('a changed text gives other facts, or a ghost', false, kind + ' ' + t); from = '';
    sound(c, (m) => { ok('unsound: ' + m, false, kind + ' ' + String(t).slice(0, 80)); return false; });
    if (i % 9 === 0) { const a = 'https://x.y/?seed=A&mode=classic' + ['#', '%23', '&', '?', ''][R(5)] + 'race' + ['=', '%3D', ''][R(3)] + t + any() + any(), f = now(); let d; try { d = Race.find(a); } catch (e) { thrown++; ok('find threw', false, e.message); } if (now() - f > worst) { worst = now() - f; wt = 'find, ' + kind; } if (d) sound(d, (m) => ok('unsound: ' + m, false, 'find')); }
  }
  console.log(`\nfuzz: ${N} texts, thrown ${thrown}, longest ${worst.toFixed(1)} ms (${wt})`); for (const [k, v] of Object.entries(sum)) console.log('  ' + k.padEnd(50), JSON.stringify(v));
  // (the first figure holds whatever else the machine was doing: the thirty slowest once more, the best of five)
  { let m = 0; for (const [, t] of slow) { let b = 1e9; for (let i = 0; i < 5; i++) { const t0 = now(); Race.decode(t); b = Math.min(b, now() - t0); } m = Math.max(m, b); } console.log('  the thirty slowest again, best of five each: at most', m.toFixed(1), 'ms'); ok('no text takes long', m < 300, m); }
  ok('random texts are not taken', sum['random text'].broken === Math.ceil(N / names.length) || sum['random text'].broken === Math.floor(N / names.length), JSON.stringify(sum['random text'])); ok('no changed text gives a ghost', names.slice(0, 3).every((k) => !sum[k]['with a ghost']), JSON.stringify(sum));
  // an address stuffed with challenges that each cost the most time
  { const io = Race.coder(), r = runs[0]; Race.facts(io, { mode: 'classic', seed: 'A', gen: '1.9', ph: '0', score: 1, dist: 1, steps: 72000, revives: 0, ranked: true, day: 1, name: '' }); const p = Race.coder(); p.uni(6001, 6000); p.uni(8, 0); const t = '1' + Race.part(io.end()) + Race.part(p.end()), a = 'x' + ('#race=' + t).repeat(5000); const t0 = now(), c = Race.find(a); const ms = now() - t0; console.log('an address with 5,000 challenges of ten minutes each:', a.length, 'characters,', ms.toFixed(1), 'ms'); ok('a stuffed address', ms < 400, ms); }
}
sent(); there(); heights(); names(); hyphens(); links(); broken(); fuzz();
console.log(`race: ${good} passed, ${bad} failed`); process.exitCode = bad ? 1 : 0;
