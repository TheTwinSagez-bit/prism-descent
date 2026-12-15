# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.9.18, "Review fixes (pass P)" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- **Pages deploys:** if `deploy-pages` fails with "Fetching artifact metadata failed" (a GitHub-side error), do **not** use "re-run failed jobs": a re-run finds two `github-pages` artifacts and fails again. Start a fresh run with `gh api -X POST repos/TheTwinSagez-bit/prism-descent/actions/workflows/deploy.yml/dispatches -f ref=main`.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.9.18 release commit on `main`. CI and Pages results are in SESSION_PROGRESS.md.
- **Regression status:**
  - pass 1 (on v1.9.0) found six defects, fixed in v1.9.1;
  - pass A (on v1.9.1) found eight more, fixed in v1.9.2;
  - pass B (on v1.9.2) found eight more (two P1), fixed in v1.9.3;
  - pass C (on v1.9.3) found six more (two P1), fixed in v1.9.4;
  - pass D (on v1.9.4) found eight more (one P1), fixed in v1.9.5;
  - pass E (on v1.9.5) found four P2/P3 defects, fixed in v1.9.6;
  - pass F (on v1.9.6) found three P3 defects, fixed in v1.9.7;
  - pass G (on v1.9.7) found five P3 defects, fixed in v1.9.8;
  - pass H (on v1.9.8) found five P3 defects, fixed in v1.9.9;
  - pass I (on v1.9.9) found one P2 and one P3, fixed in v1.9.10;
  - pass J (on v1.9.10) found one P2 and three P3, fixed in v1.9.11;
  - pass K (on v1.9.12) found four P3 (no P0–P2) and confirmed the jump timers, fixed in v1.9.13;
  - pass L (on v1.9.13) found one P1 (gap-jump farming) and three P3, fixed in v1.9.14;
  - pass M (on v1.9.14) found two P2 scoring holes and one P3, fixed in v1.9.15;
  - pass N (on v1.9.15) found no P0–P2: one P3 fixed in v1.9.16, one judgement call kept by design;
  - pass O (on v1.9.16) found one P2 and one P3, fixed in v1.9.17;
  - pass P (on v1.9.17) found one P1 (Zen collapse loop) and two P3, fixed in v1.9.18;
  - two consecutive clean passes are still required before declaring a release candidate.
  - Since pass E, the reviews have found only P2/P3 items; since pass F, only P3. Each pass is a new reviewer with no memory of earlier passes, so every pass will probably find a few cosmetic items.
- **Jump task (owner request):** done in v1.9.12 (buffer 100 ms, coyote 50 ms, tested).
- **Active task:** regression pass Q on v1.9.18 (fresh-clone suite + new independent full review).
- **Exact next action:** a full suite on a fresh clone plus a new independent code review (whole `src/`, not only the diff). If both are clean, run pass B the same way. If either finds a defect, fix it, release a patch, and restart the count.

## Next: stability and the final report
Follow the regression protocol: two consecutive independent full regression passes (every suite plus a code read-through), fix anything found, then write the final report (FINAL_REPORT.md) and present it to the owner.

## Previous releases
- v1.9.18, "Review fixes (pass P)" ✅: one P1 and two P3 from regression pass P.
- v1.9.17, "Review fixes (pass O)" ✅: one P2 and one P3 from regression pass O.
- v1.9.16, "Review fixes (pass N)" ✅: one P3 from regression pass N.
- v1.9.15, "Review fixes (pass M)" ✅: two P2 and one P3 from regression pass M.
- v1.9.14, "Review fixes (pass L)" ✅: one P1 and three P3 from regression pass L.
- v1.9.13, "Review fixes (pass K)" ✅: four P3 defects from regression pass K.
- v1.9.12, "Jump forgiveness tuning" ✅ (owner request): 100 ms jump buffer, 50 ms coyote time.
- v1.9.11, "Review fixes (pass J)" ✅: one P2 and three P3 from regression pass J.
- v1.9.10, "Review fixes (pass I)" ✅: one P2 and one P3 from regression pass I; fast-fall test flake.
- v1.9.9, "Review fixes (pass H)" ✅: five P3 defects from regression pass H.
- v1.9.8, "Review fixes (pass G) and CI hardening" ✅: five P3 defects from regression pass G; frame-based browser test waits.
- v1.9.7, "Review fixes (pass F)" ✅: three P3 defects from regression pass F.
- v1.9.6, "Review fixes (pass E)" ✅: four P2/P3 defects from regression pass E.
- v1.9.5, "Review fixes (pass D)" ✅: eight defects from regression pass D.
- v1.9.4, "Review fixes (pass C)" ✅: six defects from regression pass C, and a CI boot-timeout flake.
- v1.9.3, "Review fixes (pass B)" ✅: eight defects from regression pass B.
- v1.9.2, "Review fixes (pass A)" ✅: eight defects from regression pass A, and the CI steer flake.
- v1.9.1, "Review fixes" ✅: six defects from regression pass 1.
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
