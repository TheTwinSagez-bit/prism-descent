// Challenge a friend (2.5.0): a finished run as a link. A friend who opens it races the same course beside that run's ghost.
//
// THE LINK. The course stays in the query (?seed=…&mode=…), as in every
// seed link; the text made here goes behind the #, which a browser never sends to a server. It holds the score to beat, the
// facts of the run, the sender's name and the path of the ghost, in letters and digits: nothing that a messenger has to
// escape, takes for formatting or leaves out of the link.
//
//   #race= V  LL CCCC facts  LL CCCC path      V: version of the format, LL: length, CCCC: check value of V and what follows
//
// Between them stand hyphens, which mean nothing (Race.dress): one behind the facts, then one after every 60 characters. Apple's data
// detector, which makes the links in Messages and Mail, takes 600 letters and digits in a row for a part of an address, and 650 no more:
// it cut a challenge of 2.5.0 off right behind "#race" when the run was longer than about a minute and a half, and the friend got the
// course alone. Whoever reads a text leaves every hyphen out. (2.5.0 reads up to the first one: therefore none stands within the facts)
//
// The facts come first and are checked on their own: a link that lost its end on the way still brings the course and the score to
// beat, only without the ghost. What a messenger or a second pasted link adds behind it is ignored. The check values find what was
// cut off or changed on the way. They do not protect from a forged score: this file is public, and anybody can write a link with
// any score. So nothing from a link is ever booked, and decode() only returns numbers the game can take.
// V and the first LL CCCC stay as they are in every version, and hyphens mean nothing in any. Every number that both sides use (the tables, the steps, the odds) is
// part of the format: links that have been sent are read with them. Changing one needs a new V.
const Race = {
  V: 1, MAX: 940, // characters of a whole link at most: with a line of text beside it a message stays below 1,000
  FINE: 2, // the fineness (STEPS) a path begins with: a quarter shorter than with the finest, and off by 0.4 m along the track at most
  ABC: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  SEED: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-', // what cleanSeed leaves
  NAME: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 _.-', // the letters an account's name can have
  // a link carries the places in these lists: only ever add at the end (up to 16 modes and 8 of the others). What a list does not have is
  // from a newer version of the game
  MODES: ['classic', 'hardcore', 'timetrial', 'rooftop', 'nojump', 'precision'], TIMES: [30, 60, 90, 180],
  // how fine the path is, from the finest on: its steps in metres along the track, across it and up; and how far off the encoder
  // lets it be along and across (up: half a step). A run too long for the coarsest keeps the first part of its ghost
  STEPS: [[0.04, 0.1, 0.1], [0.06, 0.12, 0.14], [0.06, 0.15, 0.2], [0.12, 0.2, 0.28], [0.12, 0.28, 0.4]],
  OFF: [[0.15, 0.05], [0.25, 0.07], [0.4, 0.1], [0.7, 0.14], [1, 0.2]],

  // a run that is over, and what goes with it ({ name, day, max }) -> the text behind "#race="
  encode(run, more = {}) {
    const R = run.ghostRec, pts = R ? R.pts : [], n = Math.floor(pts.length / 3) - (R && R.ended ? 1 : 0), io = Race.coder(), c = Race.facts(io, {
      mode: run.mode, seed: String(run.seed), tt: run.timeLimit || 0, gen: Ghost.gen(), ph: Ghost.paramHash(run.P), score: Math.min(9999999, Scoring.score(run)), dist: Math.floor(run.dist), steps: Math.min(432e4, Math.round(run.time * 120)),
      revives: run.revives || 0, ranked: !run.unranked, day: more.day == null ? Math.floor(Date.now() / 864e5) : more.day, name: Race.name(more.name) });
    const head = Race.ABC[Race.V] + Race.part(io.end()), max = Math.min(more.max || 840, 3800) - head.length, make = (len, fine) => { const p = Race.coder(); p.uni(6001, len); p.uni(8, fine); Race.path(p, len, fine, c, pts, R.ended && len === n); return Race.part(p.end()); };
    if (n < 2) return head + Race.part('');
    // the path as fine as it fits. The time says where to begin (few runs need less than so many characters a second), so a long run
    // is not written five times over
    const last = Race.STEPS.length - 1, room = [6, 5, 4.5, 4, 3.6].map((r) => max / r * 10);
    let len = Math.min(n, Math.floor(room[last])), fine = Math.max(Race.FINE, room.findIndex((x) => x >= len)), t;
    while ((t = make(len, fine)).length > max && len > 50) if (fine < last) fine++; else len = Math.floor(len * Math.min(0.98, (max - 10) / t.length));
    return head + t;
  },
  // the text behind "#race=" -> { ok: true, mode, seed, tt, gen, ph, score, dist, steps, time, revives, ranked, day, name, ghost, lost }
  // (ghost as Ghost.at takes it, or null; lost: there was one, but it did not arrive; and text, as far as it was read), or { ok: false, why: 'broken' } (not even the
  // facts are whole), or { ok: false, why: 'newer' } (this page is older than the sender's)
  decode(text) {
    try {
      text = Race.bare(text).slice(0, 4000);
      const v = Race.ABC.indexOf(text[0] || ' '), head = Race.whole(text, 1); if (v < 1 || !head) return { ok: false, why: 'broken' };
      // (a text that has lost exactly its first part has the path in its place: longer than the facts can be, 68 characters, or not what these facts are written as)
      if (v === Race.V && head.length > 80) return { ok: false, why: 'broken' };
      const c = v > Race.V ? {} : Race.facts(Race.coder(head), {}); if (c.mode && c.tt != null) { const io = Race.coder(); Race.facts(io, Object.assign({}, c)); if (io.end() !== head) return { ok: false, why: 'broken' }; }
      if (!c.mode || c.tt == null || Race.age(c.gen) > Race.age(Ghost.gen())) return { ok: false, why: 'newer' };
      c.time = c.steps / 120; if (!c.seed || !c.gen || c.steps > 432e4 || c.score > 9999999 || c.dist > c.time * 125 + 1) return { ok: false, why: 'broken' };
      const tail = Race.whole(text, 7 + head.length); c.ghost = null; c.lost = tail !== '';
      if (tail) { const io = Race.coder(tail), len = io.uni(6001), fine = io.uni(8), g = len > 1 && Race.STEPS[fine] ? Race.path(io, len, fine, c) : null; if (g && Race.sane(c, g)) { c.ghost = Object.assign(g, { score: c.score, dist: c.dist }); c.lost = false; } }
      // no name that passes for the game's staff: no account can have one (but "Admin" is the developer's own)
      if (typeof Online === 'object' && c.name !== 'Admin' && Online.STAFF_RE.test(c.name)) c.name = '';
      return Object.assign({ ok: true, text: tail == null ? text : text.slice(0, 13 + head.length + tail.length) }, c); // (text: without what a messenger or the sender has written on to it)
    } catch (e) { return { ok: false, why: 'broken' }; }
  },
  part(body) { return Race.ABC[Math.floor(body.length / 62)] + Race.ABC[body.length % 62] + Race.check(Race.ABC[Race.V] + body) + body; },
  whole(text, i) { // the part that begins at place i, or null when it was cut off or changed
    const n = Race.ABC.indexOf(text[i] || ' ') * 62 + Race.ABC.indexOf(text[i + 1] || ' '), body = text.slice(i + 6, i + 6 + Math.max(0, n));
    return n >= 0 && body.length === n && Race.check(text[0] + body) === text.slice(i + 2, i + 6) ? body : null;
  },
  bare: (text) => String(text == null ? '' : text).replace(/-/g, ''),
  dress(text) { text = Race.bare(text); const n = 7 + (Race.whole(text, 1) || '').length; return [text.slice(0, n), ...(text.slice(n).match(/.{1,60}/g) || [])].join('-'); },
  check(s) { let h = hashStr(s), t = ''; for (let i = 0; i < 4; i++) { t += Race.ABC[h % 62]; h = Math.floor(h / 62); } return t; },
  age: (gen) => gen.split('.').reduce((n, x, i) => n + x / 1000 ** i, 0), // '1.9' < '1.10' < '2.0'

  // ---- the link
  // the runs that can be sent: a course that a link can bring, a second of positions at least, no developer tools
  can(run) { return !!run && UI.seedLinkable(run.mode) && !run.debugUsed && !!run.ghostRec && run.ghostRec.pts.length >= 33; },
  // the address up to the text. race/ is a small page of its own (tools/build.js): it has the preview for the message and goes on to
  // the game. The one-file copy has none beside it, so its links lead to the public one
  at(c) {
    const home = window.PD_STANDALONE || !/^https?:$/.test(location.protocol) ? 'https://thetwinsagez-bit.github.io/prism-descent/race/' : new URL('race/', pageUrl()).href;
    return `${home}?seed=${encodeURIComponent(c.seed)}&mode=${c.mode}${c.tt ? '&tt=' + c.tt : ''}#race=`;
  },
  // (without its hyphens, for which room is left)
  pack(run) { return Race.encode(run, { name: Race.me(), max: Math.max(400, Math.floor((Race.MAX - 1 - Race.at({ seed: run.seed, mode: run.mode, tt: run.timeLimit }).length) * 60 / 61)) }); },
  // the name that goes with it: the account's own one, never a default one ("player-0a1b2c3d")
  me() { const n = Online.enabled() && Online.signedIn() ? Race.name(Online.st.name) : ''; return Online.enabled() && Online.defaultForm(n) ? '' : n; },
  // the challenge in an address (with its text), or null when there is none. A messenger may write # as %23, break a long link with
  // spaces, line breaks or hyphens of its own, turn a hyphen into a dash or add to the link (every sign beyond
  // the plain ones is left out; in the address bar it is written out, as %E2%80%93), and a link pasted twice stands twice in one address: the first one that
  // is whole counts, else the best
  find(address) {
    const re = /(?:[#?&]|%23|%26)race(?:=|%3D)([0-9A-Za-z-]*)/gi; let s = String(address).slice(0, 9000).replace(/%(?:[01][0-9A-F]|20|2D|7F|[C-F][0-9A-F](?:%[89AB][0-9A-F])+)|[^\x21-\x7e]/gi, ''), best = null;
    // cut right behind the word: race/ adds the = by now, but the offline copy of 2.5.0 opens a link once without it. (Only behind a course:
    // of such a link 2.5.0 left #race by itself in the address bar, and nobody opens a challenge with that)
    if (/(?:[#?&]|%23|%26)race$/i.test(s) && /[?&]seed=/i.test(s)) s += '=';
    for (let i = 0, m; i < 4 && (m = re.exec(s)); i++) { const c = Object.assign({ text: Race.bare(m[1]) }, Race.decode(m[1])); if (c.ok && !c.lost) return c; if (!best || (c.ok && !best.ok)) best = c; }
    return best;
  },
  // may its ghost run here? Only on the course it was made on: the same generator and the same rules, as Ghost.begin asks of a stored one
  fits(c) { return c.gen === Ghost.gen() && c.ph === Ghost.paramHash(Object.assign({}, TRACK_DEFAULTS, MODES[c.mode].params(Save.data.settings, null))); },

  // ---- the challenge that is open, and the last one, which the menu keeps
  KEY: SAVE_KEY + '-race', KEEP: 7 * 864e5,
  on: null, // the open one: what decode() returns, and with it text, mine (the own best run on it, as a challenge too) and why there is no ghost (miss)
  text: '', // what this page was opened with
  wait: false, // it was opened with one of a newer version: the address keeps it until a run is started, for the page after the update or a reload
  // when the page starts, before anything else reads the address (Online.takeRedirect): the challenge in it, or null. It stays there as
  // long as it is open, so a reload, a tab the phone has thrown away and "Open in Safari" in a messenger's own browser all find it
  // again. Only what does not belong to it is taken out (a sign-in behind it, for one). Of a broken one the query stays, if it is
  // whole (every link has the mode behind the seed): its course can still be raced, like that of any seed link
  take() {
    const c = Race.find(location.href); Race.text = c ? c.text : ''; Race.wait = !!c && c.why === 'newer';
    window.addEventListener('hashchange', Race.other);
    if (c) Race.put(c);
    return c;
  },
  put(c) { // the address with this challenge in it, or (null) with none
    try {
      const u = new URL(location.href), q = u.searchParams; if (!c || c.ok || (c.why === 'broken' && !UI.seedLinkable(q.get('mode')))) for (const k of ['seed', 'mode', 'tt', 'race']) q.delete(k);
      if (c && c.ok) { q.set('seed', c.seed); q.set('mode', c.mode); if (c.tt) q.set('tt', c.tt); }
      u.hash = c && c.why !== 'broken' ? 'race=' + Race.dress(c.text) : ''; history.replaceState(history.state, '', u.pathname + u.search + u.hash); // (the state stays: a page reloaded in a run finds its mark there, Main.boot)
    } catch (e) { /* file:// or sandboxed frames may refuse; harmless */ }
  },
  // another challenge on the same course differs only behind the #: the browser stays on this page then, and only says so
  other() { const n = Race.find(location.href), is = !!n && n.text !== Race.text; if (is) location.reload(); return is; },
  // the menu is open: the plain address again (also on the entry the browser went back to when a run was left)
  tidy() { if (UI.current === 'menu' && !Race.wait && /[#&]race=/.test(location.hash)) Race.put(null); },
  // from the link (`first`: the first screen of this page, and kept from now on) or from the menu
  open(c, first) {
    if (first) { const k = Race.last(); c.mine = k && k.text === c.text ? k.mine : null; c.at = Date.now(); if (!(c.name && c.name === Race.me()) && !Race.sent().includes(c.text.slice(0, 7))) Race.keep(c); } // (not one's own link, opened to look at it)
    c.miss = c.ghost && !Race.fits(c) ? 'gen' : c.ghost ? '' : 'cut'; if (c.miss) c.ghost = null;
    Race.on = c; UI.show('race', { first });
  },
  keep(c) { Store.set(Race.KEY, { text: c.text, at: c.at, mine: c.mine ? c.mine.text : '', sent: Race.sent() }); },
  // the last links that this device has sent, by their first seven characters (V, LL and CCCC: also when the end is lost). A guest's
  // own ones carry no name to know them by
  sent() { const k = Store.get(Race.KEY); return k && Array.isArray(k.sent) ? k.sent : []; },
  last() { // the last challenge that was opened from a link: for a week, then it goes (what has been sent is still known)
    const k = Store.get(Race.KEY), read = (t) => { const c = t ? Race.decode(t) : null; return c && c.ok ? Object.assign(c, { text: t }) : null; }; if (!k || !k.text) return null;
    if (!(Date.now() - k.at < Race.KEEP)) { Store.set(Race.KEY, { sent: Race.sent() }); return null; }
    const c = read(k.text); return c ? Object.assign(c, { at: k.at, mine: read(k.mine) }) : null;
  },
  wipe() { Store.del(Race.KEY); },

  // ---- racing
  go() {
    const S = Save.data.settings; if (!S.tutorialDone) { S.tutorialDone = true; Save.touch(); } // (its three lines stood on the screen; How to play stays in the menu)
    Main.startRun(Race.on.mode, { race: Race.on });
  },
  // each once in a run: the ghost's run is over; the ghost is overtaken; the score to beat is passed (UI.updateHud, every frame)
  watch(run, score) {
    const c = run.race, g = run.ghost; if (Main.state !== 'playing' || !run.st.alive) return;
    if (g && !run.raceOut) { const end = g.cut ? (g.n - 1) * Ghost.RATE : g.endT; if (end != null && run.st.t >= end) { run.raceOut = true; UI.pop(g.cut ? 'The ghost ends here' : `${Race.Who(c)} crashed!`); } }
    // the first time the ghost is overtaken, once it has been ahead (not in the first seconds, when the two roll side by side)
    if (g && !run.raceOut && !run.raceBy && Render.ghost && run.st.t > 3) { const d = run.st.s - Render.ghost[0]; if (d <= -3) run.raceBehind = true; else if (d >= 1 && run.raceBehind) { run.raceBy = true; UI.pop(`You passed ${Race.who(c)}!`); } }
    if (!run.racePast && score > c.score) { run.racePast = true; UI.pop(Race.goal(c, score), true); Sound.play('record'); }
  },
  // a run that is over, or waits on the revive offer of a page the phone may throw away: the best one is kept, ready to be sent
  done(run) {
    const c = run.race, score = c ? Scoring.score(run) : 0; if (!(score > 0) || !Race.can(run)) return;
    { const k = Race.last(); if (k && k.text === c.text && k.mine && !(c.mine && c.mine.score >= k.mine.score)) c.mine = k.mine; } // (another tab may have done better meanwhile)
    if (c.mine && c.mine.score >= score) return;
    try { const text = Race.pack(run), m = Race.decode(text), k = Store.get(Race.KEY); if (!m.ok) return; c.mine = Object.assign(m, { text }); if (k && k.text === c.text) Race.keep(c); } catch (e) { Log.err(e, 'race'); }
  },

  // ---- words
  who: (c) => c.name || 'your friend', Who: (c) => c.name || 'Your friend',
  mode: (c) => MODES[c.mode].name + (c.tt ? ` ${c.tt}s` : ''),
  goal: (c, score) => (score > c.score ? `${fmtNum(c.score)} beaten!` : `Beat ${fmtNum(c.score)}`),
  gap: (c, d) => [d === 0 ? 'Level with' : `${fmtNum(Math.abs(d))} m ${d > 0 ? 'ahead of' : 'behind'}`, Race.who(c)],
  short(c, score) { const d = score - c.score; return d ? `${fmtNum(Math.abs(d))} ${d > 0 ? 'ahead of' : 'short of'} ${Race.who(c)}` : `Level with ${Race.who(c)}`; },
  // the message: what it is about, and the link on a line of its own at the end
  invite: (run) => `I scored ${fmtNum(Scoring.score(run))} in Prism Descent. Can you beat it?\n${Race.at({ seed: run.seed, mode: run.mode, tt: run.timeLimit })}${Race.dress(Race.pack(run))}`,
  reply(c) {
    const a = fmtNum(c.mine.score), b = fmtNum(c.score);
    return `${c.mine.score > c.score ? `I beat your ${b} with ${a}. Your turn!` : c.mine.score === c.score ? `I got ${a}, exactly like you. Rematch?` : `I got ${a} against your ${b}. Rematch?`}\n${Race.at(c)}${Race.dress(Race.signed(c.mine))}`;
  },
  // the own run was made into a text when it ended. The name in it goes along only as long as that account is signed in here: not after
  // signing out, not after the account was deleted, not when somebody else plays on this device since (2.5.1)
  signed(m) { if (!m.name || m.name === Race.me()) return m.text; const io = Race.coder(); Race.facts(io, Object.assign({}, m, { name: '' })); return m.text[0] + Race.part(io.end()) + m.text.slice(7 + Race.whole(m.text, 1).length); },
  // the system's sheet on a phone or tablet (it opens only in the tap itself), the clipboard elsewhere. The link stands in the text: given
  // beside it (`url`), "Copy" in the sheet of an iPhone takes the text alone, and Messages has cut the course off (reported by others)
  async send(b, text) {
    { const h = text.slice(text.lastIndexOf('=') + 1).slice(0, 7), k = Store.get(Race.KEY); Store.set(Race.KEY, Object.assign({}, k, { sent: [h, ...Race.sent().filter((x) => x !== h)].slice(0, 12) })); }
    if (App.text(text)) return;
    if (UI.touchOnly() && navigator.share && (await UI.sheet({ text })) !== 'none') return;
    UI.said(b, (await copyText(text)) ? 'Link copied' : 'Copy failed');
  },
  sendBack: (c, cls = '') => (c.mine ? el('button', { class: 'btn' + cls, id: 'race-send', onclick: (e) => Race.send(e.currentTarget, Race.reply(c)) }, 'Challenge back') : null),

  // ---- the facts. The same lines write (io has no text: every call returns what it was given) and read (it returns what the text says)
  facts(io, c) {
    c.mode = Race.MODES[io.uni(16, Race.MODES.indexOf(c.mode))]; c.seed = io.str(Race.SEED, 24, c.seed); c.tt = c.mode === 'timetrial' ? Race.TIMES[io.uni(8, Race.TIMES.indexOf(c.tt))] : 0;
    c.gen = io.str('0123456789.', 7, c.gen); const h = parseInt(c.ph, 36); c.ph = (io.uni(65536, Math.floor(h / 65536)) * 65536 + io.uni(65536, h % 65536)).toString(36);
    c.score = io.big(c.score); c.dist = io.big(c.dist); c.steps = io.big(c.steps); c.revives = io.uni(4, c.revives); c.ranked = !!io.uni(2, c.ranked ? 1 : 0); c.day = io.uni(65536, c.day);
    c.name = Race.name(io.str(Race.NAME, 20, c.name));
    return c;
  },
  // a name as an account can have it: at most 20 of these 66 letters, one of them a letter or digit. No other can be written in a
  // link: no control, direction or invisible characters, no accents, no emoji, no HTML
  name(s) { s = String(s || '').replace(/[^\w .-]/g, '').replace(/ +/g, ' ').trim().slice(0, 20).trim(); return /[A-Za-z0-9]/.test(s) ? s : ''; },
  // a path the game can take: none that jumps, leads away for good or runs for hours, whoever wrote the text. (Real runs: up to 11.4 m
  // in a sample, 60 m beside the course after a fall off its side with the key held, 16 m below it and 10 m above)
  sane(c, g) {
    const all = Math.floor(c.steps / 12) + 1, n = g.n - (g.endT == null ? 0 : 1); if (n > all || (g.endT != null && n < all - 1)) return false; // (a crash on the very step of a sample takes its place)
    g.cut = g.endT == null && n < all; // the path ends before the run did
    for (let i = 0, back = 0; i < g.n; i++) {
      const s = g.pts[i * 3], d = i ? s - g.pts[i * 3 - 3] : 0, x = g.pts[i * 3 + 1], h = g.pts[i * 3 + 2];
      if (!(s >= 0 && d < 13 && x > -100 && x < 100 && h > -30 && h < 40) || (d < -0.5 && ++back > 3)) return false;
    }
    return true;
  },

  // ---- the path: `len` samples 0.1 s apart as Ghost takes them (distance s, place across x, height h), then the crash
  path(io, len, fine, c, pts, crash) {
    const col = (j) => { if (io.read) return null; const a = new Float64Array(len); for (let i = 0; i < len; i++) a[i] = pts[i * 3 + j]; return a; }, S = col(0), back = [0], Q = Race.STEPS[fine], OFF = Race.OFF[fine];
    if (S) for (let i = 1; i < len && back.length < 4; i++) if (S[i] < S[i - 1]) back.push(i); // a revive has set the sphere back: s and x start anew there
    for (let i = 1, n = io.uni(4, back.length - 1); i <= n; i++) back[i] = io.uni(6001, back[i]);
    const s = Race.curve(io, 's', len, Q[0], back, S, OFF[0], 0), x = Race.curve(io, 'x', len, Q[1], back, col(1), OFF[1], fine ? 0.1 : 0), h = Race.height(io, len, Q[2], col(2)), out = new Float32Array(len * 3 + 3), e = len * 3;
    for (let i = 0; i < len; i++) { out[i * 3] = s[i]; out[i * 3 + 1] = x[i]; out[i * 3 + 2] = h[i]; }
    if (!io.uni(2, crash ? 1 : 0)) return { pts: out.subarray(0, e), n: len, endT: null };
    for (let j = 0; j < 3; j++) out[e + j] = out[e + j - 3] + 0.05 * io.int('c' + j, io.read ? 0 : Math.round((pts[e + j] - out[e + j - 3]) * 20), 0.5, [0.8, 0.8, 0.7, 0.7, 0.7, 0.6, 0.4, 0.1]);
    return { pts: out, n: len + 1, endT: c.steps / 120 };
  },
  // s and x, sample by sample: a guess from the last two movements (v, and w before it), and the correction it needs, mostly none, in
  // steps of q. at: the situation, as each has its own odds; P: the odds that a correction is needed; M: that it is larger than 1, 3, 7 …
  CURVE: {
    // along the track the speed is nearly even, and a change of it (a boost, a landing) dies away. at: how long since the last correction
    s: { guess: (v, w) => v + 0.7 * (v - w), at: (v, w, z) => (z < 2 ? z : z < 4 ? 2 : z < 8 ? 3 : z < 16 ? 4 : 5), P: [0.01, 0.05, 0.07, 0.17, 0.16, 0.01], M: [0.15, 0.5, 0.45, 0.01] },
    // across it follows a finger: still, coming to rest, or on its way. at: how much it moves
    x: { guess: (v, w, q) => (Math.abs(v) < q && Math.abs(w) < q ? 0 : v * w >= 0 && Math.abs(v) < Math.abs(w) ? 0.6 * v - 0.1 * w : 1.2 * v - 0.7 * w), at: (v, w) => { const a = Math.abs(v) + Math.abs(v - w); return (a > 0.05) + (a > 0.15) + (a > 0.3) + (a > 0.6) + (a > 1.1); }, P: [0.12, 0.45, 0.72, 0.75, 0.82, 0.88], M: [0.6, 0.35, 0.08, 0.04] },
  },
  curve(io, kind, len, q, back, T, off, free) {
    const G = Race.CURVE[kind], along = kind === 's', o = new Float64Array(len); let r = 0, v = 0, w = 0, z = 0, K = null;
    for (let i = 0; i < len; i++) {
      if (back.includes(i)) { // the start of the run (always the same place), or the place after a revive; and the speed there
        r = along ? (i ? io.big(T && Math.round(T[i] * 20)) / 20 : 4) : i ? (io.uni(601, T && clamp(Math.round(T[i] * 20) + 300, 0, 600)) - 300) / 20 : 0;
        v = w = along ? io.uni(256, T && clamp(Math.round((T[Math.min(i + 1, len - 1)] - T[i]) * 20), 0, 255)) / 20 : 0; z = 0;
        if (T) K = Race.fit(G, T, q, i, back.find((b) => b > i) || len, r, v, off, free);
      } else { const d = G.guess(v, w, q), at = G.at(v, w, z), k = io.int(kind + at, K && K[i], G.P[at], G.M); w = v; v = d + k * q; r += v; z = k ? 0 : z + 1; }
      o[i] = r;
    }
    return o;
  },
  // the height, piece by piece: 0 on the ground, 1 level (a roof), 2 a straight slope, 3 a flight, 4 a flight with a fast fall
  BEND: [0, 0, 0, 0.3762, 0.978], // gravity across the course's slope, in metres per sample and sample
  // the odds of: what comes after what; how long; how far up or down (a slope of one sample, a longer one, flights of 3, 5 and more samples)
  PT: [[0.01, 0.01, 0.73, 0.96], [0.03, 0.01, 0.88, 0.98], [0.2, 0.09, 0.7, 0.98], [0.32, 0.02, 0.98, 0.7], [0.27, 0.02, 0.98, 0.7], [0.99, 0.3, 0.7, 0.97]],
  PN: [[0.93, 0.86, 0.91, 0.7, 0.52, 0.2, 0.06], [0.99, 0.85, 0.83, 0.02], [0.13, 0.05], [0.99, 0.55, 0.04, 0.01], [0.99, 0.05]],
  PD: [[0.88, 0.73, 0.44, 0.05], [0.97, 0.99, 0.76, 0.63, 0.04], [0.95, 0.94, 0.67, 0.26, 0.06], [0.89, 0.8, 0.62, 0.52, 0.24, 0.03], [0.94, 0.86, 0.73, 0.64, 0.3, 0.03]],
  height(io, len, q, T) {
    const o = new Float64Array(len), list = T && Race.pieces(T, q); let a = 0, was = 5;
    for (let i = 0, j = 0; i < len - 1; j++) {
      const g = list ? list[j] : [0, 1, 0]; let t = 0; while (t < 4 && !io.bit('t' + was + t, g[0] === t, Race.PT[was][t])) t++;
      const n = Math.min(len - 1 - i, io.num('n' + t, g[1] - 1, Race.PN[t]) + 1), D = t === 2 ? +(n > 1) : n < 4 ? 2 : n < 6 ? 3 : 4; if (!t) a = 0;
      const b = t < 2 ? a : a + io.int('d' + D, g[2], 0.96, Race.PD[D]);
      for (let m = 1; m <= n; m++) o[i + m] = (a + (b - a) * m / n) * q + Race.BEND[t] / 2 * m * (n - m);
      i += n; a = b; was = t;
    }
    return o;
  },

  // ---- an adaptive range coder: each yes or no is written with the odds it has had so far in the same situation (k), so what
  // happens often costs a fraction of a bit. Whole numbers below 2^53, and odds made with + - * / only: every browser gets the same
  coder(text) {
    const R5 = 916132832, R6 = 56800235584, read = text != null, out = [], seen = {}; // 62^5, 62^6
    let low = 0, range = R6, at = 0; // (reading: low is how far the text lies above the lower end)
    const next = () => (at < text.length ? Math.max(0, Race.ABC.indexOf(text[at++])) : 0);
    const put = () => { if (low >= R6) { low -= R6; let i = out.length - 1; while (out[i] === 61) out[i--] = 0; out[i]++; } out.push(Math.floor(low / R5)); low = (low % R5) * 62; };
    const take = (from, size) => { low += read ? -from : from; range = size; while (range < R5) { if (read) low = low * 62 + next(); else put(); range *= 62; } };
    if (read) for (let i = 0; i < 6; i++) low = low * 62 + next();
    const io = {
      read,
      bit(k, b, p) {
        const c = seen[k] || (seen[k] = [p, 5]), r = Math.floor(range * c[0]);
        if (read) b = low < r; if (b) take(0, r); else take(r, range - r);
        c[0] = clamp(c[0] + ((b ? 1 : 0) - c[0]) / c[1], 0.004, 0.996); if (c[1] < 40) c[1]++;
        return !!b;
      },
      uni(n, v) { const r = Math.floor(range / n); if (read) v = Math.min(n - 1, Math.floor(low / r)); take(v * r, v === n - 1 ? range - v * r : r); return v; }, // 0 … n - 1, all equally likely
      num(k, v, P) { // from 0 (to 8190): how many binary digits, then the digits (the first two have odds of their own)
        let e = 0, r = 1; while (e < 12 && io.bit(k + e, v + 1 >= 2 << e, P[e] || 0.05)) e++;
        for (let i = e - 1; i >= 0; i--) { const b = (v + 1) >> i & 1; r = 2 * r + (e - i < 3 ? +io.bit(k + '.' + e + (e - i === 2 ? r % 2 : ''), b, 0.45) : io.uni(2, b)); }
        return r - 1;
      },
      int(k, v, p, P) { if (!io.bit(k + 'z', !!v, p)) return 0; const m = io.uni(2, v < 0 ? 1 : 0), a = io.num(k, Math.abs(v) - 1, P) + 1; return m ? -a : a; }, // around 0
      big(v) { const e = io.uni(25, 32 - Math.clz32(v)), p = 1 << e - 1; return e ? p + io.uni(p, v - p) : 0; }, // below 2^24
      str(abc, max, s = '') { const n = io.uni(max + 1, s.length); let t = ''; for (let i = 0; i < n; i++) t += abc[io.uni(abc.length, Math.max(0, abc.indexOf(s[i])))]; return t; },
      // the shortest text that is still told apart from every other
      end() { for (let u = R6; ; u /= 62) { const v = Math.ceil(low / u) * u; if (v < low + range) { low = v; break; } } while (low > 0) put(); while (out[out.length - 1] === 0) out.pop(); return out.map((d) => Race.ABC[d]).join(''); },
    };
    return io;
  },

  // ---- only the encoder's: of all the ways to stay within the tolerance, a cheap one. Free to change, links stay readable
  // the corrections of a curve from sample `from` to `to`: the 8 cheapest ways are followed from sample to sample. `free`: how much of
  // its movement in 0.1 s x may be off as well (0.1: ten milliseconds early or late in a quick swipe)
  fit(G, T, q, from, to, r0, v0, off, free) {
    const K = [], cost = G.cost || (G.cost = G.P.map((p) => Array.from({ length: 80 }, (_, k) => (k ? 1.75 - Math.log2(p) + 1.75 * Math.log2(k + 0.4) : -Math.log2(1 - p))))); // about how many bits a correction takes
    let few = [{ c: 0, r: r0, v: v0, w: v0, k: 0, z: 0, p: null }];
    for (let i = from + 1; i < to; i++) {
      const by = new Map(), o = off + 1e-9 + (free && free * Math.max(Math.abs(T[i] - T[i - 1]), i + 1 < to ? Math.abs(T[i + 1] - T[i]) : 0)); let top = Infinity;
      for (const b of few) {
        const d = G.guess(b.v, b.w, q), n = b.r + d, C = cost[G.at(b.v, b.w, b.z)]; let lo = Math.ceil((T[i] - o - n) / q), hi = Math.floor((T[i] + o - n) / q); if (lo > hi) lo = hi = Math.round((T[i] - n) / q);
        for (let mid = clamp(0, lo, hi), k = Math.max(lo, mid - 3); k <= hi && k <= mid + 3; k++) { // (a larger correction than needed never pays)
          const c = b.c + (C[Math.abs(k)] || 20); if (c > top + 12) continue; if (c < top) top = c;
          const v = d + k * q, r = b.r + v, key = Math.round(r / q) * 4096 + Math.round(v / q * 2), x = by.get(key); if (!x || c < x.c) by.set(key, { c, r, v, w: b.v, k, z: k ? 0 : b.z + 1, p: b });
        }
      }
      few = [...by.values()]; if (few.length > 8) few = few.sort((a, b) => a.c - b.c).slice(0, 8);
    }
    let b = few.reduce((a, x) => (x.c < a.c ? x : a)); for (let i = to - 1; b.p; b = b.p) K[i--] = b.k;
    return K;
  },
  // the pieces of the height, [kind, samples, steps up or down]: the cheapest way from the first sample to the last with every one within half a step
  pieces(T, q) {
    const len = T.length, off = q / 2 + 1e-9, V = Array.from(T, (h) => Math.round(h / q)), lg = Math.log2, at = Array.from({ length: len }, () => []);
    const ct = Race.PT.map((P) => { let c = 0; return [0, 1, 2, 3, 4].map((t) => { const r = t < 4 ? c - lg(P[t]) : c; if (t < 4) c -= lg(1 - P[t]); return r; }); });
    const cn = Race.PN.map((P) => (n) => { let c = 0, e = 0; while (n >= 2 << e) { c -= lg(P[e] || 0.05); e++; } return c - lg(1 - (P[e] || 0.05)) + e; }), cd = (d) => (d ? 1.9 + 1.7 * lg(Math.abs(d) + 0.5) : 4);
    let far = 0, price = 0; at[0].push({ c: 0, t: 5, p: null, i: 0 });
    for (let i = 0; i < len - 1; i++) {
      const from = at[i].filter(Boolean); if (!from.length || (i < far && from.every((f) => f.c > price))) continue; // (a longer piece has passed here for less)
      const go = (t, j, d) => { const w = cn[t](j - i) + (t > 1 ? cd(d) : 0); for (const f of from) { if (t < 2 && f.t === t) continue; const c = f.c + ct[f.t][t] + w, o = at[j][t]; if (!o || c < o.c) { at[j][t] = { c, t, p: f, i: j, d }; if (j > far || (j === far && c < price)) { far = j; price = c; } } } };
      for (const t of [0, 1]) { const L = t ? V[i] * q : 0; let j = i; while (j + 1 < len && Math.abs(T[j + 1] - L) <= off) j++;
        // (it ends only where writer and reader go on from the same height: on half a step they do not, and the ghost stayed a step beside its path until the next landing)
        for (let k = j, m = 0; k > i && m < 3; k--) if (V[k] === (t ? V[i] : 0)) { go(t, k, 0); m++; } }
      for (let t = 2; t < 5; t++) for (let j = i + 1, miss = 0; j < len && j - i < (t > 2 ? 24 : 40) && miss < 4; j++) {
        const n = j - i, u = (V[j] - V[i]) / n; let ok = true; for (let m = 1; m < n && ok; m++) ok = Math.abs((V[i] + u * m) * q + Race.BEND[t] / 2 * m * (n - m) - T[i + m]) <= off;
        if (ok) { go(t, j, V[j] - V[i]); miss = 0; } else miss++;
      }
    }
    let b = at[len - 1].filter(Boolean).reduce((x, y) => (y.c < x.c ? y : x)); const out = []; for (; b.p; b = b.p) out.push([b.t, b.i - b.p.i, b.d]);
    return out.reverse();
  },
};
