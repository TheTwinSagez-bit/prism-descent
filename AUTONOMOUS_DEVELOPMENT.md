# Autonomous development — read this first

Prism Descent is developed in continuous release cycles: audit → prioritise → implement → test → document → release → verify → reassess. The standing rules are in CLAUDE.md. This file says where things stand and what to do next.

## Current state
- **Latest release:** v1.3.0, "Director" (see RELEASE_HISTORY.md). `main` is production, and GitHub Pages deploys every push.
- **Open defects:** no P0 or P1. The P2/P3 list is in KNOWN_ISSUES.md.
- **Tests:** `bash tests/run-all.sh` covers unit, reach, tunnels, stress, browser and deploy. Run the heavy suites one at a time.

## Checkpoint (update at every stable step)
- **Last stable commit:** the v1.3.0 release commit on `main` (see `git log`); CI and Pages results are in SESSION_PROGRESS.md.
- **Active task:** v1.4.0, step 1.
- **Exact next action:** design the biome table (step 1 below) in a new `src/biomes.js`, loaded after `themes.js`, and add it to `ORDER` in `tools/build.js`.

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
