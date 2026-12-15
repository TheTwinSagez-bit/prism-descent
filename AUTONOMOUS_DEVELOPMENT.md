# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.6.0, "Rewards" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- **Pages deploys:** if `deploy-pages` fails with "Fetching artifact metadata failed" (a GitHub-side error), do **not** use "re-run failed jobs": a re-run finds two `github-pages` artifacts and fails again. Start a fresh run with `gh api -X POST repos/TheTwinSagez-bit/prism-descent/actions/workflows/deploy.yml/dispatches -f ref=main`.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.6.0 release commit on `main`; CI and Pages results are in SESSION_PROGRESS.md.
- **Active task:** v1.7.0, step 1.
- **Exact next action:** add the Rooftop Challenge mode (step 1 below): read `src/modes.js` (MODES, MODE_ORDER, `Modes.label`) and how Hardcore keeps separate records.

## Next release: v1.7.0, "Challenges"
Goal: new ways to play the same course, each with its own records.
1. **Rooftop Challenge:** only distance on tunnel roofs scores; the course leans toward tunnel segments.
2. **No-Jump Challenge:** manual jumping is off; score bonus.
3. **Precision:** narrow-path segments only.
4. Records and boards keep each mode separate. Each mode gets an achievement. The browser suite's "all modes played 4 s" covers them automatically if they are added to MODE_ORDER.
5. Tests: unit (mode allow-lists keep a reachable route, via reach/stress profiles), browser.

## Previous releases
- v1.6.0, "Rewards" ✅: achievement-reward cosmetics, streak badge, unlock toasts fixed.
- v1.5.0, "Studio & Stats" ✅: trail designer, grouped statistics, streaks, biome stats, 3 achievements.
- v1.4.0, "Biomes" ✅: six seeded biomes, 50 themes, P2 fixes R4, 15, 22 and 23.

## Releases after that
These follow PRODUCT_BACKLOG.md:
- v1.5: studio upgrades and grouped statistics;
- v1.8: ghost race;
- v1.9: course creation.

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
