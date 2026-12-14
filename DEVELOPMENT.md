# Development status & resume notes

## Current state
- **Version:** 1.0.0-rc.1 (release candidate) · **Branch:** `main` · **Repo:** `TheTwinSagez-bit/prism-descent` (private)
- All features in the original brief are implemented; see ROADMAP.md for which are verified automatically and which still need a human or real hardware.

## Test log (executed in a headless Linux container, 2026-12-14)
| Suite | Result |
|---|---|
| `node tests/unit.js` | 30 passed, 0 failed |
| `node tests/reach.js 12 4000` | 60 autopilot runs (5 profiles × 12 seeds × 4 km), 0 deaths, 0 static corridor problems, max corridor deviation 1.29 |
| `node tests/browser.js` | 23 passed, 0 failed, 0 console errors |
| Soak (inside browser suite) | 60 s autopilot run (> 3 km) + 25 rapid restarts: JS heap 16.1 → 16.1 MB, 19 GPU geometries, 1 texture (no growth) |
| GitHub Actions CI (ubuntu-latest, Chromium 131) | build sync, unit, reach and all 23 browser tests passed (run on 0.9.1, browser step ≈ 4 min) |
| Scene load | 11–14 draw calls, ≈ 6 000 triangles per frame at the default preset (dev-panel counters) |
| JS cost | `Main.update` (simulation + Render.frame submission) ≈ 0.3 ms/frame. GPU time not measurable here (SwiftShader is CPU-emulated). |

### Needs real hardware / manual verification
- Frame rate on a Chromebook and on phones; quality of the Automatic preset.
- Real touch devices (iOS Safari, Android Chrome), real gamepads.
- Audio mix and music by ear.
- Offline install from the deployed site; the Google Sites embed.

## Known issues
- None open from automated testing.
- GitHub Pages cannot serve a private repository on a free plan — the owner must make the repo public or use a paid plan before the deploy workflow can publish.

## Next tasks (in order)
1. Enable Pages (Settings → Pages → Source: GitHub Actions) once the repository visibility allows it, then verify the live URL.
2. Real-hardware performance pass on a Chromebook (start with *Low*; the hot path is `Render.updateTrack` + the tile shader).
3. Human playtest of difficulty curve and steering feel (tuning: `TRACK_DEFAULTS` in `track.js`, steering constants in `physics.js`, mode profiles in `modes.js`).
4. Set `VERSION` to 1.0.0, update CHANGELOG/ROADMAP, once 1–3 are signed off.

## Resume instructions
```bash
cd prism-descent
```
```bash
bash tests/run-all.sh
```
Read CLAUDE.md for the ground rules, then continue with *Next tasks*.
