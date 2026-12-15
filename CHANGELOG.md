# Changelog

All notable changes. Versions follow semver; the in-game version is `VERSION` in `src/util.js`.

## [1.0.0] — 2026-12-15 — stable release

### Fixed
- **Embeds:** the game showed its error screen instead of starting inside an iframe that forbids service workers (strict-sandbox embeds). Offline-cache registration is now optional and can never stop the game from starting.
- **Embeds:** inside a cross-origin iframe (Google Sites), the game no longer focuses buttons before the player has clicked; the browser had been logging errors for that.
- **Portrait phones:** the camera keeps at least ~62° of horizontal view on tall screens, so the whole track width stays visible.
- **Touch devices:** fullscreen was only reachable with the F key; the main menu and pause menu now have a Fullscreen button.

### Added (release engineering)
- `tools/site.js` assembles the GitHub Pages site (used by the deploy workflow) and checks that every pre-cached file exists.
- `tests/deploy.js` serves the assembled site over HTTP. It checks relative paths, the manifest and icons, playability, service-worker offline reload, three kinds of cross-origin embed (Google-Sites-style sandbox, plain, strict sandbox with storage blocked), a portrait phone with touch, and the standalone download with no network.
- Browser suite: remapped keys steer, *Restore defaults* works, the mute key and volume settings reach the audio graph, and the menu fullscreen button enters and leaves fullscreen.
- Deploy workflow asks GitHub to enable Pages automatically (`enablement: true`).

### Docs
- README: live URL, download link, step-by-step Google Sites embedding.
- DEVELOPMENT.md: a hardware verification checklist.

## [1.0.0-rc.1] — 2026-12-14 — release candidate

All automated suites pass locally and on GitHub Actions. Final 1.0.0 waits on the items in ROADMAP.md that need the deployed site or real hardware.

### Changed
- Browser test suite prints each result as it finishes and enforces a per-test timeout.

## [0.9.1] — 2026-12-14

### Fixed
- Daily Challenge countdown never appeared (its first tick ran before the card was on screen and cancelled the timer).
- Trails washed out to white on light-coloured tracks: they now use premultiplied-alpha blending instead of additive, so every trail keeps its colour on every theme.
- *Fire* trail now uses a real heat ramp (red → orange → yellow), lightly tinted by the theme.

### Tests
- Browser suite asserts the daily countdown is shown.
- CI job has a 25-minute timeout.

## [0.9.0] — 2026-12-14 — feature-complete beta (first commit)

The project was developed in one working session and is committed here for the first time as a feature-complete beta. Everything below exists and is covered by the automated suites unless ROADMAP.md says otherwise.

### Added
- Rolling-sphere physics: fixed 120 Hz step with sub-steps, momentum steering scaled with speed, slope gravity, ramps, flight with 35 % air control, landings, perfect landings, wall crashes, void falls, collapsing tiles, boost pads, shards.
- Seeded procedural course with 25 segment types, difficulty tiers, speed-window-sized jumps, a guaranteed safe corridor, a post-pass that clears obstacles off the corridor, and a static verifier.
- Three.js renderer: instanced tiles / obstacles / hazards, sphere shader with 12 materials × 10 patterns, 11 trail styles, particles, shatter fragments, sky gradient, skyline, stars, tunnels, fog, optional bloom and motion blur, floating origin, Ultra Low → Ultra presets plus Automatic resolution scaling.
- Customisation studio, 29 themes, theme codes (`PD1.`) and JSON import/export, contrast warnings and protection.
- Modes: Classic, Hardcore, Zen, Time Trial (30/60/90/180 s), Practice, Daily Challenge, Custom.
- Scoring with combo multiplier, XP and levels, 51 achievements, statistics, local leaderboards, previous-run comparison.
- Synthesised audio and generative music.
- Menus: main, modes, themes, achievements, statistics, leaderboards, settings (graphics, audio, controls, accessibility, data), how to play, credits, pause, countdown, results, tutorial, WebGL-unavailable and error screens.
- Remappable keyboard with conflict detection, gamepad, touch zones/buttons, auto-pause on blur.
- Versioned save (v2) with validation, migration, corruption backup, export/import, reset.
- PWA (manifest, service worker, icons), one-file standalone build, screenshots, share cards, seed links, theater mode, developer tools.
- Test suites: `tests/unit.js`, `tests/reach.js`, `tests/browser.js`; CI and GitHub Pages workflows.

### Fixed during QA (before first commit)
- Touch steering, gamepad "is playing" detection and the anti-aliasing canvas rebind never ran: they tested `window.Main` / `window.UI`, which top-level `const` globals don't create.
- Floating-islands exit could leave the corridor just past the track edge on narrow (Custom width 0.7) courses.
- Developer panel and route view stayed visible during competitive runs.
- Safari fullscreen showed a false "not allowed" toast.
- Toasts could pile up; now capped at three and de-duplicated.
