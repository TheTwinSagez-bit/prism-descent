// The simulation revision: a hash of the game logic the leaderboard server re-simulates runs with (the files packaged
// into the Edge Functions), with the version number left out. The page sends it with every Daily run; the server
// compares it with its own, so a page and a server built from different game logic never rank a run with the wrong
// rules (pass CG b1: Pages deploys on every push, the Edge Functions only when the owner deploys them).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const SIM_FILES = ['util.js', 'themes.js', 'cosmetics.js', 'save.js', 'track.js', 'biomes.js', 'physics.js', 'modes.js'];
function simRev(srcDir = path.join(__dirname, '..', 'src')) {
  const h = crypto.createHash('sha256');
  for (const f of SIM_FILES) h.update(f + '\n' + fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/const VERSION\s*=\s*'[^']*'/, "const VERSION = ''").replace(/\r\n/g, '\n') + '\n');
  return h.digest('hex').slice(0, 16);
}
module.exports = { simRev, SIM_FILES };
