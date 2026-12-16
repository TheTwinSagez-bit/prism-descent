# Testing

Run everything:

```bash
bash tests/run-all.sh
```

CI (`.github/workflows/ci.yml`) runs the same steps on every push and pull request.

## Automated suites

| Suite | Command | What it covers |
|---|---|---|
| Build sync | `node tools/build.js` then `git diff --exit-code` (CI) | committed `index.html`, `dist/PrismDescent.html`, `sw.js` match `src/` |
| Performance A/B (manual) | `node tests/abbench.js <url A> <url B>` | slot-balanced interleaved comparison of `Main.update` between two builds (not part of run-all; SwiftShader, relative numbers only) |
| Logic | `node tests/unit.js` | jump buffer (100 ms early / expired / late / mashed presses, consumed once) and coyote time (50 ms after an edge, once, never after a takeoff), colour maths, contrast protection, all presets valid, theme code / JSON round trips and rejection of bad input, save validation / migration / garbage repair, deterministic seeds, every one of the 39 segment types generated and statically verified under three speed profiles, obstacle placement never blocks the route, physics: steering, reduced air control, falls, Zen recovery, no tunnelling at 150 u/s, ramps launch and land, fast fall (shorter air time, same forward speed), roof-hop scoring, hopping near or inside any tunnel never kills, every preset passes the readability check (50 presets, including speedometer-over-sky contrast), daily streaks (today / yesterday / broken / month boundary), trail-shape sanitising, course codes (round trip with Unicode names and the full segment list, clamping, rejection of bad codes, per-rules key, save validation), ghost data (encode/decode, interpolation, bad data, record → race on the same seed, storage bounds), challenge-mode course bias (raises the family share, keeps the route valid), achievement-reward unlock rules (never by level, append-only shader ids), biome schedule (deterministic per seed, all six in the first six stretches, no back-to-back repeats, smooth blends, off = Neon City), cosmetics sanitising |
| Reachability | `node tests/reach.js [seeds] [distance]` | the autopilot drives Classic, Hardcore, Rooftop, Precision, Zen, low-gravity, high-gravity and all six Weekly Challenge twists over many seeds; any death or any row whose safe corridor is unsupported / blocked fails the run |
| Tunnels | `node tests/tunnels.js [seeds] [distance]` | every one of the 12 tunnel variants × 8 profiles (slow, classic, fast, max speed, low/high gravity, low/high jump): static route checks, a ground-route bot that must survive without ever touching a roof, and a rooftop bot that must survive and ride ≥ 60 m of roofs |
| Stress | `node tests/stress.js [scale]` | 10,000 generated segments across 8 profiles with every row statically checked; 1,000 manual jumps by a randomly hopping autopilot (deaths are only allowed where the hop skipped a launch ramp); 1,000+ tunnel transitions on the ground and rooftop routes of every variant; 100 restart cycles that must reproduce identical runs. Prints generation metrics: featureless rows, dead stretches (8+ plain rows), longest hard-segment streak, hard segments per km |
| Replay | `node tests/replay.js` (`--update` rewrites the goldens) | 28 recorded 30 s runs (7 modes × 4 variants: two normal, one noisy full-lock, one that rolls off edges and presses jump late to exercise coyote time) must replay step-identically and match `tests/golden/replays.json` (outcome, counts, trace hash every second). A failure means physics or generation changed a run: if that is intended, bump `COURSE_GEN` in `src/track.js` when the course changed (it keys Daily seeds and ghosts), then run `--update` and commit the new goldens. Mutation checks (1.11.0): COYOTE 0.03 / 0.06 / 0, halved coyote decay, a 0.03 % gravity or steering change all fail it; a one-step JUMP_BUF change does not (unit tests pin both timers) |
| Browser (E2E) | `node tests/browser.js [file.html]` (`ONLY=<regex>` runs matching tests plus boot, for local debugging) | headless Chromium with SwiftShader WebGL: boot and loading screen, every main-menu button and Esc back, a crawler that clicks every non-destructive button on every screen, studio edit + undo/redo + HEX field + save theme + share code, all presets with contrast check, first-run tutorial, keyboard steering, pause/resume/restart/quit, blur auto-pause, crash → results → replay seed → Space retry, every mode in MODE_ORDER (10) played 4 s each, restart during the death animation keeps the run, Esc in a dialog only closes it, Practice checkpoints keep height, Zen can be finished and counts, Custom keeps its own course best, touch controls survive a paused settings change, ghost race (record → ghost on the same seed, none on another), developer tools never affect ranked runs and mark unranked runs, `?course=` links and the course panel, No-Jump disables jumping, time-trial ending, daily seed, `?seed=` links (with `&mode=`), graphics presets (plus 20 anti-aliasing switches without losing the WebGL context), key-conflict detection, save persistence across reload, corrupt-save recovery with backup, save export/import, achievements, keyboard-only Tab/Enter navigation, 4 viewport sizes, a touch phone (touch controls visible, touch steering and the jump button work), jump keys (↑/W/Space, held key does not repeat, no page scroll, toggle off, fast fall shortens a flight), mocked gamepad A / d-pad ↑, a Practice rooftop ride with the lowered tunnel camera, 60 s soak + 25 rapid restarts (heap and GPU object counts), JS frame cost, zero console errors |
| Deployment | `node tests/deploy.js` | assembles `_site` with `tools/site.js` and serves it over HTTP: relative paths only, manifest + icons 200, Space → run → steering, service worker installs and the page reloads **offline**, cross-origin embeds (Google-Sites-style sandbox, plain iframe, strict sandbox with storage blocked) boot / take keyboard focus on click / steer (the key is held until the car moves, 3 s limit, so slow runners do not flake) / jump with Space and ↑ / don't scroll a tall host page / pause on blur / survive a fullscreen request, portrait phone 390×844 with touch, standalone download from `file://` with all network blocked, zero console errors |

Screenshots from the browser suite are written to `.shots/` (ignored by git).

## Balance / debugging helpers

- In-game developer tools (\` key, non-competitive modes): route/collision view, invincibility, slow motion, autopilot, speed ±10, spawn a chosen segment next.
- `Track.check(a, b)` statically verifies rows `a…b`; `Bot.steer` is the autopilot used by tests and the menu attract mode.

## Last recorded results

See the *Test log* section of [DEVELOPMENT.md](DEVELOPMENT.md) for the most recent executed run and its numbers.

## Not covered by automation (needs real hardware / a human)

- Frame rate on real devices (Chromebooks, phones, tablets). Headless SwiftShader rendering is CPU-emulated, so its FPS is meaningless; the suite reports only JS time per frame.
- Real touchscreens (iOS Safari, Android Chrome), real gamepads, real fullscreen inside a Google Sites embed. Touch gestures (drag steering, swipe up / down) are tested only in headless Chromium with emulated touch (Pixel 5 and iPhone 13 viewports, phone landscape) via CDP touch events; no WebKit / Safari engine is installed, so iPhone results are Chromium emulation, not Safari.
- Audio quality and mix (the suite only checks that audio code runs without errors).
- Subjective feel: difficulty curve, steering response, readability of every theme.
