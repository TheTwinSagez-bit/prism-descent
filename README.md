# Prism Descent

An original 3D endless downhill rolling game for the browser. Steer a glowing sphere down a procedurally generated neon course: dodge obstacles, clear jumps, chain near misses, and go faster and faster. Every colour in the game is yours to choose.

**Developer:** TheTwinSagez · **Version:** see `VERSION` in `src/util.js` and [CHANGELOG.md](CHANGELOG.md)

- Runs entirely in the browser: HTML5, CSS, JavaScript, Three.js (WebGL), Web Audio, LocalStorage.
- No account needed to play, no ads, no paid services, no tracking. Works offline (PWA + one-file standalone build). Optional online leaderboards for every ranked mode (Daily, Weekly, Classic, Time Trial, the challenges): view them as a guest, or make a free username account (no e-mail) from the main menu or any results screen to have runs verified by the server and synced across devices.
- Desktop (keyboard, gamepad) and mobile/tablet (touch). Tuned for Chromebooks; graphics scale from *Ultra Low* to *Ultra* with an *Automatic* mode.

## Play

| How | What |
|---|---|
| Web | **https://thetwinsagez-bit.github.io/prism-descent/** |
| Offline version | [Play with local saves](https://thetwinsagez-bit.github.io/prism-descent/guide/play/) · Recommended for children under 13. No accounts, public rankings or ad provider. |
| Player guide | [Controls, combos, rooftop routes and theme design](https://thetwinsagez-bit.github.io/prism-descent/guide/) · [Help](https://thetwinsagez-bit.github.io/prism-descent/guide/support.html) · [Privacy](https://thetwinsagez-bit.github.io/prism-descent/guide/privacy.html) |
| Standalone download | **https://thetwinsagez-bit.github.io/prism-descent/dist/PrismDescent.html** (or [`dist/PrismDescent.html`](dist/PrismDescent.html) in this repo) — save it and open it; everything (game, Three.js, styles) is inside that one file |
| Android app | on an Android phone, **Get the app** at the end of the main menu, or [the page with the steps](https://thetwinsagez-bit.github.io/prism-descent/?android): the same game in a window of its own, always the newest version. How it is made: [android/README.md](android/README.md) |
| Install | open the web version in Chrome → ⋮ menu → *Install Prism Descent* (works offline after the first visit) |
| Local dev | open `index.html` directly from disk (`file://` works) |

On iPhone, open the web version in Safari, tap **Share → Add to Home Screen**, then launch from the new icon. For offline play, let the first visit finish loading while connected. If the host stalls for 3.5 seconds, the web version uses the cached game when available. Shared seed and course links keep their parameters offline. A page that stays open keeps its version: when a newer one is published, the main menu offers **Update to version …** in the place of the version line (from 2.1.11 on).

### Controls

Remap gameplay keys in **Settings → Controls**. The developer shortcut is fixed. Both Start keys also jump during a run.

| Action | Keys |
|---|---|
| Steer | A / ← and D / → |
| Jump | ↑ / W, Space or Enter during a run (no double jump; holding the key does not repeat) |
| Fast fall | hold ↓ / S in the air (drops faster; forward speed is kept) |
| Start / retry | Space or Enter |
| Pause / back | Esc or P |
| Instant restart | R |
| Fullscreen | F |
| Mute | M |
| Customisation studio | C |
| Developer tools (non-competitive modes only) | \` |

**Touch**

- Slide a finger horizontally to steer. Hold it still to keep the sphere under your finger, or lift to stop steering. The sphere waits at the edge if you point outside the track.
- Swipe up to jump or down in midair to fast-fall. A second thumb can swipe without taking over steering until it slides sideways.
- To reverse a swipe, lift first, rest briefly on the ground, or move past the original starting point.
- Phones and tablets use gestures. On computers, **Settings → Controls → On-screen buttons** adds directional buttons for a touchscreen or mouse.
- **Settings → Controls → Vibration** controls feedback for crashes, falls and hard landings on supported devices.

**Gamepad**

Steer with the left stick or D-pad. Press A to start or jump, D-pad up to jump, and D-pad down or stick down to fast-fall. Start pauses the game. Use the D-pad to navigate menus.

**Reading the HUD**

Stripes on the speed bar mark a recent boost. The bar beneath the multiplier shows how much of the four-second combo window remains. Skill moves refill it. Shards earn the current multiplier without extending the timer. Pausing freezes the countdown.

## Features

- **Physics:** fixed 120 Hz timestep with sub-stepping (no tunnelling at any speed), momentum steering, gravity on slopes, ramps and airborne flight with reduced air control, landings, wall crashes, void falls. **Manual jump** from any surface: momentum is kept, air steering is limited, no double jump, 50 ms coyote time and a 100 ms input buffer; hold ↓ / S in the air to **fast-fall**; it can be turned off (Settings → Controls), and jump height / gravity are adjustable in Practice and Custom. Courses never require jumping.
- **Procedural course:** 39 segment types (straights, declines, narrow bridges, wide platforms, ramps, big jumps, split / converging paths, curves, esses, tunnels, zigzags, moving platforms, rotating obstacles, sliding shutters, alternating platforms, boost pads, launch pads, ramp chains, precision landings, spiral descent, stair and cliff drops, rollers, rolling and broken bridges, funnels, terraces, hurdle fields, pillar forests, collapsing tiles, floating islands, risk-reward shortcuts, slaloms…), 50 variations counting the tunnel styles. A **generation director** paces them in waves (build → peak → breather), cools down repeated families, never chains more than three hard segments, and keeps escalating after full difficulty. **Rideable tunnels** in 12 styles (standard, wide rooftop, narrow precision, curved, sloped, entrance ramps, roof-gap chains, split-level, rooftop obstacles, roof openings, side-by-side, elevated bridges): solid roofs you can reach by ramp or jump, the interior is the safe route, rooftops score double distance plus landing/chain/shortcut bonuses, and the camera lowers inside tunnels and fades roofs that would block the view. A *safe corridor* is threaded through every row and jump gaps are sized from the projected speed window, so a reachable route always exists. Seeded and replayable; share a seed with `?seed=YOURSEED`.
- **Customisation studio:** every colour of the sphere, trail, track, environment, hazards and interface, with a picker (SV square, hue, RGB, HEX, brightness, saturation), opacity/glow sliders, gradient editors, rainbow cycling, per-colour locks, randomise / reset per category or everything, undo/redo, copy/paste, recent colours and favourites, contrast warnings plus automatic contrast protection, live 3D preview. A trail designer sets the width, length, taper, opacity and sparkle of any trail style. Save, rename, duplicate and delete themes; share them as compact `PD1.` codes or JSON files.
- **50 themes:** Prism (default), 46 named presets (Toxic Green, Blood Moon, Arctic Ice, … Volcanic Glass) and three colour-vision-friendly presets.
- **Look & feel (1.14):** panel-shaded track lit by the ball, edges and hazards that read through fog, shard chains with a rising chime and a ring pulse, speed streaks at high speed (off with reduced motion); add to the iPhone home screen for full-screen play. Towers rise from the void beside the track and stream past at speed (1.15).
- **Biomes:** long runs pass through Neon City, Crystal Spires, Monolith Void, Storm Front, Aurora Heights and Ember Wastes. Each one reshapes the skyline, sky, particles and fog on top of your theme, cross-fading first at 0.7–0.95 km and then every 1.1–1.8 km (seeded; presentation only; can be turned off in Settings → Graphics).
- **Cosmetics (visual only — never change the hit box):** 12 sphere materials, 10 patterns, 11 trails, unlocked by levelling up.
- **Modes:** Classic, Hardcore, Zen (adds to lifetime time and distance, keeps its own record), Time Trial (30/60/90/180 s), Practice (checkpoints, tuning, segment picker; Zen and invincible Practice end with *Finish run* on the pause menu), Daily Challenge (same course for everyone each day), Weekly Challenge (one course per ISO week with a rule twist such as low gravity, a fast start or a tunnel week; resets on Monday), Custom (speed, gravity, width, obstacle/jump density…), and three challenges: Rooftop Challenge (tunnels galore, points on the roofs), No-Jump Challenge and Precision (narrow paths). Separate records and leaderboards per mode. **Course codes:** name your Custom rules and share them as a `PC1.` code or a `?course=` link; each set of rules keeps its own best. **Ghost race:** replay a seed (Race seed, a seed link, the Daily on the same day, or the Weekly in the same week) and a translucent ghost of your best run races you, with the gap in the HUD.
- **Revives and unranked play (2.1):** after a crash, revive once in ranked play or up to three times in unranked play (main menu switch), paid with shards from your wallet. Unranked runs have their own records and online boards. An ad-revive option and phone banners are built in but switched off: this build has no ad network.
- **Scoring & progression:** distance plus near-miss, perfect-landing, hurdle, gap-jump, rooftop, shard and boost bonuses with a combo multiplier up to ×5; XP and levels; 71 achievements with progress, timestamps and toasts (three unlock reward cosmetics); a daily-streak badge; session and grouped lifetime statistics (including daily streaks and biomes discovered); local top-10 boards; comparison with your previous run.
- **Audio:** fully synthesised sound effects and generative music (no audio files), with master/music/SFX/UI volumes. Wind and rolling sounds change inside tunnels. Skill chains add a harmony, and music softens while paused.
- **Accessibility:** colour-vision presets, high-contrast UI, text and HUD scaling, reduced flashing/shake, automatic hazard contrast protection, keyboard-only and gamepad menu navigation, screen-reader labels on controls and formatted slider values including speed, distance and volume.
- **Extras:** photo mode (Pause › Photo mode: turn the camera around the sphere and save the picture), Challenge a friend (with the results: a link with your run in it; a friend races your ghost on the same course in the browser, without an account, and can send theirs back), Watch replay (the run once more, with a camera you can turn), screenshots, result cards with a picture of the run to share, theme codes, seed links, theater mode, fullscreen, offline install, versioned and validated save data with export/import and corruption recovery, developer tools (route/collision view, invincibility, slow motion, autopilot, segment spawner).

## Deploy

### GitHub Pages
Deployment is automatic. Every push to `main` runs `.github/workflows/deploy.yml`, which checks the build, assembles the site with `node tools/site.js` and publishes it.

Before publishing a change to shared simulation code, check the generated server module with `git diff origin/main -- server/supabase/functions/_shared/game.mjs`. Coordinate any required function deployment using [the server guide](server/supabase/README.md) so new scores can be ranked.

One-time setup (repository owner): **Settings → Pages → Build and deployment → Source: GitHub Actions**. The workflow also tries to switch this on by itself; if its first run fails at *configure-pages*, set it manually and re-run the workflow (**Actions → Deploy to GitHub Pages → Run workflow**).

The site is served at `https://thetwinsagez-bit.github.io/prism-descent/`. All paths are relative, so it also works from any other folder or host.

### Google Sites
1. Open your site in the Google Sites editor.
2. **Insert → Embed → By URL**, paste `https://thetwinsagez-bit.github.io/prism-descent/` and choose **Whole page**, then **Insert**.
   - Or use **Insert → Embed → Embed code** and paste:
     ```html
     <iframe src="https://thetwinsagez-bit.github.io/prism-descent/" style="width:100%;height:100%;border:0" allow="fullscreen; autoplay; gamepad" allowfullscreen></iframe>
     ```
3. Drag the embed box's corners to make it big — at least about 800 × 500 on desktop. 16:9 looks best.
4. **Publish** the site, open the published page (not the editor) and test it.

How it behaves inside Google Sites (verified with a simulated cross-origin, sandboxed embed in `tests/deploy.js`):
- Click once inside the game to give it the keyboard; the arrow keys then steer without scrolling the page.
- It pauses by itself when you click outside the frame or switch tabs.
- Progress is saved inside the embed when the browser allows it. If the browser blocks storage for embedded pages, the game still runs, but progress lasts only until the page is closed. For permanent saves, play on the full site or use *Settings → Data → Export*.
- Offline caching is not available inside an embed. Use the full site or the download for offline play.
- Fullscreen (**F** or the button) works when the embed allows it. If a browser refuses, the game tells you, and opening the site in its own tab always works.
- *Settings → Accessibility → Theater mode* hides the HUD for a clean view.

## Develop

```bash
node tools/build.js
```

```bash
bash tests/run-all.sh
```

`src/*.js` are plain classic scripts sharing one global scope (no bundler, no modules, no npm runtime dependencies). `tools/build.js` inlines Three.js, the styles and every script into `index.html` and `dist/PrismDescent.html`; both are committed and CI checks they are in sync. See [DEVELOPMENT.md](DEVELOPMENT.md) and [TESTING.md](TESTING.md).

### Offline version and commercial release

`node tools/site.js` builds the GitHub Pages site, including the guide and offline version in `_site/guide/`. `node tools/publisher.js` builds a standalone site for the offline version in a new or empty `_commercial/` directory. Both builds ship without ad requests. See the [commercial launch checklist](COMMERCIAL.md) for hosting, family privacy, AdSense site verification and tests.

## Credits & licence

Game design, code, art, audio: TheTwinSagez (built with Claude Code). Three.js © three.js authors, MIT licence (`vendor/THREE-LICENSE`). All visuals and sounds are generated procedurally at runtime.
