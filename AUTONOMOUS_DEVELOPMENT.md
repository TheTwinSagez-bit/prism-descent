# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.2.0, "Fast Fall & Fair Play" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, browser and deploy. Run the heavy suites one at a time.

## Checkpoint (update at every stable step)
- **Last stable commit:** `be11bf8` (v1.2.0 docs). CI is green and the Pages deployment was confirmed through the Actions/deployments API.
- **Active task:** v1.3.0, step 1 (generation director in `track.js`).
- **Done for v1.3.0 so far:** `tests/stress.js` (10k segments, 1k jumps, 1k tunnel transitions, 100 restarts), wired into run-all and CI.
- **Baseline on 1.2.0** (`node tests/stress.js`, the yardstick for the director):
  - 57.0 % featureless rows;
  - longest streak of hard segments 5 (tier ≥ 0.25 before `int` exists);
  - hard segments per km flat from km 2 onward (the plateau);
  - 2 hop deaths, both from hopping over a launch ramp (player choice).
- **Exact next action:** see the first unchecked box in the v1.3.0 list below.

## Next release: v1.3.0, "Director"
Goal: courses that build, peak and breathe, with many more distinct mechanics.
1. **Generation director** (`track.js`):
   - an intensity budget per stretch;
   - waves (build → peak → cooldown);
   - recency-weighted picks with a cooldown per segment family;
   - a compatibility table so segments chain without full re-centring.

   It addresses G6 (difficulty plateau and hard-segment streaks) and G7 (23 % settle filler).
2. **New segment types** toward 50 variations, counting tunnel variants. Every new type needs:
   - a `SEGMENTS` entry;
   - a static `Track.check` pass;
   - coverage in `tests/unit.js` (every type under three speed profiles) and `tests/reach.js`;
   - a Practice segment-picker label.
3. **Stress QA** requested by the owner: 10,000 segments generated and statically checked, 1,000 jump scenarios, 1,000 tunnel transitions and 100 restart cycles. Add these as a `tests/stress.js` suite.
4. Fix G8: the precision-ramp overshoot when hopping at 60 u/s.

## Releases after that
These follow PRODUCT_BACKLOG.md:
- v1.4: biomes and themes toward 50;
- v1.5: studio upgrades and grouped statistics;
- v1.6: progression and new stats;
- v1.7: new modes;
- v1.8: ghost race;
- v1.9: course creation.

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
