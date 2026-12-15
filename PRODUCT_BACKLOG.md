# Product backlog

Ordered by value to players ÷ cost. Items move to a release in ROADMAP.md when work starts. Defects live in KNOWN_ISSUES.md.

Legend: **[G]** gameplay · **[C]** content · **[V]** visual · **[A]** audio · **[U]** UI/UX · **[P]** performance · **[Q]** QA/tooling · effort S/M/L.

## Next up (v1.3 – v1.5)
| Item | Why | Effort |
|---|---|---|
| [G] Generation director: intensity budget, build → peak → cooldown waves, recency-weighted picks, family cooldowns, a transition compatibility table | Audit: difficulty plateaus at about 75 s; up to 12 hard segments in a row; 23 % of rows are settle filler | M |
| [C] ~15 new segment types (stepping stones, rollers, stair drop, swaying bridge, collapsing bridge, esses, gate run, hurdle field, funnel, shutter walls, ridge launch, overpass, island hop, launch pad, rotor bridge) → 40+ types, 50+ variations with tunnels | Variety: about 14 distinct mechanics today | L |
| [G] Reduce settle filler: chain compatible segments without fully re-centring | 44.6 % featureless rows at d=1 | M |
| [V] Biomes: the environment (sky, fog, buildings, lighting) shifts through original biomes over a long run (Neon City → Crystal Caverns → Deep Space → …), with smooth blends; theme colours stay the player's | Visual variety on long runs | L |
| [V] Replace the coarse tunnel-roof dither fade with a smoother see-through (blue-noise dither or alpha) | Screenshot review: reads as noise | S |
| [C] More theme presets, toward 50 (original palettes) | Requested | S |
| [U] Statistics grouped by section; show tracked-but-hidden stats; add deaths, obstacles avoided, dailies completed and streak | Audit | S |
| [G] Ghost race against your personal best (record inputs + seed; replay deterministically) | Replayability; physics is deterministic | M |

## Later (v1.6 – v2.0)
- [C] New modes: Rooftop Challenge (score only on roofs), No-Jump Challenge, Precision (narrow-only), Checkpoint Challenge, Weekly seed. Records kept separately.
- [G] Grind rails (a rideable thin rail with balance steering); wall-ride banks.
- [G] Secret / branching routes revealed by jumps; vertical transitions between levels.
- [C] Trail designer (shape, width, fade, particles); unlockable sphere designs from achievements.
- [V] Photo mode (pause, free orbit, hide HUD, screenshot) and a cinematic replay of the last run.
- [A] Tunnel ambience, wind rising with speed, layered music intensity driven by speed and combo.
- [Q] Replay-based regression tests (record → replay → identical result).
- [G] Course editor plus shareable course codes (v1.9 target).
- [G] v2.0 candidates: gravity flips or loops (track-space engine change), dynamic weather (rain streaks and fog), destructible obstacles.

## Ideas pool (unranked)
- Daily streak rewards (cosmetic only).
- Accessibility: one-switch mode (auto-steer, jump only); colour-blind hazard patterns per type.
- Haptics on mobile (vibration on land and crash, behind a setting).
- Speed-based dynamic FOV and preview distance on low-end presets (audit P2: Ultra Low shows < 0.8 s of track at top speed).
