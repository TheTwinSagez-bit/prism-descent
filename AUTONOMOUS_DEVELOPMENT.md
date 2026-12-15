# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.5.0, "Studio & Stats" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- **Pages deploys:** if `deploy-pages` fails with "Fetching artifact metadata failed" (a GitHub-side error), do **not** use "re-run failed jobs": a re-run finds two `github-pages` artifacts and fails again. Start a fresh run with `gh api -X POST repos/TheTwinSagez-bit/prism-descent/actions/workflows/deploy.yml/dispatches -f ref=main`.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.5.0 release commit on `main`; CI and Pages results are in SESSION_PROGRESS.md.
- **Active task:** v1.6.0, step 1.
- **Exact next action:** design achievement-unlocked sphere designs (step 1 below) in `cosmetics.js` (append-only lists; saves store ids).

## Next release: v1.6.0, "Rewards"
Goal: achievements and streaks unlock things worth having, without touching handling.
1. **Achievement cosmetics:** a few new sphere patterns or materials and a trail style, each unlocked by a named achievement rather than a level (use `Cosmetics.unlocked`'s `extra` list). The studio shows "Unlock: <achievement>" on locked items.
2. **Daily streak reward:** a cosmetic-only badge or colour on the menu daily card for a 3- and 7-day streak.
3. **Progression screen:** list unlocks by achievement as well as by level.
4. Tests: unit coverage of unlock rules, plus the browser crawler.

## Previous releases
- v1.5.0, "Studio & Stats" ✅: trail designer, grouped statistics, streaks, biome stats, 3 achievements.
- v1.4.0, "Biomes" ✅: six seeded biomes, 50 themes, P2 fixes R4, 15, 22 and 23.

## Releases after that
These follow PRODUCT_BACKLOG.md:
- v1.5: studio upgrades and grouped statistics;
- v1.7: new modes;
- v1.8: ghost race;
- v1.9: course creation.

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
