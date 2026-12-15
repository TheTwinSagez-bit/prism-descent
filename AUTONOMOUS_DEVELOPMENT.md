# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **PAUSED by the owner on 2026-12-15.** Do not resume any development until the owner explicitly says RESUME.
- **Latest release:** v1.3.0, "Director" (see RELEASE_HISTORY.md), deployed from `133f43b`; CI and Pages green. `main` is production, and GitHub Pages deploys every push.
- **Unreleased work:** v1.4.0, "Biomes", is code-complete and committed as a local checkpoint ("WIP v1.4.0 — Biomes, paused"). It has **not** been pushed or deployed (see Checkpoint).
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.

## Checkpoint (update at every stable step)
- **Last released commit:** `133f43b` (v1.3.0) on `main`.
- **Paused checkpoint:** the local v1.4.0 WIP commit on top of `main`; VERSION is already `1.4.0`.
- **Done for v1.4.0 (steps 1–3, 5, 6 below):**
  - `src/biomes.js`: six biomes and a seeded shuffle-bag schedule (1.5–2.5 km each, 220 m cross-fade);
  - biome-driven sky tint, aurora and storm flashes, skyline shape, motes and fog in `render.js`;
  - Settings → Graphics → Biomes toggle (off keeps the theme exactly); flashes respect reduced motion and reduced flashing;
  - mote loop without per-frame allocations;
  - 50 presets, all passing `Themes.warnings` and the new speedometer contrast check;
  - R4 (no redraw while paused unless `Render.dirty`, including after a WebGL context restore);
  - 15 (12–13 px labels scale with text size);
  - 22 (tables in `.scroll` boxes keep their natural width and scroll sideways);
  - 23 (`pointer: coarse` makes small buttons, tabs and summaries 44 px; switches are 52×32 inside full-width label rows).
- **Verified locally on the WIP code:**
  - unit 47/47;
  - reach: 60 runs, 0 deaths;
  - tunnels 192/0;
  - stress: 10,004 segments, 0 problems; 1,000 jumps, 0 deaths; 1,003 tunnel transitions; 100 restarts deterministic;
  - browser 29/29;
  - deploy 10/10;
  - phone audit (360×740, touch): no horizontal overflow; only switches under 40 px, and those are inside larger tappable rows.
- **Not yet done:**
  1. interleaved A/B `Main.update` benchmark, v1.3.0 (`133f43b`) against the WIP, using the method in PERFORMANCE.md (it was interrupted by the pause, so there is no result);
  2. docs: CHANGELOG [1.4.0], README (biomes, 50 themes), ROADMAP, TESTING, KNOWN_ISSUES (mark R4/15/22/23 ✅ after release), QUALITY_METRICS, PERFORMANCE (mote allocation fix and the A/B result), RELEASE_HISTORY, DEVELOPMENT hardware checklist (biome look, storm flashes);
  3. push to `main`, then verify CI and the Pages deploy.
- **Exact next action (only after RESUME):** run the A/B benchmark in step 1 above. If there is no regression, write the docs in step 2, amend nothing (add a new commit), then push and verify (step 3).

## Next release: v1.4.0, "Biomes"
Goal: long runs travel through visibly different places, without ever overriding the player's own colour theme.
1. **Biome table**: about 6 original biomes (for example Neon City, Crystal Caverns, Deep Space, Storm Front, Sunken Grid, Aurora Heights). Each defines:
   - its scenery (building and prop shapes and density);
   - an ambient particle effect (dust, snow, sparks, none);
   - a light, fog and sky tint as a *blend amount* applied on top of the theme, never a replacement.
2. **Transitions**: a biome lasts roughly 1.5–2.5 km and cross-fades over about 200 m. The course is seeded and deterministic, so the same seed gives the same biomes.
3. **Setting**: Settings → Graphics → *Biomes* on/off. Off keeps the theme exactly. Ultra Low has no particles.
4. **Performance**: no new per-frame allocations. Scenery reuses the instanced meshes. Measure `Render.frame` before and after with an interleaved A/B (method in PERFORMANCE.md).
5. **Themes toward 50**: about 21 new original presets. Every preset must pass `Themes.warnings` (unit test).
6. **P2 fixes**: R4 (stop rendering while paused), 15 (text size misses 12 px labels), 22 (tables overflow on phones), 23 (touch targets under 40 px).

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
