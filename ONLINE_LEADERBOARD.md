# Online leaderboard — design (v1.13.0, Daily Challenge first)

Status: **phases 1–2 shipped in v1.12.41; the code of phases 3–4 shipped in v1.13.0. Since v1.16.0 (2026-12-18) the backend is live** on the owner's free-plan Supabase project and verified end to end from the development container (`server/supabase/README.md` → *Live project*). Since v1.16.1 the owner has set the sign-in Site URL and online play is on in the published game; on 2026-12-21 the owner reported signing in on two devices and seeing the same verified scores on both (the owner's cross-device check); phase 5 follows. **Since v1.17.0 every ranked mode has its own verified board**, username accounts need no e-mail (`create-account`), and the menu and results screen show the online features (CHANGELOG 1.17.0). Owner decision of 2026-12-16 (AUTONOMOUS_DEVELOPMENT.md → *Online leaderboard*). Nothing online ships until it is built, tested and released.

## Goals and non-negotiables
- Solo play stays account-free and fully offline. The online code is part of the page but does nothing (no request, nothing shown) until the owner configures it; it is never needed to start or finish a run, and fails silently to "offline". The offline single-file build keeps working with no network.
- An account is needed only to take part in ranked boards. Since 1.17.0 signing in is opt-in from the menu's account bar, the results screen of a ranked run, the Online leaderboards screen and Settings → Online; guests can read every board.
- Only server-verified scores appear on the board, and they sync to every device signed in to the same account.
- Daily Challenge first. The design is per-board, so Weekly and other modes can follow.
- Free projects can be paused by Supabase after a period without activity (about a week at the time of writing; check the current policy). A paused project answers no requests, so the game keeps runs queued and the board shows it as unreachable until the owner restores the project from the dashboard.
- Free tier only. Nothing is bought, no paid plan is activated, and no external account is created without the owner's approval. Until the owner creates the project, everything runs against a mock backend that has the same API.

## Recommended stack: Supabase free plan
| Need | Supabase piece | Why |
|---|---|---|
| Accounts | Supabase Auth. Since 1.17.0: username and password accounts made by the `create-account` function (no e-mail address; Supabase stores the password hash). The e-mail link remains as an option | works from GitHub Pages; no mailer needed for players |
| Data | Postgres with row-level security | players can read boards but never write scores directly |
| Verification | an Edge Function (Deno) running the game's own `util/track/biomes/physics/modes` scripts | The free plan's per-request CPU limit (documented as about 2 s; not yet checked on a live project). Under Deno 2 on the development container a 5-minute run verified in 0.05–0.07 s (2026-12-17, v1.13.1; see server/supabase/README.md step 6). An earlier 0.67 s figure (2026-12-16, Node) timed the bot steering that produced the recording as well, so it is not the verification cost |

Rejected: Cloudflare Workers Free, because its 10 ms CPU limit per request is too little to re-simulate a run. Firebase Cloud Functions need the paid Blaze plan.

## How a ranked Daily run works
1. **Recording:** during a ranked Daily run, the client records one quantised input per physics step (`SIM_DT`): steering in 1/20 steps plus the jump and fast-fall flags. This is the encoding `tests/replay.js` already proves deterministic. The steering the physics receives is the quantised value in every Daily run, ranked or not, so what is recorded is exactly what was simulated.
2. **Submission:** after the run, if signed in and online, the client sends `{ day, gen, sim, version, inputs (the compact recording: one character per physics step, not compressed), clientScore }`. Offline submissions queue in localStorage: a Daily run for that day's board or the day before (a run finished just before midnight can still be sent the next day), a Weekly run until its week is over (or the day after); any other run waits as long as it takes (since 2.1.10; a week before). A run whose day or week is over is dropped, and a signed-in player is told. Waiting runs keep under about 1.5 million characters in total; the oldest is dropped first, other accounts' runs before the player's own, and the player is told.
3. **Verification (server):** the Edge Function:
   - rebuilds the seed from `day` and `COURSE_GEN`; the client never chooses the seed;
   - re-simulates every step with the same physics and the same headless scoring;
   - takes **its own** result as the score, never the client's.
4. **Anti-cheat:**
   - the server computes the score;
   - the day window is enforced from server time: a day is open while it is that date anywhere on Earth (UTC−12 … UTC+14) plus a 2-hour grace period, about 52 hours in all, so players in every time zone get the whole of their own day;
   - **fairness limit (stated, pass BX b-4):** every Daily course is generated from a public seed (`DAILY-<date>-<gen>`), so a player who sets the device clock ahead can practise, or let a bot work out, a course before its day opens. Re-simulation still requires the inputs to come from the real game rules; it cannot stop rehearsal. Hiding the seed would need the server to hand out each day's seed, which is not built;
   - inputs are bounded: step count at most the time cap, steering at most 1 per step;
   - a rate limit per account;
   - the game-logic revision `sim` (`SIM_REV`) and the course generation `gen` must be the server's own; otherwise the server answers 409 `update` with its `version`, and the game keeps the run if it is newer than the server (it waits for the server's update) or gives it up if it is older (since 1.15.1). Since 2.1.10 the server also knows the game logic of the releases listed in `server/supabase/functions/_shared/older.ts` and re-plays such a run with the logic it was played on (`withOlder` in `server/verify-core.js`; only releases with the same `COURSE_GEN`; a run of an earlier release may be revived at most `MAX_BACK` = 600 m back, because those set no limit and what lies on the way counts again), so an update no longer costs anyone a waiting run; a submission without `sim` (from before 1.15.1) is checked by `gen` alone;
   - a run whose server score differs from the client's (any difference) is kept but flagged;
   - a ghost-style plausibility check, so a run that never leaves the safe corridor bot-perfectly for minutes can be flagged for review. **Not implemented in v1.13.0.**

   Re-simulation stops forged scores. It cannot stop a perfect input stream made by a bot. That limit is stated in the game, in Settings → Online (since v1.13.2), and here.
5. **Revives and unranked boards (2.1):** a revive is the one character `!` right after the step the run crashed on. The server re-plays it with `RunSim.revive` (the sphere goes back to its last safe spot, combo and chains cleared) and refuses a recording with a mark where the run had not crashed, or more marks than allowed: one for a ranked run, three for an unranked one (`unranked: true` in the submission). Unranked runs are stored in `mode_scores` on boards named `u-` + the ranked board, `u-<day>` for the Daily Challenge; `submit-run` takes unranked Daily runs, `submit-daily` stays ranked.
6. **Sync:** the board (the top 50) is fetched when a board is opened on the Online leaderboards screen or the results screen (a submission clears the cached board, so the next opening fetches it again; since 1.17.4 a board on screen is loaded again when the player's verified best or name changes); the player's own verified best and rank come back in each submission's answer, and since 1.17.0 the `my_scores` function returns them for every board, so they follow the account to any device. Local records stay local as before.

## Engineering work needed first
- **Headless scoring:** scoring now lives inside `Main.update` (event handling mixed with effects and UI). It has to move into one pure function, shared by the client and the verifier, that applies the run events to the score. A golden test pins identical scores for recorded runs.
- **Cross-engine determinism:** `Math.sin` and similar functions may differ by one unit in the last place between JavaScript engines (V8 on the server, JavaScriptCore on iPhones). The server's result is authoritative, so a tiny divergence changes the ranked score rather than rejecting the run. The size of that divergence must be measured on real Safari before launch (owner device check). Since 1.16.0 the re-simulated files use no `Math.hypot` (engine-dependent rounding that decided crashes; pass CO); `Math.sin`, `Math.cos`, `Math.atan`, `Math.exp` and `Math.pow` remain, and Firefox (SpiderMonkey) is a third engine to compare.
- **Size:** about 120 inputs per second, one character each, so roughly 36 KB for a 5-minute run before compression. That is acceptable.

## Data model (Postgres)
- `profiles(id → auth.users, display_name unique, created_at)`
- `daily_scores(user_id, day_key, score, dist, time_s, gen, version, inputs_hash, verified_at, flagged)`; one best row per user and day, upserted only by the Edge Function (service role)
- Since 1.17.0: `mode_scores(user_id, board, gen, score, …)` with the public view `mode_board` (one board per ranked mode, Time Trial duration and week); `my_scores()` (the caller's own bests and ranks); `signup_log` (hashed caller keys of the last day, for the limit on new accounts; private).
- RLS: since v1.13.3 nobody can read `daily_scores` or other players' profiles directly; the public board is the owner-rights view `daily_board` (name, score, distance, time, day, verified time, course version; no account ids; the game asks for its own course version's board). Players can `update` only their own `display_name`; no client `insert` or `update` on scores.
- Browser storage: the session tokens and the save live in this site's localStorage. On GitHub Pages every project of the same account (`thetwinsagez-bit.github.io/…`) shares that origin, so another page published there could read them; publish nothing untrusted under the same account, or move the game to its own domain before going live. (Since 2.4.0 the address stands in every installed Android app: after a move it has to go on serving the game, see android/README.md.)

## Owner steps (needed before going live; nothing is done without approval)
1. Create a free Supabase account and project. Only the owner can do this. ✅ 2026-12-18.
2. Paste the project URL and the public publishable key into the repository's config. These two values are meant to be public; server keys never leave the platform. ✅ v1.16.1.
3. Run the SQL migrations and deploy the Edge Functions. ✅ 2026-12-18, through the Supabase connector.
   After that, every release that changes anything under `server/supabase/` (the game logic in `game.mjs`, its `SIM_REV`, or server code; see `server/supabase/README.md`) needs the Edge Functions deployed again; until then the game keeps Daily runs waiting instead of losing them (pass CG b1).
4. Set the Auth Site URL and Redirect URL to `https://thetwinsagez-bit.github.io/prism-descent/` (dashboard → Authentication → URL Configuration; the connector cannot). ✅ 2026-12-18 (owner)
5. For players outside the project team: custom SMTP (the built-in mailer sends only to team addresses) and, before announcing, CAPTCHA. ⬜ owner decision.

## Phases
1. Headless scoring refactor + golden score test (no visible change). ✅ v1.12.41 (`RunSim`, `tests/score.js`).
2. Input recording for Daily runs + verifier as a Node module + tests (verifier result equals the client result for recorded runs). ✅ v1.12.41 (`RunRec`, `Main.record`, `server/verify.js`, `tests/verify.js`, browser end-to-end check). Recording format: one character per 1/120 s step, `chr(0x30 + (steer+20) + 41*flags)` with steer in −20..20 and flags 1 = jump, 2 = fast fall; a token `'*' + chr(0x30+sens*20) + chr(0x30+cf)` (cf 1 = Manual jump on, 2 = Fast fall on) starts the recording and follows every settings change. About 7 KB a minute before compression.
3. Client online layer (inactive until configured, offline-safe) + mock backend + browser tests (sign-in, submit, offline queue, board display, unreachable service). ✅ v1.13.0 (`src/online.js`, `server/mock.js`, `tests/online.js`, browser checks); off until configured.
4. Supabase SQL and Edge Function packaged; owner setup; live verification. Package ✅ v1.13.0 (`server/supabase/`, `tests/supabase.js`, `tests/supabase-sql.sh`); project ✅ and backend live-verified ✅ v1.16.0; Site URL ✅ v1.16.1; the owner's cross-device check ✅ 2026-12-21.
5. Website and documentation update: the Google Site's "No accounts, no servers" statement changes to "No account needed to play; optional sign-in for online leaderboards".
