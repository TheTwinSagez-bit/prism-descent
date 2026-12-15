# Session progress

## Session of 2026-12-15 (extended / continuous directive)

### Done
- **Audit for 1.2:** three independent reviews (gameplay and physics, UI and saves, rendering and audio), plus a screenshot review at 8 viewports. The findings are in KNOWN_ISSUES.md: 2 P0, 16 P1, and a P2/P3 list.
- **v1.2.0, "Fast Fall & Fair Play":** every P0/P1 is fixed, each with a regression test or a measured re-probe. It also adds fast fall, menu side cards, a results redesign, Automatic-graphics tiers, a WebGL context leak fix, an audio limiter, save hardening and readability fixes for 5 presets (details in CHANGELOG.md).
- **Docs:** created KNOWN_ISSUES, PRODUCT_BACKLOG, RELEASE_HISTORY, PERFORMANCE, QUALITY_METRICS, AUTONOMOUS_DEVELOPMENT and this file. CLAUDE.md now carries the standing continuous-development directive.

### Verification (local, executed this session on the v1.2.0 sources)
| Suite | Result |
|---|---|
| `tests/unit.js` | 46 / 46 |
| `tests/reach.js 12 4000` | 60 runs, 0 deaths, 0 corridor problems |
| `tests/tunnels.js 2 1400` | 192 combinations, 0 failures |
| `tests/browser.js` | 29 / 29, including 20 anti-aliasing switches with the context surviving |
| `tests/deploy.js` | 10 / 10 |

**CI / deploy:**
- `6f6973a` (v1.2.0): CI failed on one browser test. A key hold measured in wall-clock time was too short for the slower runner's first frames after renderer rebuilds; the game itself was fine. The Pages deploy succeeded.
- `cf63ddb`: test holds are measured in game time, and the rooftop-camera test waits for a genuinely low roof (it had flaked under tall split-level tunnels). CI is green and the Pages deploy succeeded.

**Tags and GitHub Releases:** these could not be created. The environment's git proxy cuts off tag pushes, and the API refuses ref and release writes. The owner commands are in RELEASE_HISTORY.md.

### Not verifiable from this container
- **Live site:** the proxy blocks github.io, so the live URL could not be opened. Deploy success comes from the Actions API.
- **Real hardware:** no physical Chromebook, phone, gamepad or Google Sites page was available (see the DEVELOPMENT.md checklist).

### Next
See AUTONOMOUS_DEVELOPMENT.md → *Next release: v1.3.0*.
