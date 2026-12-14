# Prism Descent

An original 3D endless downhill rolling game for the browser. Steer a glowing sphere down a procedurally generated neon course: dodge obstacles, clear jumps, chain near misses, and go faster and faster. Every colour in the game is yours to choose.

**Developer:** TheTwinSagez · **Version:** see `VERSION` in `src/util.js` and [CHANGELOG.md](CHANGELOG.md)

- Runs entirely in the browser: HTML5, CSS, JavaScript, Three.js (WebGL), Web Audio, LocalStorage.
- No accounts, no servers, no ads, no paid services, no tracking. Works offline (PWA + one-file standalone build).
- Desktop (keyboard, gamepad) and mobile/tablet (touch). Tuned for Chromebooks; graphics scale from *Ultra Low* to *Ultra* with an *Automatic* mode.

## Play

| How | What |
|---|---|
| Web | the GitHub Pages site (see *Deploy* below) |
| Offline | download `dist/PrismDescent.html` and open it — everything (game, Three.js, styles) is inside that one file |
| Local dev | open `index.html` directly from disk (`file://` works) |

### Controls (all remappable in Settings → Controls)

| Action | Keys |
|---|---|
| Steer | A / ← and D / → |
| Start / retry | Space or Enter |
| Pause / back | Esc or P |
| Instant restart | R |
| Fullscreen | F |
| Mute | M |
| Customisation studio | C |
| Developer tools (non-competitive modes only) | \` |

Touch: hold the left or right half of the screen (optional on-screen buttons). Gamepad: left stick / d-pad steers, A starts, Start pauses, menus are navigable with the d-pad.

## Features

- **Physics:** fixed 120 Hz timestep with sub-stepping (no tunnelling at any speed), momentum steering, gravity on slopes, ramps and airborne flight with reduced air control, landings, wall crashes, void falls.
- **Procedural course:** 25 segment types (straights, declines, narrow bridges, wide platforms, ramps, big jumps, split / converging paths, curves, tunnels, zigzags, moving platforms, rotating obstacles, alternating platforms, boost pads, precision landings, spiral descent, collapsing tiles, floating islands, risk-reward shortcuts, slaloms…). A *safe corridor* is threaded through every row and jump gaps are sized from the projected speed window, so a reachable route always exists. Seeded and replayable; share a seed with `?seed=YOURSEED`.
- **Customisation studio:** every colour of the sphere, trail, track, environment, hazards and interface, with a picker (SV square, hue, RGB, HEX, brightness, saturation), opacity/glow sliders, gradient editors, rainbow cycling, per-colour locks, randomise / reset per category or everything, undo/redo, copy/paste, recent colours and favourites, contrast warnings plus automatic contrast protection, live 3D preview. Save, rename, duplicate and delete themes; share them as compact `PD1.` codes or JSON files.
- **29 themes:** Prism (default), 25 named presets (Toxic Green, Blood Moon, Arctic Ice, … Rainbow Rush) and three colour-vision-friendly presets.
- **Cosmetics (visual only — never change the hit box):** 12 sphere materials, 10 patterns, 11 trails, unlocked by levelling up.
- **Modes:** Classic, Hardcore, Zen, Time Trial (30/60/90/180 s), Practice (checkpoints, tuning, segment picker), Daily Challenge (same course for everyone each day), Custom (speed, gravity, width, obstacle/jump density…). Separate records and leaderboards per mode.
- **Scoring & progression:** distance plus near-miss, perfect-landing, airtime and shard bonuses with a combo multiplier up to ×5; XP and levels; 51 achievements with progress, timestamps and toasts; session and lifetime statistics; local top-10 boards; comparison with your previous run.
- **Audio:** fully synthesised sound effects and generative music (no audio files), with master/music/SFX/UI volumes.
- **Accessibility:** colour-vision presets, high-contrast UI, text and HUD scaling, reduced flashing/shake, automatic hazard contrast protection, keyboard-only and gamepad menu navigation, screen-reader labels on controls.
- **Extras:** screenshots, shareable result cards, theme codes, seed links, theater mode, fullscreen, offline install, versioned and validated save data with export/import and corruption recovery, developer tools (route/collision view, invincibility, slow motion, autopilot, segment spawner).

## Deploy

### GitHub Pages
1. Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main`. `.github/workflows/deploy.yml` publishes `index.html`, `manifest.webmanifest`, `sw.js`, `icons/` and `dist/`.
3. The site appears at `https://<owner>.github.io/prism-descent/`.

> GitHub Pages for a **private** repository needs a paid GitHub plan. On a free account, make the repository public first (Settings → General → Danger zone → Change visibility).

### Google Sites
1. Edit your site → **Insert → Embed → By URL** and paste the GitHub Pages URL, **or** choose **Embed code** and paste:
   ```html
   <iframe src="https://<owner>.github.io/prism-descent/" style="width:100%;height:100%;border:0" allow="fullscreen; autoplay; gamepad" allowfullscreen></iframe>
   ```
2. Resize the embed box to at least 800 × 500. Click into the frame to give it the keyboard. The game pauses automatically when the frame loses focus, only captures the arrow keys while a run is in progress, and the fullscreen button works when the embed allows it (the `allowfullscreen` attribute above). *Theater mode* (Settings → Accessibility) hides the HUD for a clean embedded view.

## Develop

```bash
node tools/build.js
```

```bash
bash tests/run-all.sh
```

`src/*.js` are plain classic scripts sharing one global scope (no bundler, no modules, no npm runtime dependencies). `tools/build.js` inlines Three.js, the styles and every script into `index.html` and `dist/PrismDescent.html`; both are committed and CI checks they are in sync. See [DEVELOPMENT.md](DEVELOPMENT.md) and [TESTING.md](TESTING.md).

## Credits & licence

Game design, code, art, audio: TheTwinSagez (built with Claude Code). Three.js © three.js authors, MIT licence (`vendor/THREE-LICENSE`). All visuals and sounds are generated procedurally at runtime.
