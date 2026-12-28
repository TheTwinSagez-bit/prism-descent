# Known issues & backlog

Priority: **P0** game-breaking · **P1** major gameplay / functionality · **P2** usability / performance · **P3** visual / experience · **P4** optional.
Status: ⬜ open · 🔧 in progress · ✅ fixed (with the test that guards it).

Sources: the 1.2 audit, done as independent reviews of gameplay/physics, UI/saves and rendering/audio, plus my own screenshot review. "Evidence" is what was measured or observed.

## Online limits (1.17.0, by design)
- Username accounts have no password reset (they have no e-mail address). A forgotten password means a new account. Documented on the account screen.
- The server re-plays every run, but it cannot prove that an endless-mode seed was chosen at random: a player could practise one course in a seeded run and then submit a ranked run of the same seed if they draw it. The Daily and Weekly are the same course for everyone and are not affected.
- The standalone one-file copy stays offline.
- Open from pass CS (P4): a crash between creating an account and naming it can leave that username taken, with a default name (plausible, not seen). The 320 px heading and tab items and the uncapped waiting runs from that pass are fixed in 1.17.6.
- Open from pass CT (P4): with bloom on and no other effect, two off-screen buffers are allocated and unused. (The standalone download now says it needs a connection when offline, 1.17.7.)
- Open from pass CU (P4): a 60.5 Hz screen capped at 60 doubles a frame now and then. (Trail length, rainbow cadence and muted music were fixed in 1.17.8.) Automatic quality on a 30–45 fps screen probes the lowest resolution for about 5 s a few seconds after loading (on the menu), again after about 40 s, then less often (at most every 12 minutes), and puts it back (1.17.8, 1.17.9). Change review of 1.17.10 (P4): Automatic quality judges its probe without the slowest 8 % of frames, so load concentrated in fewer frames than that is not helped (model only); after load ends the climb back to full resolution can take up to about two minutes. Pass CX a2 (P4): rolling sideways onto the foot of a raised ramp and jumping on exactly the next physics step launches far higher than a normal jump (constructed input only; none in 73 km of random play; deterministic, so ranked replays agree); a hand-edited save with an object in a numeric theme field resets on load (the backup is kept); duplicate custom theme ids survive validation; held keys clear on keyup and blur only. A guest run that another tab signed in, sent and had refused shows as "would place" in the first tab (pass CX b-P4-3). At 320 px and 150 % text a 7-digit score makes the results board scroll sideways by 17–18 px. Load that even the lowest resolution cannot bring to the next refresh step stays at full quality; after unmuting, the menu pad returns at the next bar (pass CW a-P4-2, a-P4-5). The trail's points are slightly unevenly spaced near 60 Hz (pass CV a-F5).
- The board marks the player's own row by their verified best, so right after signing in on a new device the row is unmarked for a moment, until the verified bests arrive (1.17.4).
- New accounts are limited to 10 an hour per caller address (an IPv6 caller by its /64), 30 attempts an hour per caller, and 200 an hour for the whole game (1.17.2). A large class behind one address may still have to wait. Someone with many addresses could fill the game-wide limit for an hour at a time; CAPTCHA (Cloudflare Turnstile, free) on account creation would let the limits be raised. Protecting account creation that way would need an owner account with the CAPTCHA provider and a small change to `create-account`; it is not set up.
- Names that could pass for the game's staff or developer are reserved from 1.17.2. One account created before then already shows such a name; it is a real player's and is left as it is.

## Challenge a friend (2.5.0, by design)

- **A forged link can show any score.** The game and its format are public, and there is no server behind a challenge. Nothing from a link is booked, recorded or sent to a leaderboard; it is only shown to the one who opens it.
- **The challenge of a run of more than about a minute and a half that was sent with 2.5.0 through Apple's Messages** has to be made and sent again: its link ended right behind `#race`, and what stood behind it cannot be brought back. With 2.5.0 the friend saw the course alone ("Shared seed"); 2.5.1 says "The link is incomplete. Ask your friend to send it again." (Measured with Apple's own data detector on macOS 26 and in the simulator of iOS 26.5: 600 letters and digits in a row were taken for a part of the address, 40 times out of 40; 650 never. From 2.5.1 on there are 80 at most, and 600 of 600 links were taken whole.)
- **The ghost of a long run ends early.** A link holds 940 characters. From about two and a half to three and a half minutes of a run on, its ghost ends before the run did ("The ghost ends here"); the score to beat is always the whole one. `Race.MAX` can be raised without a new format.
- **After a change of the course generator, or of a mode's rules,** links sent before keep their course and score, but the ghost stays away, and the first screen says so.
- **On an iPhone** a link opens in Safari, not in the game on the Home Screen. The two have separate records and sign-ins, so a challenge sent from there may go without a name.
- **No Daily, Weekly, Custom, Practice or Zen challenges:** the first two are the same course for everybody and have boards of their own, the others have rules a link does not hold, or no score to compare.
- **`race/` must stay online:** every link that has been sent leads to it, also after a rollback.
- **A visitor whose connection takes more than 3.5 s** gets the copy that the browser has kept. If that is older than 2.5.0, it shows the course ("Shared seed") without the challenge once. If it is 2.5.1 or newer and only the link is from a later version, the page loads that version by itself.
- **In the Android app of 2.4.0** a challenge that is opened before the page could ever be loaded (the very first start, without a connection) is dropped without a word: the app opens its built-in copy at the plain address. The next app file should keep the course and the text (`MainActivity.java`, `asked.startsWith(site + "race/")`).
- **The first screen of a challenge** shows its button Race whole in every window from 360 px on, at every text size; there the button below it, Main menu, can end up to 39 px below the edge with text at 140 % or more. For somebody new, with larger text in a window of 700 px or less, the three lines on steering and jumping stand below the buttons and may have to be scrolled to. On phones 320 px wide, in the worst case (Rooftop, a name of 20 letters): 320×568 hides 6 px of Race, at 150 % only, and part of Main menu at 100 % and from 130 % on; 320×480 hides 8 px of Race for somebody new, 14 px at 140 %, 49 px at 150 %, and part or all of Main menu at every size. A link that has lost its ghost brings one sentence more: at 150 % up to 51 px of Race are then hidden in windows 360 to 375 px wide and less than 600 px high, and on phones 320 px wide up to the whole button from 125 % on. The screen scrolls. (Measured: 17 windows, six text sizes, three modes, three names, for new and for returning players, with and without the ghost.)
- **A phone locked at the revive offer of a race:** the best try is kept at that moment. If the run then goes on in another way than was kept (the page was thrown away, or the revive used and less scored by the end), "Your best here" can be higher than the score in the results.
- **Pop-ups in very low windows** (844×326, 667×331): for about a tenth of the time one lies over the sphere, in a race as in any run (also in 2.4.0).

### From the review of the published 2.5.0 (2026-12-27)
Four independent reviewers with a sceptic each: thirteen findings, one refuted, eight more from the sceptics; one P3 (the friend's ghost over the own sphere), the rest P4. Repaired in 2.5.1 (CHANGELOG), but for these:
- **The comma of the large score** stands 2.5 to 3.5 px above the line or tag below it in the typeface of the test machines. Refuted for phones: 9 to 10 px in the iPhone simulator, about 5 px in the Android emulator. Not changed.
- **"Sign in / Create account" opens on Sign in.** A returning player on a new device would otherwise land in the wrong form. Whoever has no account is told where to make one (2.5.1).
- **In Monochrome and Blackout** the friend's ghost has the colour of the own sphere. It is told apart by its transparency, its dark rim and its name.
- **Held sideways,** when two pop-ups are up at once ("Go!" and "Shard ×4 +25"), the lower one lies over the friend's ghost for about a second (half of it or more in 7 % of the frames of a run).
- **"Play daily" on a phone held sideways, with larger text:** below the edge of the window in a tenth of the states measured in 2.5.0 and 2.5.1 (with a Daily streak also on Ranked). Repaired in 2.5.2: it is in view in all 1,008 (twelve windows, seven text sizes, both switches, played or not, a streak of 0, 3 and 12 days), but for a very wide typeface at 150 % in a window 325 px high (21 px of it below the edge, with a streak and once played). In the still lower windows that Chrome leaves on Android phones held sideways (802 × 293 on a Pixel 5, 788 × 308 on folding ones, about 780 × 280 on narrow ones) it is in view, too: there the text of the cards grows to 125 % only. The note on Unranked stands below the button there; in 89 of the 504 states on Unranked (text from 110 % on, windows up to 375 px high) its end lies below the edge, and the column is scrolled for it.
- **The colour square in Firefox:** three tests failed there, because the square held the pointer by a number that only a script had made up. A mouse and a finger were never concerned; the square does without it now.

### From the two reviews of 2.5.1 before its release (2026-12-27)
Two reviewers with a sceptic each, twice. What was left in 2.5.1 is repaired in 2.5.2 (CHANGELOG). Left as it is:
- **With the browser's storage out of order and no connection** the page does not open, and the browser goes on loading: there is nothing it could show instead.

### From the reviews of 2.5.2 before its release (2026-12-28)
Two reviewers with a sceptic each, twice: once for the whole version, once for the zoom repair alone. Everything found was P4, and what was new in 2.5.2 is repaired in it. Left as it is, all of it so before 2.5.2 too:
- **A computer with a touchscreen:** a run that was started from a menu zoomed with two fingers stays zoomed there, because a computer's browser does not follow what a page says about its own size. Pause, put two fingers together, go on. (Tried in Chromium with a computer's window and fingers. A phone's browser that asks for the desktop version of a page probably does the same; not tried.)
- **The game in a frame of another page, on a phone:** when the page around it is zoomed, the game cannot see or change that.
- **A zoomed menu does not move under one finger** in today's Chromium: the menu, How to play and the pause stand still, only what scrolls in them scrolls. Two fingers together bring everything back into view. (`overscroll-behavior: contain` on `.screen` and on the boxes in it; what a change of it does to pulling a page down on a real phone cannot be seen here. PRODUCT_BACKLOG.)
- **After a run the menu can be zoomed again** as it was left: the browser keeps that with its history.

## Revives, wallet and ads (2.1.0, by design)
- The shard wallet lives in the local save and can be edited or imported. It never changes what the server accepts: one revive on a ranked board, three on an unranked one.
- Ranked boards now hold runs with up to one revive; runs sent before 2.1 had none. Unranked boards are separate.
- No ad network is connected: the ad-revive button and phone banners appear only once a portal build passes in a provider (`Ads.use`). Nothing about ads is shown or loaded now.
- The revive offer shows after every crash while a revive is left (2.1.2), also when the wallet cannot pay; a new player starts with 0 shards and must collect them first.
- Shards count as they are collected (2.1.5): a run's own shards can pay for its revive. They are saved when the run ends; a run left unfinished (quit from pause, restart mid-run) gives them up, and a revive it bought from the saved wallet is not refunded.
- Ground ridden again after a revive earns its landing bonuses and per-metre roof bonus again (shards, obstacles and hurdles are not counted twice). Measured by review: up to several hundred points on a long rewind. The server re-plays the same way, so scores agree; changing it means new game logic and a server redeploy.
- A 2.0.0 tab still open can send a 2.1 tab's waiting unranked run: one with a single revive lands on the ranked board (which allows one revive), one with more is refused and dropped. Only when the 2.1 tab's own send failed first.
- Two tabs of the game: since 2.1.10 a page takes over what the other one saved, so a wallet reset or a purchase is no longer undone by the other tab. Two windows side by side: a change in one is stored 0.4 s later, and a run that ends in the other within that time is overwritten by it (before 2.1.10 at any time). Importing an old export file again refills the starting shards. The wallet never changes what the server accepts.
- A tab of a release before 2.1.10 left open beside a newer one does not do this. The save with more XP stays, so what is played in either of the two can be lost or counted wrongly, until the old tab is loaded again.
- Two tabs that both wait at "Keep going?": the one the player goes back to can already show its results instead of the offer. Its run counts once, with everything collected in it (2.1.10). The same when something is changed in another tab while a run waits; a second tab that is only opened ends no offer.
- Two accounts on one device: a crashed run that waits in a tab the browser has put to sleep is sent by another open tab after two minutes, for the player who was signed in at the crash. If somebody else then signs in and ends that run in the first tab, it is sent for them as well (2.1.10; seen only in random tests, 2 of 1,213 sessions with changing accounts).
- A paid revive is not refunded if the run is then abandoned (Restart or Main menu from pause), as an abandoned run records nothing.
- At 150 % text on small phones held upright (up to 375×667; in a friend's race, whose name makes the offer longer, up to 390×651) the offer's "No thanks" and Restart buttons can be below the first screen (the screen scrolls; the first button is visible). Held sideways every button is on the first screen (2.1.7), except with an ad button on windows under about 270 px high: there Restart ends up to 35 px below it (2.1.6: up to 204 px).
- Play is whole on the first screen of the menu at every text size in every window that was measured (2.4.0; from 280 × 560 px on. Up to 2.3.1 it was below the edge at 150 % text on 320×568, at 105 to 125 % in lower windows 320 px wide, and half below it on 844×390).
- Floating notices cover the menu panel's right edge at 761–806 px wide for 4 s (one at a time since 2.3.1).
- Revives are not offered in Zen (falls are caught), Practice (checkpoints) or Custom (its own course bests).
- After a revive the ghost recording jumps back with the sphere to its last safe spot.
- A revive goes back to the last safe spot (since 2.1.10: 64 m behind the crash on average, nine in ten under about 116 m, the longest of 2,349 simulated ones 231 m, with touch 302 m in 361; the offer names the distance). A run that crashes again before passing that point ends with a lower score than at the first crash. The offer says so (2.1.1).
- The server checks how many revives a run used, not how they were paid for: shards and rewarded ads are on the device, so a modified game gets its one (ranked) or three (unranked) revives free.
- An unranked Daily or Weekly run is compared with one device record across all days and weeks (as Classic is); the ranked ones keep a record per day or week.
- With an ad network connected, a screen inside a banner-reduced area still adds its own safe-area padding, so phones with a notch lose a few extra pixels. Not visible now: no network is connected.
- "Keep going?" and the results after a crash take no tap in their first half second (2.1.10), so a very quick answer there is not counted; the buttons look the same during that time.
- Samsung phones whose browser is older than about 2024 call their touchscreen a mouse. The names of keys and the buttons for them are gone there since 2.4.0, but buttons and sliders have a computer's size (36 px high, not 44), and the sliders in Customise end at the edge of the screen. Everything can be used. (Also in 2.3.1; seen with Chromium set to give such answers, on no phone.)

## The Android app (2.4.0, by design)
- It was tried in Android's emulators (8 to 17, with Chrome), on no phone.
- **The emulators draw without a graphics card, and there the app's window can stand still for two to seven seconds** when it is left, or when its page has just been loaded again. It waits for Android's own drawing then: 42 of 44 traces of such moments say so, and none has code of the app in it. In 79 rounds that ended the page's process and left the app right after it (Android 12, 13 and 14), Android closed the app three times for that; it opened again with its menu. How long a phone needs was not measured.
- **Once the app was gone twelve seconds after a start,** in the emulator with Android 13 (2026-12-27), without a crash or a standstill in the system's log; that log was cut too short to say why. It never happened again in 624 starts that were counted afterwards (Android 11 to 17), and in none of them was the screen empty between the start picture and the game. The window before it had left the screen empty for some seconds in 3 of 228. The tests print the system's own reason now, should it happen again.
- **Installing it takes several questions,** and Play Protect may ask one more: the app is not from the Play Store. In the emulator with Android 17 it asked to scan the published file (2026-12-27: "App scan recommended"), and after "Scan app" said "This app looks safe"; a quarter of an hour later there, and on Android 13, 15 and 16, it asked nothing. The test file, whose key it does not know, it called blocked ("More details", then "Install anyway"); the published one may meet that, too. In 2.4.0 the page has the window with the scan only as "If it wants to scan the app first, let it"; 2.5.0 names its buttons. The questions of the browser and of Android belong to every app from outside a store. From 2027 the way gets longer for apps of developers who are not registered (android/README.md). The page names every button, and offers the browser's own "Add to Home screen" as the way without a file.
- The app and the browser on the same phone have separate storages. The progress is sent over once, by hand; it does not stay in step. With an account the verified runs and ranks are the same in both.
- A trackpad on an Android tablet does not count as a mouse where the browser passes it on as a finger (Android 13 and older, or browsers older than Chrome 135; read in Chromium's source, not tried): the tablet is played as with fingers, without the names of the keys. The keys themselves work.
- Android 8 to 10 need a web view that was updated (Chrome 80 or newer); the page says so where it is older. The game itself was not seen there: the emulators of these versions have no newer one.
- On Android 10 and 11 Back takes two swipes in the menus, the first one shows the phone's bars: the system does not know the way that newer ones offer.
- Android 11 keeps the edges of the screen for its own Back gesture, except for the lower 200 dp (about a quarter of the height), also during a run and whichever way an app asks: a finger that comes in from the very edge above that loses the sphere until it is put down anew. The run goes on. Android 10 and those from 12 on leave the whole edge to the game.
- With the web view that Android 11 came with (83), buttons and links in a row stand close together. An update of Android System WebView in the Play Store repairs that.
- Two apps side by side were seen on Android 13, 16 and 17; in the emulators of the others the tests did not get there.
- Links to the game open in the browser, from Android 12 on also with the app installed, unless the player chooses otherwise in the phone's settings of the app.
- An e-mail sign-in link cannot sign the app in (it opens in the browser). A username and a password do.
- The copy of the page inside the app is as old as the app. It is used only where the site does not answer, or not within 20 seconds, and nothing is kept for offline play yet: at a very first start without a connection, for example.
- `PrismApp` can be seen from every frame of the page, so the app shows no ads and no frame of another site, also when an ad provider is connected some day.

## P0
| # | Issue | Evidence | Status |
|---|---|---|---|
| G1 | A hop in front of a tunnel mouth, or inside a sloped or chain tunnel, killed with "wall": at default jump height the sphere's top rises above the 2.4 m roof underside | Hopping bot: 8/25 classic runs died; mouth sweep: 5–17/40 hop offsets lethal | ✅ under a slab = ceiling push-down; a clipped thin roof edge rolls up or deflects. Unit test "hopping anywhere near or inside a tunnel never kills" (5 variants × 4 speed/jump settings × 71 offsets) |
| G2 | Ramps were sized from a speed model that ignored slope acceleration and gravity, so launches overshot | Practice accel 0: 23/32 launches overshot, longest flight 5.4 s at low gravity | ✅ speed table integrated from the physics law (gentlest and steepest pitch); landings also cover a jump at the lip; Practice accel 0 = fixed speed. Re-probe: overshoot without a lip jump 23 → 0, longest flight 5.4 → 1.75 s, 0 deaths |

## P1
| # | Issue | Evidence | Status |
|---|---|---|---|
| 1 | Manual jumps off a roof never set `fromRoof`: it was read after `st.tile` had been cleared. Roof-to-roof hops counted as shortcuts, and gap detection off roofs was broken | `physics.js` jump block | ✅ unit "roof hops remember the roof they left" |
| 2 | Rooftop chain farming: hopping in place on one roof scored a chain landing every hop, up to 480 points a hop | code review | ✅ landings only score when jumping up onto a roof or across a gap |
| G3 | Shards × the ×5 combo dominated scores (a roof route scored about 3× the ground route; shards alone gave 4–6k of 9–11k) | Audit probe | ✅ shards 100 → 25, and pickups no longer build or extend the combo |
| G4 | Boost pads added +9 u/s in a single substep | about 1080 u/s² | ✅ applied over about 0.3 s |
| G5 | Keyboard taps were twitchy at speed (a 100 ms tap at 90 u/s could leave a 9 m track) | Audit probe | ✅ digital steering ramps in over 0.1 s; release and reverse stay fast; analogue untouched |
| 3 | A literal "null" text node on Settings → Controls when no key conflicts exist | audit screenshot 1366x768-settings-controls | ✅ (array spread + filter) |
| 4 | Key rebinding stays armed after leaving the screen; the next key press is captured | audit probe | ✅ `UI.show` clears the capture |
| 5 | Tutorial top is clipped and can't be scrolled to on small screens (375x667, 844x390) | audit screenshots | ✅ centred panels use auto margins |
| 6 | Results screen: Retry is below the fold on phones | 375x667-results | ✅ arcade results layout: Retry right under the score |
| 7 | Touch buttons cover the speedometer (portrait) and the road ahead (landscape) | 375x667-hud, 844x390-hud | ✅ thumb layout; speedometer and combo move up on touch |
| 8 | Studio preview on portrait phones shows only sky (the ball is under the panel) | 390x844-studio | ✅ camera view offset frames the preview strip |
| 9 | Settings changed less than 0.4 s before the tab closes are lost (no save on pagehide) | audit probe | ✅ save flushes on pagehide / hidden |
| 10 | Imported themes beyond 60 are silently deleted on reload | audit probe: 103 became 60 | ✅ limit raised to 200, enforced at import and save with a message |
| 11 | A full storage quota fails silently | audit probe | ✅ one-time toast when a write fails |
| R1 | Switching anti-aliasing (any preset change between Low and Medium) created a new WebGL context without releasing the old one; after repeated switches the browser could drop contexts and freeze the game (`Render.lost` stuck) | audit probe; browser test "camera lowered inside" failed after the preset test | ✅ old renderer disposed + context released; browser test "context survives 20 AA switches" |
| R2 | Audio could clip with many overlapping sounds; audio kept running in hidden tabs | audit probe | ✅ master limiter; context suspended while hidden |

## P2
| # | Issue | Status |
|---|---|---|
| 12 | Practice (including invincible runs) can unlock per-run achievements | ✅ |
| 13 | Save sanitising: XP has no upper clamp; records and leaderboard fields of the wrong type show NaN or Invalid Date | ✅ |
| 14 | Saves from a newer version are cut down without a backup | ⬜ P4 for now: the format has been number 3 since 1.1.0, so there is no newer one yet. To be done with the next change of the game logic (`save.js` counts for `SIM_REV`), before the format changes |
| 15 | Text-size setting misses 12 px labels (version line, key hints, stat labels, kbd, table headers) | ✅ 1.4.0 |
| 16 | Confirm and prompt dialogs don't trap focus; Esc leaves their promise unresolved | ✅ |
| 17 | Esc needs two presses when a toggle or slider is focused (`_typing` treats them as text fields) | ✅ |
| 18 | On Automatic graphics, the sliders show values that aren't in effect | ✅ said beside them: "Automatic starts at Medium and lowers the resolution if the frame rate drops"; the sliders show where it starts |
| 19 | "Race seed" from a Time Trial record ignores that record's duration | ✅ |
| 20 | Time played shows minutes only (600:00.0 for 10 h) | ✅ 1.2.0 (10:00:00) |
| 21 | The default Prism theme fails the studio's own sphere/track contrast check (1.2:1); 4 more presets failed it too | ✅ unit "every preset passes the studio readability check" |
| 22 | Leaderboard and record tables overflow on phones | ✅ 1.4.0 |
| 23 | Touch targets under 40 px (small buttons, swatches, summaries) | ✅ 1.4.0 |
| 24 | Two open tabs overwrite each other's progress | ✅ 2.1.10: a page takes over what the other one saved (what is left of it: "Revives, wallet and ads", above) |
| 25 | Main menu panel clips its bottom stat chips at 1280x720 | ✅ two-column nav on short screens (browser screenshot 01-menu) |
| 26 | Tunnel roof fade uses a coarse dither that reads as noise across the screen | ⬜ P4, by design: what is in the camera's way is drawn as a fine pattern of dots, only over the few metres around the sphere; real transparency would cost slow devices more |
| G6 | Difficulty plateaus at about 75 s (d = 1 at 4.2 km); up to 12 hard segments in a row | ✅ 1.3 director: waves, at most 3 hard segments in a row, escalation past d = 1 (stress.js metrics) |
| G7 | 23 % of rows are settle filler; 44.6 % featureless rows at d = 1 | 🔧 1.3: dead stretches 36.4 → 32.6 % (shard trails/arcs, off-centre carry-over). Remaining plain rows are mostly jump landing runways sized for top speed |
| G8 | Precision ramp: hopping at 60 u/s overshoots the narrow landing (15/91) | ✅ (1.2 lip-jump sizing): re-probe 0 deaths at 60/75/90 u/s. By design, a hop that carries the sphere *over* a launch ramp skips the launch and can drop into the gap (stress.js allows only that case) |
| G9 | Ultra Low render distance gives < 0.8 s preview at hardcore top speed | ✅ distance 90 → 115, and since 1.11.0 a speed-based preview: the drawn track and its fog reach at least 1.2 s ahead (up to 220 m) on every preset |

## Open render / audio items (P2–P3)
| # | Issue | Status |
|---|---|---|
| R3 | Bloom adds a full-screen pass even where its effect is small; consider half-resolution bloom on High | ✅ it is blurred at a quarter of the width and height, and on from High up only |
| R4 | The game keeps rendering every frame while paused | ✅ 1.4.0 |
| R5 | Music keeps full volume on the pause menu (no ducking); no tunnel ambience | ✅ 1.17.2: quieter while paused, and a tunnel sounds enclosed |
| R6 | The service worker has no network timeout: on a very slow connection the first load waits for the network | ✅ 1.17.3: after 3.5 s the kept copy answers (the very first visit has none) |

## Found by regression pass 1 (independent code review of 1.4–1.9)
| # | Issue | Status |
|---|---|---|
| V1 | The ghost ran about 0.1 s ahead of the recorded run: the first sample was taken at 0.1 s, but replay treated it as time 0 (about 8 m at top speed) | ✅ 1.9.1 (sample at time 0, overshoot corrected; unit test) |
| V2 | The Daily ghost was saved only when the all-time daily record was beaten, so a second attempt on most days had no ghost | ✅ 1.9.1 (today's best saves today's ghost; browser test) |
| V3 | A 32-unit cut of a course name could split an emoji, and encoding then threw, so *Copy course code* / *Copy course link* failed silently | ✅ 1.9.1 (code-point cuts; unit test) |
| V4 | Course and seed links used `location.origin`, which is `"null"` for `file://` pages in some browsers | ✅ 1.9.1 (`pageUrl()`) |
| V5 | A `?course=` link re-applied itself on every reload, overwriting later Custom edits | ✅ 1.9.1 (parameter removed after loading; browser test) |
| V6 | Custom bests were keyed by the Custom seed, not the seed actually raced (e.g. from a `?seed=` link) | ✅ 1.9.1 (unit test) |

## Found by regression pass A (independent full review of `src/` on v1.9.1)
| # | Issue | Status |
|---|---|---|
| W1 | Theme names were cut by UTF-16 units, so an emoji could be split; encoding then threw (`URIError`) when sharing, renaming or duplicating | ✅ 1.9.2 (`cpSlice`; unit test) |
| W2 | Debug slow motion also applied in competitive modes | ✅ 1.9.2 (browser test) |
| W3 | Turning on debug tools mid-run did not mark the run, so it could still set records and unlock achievements | ✅ 1.9.2 (`run.debugUsed`; browser test) |
| W4 | Theater mode was not in the saved settings and did not hide the HUD | ✅ 1.9.2 |
| W5 | The ghost's course fingerprint included control settings (jump, fast-fall), so changing them orphaned saved ghosts | ✅ 1.9.2 (unit test) |
| W6 | *Duplicate* ignored the theme limit | ✅ 1.9.2 |
| W7 | Daily history accepted any key and was never pruned | ✅ 1.9.2 (date keys only, newest 800; unit test) |
| W8 | A Daily run that ended after midnight was credited to the next day | ✅ 1.9.2 (`run.dailyKey`) |
| W9 | CI flake: the deploy suite's steer check held the key for a fixed 250 ms, too few frames on a slow runner (failed once, on v1.9.1) | ✅ 1.9.2 (waits for movement, 3 s limit) |

## Found by regression pass B (independent full review of `src/` on v1.9.2)
| # | Issue | Status |
|---|---|---|
| X1 | P1: a crafted `?course=` link with segment `constructor` (an inherited object name) passed validation and crashed every Custom run | ✅ 1.9.3 (null-prototype lookup tables, saved segments validated; unit test) |
| X2 | P1: an imported save with `theme.current: "constructor"` failed on every load, and the only recovery was clearing site data (also `practice.tunnel`) | ✅ 1.9.3 (unit test) |
| X3 | P2: the developer panel could be opened in a paused ranked run; Speed, Spawn and route view changed the run without marking it, in any mode | ✅ 1.9.3 (`UI.dbgTouch`; browser test) |
| X4 | P3: the same Custom rules gave different codes and course bests depending on segment pick order | ✅ 1.9.3 (catalogue order; unit test) |
| X5 | P3: *Race seed* on a Zen or Custom record raced a different course | ✅ 1.9.3 (button not offered for these) |
| X6 | P3: developer-tool runs still earned XP | ✅ 1.9.3 (browser test) |
| X7 | P3: studio edits in the last 0.5 s before leaving were lost, and the delayed save could restore a theme just switched away from | ✅ 1.9.3 (`Studio.flushPending`) |
| X8 | P3: Custom runs counted toward the menu's headline personal best, contrary to the mode's description | ✅ 1.9.3 |

## Found by regression pass C (independent full review of `src/` on v1.9.3)
| # | Issue | Status |
|---|---|---|
| Y1 | P1: in Zen (and invincible Practice without checkpoints) a fall at 30 u/s or more recovered onto rows already trimmed, giving an endless fall/catch loop | ✅ 1.9.4 (rows kept behind the recovery point, recovery falls back to loaded rows; unit test) |
| Y2 | P1: Space/Enter/gamepad A/R during the death animation started a new run without saving the old one (record, ghost, daily, stats, XP lost) | ✅ 1.9.4 (run finished first; browser test) |
| Y3 | P2: Practice checkpoints did not store height, so one saved on a raised surface killed on every restart; shards were not reset | ✅ 1.9.4 (browser test) |
| Y4 | P2: Esc in the pause menu's quit dialog resumed the run | ✅ 1.9.4 (browser test) |
| Y5 | P3: imported saves could inject `__proto__` entries; `lastRun` was unvalidated; `save: null` reset everything | ✅ 1.9.4 (unit test) |
| Y6 | P3: a malformed course code showed a raw browser error; README listed a non-existent airtime bonus | ✅ 1.9.4 |
| Y7 | CI flake: a 15 s page-boot wait in the browser suite timed out once on a slow runner (v1.9.3) | ✅ 1.9.4 (45 s; touch steer waits for movement) |

## Found by regression pass D (independent full review of `src/` on v1.9.4)
| # | Issue | Status |
|---|---|---|
| Z1 | P2: jump landings were sized with the player's Manual jump setting, so the same seed (Daily, links, codes) gave different courses, and the ghost fingerprint (W5) no longer covered it | ✅ 1.9.5 (sized from the mode; unit test) |
| Z2 | P1: Zen and invincible Practice runs could never finish, so *Inner Peace* and *Well Rounded* could never unlock | ✅ 1.9.5 (*Finish run*; modes marked at start; browser test) |
| Z3 | P2: a developer *Spawn next* made on a results screen carried into the next ranked run | ✅ 1.9.5 (`Track.reset` clears it; unit test) |
| Z4 | P2: touch controls disappeared after changing a setting while paused | ✅ 1.9.5 (browser test) |
| Z5 | P3: *Reset progress* from the pause menu showed the menu over a paused run | ✅ 1.9.5 (checked in a browser script) |
| Z6 | P3: *Last checkpoint* on a finished Practice run could soft-lock the game | ✅ 1.9.5 (browser test) |
| Z7 | P3: Custom compared against one record across all rule sets, contrary to its description | ✅ 1.9.5 (course best; browser test) |
| Z8 | P3: the Rooftop Challenge said "double distance points" for a 13× multiplier | ✅ 1.9.5 |

## Found by regression pass E (independent full review of `src/` on v1.9.5; no P0/P1)
| # | Issue | Status |
|---|---|---|
| Q1 | P2: leaving *Automatic* graphics kept its lowered render scale in every other preset until reload | ✅ 1.9.6 (browser test) |
| Q2 | P2: on touch, turning *Manual jump* off also removed the ▼ fast-fall button | ✅ 1.9.6 (browser test) |
| Q3 | P3: a Time Trial crash in the frame where the clock ran out was recorded as a finished trial | ✅ 1.9.6 (guarded by the run being alive and playing; no automated test: needs a crash in one exact frame) |
| Q4 | P3: the Custom mode card showed a stale Custom record that 1.9.5 no longer updates | ✅ 1.9.6 |

## Found by regression pass F (independent full review of `src/` on v1.9.6; no P0–P2, no regressions)
| # | Issue | Status |
|---|---|---|
| F1 | P3: the Daily HUD and results compared with the all-time daily record (another day's course), not today's best | ✅ 1.9.7 (browser test) |
| F2 | P3: the Customise key (C) inside the studio rebuilt it and wiped undo/redo | ✅ 1.9.7 (browser test) |
| F3 | P3: the studio's delayed save was flushed on `pagehide` but not when the tab was hidden | ✅ 1.9.7 |

## Found by regression pass G (independent full review of `src/` on v1.9.7; no P0–P2)
| # | Issue | Status |
|---|---|---|
| G1 | P3 (regression from 1.9.7): each day's first Daily run said "New personal best!" and "First record for this mode." | ✅ 1.9.8 (browser test) |
| G2 | P3: *Habit Forming* ("Play 7 Daily Challenges") unlocked after 7 attempts on one day | ✅ 1.9.8 (counts days) |
| G3 | P3: with the Custom preset, Reduced motion overwrote the saved Motion blur setting | ✅ 1.9.8 (browser test) |
| G4 | P3: rebinding into an empty key list left a hole, giving a bogus duplicate-binding warning | ✅ 1.9.8 (browser test for the conflict check) |
| G5 | P3: pause-menu restarts did not count toward the Restarts statistic | ✅ 1.9.8 (browser test) |
| G6 | CI flake: steering, jump and gamepad checks used fixed waits; v1.9.7 CI failed on two of them | ✅ 1.9.8 (condition and game-frame waits; suite passes under 2× CPU oversubscription) |

## Found by regression pass H (independent full review of `src/` on v1.9.8; no P0–P2, no regressions)
| # | Issue | Status |
|---|---|---|
| H1 | P3: Custom *Same seed* split one course into two course bests | ✅ 1.9.9 (browser test) |
| H2 | P3: *Copy seed link* did not carry the mode, so the recipient raced a different course | ✅ 1.9.9 (`&mode=`/`&tt=`; links offered only where seed + mode reproduce the course; checked in a browser script) |
| H3 | P3: Rooftop Challenge card said 12×; the game says 13× | ✅ 1.9.9 |
| H4 | P3: tutorial and How to play said shards build combos | ✅ 1.9.9 |
| H5 | P3: restarting a developer-tool run counted toward Restarts | ✅ 1.9.9 (browser test) |

## Found by regression pass I (independent full review of `src/` on v1.9.9; no P0/P1, no regressions)
| # | Issue | Status |
|---|---|---|
| I1 | P2: with all picked Custom segments at zero weight, the fallback took the first-picked segment, so pick order changed the course while the code and course best stayed the same | ✅ 1.9.10 (catalogue order; unit test fails on 1.9.9) |
| I2 | P3: with a `?seed=…&mode=…` link, the menu's Play button still named the previous mode | ✅ 1.9.10 (checked in a browser script) |
| I3 | CI flake (introduced by the 1.9.8 test change): the fast-fall check waited to see the ball airborne before holding S, which could miss most of a short hop on a slow runner | ✅ 1.9.10 (S held from the jump press; suite passes under 2× CPU load) |

## Found by regression pass J (independent full review of `src/` on v1.9.10; no P0/P1, no regressions)
| # | Issue | Status |
|---|---|---|
| J1 | P2: a crashed Practice run lost its checkpoint once the results screen appeared; touch players had no way back to it | ✅ 1.9.11 (results-screen button and R; browser test) |
| J2 | P3: Theater mode was not refreshed after Restore default settings / Import | ✅ 1.9.11 (browser test) |
| J3 | P3: at level 99 the XP text grew without limit | ✅ 1.9.11 ("Max level") |
| J4 | P3: results showed "Experience +N" for developer-tool runs that earn no XP | ✅ 1.9.11 (browser test) |

## Found by regression pass K (independent full review of `src/` on v1.9.12; no P0–P2)
The jump buffer and coyote logic was reviewed and found correct.

| # | Issue | Status |
|---|---|---|
| K1 | P3: the menu tip and How to play still said 0.1 s of coyote time after it became 50 ms | ✅ 1.9.13 (text derived from `PHYS`; browser test) |
| K2 | P3: after a Zen recovery, the void fall's air time made the next landing a "Perfect landing", so perfect-landing scores and achievements could be farmed | ✅ 1.9.13 (`recover` resets air time; unit test) |
| K3 | P3: a Practice run reopened at its checkpoint and finished again earned its full XP again (unlimited XP) | ✅ 1.9.13 (only new XP is awarded; browser test) |
| K4 | P3: the results hint said R retries, but in Practice with checkpoints R goes to the last checkpoint | ✅ 1.9.13 (hint names it; browser test) |

## Found by regression pass L (independent full review of `src/` on v1.9.13; one P1)
The jump buffer and coyote logic was reviewed again and found correct.

| # | Issue | Status |
|---|---|---|
| L1 | P1: a small sideways hop that poked past the track edge (or off a roof's open side) scored "Gap jump", and on roofs a rooftop chain landing too. This allowed hop farming in ranked modes and reopened #2 | ✅ 1.9.14 (a gap counts only if the track is also open along the take-off line; unit test with the reviewer's edge hop and a real gap) |
| L2 | P3: the 1.9.13 K2 fix put a comment mid-line in `Physics.recover`, which disabled the boost and fast-fall reset after it | ✅ 1.9.14 (unit test asserts the reset) |
| L3 | P3: *Mirror World* checked the invert setting at the end of the run, so turning it on just before crashing unlocked it | ✅ 1.9.14 (the whole run must be inverted; browser test) |
| L4 | P3: turning Fast fall off or on from the pause menu only took effect on the next run | ✅ 1.9.14 (applies at once, like Manual jump; browser test) |

## Found by regression pass M (independent full review of `src/` on v1.9.14; no P0/P1)
The jump buffer and coyote logic was reviewed again and found correct.

| # | Issue | Status |
|---|---|---|
| M1 | P2: a coyote jump off a side edge recorded its take-off point in the air past the edge, so a sideways coyote hop still scored "Gap jump" (and a rooftop chain on roofs). This was a gap in the L1 fix | ✅ 1.9.15 (take-off is the last supported spot; support is checked within 0.5 m of the take-off line; unit test with coyote side hops) |
| M2 | P2: in Zen, every void-fall catch onto a tunnel roof scored a rooftop landing and grew the chain, so it could be farmed for roof achievements | ✅ 1.9.15 (catch landings earn no roof, gap or perfect bonus and reset the chain; unit and browser tests) |
| M3 | P3: turning Manual jump on from the pause menu did nothing until the next run | ✅ 1.9.15 (applies at once; browser test) |

## Found by regression pass N (independent full review of `src/` on v1.9.15; no P0–P2)
The jump buffer, coyote time and the 1.9.15 gap and recovery rules were reviewed and found correct. An adversarial edge-hop test on 8 segment types gave 0 false gap jumps in 5,088 landings.

| # | Issue | Status |
|---|---|---|
| N1 | P3: Restore default settings or Import while paused left the live run's Manual jump / Fast fall out of step with the settings | ✅ 1.9.16 (`applySettings` updates the live run; browser test) |
| N2 | P3 (judgement call): on "Roof openings" tunnels, jumping over a roof hole and landing on the same roof scores a gap jump and a rooftop chain landing | Kept by design: the hole is open space in the line of travel, a designed hazard like the gap between two roofs. It is not hopping in place, and each hole can be crossed only once per pass |

## Found by regression pass O (independent full review of `src/` on v1.9.16; no P0/P1)
The jump buffer and coyote logic was reviewed again and found correct apart from O1.

| # | Issue | Status |
|---|---|---|
| O1 | P3: below about 11 u/s (slow Zen, or Practice/Custom at 10 u/s) a ramp lip left with less than 3 u/s of lift did not count as a launch. A coyote jump could then be stacked on the ramp, and "Ramp launches" undercounted | ✅ 1.9.17 (leaving a ramp tile upward is always a launch; unit test at 10, 14 and 40 u/s) |
| O2 | P2: *Reset progress* also reset every setting (key bindings, graphics, audio, and accessibility such as flash reduction), although the dialog only mentioned progress | ✅ 1.9.17 (settings are kept and the dialog says so; unit test) |

## Found by regression pass P (independent full review of `src/` on v1.9.17; one P1)
The jump buffer and coyote logic was reviewed again and found correct, including ramp launches at any speed.

| # | Issue | Status |
|---|---|---|
| P1 | P1: in Zen (and invincible Practice), a fall inside a Collapsing-platforms segment was caught before the segment, but the platforms stayed collapsed, so the sphere fell into the same hole forever (Pause → Finish / Quit was the only way out) | ✅ 1.9.18 (a catch rebuilds collapsed platforms ahead, as checkpoints do; unit test; the reviewer's probe now escapes in all 8 settings, before it was stuck in 5) |
| P2 | P3: a shared `?seed=` link could be used up by Zen, Custom or Practice (which can't reproduce a course) instead of the mode it named | ✅ 1.9.18 (only linkable modes take it, and only the named one if the link names one; browser test) |
| P3 | P3: importing a save while a run was paused kept that run open, so its record, stats and XP went into the imported profile | ✅ 1.9.18 (import ends the open run without saving it; browser test) |

## Found by regression pass Q (independent full review of `src/` on v1.9.18; no P0–P2)
- **Jump system confirmed:** 14,305 random presses in five modes produced 4,179 jumps (20 coyote jumps). Every jump had a press behind it and each press gave at most one jump. No coyote jump came after a jump, a launch or a recovery.
- **Save validation:** fuzzing with 20,000 corrupted saves never threw.

| # | Issue | Status |
|---|---|---|
| Q1 | P3: the Custom card's "Best on these rules" line did not follow rule edits made on the same screen | ✅ 1.9.19 (updates live; browser test) |
| Q2 | P3: the Custom speed sliders could show a value that was clamped away (maximum below starting speed) | ✅ 1.9.19 (sliders show the effective values; browser test) |

## Found by regression pass BM (independent full review of `src/` on v1.12.46)
| # | Sev | Issue | Status |
|---|---|---|---|
| BM1 | P2 (touch) | A finger beside the track can steer the sphere under a tunnel side ramp that has started to rise; with no floor there it falls (seen when the finger switches sides mid-run) | ✅ fixed in 1.12.48 |
| BM2 | P3 (touch) | Large retargets (≈5 m, edge to edge) overshoot by 6–13 % at touch sensitivity 1 | ✅ fixed in 1.12.48 |
| BM3 | P3 | The share card stamps the day it is shared, not the run's day | ✅ fixed in 1.12.48 |

## Found by regression pass BN (independent full review of `src/` on v1.12.48)
| # | Sev | Issue | Status |
|---|---|---|---|
| BN1 | P2 (touch) | On terrace / elevated lanes, a finger on the raised side drives the sphere into the step's side face (lethal modes; the clamp's look-ahead counted the raised lane as open) | ✅ fixed in 1.12.49 |
| BN2 | P2 (touch) | The 1.12.48 aim damping slowed the response at low touch sensitivities (0.5–0.75) | ✅ fixed in 1.12.49 |
| BN3 | P3 (touch) | A hop from the edge with the finger held beside the track can land off a narrowing | ✅ fixed in 1.12.49 (rarer; a few falls remain in deliberate edge-hopping tests) |
| BN4 | P3 (mobile) | Keyboard wording left on touch-only devices (checkpoint hint, jump/fast-fall settings, How-to, Data tab) | ✅ fixed in 1.12.49 |
| BN5 | P3 (mobile) | Results buttons can wrap their labels at narrow widths | ✅ fixed in 1.12.49 |

## Found by regression pass BO (independent full review of `src/` on v1.12.49)
| # | Sev | Issue | Status |
|---|---|---|---|
| BO1 | P2 (touch) | A finger beside an elevated lane drives the sphere into the block's front face at 72+ u/s (worse at 30 fps): BN1 was incomplete | ✅ fixed in 1.12.50 |
| BO2 | P2 (touch) | Touch steering in the air reaches only ≈73 % of a retarget before a hop lands; hops on zigzags fall | ✅ fixed in 1.12.50 |
| BO3 | P2 (mobile) | The in-run mode / ghost line overlaps the score on portrait phones (Daily, Weekly, Practice, Time Trial) | ✅ fixed in 1.12.50 |
| BO4 | P3 (mobile) | At large HUD scale / text size the speedometer, combo, menu labels and results buttons overlap or spill | ✅ fixed in 1.12.50 |
| BO5 | P3 (mobile) | Developer panel on phones: no close control, ignores safe areas, mentions the ` key; "key press" in the audio note | ✅ fixed in 1.12.50 |

## Online leaderboard (v1.13.0)
| Item | Status |
|---|---|
| The online Daily board is on since 1.16.1 | e-mail sign-in links verified only by the owner's own sign-in (no inbox here); players outside the project team need custom SMTP (below) |
| Edge Function CPU time on Supabase's free plan | ✅ measured live 2026-12-18: a full 30-minute recording verified three times, 1.05–1.84 s per round trip (network, database and verification), no CPU-limit error; under Deno on the development container it took 0.33–0.53 s (v1.13.1) |
| Sign-in e-mails use Supabase's built-in mailer: team addresses only, small hourly limit for the project | owner decision: custom SMTP for other players (needs an account with an e-mail provider); until then other addresses get a clear message (1.16.0) |
| Bot-perfect plausibility check (design) | not implemented: re-simulation stops forged scores, not perfect bot inputs |
| Phase 5 (website statement "No accounts, no servers") | to change only when the board goes live |
| Sign-in e-mails can be requested by anyone with the public key (pass BW F8) | owner step before announcing the board: CAPTCHA or custom SMTP (`server/supabase/README.md` step 4); the CAPTCHA token is not sent by the client yet |
| Sign-in cannot finish where the e-mailed link opens in another browser context: an iPhone home-screen app, a mail app's own browser (pass BX b-5) | the player sees "Sign-in link ignored"; a typed e-mail code (OTP) would fix it, not built; the standalone file copy leaves online play out |
| A future Daily course can be rehearsed by setting the clock ahead (public seeds; pass BX b-4) | stated in ONLINE_LEADERBOARD.md; would need server-issued seeds |
| Sign-in links work only in the browser that asked for them (pass BV8) | by design: a link opened on another device or browser is ignored with a message |

## Found by regression pass BU (independent review of `src/` on v1.12.56) — clean (no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| BU1 | P3 (touch) | Quick jump by the older thumb handed the steering to a resting newer thumb | ✅ fixed in 1.12.57 |
| BU2 | P3 (mobile) | Pop-ups pushed below a notification beside them: off screen / into the speedometer | ✅ fixed in 1.12.57 (no pop-up when there is no room at all) |
| BU3 | P3 (mobile) | Results notifications carried into the menu | ✅ fixed in 1.12.57 |
| BU4 | P3 (design) | After a jump, a sideways slide takes the steering only once the swipe's return has ended | open — design, kept |

## Found by regression pass BT (independent review of `src/` on v1.12.55)
| # | Sev | Issue | Status |
|---|---|---|---|
| BT1 | P2 (mobile) | Phone menu notifications below the fold; lost when the menu is shown again (v1.12.55 regression) | ✅ fixed in 1.12.56 |
| BT2 | P3 (touch) | A second thumb that jumped right after taking the steering could not steer again | ✅ fixed in 1.12.56 |
| BT3 | P3 | Mode named twice in the HUD on a first Daily / Weekly run | ✅ fixed in 1.12.56 |
| BT4 | P3 | Tutorial showed only gestures on touchscreen laptops | ✅ fixed in 1.12.56 |
| BT6 | P2 (mobile) | A reload right after leaving a run could switch the back guard off for the visit, or leave the page | ✅ fixed in 1.12.56 (start-up release marks the entry; one extra back after a reload mid-run) |
| BT7 | P3 | Wide pop-up touching the speedometer, short landscape, large HUD | ✅ fixed in 1.12.56 |
| BT5 | P3 (unconfirmed) | HUD pause tap with a second finger may make no click | mitigated in 1.12.56 (pauses on touch lift); unverified on a device |

## Found by regression pass BS (independent review of `src/` on v1.12.54)
| # | Sev | Issue | Status |
|---|---|---|---|
| BS1 | P2 (mobile) | In-panel notifications push Retry below the fold on landscape phones (v1.12.54 regression) | ✅ fixed in 1.12.55 |
| BS2 | P3 (mobile) | A notification on the phone menu covers the logo and Play | ✅ fixed in 1.12.55 |
| BS3 | P3 | A notification arriving after a pop-up covers it | ✅ fixed in 1.12.55 |
| BS4 | P3 (design) | Newest-only notifications in phone runs; pause-panel notifications not re-shown; no re-placement on rotation | open — design, kept |

## Found by regression pass BR (independent review of `src/` on v1.12.53)
| # | Sev | Issue | Status |
|---|---|---|---|
| BR1 | P2 (touch) | A back during the crash animation throws the run away unrecorded (v1.12.53 regression) | ✅ fixed in 1.12.54 |
| BR2 | P3 | A dead back press on the menu after a reload mid-run | ✅ fixed in 1.12.54 |
| BR3 | P3 (touch) | Steering finger lifts with two pending fingers: the older takes over | ✅ fixed in 1.12.54 |
| BR4 | P3 | Keyboard labels on phones that report hover | ✅ fixed in 1.12.54 (CSS media query; not reproducible in Chromium) |
| BR5 | P3 (mobile) | Notifications cover results / pause buttons on phones | ✅ fixed in 1.12.54 (inside the panel) |
| BR6 | P3 (mobile) | In-run notifications cover pop-ups | ✅ fixed in 1.12.54 |
| BR7 | P3 | Studio lock button 36 px on touch screens | ✅ fixed in 1.12.54 |

## Found by regression pass BQ (independent review of `src/` on v1.12.52)
| # | Sev | Issue | Status |
|---|---|---|---|
| BQ1 | P2 (touch) | A back on the pause screen uses up the guard; the next back in the resumed run leaves the page | ✅ fixed in 1.12.53 |
| BQ2 | P3 | One dead back press after a run | ✅ fixed in 1.12.53 |
| BQ3 | P3 (touch) | Three fingers: an older resting finger takes the steering from a newer one | ✅ fixed in 1.12.53 |
| BQ4 | P3 (touch) | A thumb that swiped can never steer while the other stays down | ✅ fixed in 1.12.53 |
| BQ5 | P3 (touch) | A slow drift that comes to rest never takes over | ✅ fixed in 1.12.53 |
| BQ6 | P3 (touch) | A second finger retargets after 0.16 s, not at once | open — trade-off with BP1, owner decision |
| BQ7 | P3 (mobile) | Notifications over the score (runs) and the headline (results); 38 px studio buttons | ✅ fixed in 1.12.53; BQ7-n resolved in 1.12.54 (BR5) |

## Found by regression pass BP (independent full review of `src/` on v1.12.51)
| # | Sev | Issue | Status |
|---|---|---|---|
| BP1 | P2 (touch) | A jump swipe by a second thumb pulls the sphere 1.8–3.4 m toward it (the newest finger took the steering at once) | ✅ fixed in 1.12.52 |
| BP2 | P2 risk (touch) | System back gestures (Android gesture navigation, iOS edge swipe) can leave the page mid-run | ✅ fixed in 1.12.52 (back pauses the run; the iOS home gesture cannot be intercepted) — needs a real-device check |
| BP3 | P3 (mobile) | Countdown hint over the score lines on short landscape phones; pop-ups over the score at 160 % HUD | ✅ fixed in 1.12.52 |
| BP4 | P3 (mobile) | The mode line's ellipsis cuts off the ghost gap | ✅ fixed in 1.12.52 |
| BP5 | P3 (touch) | Coming down from a high flight, the sphere can be steered into a raised lane's side face (2 of 36 terrace runs with hops) | ✅ fixed in 1.12.52 |
| BP6 | P3 | Touch-only detection rests on `(hover: none)`; a phone reporting hover shows buttons and the button option | ✅ fixed in 1.12.52 (not reproducible in Chromium; logic tested with stubbed media queries) |
| BP7 | P3 (design) | On phones the speedometer and combo sit in the bottom corners, where a thumb may rest | open — design choice, kept |

## Refinement round 1 (v1.14.0)
| Issue | Impact | Status |
|---|---|---|
| An iPhone home-screen app has its own storage, separate from Safari's | progress made in Safari does not appear in the home-screen app until it is copied over (Settings → Data: Copy save data, then Import pasted data); the in-game hint says so | by design (iOS); documented |
| Speed streaks are 1-pixel lines (WebGL line width) | on a high-density phone screen they are faint | 🟡 needs a real-device look; thin quads would cost more |
| The new lighting and hazard looks were judged only from container screenshots | colours on an OLED phone may differ | 🟡 needs a real-device look |
| Mid-ground towers (1.15.0) were judged only from container screenshots | their look and cost on a phone are unverified | 🟡 needs a real-device look |
| Studio palette swatches (28 px), gradient-stop chips (30 px) and the hue slider (22 px tall) are below 44 px on phones (pass BY b-4); range sliders were 28 px (pass BZ b-7) | harder to hit on a phone | fixed in 1.14.1: swatches, chips, the hue bar and range sliders are all 44 px on touch screens, and `tests/layout.js` holds them to it |
| Leaderboards → Daily "On this device" lists runs of every day under the online "today" heading; at 375 px the date column is scrolled out (pass BY b-8) | confusing labels | fixed in 1.14.1 (heading) |
| Warning diamonds were judged by colour rules, not on screen; the 1.14.1 candidate's substitute colour read worse against the track on 5 presets (pass CA a-1, P2) | diamonds harder to see on the default theme | fixed in 1.14.1: two-tone diamonds, measured on screen by a browser test (software rendering; a real phone may differ) |
| Online board names are capped at 12 characters at phone widths; long names with the same start look alike (pass CA b, P4) | cosmetic | ✅ 1.17.9: the name takes the room the other columns leave, at every width |
| Online client: `save()` writes the whole queue; a tab that missed storage events could overwrite a run another tab queued (pass CA b, P4, latent; re-found as P3 by pass CK b) | only once the leaderboard is live; rare | fixed in 1.15.3 (the queue is merged on every save; `tests/onlinerace.js`) |
| `iosBrowser()` cannot tell Safari views inside other apps (Slack, Reddit…) from Safari: same user agent, and they have no Add to Home Screen (pass CB b-S2) | the hint may show where it cannot be followed; it says "In Safari, …" | accepted (not detectable) |
| Settings → Data printed a stray "null" under "Download standalone HTML" (1.14.0–1.14.1, pass CC b-1, P3) | visible text glitch on every browser but iPhone Safari | fixed in 1.15.0; `tests/layout.js` fails on stray null/undefined/NaN text |
| Signing out with an expired access token left the tab signed in (pass CC b, latent P2) | only once the leaderboard is live | fixed in 1.15.0 (tested; the test server now revokes the refresh token on logout, as the real one does) |
| Towers popped in at "Go!" after a countdown and, on curves, at the far end of the drawn track (pass CC a-1/a-2, P3) | brief visible pop-ins | fixed in 1.15.0 (start-of-run generation + per-tower fade-in; browser test) |
| A 403, or a 200 without an id, from the auth service's user look-up ends the look-up until a reload (pass CC b, P4, latent) | sending and renaming wait for a reload | open: the session is refreshed on 403 first; a second refusal is a broken session |
| A tower hides when the sphere comes near it, so a sphere flying off the side can make one vanish in view; on Automatic a drop to Ultra Low removes all towers at once (pass CC a, P4) | cosmetic, rare | open — by design (as the skyline) |
| On tight curves a few towers fade in at 50–100 m where the fog alone would already show them about 30–50 % (pass CD a-P4-1) | they "materialise" over a few frames (no frame-to-frame jump over 15 %) | open — by design: the alternative is a pop |
| Moving platforms looked like ordinary tiles in many themes (D1) | harder to time a landing | improved in 1.15.2: direction chevrons (browser test; not checked on a phone) |
| A token refresh answering after another tab's sign-in to another account mixed the two (runs sent as the wrong account); deleting the account before it was known could delete another tab's account (pass CK b, latent P2 ×2) | only once the leaderboard is live | fixed in 1.15.3 (`tests/onlinerace.js`, failing on 1.15.2) |
| Email-link sign-in cannot finish in the iPhone/iPad Home Screen app or in a page embedded from another site (separate storage) (pass CK b-P3) | sign-in impossible there | 1.15.3: the panel says so instead of offering it; a typed one-time code would fix it (changes the owner's Supabase setup: owner decision) |
| A submission without `sim` (the pre-1.15.1 format) is checked by course version only; no such page was ever live (pass CK b-P4) | none: the server's own re-simulated score counts | accepted; can be made mandatory at the first live deployment |
| Undo of a gradient-stop move re-sorts the stops; the picker keeps its index and may then show a neighbouring stop (pass CK b-P4) | the picker shows another stop's colour after an undo | open (cosmetic) |
| Another tab's newer sign-in could be saved over by a tab that had not seen it yet (runs sent as the wrong account) (pass CL b-P2, latent) | only once the leaderboard is live | ✅ 1.15.4; `tests/onlinerace.js` CL P2 cases |
| A run queued before the account was known stayed unsent after signing in again (pass CL b-P3, latent) | only once the leaderboard is live | ✅ 1.15.4: such a run is sent by the next sign-in whose account is known when its own sign-in was replaced by a new sign-in; after an explicit sign-out it stays with that account if known, else it is given up (pass CM b-P3, Unreleased) |
| Online: with storage full, the send lease cannot be written, so two tabs may both send a run (pass CN b-P4) | latent; the server keeps the best, it costs rate limit | accepted: refusing to send at all while storage is full would strand runs |
| Studio editor at 568×320 (the smallest landscape phone size) is 142 px tall: the 150 px colour square scrolls a little inside it (pass CN b-P4) | cosmetic | open; `tests/layout.js` checks min(140 px, 40 %) so the stacked layout (80 px) cannot return |
| The online tests run every timer as a no-op and drop storage events for all tabs at once; the mock does not model Supabase's refresh-token reuse interval (pass CM b, test gaps) | retry and delayed paths are covered by `tests/onlineclient.js` only | open |
| Two tabs that each queue a run for the same Daily at the same moment can both keep one waiting (pass CL b-P4) | harmless: each is verified, the board keeps the best | accepted |
| A Mac Safari Dock web app keeps its own storage like the iPhone Home Screen app | sign-in links cannot finish there | ✅ 1.15.4: the Online panel says so; not checked on a real Mac |
| Online: Daily board title and day do not roll over at midnight while the board is open; the display name field does not save on Enter (pass CK b-P4) | cosmetic | open |
| `track.js`: `routeOff` in the roofobs plan is unused; the shutter loop re-rolls its bound each iteration (deterministic; changing it would change courses); `_lastSpin` not reset on a new run (pass CK a-P4) | none / invisible | accepted (course-changing edits would break ranked replays) |
| Leaderboard server and page could run different game logic; runs then refused and deleted (pass CG b1, latent P2) | only once the leaderboard is live | fixed in 1.15.1 (`SIM_REV` handshake; runs wait for a server update). Owner step each release: redeploy the Edge Functions whenever anything under `server/supabase/functions/` changed, and `db push` when `migrations/` changed (see server/supabase/README.md, "Every release afterwards") |
| Speed streaks faint on high-density screens (1 device-pixel lines) | cosmetic | fixed in 1.15.1 (ribbons of a fixed CSS width; browser test, not checked on a phone) |
| In Customise the orbiting camera sees towers leave the drawn track behind the sphere (pass CF a-F2, P4) | cosmetic, studio only; the panel covers most of it | partly fixed in 1.15.0 (40 m fade-out; they still disappear, fainter) |
| Developer tool "Spawn next": with towers on the track is generated 340 m further ahead, so a forced segment arrives later (pass CD a-P4-3) | developer tool only | open |
| Online board at 375–390 px: a 12-character name with " (you)" and a score of 1,000,000 or more pushes the score column out of view (pass CD b-P4-3) | scrolls sideways; realistic Daily scores fit | ✅ 1.17.9: the board never scrolls sideways; the name gives way and its tag wraps (browser test) |
| `tests/layout.js` does not check horizontal reach inside `.scroll` boxes, so column clipping in scrolling tables is not caught (pass CD b) | test gap | ✅ 2.3.1 for Statistics and Records (`tables-fit`) |
| A platform outage (gateway 502/503/504, a boot error during a redeploy) gave up queued runs after four answers (pass CO b-2, latent P3) | only once the board is live | ✅ 1.16.0: only the function's own error on a run, or the 546 resource limit, counts toward giving it up |
| `serve.ts` (Edge Function wrapper) is only type-checked (Deno) in the automated tests | ✅ 1.16.0: executed live (401/400/409/422/200 paths, deletion); `serverKey` is unit-tested under Deno |
| A board already on screen is not refreshed after a submission (the next opening fetches it) (pass CB b-L10) | latent | ✅ reloaded after a submission since 1.17.4 |
| All drawn towers change shape together at a biome blend, as the skyline does (pass CB a-P4-3) | cosmetic | accepted |
| Online client: the real auth service's status codes (401 vs 403) are not verified against a live project (pass CA b) | latent | 403 from the auth service is now handled like 401; to confirm on go-live |

## Reported from a physical iPhone (2026-12-17)
| # | Sev | Issue | Status |
|---|---|---|---|
| IP1 | P1 (mobile) | Main menu title / Play cut off under the browser bar; Daily and Tip cards overlapping the menu; keyboard labels on a phone; every screen audited | ✅ fixed in 1.12.47 (verified in browser emulation; awaiting confirmation on the device) |

## Found by regression pass BL (independent full review of `src/` on v1.12.45)
| # | Sev | Issue | Status |
|---|---|---|---|
| BL1 | P2 (touch) | At low gravity and high speed (Custom / Practice) a finger beside the track could steer the sphere off before big jumps (regression from the BK1 fix) | ✅ fixed in 1.12.46 |
| BL-n1 | note (touch) | The first touch was mapped through the full follow camera for one frame | ✅ fixed in 1.12.46 |
| BL-n2 | note (touch) | A still finger auto-pauses Custom and Practice after 30 s too (they are idle modes like Zen) | Accepted (by design since 1.12.45) |
| BL-n3 | note (touch) | A finger held through a Practice crash kept steering after the checkpoint restore | ✅ fixed in 1.12.46 |

## Found by regression pass BK (independent full review of `src/` on v1.12.44)
| # | Sev | Issue | Status |
|---|---|---|---|
| BK1 | P1 (touch) | At 65–90 u/s a finger held beside the track could throw the sphere off at zigzags (the clamp's window passed faster than the controller responds) | ✅ fixed in 1.12.45 (window looked at from 0.15 s ahead; 0 falls in 34 long runs) |
| BK2 | P3 (touch) | A tap begun during the crash animation could press a results-screen button | ✅ fixed in 1.12.45 |
| BK3 | P3 (touch / Zen) | A still finger never counted as idle in Zen | ✅ fixed in 1.12.45 |

## Found by regression pass BJ (independent full review of `src/` on v1.12.43)
| # | Sev | Issue | Status |
|---|---|---|---|
| BJ1 | P2 (touch) | Mirror World plus touch could steer the sphere off the track (the target was clamped before being mirrored) | ✅ fixed in 1.12.44 |
| BJ2 | P3 (touch) | The partial-follow touch camera carried over to the menu and later runs | ✅ fixed in 1.12.44 |
| BJ3 | P3 (touch) | During play the drawn sphere drifted from a held finger (95th percentile up to 36 px) | ✅ improved in 1.12.44 (7–24 px); the remaining drift comes from the camera easing and is accepted |
| BJ-n1 | note (touch) | Under a roof the camera anchor is chosen from the sphere's own row, so it switches at a tunnel's ends while the camera eases after it | Accepted (eased; no clipping observed, not measured) |
| BJ-n2 | note (touch) | A finger over the hole between split lanes or islands targets the hole (the clamp keeps targets within a row's outer extent) | Accepted (that is where the finger points) |

## Found by regression pass BI (independent full review of `src/` on v1.12.42)
| # | Sev | Issue | Status |
|---|---|---|---|
| BI1 | P1 (touch) | The sphere was not drawn under the finger: the camera follows the sphere sideways, so it stayed near the screen's middle | ✅ fixed in 1.12.43 (partial camera follow while touch steers; the mapping solves for the sphere under the finger, frame-rate aware) |
| BI2 | P2 (touch) | A finger beside the track could steer the sphere off at narrowings, ramps and moving platforms | ✅ fixed in 1.12.43 (narrowest stretch ahead, moving tiles predicted, larger margin) |
| BI3 | P3 (touch) | The touch controller overshot by 13–35 % in the air | ✅ fixed in 1.12.43 (gain follows the real air / sensitivity response) |
| BI4 | P3 (touch) | Touch times could mix event time stamps and `performance.now()` | ✅ fixed in 1.12.43 (one clock) |
| BI-n1 | note (touch) | In landscape the track covers the middle of the screen, so only that part steers precisely; a finger farther out holds the sphere at the edge | Accepted (that is where the track is drawn) |

## Found by regression pass BH (independent full review of `src/` on v1.12.41)
| # | Sev | Issue | Status |
|---|---|---|---|
| BH1 | P2 (touch) | After a swipe, the opposite swipe from the same finger was lost until it went back past the swipe's start (the BG1 fix was too strict), e.g. a jump after fast-falling onto a platform | ✅ fixed in 1.12.42 (the opposite direction also returns after 0.45 s settled on the ground) |
| BH2 | P3 (robustness) | Effect / event queues could replay after an exception in a step | ✅ fixed in 1.12.42 (cleared before every step) |
| BH-n1 | note (leaderboard) | Runs over 30 min are not recorded to the end; verifying a full 30-min recording took 1.0–1.2 s in Node (2 s free-tier budget); pauses are not in the recording | Phase 4: mark full recordings unrankable, measure on the Edge Function |
| BH-n2 | note (touch, 1.12.42) | With absolute steering, a very wide Custom track can be wider than a portrait screen at the sphere's depth; its outermost strips are then out of a finger's reach (keyboard / arrows still reach them) | Accepted |

## Found by regression pass BG (independent full review of `src/` on v1.12.40; touch gestures)
| # | Sev | Issue | Status |
|---|---|---|---|
| BG1 | P1 (touch) | Re-centring the thumb after a fast-fall swipe held to landing jumped; a jump swipe's return after a ~0.2 s pause fast-fell in the air (the hold / turn-back exits of the BF1 return block re-enabled the opposite direction) | ✅ fixed in 1.12.41 (opposite direction off until back past the swipe's start) |
| BG2 | P3 (touch) | A rebound of 0.15 swipe lengths at a flick's turn ended the return block | ✅ fixed in 1.12.41 (same change) |
| BG3 | P3 (touch feel) | Whether a pause counted as a hold depended on the event rate and the next stroke's shape | ✅ fixed in 1.12.41 (holds no longer re-enable the opposite direction) |
| BG-n | note | A resting second finger drifting slower than ~73 px/s never takes over after the steering finger lifts; "vs previous run" compares Zen runs at different Zen speeds | Accepted: by design |

## Found by regression pass BF (independent full review of `src/` on v1.12.39; touch gestures)
| # | Sev | Issue | Status |
|---|---|---|---|
| BF1 | P2 (touch) | A swipe's return could still swipe after a short dwell, a slow frame, a jitter step or at low event rates (BE3 fix incomplete) | ✅ fixed in 1.12.40 (position-based return block) |
| BF2 | P2 (touch) | At high sensitivity a second finger's landing slip took over and flipped steering (BE1 fix incomplete) | ✅ fixed in 1.12.40 (absolute takeover floor, 80 ms landing grace) |
| BF3 | P3 (touch) | Jittery swipes missed at 120–240 Hz | ✅ fixed in 1.12.40 (straight-line stroke test) |
| BF4 | P3 (touch feel) | Full lock out of reach at the lowest sensitivity | ✅ fixed in 1.12.40 (deflection capped at ¼ of the short side) |
| BF-n | note | A thumb kept down through pause / resume does not steer until lifted (pause clears touch state) | Accepted: intended |

## Found by regression pass BE (independent full review of `src/` on v1.12.37; touch gestures)
| # | Sev | Issue | Status |
|---|---|---|---|
| BE1 | P1 (touch) | A resting second finger that slipped a few pixels took the steering; steering could then flip | ✅ fixed in 1.12.39 (takeover needs a deliberate recent sideways move) |
| BE2 | P2 (touch) | Another finger's flick took the steering; lifting it dropped steering while the thumb held it | ✅ fixed in 1.12.39 |
| BE3 | P3 (touch) | A down swipe followed by a slower return could jump, even on the ground | ✅ fixed in 1.12.39 (a return stroke never swipes) |
| BE4 | P3 (touch) | A repeated sample or one stray step mid-swipe cancelled it | ✅ fixed in 1.12.39 |
| BE-n | notes | Rotation mid-drag not released; settings touch line not live | ✅ addressed in 1.12.39 |
| TD-CI2 | P3 (tests) | v1.12.37 CI: CDP touch-profile swipes did not jump on the runner (timestamps not honoured, slow dispatch) | ✅ fixed in 1.12.39 (swipes dispatched in the page) |
| TD-CI3 | P3 (tests) | v1.12.39 CI (and its re-run): the pause-screen resize test waited only 10 s for the window to resize (passing runs already took 12–18 s); its failure left the page at phone size, failing the fullscreen test after it | ✅ fixed after 1.12.39 (test-only: 30 s waits, viewport always restored, fullscreen test starts at desktop size) |

## Found by regression pass BD-b (second independent review of `src/` on v1.12.36, parallel session)
| # | Sev | Issue | Status |
|---|---|---|---|
| — | P1 | A second finger took over the steering (same as BD2) | ✅ fixed in 1.12.37 |
| BD-b1 | P3 (settings) | On-screen buttons: Never still showed ▲ / ▼ on touch devices | ✅ fixed in 1.12.38 |
| BD-b2 | P3 (records UX) | Practice "vs previous run" compared different Practice setups | ✅ fixed in 1.12.38 (Practice never compared) |

## Found by regression pass BD (independent full review of `src/` on v1.12.36; touch gestures)
| # | Sev | Issue | Status |
|---|---|---|---|
| BD1 | P1 (touch) | A canvas swap (Automatic quality) mid-drag latched steering | ✅ fixed in 1.12.37 (the old canvas forwards its fingers' events) |
| BD2 | P2 (touch) | A resting second finger took over steering and kept it after the steering finger lifted | ✅ fixed in 1.12.37 |
| BD3 | P2 (touch) | A swipe with a sideways arc flipped steering (worse at high sensitivity) | ✅ fixed in 1.12.37 (steering holds during a vertical stroke) |
| BD4 | P3 (touch feel) | Reversal snapped through neutral | ✅ fixed in 1.12.37 (eased reversal) |
| BD5 | P3 (touch) | One late move event after a pause counted as a swipe | ✅ fixed in 1.12.37 (stroke measured within the window, interpolated) |
| BD6 | P3 (touch) | A flick's return stroke triggered the opposite action | ✅ fixed in 1.12.37 (0.25 s lock) |
| BD7 | P3 (text) | No-Jump Challenge hint mentioned jumping | ✅ fixed in 1.12.37 |
| BD-n | notes | Touchscreen laptops lost the arrows; touchcancel did not clear everything; dead touch state; BC4 also applied to falls | ✅ addressed in 1.12.37 |

## Found by regression pass BC (independent full review of `src/` on v1.12.35; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| BC1 | P3 (records UX) | "vs previous run" compared different competitions (Time Trial lengths, Custom courses, days, weeks, developer-tool runs) | ✅ fixed in 1.12.36 (competition key stored; dev runs never compared) |
| BC2 | P3 (settings) | Error screen's "Reset settings and reload" erased mode setups and replayed the tutorial | ✅ fixed in 1.12.36 (shared with Restore defaults) |
| BC3 | P3 (state) | "This session" statistics survived Reset progress and Import | ✅ fixed in 1.12.36 (new session) |
| BC4 | P3 (cosmetic) | Decorations hidden around the invisible sphere after a crash | ✅ fixed in 1.12.36 |
| TD-CI | P3 (tests) | Touch-branch CI: a swipe's fast fall ended one frame after landing (a slow runner checked within 100 ms) | ✅ fixed in 1.12.36 (ends when grounded; test waits) |
| TD-real | — | Touch gestures (drag, swipe up / down) tested only with emulated touch in Chromium; no real iPhone (Safari) or Android device | 🟡 needs a real-device check |

## Found by regression pass BB (independent full review of `src/` on v1.12.34; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| BB1 | P3 (cosmetic) | A warning diamond's top tip could poke up to 5 cm into a sphere passing just above it (BA1 used the width, not the height) | ✅ fixed in 1.12.35 (full height) |
| BB2 | P3 (state) | Restore default settings / Import kept a lowered Automatic quality tier | ✅ fixed in 1.12.35 (restart from first tier) |
| BB3 | P3 (achievement) | *Gravity Wins* ("fall off") also unlocked on an early crash | ✅ fixed in 1.12.35 (needs a fall) |
| BB-note1 | P3 (UX) | "vs previous run" compared runs of different modes | ✅ fixed in 1.12.35 (same mode only) |
| BB-note2 | — | Statistics "This session → Best score" includes Custom runs while the menu's Personal best does not (AK2 design) | ⬜ accepted, documented |
| BB-note3 | — | With manual jump off, a rooftop ramp in Classic/Custom can lead to a roof face that needs a jump; the ground route stays safe and No-Jump rules avoid these routes | ⬜ accepted (design), documented |

## Found by regression pass BA (independent full review of `src/` on v1.12.33; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| BA1 | P3 (cosmetic) | Hurdling sphere passed through the obstacle warning diamonds | ✅ fixed in 1.12.34 (not drawn while touched) |
| BA2 | P3 (cosmetic) | The ghost passed through open-tunnel arches (the AZ1 check covered only the player) | ✅ fixed in 1.12.34 (ghost included) |
| BA3 | P3 (robustness) | Duplicate seen-theme / seen-mode entries in an imported save counted toward achievements | ✅ fixed in 1.12.34 (deduplicated; real modes only) |
| BA4 | P3 (UX) | Restore default settings also erased the Custom course and Practice setup | ✅ fixed in 1.12.34 (mode setups kept; dialog says so) |
| BA-CI | P3 (tests) | The new pass AZ browser test failed on CI only (arch size read before the row was drawn) | ✅ fixed in 1.12.34 (row drawn first) |
| BA-note | — | A Practice checkpoint restore keeps the run's shard and bonus totals, so replaying a stretch adds to Practice results and 0.25× XP; nothing is recorded | ⬜ accepted, documented |

## Found by regression pass AZ (independent full review of `src/` on v1.12.32; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AZ1 | P3 (cosmetic) | Open-tunnel arches sized for a normal jump only: a hop off a rising ramp, or a sideways exit, passed through them | ✅ fixed in 1.12.33 (reachable-apex sizing; an arch touching the sphere is not drawn) |
| AZ2 | P3 (display) | Share card/text, Previous run and speed-slider labels still rounded speeds up | ✅ fixed in 1.12.33 (round down everywhere) |
| AZ3 | P3 (state, Practice only) | A checkpoint restore kept the combo and rooftop chain | ✅ fixed in 1.12.33 (reset) |
| AZ-CI | P3 (tests) | Three browser tests failed on the CI runner only (fullscreen sleep, resize timing, fast-fall terrain ratio) | ✅ fixed in 1.12.33 (event waits; deterministic check in unit suite) |
| AZ-note | — | Custom with gravity 0.4, jump height 3 near top speed: with Fast fall off, a "jump up" ledge can carry the sphere over the whole roof (non-lethal, optional route) | ⬜ accepted, documented |

## Found by regression pass AY (independent full review of `src/` on v1.12.31; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AY1 | P3 (cosmetic) | Ghost froze during the death animation while the track moved on | ✅ fixed in 1.12.32 (hidden after a crash) |
| AY2 | P3 (cosmetic) | Crash sample stored at the next 0.1 s mark: the ghost braked before its crash spot | ✅ fixed in 1.12.32 (crash time saved, optional field) |
| AY3 | P3 (display) | Rounded speeds/progress showed targets (320 km/h, 60 / 60) before they were reached | ✅ fixed in 1.12.32 (round down) |
| AY4 | P3 (fairness, minor) | Combo window counted per frame after all steps: frame-rate dependent | ✅ fixed in 1.12.32 (per step) |
| AY5 | P3 (cosmetic) | Open-tunnel arches dipped to the track edge; the sphere passed through them | ✅ fixed in 1.12.32 (wider, clear the highest jump) |

## Found by regression pass AX (independent full review of `src/` on v1.12.30; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AX1 | P3 (cosmetic) | HUD ghost gap kept changing during the fall-death animation | ✅ fixed in 1.12.31 (no gap after a crash) |
| AX2 | P3 (cosmetic) | Ghost x/h sampled at the end of the frame: up to 0.4 m off its line with frame jitter | ✅ fixed in 1.12.31 (sampled every physics step) |
| AX3 | P3 (developer tools) | Steering ramp on the frame clock: 3× faster in slow motion | ✅ fixed in 1.12.31 |
| AX4 | P3 (cosmetic) | A crashed record's ghost stopped up to ~7 m short of the crash | ✅ fixed in 1.12.31 (final sample at the crash) |
| AX-CI | P3 (CI infrastructure / test) | v1.12.30 CI: browser install hit an apt 403 on the runner (transient; the re-run installed it), then the AM resize test compared the camera aspect with the window, not the game container | ✅ test fixed in 1.12.31; the apt error was GitHub-side |
| AX-note | — | Touch: blur clears left/right but not the touch id map; a touch that never gets touchend might re-apply steering. Not reproducible without a real device | 🟡 1.12.36: blur, pause, run start and touchcancel now clear every touch (emulated test); real-device check still open |

## Found by regression pass AW (independent full review of `src/` on v1.12.29; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AW1 | P3 (cosmetic) | Time Trial countdown one tenth low at some exact tenths (float error in limit − elapsed) | ✅ fixed in 1.12.30 |
| AW2 | P3 (Practice) | Checkpoint restore replayed the crash frame's unsimulated time | ✅ fixed in 1.12.30 |
| AW3 | P3 (cosmetic) | A ghost past its 10-minute recording cap parked on the track | ✅ fixed in 1.12.30 (hidden) |
| AW4 | P3 (achievements) | A fall into the void counted as air time | ✅ fixed in 1.12.30 (landed flights only) |
| AW-note | — | Practice keeps its bonus across checkpoint restores while shards reset, so a repeated stretch adds bonus XP at bonus/160 (tiny, needs active play) | accepted: Practice XP is already ×0.25 and per-run |

## Found by regression pass AV (independent full review of `src/` on v1.12.28; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AV1 | P3 (developer tools) | Air time and the combo window ran on the frame clock: wrong in slow motion | ✅ fixed in 1.12.29 (physics steps) |
| AV2 | P3 (cosmetic / achievement edge) | From AU: the summed physics clock drifted below exact tenths (20.0 s shown as 19.9) | ✅ fixed in 1.12.29 (rounded to a microsecond) |

## Found by regression pass AU (independent full review of `src/` on v1.12.27; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AU1 | P3 (cosmetic) | HUD ghost gap read the previous frame's ghost: "1 m ahead" on the same line at 60 Hz; stale gap on the first frame of a restart | ✅ fixed in 1.12.28 |
| AU2 | P3 (fairness, minor) | Time Trial ended on the frame clock: the last step (~0.7 m) depended on the refresh rate | ✅ fixed in 1.12.28 (run clock = physics clock) |
| AU3 | P3 (records, minor) | A crash could add up to one frame of post-crash time to the run | ✅ fixed in 1.12.28 |
| AU-CI | P3 (test infrastructure) | CI for v1.12.27 failed: the new ghost test rendered every frame (138 s) and the AM resize test slept a fixed 250 ms | ✅ fixed in 1.12.28 (no drawing in long physics tests; wait for the resize) |

## Found by regression pass AT (independent full review of `src/` on v1.12.26; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AT1 | P3 (cosmetic) | Ghost timed on the frame clock but positioned from physics: up to ~0.7 m off at a different refresh rate | ✅ fixed in 1.12.27 (physics clock) |

## Found by regression pass AS (independent full review of `src/` on v1.12.25; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AS1 | P3 (generator) | Chain-tunnel roof gaps (min 4 m) could not be jumped at ~10 u/s, gravity ×2, jump 0.8–0.9 m (Practice/Custom only; not lethal, the route dropped to the floor) | ✅ fixed in 1.12.26 (1-row gaps when 2 rows cannot be cleared; other courses unchanged) |
| AS2 | P3 (developer tools) | Route view and its button disagreed on a ranked run's results | ✅ fixed in 1.12.26 |
| AS3 | P3 (developer tools) | Route view drawn in the Studio preview | ✅ fixed in 1.12.26 |
| AS4 | P3 (developer tools) | The developer key threw a TypeError without WebGL | ✅ fixed in 1.12.26 |
| AS5 | P3 (developer tools) | Tools used on a crashed Practice run's results were not marked after reopening it | ✅ fixed in 1.12.26 |
| AS6 | P3 (achievements) | A failed theme-code copy still counted as shared | ✅ fixed in 1.12.26 |

## Found by regression pass AR (independent full review of `src/` on v1.12.24; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AR1 | P3 (developer tools) | `?debug=1` turned the tools on without showing the panel | ✅ fixed in 1.12.25 |
| AR2 | P3 (developer tools) | A ranked run left the tools on but hidden; the key switched them off silently; the route view and its button disagreed on the menu; the Settings label went stale | ✅ fixed in 1.12.25 |
| AR3 | P3 (cosmetic) | During a fall death the sphere's shadow used the frozen physics clock while moving platforms used the render clock | ✅ fixed in 1.12.25 |
| AR-CI | P3 (test flakiness) | CI for v1.12.24 failed two real-input jump tests ("fast fall shortens the flight", "gamepad A and D-pad up jump"); the re-run passed 71/71 and they pass locally. They measure hops of about 0.25 s with real frames, so a slow runner can tip them | ⬜ monitored; make them less timing-dependent if it recurs |

## Found by regression pass AQ (independent full review of `src/` on v1.12.23; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AQ1 | P3 (cosmetic) | From AP1: when a run ended with the sphere alive, a collapsing tile could fall away from under it behind the results | ✅ fixed in 1.12.24 (render clock only after a crash) |
| AQ2 | P3 (developer tools) | Returning to the menu hid the developer panel but left it on | ✅ fixed in 1.12.24 |

## Found by regression pass AP (independent full review of `src/` on v1.12.22; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AP1 | P3 (cosmetic) | From the 1.12.6 Z1 fix: moving obstacles and falling tiles froze at death (crash animation, behind results) | ✅ fixed in 1.12.23 (render clock after a run; physics unchanged) |
| AP2 | P3 | Practice checkpoint restore reset the run's top speed | ✅ fixed in 1.12.23 |
| AP3 | P3 (developer tools) | Closing the developer panel left the route-view flag on | ✅ fixed in 1.12.23 |
| AP-note | — | Cmd release (AO1) may also drop a still-held steering key on real macOS | ℹ️ known limitation, documented; dropped is safer than stuck; needs real-Mac verification |

## Found by regression pass AO (independent full review of `src/` on v1.12.21; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AO1 | P3 (P2 for an affected Mac setup) | From AN1: on macOS a key released while Cmd is held sends no keyup, so steering / fast fall could stick | ✅ fixed in 1.12.22 (releasing Cmd releases held keys; not verified on real macOS) |
| AO2 | P3 | From AN2: Restart with the graphics lost counted a restart without restarting | ✅ fixed in 1.12.22 |
| AO3 | P3 | From AN2: Restart during the crash animation with the graphics lost left the game in its crash state without results | ✅ fixed in 1.12.22 |
| AO4 | P3 | Developer toggle (\`) fired on auto-repeat, with modifiers and when \` was bound to an action | ✅ fixed in 1.12.22 |

## Found by regression pass AN (independent full review of `src/` on v1.12.20; no P0–P1)
| # | Sev | Issue | Status |
|---|---|---|---|
| AN1 | P2 | Regression from 1.12.19 (ALb1): keys bound to Ctrl / Alt / Cmd did nothing, and steering was ignored while a modifier was held | ✅ fixed in 1.12.21 |
| AN2 | P3 | ALb3 incomplete: resuming or starting a run while the graphics context was lost played blind | ✅ fixed in 1.12.21 (refused until restored) |
| AN3 | P3 | Practice checkpoint restore kept the old idle window, so Practice could auto-pause a second later | ✅ fixed in 1.12.21 |
| AN4 | P3 (generator / docs) | On-route rooftop hurdles only fit at slow fixed speeds; the code comment implied they appear in ranked runs | ✅ documented in 1.12.21; generation deliberately unchanged (no course, seed or ghost changes) |

## Found by regression pass AM (independent full review of `src/` on v1.12.18; no P0–P1)
| # | Sev | Issue | Status |
|---|---|---|---|
| AM1 | P2 (integrity) | Unattended invincible Practice runs earned XP and levels (Practice not in the idle rule) | ✅ fixed in 1.12.20: Practice auto-pauses after 30 s idle |
| AM2 | P3 | No-Jump could generate the "jump up" rooftop route, which cannot be finished without jumping (ground route always safe) | ✅ fixed in 1.12.20 (variant excluded in No-Jump; older No-Jump ghosts retired) |
| AM3 | P3 (cosmetic) | Resizing / rotating on the pause screen kept the old FOV until Settings or resume | ✅ fixed in 1.12.20 |

## Found by regression pass AL-b (second independent full review of `src/` on v1.12.17, run in parallel with pass AL; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| ALb1 | P3 (input) | Ctrl/Cmd/Alt + a bound key ran the game action and blocked the browser shortcut (reload, find, print, copy) | ✅ fixed in 1.12.19 |
| ALb2 | P3 (setting) | "Ghost of your best run" toggle had no effect until the next run | ✅ fixed in 1.12.19 |
| ALb3 | P3 (state) | A lost WebGL context froze the picture while the run kept going | ✅ fixed in 1.12.19 (auto-pause) |
| ALb4 | P3 (accessibility) | Gamepad menu navigation could not change sliders or open collapsed sections | ✅ fixed in 1.12.19 |
| ALb5 | P3 | `?seed=` / `mode` / `tt` link parameters re-applied on every reload, overwriting the Time Trial duration | ✅ fixed in 1.12.19 (consumed once) |

Note from the review, not a defect: `run.log` (modes.js) is written but never read.

## Found by regression pass AL (independent full review of `src/` on v1.12.17; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AL1 | P3 (cosmetic) | Paused FOV restore ignored the narrow-screen clamp (up to ~133° on portrait) | ✅ fixed in 1.12.18 (shared FOV target) |
| AL2 | P3 (cosmetic, rare) | Pausing before a run's first frame saved a stale camera, restored after Settings / Customise | ✅ fixed in 1.12.18 (saved from the first paused frame) |
| AL3 | P3 (cosmetic, motion blur only) | First frames after a snap blended the previous picture | ✅ fixed in 1.12.18 |
| AL4 | P3 (trivial) | Idle auto-pause carried one frame's time into the physics clock | ✅ fixed in 1.12.18 |

## Found by regression pass AK (independent full review of `src/` on v1.12.16; no P0–P1)
| # | Sev | Issue | Status |
|---|---|---|---|
| AK1 | P3 (cosmetic, motion blur only) | Frozen pause frame / screenshot blended the previous view (Customise orbit, or black after a resize) | ✅ fixed in 1.12.17 |
| AK2 | P2 (integrity) | Unattended Custom runs (no obstacles/gaps) farmed statistics, XP and per-run achievements | ✅ fixed in 1.12.17: Custom auto-pauses after 30 s idle, like Zen (design decision, see CHANGELOG) |
| AK3 | P3 (cosmetic) | Paused FOV not restored after Settings / Customise | ✅ fixed in 1.12.17 |

## Found by regression pass AJ (independent full review of `src/` on v1.12.15; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AJ1 | P3 (cosmetic) | Side effect of AI1: every resume snapped the camera onto the ball, then it drifted back | ✅ fixed in 1.12.16 (paused camera kept and restored) |
| AJ2 | P3 (cosmetic) | Camera shake never decayed on Settings / Customise over a paused run | ✅ fixed in 1.12.16 |
| AJ3 | P3 (cosmetic) | Records and boards rounded run time, screens rounded it down (0.1 s apart) | ✅ fixed in 1.12.16 (earlier records keep their stored time) |
| AJ4 | P3 (text) | Results said "First record for this mode." for developer-tool runs | ✅ fixed in 1.12.16 |

## Found by regression pass AI (independent full review of `src/` on v1.12.14; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AI1 | P3 (cosmetic) | Side effect of AH1: closing Customise over a paused run left the orbit view on the pause screen; resume started from it | ✅ fixed in 1.12.15 |
| AI2 | P3 (cosmetic) | HUD said "New best!" on runs using developer tools, which are never recorded | ✅ fixed in 1.12.15 |

## Found by regression pass AH (independent full review of `src/` on v1.12.13; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AH1 | P3 (cosmetic) | Customise opened from the pause menu: orbit camera and FOV never moved | ✅ fixed in 1.12.14 |
| AH2 | P3 | Side effect of AG1: a record row's distance could come from a different run than its score/time/date/seed | ✅ fixed in 1.12.14 (separate furthest distance; records saved by 1.12.13 may show a mixed row until beaten) |
| AH3 | P3 (cosmetic) | HUD / pause distance rounded, results rounded down (could differ by 1 m) | ✅ fixed in 1.12.14 |

## Found by regression pass AG (independent full review of `src/` on v1.12.12; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AG1 | P3 | A new score record could lower the record's best distance (achievement progress and Zen best distance went backwards) | ✅ fixed in 1.12.13 |
| AG2 | P3 | Custom obstacle density ×0 still placed hurdle blocks, slalom pillars, split blocks and rooftop hazards | ✅ fixed in 1.12.13 |
| AG3 | P3 | Zen: rolling through an obstacle while invulnerable scored a near miss | ✅ fixed in 1.12.13 |
| AG4 | P3 (tests) | The AF3 single-clock-read fix had no test | ✅ test added in 1.12.13 |

## Found by regression pass AF (independent full review of `src/` on v1.12.11; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AF1 | P3 (cosmetic) | Speed FOV carried into a restarted run; a checkpoint restore kept crash shake / boost zoom | ✅ fixed in 1.12.12 |
| AF2 | P3 | Zen: a bumped obstacle never collided again for the rest of the run, though still drawn | ✅ fixed in 1.12.12 |
| AF3 | P3 (robustness) | A Daily started exactly at midnight read the clock twice (course and credit could differ by a day) | ✅ fixed in 1.12.12 |

## Found by regression pass AE (independent full review of `src/` on v1.12.10; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AE1 | P3 | Time Trial simulated the whole final frame past the limit (frame-rate-dependent extra distance; a crash after the limit counted as a crash) | ✅ fixed in 1.12.11 |
| AE2 | P3 (cosmetic) | Crash camera shake and boost zoom carried into a quickly restarted run | ✅ fixed in 1.12.11 |

## Found by regression pass AD (independent full review of `src/` on v1.12.9; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AD1 | P3 | Spinner bar tips collided up to 0.18 m before the drawn bar (capsule collision vs shorter drawn box) | ✅ fixed in 1.12.10 |
| AD2 | P3 (tests) | The AC1 checkpoint reset (hop marker, flight count) had no test | ✅ test added in 1.12.10 |

## Found by regression pass AC (independent full review of `src/` on v1.12.8; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| AC1 | P3 | One hop over the seam between two adjacent hurdle blocks scored two hurdles | ✅ fixed in 1.12.9 |

## Found by regression pass AB (independent full review of `src/` on v1.12.7; no P0/P1)
| # | Sev | Issue | Status |
|---|---|---|---|
| AB1 | P2 | Obstacles were checked only one row either side: spinner near-misses and hurdles never scored, and long-bar tips on wide Custom tracks did not collide | ✅ fixed in 1.12.8 |
| AB2 | P3 | Spinner crash debris appeared 2 m from the spinner | ✅ fixed in 1.12.8 |
| AB3 | P3 | Collapsing platforms stopped falling 6 m behind the ball, so they never visibly collapsed at normal speed | ✅ fixed in 1.12.8 |
| AB4 | P3 (cosmetic) | On banked turns where the bank changes along a row, the ball can float or sink up to 0.17 m at a tile edge (tiles drawn flat at the mid-row bank) | Accepted: needs twisted tile geometry; collision unaffected |

## Found by regression pass AA (independent full review of `src/` on v1.12.6; one P1)
| # | Sev | Issue | Status |
|---|---|---|---|
| AA1 | **P1** | Spinner bars were drawn mirrored (and counter-rotating) relative to the bar that collides | ✅ fixed in 1.12.7 |
| AA2 | P3 | Spinner hub drawn wider and taller than its collision | ✅ fixed in 1.12.7 |
| AA3 | P3 | A hop on a tunnel roof scored "Hurdle" for an obstacle inside the tunnel below | ✅ fixed in 1.12.7 |

## Found by regression pass Z (independent full review of `src/` on v1.12.5; one P1)
| # | Sev | Issue | Status |
|---|---|---|---|
| Z1 | **P1** | Moving platforms, spinners and sliders were drawn on the page clock but collide on the simulation clock, so they were drawn away from where they collide (since v0.9.0) | ✅ fixed in 1.12.6 |
| Z2 | P3 | A held steering key was dropped on an instant restart | ✅ fixed in 1.12.6 |
| Z3 | P3 | Customise / Settings over a paused run froze effect previews and collapsed the trail | ✅ fixed in 1.12.6 |
| Z4 | P3 (robustness) | A save that made validation throw reported a backup that was never written | ✅ fixed in 1.12.6 |

## Found by regression pass Y (independent full review of `src/` on v1.12.4; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| Y1 | P3 | 1.12.4 regression: rainbow colours froze in the studio opened from the pause menu | ✅ fixed in 1.12.5 |
| Y2 | P3 | R / gamepad Y restarted a paused run from Settings, Customise or the quit dialog, with no prompt | ✅ fixed in 1.12.5 |
| Y3 | P3 | Practice HUD showed "Checkpoints 1" with checkpoints off; counted the start point when on | ✅ fixed in 1.12.5 |

## Found by regression pass X (independent full review of `src/` on v1.12.3; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| X1 | P3 | 1.12.3 regression: the menu Daily card's text block lost the card's grid spacing | ✅ fixed in 1.12.4 |
| X2 | P3 | The pixel-density watcher did nothing where MediaQueryList only has `addListener` (Safari ≤ 13) | ✅ fixed in 1.12.4 |
| X3 | P3 (tests) | Input-test helpers could leave auto-pause off after a failure and silently resume a real pause | ✅ fixed in 1.12.4 |
| X4 | P3 | Every run earned a flat 10 XP base (×0.5 Zen), so instant finishes / crashes could be repeated for XP | ✅ fixed in 1.12.4: ramps in over 10 s |
| X5 | P3 | Rainbow themes kept restyling and redrawing a paused game | ✅ fixed in 1.12.4 |

## Found by regression pass W (independent full review of `src/` on v1.12.2; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| W1 | P3 | The menu Daily card's in-place refresh rebuilt its *Play daily* button, so a focused button lost focus at midnight | ✅ fixed in 1.12.3 |
| W2 | P3 | A devicePixelRatio change without a resize event (moving to another monitor) was never picked up (previously fixed by accident by any settings change) | ✅ fixed in 1.12.3: `matchMedia` resolution watcher |
| — | CI | v1.12.2 CI failed on the jump-input tests: a headless blur auto-paused the run as the key was sent | ✅ tests hold focus in 1.12.3 |
| W3 | P3 | The Statistics screen and the Daily mode card's all-time *Best* line are computed when the screen opens, so they can be a day old if left open across midnight | Accepted: cosmetic, correct on the next open |

## Found by regression pass V (independent full review of `src/` on v1.12.1; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| V1 | P3 | The 1.12.1 Daily/Weekly rollover rebuilt the Modes screen: focus jumped to *Play Classic*, scroll and open sections were lost | ✅ fixed in 1.12.2: cards update in place |
| V2 | P3 | The main menu's Daily card and *Daily best* figure kept yesterday's values past midnight | ✅ fixed in 1.12.2 |
| V3 | P3 | Gamepad menu repeat counted frames (1/60 s each), so it ran faster on high-refresh screens | ✅ fixed in 1.12.2 |
| V4 | P3 | FOV / text-size / HUD-scale sliders rebuilt the sphere geometry and render targets on every input event | ✅ fixed in 1.12.2 |
| — | CI | Jump-keys browser test timed out on a slow GitHub runner (v1.12.1 CI red; also once at v1.9.9) | ✅ test made deterministic in 1.12.2 |

## Found by regression pass U (independent full review of `src/` on v1.12.0; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| U1 | P3 | The 1.12.0 Zen idle rule summed per-frame steering changes, so a drifting, noisy gamepad stick (no human input) kept Zen from ever pausing | ✅ fixed in 1.12.1: steering range within a 1.5 s window |
| U2 | P3 | The same rule depended on frame rate: gentle corrections were ignored on 120/144/240 Hz screens | ✅ fixed in 1.12.1 (tested at 60/120/144/240 fps) |
| U3 | P3 | The Weekly countdown was one hour late where DST starts at Sunday midnight (e.g. America/Havana, Santiago) | ✅ fixed in 1.12.1 (unit test runs in four time zones) |
| U4 | P3 | The Weekly (and Daily) card kept the old week/day if the Modes screen stayed open across the rollover | ✅ fixed in 1.12.1 |
| U5 | P3 | The ghost setting text did not mention the Weekly Challenge | ✅ fixed in 1.12.1 |

## Found by regression pass T (independent full review of `src/` on v1.11.0; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| T1 | P3 | Zen idle detection compared steering with a fixed reference (0.25), so gentle analogue-stick corrections counted as "no input" and could pause Zen mid-play | ✅ fixed in 1.12.0: small changes accumulate |
| T2 | P3 | After a fast run with a Custom render distance under ~115 m, the menu demo drew past the built track for ~2.5 s (hard edge, thin fog) | ✅ fixed in 1.12.0: `Render.resetView()` on demo and run start |
| T3 | P3 | The 60 ms vibration throttle could drop the crash pattern right after a landing pulse | ✅ fixed in 1.12.0 |
| T4 | P3 (tests) | The replay suite's printed coyote-jump count included buffered jumps (13 printed, 6 real); the mutation coverage itself was correct | ✅ fixed in 1.12.0 |

Noted by the reviewer, not defects: reachable top speed is about 117 u/s, so the preview distance tops out near 140 m (PREVIEW_MAX 220 is a ceiling, not a target); dense-fog themes limit visibility by design.

## Found by regression pass S (independent full review of `src/` on v1.10.0; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| S1 | P3 | A held fast-fall key or held steering kept refreshing the Zen idle timer, so a stuck key still let an unattended tab farm Zen totals | ✅ fixed in 1.11.0: only input changes count |
| S2 | P3 | Resuming did not reset the idle timer, so Zen could pause again about a second after a manual resume | ✅ fixed in 1.11.0 |
| S3 | P3 (tests) | The replay suite barely exercised coyote time (3 of 477 jumps), so changing COYOTE to 0.03 or halving its decay went undetected there | ✅ fixed in 1.11.0: edge cases, all four coyote mutations now fail the suite |

## Found by regression pass R (independent full review of `src/` on v1.9.19; no P0–P2)
| # | Sev | Issue | Status |
|---|---|---|---|
| R1 | P3 | Restarting a Zen run counted toward the *Restarts* statistic, against the 1.9.19 Zen policy | ✅ fixed in 1.10.0 |
| R2 | P3 | Zen distance and time grew with no input: an unattended tab could earn lifetime-distance and Zen achievements | ✅ fixed in 1.10.0: Zen pauses after 30 s without input |

Not a defect: saves from before 1.9.19 keep best-ofs and run counts that Zen runs produced back then. That data cannot be separated after the fact.

## Zen and records (owner decision, 1.9.19)

The owner decided: "Allow Zen mode to contribute toward lifetime playtime, distance traveled, and Zen-specific achievements. However, maintain separate personal records for Zen mode and competitive modes."

How this was implemented:

- **What Zen adds to:**
  - lifetime *Time played* and *Total distance*;
  - its own totals: *Time in Zen* and *Distance in Zen*;
  - its own record (*Zen best distance* and Zen's best score);
  - Zen-specific achievements: *Inner Peace* (1 km), and the new *Still Waters* (5 km in one run) and *Meditation* (30 minutes in total).
- **Distance and time achievements:**
  - lifetime distance achievements (*Explorer*, *Voyager*, *Odyssey*) count Zen distance;
  - per-run best-of achievements (*Kilometre Club*, *Five Minutes Flat* …) do not.
- **What stays competitive-only:**
  - *Runs*, all skill counters and best-ofs (best distance, longest run, top speed, combo, rooftops …);
  - per-run achievements;
  - the menu's headline *Personal best*.
- **Judgement calls:**
  - Runs are not counted for Zen, because a Zen run can be finished at once, which would make *Play 250 runs* trivial to farm.
  - Lifetime time and distance can only grow by actually playing: since 1.10.0, Zen pauses itself after 30 s with no input (pass R2).
  - Zen restarts are not counted (pass R1).

## P3
| # | Issue | Status |
|---|---|---|
| 27 | 844x390 studio title touches the undo button; "Live preview" tag has low contrast; studio autofocus lands on "Chase view"; hex value shown twice | ✅ title and button (tests/layout.js: no two controls touch) · ✅ 2.3.1: the "Live preview" tag is gone |
| 28 | Achievement toasts aren't de-duplicated or capped | ✅ at most three, the same one only once |
| 29 | Settings tabs aren't `role=tablist` | ✅ by design: a named group of buttons that say which one is pressed (`role="group"`, `aria-pressed`) |
| 30 | Statistics are one flat list of tiles (should be grouped); some tracked stats are never shown (Time Trials finished, themes imported/shared) | ✅ 1.5.0: grouped, and every counter is shown |
| G10 | Menu demo steps are frame-rate dependent (`Math.round(dt/SIM_DT)`), cosmetic only | ✅ 1.16.0 |
| 31 | Missing stats: total deaths, obstacles avoided, daily challenges completed / streak | ✅ 1.5.0: deaths, days played, daily streaks (obstacles avoided are not counted; near misses are) |

## From the review of 2.1.4 (2026-12-22), not fixed

- At 150 % text the "Keep going?" screen needs a scroll for "No thanks" and "Restart" on small phones held upright (up to 375×667); with an ad button or in a wider font at 125 % too on the smallest. The first button is always on screen. (On phones held sideways fixed in 2.1.7. At 100 % every button is on the first screen at all sizes measured.)
- ✅ fixed in 2.1.7: a run was not recorded if the page closed during the one-second crash animation.
- Shift+Tab from the first button of "Keep going?" leaves the dialog (no focus trap); Space and Enter do nothing there, so nothing is bought by accident.
- ✅ fixed in 2.1.7: on a wide short screen "Restart" was left-aligned beside a centred "No thanks — see results"; high contrast on a light theme (Play, the logo word, notifications in the panel).
- The play-screen wallet counts shards of the run in progress; they are given up if the run is left unfinished (owner's rule, 2.1.5).

## From the reviews of 2.1.7 (2026-12-24), not fixed

Three reviewers, each checked by a second one, and a fourth for the last changes. Fixed findings are in the CHANGELOG.

| Priority | Issue | Measured |
|---|---|---|
| P4 (new) | The rule "no safe spot on a rising ramp" also leaves out the gentle return slopes after cliffs, stairs, islands and large jumps, so a catch there goes back further | Mean +0.5 to +1.1 m on the autopilot's line, +0.6 to +2.0 m over 7,235 crashes of a careless driver; worst in Zen at 10 u/s: 29.8 m instead of 5.9 m. Every such spot can be ridden |
| P4 (new) | Results: Restart is below the first screen in extreme cases | 26 of 3,740: scores of 13 characters, or a window under 320 px wide |
| P4 (trade-off) | Menu: a large best on a narrow phone is smaller than its own label at large text, and the text size setting does not enlarge it | 320 px: 123,456 at 13.8 px, 1,234,567 at 11.2 px, label 12 to 18 px. 2.1.6 kept the size and broke the number over 2 to 4 lines |
| P4 (test only) | "2.1.7 results at a large text size on a narrow phone" fails when the game is drawn in WenQuanYi Zen Hei | very tall lines; passes in five other fonts |
| P4 | Phone results: a screen reader says "New personal best!" before the personal best, on the screen it stands below it | read in the order of the page's text (again in the review of 2.1.11), not tried with a screen reader |
| P4 (also in 2.1.6) | Storage that refuses even a small test write: the save is ignored for that visit; storage whose reads fail: a new save is started and later replaces the old one | not seen in a browser, provoked in tests |

## From the review of 2.1.11 (2026-12-25)

One reviewer, four looks: at the first candidate, after each round of fixes, and at the release commit. Nothing above P3. Eleven of the fifteen P4 and both P3 were fixed before the release (CHANGELOG), the last four in 2.2.0: a notice that jumped over a heading when an older one ended, a pop-up of a run placed too low after a notice on another screen, the keyboard focus behind the update question, a notice over the heading while the text size changes. Still open from it: the order in which a screen reader reads the phone results (table above).

## From the review of 2.2.0 (2026-12-25)

One reviewer, on the first candidate (`e2b1e39`, not published). No P0 or P1. All eleven findings were fixed before the release, each with a test in `tests/browser.js` or `tests/layout.js` that fails on the candidate:

| Severity | What was wrong in the candidate | Now |
|---|---|---|
| P2 | Photo mode: the camera dragged up over the sphere turned the picture upside down (up was measured from the track, which slopes) | up is measured from the horizon and ends 7° before the vertical |
| P3 | Photo mode: after the phone was turned round, the old field of view stayed | follows the new shape of the screen at once |
| P3 | The back gesture with a picture shown over the results led to the main menu | closes the picture |
| P3 | The buttons to steer with (touchscreen laptops, "Always") and theater mode's pause button lay over photo mode | hidden there |
| P3 | In a tunnel a low camera at the side saw only the wall; rarely the camera stood in a raised lane, a block or a pillar | the wall turns see-through; the camera stays in front of such things or goes over them |
| P4 | The sparks of a landing died when photo mode opened | they stay as the pause left them |
| P4 | Looking back, the course ended in mid-air about 30 m behind the sphere | goes on as far as it can be seen |
| P4 | Download under a shown picture gave no answer | the line above the picture says what happened |
| P4 | The pause menu had to be scrolled on some small phones because of the new button | at normal text size no scrolling upright from 320x568 on, nor held sideways from 568x320 on (Practice: below) |
| P4 | Themes with changing colours went on drawing while the camera rested | at rest |
| P4 (older) | The walls of a tunnel flickered where they meet the sides of the floor, seen from outside | no longer in one plane |

By design: blocks, pillars and raised lanes between the camera and the sphere are not see-through (about 1 in 200 places around it); the player goes round them.

**Second look** (2026-12-25, the same reviewer, at the finished candidate `54aca0a`): ten of the eleven confirmed gone, the eleventh (the flicker) by its geometry, not by eye; nothing at P0 to P3. The fixes themselves had left four P4 and a gap in the tests, closed before the release as well; each test fails when its fault is put back:

| Severity | What was wrong | Now |
|---|---|---|
| P4 | Custom graphics with the least scenery and a far view: the towers behind the sphere took the places of those ahead, which vanished as photo mode opened (20 to 7) | those of the run come first, the others are drawn as well |
| P4 | Looking back, the towers behind the sphere were pale shapes without edges: their fade-in stood still with the pause | there at full strength |
| P4 | Paused deep in a fall, the camera jumped out from under the track in one frame (1.9 m at 6 m below it, up to 19 m) | it glides out, as it does everything else |
| P4 | With 150 % text the pause menu was a line longer than in 2.1.11 on phones up to 390 px wide and at 480x320; "Restart from checkpoint" stood on two lines on phones held sideways | a line longer only on phones up to 360 px wide, elsewhere as long as in 2.1.11 or shorter; one line there |
| Tests | With the way out of blocks and pillars switched off, the test of the camera still passed: none of its places needed it | twelve places that do |

The pause menu still has to be scrolled, at normal text size, at 480x320 by 28 px (2.1.11: 178) and in Practice with checkpoints, which has two buttons more, at 320x480 by 68 (118), 480x320 by 128 (278) and 568x320 by 28 px (278). With 150 % text: upright on phones up to 360 px wide by 26 to 186 px, a line more than in 2.1.11 (0 to 129 px), at 375x553 by 56 px as before; held sideways up to 640 px wide by 43 to 83 px (214 to 254); Practice upright up to 336 px (279), sideways up to 197 px (368).

**Third look** (2026-12-25, the same reviewer, at the release commit `91bd594`): the four and the test gap confirmed closed, nothing above P4. 120 of 120 pictures of runs and pauses are the same pixel for pixel as before the last fixes, and the camera comes to rest at every one of 4,052 places it was sent to. Left as they are:

| Priority | Issue | Measured |
|---|---|---|
| P4 (by design) | A run draws no towers more than 10 m behind the sphere, so in a tight curve some appear at the edge of the picture as photo mode opens and are gone after Done | in view in 3 of 24 openings |
| P4 | Practice on the smallest phones held sideways: "Restart from checkpoint" takes the room of two buttons, which can add a row | 568x320 without a Fullscreen button (iPhone): 28 px to scroll, every button in view (2.1.11: 228 px) |
| P4 | With 150 % text "Restart from checkpoint" stands on two lines on computers and tablets | the menu has two columns there now and need not be scrolled |
| P4 | Photo mode opened deep in a fall beside a tight curve, and the camera dragged about wildly: it can move more than 5 m in one frame | 3 of 5,268 simulated drives |

## From the reviews of 2.4.0, before its release (2026-12-27)

Three rounds on three candidates, none of them published: nine independent reviewers, and for each another one who tried to refute what was found. 89 findings, three of which fell. No P0 or P1. All that is not named below as left was repaired, the faults in what the game does each with a test that fails when they are put back (`tests/browser.js` and `tests/layout.js`, "2.4.0"; `tests/android/`):

| Severity | What was wrong in the candidates |
|---|---|
| P2 | The link that brings the progress from the browser was asked about again each time Android had ended the app and made it anew: accepted once more, it would have replaced everything played since. A link to a course was opened again in the same way |
| P3, the app | A save of a newer version of the game was taken apart by an older page inside the app. The question before the progress is replaced took a tap meant for something else. Back by a swipe did nothing in the menus on Android 11 and 16. A slow start showed an empty screen for some seconds. On Android 8 and 9 a file stayed empty when Android ended the app behind its own "save as" |
| P3, the page | After a link with `?android` the page with the steps opened at every reload. The step "Allow" named the newest Android's window first. A real mouse on an Android tablet never counted in new browsers, and Back during a run left the game with one |
| P3, documents | The guide for a new app file put the owner's key into the folder of the public repository. The privacy page said nothing of the copy of the save in the app and in the phone's backup |
| P4 | The rest, among it: links and saves made by hand to do harm, the site answering with an error, words on the page with the steps, buttons without a gap in old browsers, Play cut on phones held sideways, the screen that stayed on after a link was opened out of a replay |
| Tests | Faults put in on purpose that no test noticed at first, most of them in the app's own window: it has a test of its own now, without a phone (`tests/android/window.js`, 152 cases) |

Left as it is: what stands under "The Android app" above.

## From the audits of 2.3.0 (2026-12-26)

Two independent reviewers went through the live 2.3.0: one through every screen (28 findings, S), one by playing (16, PLAY), at 390×651, 320×568, 844×390, 820×1180 and 1280×720 and in small windows, emulated. Two more tried to refute them; all 44 were confirmed, and five were added (+). All are fixed in 2.3.1, each group with a test that fails on 2.3.0 (`tests/browser.js` and `tests/layout.js`, "2.3.1"):

| Severity | What was wrong in 2.3.0 |
|---|---|
| P2 | S01 Phones: the answer to "Create account" and "Save name" below the visible part. S02 Own colours lost without a word when another theme was changed. S03 Game modes said "Ranked", with the ranked best, while Play started an unranked run |
| P3, playing | PLAY-1 The line about the ghost the wrong way round. PLAY-2 "Copy seed link" without a visible answer on a phone, and moving the buttons elsewhere. PLAY-3 Screenshot after a fall nearly empty. PLAY-4 Share results without "Unranked" and revives. PLAY-5 Pop-ups over the sphere. PLAY-6, 7 Pop-ups, "Best …" and the hint in the colour of the sky. PLAY-8 Resume at full speed at once. PLAY-9 "Race seed" of a ranked record unranked |
| P3, screens | S04 Scrolling over a slider changed it. S05 Lists thrown back to the top. S06 One theme card a row, own themes 21 screens down. S07 The picker out of view after a choice. S08 The wrong tab lit; + another tab opened in its middle. S09 The introduction's button out of view. S10 Tables cut at the right. S11 Sections that open looked like plain text. S12 Menu on computers cut at the bottom. S13 Two messages unreadable in the light themes. S14 "Randomise everything" with unreadable buttons. S15 Enter on a link started a run. S16, 17 Focus lost or unseen; Achievements without scrolling by gamepad. S18 Back left the game |
| P4 | PLAY-10 to 16, S19 to S28 and four more (+): speed and combo in the colour of the track (+), an unranked run not called that while it is played (+), pop-ups in two lines, wallet pale in light themes, notices over the rank, the rank far below, texts said twice, Refresh without a sign, one tile a row, an empty filter without a word, "Export all" with more than 50 themes, the wallet over the menu's corner, an arrow to one side only for "Steer" (+), records of unranked runs without Race in Statistics (+), small wrong texts |

Left as it is (P4): in windows under about 200 px high (an embed of 300×170) the screens behind the menu keep 10 to 16 px for their contents; README.md recommends 800×500 or more. "Restart from checkpoint" (Practice) goes on without 3-2-1. The picker of Customisation comes into view above the list, not under the colour that was chosen. The preview of a link to the game: Apple's note on Messages (TN2444) names 1 MB as the limit for a page, and `index.html` has 1.4 MB, so Messages may show the link without its picture; no message app was tried. Not checked on a real iPhone: whether Safari leaves the page as it is when a paste box is tapped (its letters are 16 px now, as in every other field), and the 3-2-1 and Back with real fingers.

### From the review of the 2.3.1 candidate (2026-12-26)

Before the release three more reviewers took the candidate apart: one checked all 50 findings again and what lies next to them (R1, 16 findings), one read every changed line and tried which faults the new tests would miss (R2, 22), one played it (R3, 15); others then tried to refute what they had found: one of the 53 fell. No P0 or P1. Two P2: the camera that ran up to the sphere in the new 3-2-1 after a pause (R3-1, found by all three), and, older, colours of one's own that were lost when another, untouched theme was saved (R1-3). Repaired before the release, with tests that fail on the candidate:

| | What was wrong in the candidate |
|---|---|
| New in it | The camera, the missing first tone and the number over the sphere in the 3-2-1 (R1-5, R2-05, 06, R3-1, 5, 7). "#2 online" under a run that was not that one (R2-02). The HEX field that stood still while the square was dragged (R2-01, R3-3). The keyboard's place lost in Customisation, on Refresh and in Settings, Online (R1-1, 7, 8, R2-03, 10). "Updated" wider than "Refresh" (R2-04). Letters that changed colour in a cycling theme (R2-07). A preview that spoke of a friend's ghost (R2-09, R3-6). The list thrown back after a dialog (R1-4, R2-11). Own themes of one name (R1-14) |
| Older | The list of Customisation moving under the finger (R1-2). Own colours dropped by saving another, untouched theme (R1-3). The square half out of view below the note on readability (R1-6). The red clock (R1-9), Unranked in Daily and Weekly (R1-10), nobody of a board in view held sideways (R1-11, R2-13), traces of a scroll that began on a slider (R1-13, R2-12), small wrong texts (R1-15, 16). The camera after a revive (R3-2). Chase view from the menu (R3-4). The account screen after signing in and out (R3-8, 10), the board with the old name for 30 s (R3-11), Records jumping (R3-12), the display over the preview (R3-13), the slider for the text size (R3-14) |
| Found while they were checked | The trail that shrank to nothing in the 3-2-1 after a pause. Older: Space, C, Esc and R on the menu and on the revive offer, whatever keys were set; the keyboard's place lost after signing in and on a colour chip; the note on readability stuck to the tabs |
| Tests | 27 faults put in on purpose that no test noticed (R2-T1 to T9): eight tests added |

**Tried in WebKit too**, the page engine of Safari and of every browser on an iPhone: the browser and the layout suite in WebKit as Playwright builds it for Linux (on GitHub's machines), and every screen in WebKitGTK 2.52.6 beside Chromium at seven sizes, with the place of each heading, text and control compared. Neither is Safari, nor a phone. One difference was real: held sideways the modes stood below Ranked / Unranked in Online leaderboards and Records instead of beside them (WebKit counts the negative margins of their row as width), 59 px lost. Repaired. And the first change of a colour had no undo step when the page was younger than 0.7 s. Left as WebKit has it: text fields are 41 px narrower. That WebKit cannot show the full screen, and fingers made by a script do not scroll there, so those checks are Chromium's only.

**Tried in Firefox and in older browsers** (2.5.0; also Playwright's builds for Linux, on GitHub's machines): the browser and the layout suite in Firefox 155, and the whole way in short (`tests/engines.js`: the menu, ten screens, a run, its results, a challenge and its race, a finger) in WebKit 14.2, 15.4, 16.0, 16.4 and 17.4 and in Firefox 89, 99, 111 and 127. The short test passes in all nine. In Firefox 155 three tests of the colour square failed for one reason: the square holds the pointer by its number, and Firefox refuses a number that it has not given out itself. Only a script can do that; a mouse and a finger are not concerned. The square no longer depends on it from 2.5.1 on. Left out in Firefox: two tests (it has no sound on those machines, and a tap made by a script cannot be given a time of its own there) and one layout check that asks for a typeface as phones have it.

**Tried in Safari itself**, in Apple's iPhone simulator (iPhone 17e, iOS 26.5, Mobile Safari 26.5, on GitHub's Intel Macs): 24 screens looked at with the phone upright and held sideways, a run up to its results, the picture of the results card and the sheet that shares it, and the layout checks of six phone sizes (432 passed, none failed). A simulator is not a phone. It draws without a graphics card, so it says nothing about speed, and the finger that WebDriver makes never became a tap in it, so steering was checked in Chromium only (since 2.5.2 with better fingers, see TESTING, `fingers-…`). What it showed is repaired: long lines of text that Safari enlarges by itself when the phone is held sideways (13 px became 21, 16 became 24), Undo and Redo as hair-thin hooks, a list 40 px high instead of 44, the hint about the Home Screen at the button above it, and with large text a tag at the title of the revive offer. An iPhone shows the game in Apple's Avenir Next, whose letters are narrower and whose lines are higher than those of the test machines; their measures are now in the tests (`tests/iphone/typeface.js`), and found one more place, a tag 3 px under a heading of the online boards with the largest text.

Left as it is: Customisation opened from the results leads to the main menu, not back to them (R3-15); the browser's Back on a computer leaves the game, as it always did (R1-12: the change log said otherwise).

## From the review of 2.3.0 (2026-12-25)

One reviewer, on the first candidate (`50b9579`, not published). No P0 or P1: in 48 runs with uneven frames, revives and changed settings the replay was the run at every step, at 576 places the slider was moved to as well, and nothing was booked or sent. All ten findings were fixed before the release, each with a test in `tests/browser.js` that fails when the fault is put back:

| Severity | What was wrong in the candidate | Now |
|---|---|---|
| P2 | After a fall the replay ended with more score, distance and time than the results: its clock ran on with the falling sphere | it stops where the clock of the run stopped |
| P3 | Settings applied again during a replay (another tab saves, Automatic quality takes a step) wrote today's Manual jump and Fast fall switches into it: it became another run, with another end | it keeps the switches of its recording |
| P3 | The slider stopped up to 11 steps (0.09 s) before the end of most runs | reaches the last step |
| P3 | "Camera behind" was hard to read in 10 of the 50 themes | white on dark in all of them |
| P3 | After the slider the camera stood 7 m behind the sphere, where the run had 10 to 14 m at speed | where it stood in the run |
| P3 | The same after "Camera behind" in a held replay | the same |
| P3 | The phone's screen was kept on also while the replay was held and after its end | only while it plays |
| P4 | Held, it went on being drawn in the themes that change their colours | at rest |
| P4 | Start on a gamepad left the replay | holds it and lets it go on, as P does; B leaves |
| P4 | 150 % text and score display on the smallest phones held sideways (568x320): the line under the score lay on the sphere | on low screens the score of a replay stands at the top left |
| Tests | Seven more faults, put into the candidate on purpose, passed: the recorded switches not read; the camera not placed anew after a revive; sparks, pop-ups and the obstacle that was hit left as they were after the slider; a replay opened while the graphics are lost; its screen built anew when another tab saves. And the numbers at the end of a replay were not compared with the results | each fails a test |

**Second look** (2026-12-25, the same reviewer, at `9768fea`): all ten confirmed gone, with 48 runs, 576 moves of the slider and about 1,900 places of the camera, which stands within 4 cm of where it stood in the run; nothing above P4. Closed before the release as well, each with a test that fails when the fault is put back:

| Severity | What was wrong | Now |
|---|---|---|
| P4 | Practice, crashed, Manual jump or Fast fall switched off in a second window, "Restart from checkpoint": the run went on with the old switches (from the fixes; not in 2.2.0) | with today's |
| P4 | Online leaderboards: the player's own row counted as seen when it was among the first five, also where it is below the first screen (small phones, 150 % text) | "Your verified best here" is shown wherever the own row is not on the first screen |
| P4 | Online leaderboards as a guest on a phone 390 px wide: the last buttons were cut off from two players on | up to three players fit |
| P4 | A replay whose slider is moved, or whose camera is turned, before its first picture (by script only): the camera came from where the run had ended | it is placed first |
| Tests | Three faults passed: the unseen camera of the run too slow at four times the speed; the slider moved a little while the player's camera shows; an answer about the screen lock that comes after Pause | each fails a test |

By design: the replay of a run steered by touch has its camera up to 2.3 m beside the one of the run, because it follows the sphere all the way to the side (a finger on the screen needs a camera that does so only in part). In the first tenth of a second after the start and after a revive, the camera the slider lays is up to 0.5 m off.

Left as it is (P4): "Camera behind" is 36 px high on computers with a mouse, as the other small buttons there (44 px on touchscreens). Not checked on a real phone: TESTING.md, "Not covered by automation".
