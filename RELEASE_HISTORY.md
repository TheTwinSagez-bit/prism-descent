# Release history

Every stable release: version, title, date, purpose, commit, verification. The live site always serves the latest stable release from `main` (GitHub Pages). Earlier versions can be recovered from their git tags; the standalone file for any version is `dist/PrismDescent.html` at that tag.

| Version | Title | Date | Purpose | Commit | Verified |
|---|---|---|---|---|---|
| 1.0.0 | Stable foundation | 2026-12-15 | First public release: 25 segment types, studio, 7 modes, achievements, PWA, embeds | `0724bde` | CI green; Pages deploy succeeded |
| 1.1.0 | Jump & Tunnels | 2026-12-15 | Manual jump, 12 rideable tunnel variants, tunnel colours, save v3 | `e381582` (tests hardened through `e3984fc`) | CI green on `e381582` and `e3984fc`; Pages deploy succeeded |
| 1.2.0 | Fast Fall & Fair Play | 2026-12-15 | Audit P0/P1 fixes (tunnel hop deaths, ramp overshoot, WebGL context leak, scoring exploits, saves, mobile layout), fast fall, menu cards, results redesign | `6f6973a` + test-timing fix `cf63ddb` | local: unit 46/46, reach 0 deaths, tunnels 192/0, browser 29/29, deploy 10/10. CI failed on `6f6973a` (one timing-dependent browser test, not a game defect); CI green and Pages deploy succeeded on `cf63ddb` |
| 1.3.0 | Director | 2026-12-15 | Generation director (waves, family cool-down, hard-streak cap, escalation past full difficulty), 14 new segment types (50 variations), shard trails and arcs, grouped segment picker, stress suite | see SESSION_PROGRESS.md | local: unit 46/46, reach 0 deaths, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10 |
| 1.4.0 | Biomes | 2026-12-15 | Six seeded biomes with cross-fades and a toggle, 50 themes, speedometer contrast check, no redraw while paused, text size for small labels, phone tables, 44 px touch targets | `5722347` (from the paused checkpoint `7bb19b7`) | CI green; Pages deployed by a fresh dispatch after a GitHub-side failure. local: unit 47/47, reach 0 deaths, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10, A/B no regression |
| 1.5.0 | Studio & Stats | 2026-12-15 | Trail designer, grouped statistics with streaks and biome stats, 3 achievements | `1bfa2fa` | CI green; Pages deploy succeeded. local: unit 48/48, reach 0 deaths, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10 |
| 1.6.0 | Rewards | 2026-12-15 | Achievement-unlocked patterns and trail, daily streak badge, level-up and unlock toasts (the unlock toast was never connected before) | `471a7f4` | CI green; Pages deploy succeeded. local: unit 49/49, reach 0 deaths, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10 |
| 1.7.0 | Challenges | 2026-12-15 | Rooftop Challenge, No-Jump Challenge and Precision modes with records and achievements; course bias | `e0d8fcf` | CI green; Pages deploy succeeded. local: unit 50/50, reach 84 runs 0 deaths, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10 |
| 1.8.0 | Ghost Race | 2026-12-15 | Best run replayed as a ghost on the same seed, HUD gap, bounded ghost storage; notifications clear of the pause button | see SESSION_PROGRESS.md | local: unit 51/51, reach 84 runs 0 deaths, tunnels 192/0, stress 0 failures, browser 30/30, deploy 10/10 |
| 1.9.0 | Course Codes | 2026-12-15 | Shareable course codes and links for Custom rules, per-course bests; Pages workflow split into build and deploy jobs | `9c2ce40` | CI green; Pages deploy succeeded. local: unit 52/52, reach 84 runs 0 deaths, tunnels 192/0, stress 0 failures, browser 31/31, deploy 10/10 |
| 1.9.1 | Review fixes | 2026-12-15 | Six defects from regression pass 1 (ghost timing and Daily ghost, course-name encoding, file:// links, ?course= re-applying, Custom best keys) | `4356b96` | Pages deploy succeeded; CI failed once on a timing flake in the deploy suite (fixed in 1.9.2). local: unit 53/53, reach 84/0, tunnels 192/0, stress 0 failures, browser 31/31, deploy 10/10 |
| 1.9.2 | Review fixes (pass A) | 2026-12-15 | Eight defects from regression pass A (theme emoji names, developer tools in ranked runs, theater mode, ghost fingerprint, theme limit, daily history) plus the CI steer flake | `ced7be0` | CI green; Pages deploy succeeded. local: unit 54/54, reach 84/0, tunnels 192/0, stress 0 failures, browser 32/32, deploy 10/10 |
| 1.9.3 | Review fixes (pass B) | 2026-12-15 | Eight defects from regression pass B (crafted links/saves using inherited object names, developer tools in paused ranked runs, course-code order, Race seed for Zen/Custom, XP, studio delayed save, menu best) | see SESSION_PROGRESS.md | local: unit 55/55, reach 84/0, tunnels 192/0, stress 0 failures, browser 32/32, deploy 10/10 |

**Tags:** this development environment can push to `main` but is not allowed to push tags or create GitHub Releases (the git proxy refuses tag pushes and the API refuses release writes). The owner can create them from any clone:

```bash
git tag -a v1.0.0 0724bde -m "v1.0.0 — Stable foundation" && git tag -a v1.1.0 e3984fc -m "v1.1.0 — Jump & Tunnels" && git tag -a v1.2.0 cf63ddb -m "v1.2.0 — Fast Fall & Fair Play" && git push origin --tags
```

Then add GitHub Releases from those tags (Releases → Draft a new release), pasting the matching CHANGELOG section and attaching `dist/PrismDescent.html`.
