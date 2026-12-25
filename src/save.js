// save.js — versioned, validated local save. Never throws; corrupt data falls back to defaults.
'use strict';
const SAVE_KEY = 'prism-descent-save';
const SAVE_VERSION = 3;

const MAX_THEMES = 200; // custom themes kept in the save
const DEFAULT_KEYS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], start: ['Space', 'Enter'], pause: ['Escape', 'KeyP'],
  restart: ['KeyR'], fullscreen: ['KeyF'], mute: ['KeyM'], customize: ['KeyC'], jump: ['ArrowUp', 'KeyW'], drop: ['ArrowDown', 'KeyS'],
};
const DEFAULT_SAVE = {
  v: SAVE_VERSION,
  settings: {
    gfx: {
      preset: 'auto', scale: 1, dist: 160, particles: 1, aa: true, bloom: false, glow: true, shadows: true,
      reflections: false, detail: 2, motionBlur: false, shake: true, fov: 72, fpsLimit: 0, showFps: false, reducedMotion: (() => { try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })() /* a new save follows the OS setting (pass BZ a-3) */, biomes: true, ghost: true,
    },
    audio: { master: 0.8, music: 0.55, sfx: 0.8, ui: 0.6, muted: false, musicOn: true, sfxOn: true, uiOn: true, rollOn: true, windOn: true },
    controls: { keys: DEFAULT_KEYS, manualJump: true, fastFall: true, sensitivity: 1, invert: false, touchSens: 1, touchButtons: 'auto', gamepad: true, deadzone: 0.2, haptics: 'auto' },
    access: { highContrast: false, textSize: 1, hudScale: 1, flashReduce: false, contrastProtect: true },
    tutorialDone: false, timeTrial: 60, zenSpeed: 30, theater: false,
    unranked: false, // the main menu's Ranked / Unranked switch (2.1): unranked runs have up to three revives and their own boards
    practice: { startSpeed: 22, accel: 1, gravity: 1, jumpH: 1.6, invincible: false, checkpoints: true, segments: [], tunnel: '' },
    custom: { startSpeed: 22, maxSpeed: 60, accel: 1, gravity: 1, jumpH: 1.6, width: 1, obstacles: 1, jumps: 1, moving: 1, segments: [], seed: '', name: '' },
  },
  theme: { current: 'prism', custom: [], favorites: [], recent: [], locks: [], draft: null },
  cosmetics: COSMETIC_DEFAULT,
  progress: { xp: 0, achievements: {}, seenThemes: [], seenModes: [] },
  stats: {
    runs: 0, distance: 0, time: 0, nearMisses: 0, perfectLandings: 0, maxSpeed: 0, bestCombo: 0, falls: 0, crashes: 0,
    themesCreated: 0, themesImported: 0, themesShared: 0, colorEdits: 0, dailyPlayed: 0, weeklyPlayed: 0, boosts: 0, shards: 0, airTime: 0, restarts: 0,
    bestDistance: 0, longestRun: 0, jumps: 0, screenshots: 0, zenTime: 0, zenDistance: 0,
    hops: 0, fastFalls: 0, hurdles: 0, gapJumps: 0, roofLandings: 0, bestRoofChain: 0, roofDistance: 0,
    ttFinished: 0, biomesSeen: 0, bestBiomes: 0, // biomesSeen is a bitmask of BIOMES indices
  },
  records: {}, // mode key -> {best, dist, time, date, seed} of the record run, + maxDist: furthest any run went
  boards: {}, // mode key -> [{score, dist, time, speed, date, seed}]
  daily: { date: '', best: 0, attempts: 0, history: {} },
  weekly: { week: '', best: 0, attempts: 0, history: {} }, // ISO week 'YYYY-Www' -> best score
  lastRun: null,
  parked: '', // marks of the crashed runs this save was stored with while their pages were hidden, the last one at the end; a dot: told (Main.park)
  ghosts: {}, // record key -> best run's position samples (see Ghost in modes.js)
  courseBests: {}, // CourseCode.key(custom rules) -> {best, dist, name, date}
  wallet: { shards: 0, earned: 0, spent: 0 }, // shards to spend on revives (2.1): earned by collecting them in runs
};

const Save = {
  data: null,
  WALLET_START: 300, // the most shards a save from before the wallet starts with
  status: 'ok', // ok | new | recovered | unavailable
  _timer: 0,
  // Recursively merge `val` onto `def`, keeping only well-typed values.
  merge(def, val) {
    if (Array.isArray(def)) return Array.isArray(val) ? val.slice(0, 500) : deepClone(def);
    if (def && typeof def === 'object') {
      if (!val || typeof val !== 'object' || Array.isArray(val)) return deepClone(def);
      const keys = Object.keys(def);
      if (!keys.length) { // dictionary: keep plain entries
        const o = {};
        for (const k of Object.keys(val).slice(0, 2000)) if (k !== '__proto__' && val[k] !== undefined && typeof val[k] !== 'function') o[k] = val[k];
        return o;
      }
      const o = {};
      for (const k of keys) o[k] = Save.merge(def[k], val[k]);
      return o;
    }
    if (def === null) return val && typeof val === 'object' ? val : null;
    if (typeof def === 'number') return typeof val === 'number' && Number.isFinite(val) ? val : def;
    if (typeof def === 'boolean') return typeof val === 'boolean' ? val : def;
    if (typeof def === 'string') return typeof val === 'string' ? val.slice(0, 200) : def;
    return def;
  },
  migrate(o) {
    if (!o || typeof o !== 'object') return o;
    // (a hand-edited save: a version that is no number or text, or settings that are no object, made the migration throw, and
    // the save was treated as unreadable. Both are read as "not there", 2.1.7)
    let v = typeof o.v === 'number' || typeof o.v === 'string' ? Number(o.v) || 0 : 0;
    if (v < 1) { // pre-release layout: flat volume + flat theme id
      if (!o.settings || typeof o.settings !== 'object' || Array.isArray(o.settings)) o.settings = {};
      if (typeof o.volume === 'number') o.settings.audio = { master: o.volume };
      if (typeof o.themeId === 'string') o.theme = { current: o.themeId };
      v = 1;
    }
    if (v < 2) { // v1 stored a single best per mode as a number
      if (o.records && typeof o.records === 'object') {
        for (const k of Object.keys(o.records)) if (typeof o.records[k] === 'number') o.records[k] = { best: o.records[k], dist: o.records[k], time: 0, date: 0, seed: '' };
      }
      v = 2;
    }
    o.v = v;
    return o;
  },
  validate(o) {
    const d = Save.merge(DEFAULT_SAVE, Save.migrate(o));
    d.v = SAVE_VERSION;
    // controls: every action needs an array of strings
    const keys = {};
    const rawKeys = o && o.settings && o.settings.controls && o.settings.controls.keys;
    for (const a of Object.keys(DEFAULT_KEYS)) {
      const k = d.settings.controls.keys[a];
      keys[a] = Array.isArray(k) ? k.filter((x) => typeof x === 'string').slice(0, 3) : DEFAULT_KEYS[a].slice();
    }
    // saves from before the jump (1.1) / fast-fall (1.2) actions: give them the default keys the player hasn't used elsewhere
    for (const act of ['jump', 'drop']) {
      if (rawKeys && typeof rawKeys === 'object' && !Array.isArray(rawKeys[act])) {
        const used = new Set(Object.entries(keys).filter(([a]) => a !== act).flatMap(([, c]) => c));
        keys[act] = DEFAULT_KEYS[act].filter((c) => !used.has(c));
      }
    }
    d.settings.controls.keys = keys;
    const g = d.settings.gfx;
    g.scale = clamp(g.scale, 0.35, 2); g.dist = clamp(g.dist, 60, 320); g.particles = clamp(g.particles, 0, 2);
    g.detail = clamp(Math.round(g.detail), 0, 3); g.fov = clamp(g.fov, 55, 100); g.fpsLimit = [0, 30, 60, 120].includes(g.fpsLimit) ? g.fpsLimit : 0;
    if (!['ultralow', 'low', 'medium', 'high', 'ultra', 'auto', 'custom'].includes(g.preset)) g.preset = 'auto';
    const au = d.settings.audio; for (const k of ['master', 'music', 'sfx', 'ui']) au[k] = clamp(au[k], 0, 1);
    const ac = d.settings.access; ac.textSize = clamp(ac.textSize, 0.8, 1.5); ac.hudScale = clamp(ac.hudScale, 0.6, 1.6);
    const c = d.settings.controls; c.sensitivity = clamp(c.sensitivity, 0.3, 2.5); c.touchSens = clamp(c.touchSens, 0.3, 2.5); c.deadzone = clamp(c.deadzone, 0.05, 0.6);
    if (!['auto', 'on', 'off'].includes(c.touchButtons)) c.touchButtons = 'auto';
    if (!['auto', 'on', 'off'].includes(c.haptics)) c.haptics = 'auto';
    d.settings.timeTrial = [30, 60, 90, 180].includes(d.settings.timeTrial) ? d.settings.timeTrial : 60;
    d.settings.zenSpeed = clamp(d.settings.zenSpeed, 10, 70);
    const P = d.settings.practice; P.startSpeed = clamp(P.startSpeed, 10, 70); P.accel = clamp(P.accel, 0, 3); P.gravity = clamp(P.gravity, 0.4, 2); P.jumpH = clamp(P.jumpH, 0.8, 3); if (typeof TUNNEL_PLANS === 'undefined' || !TUNNEL_PLANS[P.tunnel]) P.tunnel = '';
    const segOk = (s) => typeof s === 'string' && (typeof SEG_BY_ID === 'undefined' || !!SEG_BY_ID[s]);
    P.segments = P.segments.filter(segOk);
    const C = d.settings.custom; C.startSpeed = clamp(C.startSpeed, 10, 70); C.maxSpeed = clamp(C.maxSpeed, C.startSpeed, 90); C.accel = clamp(C.accel, 0, 3);
    C.gravity = clamp(C.gravity, 0.4, 2); C.jumpH = clamp(C.jumpH, 0.8, 3); C.width = clamp(C.width, 0.6, 1.6); for (const k of ['obstacles', 'jumps', 'moving']) C[k] = clamp(C[k], 0, 2);
    C.segments = C.segments.filter(segOk); C.seed = cleanSeed(C.seed);
    // themes
    d.theme.custom = d.theme.custom.filter((t) => t && typeof t === 'object').slice(0, MAX_THEMES).map((t) => {
      const s = Themes.sanitize(t); s.id = typeof t.id === 'string' && t.id.startsWith('custom-') ? t.id : 'custom-' + hashStr(JSON.stringify(t) + Math.random()).toString(36); return s;
    });
    const ids = new Set(d.theme.custom.map((t) => t.id));
    if (d.theme.draft && typeof d.theme.draft === 'object') { const dr = Themes.sanitize(d.theme.draft); dr.id = 'draft'; d.theme.draft = dr; ids.add('draft'); } else d.theme.draft = null;
    if (!PRESET_BY_ID[d.theme.current] && !ids.has(d.theme.current)) d.theme.current = 'prism';
    d.theme.favorites = d.theme.favorites.filter(Color.valid).slice(0, 24);
    d.theme.recent = d.theme.recent.filter(Color.valid).slice(0, 16);
    d.theme.locks = d.theme.locks.filter((k) => COLOR_KEYS.includes(k));
    { const L = d.lastRun; d.lastRun = L && typeof L === 'object' && !Array.isArray(L) && Number.isFinite(L.score) ? { score: Math.max(0, L.score), dist: Number.isFinite(L.dist) ? Math.max(0, L.dist) : 0, time: Number.isFinite(L.time) ? Math.max(0, L.time) : 0, mode: typeof L.mode === 'string' ? L.mode.slice(0, 32) : 'classic', speed: Number.isFinite(L.speed) ? Math.max(0, L.speed) : 0, date: Number.isFinite(L.date) ? L.date : 0, k: typeof L.k === 'string' ? L.k.slice(0, 200) : '', dev: L.dev === true } : null; }
    d.cosmetics = Cosmetics.sanitize(d.cosmetics);
    { const cb = {}; for (const [k, v] of Object.entries(d.courseBests || {}).slice(0, 200)) if (/^c[0-9a-z]{1,13}$/.test(k) && v && typeof v === 'object' && Number.isFinite(v.best)) cb[k] = { best: Math.max(0, v.best), dist: Number.isFinite(v.dist) ? Math.max(0, v.dist) : 0, name: typeof v.name === 'string' ? cpSlice(v.name, 32) : '', date: Number.isFinite(v.date) ? v.date : 0 }; d.courseBests = cb; }
    if (typeof d.settings.custom.name !== 'string') d.settings.custom.name = ''; d.settings.custom.name = cpSlice(d.settings.custom.name, 32);
    d.ghosts = typeof Ghost !== 'undefined' ? Ghost.clean(d.ghosts) : (d.ghosts && typeof d.ghosts === 'object' ? d.ghosts : {});
    d.progress.xp = clamp(d.progress.xp, 0, 1e9);
    for (const k of Object.keys(d.progress.achievements)) if (typeof d.progress.achievements[k] !== 'number') delete d.progress.achievements[k];
    d.progress.seenThemes = [...new Set(d.progress.seenThemes.filter((x) => typeof x === 'string'))].slice(0, 200); // no duplicates: each counts once (pass BA)
    d.progress.seenModes = [...new Set(d.progress.seenModes.filter((x) => typeof x === 'string'))].slice(0, 64);
    for (const k of Object.keys(d.stats)) d.stats[k] = Math.max(0, d.stats[k]);
    // the shard wallet (2.1): whole shards. A save from before it starts with the shards it has collected, up to 300
    { const w = d.wallet, had = o && o.wallet && typeof o.wallet === 'object' && !Array.isArray(o.wallet);
      for (const k of ['shards', 'earned', 'spent']) w[k] = clamp(Math.floor(w[k]), 0, 1e9);
      if (!had) { w.shards = Math.min(Save.WALLET_START, Math.floor(d.stats.shards)); w.earned = w.shards; } }
    d.stats.biomesSeen = (d.stats.biomesSeen | 0) & 0xff; d.stats.bestBiomes = Math.min(Math.floor(d.stats.bestBiomes), 8);
    // records / leaderboard rows: every field a finite number (or a clean seed string), so screens never show NaN
    const num = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0);
    const row = (e, scoreKey) => ({ [scoreKey]: num(e[scoreKey]), dist: num(e.dist), time: num(e.time), speed: num(e.speed), date: Number.isFinite(e.date) && e.date > 0 ? e.date : 0, seed: typeof e.seed === 'string' ? e.seed.slice(0, 40) : '' });
    for (const k of Object.keys(d.records)) { const r = d.records[k]; if (!r || typeof r !== 'object' || !Number.isFinite(r.best)) delete d.records[k]; else { const md = num(r.maxDist); d.records[k] = row(r, 'best'); d.records[k].maxDist = Math.max(md, d.records[k].dist); } }
    for (const k of Object.keys(d.boards)) {
      d.boards[k] = Array.isArray(d.boards[k]) ? d.boards[k].filter((e) => e && typeof e === 'object' && Number.isFinite(e.score)).slice(0, 10).map((e) => row(e, 'score')) : [];
    }
    // (the Daily's own fields as the Weekly's below: a hand-edited negative best or attempt count was kept and shown, 2.1.7)
    { const dd = d.daily; if (!/^(\d{4}-\d{2}-\d{2})?$/.test(dd.date)) dd.date = ''; dd.best = num(dd.best); dd.attempts = Math.floor(num(dd.attempts)); }
    for (const k of Object.keys(d.daily.history)) if (!Number.isFinite(d.daily.history[k]) || !/^\d{4}-\d{2}-\d{2}$/.test(k)) delete d.daily.history[k]; else d.daily.history[k] = Math.max(0, d.daily.history[k]);
    { const ks = Object.keys(d.daily.history).sort(); if (ks.length > 800) for (const k of ks.slice(0, ks.length - 800)) delete d.daily.history[k]; } // newest days kept
    { const w = d.weekly; if (!/^(\d{4}-W\d{2})?$/.test(w.week)) w.week = ''; w.best = num(w.best); w.attempts = Math.floor(num(w.attempts));
      for (const k of Object.keys(w.history)) if (!Number.isFinite(w.history[k]) || !/^\d{4}-W\d{2}$/.test(k)) delete w.history[k]; else w.history[k] = Math.max(0, w.history[k]);
      const ks = Object.keys(w.history).sort(); if (ks.length > 300) for (const k of ks.slice(0, ks.length - 300)) delete w.history[k]; }
    return d;
  },
  // a damaged save is kept whole as a backup when there is room; only when that write fails, its first 200,000 characters
  // (a large save with ghosts and themes would otherwise always be cut and the backup be unusable: pass CO a-P4)
  // Returns whether a copy was kept (with the storage full there is none: the notice said there was, 2.1.7)
  backup(raw) { return Save.backedUp = Store.set(SAVE_KEY + '-corrupt', raw) || Store.set(SAVE_KEY + '-corrupt', raw.slice(0, 200000)); },
  backedUp: false,
  load() {
    if (!Store.ok) Save.status = 'unavailable';
    const raw = Save.seen = Store.raw(SAVE_KEY);
    if (raw == null) { Save.data = Save.validate({}); if (Save.status === 'ok') Save.status = 'new'; return Save.data; }
    let o = null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') {
      Save.backup(raw);
      Save.status = 'recovered';
      Save.data = Save.validate({});
      Save.write();
      return Save.data;
    }
    try { Save.data = Save.validate(o); } catch (e) { Log.err(e, 'save.validate'); Save.backup(raw); Save.status = 'recovered'; Save.data = Save.validate({}); }
    return Save.data;
  },
  // The sound is switched off for the length of a rewarded ad (Ads.rewarded sets `heldMute` with it). That is not the
  // player's setting: it is stored and exported as "not muted". (A page closed during the ad saved the game muted, and it
  // came back silent: found by the review of the 2.1.7 work, where closing the page during an ad started to save the run.)
  heldMute: false,
  _asStored(fn) {
    const au = Save.heldMute && Save.data && Save.data.settings && Save.data.settings.audio, flip = !!au && au.muted === true;
    if (flip) au.muted = false;
    try { return fn(); } finally { if (flip) au.muted = true; }
  },
  // Another page of the game in this browser may have saved since this one last read or wrote: a second tab, or the page
  // the player went on to, when Back brings this one out of the browser's memory with everything as it was. That save is
  // taken over, or this page's next write would put the older one in its place: shards, records and levels were lost that
  // way (2.1.10). Not while a change of this page waits to be written. A mute held for an ad goes on in it. True when taken over.
  // A tab of a release before 2.1.10 (its saves have no `parked`) that was open all the time writes the save it was opened
  // with, whatever has been played here since: one with less XP than this page has is not taken over, this page's is put back.
  seen: null, // the stored text as this page last read or wrote it
  sync() {
    if (!Store.ok || !Save.data || Save._timer) return false;
    const raw = Store.raw(SAVE_KEY); if (raw == null || raw === Save.seen) return false;
    let d, old; try { const o = JSON.parse(raw); if (!o || typeof o !== 'object' || Array.isArray(o)) return false; old = !('parked' in o); d = Save.validate(o); } catch (e) { return false; }
    if (old && d.progress.xp < Save.data.progress.xp) { Save.write(); return false; }
    if (Save.heldMute) { if (d.settings.audio.muted) Save.heldMute = false; else d.settings.audio.muted = true; } // (muted over there: the player's own choice)
    Save.data = d; Save.seen = raw; return true;
  },
  // returns false when the browser refused the write (storage blocked or full); tells the player once
  full: false,
  write() {
    clearTimeout(Save._timer); Save._timer = null;
    if (!Save.data) return true;
    const ok = Save._asStored(() => Store.set(SAVE_KEY, Save.data));
    if (ok) Save.seen = Store.mem[SAVE_KEY];
    if (!ok && Store.ok) { Save.full = true; if (Save.status !== 'recovered') Save.status = 'full'; Save.tellFull(); }
    return ok;
  },
  // A write refused while the save is being loaded waits for the menu (Main.boot asks again): the notice lasts four
  // seconds, and on a slow device it was over before anything was on screen (seen on the CI runner, 2.1.7)
  tellFull() {
    if (!Save.full || Save._warned || typeof UI === 'undefined' || !UI.toast || (typeof Main !== 'undefined' && Main.state === 'boot')) return;
    Save._warned = true;
    UI.toast('Export your save from Settings → Data to keep it.', "Progress can't be saved (storage full)");
  },
  // write now if a save is pending (page hidden / closing)
  flush() { if (Save._timer) Save.write(); },
  // debounced save
  touch() { clearTimeout(Save._timer); Save._timer = setTimeout(Save.write, 400); },
  exportText() { return Save._asStored(() => JSON.stringify({ format: 'prism-descent-save', game: VERSION, save: Object.assign({}, Save.data, { parked: '' }) })); }, // (a mark belongs to the pages open now)
  importText(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('That is not valid JSON'); }
    if (!o || o.format !== 'prism-descent-save' || typeof o.save !== 'object' || !o.save || Array.isArray(o.save)) throw new Error('That file is not a Prism Descent save export');
    Save.data = Save.validate(o.save); Save.heldMute = false; // (its mute is the player's own, also while an ad that was cut off has not answered yet, 2.1.10)
    Save.write();
    return Save.data;
  },
  // progress reset: everything but the player's settings (controls, graphics, audio, accessibility, rules) starts over
  // default settings, keeping the player's mode setups (Custom course, Practice, Zen speed, Time Trial length) and the
  // finished tutorial: Settings -> Restore defaults and the error screen's reset share it (passes BA, BC)
  defaultSettings(old) {
    const n = Save.validate({}).settings; n.tutorialDone = true;
    if (old) for (const k of ['custom', 'practice', 'zenSpeed', 'timeTrial']) if (old[k] != null) n[k] = JSON.parse(JSON.stringify(old[k]));
    return n;
  },
  reset() { const keep = Save.data && Save.data.settings; Save.data = Save.validate(keep ? { v: SAVE_VERSION, settings: JSON.parse(JSON.stringify(keep)) } : {}); Save.write(); },
};
