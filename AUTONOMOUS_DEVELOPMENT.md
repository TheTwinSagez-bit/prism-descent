# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v2.5.2, "The Daily card, and small repairs" (see CHANGELOG and RELEASE_HISTORY.md). Before it: v2.5.1, "Challenge a friend, polished"; v2.5.0, "Challenge a friend"; v2.4.0, "An app for Android"; v2.3.1, "Every screen gone through again"; v2.3.0, "Watch your run again"; v2.2.0, "Photo mode"; v2.1.11, "Small things that stood in the way"; v2.1.10, "Fairer revives, and no run lost"; v2.1.9, "Room on large phones and with large text"; v2.1.8, "Room on the phone screens"; v2.1.7, "A revive at a jump can be survived"; v2.1.6 to v2.1.0 (revives, shard wallet, unranked play); v2.0.0, "Consolidation release" (FINAL_REPORT.md); v1.17.10, "Steadier Automatic quality, one-line board rows"; v1.17.9, "A stutter is not load"; v1.17.8, "Frame-rate-independent trail and colours"; v1.17.7, "Account switches, stale ranks, Automatic quality"; v1.17.6, "Frame limiter on coarse timers"; v1.17.5, "Game-core fixes from pass CS"; v1.17.4, "Account form on phones, own-row marking"; v1.17.3, "Sign-in for older accounts"; v1.17.2, "Fairer account limits, reserved names"; v1.17.1 (pass CP fixes) and v1.17.0, "Online for every ranked mode" (verified on the published site). Before those: v1.15.0, "Mid-ground towers" — after v1.14.1, "Review fixes: warning colours, streaks, online robustness, touch targets" — after v1.14.0, "Depth & Feedback: lighting depth, readable hazards, pickup chains, speed streaks, earlier sectors, iPhone home screen" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.
- **Pages deploys:** if `deploy-pages` fails with "Fetching artifact metadata failed" (a GitHub-side error), do **not** use "re-run failed jobs": a re-run finds two `github-pages` artifacts and fails again. Start a fresh run with `gh api -X POST repos/TheTwinSagez-bit/prism-descent/actions/workflows/deploy.yml/dispatches -f ref=main`.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.13.3 release commit on `main`. CI and Pages results are in SESSION_PROGRESS.md.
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
  - pass Q (on v1.9.18) found no P0–P2, two display P3 fixed in v1.9.19 (with the owner's Zen records decision);
  - pass R (on v1.9.19) found no P0–P2, two Zen P3 fixed in v1.10.0;
  - pass S (on v1.10.0) found no P0–P2, three P3 fixed in v1.11.0;
  - pass T (on v1.11.0) found no P0–P2, four P3 fixed in v1.12.0;
  - pass U (on v1.12.0) found no P0–P2, five P3 fixed in v1.12.1;
  - pass V (on v1.12.1) found no P0–P2, four P3 fixed in v1.12.2 (plus a CI test flake);
  - pass W (on v1.12.2) found no P0–P2, one P3 fixed in v1.12.3;
  - pass X (on v1.12.3) found no P0–P2, five P3 fixed in v1.12.4;
  - pass Y (on v1.12.4) found no P0–P2, three P3 fixed in v1.12.5;
  - pass Z (on v1.12.5) found one P1 (Z1) and three P3, fixed in v1.12.6;
  - pass AA (on v1.12.6) found one P1 (AA1) and two P3, fixed in v1.12.7;
  - pass AB (on v1.12.7) found one P2 and three P3, fixed in v1.12.8 (AB4 accepted);
  - pass AC (on v1.12.8) found no P0–P2 and one P3, fixed in v1.12.9;
  - pass AD (on v1.12.9) found no P0–P2, one P3 and one test gap, fixed in v1.12.10;
  - pass AE (on v1.12.10) found no P0–P2 and two P3, fixed in v1.12.11;
  - pass AF (on v1.12.11) found no P0–P2 and three P3, fixed in v1.12.12;
  - pass AG (on v1.12.12) found no P0–P2, three P3 and a test gap, fixed in v1.12.13;
  - pass AH (on v1.12.13) found no P0–P2 and three P3, fixed in v1.12.14;
  - pass AI (on v1.12.14) found no P0–P2 and two P3, fixed in v1.12.15;
  - pass AJ (on v1.12.15) found no P0–P2 and four P3, fixed in v1.12.16;
  - pass AK (on v1.12.16) found one P2 and two P3, fixed in v1.12.17 (Custom idle auto-pause is a documented design decision);
  - pass AL (on v1.12.17) found no P0–P2 and four P3, fixed in v1.12.18;
  - pass AL-b (a second review of v1.12.17, run in parallel by another session) found no P0–P2 and five other P3, fixed in v1.12.19;
  - pass AM (on v1.12.18) found one P2 and two P3, fixed in v1.12.20 (on top of the parallel v1.12.19);
  - pass AN (on v1.12.20) found one P2 and three P3, fixed in v1.12.21;
  - pass AO (on v1.12.21) found no P0–P2 and four P3, fixed in v1.12.22;
  - pass AP (on v1.12.22) found no P0–P2 and three P3, fixed in v1.12.23;
  - pass AQ (on v1.12.23) found no P0–P2 and two P3, fixed in v1.12.24;
  - pass AR (on v1.12.24) found no P0–P2 and three P3, fixed in v1.12.25;
  - pass AS (on v1.12.25) found no P0–P2 and six P3, fixed in v1.12.26;
  - pass AT (on v1.12.26) found no P0–P2 and one P3, fixed in v1.12.27;
  - pass AU (on v1.12.27) found no P0–P2 and three P3, fixed in v1.12.28;
  - pass AV (on v1.12.28) found no P0–P2 and two P3, fixed in v1.12.29;
  - pass AW (on v1.12.29) found no P0–P2 and four P3, fixed in v1.12.30;
  - pass AX (on v1.12.30) found no P0–P2 and four P3, fixed in v1.12.31;
  - pass AY (on v1.12.31) found no P0–P2 and five P3, fixed in v1.12.32;
  - pass AZ (on v1.12.32) found no P0–P2 and three P3, fixed in v1.12.33 with CI test hardening;
  - pass BA (on v1.12.33) found no P0–P2 and four P3, fixed in v1.12.34;
  - pass BB (on v1.12.34) found no P0–P2 and three P3, fixed in v1.12.35;
  - pass BC (on v1.12.35) found no P0–P2 and four P3, fixed in v1.12.36 (with the touch gestures);
  - pass BD (on v1.12.36) found one P1, two P2 and four P3 in the touch gestures, fixed in v1.12.37;
  - pass BD-b (a second review of v1.12.36, run in parallel by another session) found the same second-finger P1 (already fixed by v1.12.37) and two P3 not covered by it, fixed in v1.12.38;
  - pass BE (on v1.12.37) found one P1, one P2 and two P3 in the touch gestures, fixed in v1.12.39 (merged on top of the parallel v1.12.38);
  - pass BF (on v1.12.39) found two P2 and two P3 in the touch gestures, fixed in v1.12.40;
  - pass BG (on v1.12.40) found one P1 and two P3 in the touch gestures, fixed in v1.12.41;
  - pass BH (on v1.12.41) found one P2 and one P3, fixed in v1.12.42;
  - pass BI (on v1.12.42) found one P1, one P2 and two P3s, fixed in v1.12.43;
  - pass BJ (on v1.12.43) found one P2 and two P3s, fixed in v1.12.44;
  - pass BK (on v1.12.44) found one P1 and two P3s, fixed in v1.12.45;
  - pass BL (on v1.12.45) found one P2, fixed in v1.12.46;
  - pass BM (on v1.12.46) found one P2 (BM1) and two P3s; v1.12.47 was the owner-reported iPhone layout fix; BM1–BM3 fixed in v1.12.48;
  - pass BN (on v1.12.48) found two P2s (BN1, BN2) and three P3s, fixed in v1.12.49;
  - pass BO (on v1.12.49) found three P2s (BO1–BO3) and two P3s, fixed in v1.12.50;
  - two consecutive clean passes are still required before v2.0.0. **Owner decision 2026-12-16 (confirmed by the owner in both sessions):** a pass is *clean* when it finds no P0–P2 defects and none are outstanding. P3 findings are still fixed in a patch but do not reset the count. Passes BD and BD-b found a P1, so the count is 0.
  - Since pass E, the reviews have found only P2/P3 items; since pass F, only P3. Each pass is a new reviewer with no memory of earlier passes, so every pass will probably find a few cosmetic items.
- **Jump task (owner request):** done in v1.9.12 (buffer 100 ms, coyote 50 ms, tested).
- **Active tasks:**
  - regression pass BP on v1.12.51 (fresh-clone suite + new independent full review of the whole `src/`);
  - v1.13.0, the online Daily Challenge leaderboard (see *Online leaderboard* below), built against a mock backend until the owner sets up hosting. Phases 1–2 (shared scoring `RunSim`, Daily input recording, Node verifier) shipped in v1.12.41; phase 3 (client online layer + mock backend) is next.
- **Exact next action:** v2.0.0 is released (passes CW and CX clean, then a clean change review of 1.17.10; FINAL_REPORT.md). Next: the deferred items in FINAL_REPORT.md section 5 (the `save.js` logic release with `submit-run` and `submit-daily` redeployed first), then backlog work, each release followed by a regression pass. Real-device checks (phones, a Chromebook) need the owner.
- **Parallel sessions:** two sessions released v1.12.37 independently on 2026-12-16. Before starting work, `git fetch` and check `main`; before releasing, fetch again and rebase.

## Plan toward v2.0.0 (owner direction, 2026-12-15)
The owner's direction is: "Continue autonomous development without stopping for minor design decisions… Prioritize making Prism Descent a polished, professional, replayable browser game. Continue beyond v1.9.18 toward a meaningful v2.0.0 release when the improvements justify it." Stability comes before features, and decisions are documented here and in KNOWN_ISSUES.

Every release keeps the same protocol: full suite, then a fresh-clone suite plus an independent full review, with any defect fixed in a patch.

1. **v1.10.0, "Replay & Performance":**
   - replay-based regression tests (a recorded input stream must reproduce an identical run);
   - a measured hot-path pass on `Main.update` / `Render` (`tests/abbench.js`, relative numbers only), applying a change only if it is a clear win.
2. **v1.11.0, "Feel":**
   - optional haptics on mobile (setting, off by default on desktop);
   - wind audio rising with speed;
   - a speed-based preview distance on low presets (audit P2: Ultra Low shows less than 0.8 s of track at top speed).
3. **v1.12.0, "Weekly":** a Weekly Challenge (one seeded course per ISO week, with a best and history), reusing the Daily infrastructure.
4. **v2.0.0:** a consolidation release once 1–3 have shipped and two consecutive independent regression passes are clean. It ends with FINAL_REPORT.md.

## Refinement directive (owner, 2026-12-17)
A written review of the owner's iPhone play rated graphics 6.5/10 and asked for lighting and detail, variety with distance, pickup satisfaction, speed sensation, hazard clarity and a home-screen app. The directive orders the work A (visual fidelity and performance) → B (presentation-only variety) → C (pickup and speed feedback) → D (hazard fairness) → E (PWA), with a written acceptance criterion, before/after evidence and frame-time comparison for each item, and no change to ranked rules, courses, scoring or replays. PRODUCT_BACKLOG.md holds the mapping, baseline, items and the checkpoint record.

## Online leaderboard (owner decision, 2026-12-16)
The owner authorised an exception to the no-server / no-account / no-network rules **only for optional online competitive features**, and asked for a real online leaderboard, not shared run codes. Requirements:
- Solo play stays account-free and fully offline; nothing online is needed to play, and the game works the same when the service is unreachable.
- An account is required only to take part in ranked leaderboards.
- Verified scores sync automatically across devices.
- Scores are verified on the server (re-simulation of the recorded inputs on the seeded course) with anti-cheat protections.
- Start with the Daily Challenge leaderboard.
- Prefer free-tier infrastructure. Do not buy services, activate paid plans or create external accounts without the owner's approval; where external setup needs the owner, continue against mock infrastructure and list the owner's steps.
- Update the website (Google Site) and the repository documentation to describe the change accurately.
- v2.0.0 is not complete until every required feature, the verified cross-device leaderboard included, is implemented and tested, and two consecutive clean passes have followed.

Out of scope unless stability allows: engine-level changes (loops, gravity flips) and large new systems.

## Previous releases
- v1.14.0, "Depth & Feedback: lighting depth, readable hazards, pickup chains, speed streaks, earlier sectors, iPhone home screen" ✅: refinement directive, first round.
- v1.13.3, "Pass BX fixes: no request loop between tabs, phone board, touch id reuse" ✅: pass BX fixes.
- v1.13.2, "Pass BW fixes: sign-in link marker, one sending tab, rate limit under load" ✅: pass BW fixes.
- v1.13.1, "Pass BV fixes: online test switch local-only, sign-in kept across tabs" ✅: pass BV fixes.
- v1.13.0, "Online Daily leaderboard, built in and off until set up" ✅: leaderboard phases 3–4, off until the owner’s setup.
- v1.12.59, "Long pop-ups wrap; pop-ups avoid the combo counter" ✅: pop-up wrap and combo clearance.
- v1.12.58, "Results fit short landscape phones with large text" ✅: results layout on short landscape phones.
- v1.12.57, "Two-thumb hand-back, pop-up placement, results notifications (pass BU, clean)" ✅: pass BU (clean) P3 fixes.
- v1.12.56, "Phone menu notifications under Play, second-thumb steering after a jump (pass BT)" ✅: pass BT fixes.
- v1.12.55, "Retry above the fold, notifications on the phone menu (pass BS)" ✅: pass BS fixes.
- v1.12.54, "Back during a crash, notifications in phone panels (pass BR)" ✅: pass BR fixes.
- v1.12.53, "Back gesture, multi-finger steering, notifications (pass BQ)" ✅: pass BQ fixes.
- v1.12.52, "Two-thumb jumps, back gesture, countdown layout (pass BP)" ✅: pass BP fixes.
- v1.12.51, "Mobile controls: touch only, no on-screen buttons" ✅: owner request, touch-only controls on phones.
- v1.12.50, "Phone HUD layout, touch steering at speed and in the air (pass BO)" ✅: three P2s and two P3s from pass BO.
- v1.12.49, "Touch steering beside raised lanes, low-sensitivity response, touch wording (pass BN)" ✅: two P2s and three P3s from pass BN.
- v1.12.48, "Touch steering beside tunnel ramps, smoother large moves (pass BM)" ✅: one P2 and two P3s from pass BM.
- v1.12.47, "Mobile layout: iPhone menus, safe areas, touch-only labels" ✅: owner-reported iPhone layout.
- v1.12.46, "Touch edge holds at low gravity (pass BL)" ✅: one P2 from pass BL.
- v1.12.46, "Touch edge holds at low gravity (pass BL)" ✅: one P2 from pass BL.
- v1.12.45, "Touch edge holds at full speed, results-screen taps, Zen idle (pass BK)" ✅: one P1, two P3 from pass BK.
- v1.12.44, "Mirror World touch steering and camera fixes (pass BJ)" ✅: one P2, two P3 from pass BJ.
- v1.12.43, "The sphere under the finger (pass BI)" ✅: one P1, one P2, two P3 from pass BI.
- v1.12.42, "Absolute touch steering (owner request; pass BH)" ✅: owner request; one P2, one P3 from pass BH.
- v1.12.41, "Leaderboard groundwork and swipe-return fix (pass BG)" ✅: leaderboard phases 1–2; one P1, two P3 from pass BG.
- v1.12.40, "Timing-independent touch gestures (pass BF)" ✅: two P2, two P3 from pass BF.
- v1.12.39, "Touch takeover and return fixes (pass BE)" ✅: one P1, one P2, two P3 from pass BE.
- v1.12.38, "Review fixes (pass BD-b)" ✅: Never hides every touch button; Practice never compared.
- v1.12.37, "Touch gesture fixes (pass BD)" ✅: one P1, two P2, four P3 from pass BD.
- v1.12.36, "Touch gestures and review fixes (pass BC)" ✅: owner-requested touch gestures; four P3 from pass BC.
- v1.12.35, "Review fixes (pass BB)" ✅: three P3 from pass BB.
- v1.12.34, "Review fixes (pass BA)" ✅: four P3 from pass BA.
- v1.12.33, "Review fixes (pass AZ)" ✅: three P3 from pass AZ; CI-only test flakes fixed.
- v1.12.32, "Review fixes (pass AY)" ✅: five P3 from pass AY.
- v1.12.31, "Review fixes (pass AX)" ✅: four P3 from pass AX; CI test fix.
- v1.12.30, "Review fixes (pass AW)" ✅: four P3 from pass AW.
- v1.12.29, "Review fixes (pass AV)" ✅: two P3 from pass AV.
- v1.12.28, "Review fixes (pass AU)" ✅: three P3 from pass AU; CI test fixes.
- v1.12.27, "Review fixes (pass AT)" ✅: one P3 from pass AT.
- v1.12.26, "Review fixes (pass AS)" ✅: six P3 from pass AS.
- v1.12.25, "Review fixes (pass AR)" ✅: three P3 from pass AR.
- v1.12.24, "Review fixes (pass AQ)" ✅: two P3 from pass AQ.
- v1.12.23, "Review fixes (pass AP)" ✅: three P3 from pass AP.
- v1.12.22, "Review fixes (pass AO)" ✅: four P3 from pass AO.
- v1.12.21, "Review fixes (pass AN)" ✅: one P2 and three P3 from pass AN.
- v1.12.20, "Review fixes (pass AM)" ✅: one P2 and two P3 from pass AM.
- v1.12.19, "Review fixes (pass AL-b)" ✅: five P3 from pass AL-b.
- v1.12.18, "Review fixes (pass AL)" ✅: four P3 from pass AL.
- v1.12.17, "Review fixes (pass AK)" ✅: one P2 and two P3 from pass AK.
- v1.12.16, "Review fixes (pass AJ)" ✅: four P3 from pass AJ.
- v1.12.15, "Review fixes (pass AI)" ✅: two P3 from pass AI.
- v1.12.14, "Review fixes (pass AH)" ✅: three P3 from pass AH.
- v1.12.13, "Review fixes (pass AG)" ✅: three P3 and a test gap from pass AG.
- v1.12.12, "Review fixes (pass AF)" ✅: three P3 from pass AF.
- v1.12.11, "Review fixes (pass AE)" ✅: two P3 from pass AE.
- v1.12.10, "Review fixes (pass AD)" ✅: one P3 and a test gap from pass AD.
- v1.12.9, "Review fixes (pass AC)" ✅: one P3 from pass AC.
- v1.12.8, "Review fixes (pass AB)" ✅: one P2 (spinner scoring / long-bar tips) and two P3 from pass AB.
- v1.12.7, "Review fixes (pass AA)" ✅: one P1 (spinner bars drawn mirrored) and two P3 from pass AA.
- v1.12.6, "Review fixes (pass Z)" ✅: one P1 (moving obstacles drawn on the wrong clock) and three P3 from pass Z.
- v1.12.5, "Review fixes (pass Y)" ✅: three P3 from pass Y.
- v1.12.4, "Review fixes (pass X)" ✅: five P3 from pass X.
- v1.12.3, "Review fixes (pass W)" ✅: one P3 from pass W, pixel-density resize.
- v1.12.2, "Review fixes (pass V)" ✅: four P3 from pass V and a deterministic jump test.
- v1.12.1, "Review fixes (pass U)" ✅: five P3 from pass U.
- v1.12.0, "Weekly Challenge" ✅: Weekly mode with weekly twists; four P3 from pass T.
- v1.11.0, "Feel" ✅: speed-based preview, optional vibration; three P3 from pass S.
- v1.10.0, "Replay & Performance" ✅: replay suite, COURSE_GEN, fmtNum, Zen idle pause; two P3 from pass R.
- v1.9.19, "Zen records policy and review fixes (pass Q)" ✅: owner's Zen decision; two P3 from pass Q.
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

## 2.1.0 (owner request, 2026-12-21)
Released: Ranked / Unranked switch, revives (1 ranked, 3 unranked; shards or a rewarded ad), shard wallet, and ads adapter with mobile banner slots. The owner allowed ads for these features only. No ad network is connected yet; it needs the owner's own account (for example CrazyGames or Poki) and a build that calls `Ads.use(provider)`. Never show a placeholder or fake ad.

## 2.1.7 (2026-12-24)
Released as `fb04c22`, with `submit-run` v4 and `submit-daily` v6. Next candidates: PRODUCT_BACKLOG, "Now (after 2.1.7)"; the small defects still open are in KNOWN_ISSUES, "From the reviews of 2.1.7" (all P4). The owner still has to choose an ad network (CrazyGames or Poki) and create the account.
The repository is shared: fetch first, merge the other contributor's commits before adding work, never rewrite them (CLAUDE.md rule 8).

## 2.1.8 (2026-12-25)
Released as `d9dbcd0`: looks only, no server change. 2.1.9 (`750c9b7`, 2026-12-25) holds the points of its two reviewers, also looks only.

## 2.1.10 (2026-12-25)
Released as `2114c1b`, with `submit-run` v5 and `submit-daily` v7. From here on a release that changes the game logic deploys the functions **before** the page: `_shared/older.ts` lists the earlier releases whose waiting runs are still accepted (add the outgoing release on top; server/supabase/README.md). 2.1.11 (`a2ab5bc`, 2026-12-25) changes no game logic: no server change. Its menu offers a newer version when `sw.js` on the site names one (`Newer` in `src/main.js`), so `sw.js` and the page have to be published together, as `tools/site.js` does. 2.2.0 (`91bd594`, 2026-12-25) adds photo mode (`Render.photo`, the branch `'photo'` in `Render._camera`, `SCREENS.photo`), pictures at the full resolution of the screen (`Render.screenshot(true)`, `Render.px`) and one way for all pictures to reach the player (`UI.give`), and changes no game logic either. 2.3.0 (`3a862de`, 2026-12-25) adds Watch replay: `Replay` in `src/main.js` plays the recording of the last run (`run.rec`, the same one the server checks) step by step, `SCREENS.replay` has its controls, and the camera is photo mode's (`cameraPad`). A replay books, records and sends nothing; the camera of the run goes on unseen while the player's shows (`view.chase`), and the slider lays its way anew (`Render.chase`). No game logic changed. 2.3.1 (`6893d06`, 2026-12-27) fixes what two audits of 2.3.0 found and changes no game logic. What to know for later work: colours of texts over the sky come from `UI.onSky`, of those on the course from `UI.onDark` (`UI.applyColors`), boxes in panels use `--tile` and `--tile2`; a screen is built again in place with `UI.again()`; a pop-up with a key replaces the one before it (`UI.pop(text, big, key)`); the picture of a run a moment before its end is `Render.moment(run, w, h)`, from `Main.trace`; `tools/preview.js` draws the picture for links. 2.4.0 (`9d7713f`, 2026-12-27) adds the Android app and changes no game logic. What to know for later work: android/README.md first. The app shows the live page, so every page has to work in every app that was ever published; what the app lends is used in `src/app.js` alone; no frame of another site may appear in it. A new file needs the owner's key. `.github/workflows/android.yml` builds the app and tries it in emulators, also when a new page is pushed to `main`. 2.5.0 (`9a808b5`, 2026-12-27) adds Challenge a friend. What to know for later work: `src/race.js` packs a run into a link (`Race.pack`) and reads one (`Race.decode`); its tables, steps and odds are the format, so any change to them needs a new `Race.V` that can still read the old one; every link that was ever sent leads to `race/`, so that page stays, also after a rollback; nothing from a link may be booked, recorded or sent; the family build has a stub in its place; inside the Android app the link goes out by the app's own sheet (`App.text`). 2.5.1 (`caeb459`, 2026-12-27) repairs what the reviews of 2.5.0 found. What to know for later work: no link may hold a long row of letters and digits (`Race.dress` keeps to 80; Apple's Messages takes 600 and cuts at 650; DEVELOPMENT, "Challenge links"); anything that is said about a link in a messenger has to be tried with links the game itself has made; `sw.js` knows the game's page by `const VERSION = '` and its closing `</html>`. 2.5.2 (`9724e68`, 2026-12-28) holds the small findings of the last review of 2.5.1 and the repair for a zoomed page (`UI.unzoom`); what is drawn over what is written down in DEVELOPMENT ("What is drawn over what"). What fingers do in the iPhone simulator, and what they do not: TESTING, the parts `fingers-…`. Next candidates: PRODUCT_BACKLOG, "Now (after 2.5.2)".

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
