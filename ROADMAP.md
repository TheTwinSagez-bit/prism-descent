# Roadmap

✅ done and verified by an automated test · 🟡 implemented, needs human / real-hardware verification · ⬜ not started

## Milestones
| Version | Scope | Status |
|---|---|---|
| 0.9.0 | feature-complete beta, automated suites green | ✅ |
| 0.9.x | QA passes, performance tuning, docs, deploy pipeline | in progress |
| 1.0.0 | release: all ✅ below, deployed to GitHub Pages | ⬜ |

## Features
| Area | Status |
|---|---|
| Physics, steering, jumps, falls, crashes | ✅ (unit + reach) |
| 25 segment types with guaranteed route | ✅ (unit + reach) |
| Customisation studio, 29 themes, codes / JSON | ✅ (unit + browser) |
| Cosmetics (materials, patterns, trails) | ✅ runs without errors · 🟡 visual review of every combination |
| 7 modes, records, leaderboards | ✅ (browser) |
| Achievements, XP, statistics | ✅ (browser, partial — not every achievement is triggered by a test) |
| Save versioning, corruption recovery, export/import | ✅ (unit + browser) |
| Keyboard remap, conflicts, keyboard-only menus | ✅ (browser) |
| Touch controls | ✅ emulated touch · 🟡 real iOS / Android devices |
| Gamepad | 🟡 needs a real controller |
| Audio / music | ✅ runs without errors · 🟡 listening test |
| Performance on Chromebooks / phones | 🟡 needs real hardware (Automatic preset scales resolution from measured frame time) |
| Offline PWA install | 🟡 needs a real browser on the deployed site |
| Google Sites embed | 🟡 needs the deployed site |

## Ideas after 1.0
- Optional ghost replay of your best run.
- More segment types (loops, half-pipes).
- Colour-palette import from an image.
