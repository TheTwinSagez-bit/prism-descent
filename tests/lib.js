// Loads the pure-logic game modules into a Node vm context (no DOM / WebGL).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const SRC = path.join(__dirname, '..', 'src');
function load(files = ['util.js', 'themes.js', 'cosmetics.js', 'save.js', 'track.js', 'biomes.js', 'physics.js', 'modes.js'], globals) {
  const ctx = { console, Math, JSON, Date, setTimeout, clearTimeout, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), escape, unescape, encodeURIComponent, decodeURIComponent };
  if (globals) Object.assign(ctx, globals); // e.g. a fake Date
  vm.createContext(ctx);
  let code = files.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n');
  // expose top-level consts
  code += '\n;globalThis.__x = {VERSION, RNG, Store, Color, Themes, PRESETS, Track, PHYS, ROW, SEGMENTS, Physics, Bot, SIM_DT, Save, DEFAULT_SAVE, Cosmetics, TRACK_DEFAULTS, MAX_SHIFT, flightDist, COLOR_KEYS, COLOR_KEYS_V1, COLOR_KEYS_V2, THEME_RANGES, TUN, TUNNEL_VARIANTS, TUNNEL_PLANS, b64uEncode, DEFAULT_KEYS, BIOMES, Biomes, TRAIL_SHAPE, TRAIL_SHAPE_DEFAULT, dailyStreaks, popcount, PATTERNS, TRAILS, MATERIALS, Ghost, MODES, MODE_ORDER, createRun, CourseCode, hashStr, fmtNum, COURSE_GEN, Modes, isoWeekKey, Scoring, RunSim, RunRec};';
  vm.runInContext(code, ctx, { filename: 'game.js' });
  return ctx.__x;
}
module.exports = { load };
