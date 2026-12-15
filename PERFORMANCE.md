# Performance

Target: a steady 60 fps on low-end Chromebooks with the Automatic preset, and no hitches from garbage collection.

**Honesty note:** no measurement here comes from a physical Chromebook or phone. All numbers are from headless Chromium using SwiftShader, a software GPU running in a container. JS times are meaningful for comparison. GPU-side "frame" times under SwiftShader are CPU-emulated and wildly pessimistic for real GPUs, so treat them as relative only. Real-hardware checks are listed in DEVELOPMENT.md → *Needs real hardware*.

## How to measure
- `node tests/browser.js` reports the JS cost of `Main.update` per frame, the heap before and after a 60 s soak with 25 restarts, and GPU object counts.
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

## Known costs / next steps
- Bloom is a full-resolution extra pass (KNOWN_ISSUES R3).
- Rendering continues on the pause menu (R4).
- Floor/grid shading is per-pixel; on Ultra Low the shader is already simplified.
- Preview distance at top speed on Ultra Low is about 1 s (G9).
