# Development status & resume notes

## Current state
- **Version:** 1.0.0 (stable release) · **Branch:** `main` · **Repo:** https://github.com/TheTwinSagez-bit/prism-descent (public)
- **Live site:** https://thetwinsagez-bit.github.io/prism-descent/ (published by `.github/workflows/deploy.yml` once Pages is enabled; see *Known issues*)
- **Standalone download:** `dist/PrismDescent.html` (also served at `…/prism-descent/dist/PrismDescent.html`)
- Every feature in the original brief is implemented. ROADMAP.md marks which are verified by automated tests (✅) and which need a person or real hardware (🟡).

## Test log (executed 2026-12-15, headless Linux container, Chromium + SwiftShader)
| Suite | Result |
|---|---|
| `node tests/unit.js` | 30 passed, 0 failed |
| `node tests/reach.js 20 5000` | 100 autopilot runs (5 profiles × 20 seeds × 5 km), 0 deaths, 0 static corridor problems, max corridor deviation 1.29 |
| `node tests/browser.js` | 26 passed, 0 failed, 0 console errors |
| `node tests/deploy.js` | 10 passed, 0 failed, 0 console errors |
| Soak (browser suite) | 60 s autopilot run + 25 rapid restarts: JS heap flat (24.5 → 24.5 MB), 19 GPU geometries, 1 texture, no growth |
| JS cost | `Main.update` (simulation + `Render.frame` submission) ≈ 0.3 ms/frame; 11–14 draw calls, ≈ 6 000 triangles. GPU time can't be measured here (SwiftShader is CPU-emulated). |
| GitHub Actions CI | green on every pushed commit since 0.9.1 |

## Hardware verification checklist (needs a person with the device)
**Chromebook**
- [ ] Open the live URL. The menu appears and the loading bar finishes.
- [ ] Play Classic for a few minutes with *Settings → Graphics → Automatic*. Turn on *FPS counter*; note the FPS and whether it stays ≥ 30 (ideally 60).
- [ ] Try *Low* and *Ultra Low*. Check that both look acceptable and run smoothly.
- [ ] Press F, and also try the *Fullscreen* button. Esc pauses, R restarts.
- [ ] If the Chromebook has a touchscreen: tablet mode, touch steering, touch buttons.
- [ ] Chrome menu → *Install Prism Descent*. Open the installed app with Wi-Fi off.
- [ ] Download `dist/PrismDescent.html`, open it from the Files app, play.

**Phone (iOS Safari and/or Android Chrome)**
- [ ] Live URL in portrait and landscape: menu readable, Play reachable.
- [ ] Hold the left/right halves of the screen to steer; on-screen buttons work; no page scrolling or zooming while playing.
- [ ] Fullscreen button (Android; iPhone Safari doesn't allow page fullscreen, iPad does). Adding to the Home Screen gives a full-screen app on iPhone.
- [ ] Sound starts after the first tap; the mute switch / M button and the volume sliders work.
- [ ] Rotating the phone mid-run keeps the game working.

**Google Sites**
- [ ] Embed the live URL as described in README → *Google Sites* and publish.
- [ ] On the published page: click into the game, then arrow keys steer without scrolling the page; clicking outside pauses.
- [ ] Fullscreen from inside the embed.
- [ ] Reload the page: check whether progress was kept (depends on the browser's storage rules for embeds).

**Everywhere**
- [ ] Listen to the music and effects (mix, volume balance).
- [ ] A gamepad, if you have one: stick/d-pad steers, A starts, Start pauses, menus navigate.
- [ ] Gut feel: difficulty curve, steering response, readability of your favourite themes.

## Known issues
- **GitHub Pages must be enabled once by the owner** if the workflow can't do it by itself: Settings → Pages → Source: *GitHub Actions*, then Actions → *Deploy to GitHub Pages* → *Run workflow*.
- In embeds whose browser blocks storage, progress lasts only for the visit (the game keeps working). Export/import in *Settings → Data* is the workaround.
- iPhone Safari has no page fullscreen API; the button shows a message there. Add to Home Screen instead.

## Next tasks
1. Confirm the live URL loads (owner, after enabling Pages).
2. Work through the hardware checklist above and note results here.
3. Balance from playtest notes: `TRACK_DEFAULTS` in `track.js`, steering constants in `physics.js`, mode profiles in `modes.js`.

## Resume instructions
```bash
cd prism-descent
```
```bash
bash tests/run-all.sh
```
Read CLAUDE.md for the ground rules, then continue with *Next tasks*.
