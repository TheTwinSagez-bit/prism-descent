# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.4.0, "Biomes" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- The branch `wip/v1.4.0-biomes` holds the paused checkpoint `7bb19b7`, which `main` now contains. It can be deleted.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.4.0 release commit on `main`; CI and Pages results are in SESSION_PROGRESS.md.
- **Active task:** v1.5.0, step 1.
- **Exact next action:** read PRODUCT_BACKLOG.md's studio and statistics items and write the v1.5.0 plan here.

## Previous release: v1.4.0, "Biomes" ✅
Six seeded biomes with cross-fades and a toggle, 50 themes, and P2 fixes R4, 15, 22 and 23. Details are in CHANGELOG.md.

## Releases after that
These follow PRODUCT_BACKLOG.md:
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
