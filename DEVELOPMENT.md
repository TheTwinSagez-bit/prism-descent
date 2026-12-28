# Development status & resume notes

## Current state
- **Version:** 1.1.0 (manual jump + rideable tunnels) · **Branch:** `main` · **Repo:** https://github.com/TheTwinSagez-bit/prism-descent (public)
- **Live site:** https://thetwinsagez-bit.github.io/prism-descent/ (published by `.github/workflows/deploy.yml` once Pages is enabled; see *Known issues*)
- **Standalone download:** `dist/PrismDescent.html` (also served at `…/prism-descent/dist/PrismDescent.html`)
- Every feature in the original brief is implemented. ROADMAP.md marks which are verified by automated tests (✅) and which need a person or real hardware (🟡).

## Test log (executed 2026-12-15, headless Linux container, Chromium + SwiftShader)
| Suite | Result |
|---|---|
| `node tests/unit.js` | 42 passed, 0 failed |
| `node tests/reach.js 20 5000` | 100 autopilot runs (5 profiles × 20 seeds × 5 km), 0 deaths, 0 static corridor problems, max corridor deviation 1.25 |
| `node tests/tunnels.js 3 1400` | 288 combinations (12 tunnel variants × 8 speed/gravity/jump profiles × 3 seeds), 0 failures: ground bot never touched a roof and survived; rooftop bot survived and rode ≥ 60 m of roofs every time |
| `node tests/browser.js` | 29 passed, 0 failed, 0 console errors |
| `node tests/deploy.js` | 10 passed, 0 failed, 0 console errors (includes Space/↑ jumps inside three cross-origin embeds with a tall host page that never scrolled) |
| Soak (browser suite) | 60 s autopilot run + 25 rapid restarts: JS heap flat (17.1 → 17.1 MB), 19 GPU geometries, 1 texture, no growth |
| JS cost | `Main.update` (simulation + `Render.frame` submission) ≈ 0.35 ms/frame. GPU time can't be measured here (SwiftShader is CPU-emulated). |
| Note | run the browser and deploy suites on their own: running another heavy suite in parallel in this container slowed the headless game ~20× and made timing-based waits fail |
| GitHub Actions CI | green on `e381582` (1.1.0 with hardened tests). Four earlier 1.1.0 pushes went red: the CI runner is ~20× slower than this container, which exposed fixed-delay waits in the browser/deploy tests. The game code didn't change; the tests now wait for conditions, render the tunnel camera check deterministically, and restore state in `finally`. |
| GitHub Pages | deploy job succeeded for every 1.1.0 push; environment URL https://thetwinsagez-bit.github.io/prism-descent/ (not opened from here: this container's network blocks github.io) |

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
- [ ] Put a finger down and slide it: the sphere goes to where the finger is, at once, and stays under it. No page scrolling or zooming while playing; there are no buttons on the course but Pause.
- [ ] Swipe up: one jump for one swipe, and the same finger goes on steering. Swipe down in the air: a fast fall. A slanting swipe does neither. With two thumbs one steers, the other jumps.
- [ ] Zoom the menu with two fingers and start a run: it begins at the page's own size, and so do a resumed run, a replay and photo mode (2.5.2).
- [ ] Fullscreen button (Android; iPhone Safari doesn't allow page fullscreen, iPad does). Adding to the Home Screen gives a full-screen app on iPhone.
- [ ] Sound starts after the first tap; the mute switch / M button and the volume sliders work.
- [ ] Rotating the phone mid-run keeps the game working.
- [ ] A computer with a touchscreen: *Settings → Controls → On-screen buttons* (Automatic, Always, Never); ▲ makes one jump per tap and never scrolls or zooms the page.

**Challenge a friend (2.5.0), in the messengers people use** (Messages, WhatsApp, Instagram, Discord, mail)
- [ ] After a Classic run: *Challenge a friend*, send it to yourself. The message has one line of text and the link, and the link is blue to its very end, also after a run of more than two minutes (that of 2.5.0 ended behind `#race` in Messages).
- [ ] A card "Race my ghost" with a picture appears (it needs a connection and a moment).
- [ ] A tap opens "Can you beat …?" with the score. After *Race* the other ghost is there from the start, with its name when it is near.
- [ ] *Copy* in the share sheet, pasted into another app: text and link are whole.
- [ ] Lose once, win once: *Challenge back* opens the share sheet, and its link opens the same course.

**Google Sites**
- [ ] Embed the live URL as described in README → *Google Sites* and publish.
- [ ] On the published page: click into the game, then arrow keys steer and ↑ / Space jump without scrolling the page; clicking outside pauses.
- [ ] Fullscreen from inside the embed.
- [ ] Reload the page: check whether progress was kept (depends on the browser's storage rules for embeds).

**Everywhere**
- [ ] Listen to the music and effects (mix, volume balance).
- [ ] A gamepad, if you have one: stick/d-pad steers, A starts and jumps, d-pad ↑ jumps, Start pauses, menus navigate.
- [ ] Fast fall: hold ↓ / S (or ▼ / d-pad ↓) mid-air — it should feel like a controlled drop onto a landing, never like a crash; Automatic graphics on a Chromebook should settle at a steady frame rate within a few seconds.
- [ ] Jump feel: timing at the edge of a platform (coyote time, 50 ms since v1.9.12), pressing just before landing (buffer, 100 ms; both tunable in `PHYS` in `src/track.js`), air steering, jump height / gravity sliders in Practice.
- [ ] Tunnels (Practice → Segments: tunnel, try each *Tunnel style*): the camera lowers smoothly inside, roofs fade out instead of blocking the view, no snapping on entry/exit, rooftop colours readable in your favourite themes, rooftop jumps feel fair at high speed.
- [ ] Gut feel: difficulty curve, steering response, readability of your favourite themes.
- [ ] Biomes (v1.4): play a long run (Zen is easiest) past 2 km. The skyline, sky tint and particles should change gradually with no pop, the biome name should appear, and the Storm Front lightning should be comfortable. With *Reduce flashing* on there should be no lightning at all. Check that FPS doesn't drop in Aurora Heights or Crystal Spires on a Chromebook.
- [ ] Ghost race (v1.8): set a record, then use *Race seed* on the statistics screen. The ghost should be easy to see but not distracting, and the HUD gap should feel accurate.
- [ ] Touch targets (v1.4): on a phone, every button, tab and expandable section in the menus should be easy to tap, and the record tables should scroll sideways.

## Known issues
- **GitHub Pages must be enabled once by the owner** if the workflow can't do it by itself: Settings → Pages → Source: *GitHub Actions*, then Actions → *Deploy to GitHub Pages* → *Run workflow*.
- In embeds whose browser blocks storage, progress lasts only for the visit (the game keeps working). Export/import in *Settings → Data* is the workaround.
- iPhone Safari has no page fullscreen API; the button shows a message there. Add to Home Screen instead.

## Next tasks
1. Confirm the live URL loads (owner, after enabling Pages).
2. Work through the hardware checklist above and note results here.
3. Rooftop balance from playtest notes: `TUNNEL_PLANS` (variant tiers / sizes) and `Builder.tunnelRun` in `track.js`, `ROOF` / `SHORTCUT` / `ROOF_DIST` scoring in `modes.js`.
4. Balance from playtest notes: `TRACK_DEFAULTS` in `track.js`, steering constants in `physics.js`, mode profiles in `modes.js`.

## Challenge links (2.5.0)
`src/race.js` holds all of Challenge a friend: writing a run into a link (`encode`), reading one (`decode`), the share sheet, the kept challenge, the words. Links are read by every later version, so its tables, steps and odds are the format; its head says what may change. `race/index.html` (made by `tools/build.js`) is the page every link leads to: it only has the preview for messages and goes on to the game. `sw.js` answers it itself once the game has been opened.

No link may have more than 80 letters and digits in a row (`Race.dress` puts the hyphens in, `Race.bare` takes them out, and whoever reads a link leaves all of them out). Apple's data detector, which makes the links in Messages and Mail, cuts an address off before a longer row than it likes: 600 were fine (40 of 40), 650 were not (none of 40), on macOS 26 and iOS 26.5 alike. 2.5.0 had one row of up to 840. With a hyphen after every 60 letters even addresses of 2,000 characters are taken whole, so `Race.MAX` could be raised as far as Apple is concerned. `tests/race.js` keeps to the limit; `tests/iphone/detect.js` asks Apple's detector itself, on a Mac, about the messages the game makes of fourteen runs and about 600 more in the same form. Run it again whenever the form of a link changes, and with texts of the very kind the game makes: the first ones had `-` and `_` anywhere in them, and it found nothing wrong.

What is drawn over what (three.js draws see-through objects by the `renderOrder` of their group first, then by their own): the friend's name has -1, the trail 0, a ghost's ball, ring and rim 2 in a group without an order, the outline of the own sphere 3, its glow 3.5, its shadow 3.7, the sphere 4. So a ghost lies over the trail and under the own sphere with its shadow, and the name under both. The glow has to come after the outline: that is a closed shell, whose back would hide the glow inside a sphere of glass or wire. And the shadow after the glow, which would light it beside the sphere (2.5.1). The ring and the rim of a ghost are moved towards the camera (`Render._updGhost`), or the track cuts them off.

`sw.js` keeps the page for offline play, but never one without `const VERSION = '` and `</html>` in place of one that has both: a filter or a sign-in page answers with "200 OK", too, and a page can break off on its way without a word. If that line of `src/util.js` ever changes, the word in `sw.js` has to change with it (tests/deploy.js notices).

## Rolling a release back
Never by running an old workflow run again, and never by force: every link that was sent leads to `race/`, and a page that is gone is a "Page not found" for a friend. (The steps below were tried in a copy on 2026-12-27, from 2.5.0 back to 2.4.0: build, site, `tests/unit.js` and `tests/deploy.js` of the old version pass, and a challenge opens there as "Shared seed", with its course and mode.)
1. `OLD` is the last commit on `main` before the release that is withdrawn. `git rm -rq src tests`, then `git checkout OLD -- src tests sw.js tools/build.js .github/workflows/ci.yml`. Without the first command the files that only the newer version has would stay; with the newer `ci.yml` the checks stop at a test that is gone, and those after it never run. (`tools/build.js` is shared: look at what else has changed in it since.)
2. Raise `VERSION` in `src/util.js` above the one that is withdrawn: pages that are open offer an update only to a *newer* version.
3. Keep `race/index.html`, its line in `tools/site.js` (`FILES`) and its check in `deploy.yml`; an old `tools/build.js` that does not write that page leaves it as it is.
4. If `node -e "console.log(require('./tools/simrev').simRev())"` gives another value than before, the server's functions have to know that version first (server/supabase/README.md).
5. `node tools/build.js`, the tests, push.

## Resume instructions
```bash
cd prism-descent
```
```bash
bash tests/run-all.sh
```
Read CLAUDE.md for the ground rules, then continue with *Next tasks*.
