# Prism Descent 2.0.0 — final report

**Developer:** TheTwinSagez · **Released:** 2026-12-21 · **Play:** https://thetwinsagez-bit.github.io/prism-descent/ · **Offline download:** https://thetwinsagez-bit.github.io/prism-descent/dist/PrismDescent.html

This report closes the 2.0.0 consolidation goal set in ROADMAP.md: every required feature implemented and tested, the verified cross-device leaderboard included, followed by two consecutive clean independent regression passes. It states what was built, how it was checked, what was checked on live services, and what has never been checked. Every number below comes from a run that was executed; nothing is estimated.

## 1. What 2.0.0 is

An original 3D endless-downhill rolling game for the browser. One HTML file (Three.js, styles and every script inlined), no runtime dependencies, works offline, no account needed to play, no ads, no tracking.

- **Game:** fixed 120 Hz physics with sub-stepping; manual jump with buffer and coyote time; fast fall; 39 segment types and 50 course variations from a seeded generator with a difficulty director; rideable tunnels; six biomes.
- **Modes:** Classic, Hardcore, Zen, Time Trial (30/60/90/180 s), Practice, Daily Challenge, Weekly Challenge, Rooftop, No-Jump and Precision challenges, Custom course.
- **Customisation:** a studio for every colour of the sphere, trail, track, environment, hazards and interface; 50 built-in themes (Rainbow Rush third and Midnight Purple fourth in the list, at the owner's request); theme codes; 12 materials, 10 patterns and 11 trails unlocked by levelling (visual only).
- **Progression:** combo scoring, XP and levels, 71 achievements, per-mode records, ghosts, statistics, versioned save data with export, import and corruption recovery.
- **Online (optional):** username accounts and per-mode leaderboards on the owner's free Supabase project. The server replays every submitted run with the game's own logic and ranks only its own result. Guests can read every board; runs played offline or signed out wait on the device and are sent later.
- **Platforms:** keyboard, gamepad and touch (absolute finger-position steering, swipe up to jump, swipe down to fast-fall); graphics presets from Ultra Low to Ultra with an Automatic mode; colour-vision presets, text and HUD scaling, reduced motion and flashing; installable PWA; Google Sites embed.

## 2. How it was checked

### Automated suites (fresh clone of the release commit)
Run with `bash tests/run-all.sh` on a fresh clone of commit `5a1c552` (2.0.0), Deno 2 included, on 2026-12-21. Exit code 0, "all tests passed".

| Suite | Result |
|---|---|
| Unit (logic) | 85 passed, 0 failed |
| Reachability (autopilot on generated courses) | 156 runs, 0 autopilot deaths, 0 static corridor problems |
| Tunnels | 192 variant/config/seed combinations, 0 failures; 1,003 tunnel transitions in 112 runs |
| Stress (generated segments, manual jumps, restarts) | 0 failures |
| Touch simulation / finger gestures | 6 passed / 11 passed, 0 failed |
| Replay (recorded runs replay identically) / score goldens | 56 passed / 57 passed, 0 failed |
| Server verifier | 31 passed, 0 failed |
| Online mock / online client / two-tab races | 60 / 129 / 25 passed, 0 failed |
| Supabase package (Node and Deno) / SQL migrations on PostgreSQL 16 | 42 / 62 passed, 0 failed |
| Offline shell, settings accessibility, audio, bloom, screenshot, combo HUD, frame pacing, camera | passed |
| Browser end-to-end (headless Chromium, SwiftShader WebGL) | 130 passed, 0 failed |
| Layout (phones, tablets, desktop, text sizes) | 734 passed, 0 failed |
| Deployment (GitHub Pages site, offline download, cross-origin embed) | 12 passed, 0 failed |

The same suites run in CI on every push (four jobs: logic, browser heavy, browser rest, layout). On `5a1c552` CI failed one check twice in the browser job: the emulated two-thumbs touch test measured 0.63 and 0.67 of sideways movement against its 0.6 limit. Run 12 times next to 1.17.10 under identical local load, both versions behaved the same (2 timing failures in 12 each, on the same checks; largest movement 0.02 and 0.06). The test had started measuring before the sphere settled under the first thumb on a slow runner. The release commit adds only a wait for the sphere to settle to that test (limit and conditions unchanged) and the documentation; CI was green on all four jobs for the release commit `b4f63a3`.

### Independent regression passes
Each pass: a fresh-clone run of the whole suite, plus independent reviewers who read every file in their half of the code in full (game core; UI, online and server) and probed suspected defects before reporting. A pass is *clean* when it finds no P0–P2 defect (owner decision 2026-12-16; latent online P2s count). P3 and P4 findings are fixed or recorded in KNOWN_ISSUES.md.

| Pass | Commit | Result |
|---|---|---|
| CV | 1.17.7 work | not clean (two P2s in Automatic quality); fixed in 1.17.8 |
| CW | 1.17.8 | **clean** — game core: 2 P3, 5 P4; UI/online/server: 3 P3, 6 P4 |
| CX | 1.17.9 | **clean** — game core (two separate reviews): 2 P3, 3 P4 and 6 P4; UI/online/server: 3 P3, 4 P4 |
| change review | 1.17.10 (the pass CX fixes) | **clean** — 1 P3, 4 P4; fixed in 2.0.0 |

Earlier history: 2.0.0 was first in reach after passes CM and CN (1.15.6) and held for the owner's live leaderboard check; the online integration that followed was reviewed in every later pass (SESSION_PROGRESS.md lists them).

### Live checks
- **Published site** (`tools/public-check.js`, Chromium against GitHub Pages and the live project, throwaway account deleted at the end): **13 passed, 0 failed** on 2.0.0 (version, online status, guest board, a ranked run verified and ranked from the results screen, Restart not waiting for the board, a second phone-sized device seeing the same verified scores, account deletion, no page errors, no failed requests).
- **Live server** (`tools/live-check.js`: account creation, name rules, verified Daily and mode submissions, an inflated claim re-scored by the server, a tampered recording refused, direct writes and private tables refused by row-level security, rename, account deletion removing every score): **47 passed, 0 failed** on 2.0.0.
- **Owner's cross-device check** (2026-12-21): signed in on two devices and saw the same verified scores on both.
- Test accounts are deleted after every check; after the 2.0.0 checks the live project holds its 2 real accounts and no test account.

## 3. What has not been verified

- **Real phones and tablets.** Touch controls, layout and performance were tested in emulation (Playwright touch events, phone viewports, a logic-level finger simulator), not on a physical iPhone, iPad or Android device.
- **A real Chromebook.** Performance work was measured with headless Chromium and SwiftShader; frame rates on real low-end hardware are unknown. Automatic quality was tuned with a deterministic model and synthetic frame timings.
- **Real GPUs and gamepads.** Gamepad support was read and unit-tested, not tried with hardware.
- **Supabase free-plan limits under real load.** Verification fits the documented per-request CPU limit in testing; heavy concurrent use was not tried.

## 4. Known issues at release

No P0, P1 or P2 defect is known. Open P3/P4 items are listed in KNOWN_ISSUES.md; the main ones:

- At 320 px width and 150 % text a 7-digit score makes the results board scroll sideways by about 18 px.
- Automatic quality on a screen held at 30–45 fps briefly tries the lowest resolution a few seconds after loading and at growing intervals after that (at most every 12 minutes), then restores it.
- Rolling sideways onto the foot of a raised ramp and jumping on exactly the next physics step launches far higher than a normal jump (constructed input only; deterministic, so ranked replays agree).
- A second tab of the same account learns of a run verified in the first only at its next sync.
- No password reset for username accounts (there is no e-mail address to send one to).
- The free Supabase project pauses after a period without activity; the game then shows the boards as unreachable and keeps runs queued.

## 5. Deferred to after 2.0.0

- `save.js` validation tightening (daily clamps, legacy migration) — changes the verified game logic, so it ships with a redeploy of `submit-run` and `submit-daily`.
- Dropping the unused `allow_signup` setting; an automated test of the name-uniqueness advisory lock.
- Backlog ideas: gravity loops, weather, destructible obstacles, grind rails, photo mode (PRODUCT_BACKLOG.md).

## 6. Where things are

- Source: `src/` (classic scripts, one global scope); build: `node tools/build.js`; tests: `bash tests/run-all.sh` (TESTING.md).
- Server: `server/` and `server/supabase/` (migrations, Edge Functions); setup and deployment history in `server/supabase/README.md`; design in ONLINE_LEADERBOARD.md.
- History: CHANGELOG.md, RELEASE_HISTORY.md, SESSION_PROGRESS.md; open items: KNOWN_ISSUES.md, ROADMAP.md, PRODUCT_BACKLOG.md.

## Addendum: 2.1.0 (2026-12-21)

2.1.0 adds the owner's requested Ranked / Unranked switch, with unranked runs kept on their own online boards (`u-` boards). It also adds revives: one on ranked runs and up to three on unranked runs, paid with shards from a new wallet or with a rewarded ad. Finally, it adds an ads adapter with mobile banner slots on menus, pause and results. No ad network is connected, so no ad is shown and the ad revive button is hidden. The server re-plays revived runs and refuses any revive over the limit. Verification: fresh-clone full suite, CI 4/4, public check 13/13 and live check 56/56 (details in RELEASE_HISTORY.md). Not verified: any real ad provider (none is connected), and any physical phone.

## Addendum: 2.1.7 (2026-12-24)

2.1.7 fixes a revive that could not be survived. A run that crashed at a Large or Precision jump could be set down on the launch ramp and crash again within a second, whatever was pressed. The last safe spot is never on a rising ramp now, a revive is never slower than the course ahead is built for, and inside a zigzag it lands where the track will be. Verification: full suite from fresh clones: the 14 logic suites all pass (unit 94, replay 56, score 57, verify 66, online 65, onlineclient 132, supabase 43, SQL 65), browser 11 + 147, layout 990 in the game's font and 990 in DejaVu Sans, 11 single tests; 96 runs played in the real page with 189 revives re-played by the server's bundle to the same score, CI six jobs green on the branch and on main, public check 13/13, live check 56/56. Not verified: any physical phone, any real ad provider (none is connected).

## Addendum: 2.1.8 (2026-12-25)

2.1.8 answers the owner's picture of Online leaderboards on a real iPhone ("This is too cramped"). Tabs, tables, boxes and buttons of all menu screens keep a distance from what stands under them, and the layout suite measures it on every screen. Looks only: the game logic, the scores and the server are unchanged. Verification: fresh clone of the release commit: 14 of 14 logic suites, browser suite 158/0 (heavy 11, rest 147), layout 994/0 in each of two fonts, all eleven single tests; CI green (six jobs, run 51687078273), live since 00:18 UTC, public check 13/13, live check 56/56, both test accounts deleted. Not verified: how it looks on a physical phone.

## Addendum: 2.1.9 (2026-12-25)

2.1.9 holds what two independent reviewers of 2.1.8 found on large phones and with large text; looks only. Verification: fresh-clone full suite: 14 logic suites without a failure (unit 94, replay 56, score 57, verify 66, online 65, onlineclient 132, onlinerace 25, supabase 43, supabase-sql 65), browser 11 + 147, layout 1,000 in the game's font and 1,000 in DejaVu Sans, 11 single tests; CI six jobs green; public check 13/13, live check 56/56, both test accounts deleted. Not verified: how it looks on a physical phone.

## Addendum: 2.1.10 (2026-12-25)

2.1.10 makes revives fairer and keeps runs that were lost. A revive goes on at a nearby safe spot with time to look, and the offer says how far back that is. A crashed run survives the phone throwing the hidden page away, two open tabs no longer overwrite each other's progress, and runs waiting for the online board are accepted after an update. The game logic changed (`SIM_REV` `3cd24fa3f15b91da`), the courses did not. Verification: fresh-clone full suite: 14 logic suites without a failure (unit 98, replay 56, score 57, touchsim 6, fingers 11, verify 66, online 65, onlineclient 167, onlinerace 25, supabase 58, supabase-sql 65), browser 180, layout 1,005 in the game's font and 1,005 in DejaVu Sans, 11 single tests; CI eight jobs green, one of them (a third of the browser suite) in its second attempt after two page loads had timed out on a slow machine; public check 13/13, live check 56/56, both test accounts deleted; runs of version 2.1.9 were accepted by the new functions before the page changed and again after it (live check from the 2.1.9 release, 56/56 both times), and a rehearsal with the files that were deployed re-played 64 runs of 2.1.6, 2.1.7, 2.1.9 and 2.1.10 with 128 revives without a difference. Not verified: how a revive feels on a physical phone, and any real ad provider (none is connected).

## Addendum: 2.1.11 (2026-12-25)

2.1.11 changes no game logic. A page that stayed open offers a newer version in its menu, Online leaderboards fits on one screen of the owner's phone, text follows the text size everywhere, and no line on the play screen is cut at a large display scale. The game logic and the server are those of 2.1.10. Verification: logic tests all pass; browser 182 passed, 0 failed (five parts: 7 + 6 + 87 + 30 + 52); layout 1024 passed, 0 failed in each of two typefaces; deployment 13; publisher, rewards, offline, accessible settings, audio, bloom, screenshot, combo, camera and pacing all pass; CI green in all nine jobs (run 51818558674); public check 13 ok, live check 56 passed, the live page equals the tested build byte for byte, the update button tried against the real site with and without a service worker.

## Addendum: 2.2.0 (2026-12-25)

2.2.0 adds photo mode to the pause menu: the camera can be turned around the sphere of a paused run, and the picture saved at the full resolution of the screen. On a phone photo mode, Screenshot and Share results open the phone's own sheet. No game logic and no server change. Verification: complete run on a fresh clone green: 191 browser tests, 1,070 layout checks in each of two typefaces, every logic, online, SQL, publisher, offline and deploy suite; CI green (nine jobs); live since 20:02 UTC, the page byte for byte the tested build; public check 13 of 13, live check 56 of 56, throwaway accounts deleted; the update button of 2.1.11 brings 2.2.0. Not checked on a real phone: its share sheet, and holding a picture to save it.

## Addendum: 2.3.0 (2026-12-25)

2.3.0 lets the player watch a finished run again from the results: it is the recording the leaderboard checks a run by, played step by step, with a slider, four speeds and a camera the player can turn. Online leaderboards now holds up to four players on one screen of an iPhone 390 px wide. No game logic and no server change. Verification: fresh clone at the release commit: every suite passed, among them 199 browser tests in five shards and 1,107 layout checks in each of two typefaces; CI on the same commit: nine of nine jobs; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `eb3276eb558748f1…`); the update button of 2.2.0 brings it. Not checked on a real phone.

## Addendum: 2.3.1 (2026-12-27)

2.3.1 goes through every screen again. Two independent audits of 2.3.0 found 44 things, two more reviewers confirmed them all, and all are fixed (KNOWN_ISSUES.md lists them one by one, with what was left as it is). New are the picture of the run on the results card, a preview for links to the game and the 3-2-1 after a pause on phones. No game logic and no server change. Verification: fresh clone at the release commit: every suite passed, among them 235 browser tests in five shards and 1,129 layout checks in each of three typefaces (in two parts: the first run reached a time limit of 30 minutes, and what it still lacked ran afterwards); CI on the same commit: ten of ten jobs; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `3f790df64e05ac04…`); the update button of 2.3.0 brings it. An independent review of the changes had 53 findings, one was refuted, and the rest was worked through before the release. In Apple's iPhone simulator (iPhone 17e, iOS 26.5; not a phone) 24 screens upright and 24 sideways showed no error, and 432 layout checks at six phone sizes passed; the part that turns the simulator was cut off by its time limit and says nothing. Not checked on a real phone.

## Addendum: 2.4.0 (2026-12-27)

2.4.0 is the Android app the owner asked for: a file to install, offered to players on Android alone as the last card of the menu, with a page that goes through the installation. The app is a window of its own around the live game (android/README.md). No game logic and no server change. Verification: complete run in a fresh clone (at `691918a`; after it only a test file and a time limit changed): every suite passed, among them 249 browser tests in five shards and 1,141 layout checks in each of three typefaces; CI on the release commit: ten of ten jobs. In Android's emulators all sixteen jobs passed (30 checks on each of Android 11, 12, 13, 14, 16 and 17, 11 on each of 8 to 11 with an old web view, the way from the card to the opened app on 11, 13, 15, 16 and 17), and after the release a player's way from the live site to the installed app on Android 11, 13, 15, 16 and 17. Public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `383e7766a73d5802…`) and the file on the live address is the signed one (`ce20e006cb953018…`); the update button of 2.3.1 brings the new version. Nine independent reviewers in three rounds, each followed by a sceptic: 89 findings, three fell, the rest was worked through (KNOWN_ISSUES). Not checked on a real phone. Whoever holds the signing key can publish updates of the app: only the owner has it.

## Addendum: 2.5.0 (2026-12-27)

2.5.0 lets a player challenge a friend: a link carries the course, the score and the path of a run, and whoever opens it races its ghost. There is no server behind it, no account is needed, and nothing from a link is counted. No game logic changed. Verification: complete run in a fresh clone (at `a57e733`; after it only the date of the release and a passage of TESTING.md changed): every suite passed, among them 251 browser tests in five shards, 1,470 layout checks in each of three typefaces and 31 tests of a challenge from the first link to the answer; CI on the release commit: ten of ten jobs; in Playwright's WebKit 240 browser tests and 1,460 layout checks; in Android's emulators 30 checks of the app on each of Android 11, 13 and 16, and a challenge through Google's Messages on 13 and 16; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `95f35cbd1230cefa…`); 2.4.0 brings the new version, with and without its service worker, and keeps the shards. Three rounds of independent reviewers, each followed by a sceptic: 28 findings and 25 before the release, none above P3, repaired or written down; 13 on the published version, one refuted, and eight more from the sceptics, none above P3: they are repaired in 2.5.1. In Apple's iPhone simulator the text of a challenge goes through Copy and Messages letter for letter; whether Messages makes a link of the game's address is still open. Not checked: a real phone, and the messengers on one (Google's and Apple's Messages were tried in the emulator and the simulator).

## Addendum: 2.5.1 (2026-12-27)

2.5.1 repairs the challenges of 2.5.0. The most important fault was found last: what makes the links in Apple's Messages does not take a very long row of letters and digits for a part of an address, so the link of a run of more than about a minute and a half ended before the score, the name and the ghost. The first test of it had used made-up links and found nothing wrong. Links have hyphens now; those that were cut have to be sent again. The rest came from an independent review of the published 2.5.0 and is small. No game logic changed. Verification: complete run in a fresh clone (at `b99d022`; after it only documents and the simulator's own test files changed, the page is the same): every suite passed, among them 253 browser tests in five shards, 1,471 layout checks in each of three typefaces and 35 tests of a challenge from the first link to the answer; CI on the release commit: ten of ten jobs; in Playwright's WebKit 242 browser tests and 1,461 layout checks, in its Firefox 240 and 1,460, and the game's start, screens, a run and a challenge in nine older engines (WebKit 14.2 to 17.4, Firefox 89 to 127); in Android's emulators 30 checks of the app on each of Android 11, 13 and 16, and a challenge through Google's Messages on 13 and 16; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `1c6e7b76d521d25d…`); 2.5.0 brings the new version, with and without its service worker, and keeps the shards. Two rounds of independent reviewers before the release, each followed by a sceptic, none of their findings above P3; what the second one found (all P4) is repaired in 2.5.2. Apple's own detector, on macOS 26 and in the simulator of an iPhone with iOS 26.5, takes 600 of 600 of the longest links whole. Not checked: a real phone, and the messengers a link travels through.

## Addendum: 2.5.2 (2026-12-28)

2.5.2 holds the small things that the last review of 2.5.1 found: Play daily is in view on every phone held sideways, a long notice can be read for as long as it stands, the shadow of the own sphere looks as it did before 2.5.1, and two rare kinds of damaged links are read or explained. While the touch checks in the iPhone simulator were being made over, one more thing turned up, in every version so far: whoever had zoomed the menu with two fingers played zoomed in, with no way back during the run. On a phone, runs, replays and photo mode begin at the page's own size now; on a computer with a touchscreen a pause and two fingers put together do it. No game logic changed. Verification: complete run in a fresh clone (at `a0c0cb7`; after it only documents and one test's patience changed, the page is the same): every suite passed, among them 255 browser tests in five shards, 1,471 layout checks in each of three typefaces and 35 tests of a challenge from the first link to the answer; CI on the release commit: ten of ten jobs; in Playwright's WebKit 243 browser tests and 1,461 layout checks, in its Firefox 241 and 1,460, and the game's start, screens, a run and a challenge in nine older engines (WebKit 14.2 to 17.4, Firefox 89 to 127); in Android's emulators 30 checks of the app on each of Android 11, 13 and 16, and a challenge through Google's Messages on 13 and 16 (on the release commit itself the app's checks on 13 and 16 needed a second attempt: one emulator had ended by itself, the other had not passed its emulated camera cutout on); public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `547fbeab07f38e6c…`); 2.5.1 brings the new version, with and without its service worker, and keeps the shards. Two rounds of two independent reviewers with a sceptic each before the release, the second for the zoom repair alone: all P4, what was new is repaired in it (KNOWN_ISSUES, "From the reviews of 2.5.2 before its release"). In Mobile Safari (iPhone simulator, iOS 26.5) two fingers zoom the menu, and the game's way takes the page back to its own size, also with Safari's own page zoom at 150 %. Fingers that Safari takes for a person's (`tests/iphone/fingers.js`, new) on the published page there, so far: a list scrolls under the finger, a slider follows it, a text field opens the keyboard without zooming the page, the sphere stays under the finger, and after the menu, or the pause, had been zoomed to 2.45 times its size, a run, a resumed run and photo mode began at the page's own size. Held sideways the screens look right. Still open there, because two of the Macs did not live to the end and in a third part the tool put its fingers in the wrong places: swipes, two thumbs, the pause button and the 3-2-1, Safari's way back in a run, photo mode by hand, steering held sideways (they pass in Chromium with emulated touch). Not checked: a real phone, and the messengers a link travels through.
