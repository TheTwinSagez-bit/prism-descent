# Roadmap

✅ done and verified by an automated test · 🟡 implemented, needs human / real-hardware verification · ⬜ not started

## Milestones
| Version | Scope | Status |
|---|---|---|
| 0.9.0 | feature-complete beta, automated suites green | ✅ |
| 0.9.1 | QA fixes (daily countdown, trail blending), CI green | ✅ |
| 1.0.0-rc.1 | release candidate: all automated suites green locally and in CI | ✅ |
| 1.0.0 | stable release: embed/portrait/fullscreen fixes, deployment tests, GitHub Pages workflow | ✅ code · 🟡 live URL and real-hardware checks (see DEVELOPMENT.md checklist) |
| 1.1.0 | manual jump, rideable tunnels (12 variants) | ✅ (unit + tunnels + reach + browser + deploy) · 🟡 feel / camera review on real devices |

## Features
| Area | Status |
|---|---|
| Physics, steering, jumps, falls, crashes | ✅ (unit + reach) |
| 25 segment types with guaranteed route | ✅ (unit + reach) |
| Manual jump (keyboard, touch button, gamepad A, toggle, remap, coyote/buffer) | ✅ (unit + browser + deploy; gamepad mocked) · 🟡 real controller / touchscreen feel |
| Rideable tunnels: 12 variants, solid roofs, rooftop routes, scoring, camera, colours | ✅ (unit + tunnels.js + browser) · 🟡 visual review of camera fade |
| Customisation studio, 29 themes, codes / JSON | ✅ (unit + browser) |
| Cosmetics (materials, patterns, trails) | ✅ runs without errors · 🟡 visual review of every combination |
| 7 modes, records, leaderboards | ✅ (browser) |
| Achievements, XP, statistics | ✅ (browser, partial — not every achievement is triggered by a test) |
| Save versioning, corruption recovery, export/import | ✅ (unit + browser) |
| Keyboard remap, conflicts, keyboard-only menus | ✅ (browser) |
| Touch controls | ✅ emulated touch, landscape + portrait · 🟡 real iOS / Android devices |
| Gamepad | 🟡 needs a real controller |
| Audio / music | ✅ runs without errors · 🟡 listening test |
| Performance on Chromebooks / phones | 🟡 needs real hardware (Automatic preset scales resolution from measured frame time) |
| Offline PWA | ✅ service worker + offline reload over HTTP (deploy test) · 🟡 *Install* prompt on a real device |
| Google Sites embed | ✅ simulated cross-origin sandboxed embeds (deploy test) · 🟡 real Google Sites page |

## Ideas after 1.0
- Optional ghost replay of your best run.
- More segment types (loops, half-pipes).
- Colour-palette import from an image.
