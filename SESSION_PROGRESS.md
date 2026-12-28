# Session progress

## Session 2026-12-25
- **2.1.10 published** (`2114c1b`): the fixes from the review of 2.1.7, paused on 2026-12-24 at 23:01 UTC for the cramped screens (2.1.8, 2.1.9) and resumed on 2026-12-25 at 00:14 UTC. Fresh-clone full suite: 14 logic suites without a failure (unit 98, replay 56, score 57, touchsim 6, fingers 11, verify 66, online 65, onlineclient 167, onlinerace 25, supabase 58, supabase-sql 65), browser 180, layout 1,005 in the game's font and 1,005 in DejaVu Sans, 11 single tests; CI eight jobs green, one of them (a third of the browser suite) in its second attempt after two page loads had timed out on a slow machine; public check 13/13, live check 56/56, both test accounts deleted.
- Server first: `submit-run` v5 and `submit-daily` v7 were deployed before the page. They re-play a run with the logic of the release it was played on. Runs of version 2.1.9 were accepted by the new functions before the page changed and again after it (live check from the 2.1.9 release, 56/56 both times), and a rehearsal with the files that were deployed re-played 64 runs of 2.1.6, 2.1.7, 2.1.9 and 2.1.10 with 128 revives without a difference.
- Safe spots, checked by simulation (2,349 revives in four modes with the keyboard): 64 m back on average, nine in ten under about 116 m, the longest 231 m; 361 with touch: 78 m, the longest 302 m; under the rule of 2.1.7 up to 579 m, and up to 1,186 m for riders who kept beside the middle (10,522 crashes; at most 174 m now, in 581).
- Four independent reviewers read the release before it went out; what they found is in CHANGELOG 2.1.10 or in KNOWN_ISSUES.
- CI: the long part of the browser suite runs as three jobs of about equal time (it took 44 minutes as one).
- **2.1.11 published** (`a2ab5bc`): the owner's "This is too cramped" picture again. It shows the screen as it was before 2.1.8 (no room between the rows); checked at the size of that phone, 2.1.10 still cut the last button off at the lower edge, which is gone now. A page that stays open kept its version without saying so: the menu offers the newer one now (from 2.1.11 on). With it the rest of the small points from the reviews of 2.1.7. Logic tests all pass; browser 182 passed, 0 failed (five parts: 7 + 6 + 87 + 30 + 52); layout 1024 passed, 0 failed in each of two typefaces; deployment 13; publisher, rewards, offline, accessible settings, audio, bloom, screenshot, combo, camera and pacing all pass; CI green in all nine jobs (run 51818558674); public check 13 ok, live check 56 passed, the live page equals the tested build byte for byte, the update button tried against the real site with and without a service worker. One independent reviewer looked four times (at the first candidate, after each round of fixes, and at the release commit): nothing above P3; two P3 and eleven P4 were fixed before the release; the last look found four more P4, which are listed in KNOWN_ISSUES and planned for 2.2.0.
- The browser suite waits after each test until what it drew is on the screen (a CI job of 2.1.10 failed because a page opened behind thousands of waiting frames took over 30 s to load), and its first page draws nothing while a test has pages of its own open (left at High or Ultra by the test before, it made the next page load for 36 to 52 s; two CI jobs of 2.1.11 failed by it). A test that is not done in time says what it was waiting for; the layout suite draws the 3D picture twice a second only; the long tests run as two CI jobs.
- **2.2.0 published** (`91bd594`): photo mode, the next item of the backlog. Complete run on a fresh clone green: 191 browser tests, 1,070 layout checks in each of two typefaces, every logic, online, SQL, publisher, offline and deploy suite; CI green (nine jobs); live since 20:02 UTC, the page byte for byte the tested build; public check 13 of 13, live check 56 of 56, throwaway accounts deleted; the update button of 2.1.11 brings 2.2.0. One independent reviewer, three looks: eleven findings on the first candidate (one P2, four P3, six P4), four P4 on the second, nothing above P4 on the release commit; all but four cosmetic points fixed (KNOWN_ISSUES).
- **2.3.0 published** (`3a862de`): a finished run can be watched again, with a free camera. Fresh clone at the release commit: every suite passed, among them 199 browser tests in five shards and 1,107 layout checks in each of two typefaces; CI on the same commit: nine of nine jobs; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `eb3276eb558748f1…`); the update button of 2.2.0 brings it. One independent reviewer, two looks: ten findings (one P2, six P3, three P4) and then only P4, all fixed before the release (KNOWN_ISSUES, "From the review of 2.3.0").
- **2.3.1 published** (`6893d06`): the 44 findings of two audits of 2.3.0 fixed (KNOWN_ISSUES, "From the audits of 2.3.0"), the picture of the run on the results card, a preview for links. Fresh clone at the release commit: every suite passed, among them 235 browser tests in five shards and 1,129 layout checks in each of three typefaces (in two parts: the first run reached a time limit of 30 minutes, and what it still lacked ran afterwards); CI on the same commit: ten of ten jobs; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `3f790df64e05ac04…`); the update button of 2.3.0 brings it. An independent review of the changes had 53 findings, one was refuted, and the rest was worked through before the release. In Apple's iPhone simulator (iPhone 17e, iOS 26.5; not a phone) 24 screens upright and 24 sideways showed no error, and 432 layout checks at six phone sizes passed; the part that turns the simulator was cut off by its time limit and says nothing.
- **2.4.0 published** (`9d7713f`): the Android app the owner asked for (`android/README.md`): `app/PrismDescent.apk`, the card at the end of the menu for Android players, the page with the steps. Complete run in a fresh clone (at `691918a`; after it only a test file and a time limit changed): every suite passed, among them 249 browser tests in five shards and 1,141 layout checks in each of three typefaces; CI on the release commit: ten of ten jobs. In Android's emulators all sixteen jobs passed (30 checks on each of Android 11, 12, 13, 14, 16 and 17, 11 on each of 8 to 11 with an old web view, the way from the card to the opened app on 11, 13, 15, 16 and 17), and after the release a player's way from the live site to the installed app on Android 11, 13, 15, 16 and 17. Public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `383e7766a73d5802…`) and the file on the live address is the signed one (`ce20e006cb953018…`); the update button of 2.3.1 brings the new version. Nine independent reviewers in three rounds, each followed by a sceptic: 89 findings, three fell, the rest was worked through (KNOWN_ISSUES). The signing key is with the owner, not in the repository
- **2.5.0 published** (`9a808b5`): Challenge a friend, a link with the ghost of a run (`src/race.js`, `race/index.html`; KNOWN_ISSUES, "Challenge a friend (2.5.0, by design)"). Complete run in a fresh clone (at `a57e733`; after it only the date of the release and a passage of TESTING.md changed): every suite passed, among them 251 browser tests in five shards, 1,470 layout checks in each of three typefaces and 31 tests of a challenge from the first link to the answer; CI on the release commit: ten of ten jobs; in Playwright's WebKit 240 browser tests and 1,460 layout checks; in Android's emulators 30 checks of the app on each of Android 11, 13 and 16, and a challenge through Google's Messages on 13 and 16; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `95f35cbd1230cefa…`); 2.4.0 brings the new version, with and without its service worker, and keeps the shards. Three rounds of independent reviewers, each followed by a sceptic: 28 findings and 25 before the release, none above P3, repaired or written down; 13 on the published version, one refuted, and eight more from the sceptics, none above P3: they are repaired in 2.5.1. In Apple's iPhone simulator the text of a challenge goes through Copy and Messages letter for letter; whether Messages makes a link of the game's address is still open.
- **2.5.1 published** (`caeb459`): what three reviews of Challenge a friend found, and the link that Apple's Messages cut (KNOWN_ISSUES, "Challenge a friend (2.5.0, by design)" and "From the review of the published 2.5.0"). Complete run in a fresh clone (at `b99d022`; after it only documents and the simulator's own test files changed, the page is the same): every suite passed, among them 253 browser tests in five shards, 1,471 layout checks in each of three typefaces and 35 tests of a challenge from the first link to the answer; CI on the release commit: ten of ten jobs; in Playwright's WebKit 242 browser tests and 1,461 layout checks, in its Firefox 240 and 1,460, and the game's start, screens, a run and a challenge in nine older engines (WebKit 14.2 to 17.4, Firefox 89 to 127); in Android's emulators 30 checks of the app on each of Android 11, 13 and 16, and a challenge through Google's Messages on 13 and 16; public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `1c6e7b76d521d25d…`); 2.5.0 brings the new version, with and without its service worker, and keeps the shards. Two rounds of independent reviewers before the release, each followed by a sceptic, none of their findings above P3; what the second one found (all P4) is repaired in 2.5.2. Apple's own detector, on macOS 26 and in the simulator of an iPhone with iOS 26.5, takes 600 of 600 of the longest links whole.
- **2.5.2 published** (`9724e68`): the small things the last review of 2.5.1 found (KNOWN_ISSUES, "From the two reviews of 2.5.1 before its release"), and the menu that two fingers had zoomed: a run stayed zoomed in. Complete run in a fresh clone (at `a0c0cb7`; after it only documents and one test's patience changed, the page is the same): every suite passed, among them 255 browser tests in five shards, 1,471 layout checks in each of three typefaces and 35 tests of a challenge from the first link to the answer; CI on the release commit: ten of ten jobs; in Playwright's WebKit 243 browser tests and 1,461 layout checks, in its Firefox 241 and 1,460, and the game's start, screens, a run and a challenge in nine older engines (WebKit 14.2 to 17.4, Firefox 89 to 127); in Android's emulators 30 checks of the app on each of Android 11, 13 and 16, and a challenge through Google's Messages on 13 and 16 (on the release commit itself the app's checks on 13 and 16 needed a second attempt: one emulator had ended by itself, the other had not passed its emulated camera cutout on); public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `547fbeab07f38e6c…`); 2.5.1 brings the new version, with and without its service worker, and keeps the shards. Two rounds of two independent reviewers with a sceptic each before the release, the second for the zoom repair alone: all P4, what was new is repaired in it (KNOWN_ISSUES, "From the reviews of 2.5.2 before its release"). In Mobile Safari (iPhone simulator, iOS 26.5) two fingers zoom the menu, and the game's way takes the page back to its own size, also with Safari's own page zoom at 150 %. Fingers that Safari takes for a person's (`tests/iphone/fingers.js`, new) on the published page there, so far: a list scrolls under the finger, a slider follows it, a text field opens the keyboard without zooming the page, the sphere stays under the finger, and after the menu, or the pause, had been zoomed to 2.45 times its size, a run, a resumed run and photo mode began at the page's own size. Held sideways the screens look right. Still open there, because two of the Macs did not live to the end and in a third part the tool put its fingers in the wrong places: swipes, two thumbs, the pause button and the 3-2-1, Safari's way back in a run, photo mode by hand, steering held sideways (they pass in Chromium with emulated touch).
- Open: KNOWN_ISSUES, "From the reviews of 2.1.7" (P4). Owner: an ad network account; a look at the revive offer, the menu and Online leaderboards on the real iPhone (only emulated here).

## Session 2026-12-24
- **2.1.9 published** (`750c9b7`): the points of the two reviewers of 2.1.8 (large phones, large text). Fresh-clone full suite: 14 logic suites without a failure (unit 94, replay 56, score 57, verify 66, online 65, onlineclient 132, onlinerace 25, supabase 43, supabase-sql 65), browser 11 + 147, layout 1,000 in the game's font and 1,000 in DejaVu Sans, 11 single tests; CI six jobs green; public check 13/13, live check 56/56, both test accounts deleted.
- Its first candidate (`72d6996`) failed one layout view in CI: with large text the results' board ran out by 16 px on a 390 px phone. The rule had been tried at 320, 360, 402 and 430 px, not between them. The suite now measures the boards at every width from 320 to 440 px in steps of 5, at four text sizes.
- **2.1.8 published** (`d9dbcd0`): the owner's picture of Online leaderboards on the real iPhone, "This is too cramped". Fresh clone of the release commit: 14 of 14 logic suites, browser suite 158/0 (heavy 11, rest 147), layout 994/0 in each of two fonts, all eleven single tests; CI green (six jobs, run 51687078273); live since 00:18 UTC, public check 13/13, live check 56/56, both test accounts deleted.
- How the spacing was measured: `tests/layout.js` compares everything that stands under each other on every screen (check 6e). On 2.1.7 the Online leaderboards screen, signed in at 402×671, had six such places between its rows, at 0 to 6 px.
- The fixes from the review of 2.1.7 were committed and pushed to `wip/next` before this release and go on after it as 2.1.10.
- **2.1.7 published** (`fb04c22`): full suite from fresh clones: the 14 logic suites all pass (unit 94, replay 56, score 57, verify 66, online 65, onlineclient 132, supabase 43, SQL 65), browser 11 + 147, layout 990 in the game's font and 990 in DejaVu Sans, 11 single tests; 96 runs played in the real page with 189 revives re-played by the server's bundle to the same score; CI six jobs green on the branch and on main; `submit-run` v4 and `submit-daily` v6 deployed, pinned to the release commit; public check 13/13; live check 56/56; test accounts deleted (2 player accounts, 0 test accounts).
- Astra's commits up to `13e214a` were merged first and are unchanged.
- The first full run and CI failed on one layout check now and then: a real defect, also in 2.1.6 (a large best broke over two lines on the menu). Fixed, and the layout suite now also shows a long-time player's numbers and the revive offer on every screen shape.
- A fourth review of the last changes found that my first fix for a long achievement name broke most names inside a word on phones (P2, never published). The layout suite now checks that no word is broken inside, and refuses to measure a screen that is not visible yet (one new check had passed that way).
- CI: the publisher and reward tests have a job of their own with Playwright 1.63.0. 1.49.1 evaluates a string in the page when a wait is not met at the first look, and the offline version's page policy refuses that: a matter of timing, not of the game or of those tests.
- CI's `browser (rest)` job failed twice on slow runners, on the online test that creates an account from the results: a request to the test server outlasted the game's 8 s limit. Reproduced with a slow test server; the test has more patience now. As CI had to run again anyway, two small review findings that change the game logic or its input went in (a catch inside a zigzag, the key steering after a revive), so the server and the players update once instead of twice.
- Open: KNOWN_ISSUES, "From the reviews of 2.1.7" (P4 only). Owner: an ad network account; a look at the results and the menu on the real iPhone (only emulated here).

## Session 2026-12-21

- **Pass CU on 1.17.6: not clean.** Reviewer A: one P2 (Automatic quality fell to the lowest tier on screens that refresh at 30–45 fps) and ten P4s. Reviewer B: two P2s (another tab's account switch left the old account's best and "(you)" on screen; a stale rank could beat a fresher one), three P3s, nine P4s. All fixed as 1.17.7, which was not published on its own.
- **Pass CV on the 1.17.7 work: not clean.** Reviewer A: two P2s in my own 1.17.7 Automatic-quality change (devices under real load were no longer helped; eight WebGL context rebuilds in 150 s) and one P3. Reviewer B: clean, four P3s and seven P4s. Automatic quality was redesigned: one resolution probe decides whether lowering quality helps; if it does the 1.17.6 ladder runs, otherwise quality is held with a growing back-off. The reviewer's measurement on the new build: 18.6 ms mean frame under load (1.17.6: 18.9 ms), one context rebuild.
- **1.17.8 published** (`7705900`): CI 4/4 green; full local run passed (unit 85, replay 56, score 57, verify 31, online 60, onlineclient 129, onlinerace 23, supabase 42, supabase-sql 62, browser 127/127, layout 734/734, deploy 12/12). GitHub Pages serves 1.17.8. Public check 13/13 and live check 47/47 against the live project; `create-account` redeployed as version 10 pinned to `7705900` (shared files compared byte for byte), live check 47/47 again. Test accounts deleted through the game's path; the project has its 2 real accounts.
- CI's emulated-touch tests failed on two earlier work-in-progress commits ("swipe up while steering jumps", "two thumbs"). Six parallel local runs showed the same failures on 1.17.6 (3 of 6) as on the new build (2 of 6): runner load, not a regression. The swipe check now waits a little longer only while the sphere has not moved. They passed on `7705900`.
- The owner confirmed the cross-device check (same verified scores on two devices).
- **Pass CW on 1.17.8: clean.** Reviewer A (game core): no P0–P2, two P3s and five P4s, all in Automatic quality. Reviewer B (UI, online, server): no P0–P2, three P3s (one a regression of 1.17.8 in the phone results board) and six P4s. Fixed as 1.17.9, or noted in KNOWN_ISSUES.
- Owner's request: the Themes screen shows Rainbow Rush third and Midnight Purple fourth (shown order only).
- **1.17.9 published** (`adb53d2`): CI 4/4 green; full local run passed (unit 85, replay 56, score 57, verify 31, touchsim 6, fingers 11, online 60, onlineclient 129, onlinerace 24, supabase 42, supabase-sql 62, browser 129/129, layout 734/734, deploy 12/12). GitHub Pages serves 1.17.9. Public check 13/13 and live check 47/47. No server change (the Edge Functions and the database are as in 1.17.8). Test accounts deleted; the project has its 2 real accounts.
- **Pass CX on 1.17.9: clean.** UI/online/server: no P0–P2, three P3s (one a regression of 1.17.9: desktop board rows two lines tall) and four P4s. Game core: reviewed twice, because the first review was much shorter than earlier full reads; both clean (two P3s and three P4s in Automatic quality; six P4s, among them a launch from a ramp foot with one-substep jump timing and hand-edited save edge cases). **Clean passes in a row: 2 (CW, CX).**
- **1.17.10 published** (`b36b18c`): the pass CX fixes. CI 4/4 green; fresh-clone run passed (unit 85, replay 56, score 57, verify 31, touchsim 6, fingers 11, online 60, onlineclient 129, onlinerace 25, supabase 42, supabase-sql 62, browser 130/130, layout 734/734, deploy 12/12). Public check 13/13, live check 47/47; test accounts deleted (2 real accounts).
- Because 1.17.10 changed Automatic quality and the board layout after pass CX, its diff had its own independent review before 2.0.0: clean, one P3 (theme focus still moved away a moment later) and four P4s, fixed in 2.0.0 or recorded.
- Owner's request: a list of goals and priorities for 2.0.0 (given in the conversation); then "GO GO GO".
- 2.0.0 candidate `5a1c552`: fresh-clone run passed (unit 85, browser 130/130, layout 734/734, deploy 12/12, every other suite 0 failures). CI failed the emulated two-thumbs touch check twice (movement 0.63, 0.67 against 0.6). Local comparison under identical load, 12 runs each: 2.0.0 and 1.17.10 the same (2 timing failures each on the same checks; largest movement 0.02 and 0.06). The test now waits for the sphere to settle under the first thumb before it measures; nothing else changed.
- **2.0.0 published** (`b4f63a3`): CI 4/4 green; GitHub Pages serves 2.0.0; public check 13/13, live check 47/47; test accounts deleted (2 real accounts). FINAL_REPORT.md written. No server change: the Edge Functions and database are as in 1.17.8.
- Owner's questions: ads (2.0.0 has none; the original directive excludes them; options to be discussed after 2.0.0 ships, at the owner's request).
- Owner's request (2.1.0): a Ranked / Unranked switch near the top right of the main menu with separate leaderboards; ads across the top and bottom of the mobile screen; revives (up to three unranked, one ranked) paid with a rewarded ad or shards. Owner's answers: ranked revive by ad or shards; unranked runs on their own online boards; banners on menus, pause and results only; ad slots ready with nothing shown until a network is connected. This explicitly lifts the directive's "no ads" item for these features only.
- 2.1.0 candidate `82687e1`: fresh-clone full suite passed; CI failed only the emulated two-thumbs touch check (movement 0.625 against 0.6; locally about 0.005). The test's settle loop now waits until frames are advancing the sphere before it measures (`cac761c`, then `a790cc6`, which fixes a variable declared in the wrong scope); its limit is unchanged.
- **2.1.0 published** (`a790cc6`): fresh-clone full suite passed (verify 61, online 65, onlineclient 132, supabase 43, supabase-sql 65, browser 136, layout 734, deploy 12; reach, tunnels and stress 0 failures); CI 4/4 green. Server: migration `unranked_boards`; `submit-run` v3 and `submit-daily` v5 pinned to `a790cc6` (game.mjs, serve.ts and handler.mjs checked byte-identical). Pages serves 2.1.0. Public check 13/13. `tools/live-check.js` gained 9 revive/unranked checks; it passed 47/47 before they were added and 56/56 after. Test accounts deleted (2 real accounts, 0 test profiles). No ad network is connected: no ad is shown, and the "watch an ad" revive button does not appear.
- **Regression review of 2.1.0** (two independent reviewers: game core; UI, online and server): no P0 or P1. Two P2s, both found because Space and Enter are also the jump and start keys: Space or Enter on the revive offer bought a revive, and Space during the crash skipped the offer. Several P3s and P4s, each reproduced. All fixed in 2.1.1 except those recorded in KNOWN_ISSUES (by design, or only relevant once an ad network is connected). Because it had P2s, this pass is not clean.
- **2.1.1 published** (`db98cf2`): fresh-clone full suite passed (browser 138, layout 734); CI 4/4; `SIM_REV` unchanged (the wallet copy lives in progression.js so the verified logic did not change), so no server change; public check 13/13, live check 56/56; test accounts deleted.
- Owner asked where the option to keep going was: the offer was hidden when the wallet could not pay. Owner's answer: always show it, only as many times as set before (1 ranked, 3 unranked). **2.1.2 published** (`522d35f`): full suite, CI 4/4, live check 56/56, public check 13/13 (after the check script learned to answer the offer). Starting shards for new players were not changed (not asked for).
- Owner: new players keep starting with 0 shards (asked and answered No). Then "Continue development".
- **Regression review of 2.1.2** (two independent reviewers). Game core: no P0–P2, four P3s, six P4s. UI/online/server: no P0–P1; one borderline P2 (a run waiting on the offer was lost when the page closed, made common by 2.1.2 showing the offer after every first crash), five P3s, four P4s. Server, verifier and SQL held against every forgery tried. Fixed in 2.1.3 or recorded in KNOWN_ISSUES. Not counted as a clean pass (one P2).
- **2.1.3 published** (`9e620f2`): fresh-clone full suite, CI 4/4, public check 13/13, live check 56/56; test accounts deleted. Next: a regression pass on 2.1.3.
- Owner: "Play the game from my perspective" (emulated iPhone 13 play-through of live 2.1.3, four runs, one revive; not a real phone), then "Make it look good" and "Show shard wallet in top left of the play screen".
- **2.1.4** (`81eb801`): revive screen restyle, phone menu strip, wallet on the play screen, "Since the revive". First candidate `6131a38` failed 5 of 734 layout checks (wallet against the ghost line at large HUD scale; switch text at 320 px); fixed. Fresh-clone full suite passed (browser 139, layout 734); CI 4/4 after one re-run of browser (rest) (emulated iPhone swipe-up check, a timing failure on the runner: the sphere was still in the air at the swipe). **Published** (docs `c68ff1c`): public check 13/13, live check 56/56, test accounts deleted. Next: a regression pass on 2.1.4 (2.1.3 was not reviewed).
- Owner (real phone screenshot of the offer at 0 shards): count shards as they are collected; a run that is not finished gives them up.
- **Regression review of 2.1.4** (two independent reviewers). Game core: no P0–P2, three P3s, two P4s. UI and layout: no P0–P1; one P2, a regression (play-screen wallet over the score on small phones at HUD scale above 100 %); P3/P4s on the offer at 150 % text, sideways phones and light themes; two older contrast faults outside the diff. Not clean.
- **2.1.5** (`a54aea5`): shards count as collected (`Progress.pending/have`, `run.shardDebt`); the P2 and most P3/P4s fixed; the rest in KNOWN_ISSUES. Fresh-clone full suite passed (browser 140, layout 734); CI 4/4. **Published**: public check 13/13, live check 56/56, test accounts deleted. Next: a regression pass on 2.1.5.
- The other contributor (the owner calls them Astra; commits authored "Brian .") pushed `aada4b5` and `68f81d7` after 2.1.5: family edition, player guides, opt-in AdSense verification. Owner: their changes come first, and the home, guide and guide/play pages are liked: do not alter them while refining. Merged unchanged (`39471ee`); their tests and CI pass.
- **2.1.6** (`017782d`): owner's phone showed the personal best cut on the results; fixed. Fresh-clone full suite passed (browser 141, layout 734); CI 4/4. **Published**: public check 13/13, live check 56/56, test accounts deleted. Next: a regression pass on 2.1.5 and 2.1.6.

## Session 2026-12-20
- **Released 1.17.6** (`86f3dc7`): CI 4/4 green; migration `names_fold_guard` applied and `create-account` version 9 deployed (shared code imported from GitHub at `86f3dc7`, bytes checked against the build); live check 46/46; Pages serves 1.17.6; public check 13/13. Test accounts deleted; 2 player accounts remain.
- **Regression pass CT on 1.17.5 (not clean):**
  - Reviewer A (game core, all files in full): one P2 (the frame limiter's 0.5 ms margin dropped frames with whole-millisecond or jittered frame times; synthetic timestamps, no real Safari or Firefox device), one P3 (Automatic quality with a limit above the refresh rate), five P4s. Fixed in 1.17.6 except two P4s (unused post buffers with bloom only; the standalone download offline).
  - Reviewer B (UI, online, server; all in full except README.md): no P0–P2; two P3s (a stale verified best on the results after a new best; a rename undone by an older name read), eleven P4s. Fixed in 1.17.6 except: the rank fallback marking another player's row for a moment, and unnamed tab groups.
  - The count of clean passes starts again with pass CU on 1.17.6.
- **Released 1.17.5** (`20c333a`) on top of another contributor's changes on `main`: CI 4/4; public check 13/13; live check 44/44.
- Another contributor now pushes to `main`. Fetch and merge before every push; never overwrite their commits.

## Session 2026-12-19 (continuing)
- **Regression pass CS on 1.17.3:**
  - Reviewer B: one P2 (account form labels over their inputs on phones, since 1.17.0; the layout test only checked visibility), four P3s (own row marked by a stale name, names differing only by separators, sign-in username shown nowhere, stale verified bests), eleven P4s. The three staff-name matchers agreed on 327,008 names. Fixed in 1.17.4 except three P4s listed in KNOWN_ISSUES.
  - Reviewer A (game core, all files in full): no P0–P2; four P4s, three fixed in 1.17.4, one (save.js legacy migrate) deferred with the other save.js item to the next logic release.
  - Not clean. Next pass: CT.
- **Regression pass CR on 1.17.2:**
  - Reviewer A (game core, 15 files in full): no P0–P2; 48/48 live-versus-replay runs matched. Three P4s: two fixed, one (save.js daily clamp) deferred to the next logic release because it would change `SIM_REV`.
  - Reviewer B: one P2 introduced by 1.17.2 (creation rules applied at sign-in locked out accounts with now-reserved names; one real player affected), three P3s, seven P4s. Fixed in 1.17.3; doc items listed in KNOWN_ISSUES.
  - Not clean. Next pass: CS. Lesson: a new creation rule must be tested against sign-in of an account that predates it.
- **Regression pass CQ on 1.17.1:**
  - Reviewer A (game core, 15 files read in full): no P0–P2. A harness re-played 30/30 recorded runs exactly, across all eight ranked modes, frame rates and mid-run setting changes. One P4 (a stray history guard), fixed.
  - Reviewer B (UI, online, server, read in full): one P2 (the limits on new accounts: shared networks, taken names counted, IPv6, one message for both limits). Also P3s (staff-like names; auth-refused passwords answered as an outage; public sign-up, which the live Auth logs show requires e-mail confirmation) and P4s. All fixed in 1.17.2.
  - Not clean, so the count of clean passes starts again. Next pass: CR.
- **Released 1.17.2:** CI 4/4 green; live migration and `create-account` v7; live check 43/43.
- **Regression pass CP on 1.17.0:**
  - Reviewer A (game core): no P0–P2. Recording and replay were deterministic in 24/24 runs across modes and frame rates. Two minor findings, fixed.
  - Reviewer B (UI, online, server): three P2s. One was latent (the deploy config and runbook missed the new functions); two were plausible, and live probes showed they cannot be exploited. Also P3/P4 findings. Everything fixed in 1.17.1.
  - Not clean, so the count of clean passes starts again. Next pass: CQ.
- **Incident:** a database guard trigger tried for CP b-F1 refused `create-account` itself for a few minutes. The live check caught it at once, and it was reverted. Lesson: Supabase's admin path writes `app_metadata` after the insert.
- **Released 1.17.1:** live check 41/41.

## Session 2026-12-18 d (owner: online visibility; results screen with online ranking)
- **Built v1.17.0:** the menu account bar, Daily Challenge and Online leaderboards buttons, username accounts through the new `create-account` function (this removes the e-mail restriction with no owner step), verified boards for every ranked mode (`submit-run`), the redesigned results screen with live ranking, and `my_scores` sync.
- **Live project:** two migrations applied. Four functions deployed (`submit-run` and `submit-daily` pinned to `d8320e3`).
- **Verified:** the API check passed 39/39; the published site passed 13/13 in Chromium (CHANGELOG 1.17.0). The session's network was given the Pages host with the owner's approval.
- **Defect found and fixed before release:** Space on the desktop menu opened the account screen. CI's deploy test caught it.
- **Not verified:** real phones; the owner's cross-device check.
- **Next:** regression pass CP on 1.17.0.

## Session 2026-12-18 c (owner: "complete the Supabase integration")
- **Supabase access verified first (read-only):** one project, Prism Descent (`efcumtwepvqtwzhyepdy`), organisation Sagez Games, free plan, healthy, empty. No other project exists or was touched; no paid tool was used.
- **Found:** Supabase retires the legacy `anon`/`service_role` keys at the end of 2026, and publishable keys are not JWTs: the client and the functions were changed first (tested).
- **Applied:** three migrations, two Edge Functions (`submit-daily` imports the game logic pinned to a commit on GitHub; `delete-account` only the handlers). Security advisor: only the intended owner-rights view and policy-less RLS tables remain.
- **Verified live:** 14 RLS checks in a rolled-back transaction; 22 end-to-end checks over HTTPS (twice, on each server version); a 30-minute recording verified three times; CORS preflight through the gateway. Throwaway accounts were made with locally hashed random passwords and `.invalid` addresses and deleted through the game's own function; the database was left empty each time. The session's network was given access to the project host only, with the owner's approval.
- **Regression pass CO** on v1.16.0 (two reviewers, every file in scope read in full): game core no findings above P4 (two P4 fixed; a determinism note acted on: `Math.hypot` out of the re-simulated files); UI/online/server one P2 (a test that made CI red on the unreleased first commit; fixed before release) and one latent P3 (platform outages gave up runs; fixed). Not clean (the P2), so the clean-pass count restarts.
- **Released v1.16.0** (`e244067`), then redeployed `submit-daily` on it and re-checked live.
- **Waiting on the owner:** Site URL (Authentication → URL Configuration), then `ONLINE_CONFIG` is filled and released; custom SMTP for players outside the team; the owner's own cross-device check (needed for v2.0.0).

## Parallel session 2026-12-16 b (owner's "resume development")
- **Start:** `main` at `a804604` (v1.12.36). Another session released v1.12.37 from the same base while this one worked, so this session's own v1.12.37 was not pushed. It was rebuilt on `e8d0d0d` as v1.12.38, keeping only the fixes v1.12.37 lacks.
- **Environment:** the sandbox blocks Playwright's browser download, so its preinstalled newer Chromium build was linked in place of Playwright 1.49.1's build. CI still uses the pinned build.
- **Pass BD-b (on v1.12.36):** the fresh-clone full suite was green (browser 87/87, deploy 10/10). An independent full review found the second-finger P1 (fixed by v1.12.37) and two P3 (BD-b1, BD-b2).
- **Owner decisions:**
  - a pass is clean when it finds no P0–P2;
  - a real online leaderboard (Daily first) with optional accounts, server-side verification and free-tier hosting, against a mock backend until the owner sets up hosting. v2.0.0 requires it.

## Resumed 2026-12-15 (owner's RESUME DEVELOPMENT)
- **Speed check:** the interleaved A/B against v1.3.0 gave a median `Main.update` of 14.5 ms against 18.7 ms (SwiftShader), so there is no regression.
- **v1.4.0** (`5722347`):
  - CI green.
  - The first Pages deploy failed on GitHub's side ("Fetching artifact metadata failed"). Re-running the failed job then failed with "Multiple artifacts named github-pages", a known `deploy-pages` limitation of re-runs.
  - A fresh `workflow_dispatch` deploy of `5722347` succeeded.
- **v1.5.0, "Studio & Stats":** trail designer, grouped statistics with streaks and biome stats, 3 achievements.
  - Local results: unit 48/48, reach 60/0, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10.
  - CI green and Pages deploy succeeded on `1bfa2fa`.
- **v1.6.0, "Rewards":** achievement-reward cosmetics (Orbit rings, Chevrons, Aurora trail), daily streak badge, level-up toast. Also fixes the achievement-unlock toast, which had never been connected.
  - Local results: unit 49/49, reach 60/0, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10.
  - CI green and Pages deploy succeeded on `471a7f4`.
- **v1.7.0, "Challenges":** Rooftop Challenge, No-Jump Challenge and Precision, plus a course-bias parameter.
  - Local results: unit 50/50, reach 84/0, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10.
  - CI green and Pages deploy succeeded on `e0d8fcf`.
- **v1.8.0, "Ghost Race":** best run replayed as a ghost on the same seed, HUD gap, bounded storage; notifications moved clear of the pause button.
  - Local results: unit 51/51, reach 84/0, tunnels 192/0, stress 0 failures, browser 30/30, deploy 10/10.
  - **Performance method fix:** an A/A check showed the old A/B script's second page slot measuring about 4 ms faster with identical builds. The slot-balanced `tests/abbench.js` replaces it. v1.8.0 against v1.7.0: 15.12 vs 15.55 ms. The v1.4 note claiming a speed-up was corrected in PERFORMANCE.md.
  - The push deploy failed on GitHub's side again ("Fetching artifact metadata failed"); a fresh dispatch of `b7e40fd` deployed successfully. CI green on `b7e40fd`.
- **v1.9.0, "Course Codes":** shareable `PC1.` course codes and `?course=` links, per-course bests. The Pages workflow is split into build and deploy jobs to stop the recurring artifact-metadata failure.
  - Local results: unit 52/52, reach 84/0, tunnels 192/0, stress 0 failures, browser 31/31, deploy 10/10.
  - CI green, and the Pages deploy succeeded on the first try with the split workflow (`9c2ce40`).
- **Regression pass 1** (v1.9.0):
  - the full suite on a clean clone was green (unit 52, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 31, deploy 10);
  - an independent code review of 1.4–1.9 found six defects (KNOWN_ISSUES V1–V6), all fixed in v1.9.1 with regression tests.

  Because pass 1 found defects, two further consecutive clean passes are required.
- **v1.9.1, "Review fixes":**
  - Local results: unit 53/53, reach 84/0, tunnels 192/0, stress 0 failures, browser 31/31, deploy 10/10.
  - Pages deploy succeeded on `4356b96`.
  - **CI failed:** the deploy suite's embed steer check failed once. It held the key for a fixed 250 ms; on a slow runner that is too few frames. All other suites were green in that run. The game was unchanged in that area, but a red CI run is not "green", so the check was fixed in v1.9.2.
- **Regression pass A** (v1.9.1):
  - the full suite on a clean clone was green (unit 53, reach 84/0, tunnels 192/0, stress 0, browser 31, deploy 10);
  - an independent full review of `src/` found eight defects (KNOWN_ISSUES W1–W8);
  - the count restarts.
- **v1.9.2, "Review fixes (pass A)":** W1–W8 fixed with regression tests, and the CI steer flake (W9) fixed.
  - Local results: unit 54/54, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 32/32, deploy 10/10.
  - CI green and Pages deploy succeeded on `ced7be0`.
- **Regression pass B** (v1.9.2):
  - the full suite on a fresh clone of `ced7be0` was green (unit 54, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 32, deploy 10);
  - an independent full review of `src/` found eight defects, two of them P1 (KNOWN_ISSUES X1–X8);
  - the count restarts.
- **v1.9.3, "Review fixes (pass B)":** X1–X8 fixed with regression tests.
  - Local results: unit 55/55, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 32/32, deploy 10/10.
  - Pages deploy succeeded on `66b0c40`.
  - **CI failed:** a 15 s page-boot wait in the browser suite timed out on the runner. Everything else passed. Fixed in v1.9.4 (Y7).
- **Regression pass C** (v1.9.3):
  - the full suite on a fresh clone of `66b0c40` was green (unit 55, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 32, deploy 10);
  - an independent full review of `src/` found six defects, two of them P1 (KNOWN_ISSUES Y1–Y6);
  - the count restarts.
- **v1.9.4, "Review fixes (pass C)":** Y1–Y7 fixed with regression tests. The new Zen test fails on the v1.9.3 physics and passes on the fix.
  - Local results: unit 56/56, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 33/33, deploy 10/10.
  - CI green and Pages deploy succeeded on `8d82a53`.
- **Regression pass D** (v1.9.4):
  - the full suite on a fresh clone of `8d82a53` was green (unit 56, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 33, deploy 10);
  - an independent full review of `src/` found eight defects, one P1 (KNOWN_ISSUES Z1–Z8);
  - the count restarts.
- **v1.9.5, "Review fixes (pass D)":** Z1–Z8 fixed. The new course-layout unit test fails on the v1.9.4 generator and passes on the fix.
  - Local results: unit 57/57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 34/34, deploy 10/10.
  - CI green and Pages deploy succeeded on `59521d5`.
- **Regression pass E** (v1.9.5):
  - the full suite on a fresh clone of `59521d5` was green (unit 57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 34, deploy 10);
  - an independent full review of `src/` found four defects, none P0 or P1 (KNOWN_ISSUES Q1–Q4);
  - the count restarts.
- **v1.9.6, "Review fixes (pass E)":** Q1–Q4 fixed.
  - Local results: unit 57/57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 35/35, deploy 10/10.
  - CI green and Pages deploy succeeded on `42d6998`.
- **Regression pass F** (v1.9.6):
  - the full suite on a fresh clone of `42d6998` was green (unit 57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 35, deploy 10);
  - an independent full review of `src/` found three P3 defects, no P0–P2 and no regressions from earlier fixes (KNOWN_ISSUES F1–F3);
  - the count restarts.
- **v1.9.7, "Review fixes (pass F)":** F1–F3 fixed.
  - Local results: unit 57/57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 36/36, deploy 10/10.
  - Pages deploy succeeded on `b1c10f6`.
  - **CI failed:** two older browser checks with fixed waits (keyboard steering: a 200 ms hold moved the ball 0.02; a jump checked after 80 ms). The whole browser suite was then moved to condition and game-frame waits, and it passed with every CPU core loaded twice over.
- **Regression pass G** (v1.9.7):
  - the full suite on a fresh clone of `b1c10f6` was green (unit 57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 36, deploy 10);
  - an independent full review of `src/` found five P3 defects, one a text regression from 1.9.7, and no P0–P2 (KNOWN_ISSUES G1–G5);
  - the count restarts.
- **v1.9.8, "Review fixes (pass G) and CI hardening":** G1–G6 fixed.
  - Local results: unit 57/57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 37/37, deploy 10/10.
  - Under 2× CPU oversubscription: deploy 10/10, and the hardened browser suite 36/36 (run on the v1.9.7 build, before the pass G test was added).
  - CI green and Pages deploy succeeded on `0706f4d`.
- **Regression pass H** (v1.9.8):
  - the full suite on a fresh clone of `0706f4d` was green (unit 57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 37, deploy 10);
  - an independent full review of `src/` found five P3 defects, no P0–P2 and no regressions (KNOWN_ISSUES H1–H5);
  - the count restarts.
- **v1.9.9, "Review fixes (pass H)":** H1–H5 fixed.
  - Local results: unit 57/57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 38/38, deploy 10/10.
  - Pages deploy succeeded on `7b2770e`.
  - **CI failed once:** the fast-fall check, a timing problem in the 1.9.8 test change (I3).
- **Regression pass I** (v1.9.9):
  - the full suite on a fresh clone of `7b2770e` was green (unit 57, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 38, deploy 10);
  - an independent full review found one P2 edge case and one P3 label, with no P0/P1 and no regressions (KNOWN_ISSUES I1–I2);
  - the count restarts.
- **v1.9.10, "Review fixes (pass I)":** I1–I3 fixed.
  - Local results: unit 58/58, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 failures, browser 38/38, deploy 10/10.
  - The browser suite also passes 38/38 under 2× CPU load.
  - CI green and Pages deploy succeeded on `641a689`.
- **Regression pass J** (v1.9.10):
  - the full suite on a fresh clone of `641a689` was green (unit 58, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 38, deploy 10);
  - an independent full review found one P2 and three P3 defects, with no P0/P1 and no regressions (KNOWN_ISSUES J1–J4);
  - the count restarts.
- **Owner instruction received (mid-pass):** finish this task, then implement a tuned jump buffer (100 ms) and coyote time (50 ms) as a new roadmap task, then continue the roadmap.
- **v1.9.11, "Review fixes (pass J)":** J1–J4 fixed.
  - Local full suite: unit 58, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (10,005 segments, 1,000 jumps, 100 restarts), browser 39, deploy 10.
  - Pushed as `c4af5bc`; CI green, Pages deploy succeeded.
- **v1.9.12, "Jump forgiveness tuning" (owner request):**
  - Existing timers were tuned, with no second timer: `PHYS.JUMP_BUF` stays 0.1 s and `PHYS.COYOTE` goes 0.1 → 0.05 s.
  - Both run on the fixed 120 Hz simulation step, so they are frame-rate independent.
  - Input already sends one request per press (keyboard auto-repeat ignored, gamepad edge-triggered, touch per pointerdown).
  - New unit tests cover early, late, expired and mashed presses, coyote within and after 50 ms, coyote spent once, and no coyote after a takeoff.
  - Full suite: unit 61, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 hopping-bot jumps, 0 deaths), browser 39, deploy 10.
  - Committed on local `main` and backed up to a `wip/` branch. Not pushed to `main` (that would deploy); it ships with the next roadmap release after regression pass K.
- **Regression pass K** (v1.9.12):
  - the full suite on a fresh clone of `214dbd6` was green (unit 61, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 39, deploy 10);
  - an independent full review confirmed the jump buffer and coyote logic and found four P3 defects (KNOWN_ISSUES K1–K4);
  - the count restarts.
- **v1.9.13, "Review fixes (pass K)":** K1–K4 fixed. Released together with 1.9.12.
  - Local full suite: unit 62, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 40, deploy 10.
  - Pushed as `361a88c`; CI green, Pages deploy succeeded.
- **Regression pass L** (v1.9.13):
  - the fresh-clone suite of `361a88c` was green (unit 62, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 40, deploy 10);
  - the independent review confirmed the jump timers and found one P1 (sideways-hop gap-jump farming, an old exploit) and three P3 (one a 1.9.13 regression in `recover`) — KNOWN_ISSUES L1–L4;
  - the count restarts.
- **v1.9.14, "Review fixes (pass L)":** L1–L4 fixed; local results: unit 63, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 41, deploy 10.
  - Pushed as `a2e5663`; CI green, Pages deploy succeeded.
- **Regression pass M** (v1.9.14):
  - the fresh-clone suite of `a2e5663` was green (unit 63, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 41, deploy 10);
  - the independent review confirmed the jump timers and found two P2 scoring holes (coyote side hops, Zen roof catches) and one P3 (KNOWN_ISSUES M1–M3);
  - the count restarts.
- **v1.9.15, "Review fixes (pass M)":** M1–M3 fixed; local results: unit 63, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 42, deploy 10.
  - Pushed as `23c1424`; CI green, Pages deploy succeeded.
- **Regression pass N** (v1.9.15): the fresh-clone suite of `23c1424` was green (unit 63, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 42, deploy 10). The independent review confirmed the jump timers and the gap/recovery rules (0 false gap jumps in 5,088 adversarial landings) and found no P0–P2: one P3 fixed, one judgement call kept by design (KNOWN_ISSUES N1–N2). Because a defect was fixed, the count restarts.
- **v1.9.16, "Review fixes (pass N)":** N1 fixed; local results: unit 63, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 42, deploy 10.
  - Pushed as `03ce223`; CI green, Pages deploy succeeded.
- **Regression pass O** (v1.9.16):
  - the fresh-clone suite of `03ce223` was green (unit 63, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 42, deploy 10);
  - the independent review found one P2 (Reset progress also reset settings) and one P3 (slow ramp lips not counted as launches), KNOWN_ISSUES O1–O2;
  - the count restarts.
- **v1.9.17, "Review fixes (pass O)":** O1–O2 fixed; local results: unit 65, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 42, deploy 10.
  - Pushed as `a960382`; CI green, Pages deploy succeeded.
- **Regression pass P** (v1.9.17):
  - the fresh-clone suite of `a960382` was green (unit 65, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 42, deploy 10);
  - the independent review found one P1 (Zen endless fall loop on collapsing platforms) and two P3 (KNOWN_ISSUES P1–P3);
  - the count restarts.
- **v1.9.18, "Review fixes (pass P)":** P1–P3 fixed; local results: unit 66, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 43, deploy 10.
  - Pushed as `ea14578`; CI green, Pages deploy succeeded.
- **Regression pass Q** (v1.9.18):
  - the fresh-clone suite of `ea14578` was green (unit 66, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0, browser 43, deploy 10);
  - the independent review found no P0–P2; it confirmed the jump system with 14,305 random presses and found two display-only P3s in the Custom card (KNOWN_ISSUES Q1–Q2);
  - the count restarts.
- **Owner decision (Zen):** Zen counts toward lifetime time and distance and Zen achievements, and keeps separate records. The owner also asked to keep going without stopping for minor decisions, toward a meaningful v2.0.0.
- **v1.9.19, "Zen records policy and review fixes (pass Q)":** local results: unit 66, reach 84/0, tunnels 192/0 and 1,003 transitions, stress 0 (1,000 jumps, 0 deaths), browser 45, deploy 10.

- **Regression pass R** (v1.9.19):
  - the fresh-clone suite of `baef220` was green; CI and Pages for v1.9.19 succeeded;
  - the independent review confirmed the Zen policy against the real `Progress.finishRun` and re-checked the jump timers. It found no P0–P2 and two Zen P3s (KNOWN_ISSUES R1–R2);
  - the count restarts.
- **v1.10.0, "Replay & Performance":** replay suite, `COURSE_GEN`, `fmtNum`, Zen idle pause, pass R fixes. local: unit 68, replay 21 cases, 42 checks, 0 failures, reach 84/0, tunnels 192/0, stress 0, browser 46, deploy 10.

- **v1.10.0** pushed as `baf4766`; CI and Pages succeeded.
- **Regression pass S** (v1.10.0):
  - the fresh-clone suite of `baf4766` was green (unit 68, reach 84/0, tunnels 192/0, stress 0, replay 42, browser 46, deploy 10);
  - the independent review found no P0–P2: three P3 (KNOWN_ISSUES S1–S3), with a fmtNum fuzz of 200k+ inputs and replay mutation tests as evidence;
  - the count restarts.
- **v1.11.0, "Feel":** speed-based preview, optional vibration, pass S fixes. local: unit 68, replay 28 cases, 56 checks, 0 failures, reach 84/0, tunnels 192/0, stress 0, browser 48, deploy 10.

- **v1.11.0** pushed as `53614f1`; Pages deployed. CI result: CI and Pages succeeded.
- **Regression pass T** (v1.11.0):
  - the fresh-clone suite of `53614f1` was green (unit 68, reach 84/0, tunnels 192/0, stress 0, replay 56, browser 48, deploy 10);
  - the independent review (all of `src/` read) found no P0–P2 and four P3 (KNOWN_ISSUES T1–T4), reproduced with a Playwright probe;
  - the count restarts.
- **v1.12.0, "Weekly Challenge":** Weekly mode, two achievements, pass T fixes. local: unit 69, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 50, deploy 10.

- **v1.12.0** pushed as `8153eb2`; CI and Pages succeeded.
- **Regression pass U** (v1.12.0):
  - the fresh-clone suite of `8153eb2` was green (unit 69, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 50, deploy 10);
  - the independent review found no P0–P2 and five P3 (KNOWN_ISSUES U1–U5). It checked `isoWeekKey` against an ISO-8601 reference in 14 time zones from 1999 to 2040 with 0 mismatches;
  - the count restarts.
- **v1.12.1, "Review fixes (pass U)":** local: unit 70, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 51, deploy 10.

- **v1.12.1** pushed as `221465c`. Pages deployed; **CI failed** on one browser test (the jump-keys fast-fall flight timed out after 5 s on the runner). Locally and on the fresh clone the whole suite was green. It was a timing-sensitive test, not a game defect; it is made deterministic in 1.12.2.
- **Regression pass V** (v1.12.1):
  - the fresh-clone suite of `221465c` was green (unit 70, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 51, deploy 10);
  - the independent review, which read all of `src/` including all of `render.js` and `track.js`, found no P0–P2 and four P3 (KNOWN_ISSUES V1–V4). It also fuzzed 21 malformed saves and stress-tested course fairness at extreme Custom settings (0 deaths, 0 corridor problems);
  - the count restarts.
- **v1.12.2, "Review fixes (pass V)":** local: unit 70, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 52, deploy 10.

- **v1.12.2** pushed as `4e23ad2`. CI and Pages: Pages deployed; CI failed on the two jump-input browser tests (headless blur auto-pause; fixed in the tests in 1.12.3).
- **Regression pass W** (v1.12.2):
  - the fresh-clone suite of `4e23ad2` was green (unit 70, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 52, deploy 10);
  - the independent review found no P0–P2 and one P3 (W1). It verified the GPU-rebuild change with 62 checks and found no interval leaks (0 intervals left after 50 screen rebuilds);
  - the count restarts.
- **v1.12.3, "Review fixes (pass W)":** local: unit 70, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 52, deploy 10.

- **v1.12.3** pushed as `c9ed1e2`; CI and Pages succeeded (the jump-test flake fix holds on the runner).
- **Regression pass X** (v1.12.3):
  - the fresh-clone suite of `c9ed1e2` was green (unit 70, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 52, deploy 10);
  - the independent review found no P0–P2 and five P3 (KNOWN_ISSUES X1–X5);
  - the count restarts.
- **v1.12.4, "Review fixes (pass X)":** local: unit 71, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 53, deploy 10.
- **Trend:** the last P1 was found by pass P (on v1.9.17) and the last P2 by pass O (on v1.9.16). Since then, passes Q–X (eight independent reviews) have found nothing above P3. Every new reviewer finds a few P3s, so the strict rule "two consecutive passes with no findings at all" may never be met. Whether "clean" should mean "no P0–P2" for the v2.0.0 gate is a question for the owner; until they answer, the strict rule stays.

- **v1.12.4** pushed as `be1aa65`; CI and Pages succeeded.
- **Regression pass Y** (v1.12.4):
  - the fresh-clone suite of `be1aa65` was green (unit 71, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 53, deploy 10);
  - the independent review found no P0–P2 and three P3 (KNOWN_ISSUES Y1–Y3), one of them a 1.12.4 regression;
  - the count restarts.
- **v1.12.5, "Review fixes (pass Y)":** local: unit 71, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 54, deploy 10.
- **Trend:** passes Q–Y (nine independent reviews) have found nothing above P3. The owner question on what counts as a clean pass is still open; the strict rule stays.

- **v1.12.5** pushed as `3bdb6fd`; CI and Pages succeeded.
- **Regression pass Z** (v1.12.5):
  - a container restart stopped the first fresh-clone run; it was re-run on a new clone and was green (unit 71, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 54, deploy 10);
  - the independent review read the generator and physics in full and found **one P1** (Z1: moving obstacles drawn away from where they collide, since v0.9.0) and three P3 (Z2–Z4);
  - the count restarts.
- **v1.12.6, "Review fixes (pass Z)":** local: unit 71, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 55, deploy 10.
- **Trend correction:** pass Z found a P1 that eight earlier reviews missed, because they skimmed the generator and physics. "Nothing above P3 since pass P" was a coverage gap, not evidence of quality, so the case for relaxing the clean-pass rule is weaker. Future review briefs require reading track.js and physics.js in full, and a renderer-versus-physics consistency check.

- **v1.12.6** pushed as `6be6189`; CI and Pages succeeded.
- **Regression pass AA** (v1.12.6):
  - the fresh-clone suite of `6be6189` was green (unit 71, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 55, deploy 10);
  - the independent review, now required to check drawn-vs-collision geometry, generator fairness, clocks and run-state leakage, found **one P1** (AA1: spinner bars drawn mirrored) and two P3 (AA2, AA3);
  - it found no generator fairness problems (7 extreme Custom profiles × 15 seeds, 8 bot profiles × 12 seeds × 90 s), no other mixed clocks and no run-state leakage;
  - the count restarts.
- **v1.12.7, "Review fixes (pass AA)":** local: unit 72, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 56, deploy 10.
- **Note:** Z1 and AA1 were both drawn-versus-collision mismatches that no bot or corridor test could see. The new browser test compares the renderer's instance geometry directly with the collision maths, closing that test gap.

- **v1.12.7** pushed as `25a7c53`; CI and Pages succeeded.
- **Regression pass AB** (v1.12.7):
  - the fresh-clone suite of `25a7c53` was green (unit 72, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 56, deploy 10);
  - the independent review found no P0/P1, one P2 (AB1) and three P3 (AB2–AB4; AB4 accepted as cosmetic);
  - generator fairness probes (40 extreme Custom/Practice combinations, every segment alone × 16 profiles, ramp-lip jumps) found nothing;
  - the count restarts.
- **v1.12.8, "Review fixes (pass AB)":** local: unit 74, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 56, deploy 10.

- **v1.12.8** pushed as `b37c99a`; CI and Pages succeeded.
- **Regression pass AC** (v1.12.8):
  - the fresh-clone suite of `b37c99a` was green (unit 74, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 56, deploy 10);
  - the independent review found no P0–P2 and one P3 (AC1: double hurdles over a seam);
  - it re-verified the AB fixes and ran 64 extreme Custom/Practice bot profiles with 0 problems;
  - under the strict rule the count restarts.
- **v1.12.9, "Review fixes (pass AC)":** local: unit 75, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 56, deploy 10.

- **v1.12.9** pushed as `f07f369`; CI and Pages succeeded.
- **Regression pass AD** (v1.12.9):
  - the fresh-clone suite of `f07f369` was green (unit 75, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 56, deploy 10);
  - the independent review found no P0–P2, one P3 (AD1) and one test gap (AD2);
  - generator probes (slider extremes, Zen at 10/70, 150 random Custom configurations) found nothing;
  - under the strict rule the count restarts.
- **v1.12.10, "Review fixes (pass AD)":** local: unit 75, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 57, deploy 10.

- **v1.12.10** pushed as `6dbabec`; CI and Pages succeeded.
- **Regression pass AE** (v1.12.10):
  - the fresh-clone suite of `6dbabec` was green (unit 75, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 57, deploy 10);
  - the independent review found no P0–P2 and two P3 (AE1 Time Trial last frame, AE2 shake/zoom after restart);
  - generator probes (slider extremes, every segment alone × 4 profiles × 2 routes, 12 tunnel variants × 5 profiles × 2 routes) found nothing;
  - under the strict rule the count restarts.
- **v1.12.11, "Review fixes (pass AE)":** local: unit 75, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 58, deploy 10.

- **v1.12.11** pushed as `f272636`; CI and Pages succeeded.
- **Regression pass AF** (v1.12.11):
  - the fresh-clone suite of `f272636` was green (unit 75, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 58, deploy 10);
  - the independent review found no P0–P2 and three P3 (AF1–AF3);
  - generator probes (120 extreme Custom runs over 6 km, 624 Practice runs) found nothing;
  - under the strict rule the count restarts.
- **v1.12.12, "Review fixes (pass AF)":** local: unit 76, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 59, deploy 10.

- **v1.12.12** pushed as `940407a`; CI and Pages succeeded.
- **Regression pass AG** (v1.12.12):
  - the fresh-clone suite of `940407a` was green (unit 76, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 59, deploy 10);
  - the independent review found no P0–P2, no regressions from recent fixes, three P3 and one test gap (AG1–AG4);
  - generator probes (86 parameter sets × 3 seeds × 6 km statically, 458 lethal autopilot runs) found nothing;
  - under the strict rule the count restarts.
- **v1.12.13, "Review fixes (pass AG)":** local: unit 79, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 60, deploy 10.

- **v1.12.13** pushed as `b90f4d9`; CI and Pages succeeded.
- **Regression pass AH** (v1.12.13):
  - the fresh-clone suite of `b90f4d9` was green (unit 79, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 60, deploy 10);
  - the independent review found no P0–P2, no regressions, and three P3 (AH1–AH3), AH2 a side effect of my AG1 fix;
  - generator probes (96 slider-limit combinations + 6 Weekly twists × 2 seeds × 6 km; 39 segments alone × 6 profiles × 2 d0) found nothing;
  - under the strict rule the count restarts.
- **v1.12.14, "Review fixes (pass AH)":** local: unit 79, replay 28 cases, 56 checks, 0 failures, reach 156/0, tunnels 192/0, stress 0, browser 61, deploy 10.

- **v1.12.14** pushed as `b398e96`; CI and Pages succeeded.
- **Regression pass AI** (v1.12.14):
  - the fresh-clone suite of `b398e96` was green (unit 79, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 61, deploy 10);
  - the independent review found no P0–P2 and two P3 (AI1–AI2), AI1 a side effect of my AH1 fix;
  - generator probes (128 slider-limit corners × 4 km, 39 segments alone × 4 profiles, 6 Weekly twists and every ranked mode; 362 lethal runs) found nothing;
  - under the strict rule the count restarts.
- **v1.12.15, "Review fixes (pass AI)":** local: unit 79, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 62, deploy 10.

- **v1.12.15** pushed as `e60be22`; CI and Pages succeeded.
- **Regression pass AJ** (v1.12.15):
  - the fresh-clone suite of `e60be22` was green (unit 79, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 62, deploy 10);
  - the independent review found no P0–P2 and four P3 (AJ1–AJ4), AJ1 a side effect of my AI1 fix;
  - generator probes (466 lethal autopilot runs: Custom extremes, 39 segments alone, Weekly twists, ranked modes, 144 rooftop-route runs) found nothing;
  - under the strict rule the count restarts.
- **v1.12.16, "Review fixes (pass AJ)":** local: unit 79, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 63, deploy 10.

- **v1.12.16** pushed as `9d9d8c8`; CI and Pages succeeded.
- **Regression pass AK** (v1.12.16):
  - the fresh-clone suite of `9d9d8c8` was green (unit 79, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 63, deploy 10);
  - the independent review found no P0–P1, one P2 (AK2, unattended Custom runs farming statistics) and two P3 (AK1, AK3);
  - generator probes (about 1,312 lethal autopilot runs: every Custom slider at both limits, 39 segments × 3 profiles, Weekly twists, all configurations, rooftop routes) found nothing;
  - AK2 needed a design decision; I extended the Zen idle auto-pause to Custom (documented in CHANGELOG);
  - under the strict rule the count restarts.
- **v1.12.17, "Review fixes (pass AK)":** local: unit 79, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 64, deploy 10.

- **v1.12.17** pushed as `0de7862`; CI and Pages succeeded.
- **Regression pass AL** (v1.12.17):
  - the fresh-clone suite of `0de7862` was green (unit 79, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 64, deploy 10);
  - the independent review found no P0–P2 and four P3 (AL1–AL4), three of them edge cases of my 1.12.15–1.12.17 pause-camera and motion-blur fixes;
  - generator probes (1,620 lethal autopilot runs, including all 512 Custom slider-limit combinations) found nothing;
  - the paused-camera fixes kept producing follow-ups, so v1.12.18 simplifies the mechanism (shared FOV target; save from the first paused frame drawn) instead of adding another special case;
  - under the strict rule the count restarts.
- **v1.12.18, "Review fixes (pass AL)":** local: unit 79, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 65, deploy 10.

## Parallel session 2026-12-16 (owner's RESUME DEVELOPMENT)
- A second session resumed from v1.12.17 (`0de7862`) while the session above was releasing v1.12.18. Its push was rejected because `main` had moved on, so it applied its fixes on top of v1.12.18 rather than overwriting it.
- **Pass AL-b** (v1.12.17): the fresh-clone suite was green (unit 79, reach 156/0, tunnels 192/0 and 1,003 transitions, stress 0, replay 56, browser 64, deploy 10). The independent full review found no P0–P2 and five P3 (ALb1–ALb5), none overlapping AL1–AL4. Under the strict rule the count restarts.
- **v1.12.19, "Review fixes (pass AL-b)":** local, on top of v1.12.18: unit 79, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 66, deploy 10. The new checks were run against the v1.12.17 source and failed on all five defects.
- **Process note:** two sessions resumed development at the same time. Only one session should develop at a time; the push guard (`main` must fast-forward) caught it.

- **v1.12.18** pushed as `a2b1803`; CI and Pages succeeded.
- **Regression pass AM** (v1.12.18):
  - the fresh-clone suite of `a2b1803` was green (unit 79, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 65, deploy 10);
  - the independent review found no P0–P1, one P2 (AM1, idle invincible Practice earning XP) and two P3 (AM2, AM3);
  - generator probes (1,752 lethal autopilot runs) found no unavoidable death; AM2 is an avoidable No-Jump route;
  - under the strict rule the count restarts.
- **v1.12.19** (pass AL-b fixes) was pushed by a parallel session while pass AM ran; my push was rejected, so I kept that release, applied my changes on top (no force-push) and renumbered mine to 1.12.20.
- **v1.12.20, "Review fixes (pass AM)":** local: unit 80, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 67, deploy 10.

- **v1.12.20** pushed as `3e6bac0` on top of the parallel v1.12.19; CI and Pages succeeded.
- **Regression pass AN** (v1.12.20):
  - the fresh-clone suite of `3e6bac0` was green (unit 80, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 67, deploy 10);
  - the independent review found no P0–P1, one P2 (AN1, a regression from the parallel 1.12.19) and three P3 (AN2–AN4);
  - generator probes (1,214 lethal autopilot runs, No-Jump rooftop routes without jumping) found nothing;
  - AN4 needed a judgement call: generation is left unchanged so courses, seeds and ghosts stay stable, and the comment is corrected;
  - no further pushes from the parallel session were seen; the owner has been asked whether it should stop;
  - under the strict rule the count restarts.
- **v1.12.21, "Review fixes (pass AN)":** local: unit 80, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 68, deploy 10.

- **v1.12.21** pushed as `bbc2cc4`; CI and Pages succeeded.
- **Regression pass AO** (v1.12.21):
  - the fresh-clone suite of `bbc2cc4` was green (unit 80, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 68, deploy 10);
  - the independent review found no P0–P2 and four P3 (AO1–AO4), AO1–AO3 edge cases of my 1.12.21 fixes;
  - generator probes (650 ranked runs, 1,024 Custom-corner runs, 510 segment / tunnel runs, 1,534 checkpoint restores) found nothing;
  - no further pushes from the parallel session were seen;
  - under the strict rule the count restarts.
- **v1.12.22, "Review fixes (pass AO)":** local: unit 80, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 69, deploy 10.

- **v1.12.22** pushed as `dca70c9`; CI and Pages succeeded.
- **Regression pass AP** (v1.12.22):
  - the fresh-clone suite of `dca70c9` was green (unit 80, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 69, deploy 10);
  - the independent review found no P0–P2 and three P3 (AP1–AP3), and confirmed the 1.12.20–1.12.22 changes;
  - generator probes (about 3,200 lethal runs, all 89 No-Jump roof routes without jumping) found no unavoidable death;
  - no further pushes from the parallel session were seen;
  - under the strict rule the count restarts.
- **v1.12.23, "Review fixes (pass AP)":** local: unit 80, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 70, deploy 10.

- **v1.12.23** pushed as `7328d7d`; CI and Pages succeeded.
- **Regression pass AQ** (v1.12.23):
  - the fresh-clone suite of `7328d7d` was green (unit 80, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 70, deploy 10);
  - the independent review found no P0–P2 and two P3 (AQ1, a side effect of my AP1 fix; AQ2, developer tools);
  - generator probes (2,996 lethal runs) found nothing;
  - no further pushes from the parallel session were seen;
  - under the strict rule the count restarts.
- **v1.12.24, "Review fixes (pass AQ)":** local: unit 80, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 71, deploy 10.

- **v1.12.24** pushed as `3b9dc0c`; Pages succeeded. CI failed two timing-sensitive jump tests on the first attempt and passed 71/71 on one re-run (AR-CI).
- **Regression pass AR** (v1.12.24):
  - the fresh-clone suite of `3b9dc0c` was green (unit 80, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 71, deploy 10);
  - the independent review found no P0–P2 and three P3 (AR1–AR2 developer tools; AR3 cosmetic, left over from the AP1 render clock);
  - generator probes (5,580 lethal runs) found nothing;
  - under the strict rule the count restarts.
- **v1.12.25, "Review fixes (pass AR)":** local: unit 80, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 72, deploy 10.

- **v1.12.25** pushed as `cb2e6ad`; CI and Pages succeeded on the first attempt.
- **Regression pass AS** (v1.12.25):
  - the fresh-clone suite of `cb2e6ad` was green (unit 80, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 72, deploy 10);
  - the independent review found no P0–P2 and six P3 (AS1 generator, Practice/Custom only; AS2–AS5 developer tools; AS6 share count);
  - generator probes found no unavoidable death;
  - under the strict rule the count restarts.
- **Decision (AS1):** the fix changes generation only where the slowest jump cannot clear a 2-row gap; `COURSE_GEN` is not bumped because no ranked, Daily or Weekly course is affected (golden replays identical). A Custom course best set on such an extreme setting stays valid; the route is now easier, not harder.
- **v1.12.26, "Review fixes (pass AS)":** local: unit 81, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 73, deploy 10.

- **v1.12.26** pushed as `c6ef9e7`; CI and Pages succeeded on the first attempt.
- **Regression pass AT** (v1.12.26):
  - the fresh-clone suite of `c6ef9e7` was green (unit 81, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 73, deploy 10);
  - the independent review found no P0–P2 and one P3 (AT1, ghost clock);
  - generator probes (3,544 lethal runs; 7,408 chain-tunnel roof jumps, all landing) found nothing;
  - under the strict rule the count restarts.
- **v1.12.27, "Review fixes (pass AT)":** local: unit 81, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 74, deploy 10.

- **v1.12.27** pushed as `ab742ff`; Pages succeeded; **CI failed** four browser tests (AU-CI: the new ghost test drew every frame and took 138 s; a resize test slept a fixed 250 ms). Not a game defect; fixed in the tests in 1.12.28.
- **Regression pass AU** (v1.12.27):
  - the fresh-clone suite of `ab742ff` was green locally (unit 81, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 74, deploy 10);
  - the independent review found no P0–P2 and three P3 (AU1–AU3, frame clock vs physics clock);
  - generator probes (7,228 lethal runs) found nothing;
  - under the strict rule the count restarts.
- **Decision (AU2/AU3):** the run clock is now the physics clock (`run.time = st.t`), so time, distance, Time Trial end and ghost all read one clock. It lags the frame clock by under one 1/120 s step, which is not visible.
- **v1.12.28, "Review fixes (pass AU)":** local: unit 81, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 75, deploy 10.

- **v1.12.28** pushed as `fc44811`; CI (75/75) and Pages succeeded on the first attempt, so the AU-CI test fixes hold on the runner.
- **Regression pass AV** (v1.12.28):
  - the fresh-clone suite of `fc44811` was green (unit 81, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 75, deploy 10);
  - the independent review found no P0–P2 and two P3 (AV1 developer slow motion; AV2, a side effect of my AU change);
  - generator probes (4,112 lethal runs, every rooftop-route row ridden) found nothing;
  - under the strict rule the count restarts.
- **v1.12.29, "Review fixes (pass AV)":** local: unit 81, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 76, deploy 10.

- **v1.12.29** pushed as `f15718b`; CI (76/76) and Pages succeeded on the first attempt.
- **Regression pass AW** (v1.12.29):
  - the fresh-clone suite of `f15718b` was green (unit 81, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 76, deploy 10);
  - the independent review found no P0–P2 and four P3 (AW1–AW4) plus one note (Practice bonus across restores, accepted);
  - generator probes (6,182 lethal runs, every rooftop-route row ridden) found nothing;
  - under the strict rule the count restarts.
- **Process note:** a `//` comment inserted mid-line in `ui.js` commented out the rest of the line and broke the page (caught at once by the browser suite, never committed). Every edit is now followed by `node --check` on `src/`.
- **v1.12.30, "Review fixes (pass AW)":** local: unit 81, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 77, deploy 10.

- **v1.12.30** pushed as `e5376b1`; Pages succeeded. CI failed: first the browser install (apt 403 on the runner, GitHub-side), then on one re-run the AM resize test timed out (its wait compared against the window, not the game container). Unit tests passed both times; locally and on the fresh clone everything passed.
- **Regression pass AX** (v1.12.30):
  - the fresh-clone suite of `e5376b1` was green (unit 81, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 77, deploy 10);
  - the independent review found no P0–P2 and four P3 (AX1–AX4), plus test gaps and an unverifiable touch note;
  - generator probes (2,682 lethal runs + real Daily/Weekly seeds) found nothing;
  - under the strict rule the count restarts.
- **v1.12.31, "Review fixes (pass AX)":** local: unit 81, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 78, deploy 10.

- **v1.12.31** pushed as `ee13d89`; CI (78/78) and Pages succeeded on the first attempt.
- **Regression pass AY** (v1.12.31):
  - the fresh-clone suite of `ee13d89` was green (unit 81, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 78, deploy 10);
  - the independent review found no P0–P2 and five P3 (AY1–AY5; only AY2 in the 1.12.31 changes);
  - generator probes (3,304 lethal runs) found nothing;
  - under the strict rule the count restarts.
- **Trend:** passes AR–AY each found only P3s (no P0–P2 since pass AO). The findings have moved from the newest changes to older, smaller edge cases (display rounding, decorative geometry). The strict rule still requires zero findings.
- **AY5 visual check:** before/after screenshots of an open tunnel compared; the arches still read as a tunnel and no longer dip into the track.
- **v1.12.32, "Review fixes (pass AY)":** local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 79, deploy 10.

- **v1.12.32** pushed as `c870d71`; Pages succeeded. CI failed three browser tests (fast-fall ratio, resize wait, fullscreen sleep) that pass locally and on the fresh clone; none touches the 1.12.32 changes. Fixed in v1.12.33 (AZ-CI).
- **Regression pass AZ** (v1.12.32):
  - the fresh-clone suite of `c870d71` was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 79, deploy 10);
  - the independent review found no P0–P2 and three P3 (AZ1–AZ3; AZ1 and AZ2 complete AY5 and AY3);
  - generator probes (1,576 lethal runs; 1,139 tunnels ridden for rooftops) found nothing;
  - under the strict rule the count restarts.
- **v1.12.33, "Review fixes (pass AZ)":** local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 80, deploy 10.

- **v1.12.33** pushed as `0be8497`; Pages succeeded. CI failed only the new pass AZ browser test (the arch size was read before its row was drawn on the runner; the reason is likely but not reproduced locally). Fixed in v1.12.34 (BA-CI).
- **Regression pass BA** (v1.12.33):
  - the fresh-clone suite of `0be8497` was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 80, deploy 10);
  - the independent review found no P0–P2 and four P3 (BA1–BA4);
  - generator probes (906 bot runs, 1,560 reach runs, 2,400 tunnel combinations) found nothing;
  - under the strict rule the count restarts.
- **v1.12.34, "Review fixes (pass BA)":** local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 81, deploy 10.

- **v1.12.34** pushed as `1507472`; CI (81/81) and Pages succeeded on the first attempt, so the CI-only test failures of 1.12.32–1.12.33 are resolved.
- **Regression pass BB** (v1.12.34):
  - the fresh-clone suite of `1507472` was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 81, deploy 10);
  - the independent review found no P0–P2 and three P3 (BB1–BB3; BB1 completes BA1);
  - generator probes (1,296 bot runs, 288 tunnel combinations, 1,844 checkpoint restores) found nothing new;
  - under the strict rule the count restarts.
- **v1.12.35, "Review fixes (pass BB)":** local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 82, deploy 10.

- **v1.12.35** pushed as `e8498e7`; CI and Pages succeeded on the first attempt.
- **Owner request (touch controls):** drag to steer, swipe up to jump, swipe down to fast-fall, touch layout only. Built on branch `touch-drag` (`3e241df`) after the v1.12.35 checkpoint; not merged or published on its own.
  - Emulated touch tests in Chromium (Pixel 5 and iPhone 13 viewports, phone landscape), all mutation-checked.
  - No real phone and no Safari / WebKit engine available, so iPhone results are Chromium emulation; recorded as TD-real.
  - Branch CI failed one landing-timing check on a slow runner (TD-CI); fixed in 1.12.36.
  - Decision: the ▲ / ▼ buttons stay on touch devices as an alternative; the ◀ ▶ arrows only with *On-screen buttons: Always* (desktop layout unchanged).
- **Regression pass BC** (v1.12.35):
  - the fresh-clone suite of `e8498e7` was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 82, deploy 10);
  - the independent review found no P0–P2 and four P3 (BC1–BC4; BC1 completes the 1.12.35 comparison fix);
  - generator probes (2,536 bot runs) found nothing;
  - under the strict rule the count restarts.
- **v1.12.36, "Touch gestures and review fixes (pass BC)":** the touch branch merged with the BC fixes; local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 87, deploy 10.

- **v1.12.36** pushed as `a804604`; CI and Pages succeeded.
- **Regression pass BD** (v1.12.36):
  - the fresh-clone suite was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 87, deploy 10);
  - the independent review found one P1, two P2 and four P3, all in the new touch gestures (BD1–BD7), plus notes;
  - under the strict rule the count restarts.
  - Decision: reversal changed from a snap to an eased return through neutral (smoother, as the owner asked: "reverse direction smoothly").
- **v1.12.37, "Touch gesture fixes (pass BD)":** local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 88, deploy 10. Touch results remain emulated in Chromium; no real phone tested.

- **v1.12.37** pushed as `e8d0d0d`; Pages succeeded; CI failed in the three CDP touch-profile tests (swipe timing on the runner; test-only, TD-CI2, fixed in 1.12.38).
- **Regression pass BE** (v1.12.37):
  - the fresh-clone suite was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 88, deploy 10);
  - the independent review found one P1, one P2 and two P3, all in the touch takeover and swipe rules (BE1–BE4), plus two notes;
  - its generator probes (704 bot runs, 62 configurations) found nothing new;
  - under the strict rule the count restarts.
- **v1.12.39, "Touch takeover and return fixes (pass BE)"** (merged on top of the parallel session's v1.12.38): local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 89, deploy 10. Touch results remain emulated in Chromium; no real phone tested.
- **Parallel push:** the other session's v1.12.38 (`4744b72`, BD-b1/BD-b2 and the recorded owner decisions) reached `main` first; this session merged it and released its pass BE fixes as v1.12.39. The owner decisions recorded there (clean pass = no P0–P2; an online Daily leaderboard with optional accounts and a hosted verifier for v2.0.0) did not reach this session directly, so this session asked the owner to confirm them; **the owner confirmed both on 2026-12-16** ("Yes, confirm both decisions and continue"). From pass BG on, a pass is clean when it finds no P0–P2 defects (P3 findings are still fixed); leaderboard phase 1 has started.
- **v1.12.39 CI** failed twice (run and re-run) in the pause-screen resize test and, as a knock-on effect, the fullscreen test (TD-CI3); the touch tests passed. Pages succeeded. A test-only fix followed (no game change, version unchanged).

- **v1.12.39 CI** green after the test-only fix (`7f04ee2`); Pages succeeded.
- **Regression pass BF** (v1.12.39):
  - the fresh-clone suite was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 89, deploy 10);
  - the independent review found two P2 and two P3 in the touch gestures (BF1–BF4); its generator probes (192 bot runs, all modes and Custom / Practice extremes) found nothing;
  - the count restarts under either clean-pass rule (P2 found).
  - Decision: the touch rules were redesigned to depend on finger positions instead of event timing, since each timing-based fix had left a gap.
- **v1.12.40, "Timing-independent touch gestures (pass BF)":** local: unit 82, replay 56, reach 156/0, tunnels 192/0, stress 0, browser 89, deploy 10. Touch results remain emulated in Chromium; no real phone tested.

- **Regression pass BG** (v1.12.40):
  - the fresh-clone suite was green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, browser 89, deploy 10); CI and Pages for v1.12.40 green;
  - the independent review found one P1 and two P3 in the touch gestures (BG1–BG3); generator probes (192 corridor-bot runs, 88 rooftop runs, random-hop runs) found only the documented G8 case;
  - the count stays at 0 (P1 found). Fixed in v1.12.41 with the leaderboard groundwork rather than shipping a release with a known P1.
- **Leaderboard phases 1–2** (owner confirmed the leaderboard requirement): scoring moved into `RunSim` (autopilot runs in six modes score identically before and after), Daily runs record their inputs, and `server/verify.js` re-simulates them. Verified end to end: a Daily run played in the page through `Main.update` verifies in Node to the same score and statistics.
- **v1.12.41, "Leaderboard groundwork and swipe-return fix (pass BG)":** local: unit 82, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 90, deploy 10.

- **v1.12.41 CI** and Pages green.
- **Leaderboard phase 3** (client online layer, off unless configured; `server/mock.js`; 33 Node + 1 browser test) is parked on branch `wip/leaderboard-phase3`, unreleased, because the owner's absolute-touch request came first.
- **Regression pass BH** (v1.12.41): fresh-clone suite green (unit 82, reach 156/0, tunnels 192/0, stress 0, replay 56, score 57, verify 29, browser 90, deploy 10); the review found no P0/P1, one P2 (BH1, touch) and one P3 (BH2), and confirmed RunSim equivalent to the old code (132 runs, all modes) and Daily recordings faithful. The count stays at 0 (P2).
- **Owner request: absolute touch steering.** Inspected the relative drag steering, the camera (it follows the sphere sideways, so a live screen-to-track mapping would run away from a held finger) and the physics. Design: the finger maps onto the track through the follow camera's settled, centred pose at the sphere's depth; a per-step controller steers there through the normal physics; targets stay on the track. Swipes kept.
- **v1.12.42, "Absolute touch steering (owner request; pass BH)":** local: unit 82, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 91, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **v1.12.42 CI** and Pages green.
- **Regression pass BI** (v1.12.42): fresh-clone suite green; the review found BI1 (P1: the sphere was not drawn under the finger, because the camera follows it sideways), BI2 (P2: edge holds could roll off at narrowings), BI3 and BI4 (P3). The count stays at 0.
- **v1.12.43, "The sphere under the finger (pass BI)":** local: unit 83, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 92, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **Regression pass BJ** (v1.12.43): fresh-clone suite green (unit 83, replay 56, score 57, verify 29, browser 92, deploy 10), v1.12.43 Pages green but **CI failed** (on the slower runner: the new touch mapping test ran past the 150 s per-test limit, the iPhone swipe-down check caught the sphere in the air between its "grounded" wait and the swipe, and the soak covered 1336 m against a 1500 m bar; no game defect, all three fixed in the tests in 1.12.44); the review found no P0/P1, one P2 (BJ1, Mirror World touch) and two P3s. The count stays at 0.
- **Leaderboard phase 3** merged with main on its branch (CI run on the branch); phase 4 (SQL migration, Edge Functions, packaged verifier, tests against PostgreSQL 16 and Deno) is in progress on that branch.
- **v1.12.44, "Mirror World touch steering and camera fixes (pass BJ)":** local: unit 83, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 94, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **v1.12.44:** Pages deployed; **CI failed** (two mapping tests ran past the 150 s per-test limit on the runner; no game defect; fixed in the tests in 1.12.45).
- **Regression pass BK** (v1.12.44): fresh-clone suite green (unit 83, replay 56, score 57, verify 29, browser 94, deploy 10); the review found one P1 (BK1, edge holds at full speed) and two P3s. The count stays at 0.
- **Leaderboard phase 4** committed on branch `wip/leaderboard-phase3` (SQL migration tested on PostgreSQL 16: 17 checks; Edge Functions type-checked and the packaged verifier run under Deno 2.9: same scores as Node; handler tests; owner steps in `server/supabase/README.md`). Unreleased.
- **v1.12.45, "Touch edge holds at full speed, results-screen taps, Zen idle (pass BK)":** local: unit 83, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 95, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **v1.12.45:** CI and Pages green (the CI test fixes work on the runner).
- **Regression pass BL** (v1.12.45): fresh-clone suite green (unit 83, replay 56, score 57, verify 29; browser and deploy still running when 1.12.46 was released); the review found one P2 (BL1, a regression from the BK1 fix, low gravity only) and no P0/P1. The count stays at 0.
- **v1.12.46, "Touch edge holds at low gravity (pass BL)":** local: unit 83, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 95, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **v1.12.46:** CI success, Pages deploy success.
- **Regression pass BM** (v1.12.46): fresh-clone suite all passed; the review found one P2 (BM1, touch steering under a rising tunnel ramp) and two P3s, no P0/P1. The count stays at 0.
- **Owner report from a physical iPhone:** main menu clipped and overlapping cards. Prioritised over BM1.
- **v1.12.47, "Mobile layout: iPhone menus, safe areas, touch-only labels":** local: unit 83, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 95, layout 384 passed, deploy 10. Screenshots of every screen at every size were inspected. Browser emulation only (Chromium, emulated touch and safe areas); not re-checked on a physical iPhone.

- **v1.12.47:** CI success (layout test without safe-area insets on CI's pinned Chromium, with them locally), Pages deploy success.
- **v1.12.48, "Touch steering beside tunnel ramps, smoother large moves (pass BM)":** local: unit 83, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, browser 96, layout 384 passed, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **v1.12.48:** CI and Pages deploy success. Regression pass BN on it: fresh-clone suite all passed; the review found two P2s (BN1 raised lanes, BN2 low-sensitivity response) and three P3s, so it is not clean (count 0).
- **v1.12.49, "Touch steering beside raised lanes, low-sensitivity response, touch wording (pass BN)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 4, browser 96, layout 429, deploy 10. Touch results are emulated in Chromium; no real phone tested.

- **v1.12.49:** CI and Pages deploy success. Regression pass BO on it: fresh-clone suite all passed; the review found three P2s (BO1 elevated lanes at speed, BO2 air steering, BO3 phone HUD overlap) and two P3s, so it is not clean (count 0).
- **v1.12.50, "Phone HUD layout, touch steering at speed and in the air (pass BO)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 5, browser 96, layout 550, deploy 10. Touch and phone results are emulated in Chromium; no real phone tested.

- **v1.12.50:** Pages deploy success; CI failed one layout check (the menu scrolled 12 px sideways at 320 px with 150 % text under CI's fonts), fixed in v1.12.51.
- **v1.12.51, "Mobile controls: touch only, no on-screen buttons" (owner request):** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 5, browser 96, layout 550, deploy 10. Emulated phones only; no real device tested.

- **v1.12.51 CI:** failed on one flaky browser check (steer-and-jump under the CI runner's slow frames, two phone profiles); the check was reworked in v1.12.52; deploy succeeded.
- **Pass BP (on v1.12.51):** fresh-clone suite: everything passed except one browser check (the steer-and-jump check, timing-sensitive; fixed in the test). Review: no P0/P1; BP1 (P2, two-thumb jump pulls the sphere) and BP2 (P2 risk, back gestures) plus five P3s. **Not clean; clean-pass count stays 0.**
- **v1.12.52, "Two-thumb jumps, back gesture, countdown layout (pass BP)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, browser 96, layout 595, deploy 10. Emulated phones only; no real device tested.

- **v1.12.52 CI:** failed: the new two-thumb check never jumped on the CI runner (its frame-spaced stroke outran SWIPE_T on slow frames; one profile on main, three on the leaderboard branch); re-timed in v1.12.53; deploy succeeded.
- **Pass BQ (on v1.12.52):** fresh-clone suite all green (unit 84, touchsim 6, browser 96, layout 595, deploy 10). Review: no P0/P1; BQ1 (P2, the back guard is used up on the pause screen) plus six P3s. **Not clean; clean-pass count stays 0.**
- **v1.12.53, "Back gesture, multi-finger steering, notifications (pass BQ)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, browser 96, layout 625, deploy 10. Emulated phones only; no real device tested.

- **v1.12.53 CI:** success (main and the leaderboard branch); Deploy success.
- **Pass BR (on v1.12.53):** fresh-clone suite: all green except one layout check (countdown-daily 390×844: a new countdown digit zooming in over the hint, timing); holding the countdown in the checks then showed real landscape countdown overlaps at large HUD scales, fixed in v1.12.54. Review: no P0/P1; BR1 (P2, a back during the crash animation loses the run, a v1.12.53 regression) plus six P3s. **Not clean; clean-pass count stays 0.**
- **v1.12.54, "Back during a crash, notifications in phone panels (pass BR)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, browser 96, layout 625, deploy 10. Emulated phones only; no real device tested.

- **v1.12.54 CI:** success on main (Deploy success); the leaderboard-branch merge failed one browser check, the BR2 reload-timing flake fixed in this release.
- **Pass BS (on v1.12.54):** fresh-clone suite: all green except one browser check (the BR2 reload check waited a fixed 500 ms for a history traversal; made condition-based). Review: no P0/P1; BS1 (P2, notifications push Retry below the fold in landscape, a v1.12.54 regression) plus three P3s. **Not clean; clean-pass count stays 0.**
- **v1.12.55, "Retry above the fold, notifications on the phone menu (pass BS)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, browser 96, layout 640, deploy 10. Emulated phones only; no real device tested.

- **v1.12.55 CI:** success on main (Deploy success); the leaderboard-branch merge failed one layout check (a wide pop-up touching the speedometer, fixed in this release as BT7).
- **Pass BT (on v1.12.55):** fresh-clone suite: all passed. Review: no P0/P1; BT1 (P2, phone menu notifications below the fold and lost on a re-show, a v1.12.55 regression) plus three P3s and one unconfirmed P3. **Not clean; clean-pass count stays 0.**
- **v1.12.56, "Phone menu notifications under Play, second-thumb steering after a jump (pass BT)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 6, browser 96, layout 670, deploy 10. Emulated phones only; no real device tested.

- **v1.12.56 CI:** success on main (Deploy success); the leaderboard-branch merge failed one layout check (Retry below the fold at 568×320 with the online results section; to be fixed on that branch before v1.13.0).
- **Pass BU (on v1.12.56): CLEAN.** Fresh-clone suite: all passed (unit 84, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 6, replay 56, score 57, verify 29, browser 96, layout 670, deploy 10). Review: no P0–P2; four P3s (BU1–BU3 fixed, BU4 design). **Clean-pass count: 1 of 2** (the leaderboard code, still on its branch, was not covered: see AUTONOMOUS_DEVELOPMENT.md).
- **v1.12.57, "Two-thumb hand-back, pop-up placement, results notifications (pass BU, clean)":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 10, browser 96, layout 700, deploy 10. Emulated phones only; no real device tested.

- **v1.12.57 CI:** failed one browser check (the fast-fall jump on the keyboard made no jump: hops 4, grounded; Deploy success). Not reproduced locally; most likely a headless focus change pausing the run as the key arrived. The check now resumes before pressing and presses once more if no jump was made (a regression where jumps never fire still fails; an occasional lost press would be hidden, so this stays listed under test notes).
- **v1.12.58, "Results fit short landscape phones with large text":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 10, browser 96, layout 715, deploy 10. Emulated phones only; no real device tested.

- **v1.12.58 CI:** failed one layout check (a pop-up touching the combo counter at 320×568 with a large HUD; fixed in v1.12.59); Deploy success.
- **v1.12.59, "Long pop-ups wrap; pop-ups avoid the combo counter":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 10, browser 96, layout 730, deploy 10. Emulated phones only; no real device tested.

- **v1.12.59 CI:** Deploy success; CI still running when v1.13.0 was committed (see the next entry).
- **v1.13.0, "Online Daily leaderboard, built in and off until set up":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 10, online 33, supabase 26 (24 without Deno), supabase-sql 17, browser 97, layout 732, deploy 10. Emulated phones only; no real device tested.

## Paused 2026-12-15 (owner's instruction)
- The owner asked to pause all development. The background A/B benchmark was stopped before it produced a result, and no further tasks were started.
- The v1.4.0 "Biomes" work was committed locally as a WIP checkpoint. It is not pushed: pushing to `main` deploys to production, and the release docs and the benchmark are unfinished.
- **Verified on the WIP code:** unit 47/47, reach 60/0, tunnels 192/0, stress 0 failures, browser 29/29, deploy 10/10.
- **Remaining:** A/B benchmark, release docs, push and CI/Pages verification. The exact next steps are under *Checkpoint* in AUTONOMOUS_DEVELOPMENT.md.
- **v1.3.0 CI and deploy:** green on `133f43b`.

## Session resumed 2026-12-15 (after the owner's computer shut down)
- **Recovery:** the cloud session and repository were intact. Local and remote `main` were both at `be11bf8` with a clean working tree. CI and the GitHub Pages deployment were green on `be11bf8` (Actions and deployments API). No work was lost or interrupted mid-commit.
- **v1.3.0, "Director":** a generation director, 14 new segment types (39 types, 50 variations), shard trails and arcs, a grouped segment picker and `tests/stress.js`. Measurements are in CHANGELOG.md and QUALITY_METRICS.md.
- **Local verification (v1.3.0 sources):**
  - unit 46/46;
  - reach: 60 runs, 0 deaths;
  - tunnels 192/0;
  - stress: 10,004 segments, 1,000 jumps, 1,003 tunnel transitions and 100 restarts, 0 failures;
  - browser 29/29;
  - deploy 10/10.
- **CI and deploy:** recorded below once checked.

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
- **CI-only jump check failure solved (v1.12.57–v1.12.59):** test fault. The check set `manualJump` off and on in the saved settings without `Main.applySettings()`; a slow runner's auto-quality step (`main.js` ~456) applied the 'off' value to the run in between, so the run could not jump again. Reproduced locally with a forced `applySettings()` (same message `["playing",true,0,4]`); the check now applies each change. Shipped with v1.13.0.
- **v1.13.0 pushed** (`156e022`, with the jump-check test fix): CI and Deploy succeeded (the jump-check fix holds).
- **Pass BV (on v1.13.0): not clean.** Fresh-clone suite: everything passed (run-all, supabase-sql 17, Deno 26). Review: P2 BV1 (`?online=local` honoured in production), latent P2 BV2 (a second tab erased the sign-in), P3 BV3–BV11. All fixed in v1.13.1 except where noted in KNOWN_ISSUES.
- **v1.13.1, "Pass BV fixes: online test switch local-only, sign-in kept across tabs":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 10, online 33, online client 22, supabase 24 (26 with Deno), supabase-sql 23, browser 98, layout 732, deploy 10. Emulated phones only; no real device tested.
- **v1.13.1 pushed** (`183746c`): CI and Deploy succeeded.
- **Pass BW (on v1.13.1): no P0–P2, but not counted as clean.** Fresh-clone suite: everything passed (run-all, supabase-sql 23, Deno 26). Review: nine P3 (F1–F9, all online and latent, or docs). The reviewer read the online code, the server and the touch/recording paths in full, but `render.js`, `ui.js`, `track.js`, `physics.js`, `studio.js` and `style.css` only where its checks led: short of "reads all of `src/`". The next pass splits the reading between two reviewers.
- **v1.13.2, "Pass BW fixes: sign-in link marker, one sending tab, rate limit under load":** local: unit 84, replay 56, score 57, verify 29, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 10, online 33, online client 34, supabase 24 (26 with Deno), supabase-sql 24, browser 98, layout 732, deploy 10. Emulated phones only; no real device tested.
- **v1.13.2 pushed** (`c3f128b`): CI and Deploy succeeded.
- **Pass BX (on v1.13.2): not clean.** Fresh-clone suite: everything passed (run-all, supabase-sql 24, Deno 26). Two reviewers, every assigned file read in full (coverage tables in their reports): the game core found one P3 (BX a-1); the interface/online half found one latent P2 (BX b-1, a request loop between two tabs) and P3s b-2…b-8. No P2 in the game as shipped. All fixed in v1.13.3 except the documented limits.
- **v1.13.3, "Pass BX fixes: no request loop between tabs, phone board, touch id reuse":** local: unit 84, replay 56, score 57, verify 30, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 11, online 35, online client 37, supabase 24 (26 with Deno), supabase-sql 28, browser 99, layout 732, deploy 10. Emulated phones only; no real device tested.
- **Refinement directive (owner, 2026-12-17)** with a written review of the owner's iPhone play. Baseline recorded (PRODUCT_BACKLOG.md), findings mapped to the code, backlog with acceptance criteria and a checkpoint record.
- **v1.14.0, "Depth & Feedback: lighting depth, readable hazards, pickup chains, speed streaks, earlier sectors, iPhone home screen":** local fresh clone: unit 86, replay 56, score 57, verify 30, reach 156/0, tunnels 192/0, stress 0, touchsim 6, fingers 11, online 35, onlineclient 40, supabase 26 (Deno 26), supabase-sql 28, browser 102, layout 732, deploy 12. abbench B/A 1.089 / 1.040 / 1.040. Emulated phones only; no real device tested.
- **Pass BY (on the v1.14.0 candidate): not clean.** Two reviewers, every assigned file read in full. Game core: one P2 (the first diamond lift lowered contrast on light themes) and four P3s. UI/online: one latent online P2 (no retry after a failed send's wait) and P3s. All fixed in v1.14.0 except two UI P3s, listed in KNOWN_ISSUES for the next patch (studio touch targets; local Daily board labels). Final fresh-clone suite on ebafa88: all passed.
- **Pass BZ (on 31fe4fa): not clean** (latent online P2: the retry timer looped on another account's run). **Pass CA (on 453e51a): not clean** (P2: the diamond substitute colour read worse against the track on 5 presets; latent online P3s). All fixed in v1.14.1: two-tone diamonds measured on screen, online account/refresh fixes, layout test made to cover studio swatches.
- **v1.14.1** (de0f6aa) local fresh clone: unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 35, onlineclient 49, supabase 26, supabase-sql 28, browser 104, layout 732, deploy 12 — all passed. Emulated phones only; no real device tested. Next: pass CB; B2 mid-ground towers prototyped (tests written, not shipped).
- **Pass CB (on 1da4dda): not clean** (latent online P2: a run waiting after a reload was never sent; tower P3s: vanishing in view, far track hidden on curves). Fixed in the v1.15.0 candidate 86b4977; its fresh-clone suite: unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 35, onlineclient 56, supabase 26 (Deno), supabase-sql 28, browser 107, layout 732, deploy 12 — all passed.
- **Pass CC (on 86b4977): not clean.** UI/online reviewer: latent online P2 (sign-out with an expired token kept the tab signed in), a visible P3 (stray "null" in Settings → Data), latent P3s and P4s. Game-core reviewer: no P0–P2; two tower pop-in P3s, reproduced. All fixed in 324bc74 (10 online client cases, a layout text check and a browser pop-in test, each failing on 86b4977). Pass CD runs on 324bc74.
- **Fresh-clone suite on 324bc74: not green** (browser 105/108). Three failures: a share-card change of mine broke the pass BM test (`run.day` does exist: reverted); the tower course test compared different row counts once more track existed at the start (test fixed: both generate 300 rows); the audio mute test read the gain 300 ms after the long tower tests (now waits for the glide). Everything else passed (unit 85, onlineclient 66, supabase 26 with Deno, supabase-sql 28, layout 732, deploy 12).
- **Pass CD (on 324bc74): no P0–P2 from either reviewer, but not counted as clean** (the suite on that commit was red). Game core: tower pop-in on an Automatic quality climb (P3), tower window short of Custom's 320 m draw distance (P4). UI/online: latent online P3s (another account's result blocked a run; outages gave runs up) and P4s (studio no-op taps, sign-out from a stale tab copy). Fixed in the next commit with tests that fail on the old code. Next: pass CE.
- **Pass CE (on 6988cc8): CLEAN — the first clean pass on the leaderboard-era code.** Fresh-clone suite on 6988cc8 (rerun after a container restart cut the first run): unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 35, onlineclient 72, supabase 26 (Deno), supabase-sql 28, browser 109, layout 732, deploy 12 — all passed. Reviewers: game core no P0–P3 (two P4: a hidden tower came back at full strength; the window check ran in one frame); UI/online no P0–P2 (P3: the Studio picker kept the old colour after Undo/Redo/Load; latent online P3: an answer for one account could land in another's results after a switch mid-request; P4s). All fixed with tests that fail on 6988cc8. Next: the full suite on the fixes, release v1.15.0, pass CF (the second clean pass needed).
- **Checkpoint:** the v1.15.0 commits were pushed to the branch `wip/v1.15.0` after the container restart (CI only, no deploy).
- **Fresh-clone suite on 81e144d (pass CE fixes):** all passed except one browser test (108/109 + layout 732, deploy 12): the iPhone touch test's swipe-lock wait was timed from before the swipe while the pass CF reviewers loaded the machine. Fixed in the test (see CHANGELOG); the touch code did not change.
- **Pass CF, reviewer B (UI/online): no P0–P2.** One visible P3 (a regression of my CE studio fix: hue keys on grey), latent online P3s and P4s, all fixed with tests that fail on 81e144d.
- **Fresh-clone suite on ede48de (pass CF reviewer B fixes):** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 35, onlineclient 77, supabase 26 (Deno), supabase-sql 28, browser 111, layout 732, deploy 12 — all passed.
- **Pass CF, reviewer A (game core): no P0–P3.** Two tower P4s: a fade-in finished during a pause and popped on resume (fixed, browser test fails on ede48de: 68 %); the studio orbit camera saw towers vanish behind the drawn track (partly fixed: a 40 m fade; documented in KNOWN_ISSUES). Fixes in 5644c02.
- **Pass CF verdict: no P0–P2 from either reviewer, but not counted as clean.** Its fresh-clone suite on 81e144d had one failing browser test (a test-timing bug, fixed in the test; the touch code did not change). By the same rule as pass CD, a red suite means the pass does not count. It also restarts nothing (no P0–P2). The second clean pass needed for v2.0.0 is pass CG on the released v1.15.0 commit.
- **Fresh-clone suite on 5644c02 (v1.15.0 release candidate):** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 35, onlineclient 77, supabase 26 (Deno), supabase-sql 28, browser 111, layout 732, deploy 12 — all passed. Released as v1.15.0.
- **v1.15.0 released** (764d7b4): CI and Pages deploy succeeded.
- **Pass CG (on 764d7b4): not clean.** Game core (reviewer A, all 11 files read in full): no P0–P3; two P4s (towers faded in 30 m away on an instant start; ambient motes vanished for 4–5 frames at each origin rebase), both reproduced. UI/online (reviewer B, every file read in full except the generated `game.mjs`, which was regenerated byte-identical): one latent P2 (nothing kept the auto-deployed page and the hand-deployed Edge Functions on the same game logic; mismatched runs were deleted), latent P3 (a day's board could mix two course versions), two studio P3s (stale picker colour after a theme switch; a re-sorted gradient stop), P4s. All fixed in 1.15.1 with tests that fail on 764d7b4. The clean-pass count restarts: v2.0.0 needs two consecutive clean passes from pass CH on.
- **v1.15.0 CI:** Pages deploy succeeded, but the CI run was cancelled at its 45-minute job limit during the browser tests (no failure reported; the same commit's fresh-clone suite was green). CI run times had grown from about 25 to 43 minutes. Fixed in 1.15.1: CI runs logic, browser and layout/deploy tests as three parallel jobs (no test removed or changed).
- **Fresh-clone suite on 57f7bec (v1.15.1 candidate):** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 38, onlineclient 83, supabase 26 (Deno), supabase-sql 29, browser 114, layout 732, deploy 12 — all passed.
- **v1.15.1 released** (72febc0): Pages deploy succeeded; CI (now three jobs): logic and layout passed; the browser job failed with 4 timeouts (110 passed): the long tower tests ran past the 150 s per-test limit on the slower runner and the next ones timed out behind them (no assertion failed). Fixed in 1.15.2 by a 600 s limit for those tests.
- **Pass CH (on 72febc0): no P0–P2 from either reviewer.** Game core (all 16 files read in full, including build tools and workflows): P3 regression in my 1.15.1 mote fix (motes gone then popping after a camera jump), P4s (streak ribbons under 1 device px at low pixel ratios; the run recorder outside the hashed logic). UI/online (every file read in full; game.mjs regenerated identical): P3s (an older version's waiting run could cost a new run; Add stop retargeted the picker; undo of a sphere edit made an "(edited)" theme), a P3 doc gap (redeploy rule missed server-only changes), P4s. All fixed in 1.15.2 with tests that fail on 1.15.1. Pass CH counts as clean by the rule used since pass BX (fresh-clone suite green, no P0–P2): the suite ran on 57f7bec, which has the same code as 72febc0 (72febc0 adds only docs and the CI split). Caveat stated plainly: 72febc0's own CI browser job was red from test timeouts on the slower runner, fixed in 1.15.2. Next: pass CI on 1.15.2; if it is clean too, v2.0.0.

- **Fresh-clone suite on 2b3f611 (pass CH fixes):** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 85, supabase 26 (Deno), supabase-sql 29, browser 116, layout 732, deploy 12 — all passed.
- **Pass CJ (on 42c5ae4, the 1.15.2 candidate): no P0–P2 from either reviewer** — the second consecutive clean pass after CH. Game core: P3 (moving-platform chevrons pointed against the motion; confirmed with a top-down measurement, which now guards it). UI/online: P3s (account deletion could sign out an account another tab signed in meanwhile; a lower new-version run replaced a better older-version run; Undo could leave the picker on a removed stop), P4s (a refused older run overwrote another run's result; stop removal moved the picker needlessly; the sphere-stop picker outlived the gradient pattern), owner-doc fixes. All fixed in 8b89fa2, each with a test that fails without its fix.
- **v2.0.0 is not released yet, deliberately:** the two-clean-pass condition is now met (CH, CJ), but ROADMAP.md defines 2.0.0 as including the verified cross-device leaderboard, which needs the owner's free-tier Supabase setup (owner steps in server/supabase/README.md). Releasing 2.0.0 without it would inflate the version. 1.15.2 ships the fixes; 2.0.0 waits for the owner's leaderboard verification (or the owner's decision to define 2.0.0 without it).
- **CI on 42c5ae4 (pass CJ candidate, wip branch):** logic and layout passed; browser failed with one timeout (the warning-diamond pixel test ran past 150 s on the runner; 115 passed, no assertion failed) and the job took 55 of its 60 minutes. Caveat recorded for both passes: CH's and CJ's candidates each had a CI browser job lost to runner time limits, while their fresh-clone suites here were green. Fixed by running the browser suite as two CI shards with the 600 s limit on every heavy test.
- **Fresh-clone suite on 8b89fa2 (pass CJ fixes):** all node suites passed (unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 88, supabase 26, supabase-sql 29); browser 116 passed, 1 failed: the high-density streak test (ratio 0.71), which drew different random streaks per pixel ratio. Made deterministic in 38f0ac5 (two runs: 0.94, 0.97; limits unchanged); the fresh-clone suite is re-run on that commit.
- **Fresh-clone suite on 372dec5:** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 88, supabase 26 (Deno), supabase-sql 29, browser 117, layout 732, deploy 12 — all passed. CI on 372dec5: both browser shards passed (about 20 min each); layout failed once ("studio palette empty": an 80 ms wait), fixed in 7c1f66b by waiting up to 5 s.
- **CI on 7c1f66b:** logic, browser (heavy), browser (rest) and layout all passed. **v1.15.2 released** from it with these docs.
- **v1.15.2 released** (a5b98eb). **Pass CK (on a5b98eb): not clean.** Game core (reviewer A, all 21 files in scope read in full, including tools and workflows): no P0–P2; P3 (the heavy CI shard skipped the console-error check), P4s (far edge pop-in, applyGfx gradient, shots.js autoPause, diamond-test state leak, nits). UI/online (reviewer B, every file read in full; game.mjs byte-identical to a fresh build): two latent P2s (a token refresh racing another tab's sign-in sent runs as the wrong account; deletion before the account was known could delete another tab's account), P3s (queue overwrite by a stale tab; email-link sign-in impossible in the iOS Home Screen app and cross-site embeds; studio picker after Reset everything / Load a code), P4s. All P2/P3 fixed with tests that fail on 1.15.2 (new `tests/onlinerace.js`); P4s fixed or listed in KNOWN_ISSUES. The clean-pass count restarts: v1.15.3, then pass CL.
- **Fresh-clone suite on 09d4a1f:** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 88, onlinerace 7, supabase 26 (Deno), supabase-sql 29, browser 119, layout 732, deploy 12 — all passed; its CI passed all four jobs. v1.15.2's CI on main passed; the same commit's run on the wip branch failed the streak density test (0.79), made deterministic in 9be1eff (one frozen streak set at every pixel ratio). CI on 9be1eff: all four jobs passed. **v1.15.3 released** from it.
- **v1.15.3 CI and deploy:** CI on main and on the wip branch passed; Pages deploy succeeded.
- **Pass CL (on 1d92d71, v1.15.3): not clean.** Game core (reviewer A): no P0–P2; P3 (a swipe fast fall carried into the next flight when the sphere landed and left within one frame, 15 of 393 flights at 60 fps), P4s (fragment matrices not moved during compaction; ghost ring `lookAt` at a rebase; a nit on a tower test). UI/online (reviewer B): latent P2 (a tab saving its in-memory sign-in over another tab's newer stored one, after a refresh, an account look-up or a deletion: runs sent as the wrong account), P3s (runs queued before the account was known stranded after re-sign-in; Studio Undo button disabled after the first square drag), P4s (duplicate waiting runs from concurrent tabs — accepted; merge kept stale counters; sign-in prompts in blocked contexts; Mac Safari Dock apps; doc timing mismatch and free-plan pause). All fixed except the accepted P4, each P2/P3 with a test that fails on 1.15.3 (onlinerace 7 new cases, 7 fail on 1.15.3; browser: fast fall on landing, Undo on the first square drag, sign-in contexts).
- **Two browser tests failing alone** ("crash ends run", "review pass AX") also fail alone on 1.15.3: they depend on earlier tests' state when selected with ONLY; in the full suite they pass. Not a regression.
- **Tunnel-roof see-through (backlog item):** an outline-only variant was tried and compared with the current dither at six autopilot tunnel entries (phone and desktop, High); no visible difference in those frames, so it was reverted rather than shipped unproven.
- **Fresh-clone suite on df8c3f7:** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 88, onlinerace 14, supabase 26 (Deno), supabase-sql 29, browser 123, layout 732, deploy 12 — all passed. CI on df8c3f7: logic, layout and browser (heavy) passed; browser (rest) failed the two-thumb touch test (hops 0: the second thumb's stroke was taken as steering), consistent with its 30 ms timer firing late on a stalled runner. The test now measures the gap and repeats only a try whose gap was too long (b1aebac; the three touch tests passed here).
- **Bloom cost:** the bright-pass change adds a few shader operations per bloom pixel on High/Ultra only; not measured (SwiftShader GPU timing does not represent phones, and the JS benchmark does not cover it).

- **CI on b1aebac:** logic, browser (heavy), browser (rest) and layout all passed. **v1.15.4 released** from it with these docs.
- **v1.15.4 CI:** wip branch passed; main: logic, layout, browser (heavy) passed, browser (rest) failed one wall-clock test (every mode 40 m in 4 s: Custom 39.75 m; the same commit passed on the wip branch). Pages deploy succeeded. Test hardened in 3233f65.
- **Pass CM (on 98730eb, v1.15.4): clean — no P0–P2 from either reviewer** (the first of two consecutive). Game core (reviewer A, all 12 files read in full): P3 (swipe fast fall still carried over a landing and take-off within one physics step: 36 of 27,407 swiped flights), P4s (ghost/pickup rings copy last frame's camera; clearTouch leaves air timers until the first playing frame: no effect). UI/online (reviewer B, all files in scope read in full except three test files partly): P3 live (Customisation editor about 110 px tall in phone landscape below 760 px), three latent online P3s (same-sign-in token overwrite on a look-up; storage-full queue loss; a signed-out player's unconfirmed run sent as the next player), P4s (Randomise undo, SQL comment, doc). All P3s and the P4s with a fix are fixed, each P3 with a test that fails on 1.15.4 (onlinerace 5 new cases; browser fast-fall variant; layout editor-height check, old layout measured 80–117 px).
- **Fresh-clone suite on e141359:** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 88, onlinerace 19, supabase 26 (Deno), supabase-sql 29, browser 124, layout 732, deploy 12 — all passed.

- **CI on 3233f65:** logic, browser (heavy), browser (rest) and layout all passed. **v1.15.5 released** from it with these docs.
- **v1.15.5 CI:** wip branch passed; main: browser (rest) failed the swipe-down test (fast fall off 50 ms later, in the air: the sphere had landed and left in that window, which ends the fall since 1.15.5); Pages deploy succeeded. Test fixed to accept a landing in the window.
- **Pass CN (on 117dfeb, v1.15.5): clean — no P0–P2 from either reviewer; with CM, two consecutive clean passes.** Game core (reviewer A, all 12 files read in full): no P0–P3; P4s (every-mode wall-time tolerance could hide a slowed sim; touchAim skipped while keys held). Render vs physics: 0 mismatches over 588 moving instances; bots 0 deaths in lethal modes; 4 touch-driven Daily runs verified score-exact. UI/online (reviewer B, all files in scope read in full): P3 live (no-op Studio resets made an "(edited)" copy over the working copy), latent P3s (unstored run erased by another tab's write; refused sign-in's unconfirmed run sent as the next player), P4s. All fixed except two accepted P4s (lease write when storage is full; 568×320 editor 142 px), each P3 with a test that fails on 1.15.5.
- **Fresh-clone suite on 0e5e84c:** unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 30, online 39, onlineclient 88, onlinerace 21, supabase 26 (Deno), supabase-sql 29, browser 125, layout 732, deploy 12 — all passed.

- **CI on 0e5e84c:** logic, browser (heavy), browser (rest) and layout all passed. **v1.15.6 released** from it with these docs.
