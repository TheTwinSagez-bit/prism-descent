# Quality metrics

Recorded for every release. Only executed results are recorded here.

| Metric | 1.1.0 | 1.2.0 | 1.3.0 | 1.4.0 | 1.5.0 | 1.6.0 | 1.7.0 | 1.8.0 | 1.9.0 | 1.9.2 | 1.9.3 | 1.9.4 | 1.9.5 | 1.9.6 | 1.9.7 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Unit tests | 42 / 42 | 46 / 46 | 46 / 46 | 47 / 47 | 48 / 48 | 49 / 49 | 50 / 50 | 51 / 51 | 52 / 52 | 54 / 54 | 55 / 55 | 56 / 56 | 57 / 57 | 57 / 57 | 57 / 57 |
| Browser E2E tests (SwiftShader) | 29 / 29 | 29 / 29 (plus a context-survival check inside the graphics test) | 29 / 29 | 29 / 29 | 29 / 29 | 29 / 29 | 29 / 29 | 30 / 30 | 31 / 31 | 32 / 32 | 32 / 32 | 33 / 33 | 34 / 34 | 35 / 35 | 36 / 36 |
| Deployment tests | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 (steer checks wait for movement) | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 | 10 / 10 |
| Reachability: autopilot deaths (12 seeds × 5 profiles × 4 km) | 0 | 0 | 0 | 0 | 0 | 0 | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) | 0 (12 seeds × 7 profiles) |
| Tunnels: variant × profile × seed failures (12 × 8 × 2, 1.4 km) | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 | 0 / 192 |
| Hop-near-tunnel lethal offsets (5 variants × 4 settings × 71 offsets) | 5–17 / 40 per mouth (audit probe) | 0 (unit test) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Practice (accel 0): launches overshooting the landing | 23 / 32 (audit probe) | 0 | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured |
| Longest ramp flight (any profile) | 5.4 s | 1.75 s | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured | not re-measured |
| Presets failing their own readability check | 5 / 29 | 0 / 29 (unit test) | 0 / 29 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 | 0 / 50 |
| WebGL contexts leaked per anti-aliasing toggle | 1 | 0 | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) | 0 (browser test) |
| Heap drift over a 60 s soak + 25 restarts | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB | 0 MB |
| `Main.update` JS per frame (soak average, SwiftShader) | not recorded | 0.20–0.34 ms (two runs) | 0.51 ms (one run; an interleaved A/B against 1.2.0 showed no regression) | 0.59 ms (one soak run); A/B against 1.3.0: no regression (the first A/B script had a page-slot bias; see PERFORMANCE.md) | 0.50 ms (one soak run) | 0.39 ms (one soak run) | 0.37 ms (one soak run) | 0.33 / 0.80 ms (two soak runs); slot-balanced A/B against 1.7.0: 15.12 vs 15.55 ms | 0.40 ms (one soak run; no hot-path change) | not separately recorded (no hot-path change) | not separately recorded (no hot-path change) | not separately recorded (no hot-path change) | not separately recorded (no hot-path change) | not separately recorded (no hot-path change) | not separately recorded (no hot-path change) |
| Console errors in all suites | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Open P0 / P1 defects (KNOWN_ISSUES) | 2 / 16 (found by the 1.2 audit) | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Segment types / course variations | 25 / 36 | 25 / 36 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 | 39 / 50 |
| Stress: segments generated and checked, static problems | — | — | 10,004, 0 | 10,004, 0 | 10,004, 0 | 10,004, 0 | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) | 10,003, 0 (10 profiles) |
| Stress: manual jumps by a hopping bot, deaths | — | 1,000, 2 (both skipped a launch ramp) | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 | 1,000, 0 |
| Stress: tunnel transitions, failures | — | — | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 | 1,003, 0 |
| Stress: restart cycles reproducing identical runs | — | — | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| Rows in dead stretches (8+ plain rows) | — | 36.4 % | 32.6 % | 32.6 % | 32.6 % | 32.6 % | 32.2 % | 32.2 % | 32.2 % | 32.2 % | 32.2 % | 32.2 % | 32.2 % | 32.2 % | 32.2 % |
| Longest run of hard segments | — | 5 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |

Values for 1.1.0 marked "audit probe" were measured on the 1.1.0 code during the 1.2 audit.
