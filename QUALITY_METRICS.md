# Quality metrics

Recorded for every release. Only executed results are recorded here.

| Metric | 1.1.0 | 1.2.0 |
|---|---|---|
| Unit tests | 42 / 42 | 46 / 46 |
| Browser E2E tests (SwiftShader) | 29 / 29 | 29 / 29 (plus a context-survival check inside the graphics test) |
| Deployment tests | 10 / 10 | 10 / 10 |
| Reachability: autopilot deaths (12 seeds × 5 profiles × 4 km) | 0 | 0 |
| Tunnels: variant × profile × seed failures (12 × 8 × 2, 1.4 km) | 0 / 192 | 0 / 192 |
| Hop-near-tunnel lethal offsets (5 variants × 4 settings × 71 offsets) | 5–17 / 40 per mouth (audit probe) | 0 (unit test) |
| Practice (accel 0): launches overshooting the landing | 23 / 32 (audit probe) | 0 |
| Longest ramp flight (any profile) | 5.4 s | 1.75 s |
| Presets failing their own readability check | 5 / 29 | 0 / 29 (unit test) |
| WebGL contexts leaked per anti-aliasing toggle | 1 | 0 |
| Heap drift over a 60 s soak + 25 restarts | 0 MB | 0 MB |
| `Main.update` JS per frame (soak average, SwiftShader) | not recorded | 0.20–0.34 ms (two runs) |
| Console errors in all suites | 0 | 0 |
| Open P0 / P1 defects (KNOWN_ISSUES) | 2 / 16 (found by the 1.2 audit) | 0 / 0 |

Values for 1.1.0 marked "audit probe" were measured on the 1.1.0 code during the 1.2 audit.
