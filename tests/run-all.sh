#!/usr/bin/env bash
# Runs every automated check: build sync, logic tests, reachability simulation, browser end-to-end.
set -euo pipefail
cd "$(dirname "$0")/.."
node tools/build.js
if git rev-parse --git-dir >/dev/null 2>&1; then
  git diff --quiet -- index.html race/index.html dist/PrismDescent.html sw.js server/supabase/functions/_shared/game.mjs || echo "note: build outputs changed — commit them"
fi
node tests/unit.js
node tests/reach.js "${REACH_SEEDS:-12}" "${REACH_DIST:-4000}"
node tests/tunnels.js "${TUNNEL_SEEDS:-2}" 1400
node tests/stress.js "${STRESS_SCALE:-1}"
node tests/touchsim.js
node tests/fingers.js
node tests/replay.js
node tests/race.js
node tests/score.js
node tests/verify.js
node tests/online.js
node tests/onlineclient.js
node tests/onlinerace.js
node tests/supabase.js
bash tests/supabase-sql.sh
node tests/publisher.js
node tests/rewards.js
node tests/offline.js
node tests/accessible-settings.js
node tests/audio.js
node tests/bloom.js
node tests/screenshot.js
node tests/combo.js
node tests/pacing.js
node tests/camera.js
node tests/browser.js
node tests/layout.js
# the same layout checks rendered in a wider font: the game's first fonts are not on every device, and sizes made for them
# broke numbers over two lines in a wider one (2.1.6). Where the font is not installed nothing is tested, and that is said
set +e; FONT='"DejaVu Sans"' node tests/layout.js; wide=$?; set -e
if [ "$wide" = 2 ]; then echo "note: the layout suite in a wider font was SKIPPED (DejaVu Sans is not installed here)"; elif [ "$wide" != 0 ]; then exit "$wide"; fi
# and in one that takes up the room of the iPhone's own typeface (2.3.1)
node -r ./tests/iphone/typeface.js tests/layout.js
node tests/deploy.js
node tests/challenge.js
echo "all tests passed"
