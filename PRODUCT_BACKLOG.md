# Product backlog

Ordered by value to players ÷ cost. Items move to a release in ROADMAP.md when work starts. Defects live in KNOWN_ISSUES.md.

Legend: **[G]** gameplay · **[C]** content · **[V]** visual · **[A]** audio · **[U]** UI/UX · **[P]** performance · **[Q]** QA/tooling · effort S/M/L.

## Now (after 2.5.2, 2026-12-28)

Ordered by value to players ÷ cost.

| # | Item | Why | Effort |
|---|---|---|---|
| 1 | **Owner:** choose an ad network (CrazyGames or Poki) and create the account | The ad button on the revive offer, the phone banners and the reward adapter are built and tested with stand-in providers; without an account nothing is shown | then S |
| 2 | **Owner:** look at Online leaderboards (2.1.8 to 2.1.11), the menu, the results and a revive (2.1.10: how far back it goes, and the time to look), saving a picture in photo mode and Share results (2.2.0, its new card 2.3.1), Watch replay (2.3.0), the 3-2-1 after a pause and Back from a screen to the menu (2.3.1) on the real iPhone; send yourself a challenge (2.5.1; those of 2.5.0 were cut by Messages after a run of more than about a minute and a half) in Messages and WhatsApp: is the link blue to its end, does a card appear, does a tap open "Can you beat …?", does Challenge back open the share sheet | Phones are only emulated here | — |
| 3 | **Owner:** keep the signing key of the Android app in a safe place; have somebody with an Android phone install it once; decide whether to register as a developer with Google before its rule becomes worldwide in 2027 (android/README.md) | Without the key the app can never be updated; the emulators are no phone; after the rule comes, unregistered apps take a longer way with a day of waiting | — |
| 4 | **A short video of a run to share:** from the replay on the results screen, 5 to 10 seconds, upright, with the score and the name of the game in it, through the phone's own share sheet; made by the browser, nothing goes to a server | A picture shows a score, a video shows the game: the thing people post. Tried on 2026-12-28, without touching the game (the try lies on the branch `wip/clip`, `tools/clip/`). The way to take: picture by picture (the loop stopped, `Main.update(1 / 30)` in the replay, the canvas and the text over it into a `VideoEncoder`, a writer for MP4 of about 25 lines), so the video is smooth however slow the phone is, and is often done sooner than it lasts: 10 s at 720×1280 and 30 pictures a second took 19 s on a machine without a graphics card with two more beside it, 6 MB at 6 Mbit/s. For browsers without `VideoEncoder`: `MediaRecorder` on the canvas, in real time (Chromium: MP4, 540×968, 6 s, 1.3 MB; Safari in the iPhone simulator, iOS 26.5: MP4, 540×960, plays it and takes the file for its share sheet; it has `VideoEncoder` too, not tried yet). To be found out: Firefox, the Android app (its bridge passes on pictures only: needs a new file of the app, or saving), whether the text with the challenge's link survives beside a file in the messengers, the sound | M |
| 5 | **Race the leaderboard:** tap a player on Online leaderboards and race the ghost of their verified run; the server keeps those ghosts, which would make the links of a challenge short as well | Two people compare scores here; now they see only a number. Needs a deployment of the server functions and a table for the ghosts (the owner's OK) | M–L |
| 6 | [G] Branching routes revealed by jumps | More to decide on a course; needs generator, reachability and verifier work | L |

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
| A1 | [V] Track material and lighting depth: per-tile bevel shading, a light pool from the ball on the track and nearby obstacles, emissive edges that cut through fog, obstacle rim light; off on Ultra Low | Before/after shots at 600 m and 5000 m show tile definition and readable edges; abbench B/A ≤ 1.05; replay/score goldens unchanged; Ultra Low track lighting unchanged | ✅ v1.14.0 — abbench B/A 1.089 / 1.040 / 1.040 (median within); goldens unchanged; browser test for the per-preset switch. 🟡 real-device look |
| B2 | [V] Mid-ground towers: course-anchored scenery rising from the void beside the track, tops below the track, kept clear of every part of it, so the world streams past at speed (depth + speed cue) | Never within 14 m of any track row ±320 m; never drawn through the sphere/ghost; off on Ultra Low; one draw call; abbench ≤ 1.05; goldens unchanged | ✅ v1.15.0 — browser test (clearance ≥ 12 m from tile edges, tops below the track, same per seed, none on Ultra Low; mutation-checked); abbench B/A 1.027 (lit windows cost 1.055–1.062, dropped). 🟡 real-device look |
| A2 | [V] Restrained glow on Medium (cheap emissive halo, not full-screen bloom) | Only if A1 leaves the scene flat; no extra full-screen pass on Low/Medium | Assessed (screenshots, Medium vs High at 600 / 2000 m, phone and desktop): Medium is not flat (clear panels, edge glow), so no glow is added. The assessment found High's bloom washing the track to white instead: fixed (Unreleased; clipped near-track pixels 35 % → 0 %, browser test). 🟡 real-device look |
| B1 | [V] Presentation-only sectors earlier and more often (first change by ~800 m); the existing sector-name pop-up announces each | Same seed → same sectors; ranked replays and scores bit-identical; transitions blend; first change before 1,000 m on every seed tested | ✅ v1.14.0 — unit test on 60 seeds (0.7–0.95 km, then 1.1–1.8 km); blend test unchanged; goldens unchanged |
| C1 | [V/A] Pickup feedback: ring pulse from the ball + chain-pitched shard chime + chain count in the pop-up | Exactly once per pickup (test); scoring unchanged; respects sound, reduced-motion and particle settings; cleared on restart/quit | ✅ v1.14.0 — browser test (effects = pop-ups = sounds = rings = shards taken); first ring version was too large and was left behind for the camera to fly through, so rings now follow the ball |
| C2 | [V] High-speed streaks (camera-space lines above ~170 km/h) | Off with reduced motion, Ultra Low or particles at 0; HUD readable at max speed; no flashing | ✅ v1.14.0 — browser test; 5,000 m screenshot. ✅ high-density screens: ribbons of a fixed CSS width (browser test; not checked on a phone) |
| D1 | [V] Hazard visibility audit: telegraphing distance vs speed, edge contrast in fog, moving-platform cues | Audit table; fixes are visual only; reach/tunnel/replay suites pass | ✅ v1.14.0 for warning diamonds (contrast-chosen colour, after pass BY found the first shader lift lowered contrast on light themes) and fog on hazard outlines (audit below); moving-platform cues: direction chevrons ✅ v1.15.2 (browser test incl. which way the tips lean; not checked on a phone); diamonds on light-sky themes darker on alternate facets ✅ v1.15.2 (Whiteout on-screen median contrast 9.5–9.7:1, was 7.1:1) |
| E1 | [U] iOS standalone: `apple-mobile-web-app-capable`, status-bar style, title; iPhone Safari "Add to Home Screen" hint in Settings (hidden when already standalone); standalone detection | Meta present in built page; hint shown only on iPhone/iPad Safari, not standalone; saves untouched by SW updates (test); owner device checks listed | ✅ v1.14.0 — deploy test with an emulated iPhone user agent. 🟡 owner checks below |

### D1 audit: how far ahead hazards show (v1.14.0)
Drawn track = max(preset distance, min(220 m, 1.2 s × speed)); fog reaches about 80 % at the end of it. Obstacle-edge fog includes v1.14.0's outline relief (×0.65).
| Preset | km/h | Drawn m | Seconds visible | Surface fog 1 s ahead | Obstacle-edge fog 1 s ahead |
|---|---|---|---|---|---|
| Ultra Low | 120 / 200 / 280 | 115 | 3.5 / 2.1 / 1.5 | 13 / 33 / 54 % | 7 / 18 / 30 % |
| Low | 120 / 200 / 280 | 140 | 4.2 / 2.5 / 1.8 | 9 / 23 / 41 % | 5 / 13 / 22 % |
| Medium | 120 / 200 / 280 | 160 | 4.8 / 2.9 / 2.1 | 7 / 18 / 33 % | 4 / 10 / 18 % |
| High | 120 / 200 / 280 | 220 | 6.6 / 4.0 / 2.8 | 4 / 10 / 19 % | 2 / 6 / 11 % |
| Ultra | 120 / 200 / 280 | 300 | 9.0 / 5.4 / 3.9 | 2 / 6 / 11 % | 1 / 3 / 6 % |
Every preset shows at least 1.2 s of track (the existing speed-based preview). Warning diamonds sit above their obstacle; on dark-sky themes with dark warning colours they were close to invisible against the skyline and are two-tone from 1.14.1 (the theme's warning colour plus a contrasting tone of it on alternate facets), measured on screen against the flat colour (browser test); a substitute colour chosen against fog and skyline was tried and dropped after pass CA measured it worse against the track. Limit of this audit: it measures fog by distance only; themes with dense fog (fog colour close to the track) read shorter than the table suggests, and the owner's eye on a phone is the real check.

### Owner checks on real devices (not possible here)
1. iPhone Safari: open the site, Settings → Data → Offline & install shows the Add to Home Screen hint; add it; the home-screen app opens full screen with the status bar over the dark sky, HUD clear of the notch and home indicator; it says "Running as an installed app"; it plays in flight mode.
2. iPhone: copy save data in Safari, import it in the home-screen app; progress appears.
3. iPhone and Android: the track's new panel shading, the ball's light, warning diamonds, pickup rings, speed streaks and moving-platform chevrons look right and the game stays smooth (no frame rate claim has been made).
4. Android Chrome: Install app still appears (unchanged).

### Checkpoint / resume record
Resume from the newest row: read it, run `bash tests/run-all.sh`, then continue with the next item marked *in progress* or *proposed*. Baseline captures: `tools/shots.js` (added with A1).
| Date | Version / commit | State |
|---|---|---|
| 2026-12-17 | v1.13.3 / 2b4504c | Baseline recorded; A1 started |
| 2026-12-17 | v1.14.0 | A1, B1, C1, C2, D1 (diamonds, fog), E1 shipped; next: regression pass BY, then A2 / D1 moving-platform cues / new items from review |
| 2026-12-17 | v1.14.1 | Pass BY, BZ and CA findings fixed (two-tone diamonds, streak placement, online retry/refresh/account robustness, 44 px touch sliders); next: regression pass CB, then B2 mid-ground towers (prototype saved, not shipped) / A2 |
| 2026-12-17 | v1.15.0 | B2 mid-ground towers, then pass CB fixes (towers never vanish in view or hide far track; online look-up/lock/rename robustness); next: regression pass CC on v1.15.0, then A2 / D1 moving-platform cues / streak visibility on high-density screens |
| 2026-12-17 | v1.15.0 (324bc74) | pass CC fixes: tower pop-in after a countdown and at the draw range's end; stray "null" in Settings → Data; online sign-out with an expired token and other latent online fixes; next: pass CD, release, then A2 / D1 |
| 2026-12-18 | v1.15.1 | Pass CG fixes (page/server game-logic handshake), streaks on high-density screens; next: pass CH |
| 2026-12-18 | v1.15.2 | D1 moving-platform chevrons, darker diamond facets on light-sky themes, passes CH and CJ fixes (two consecutive clean passes); next: A2 assessment (screenshots on Medium vs High), further review-driven items; v2.0.0 waits for the owner's live leaderboard verification |
| 2026-12-18 | v1.15.3 | Pass CK not clean (two latent online P2s), all P2/P3 fixed; the clean-pass count restarts; next: pass CL on v1.15.3, A2 assessment |
| 2026-12-18 | v1.15.4 | A2 assessed (Medium not flat; High bloom fixed); pass CL not clean (one latent online P2), all P2/P3 fixed; tunnel-roof see-through reassessed (no visible noise in sampled entries, change not kept); next: pass CM on v1.15.4 |
| 2026-12-18 | v1.15.5 | Pass CM clean (no P0–P2): first of two consecutive; P3s fixed; next: pass CN on v1.15.5 |
| 2026-12-18 | v1.15.6 | Pass CN clean (no P0–P2): passes CM and CN are two consecutive clean passes; v2.0.0 held for the owner's live leaderboard verification; next: refinement items needing evidence, pass CO after the next substantive change |

## Earlier backlog (before the refinement directive; much of it shipped — see CHANGELOG)
## Next up (v1.3 – v1.5)
| Item | Why | Effort |
|---|---|---|
| [G] Generation director: intensity budget, build → peak → cooldown waves, recency-weighted picks, family cooldowns, a transition compatibility table | Audit: difficulty plateaus at about 75 s; up to 12 hard segments in a row; 23 % of rows are settle filler | M |
| [C] ~15 new segment types (stepping stones, rollers, stair drop, swaying bridge, collapsing bridge, esses, gate run, hurdle field, funnel, shutter walls, ridge launch, overpass, island hop, launch pad, rotor bridge) → 40+ types, 50+ variations with tunnels | Variety: about 14 distinct mechanics today | L |
| [G] Reduce settle filler: chain compatible segments without fully re-centring | 44.6 % featureless rows at d=1 | M |
| [V] Replace the coarse tunnel-roof dither fade with a smoother see-through (blue-noise dither or alpha) | Screenshot review: reads as noise | S — reassessed 2026-12-18: the fade already uses interleaved-gradient noise; at six autopilot tunnel entries (phone 390×844 @2×, desktop 1280×720, High) the faded pieces were not visible as noise, and an outline-only variant looked identical in the same frames, so it was not kept. Needs a real-device look at a manual tunnel entry before more work |

## Later (v1.6 – v2.0)
- [C] More modes: Checkpoint Challenge (Rooftop, No-Jump and Precision shipped in 1.7.0, the Weekly Challenge in 1.12.0).
- [G] Grind rails (a rideable thin rail with balance steering); wall-ride banks.
- [G] Secret / branching routes revealed by jumps; vertical transitions between levels.
- [U] "Obstacles avoided" statistic (needs an engine hook; near misses already cover close passes).
- ✅ [V] The results card with the picture of the run instead of a drawn track: 2.3.1. (Photo mode is in 2.2.0, the replay of a run with a free camera in 2.3.0.)
- [V] A replay as a short video to share (the browser would have to record the picture; to be tried on real phones first).
- ✅ [A] Tunnel ambience, wind rising with speed, music that follows speed and skill chains (tempo and harmony).
- ✅ [Q] Replay-based regression tests (record → replay → identical result): `tests/replay.js`, 1.10.0.
- [G] Course editor beyond rules: hand-placed segment sequences (shareable course codes for rules shipped in 1.9.0).
- [G] v2.0 candidates: gravity flips or loops (track-space engine change), dynamic weather (rain streaks and fog), destructible obstacles.

## Ideas pool (unranked)
- Accessibility: one-switch mode (auto-steer, jump only); colour-blind hazard patterns per type.
- ✅ Haptics on mobile (vibration on land and crash, behind a setting): 1.11.0.
- ✅ Speed-based preview distance on low-end presets (at least 1.2 s of track on every preset): 1.11.0.
