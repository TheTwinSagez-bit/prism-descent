# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.7.0, "Challenges" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- **Pages deploys:** if `deploy-pages` fails with "Fetching artifact metadata failed" (a GitHub-side error), do **not** use "re-run failed jobs": a re-run finds two `github-pages` artifacts and fails again. Start a fresh run with `gh api -X POST repos/TheTwinSagez-bit/prism-descent/actions/workflows/deploy.yml/dispatches -f ref=main`.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.7.0 release commit on `main`; CI and Pages results are in SESSION_PROGRESS.md.
- **Active task:** v1.8.0, step 1.
- **Exact next action:** record player inputs during a run (step 1 below): find where `Input` feeds steering and jump into `Physics.step` in `src/main.js`.

## Next release: v1.8.0, "Ghost Race"
Goal: race a translucent replay of your personal best on the same seed.
1. **Input recording:** per fixed simulation step, store steer, jump and drop compactly (run-length encoded) along with the seed, mode and settings that affect physics.
2. **Deterministic replay:** a headless replay of the recording must reproduce the run (same distance and death point). Unit-test this with the bot: record, replay, compare. The physics already runs at a fixed `SIM_DT`.
3. **Ghost:** on a run with a stored best for the same seed and mode (Race seed and Daily), draw a translucent sphere from the replay, with a gap readout in the HUD. Off by default in Settings → Gameplay? Decide by testing.
4. **Storage:** keep one ghost per mode key, size-capped, in the save; export/import keeps working; corrupted ghosts are dropped.
5. Tests: replay determinism (unit), ghost visible and no errors (browser), save size bounds.

## Previous releases
- v1.7.0, "Challenges" ✅: Rooftop Challenge, No-Jump Challenge, Precision; course bias.
- v1.6.0, "Rewards" ✅: achievement-reward cosmetics, streak badge, unlock toasts fixed.
- v1.5.0, "Studio & Stats" ✅: trail designer, grouped statistics, streaks, biome stats, 3 achievements.
- v1.4.0, "Biomes" ✅: six seeded biomes, 50 themes, P2 fixes R4, 15, 22 and 23.

## Releases after that
These follow PRODUCT_BACKLOG.md:
- v1.5: studio upgrades and grouped statistics;
- v1.9: course creation.

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
