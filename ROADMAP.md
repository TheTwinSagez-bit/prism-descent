# Roadmap

✅ done and verified by an automated test · 🟡 implemented, needs human / real-hardware verification · ⬜ not started

## Milestones
| Version | Scope | Status |
|---|---|---|
| 0.9.0 | feature-complete beta, automated suites green | ✅ |
| 0.9.1 | QA fixes (daily countdown, trail blending), CI green | ✅ |
| 1.0.0-rc.1 | release candidate: all automated suites green locally and in CI | ✅ |
| 1.0.0 | stable release: embed/portrait/fullscreen fixes, deployment tests, GitHub Pages workflow | ✅ code · 🟡 live URL and real-hardware checks (see DEVELOPMENT.md checklist) |
| 1.1.0 | manual jump, rideable tunnels (12 variants) | ✅ (unit + tunnels + reach + browser + deploy) · 🟡 feel / camera review on real devices |
| 1.2.0 | Fast Fall & Fair Play: audit P0/P1 fixes, fast fall, menu cards, results redesign, auto-graphics tiers | ✅ (unit 46 + tunnels + reach + browser 29 + deploy 10) · 🟡 fast-fall feel, real Chromebook frame rate |
| 1.3.0 | Director: generation director (waves, family cool-down, streak cap, escalation past full difficulty), 14 new segment types (50 variations), less filler, stress suite | ✅ (unit + reach + tunnels + stress + browser + deploy) · 🟡 human feel of pacing |
| 1.4.0 | Biomes: six seeded biomes with cross-fades and a toggle, 50 themes, pause rendering, text size, phone tables, touch targets | ✅ (unit + reach + tunnels + stress + browser + deploy) · 🟡 look and storm flashes on real hardware |
| 1.5.0 | Studio & Stats: trail designer, grouped statistics, streaks, biome stats, 3 achievements | ✅ (unit + reach + tunnels + stress + browser + deploy) |
| 1.6.0 | Rewards: achievement-unlocked patterns and trail, streak badge, level-up and unlock toasts | ✅ (unit + reach + tunnels + stress + browser + deploy) |
| 1.7.0 | Challenges: Rooftop Challenge, No-Jump Challenge, Precision; course bias | ✅ (unit + reach + tunnels + stress + browser + deploy) · 🟡 human feel of scoring |
| 1.8.0 | Ghost Race: best run replayed as a translucent ghost on the same seed, HUD gap, bounded storage | ✅ (unit + reach + tunnels + stress + browser + deploy) · 🟡 human feel |
| 1.9.x | Review-fix series (passes 1–Q), jump buffer 100 ms / coyote 50 ms, Zen records policy | ✅ (all suites; independent review each release) |
| 1.10.0 | Replay & Performance: replay-based regression tests, measured hot-path pass | ✅ |
| 1.11.0 | Feel: optional haptics, wind audio, speed-based preview distance on low presets | ✅ (wind audio already rose with speed; verified, unchanged) |
| 1.12.0 | Weekly Challenge: one course per ISO week with a weekly rule twist | ✅ |
| 1.13.0 | Online Daily leaderboard (owner decision 2026-12-16): optional accounts, server-verified Daily scores synced across devices; mock backend until the owner sets up free-tier hosting. Phases 1–2 (shared scoring, Daily recording, verifier) done in 1.12.41 | 🟡 |
| 1.14.0 | Depth & Feedback (refinement directive): lighting depth, readable hazards, pickup chains, speed streaks, earlier sectors, iPhone home-screen support | ✅ (unit + browser + deploy + goldens) · 🟡 real iPhone / Android look and frame rate |
| 1.14.1 | Review fixes (passes BY, BZ, CA): two-tone warning diamonds, streak placement, online robustness, 44 px touch sliders | ✅ (fresh-clone run-all) |
| 1.15.0 | Mid-ground towers (refinement B2) | ✅ (browser test, abbench) · 🟡 real-device look |
| 1.15.1 | Leaderboard version safety (page/server game-logic handshake), streaks on high-density screens | ✅ (fresh-clone run-all) |
| 1.15.2 | Moving-platform chevrons (D1), darker diamond facets on light-sky themes, passes CH + CJ fixes | ✅ (fresh-clone run-all; two consecutive clean passes) · 🟡 real-device look |
| 1.15.3 | Pass CK fixes: online sign-in races (latent P2s), queue merge, iOS Home Screen / embed sign-in notice | ✅ (fresh-clone run-all; new `tests/onlinerace.js`) |
| 1.15.4 | High bloom keeps the track readable (A2 assessment); pass CL fixes: online sign-in race between tabs (latent P2), stranded runs, Studio Undo, fast fall on landing | ✅ (fresh-clone run-all; `tests/onlinerace.js` 14 cases) |
| 1.15.5 | Pass CM fixes (clean pass): landscape Customisation editor, fast fall on any landing, latent online P3s | ✅ (fresh-clone run-all; onlinerace 19 cases) |
| 1.15.6 | Pass CN fixes (second consecutive clean pass): Studio no-op resets, latent online P3s | ✅ (fresh-clone run-all; onlinerace 21 cases) |
| 1.16.0 | Live leaderboard backend: the owner's free-plan Supabase project set up through the connector (migrations, Edge Functions, RLS), publishable-key client, verified live end to end | ✅ (22 live checks + 30-minute live verify; fresh-clone run-all) · ✅ 1.16.1: online play on in the published game (live browser check) · 🟡 the owner's cross-device check |
| 1.17.0 | Online for every ranked mode: menu account bar, Daily and Online buttons, username accounts, per-mode verified boards, ranked results screen, cross-device sync | ✅ live checks 39/39 · ✅ the owner's cross-device check (2026-12-21: the owner signed in on two devices and saw the same verified scores) |
| 2.1.0 | Revives (1 ranked, 3 unranked) paid with a shard wallet; Ranked / Unranked switch with separate online boards; ads adapter ready with no provider | ✅ released: CI 4/4, public check 13/13, live check 56/56 (RELEASE_HISTORY.md) |
| 2.1.7 | A revive at a jump can be survived; large numbers stay whole; high contrast on light themes; revive offer on short screens | ✅ released: CI six jobs green on the branch and on main, public check 13/13, live check 56/56 (RELEASE_HISTORY.md) |
| 2.1.8 | Room on the phone screens (owner's picture of Online leaderboards) | ✅ released: live since 00:18 UTC, public check 13/13, live check 56/56, both test accounts deleted (RELEASE_HISTORY.md) |
| 2.1.9 | Room on large phones and with large text (two independent reviews of 2.1.8) | ✅ released: public check 13/13, live check 56/56, both test accounts deleted (RELEASE_HISTORY.md) |
| 2.1.10 | Fairer revives, and no run lost (review of 2.1.7) | ✅ released: public check 13/13, live check 56/56, both test accounts deleted (RELEASE_HISTORY.md) |
| 2.1.11 | Small things that stood in the way (the owner's phone, small points from the reviews of 2.1.7) | ✅ released: public check 13 ok, live check 56 passed, the live page equals the tested build byte for byte, the update button tried against the real site with and without a service worker (RELEASE_HISTORY.md) |
| 2.2.0 | Photo mode (Pause › Photo mode) | ✅ released: live since 20:02 UTC, the page byte for byte the tested build; public check 13 of 13, live check 56 of 56, throwaway accounts deleted; the update button of 2.1.11 brings 2.2.0 (RELEASE_HISTORY.md) · 🟡 share sheet on real phones |
| 2.3.0 | Watch your run again (Watch replay, with the results) | ✅ released: public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `eb3276eb558748f1…`); the update button of 2.2.0 brings it (RELEASE_HISTORY.md) · 🟡 human feel on real phones |
| 2.3.1 | Every screen gone through again (what two audits of 2.3.0 found; picture of the run on the results card, preview for links) | ✅ released: public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `3f790df64e05ac04…`); the update button of 2.3.0 brings it (RELEASE_HISTORY.md) · 🟡 3-2-1 after a pause, Back and the paste boxes on real phones |
| 2.4.0 | An app for Android (a file to install, offered on Android alone, with the steps; Play on the first screen sideways and with large text; older browsers) | ✅ released: public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); the page is byte for byte the tested build (sha256 `383e7766a73d5802…`) and the file on the live address is the signed one (`ce20e006cb953018…`); the update button of 2.3.1 brings the new version (RELEASE_HISTORY.md) · ✅ installed and played in Android's emulators · 🟡 a real Android phone |
| 2.5.0 | Challenge a friend (a link with the ghost of a run; no server, no account) | ✅ released: public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `95f35cbd1230cefa…`); 2.4.0 brings the new version, with and without its service worker, and keeps the shards (RELEASE_HISTORY.md) · 🟡 the card and the link in real messengers, the share sheet of a real iPhone |
| 2.5.1 | Challenge a friend, polished (links that Apple's Messages leaves whole; the friend's ghost, the results, offline play) | ✅ released: public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `1c6e7b76d521d25d…`); 2.5.0 brings the new version, with and without its service worker, and keeps the shards (RELEASE_HISTORY.md) · 🟡 the card and the link in real messengers, the share sheet of a real iPhone |
| 2.5.2 | The Daily card, and small repairs (Play daily in view, a run at the page's own size on a phone, notices that can be read) | ✅ released: public check 13 of 13 and live check 56 of 56 with throwaway accounts, both deleted (signing in with them is refused); a challenge on the live site 12 of 12; the page is byte for byte the tested build (sha256 `547fbeab07f38e6c…`); 2.5.1 brings the new version, with and without its service worker, and keeps the shards (RELEASE_HISTORY.md) |
| 2.0.0 | Consolidation release: every required feature (including the verified cross-device leaderboard) implemented and tested, then two consecutive clean passes (no P0–P2); FINAL_REPORT.md | ✅ passes CW and CX clean, change review of 1.17.10 clean; see FINAL_REPORT.md |
| 1.9.0 | Course Codes: shareable `PC1.` codes and `?course=` links for Custom rules, per-course bests | ✅ (unit + reach + tunnels + stress + browser + deploy) |

## Features
| Area | Status |
|---|---|
| Physics, steering, jumps, falls, crashes | ✅ (unit + reach) |
| 39 segment types with guaranteed route, generation director | ✅ (unit + reach + stress) |
| Manual jump (keyboard, touch swipe, on-screen button on computers, gamepad A, toggle, remap, coyote/buffer) | ✅ (unit + browser + deploy; gamepad mocked) · 🟡 real controller / touchscreen feel |
| Fast fall (↓ / S, touch ▼, gamepad d-pad ↓, toggle, remap) | ✅ (unit + browser) · 🟡 feel on real devices |
| Rideable tunnels: 12 variants, solid roofs, rooftop routes, scoring, camera, colours | ✅ (unit + tunnels.js + browser) · 🟡 visual review of camera fade |
| Customisation studio, 29 themes (all pass the readability check), codes / JSON | ✅ (unit + browser) |
| Cosmetics (materials, patterns, trails) | ✅ runs without errors · 🟡 visual review of every combination |
| 7 modes, records, leaderboards | ✅ (browser) |
| Achievements, XP, statistics | ✅ (browser, partial — not every achievement is triggered by a test) |
| Save versioning, corruption recovery, export/import | ✅ (unit + browser) |
| Keyboard remap, conflicts, keyboard-only menus | ✅ (browser) |
| Touch controls (absolute steering since 1.12.42: the sphere goes to the point under the finger; swipe up = jump, swipe down = fast fall) | ✅ emulated touch in Chromium (Pixel 5 and iPhone 13 viewports, landscape) · 🟡 real iOS Safari / Android Chrome devices not tested |
| Gamepad | 🟡 needs a real controller |
| Audio / music | ✅ runs without errors · 🟡 listening test |
| Performance on Chromebooks / phones | 🟡 needs real hardware (Automatic preset scales resolution from measured frame time) |
| Offline PWA | ✅ service worker + offline reload over HTTP (deploy test) · 🟡 *Install* prompt on a real device |
| Google Sites embed | ✅ simulated cross-origin sandboxed embeds (deploy test) · 🟡 real Google Sites page |

## Ideas after 1.0
- Optional ghost replay of your best run.
- More segment types (loops, half-pipes).
- Colour-palette import from an image.
