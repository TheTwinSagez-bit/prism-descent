# Release history

Every stable release: version, title, date, purpose, commit, verification. The live site always serves the latest stable release from `main` (GitHub Pages). Earlier versions can be recovered from their git tags; the standalone file for any version is `dist/PrismDescent.html` at that tag.

| Version | Title | Date | Purpose | Commit | Verified |
|---|---|---|---|---|---|
| 1.0.0 | Stable foundation | 2026-12-15 | First public release: 25 segment types, studio, 7 modes, achievements, PWA, embeds | `0724bde` | CI green; Pages deploy succeeded |
| 1.1.0 | Jump & Tunnels | 2026-12-15 | Manual jump, 12 rideable tunnel variants, tunnel colours, save v3 | `e381582` (tests hardened through `e3984fc`) | CI green on `e381582` and `e3984fc`; Pages deploy succeeded |
| 1.2.0 | Fast Fall & Fair Play | 2026-12-15 | Audit P0/P1 fixes (tunnel hop deaths, ramp overshoot, WebGL context leak, scoring exploits, saves, mobile layout), fast fall, menu cards, results redesign | see tag `v1.2.0` | local: unit 46/46, reach 0 deaths, tunnels 192/0, browser 29/29, deploy 10/10; CI and Pages: see SESSION_PROGRESS.md |

Tags `v1.0.0` and `v1.1.0` are added retroactively, pointing at those commits.
