# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.17.5, "Game-core fixes from pass CS" (see CHANGELOG). Before it: v1.17.4, "Account form on phones, own-row marking"; v1.17.3, "Sign-in for older accounts"; v1.17.2, "Fairer account limits, reserved names"; v1.17.1 (pass CP fixes) and v1.17.0, "Online for every ranked mode" (verified on the published site). Before those: v1.15.0, "Mid-ground towers" — after v1.14.1, "Review fixes: warning colours, streaks, online robustness, touch targets" — after v1.14.0, "Depth & Feedback: lighting depth, readable hazards, pickup chains, speed streaks, earlier sectors, iPhone home screen" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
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
- **Exact next action:** v1.16.1: online play is on in the published game (owner set the Site URL). Waiting on the owner: their own sign-in and cross-device check (v2.0.0 needs it) and the SMTP decision. Next: regression pass CP on 1.16.1 (CO was not clean), refinement backlog. Earlier: v1.16.0: the leaderboard backend is live on the owner's Supabase project (efcumtwepvqtwzhyepdy) and verified end to end. Waiting on the owner: the Site URL step (then fill `ONLINE_CONFIG` and release), and the owner's real cross-device check, which v2.0.0 needs. Meanwhile: regression pass on 1.16.0 (online client and server changed), refinement backlog. Earlier: v1.15.6 released (pass CN fixes). Passes CM and CN were both clean (no P0–P2): the two-consecutive-clean-pass condition is met. v2.0.0 and FINAL_REPORT.md are held only for the owner's live verification of the online leaderboard (ROADMAP.md defines 2.0.0 with it; owner steps in server/supabase/README.md). Next: further refinement from the owner's review where evidence supports it, real-device checks listed for the owner, and a regression pass after the next substantive change. Earlier: v1.15.5 released (pass CM fixes; CM was clean: no P0–P2 from either reviewer, the first of two consecutive clean passes). Next: regression pass CN on v1.15.5 with two fresh reviewers; if clean, the two-pass condition is met again, but v2.0.0 still waits for the owner's live leaderboard verification (ROADMAP.md). Earlier: v1.15.4 released (High bloom readability; pass CL fixes — CL was not clean: one latent online P2, so the clean-pass count restarts). Next: regression pass CM on v1.15.4 with two fresh reviewers (src/ and server/, every file read in full); then remaining refinement work needs real-device looks (iPhone: bloom on High, chevrons, diamonds, streaks, tunnel entries). v2.0.0 still waits for two consecutive clean passes and the owner's live leaderboard verification. Earlier: v1.15.3 released with the pass CK fixes (CK was not clean: two latent online P2s; the clean-pass count restarts after CH and CJ). Next: regression pass CL on v1.15.3, then the refinement backlog (A2 restrained glow on Medium: assess with screenshots first). v2.0.0 also waits for the owner's live leaderboard verification (ROADMAP.md). Earlier: v1.15.2 released after passes CH and CJ (two consecutive clean passes: no P0–P2). v2.0.0 is held: ROADMAP.md defines it with the verified cross-device leaderboard, which needs the owner's free-tier Supabase setup (steps in server/supabase/README.md). Next: regression pass CK on v1.15.2, and the refinement backlog (A2 restrained glow on Medium: assess with screenshots first; further items from the owner's gameplay review). Earlier: release v1.15.1 (pass CG fixes, sharper streaks) once its fresh-clone suite is green, then regression pass CH on it; v2.0.0 after two consecutive clean passes (CG found a latent P2, so the count restarts). Then the refinement backlog (D1 moving-platform cues, A2 restrained glow). Earlier: release v1.15.0 (fresh-clone suite on 5644c02 green), then regression pass CG on it (CE was clean; CF found no P0–P2 but its suite was red, so it does not count); if CG is clean, v2.0.0 and FINAL_REPORT.md; then the refinement backlog (A2 restrained glow on Medium, D1 moving-platform cues, streak visibility on dense screens). Earlier: pass CE was clean (first of two); full suite on the pass CE fixes, release v1.15.0, then pass CF (a second clean pass leads to v2.0.0 and FINAL_REPORT.md), then the next refinement items in PRODUCT_BACKLOG.md (its checkpoint table is the resume point). Earlier plan: regression pass BY on v1.13.3, again with two reviewers who together read all of `src/` and `server/` (BX found a latent P2). Earlier: regression pass BX on v1.13.2 with two reviewers that together read all of `src/` and `server/` (BW found no P0–P2 but did not read all of `src/`, so it is not counted). Earlier: regression pass BW on v1.13.1 (pass BV on v1.13.0 found P2s BV1–BV2, fixed in v1.13.1). Before that, BV was planned as: regression pass BV on v1.13.0, the first to cover the online leaderboard code (`src/online.js`, `server/`). Pass BU was clean on code without it; v2.0.0 needs two consecutive clean passes on code that includes it (fresh-clone suite + new independent review of all of `src/`, including `tests/layout.js` at phone sizes). Leaderboard phases 3–4 are on branch `wip/leaderboard-phase3` (merged with main up to v1.12.44, tested); release them once the passes allow. Then merge branch `wip/leaderboard-phase3` (leaderboard phase 3, tested, unreleased) and release it. Count clean passes by the 2026-12-16 rule: a P0–P2 finding restarts the count, P3 findings are fixed in a patch without restarting it. In parallel, leaderboard phase 3 per ONLINE_LEADERBOARD.md: the lazy, offline-safe client layer and a mock backend with the planned API, then browser tests (sign-in, submit, offline queue, board display, unreachable service).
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

## Continuation steps for a new session
1. `cd /home/user/prism-descent` (or clone `TheTwinSagez-bit/prism-descent`) and run `git pull`.
2. Read CLAUDE.md, this file, SESSION_PROGRESS.md and KNOWN_ISSUES.md.
3. Run `bash tests/run-all.sh` to confirm a green baseline.
4. Continue with *Next release* above.

Each session must be started by the owner: nothing here resumes by itself.
