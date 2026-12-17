# Product backlog

Ordered by value to players ÷ cost. Items move to a release in ROADMAP.md when work starts. Defects live in KNOWN_ISSUES.md.

Legend: **[G]** gameplay · **[C]** content · **[V]** visual · **[A]** audio · **[U]** UI/UX · **[P]** performance · **[Q]** QA/tooling · effort S/M/L.

## Refinement directive (from v1.13.3) — gameplay review of an iPhone Classic run

Source: the owner's written gameplay review (based on footage of their iPhone play; the footage itself was not available here) and the owner's refinement directive. Ranked scores, course generation, physics, replays and the online leaderboard (still off) must not change; every item below is presentation-only unless it says otherwise.

### Review findings mapped to the code (v1.13.3)
| Review finding | Status | Evidence |
|---|---|---|
| Graphical detail 6.5/10: flat, bright track; little lighting depth | **Confirmed opportunity** | Baseline screenshots: near track tiles render almost uniformly pale; lighting is one fixed sun + ambient; bloom is off below High |
| Visual variety with distance | **Partly addressed** (six scenery biomes since 1.7) — **opportunity** remains | The first biome change comes at 1,500–2,500 m, so a ~2 km run (the reviewed one: 1,976 m) sees one change at most |
| Collectible satisfaction | **Confirmed opportunity** | A shard gives a text pop, one sound and 14 particles; no ring, no chain pitch, no HUD reaction |
| Speed sensation | **Partly addressed** (speed FOV, boost FOV kick, wind audio) — **opportunity** | No streaks or environmental cue at high speed; motion blur is off on every preset |
| Obstacle visibility | **Unverified → audit** | Hazards already have stripes, edges and warning diamonds; distant edges fade into fog |
| Standalone / PWA | **Partly addressed** (manifest, service worker, offline, install button on Android/desktop, fullscreen hidden on iPhone) — **opportunity** | No `apple-mobile-web-app-*` meta, no iPhone "Add to Home Screen" guidance, no standalone detection in UI |
| Mobile interface, replayability, gameplay | Already strong (8–8.5) | Not changed by this directive |

### Baseline (v1.13.3, frozen build; seed BASELINE-1, Classic, Medium preset, autopilot)
Measured in the container (headless Chromium, SwiftShader software GL). JS cost is meaningful; GPU-synced times are software rendering and only useful *relative* to another build in the same container. **No real-device frame rates are claimed.**
| View | Distance | km/h | JS ms/frame (median / p90) | GPU-synced ms (median, software) | Draw calls | Triangles | Heap |
|---|---|---|---|---|---|---|---|
| Phone 390×844 @2x | 0 / 600 / 2000 / 5000 m | 107 / 187 / 238 / 259 | 0.6/1.0 · 0.4/0.7 · 0.5/1.1 · 0.4/0.7 | 22 · 23 · 28 · 23 | 13–16 | 6.0–7.7 k | 11 MB |
| Desktop 1280×720 | 0 / 600 / 2000 / 5000 m | 106 / 186 / 238 / 259 | 0.6/1.2 · 0.5/0.8 · 0.5/1.0 · 0.3/0.6 | 16 · 16 · 23 · 15 | 13–16 | 6.0–7.7 k | 13 MB |

### Refinement items (priority order A → E)
| # | Item | Acceptance criteria | Status |
|---|---|---|---|
| A1 | [V] Track material and lighting depth: per-tile bevel shading, a light pool from the ball on the track and nearby obstacles, emissive edges that cut through fog, obstacle rim light; off on Ultra Low | Before/after shots at 600 m and 5000 m show tile definition and readable edges; JS ms within noise of baseline (abbench B/A ≤ 1.05); software-GPU ms ≤ +10 %; replay/score goldens unchanged; Ultra Low output unchanged | in progress |
| A2 | [V] Restrained glow on Medium (cheap emissive halo, not full-screen bloom) | Only if A1 leaves the scene flat; no extra full-screen pass on Low/Medium | proposed |
| B1 | [V] Presentation-only sectors earlier and more often (first change by ~800 m), plus a short sector-name card | Same seed → same sectors; ranked replays and scores bit-identical; transitions blend; first change before 1,000 m on every seed tested | proposed |
| C1 | [V/A] Pickup feedback: expanding ring + chain-pitched shard chime + HUD shard counter pulse | Exactly once per pickup (test); scoring unchanged; respects sound, reduced-motion and particle settings; cleared on restart/quit | proposed |
| C2 | [V] High-speed streaks (world-space wind lines above ~200 km/h) | Off with reduced motion or particles at 0; HUD readable at max speed; no flashing | proposed |
| D1 | [V] Hazard visibility audit: telegraphing distance vs speed, edge contrast in fog, moving-platform cues | Audit table; fixes are visual only; reach/tunnel/replay suites pass | proposed |
| E1 | [U] iOS standalone: `apple-mobile-web-app-capable`, status-bar style, title; iPhone Safari "Add to Home Screen" hint in Settings (hidden when already standalone); standalone detection | Meta present in built page; hint shown only on iPhone/iPad Safari, not standalone; saves untouched by SW updates (test); owner device checks listed | proposed |

### Checkpoint / resume record
Resume from the newest row: read it, run `bash tests/run-all.sh`, then continue with the next item marked *in progress* or *proposed*. Baseline captures: `tools/shots.js` (added with A1).
| Date | Version / commit | State |
|---|---|---|
| 2026-12-17 | v1.13.3 / 2b4504c | Baseline recorded; A1 started |

## Earlier backlog (before the refinement directive; much of it shipped — see CHANGELOG)
## Next up (v1.3 – v1.5)
| Item | Why | Effort |
|---|---|---|
| [G] Generation director: intensity budget, build → peak → cooldown waves, recency-weighted picks, family cooldowns, a transition compatibility table | Audit: difficulty plateaus at about 75 s; up to 12 hard segments in a row; 23 % of rows are settle filler | M |
| [C] ~15 new segment types (stepping stones, rollers, stair drop, swaying bridge, collapsing bridge, esses, gate run, hurdle field, funnel, shutter walls, ridge launch, overpass, island hop, launch pad, rotor bridge) → 40+ types, 50+ variations with tunnels | Variety: about 14 distinct mechanics today | L |
| [G] Reduce settle filler: chain compatible segments without fully re-centring | 44.6 % featureless rows at d=1 | M |
| [V] Replace the coarse tunnel-roof dither fade with a smoother see-through (blue-noise dither or alpha) | Screenshot review: reads as noise | S |

## Later (v1.6 – v2.0)
- [C] More modes: Checkpoint Challenge, Weekly seed (Rooftop, No-Jump and Precision shipped in 1.7.0).
- [G] Grind rails (a rideable thin rail with balance steering); wall-ride banks.
- [G] Secret / branching routes revealed by jumps; vertical transitions between levels.
- [U] "Obstacles avoided" statistic (needs an engine hook; near misses already cover close passes).
- [V] Photo mode (pause, free orbit, hide HUD, screenshot) and a cinematic replay of the last run.
- [A] Tunnel ambience, wind rising with speed, layered music intensity driven by speed and combo.
- [Q] Replay-based regression tests (record → replay → identical result).
- [G] Course editor beyond rules: hand-placed segment sequences (shareable course codes for rules shipped in 1.9.0).
- [G] v2.0 candidates: gravity flips or loops (track-space engine change), dynamic weather (rain streaks and fog), destructible obstacles.

## Ideas pool (unranked)
- Accessibility: one-switch mode (auto-steer, jump only); colour-blind hazard patterns per type.
- Haptics on mobile (vibration on land and crash, behind a setting).
- Speed-based dynamic FOV and preview distance on low-end presets (audit P2: Ultra Low shows < 0.8 s of track at top speed).
