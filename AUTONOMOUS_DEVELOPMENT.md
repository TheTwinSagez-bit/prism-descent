# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.9.0, "Course Codes" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- **Pages deploys:** if `deploy-pages` fails with "Fetching artifact metadata failed" (a GitHub-side error), do **not** use "re-run failed jobs": a re-run finds two `github-pages` artifacts and fails again. Start a fresh run with `gh api -X POST repos/TheTwinSagez-bit/prism-descent/actions/workflows/deploy.yml/dispatches -f ref=main`.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.9.0 release commit on `main`; CI and Pages results are in SESSION_PROGRESS.md.
- **Active task:** regression pass 1 of 2 (see below).
- **Exact next action:** run every suite on a clean checkout of `main` (`bash tests/run-all.sh`, plus `node tests/abbench.js` against v1.3.0), then read every `src/` file for defects. Log findings in KNOWN_ISSUES.md.

## Next: stability and the final report
Follow the regression protocol: two consecutive independent full regression passes (every suite plus a code read-through), fix anything found, then write the final report (FINAL_REPORT.md) and present it to the owner.

## Previous releases
- v1.9.0, "Course Codes" ✅: shareable `PC1.` codes and `?course=` links, per-course bests, split Pages workflow.
- v1.8.0, "Ghost Race" ✅: best run replayed as a ghost on the same seed, HUD gap, bounded storage.
- v1.7.0, "Challenges" ✅: Rooftop Challenge, No-Jump Challenge, Precision; course bias.
- v1.6.0, "Rewards" ✅: achievement-reward cosmetics, streak badge, unlock toasts fixed.
- v1.5.0, "Studio & Stats" ✅: trail designer, grouped statistics, streaks, biome stats, 3 achievements.
- v1.4.0, "Biomes" ✅: six seeded biomes, 50 themes, P2 fixes R4, 15, 22 and 23.

## Releases after that
Taken from PRODUCT_BACKLOG.md (grind rails, photo mode, audio layers, the course editor beyond codes, and v2.0 candidates).

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
