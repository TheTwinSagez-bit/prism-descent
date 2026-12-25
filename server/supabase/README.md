# Online leaderboards: Supabase setup

## Live project (2026-12-18, v1.16.0)
The owner created the project **Prism Descent** (ref `efcumtwepvqtwzhyepdy`, organisation Sagez Games, free plan,
ca-central-1). Set up through the Supabase connector, with no paid feature and no secret in the repository:
- all three migrations applied (`list_migrations`: `daily_leaderboard`, `board_by_course`, `trigger_fn_grants`);
- Edge Functions deployed with `verify_jwt` on: `delete-account` version 1, `submit-daily` version 2. The deployed
  `submit-daily/index.ts` imports `_shared/game.mjs` from this repository on GitHub, pinned to the 1.16.0 release
  commit `e24406775dd916f7d12318e763e79446b43f9417` (`SIM_REV` `77f4130726e60e29`; the file there was checked
  byte-identical to the build). Version 1 was pinned to `84f9424` (1.15.6, `SIM_REV` `79250fb0f0cfe5ec`). The repository copy imports `../_shared/game.mjs`
  locally (used by the CLI and the tests); both forms load the same bytes;
- live checks (`node`-driven HTTPS from the development container, a throwaway account created and deleted each time;
  details in CHANGELOG 1.16.0; `tools/live-check.js` repeats them): 22 end-to-end checks passed on each version (sign-in, verified submit, inflated claim flagged,
  tampered recording refused, other game logic answered 409, closed day refused, public board, RLS refusals for every
  table and function, rename, reserved names, account deletion through the function); a full 30-minute recording
  (215,993 inputs) verified with the same score as the local verifier three times, 1.05–1.84 s round trip; Supabase's
  security advisor shows only the intended `daily_board` owner-rights view and the RLS tables with no policies;
- the owner set the Site URL and redirect URL (2026-12-18); the game's `ONLINE_CONFIG` holds the project URL and its
  publishable key since 1.16.1, so online play is on in the published game (verified in a real browser against the
  project: CHANGELOG 1.16.1).

### Real players are on the boards (2026-12-19)
The first real username account appeared on 2026-12-19. From now on, cleaning up after a live check deletes only its own
throwaway accounts (by name, through the game's delete path). It never empties tables, and it leaves `signup_log`
(rows expire after a day). Live checks also no longer assume an empty board.

### 2.1.10 (2026-12-25)
- `submit-run` deployed as version 5 and `submit-daily` as version 7, `verify_jwt` on, **before** the page (new `SIM_REV` `3cd24fa3f15b91da`: safe spots). Their entry files import `game.mjs`, `serve.ts` and `older.ts` from this repository on GitHub, pinned to the 2.1.10 commit `2114c1bece0c14281744fcbd271b6cb668450cb9` (`game.mjs` sha256 `f8cfbac14311e4081aaaa86f12899dddd092b952060e55d0b10e367a4bab0189`); every file there, and the earlier releases' `game.mjs` named in `older.ts`, was checked byte-identical to the build or its release commit.
- Runs of version 2.1.9 were accepted by the new functions before the page changed and again after it (live check from the 2.1.9 release, 56/56 both times), and a rehearsal with the files that were deployed re-played 64 runs of 2.1.6, 2.1.7, 2.1.9 and 2.1.10 with 128 revives without a difference.
- `create-account`, `delete-account` and the database are unchanged.
- Public check 13/13, live check 56/56, both test accounts deleted.

### 2.1.7 (2026-12-24)
- `submit-run` deployed as version 4 and `submit-daily` as version 6, `verify_jwt` on (new `SIM_REV` `d0c39f4f92d3ebb0`: safe spots, and the place and speed of a revive). Their entry files import `game.mjs` and `serve.ts` from this repository on GitHub, pinned to the 2.1.7 commit `fb04c22c0f3ce99cf986446b4ecca4bdae1196da`; `game.mjs` (sha256 `f3a19959b643610b3992c725c8cad3e7ce0bc8d4a90e4aef2457f25605b35676`), `serve.ts` and `handler.mjs` there were checked byte-identical to the build. `serve.ts` and `handler.mjs` have not changed since 2.1.0.
- `create-account`, `delete-account` and the database are unchanged.
- `tools/live-check.js` passed 56/56 after deployment.

### 2.1.0 (2026-12-21)
- Migration `unranked_boards` applied (`mode_scores_board_check` now also allows the `u-` boards).
- `submit-run` deployed as version 3 and `submit-daily` as version 5, `verify_jwt` on. Both import `game.mjs` pinned to the 2.1.0 commit `a790cc6f20e3a71186a8e7c2ab9a93b6b24ff9d5` (sha256 `76168866da85ad7f677a954987d5f2dc249242963a4d6e85e79bc70f25e85d5a`, checked byte-identical to the build), plus the current `_shared/serve.ts` and `_shared/handler.mjs` (both checked byte-identical at that commit).
- `create-account` and `delete-account` are unchanged.
- `tools/live-check.js` passed 56/56 after deployment, including revived unranked Classic (3 revives) and unranked Daily (2), ranked Hardcore (1), and refusals of 3 revives on a ranked board and of 2 on the ranked Daily.

### 1.17.8 (2026-12-21)
- `create-account` deployed as version 10, pinned to the 1.17.8 commit `7705900` (the three shared files compared byte for byte with the tested ones; `verify_jwt` off as before). It now refuses default-name look-alikes itself. `tools/live-check.js` passed 47/47 before and after.
- `submit-run`, `submit-daily` and `delete-account` are unchanged (their code did not change).

### 1.17.7 (2026-12-21)
- Migration `default_forms_folded` (`20261225000000`): the default names' forms are matched on the folded name, so "Player.ABCDEF12" cannot be chosen beside a new account's default "Player-ABCDEF12". Applied to the live project on 2026-12-20; `tools/live-check.js` passed 46/46 after it. `create-account` is still version 9 (1.17.6): it does not yet refuse those usernames itself, the database trigger does (answered `reserved username`). (Version 10, deployed with 1.17.8, refuses them too.)

### 1.17.6 (2026-12-20)
- Migration `names_fold_guard` (`20261224000000`): the name trigger skips names over 20 characters (the length check refuses them), requires a letter or digit, and compares folded names under a transaction lock so two simultaneous renames cannot both pass.
- `create-account` answers a name refused by the database's own rules with `reserved username` instead of a server error.
- `create-account` version 9 deployed (`verify_jwt` off). Its entry file imports `_shared/serve.ts` from this repository on GitHub, pinned to commit `86f3dc7e21cea242f04322e5d9734ed2d8cfa47c`; `serve.ts` and `handler.mjs` there were checked byte-identical to the build. `tools/live-check.js` passed 46/46.
- `submit-run` v2, `submit-daily` v4 and `delete-account` v3 stay on their 1.17.1 deployments.

### 1.17.4 (2026-12-19)
- Migration `names_folded_unique` (`20261223000000`) applied: display names are also unique without their separators, and staff-like names are matched with and without a trailing number.
- `create-account` stayed on version 8 (the 1.17.3 build) until 1.17.6.

### 1.17.3 (2026-12-19)
- Migration `staff_names_folded` applied (look-alike staff names) and `create-account` version 8 deployed from commit `24d7f8e`. `tools/live-check.js` passed 44/44.
- The other three functions stay on their 1.17.1 deployments (unchanged paths, unchanged game logic).

### 1.17.2 (2026-12-19)
- Migration `signup_attempts_reserved_names` (`20261221000000`):
  - `signup_log` gains `id` and `ok`.
  - New functions `signup_attempt` and `signup_done` add per-caller attempt limits and refusal reasons.
  - `profiles_reserved_names` also refuses staff-like names.
  - `allow_signup` is kept for the function versions that called it. Drop it in a later migration once nothing calls it.
- `create-account` version 7 deployed from commit `1e518b8` (with `verify_jwt` off). `submit-run` v2, `submit-daily` v4 and `delete-account` v3 stay on their 1.17.1 deployments: their paths and the game logic are unchanged. Redeploy them with the next logic change. `tools/live-check.js` passed 43/43.
- E-mail confirmation is on for the public sign-up endpoint (seen in the live Auth logs: sign-ups ask for a confirmation e-mail). Keep it on: with it off, anyone could make confirmed accounts with ordinary addresses outside create-account's limits.

### 1.17.1 (2026-12-19)
- All four functions redeployed from commit `829462786afd84f200d0b7505ff914e23fe4438c`:
  - `submit-run` version 2 and `submit-daily` version 4 pin `game.mjs` to that commit (sha256 `e796ef46…3f97`, checked byte-identical to the build).
  - `create-account` version 6 runs with `verify_jwt` off; `delete-account` is version 3.
  - `tools/live-check.js` passed 41/41.
- Migration history also lists `player_domain_guard` and `player_domain_guard_revert`. A trigger meant to keep the reserved domain to `create-account` refused `create-account` itself, so it was dropped minutes later; the net schema is unchanged and neither file is in this folder. Supabase Auth's public endpoints refuse `.invalid` addresses, and the live check asserts this on every run.
- Pass CP probe of the live platform: a client-sent `X-Forwarded-For` is replaced, and a client-sent `cf-connecting-ip` is refused. `callerIp` now reads the platform's own headers first.

### 1.17.0 (2026-12-18)
- Migrations `mode_boards_accounts` (`mode_scores`, the public `mode_board` view, `record_mode_score`, `signup_log`,
  `allow_signup`, `my_scores`) and `name_new_account` applied.
- Edge Functions:
  - `submit-run` version 1 (new, `verify_jwt` on) and `submit-daily` version 3 import `_shared/game.mjs` from commit
    `d8320e3c270527f586b95a91d912abe03522c11d` (sha256 `582a962a…ac3c`, checked byte-identical to the build).
  - `create-account` version 3 is deployed with **`verify_jwt` off** on purpose: players call it before they have an
    account. It checks the name and password itself and is rate-limited per hashed caller address and in total.
  - `delete-account` version 2 carries the updated handlers.
- `tools/live-check.js` makes its own account (`LIVE_USER`) and passed 39/39 (CHANGELOG 1.17.0).
- Step 2 below (custom SMTP) is no longer needed for players: username accounts send no e-mail. It only matters for
  the optional e-mail-link sign-in.

### Owner steps still needed (the connector cannot change Auth settings)
1. ✅ (owner, 2026-12-18) **Dashboard → Authentication → URL Configuration:** Site URL `https://thetwinsagez-bit.github.io/prism-descent/`, and
   add the same address under Redirect URLs. Then tell Claude: it fills `ONLINE_CONFIG` (project URL and the
   `sb_publishable_…` key, both public by design) and releases.
2. **Who can sign in:** Supabase's built-in mailer sends sign-in e-mails only to the addresses of the organisation's
   team, with a small hourly limit for the whole project. That is enough for the owner to verify the board across
   devices. For other players, set up **custom SMTP** (Authentication → Emails → SMTP; providers with a free tier
   exist, but that means creating an account with one, which is the owner's decision) and review Authentication →
   Rate Limits. Until then, other players see "Online sign-in is not open to this address yet" and can still view the
   board. CAPTCHA (step 4 below) is advised before announcing the board publicly.

What is in this folder:
- `migrations/…_daily_leaderboard.sql`: tables (`profiles`, `daily_scores`, `submit_log`), the public `daily_board` view,
  row-level security and the two functions the Edge Function calls. Tested against PostgreSQL 16 by `tests/supabase-sql.sh`.
  Supabase's database linter will flag `daily_board` as a security-definer view: that is intended (it is the only public
  window and selects only public columns), so the warning can be acknowledged.
- `functions/submit-daily`, `functions/delete-account`: Edge Functions (Deno). `functions/_shared/game.mjs` is generated
  by `node tools/build.js` from `src/` and `server/` (the game's own logic, the verifier and the request handlers), so the
  server re-simulates runs with exactly the code the game runs. Tested by `tests/supabase.js` (Node, and Deno when available).
- `migrations/…_board_by_course.sql`: one board per course version (pass CG b2).
- Later migrations: trigger grants, `mode_boards_accounts` and `name_new_account` (1.17.0), `signup_attempts_reserved_names` (1.17.2), `staff_names_folded` (1.17.3), `names_folded_unique` (1.17.4), `names_fold_guard` (1.17.6), `default_forms_folded` (1.17.7). `db push` applies all files in order.
- `functions/`: `submit-daily`, `submit-run`, `create-account` (deployed without the JWT check) and `delete-account`.
- `config.toml`: Supabase CLI settings (sign-in redirect to the GitHub Pages site).

## Steps
1. Create a free account at supabase.com and a new project (any region; note the database password somewhere safe).
2. Install the Supabase CLI (`npm i -g supabase`, or `npx supabase …` below), then from the repository root:
   ```bash
   npx supabase login
   npx supabase --workdir server link --project-ref <your-project-ref>
   npx supabase --workdir server db push
   npx supabase --workdir server functions deploy submit-daily
   npx supabase --workdir server functions deploy submit-run
   npx supabase --workdir server functions deploy delete-account
   npx supabase --workdir server functions deploy create-account --no-verify-jwt
   ```
   `create-account` must be deployed **without** the gateway's JWT check (`config.toml` says so too): players call it
   before they have an account. The other three keep it on. The Edge Functions get `SUPABASE_URL` and the server keys (`SUPABASE_SECRET_KEYS`, and the legacy
   `SUPABASE_SERVICE_ROLE_KEY` until Supabase retires it) from the platform automatically: no secret has to be set by
   hand, and no server key may ever be put in the repository. `serve.ts` uses the new secret key when present.
3. In the Supabase dashboard → Project Settings → API Keys, copy the **Project URL** and the **publishable** key (`sb_publishable_…`; since 1.16.0 the client sends it only in the `apikey` header, as Supabase requires, and the legacy `anon` JWT key, which Supabase retires at the end of 2026, still works) into
   `ONLINE_CONFIG` at the top of `src/online.js` (both values are designed to be public), run `node tools/build.js`,
   run the tests and push.
4. **Before announcing the board, protect the sign-in e-mails (pass BW F8).** The anon key is public, so a script can
   ask for sign-in links for any address: each request creates an account row, and the built-in mailer's limit is for
   the whole project, so a flood would stop real players from signing in. In the dashboard → Authentication, turn on
   **CAPTCHA protection** (Cloudflare Turnstile and hCaptcha have free tiers; this needs the owner to create that
   account and a small client change to send the token, not made yet) and/or set up **custom SMTP** with its own
   limits, and review the auth rate limits. Until then, keep the board low-key. Check the current limits in Supabase's
   documentation: they were not checked against a live project.
5. Dashboard → Authentication → URL Configuration: Site URL `https://thetwinsagez-bit.github.io/prism-descent/`
   (`config.toml` sets the same for the CLI). E-mail sign-in links use Supabase's built-in mailer, which has a low hourly
   limit on the free plan; that is fine for a small player base.
   A free project can be paused after a period without activity (about a week at the time of writing; check
   Supabase's current policy). While paused the board is unreachable and the game keeps runs queued; restore the
   project from the dashboard.
6. Live check (after deployment): sign in from the game's Settings → Online tab, play a Daily run, and confirm it
   appears on the online board; check the Edge Function's logs for its CPU time. Measured under Deno 2 on the
   development container (one Xeon core, 2026-12-17, v1.13.1): verifying a 5-minute run took 0.05–0.07 s, a 20-minute
   run 0.21–0.24 s and the longest accepted recording (30 minutes, 215,999 steps) 0.33–0.53 s, the first call slowest.
   A recording that reaches 30 minutes with the run still going is refused; one a step shorter is accepted as a quit
   run. Compare with Supabase's current per-request CPU limit for Edge Functions, which has not been checked against a
   live project yet. If the function is stopped for CPU, the game gives that run up after four server errors instead
   of retrying it for ever.

### 2.1.0 (2026-12-21)
- Migration `unranked_boards` (`20261226000000`): `mode_scores` also accepts the unranked boards (`u-` + a board, `u-<day>`). Existing rows untouched.
- `submit-run` and `submit-daily` must be redeployed (new `SIM_REV`: revives); `submit-run` routes unranked runs, Daily ones included, to the unranked boards. Deployment record: see RELEASE_HISTORY.md.

## Every release afterwards: keep the server on the game's logic (passes CG b1, CH b-F4)
With the Supabase connector (how the live project was set up), Claude redeploys `submit-daily` and `submit-run` with their game-logic
import pinned to the release commit (after that commit is on GitHub, and its `game.mjs` checked byte-identical), and
`delete-account` and `create-account` (with `verify_jwt` off) from `_shared/serve.ts` and `_shared/handler.mjs` (it needs no game logic). The CLI route below works
as well.

GitHub Pages deploys the game on every push to `main`, but the Edge Functions only change when they are deployed by
hand. Redeploy all four functions whenever anything under `server/supabase/functions/` changed since the commit you last
deployed (this includes the generated `_shared/game.mjs`, which carries the game logic and `SIM_REV`, its revision, as
well as server-only fixes that leave `SIM_REV` unchanged), and run `db push` when `migrations/` changed:
```bash
git diff --stat <commit you last deployed> HEAD -- server/supabase
npx supabase --workdir server db push
npx supabase --workdir server functions deploy submit-daily
npx supabase --workdir server functions deploy submit-run
npx supabase --workdir server functions deploy delete-account
npx supabase --workdir server functions deploy create-account --no-verify-jwt
```
All four share `_shared/`: `submit-run` carries the game logic for every mode but the Daily, so skipping it leaves those
boards answering "update" after the next `SIM_REV` change (pass CP b-F3). Run them from a checkout of exactly the commit being released, not from a branch with other unreleased work, and note
the commit you deployed (`git rev-parse HEAD`) for next time. Order (passes CJ b-F6, CK b-P4):
1. `db push` first, before the release reaches Pages, whenever a migration adds something the new page asks for (a
   column, a view field, a function): the new page's requests would otherwise fail until it is applied. A push to
   `main` deploys Pages at once, so run it from the release commit **before** that commit is pushed or merged to
   `main` (`git checkout <release commit>` on the release branch). Migrations only add or replace, so the page still
   being served keeps working with them.
2. The functions next, still before the release reaches Pages (since 2.1.10): they accept the runs of the releases in
   `_shared/older.ts` as well as their own, so a page that is a step behind loses nothing. **A release that changes the game
   logic (`SIM_REV`) first adds the release before it to the top of `_shared/older.ts`**, pinned to that release's commit.
   They import from GitHub at the release commit, so that commit must be on GitHub first (a branch is enough).
3. Then push to `main`.

If the server is left a step behind, it answers runs from the new page with "update" (HTTP 409) and the game keeps them
waiting, trying again every 30 minutes, until the server is updated or the day's course closes (about two days); the results
screen says "waiting for the leaderboard to update". A run from a release that is not in the list is refused, and the player
is told that it is from an older version.

## Removing it
Empty `ONLINE_CONFIG` again and push: the online features disappear and the game is exactly as before. Deleting the
Supabase project removes all accounts and scores.
