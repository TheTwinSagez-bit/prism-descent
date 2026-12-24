# Performance

Target: a steady 60 fps on low-end Chromebooks with the Automatic preset, and no hitches from garbage collection.

**Honesty note:** no measurement here comes from a physical Chromebook or phone. All numbers are from headless Chromium using SwiftShader, a software GPU running in a container. JS times are meaningful for comparison. GPU-side "frame" times under SwiftShader are CPU-emulated and wildly pessimistic for real GPUs, so treat them as relative only. Real-hardware checks are listed in DEVELOPMENT.md → *Needs real hardware*.

## v2.1.7 check
Interleaved A/B (`tests/abbench.js`, SwiftShader, 1280×720, Medium, `Main.update` per frame including the drawing calls; medians of 12 rounds of 600 frames per build), old / new:
- against 2.1.6: 17.90 / 17.64 ms, ratio 0.985;
- against 2.0.0: 18.64 / 19.49 ms, ratio 1.046 (the two page slots alone differ by 7 to 9 %).

Text that is brought down to its box (`UI.fitLines`, `UI.fitWords`) is measured when a screen opens, when the window changes size and when the text size setting is moved, never per frame. One call takes 0.3 ms on Statistics with nothing to bring down, 6.6 ms with 38 values brought down (36 ms with the processor slowed six times), and at most 4.5 ms on Achievements with all 71 unlocked.

## v1.15.0 check (mid-ground towers)
Interleaved A/B (`tests/abbench.js`, SwiftShader, 1280×720, Medium, `Main.update` per frame) against v1.14.1: B/A **1.027**; after the pass CB fixes (track generated 320 m further ahead while towers are on, sight check), **1.037**. The first version, with lit windows on the towers, measured 1.055 / 1.062 / 1.062 and was changed before release. Tower placement JS: about 0.008 ms per frame (measured in-page). About 10 towers are drawn at a time; one extra draw call. Software rendering only: no real-device frame rate is claimed. Pass CE spread the tower sight check over frames (a budget of 160 checks per frame): a desktop Node cost probe of the tower code measured p99 0.51–0.78 ms → 0.25–0.32 ms per frame and the first frame of a run 1.7–8.4 ms → 0.3–2.4 ms (not measured on a phone).

## How to measure
- `node tests/browser.js` reports the JS cost of `Main.update` per frame, the heap before and after a 60 s soak with 25 restarts, and GPU object counts.
- **Comparing two builds:** `node tests/abbench.js <url A> <url B>` (build both first; use `git worktree` for the old one). It runs two browser sessions with the builds swapped between page slots, and reports each build's median `Main.update` time. **Why the swap matters:** an A/A check (the same build in both slots, v1.8.0 code) measured 18.1 ms in the first page and 14.1 ms in the second. That is a slot bias of about 4 ms, larger than most real differences.
- The audit script measures each preset: draw calls, triangles, JS update time, `Render.frame` time with and without GL, heap and allocation sampling, 50 restarts, 20 anti-aliasing toggles, 10 bloom toggles, audio node churn and visibility handling. It is not committed; the method is described here so it can be rebuilt.

## v1.2.0 measurements (SwiftShader, 1280×720, autopilot Classic run, about 425 m in)
| Preset | Render buffer | Draw calls | Triangles | `Main.update` JS (ms) | `Render.frame` without GL (ms) |
|---|---|---|---|---|---|
| Ultra Low | 576×324 (pixel ratio 0.45) | 7 | 2,980 | 0.33 | 0.055 |
| Low | 793×446 (0.62) | 13 | 4,334 | 0.29 | 0.025 |
| Medium | 1024×576 (0.8) | 15 | 7,258 | 0.28 | 0.061 |
| High | 1280×720 (1.0) + bloom | 1 visible to the counter* | — | 0.59 | 0.056 |
| Ultra | 1600×900 (1.25) + bloom | 1* | — | 0.49 | 0.057 |

\* High and Ultra render through a post-processing chain, and the counter only sees the final composite pass. Their scene cost is at least Medium's.

The browser suite's soak measured an average `Main.update` of 0.20 ms and 0.34 ms a frame in two runs of the same build (container noise).

### Stability
- **Heap:** 10.0 MB before and after 600 frames, and before and after 50 restarts. Over the soak (60 s plus 25 restarts) it went from 18.2 to 18.2 MB.
- **GPU objects:** 19–20 geometries, 1 texture (5 with bloom) and 19–23 programs, constant across restarts. There are no leaks.
- **Allocation:** the largest steady-state allocator is the row generator, about 31 KB per 600 frames. That is small. GC pauses were not measured separately.
- **Anti-aliasing:** 20 toggles leave 1 canvas, with geometry and program counts unchanged. Before v1.2 each toggle left the old WebGL context alive; browsers cap live contexts (commonly at 16), after which the oldest is dropped and the game could freeze.
- **Audio:** about 80 oscillators are created per 5 s of play (one-shot sound effects, garbage-collected after `ended`), with 14 sources alive at peak. The context is suspended while the tab is hidden.

## What the Automatic preset does (v1.2)
1. **Starting tier:** Medium. With 4 or fewer CPU threads it starts at Low and turns anti-aliasing off.
2. **Every measurement window:** if the frame time is above 1.25 × the target (60 fps, or the FPS limit), it lowers the render scale, down to 0.6.
3. **If that is not enough:** it steps down a preset tier (Medium → Low → Ultra Low).
4. **After six fast windows in a row:** it raises the scale again, and the tier, but never above the starting tier set by the CPU check.

## v1.4.0 check (Biomes)
- **Interleaved A/B,** 6 alternating rounds of 600 measured frames each (Medium preset, autopilot Classic run, SwiftShader, 1280×720). `Main.update` including `Render.frame` command submission:
  - v1.3.0 (`133f43b`): median 18.7 ms (17.1–20.7);
  - v1.4.0: median 14.5 ms (12.5–16.5).

  **Correction (found in v1.8.0):** this script always put the older build in the first page slot, which an A/A check later showed to be about 4 ms slower whatever the build. The 18.7 against 14.5 ms gap is therefore the slot bias, not a speed-up. The conclusion that biomes added no measurable cost still holds, but v1.4.0 is not faster. Later comparisons use the slot-balanced `tests/abbench.js`.
- The drifting particles' update loop no longer allocates an array per particle every frame.
- While the pause menu is up the game no longer redraws, unless something changes (R4 fixed).
- Not measured on a real Chromebook; see the hardware checklist in DEVELOPMENT.md.

## v1.8.0 check (Ghost Race)
- Slot-balanced A/B (`tests/abbench.js`): v1.7.0 (`e0d8fcf`) median 15.55 ms, v1.8.0 median 15.12 ms (ratio 0.97). That is no regression from the ghost (one extra translucent sphere and a ring, plus 10 samples a second).
- Ghost storage is bounded to 16 ghosts and 400,000 characters of sample data, so `localStorage` stays well under typical 5 MB quotas.

## v1.10.0 check (Replay & Performance)
- **Method:**
  - Chrome CPU profile of 600 autopilot frames (Classic, Medium preset, 1280×720, headless Chromium with SwiftShader).
  - These are software-rendering numbers from the container, not real hardware. Physical Chromebook performance is still unverified.
- **Result:**
  - `Main.update` ≈ 1.03 ms of JS per frame, of which `Render.frame` ≈ 0.80 ms (the scene upload and the WebGL calls themselves).
  - JS is not the bottleneck; the GPU (here, SwiftShader) is.
  - The top application function by self time was `fmtNum` (0.5 % of samples), called by the HUD every frame.
- **Change:** `fmtNum` now uses a hand-written thousands formatter: 0.37 → 0.13 µs per call in a Node microbenchmark. A unit test checks it gives the same text as `toLocaleString('en-US')`.
  - The HUD already writes to the DOM only when a value changes (`UI._set`), so no other change was justified by the profile.

## v1.14.0 check (Depth & Feedback)
Container only (headless Chromium, SwiftShader software GL): relative numbers, not device frame rates. Baseline is the frozen v1.13.3 build; `tools/shots.js` (seeded Classic run BASELINE-1, Medium preset, autopilot).
| View | Build | JS ms/frame median (0 / 600 / 2000 / 5000 m) | software-GPU ms median | draw calls | heap |
|---|---|---|---|---|---|
| Phone 390×844 @2x | 1.13.3 | 0.6 / 0.4 / 0.5 / 0.4 | 22 / 23 / 28 / 23 | 13–16 | 11 MB |
| Phone 390×844 @2x | 1.14.0 | 1.0 / 0.6 / 0.6 / 0.5 | 27 / 32 / 25 / 25 | 14–18 | 10 MB |
| Desktop 1280×720 | 1.13.3 | 0.6 / 0.5 / 0.5 / 0.3 | 16 / 16 / 23 / 15 | 13–16 | 13 MB |
| Desktop 1280×720 | 1.14.0 | 0.6 / 0.6 / 0.5 / 0.3 | 18 / 24 / 18 / 20 | 14–24 | 12 MB |
The 1.14.0 run passes different biomes at the same distances (sectors now change earlier), so single cells are not like for like; the interleaved `tests/abbench.js` comparison on identical courses is the better measure: B/A 1.089, 1.040, 1.040 over three runs (median +4 %). 24 draw calls appear only while pickup rings play (0.35 s each, at most four).

## Known costs / next steps
- Bloom is a full-resolution extra pass (KNOWN_ISSUES R3).
- Floor/grid shading is per-pixel; on Ultra Low the shader is already simplified.
- Preview distance at top speed on Ultra Low is about 1 s (G9).
