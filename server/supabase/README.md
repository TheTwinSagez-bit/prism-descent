# Online Daily leaderboard: Supabase setup (owner steps)

Everything here is optional. The game plays fully offline without it, and the online features stay hidden until the
two public values in step 3 are filled in. Supabase's free plan is expected to be enough (not yet checked on a live project); nothing here needs a paid plan. Only the
owner can create the account and project (steps 1–2); nothing has been created on the owner's behalf.

What is in this folder:
- `migrations/…_daily_leaderboard.sql`: tables (`profiles`, `daily_scores`, `submit_log`), the public `daily_board` view,
  row-level security and the two functions the Edge Function calls. Tested against PostgreSQL 16 by `tests/supabase-sql.sh`.
  Supabase's database linter will flag `daily_board` as a security-definer view: that is intended (it is the only public
  window and selects only public columns), so the warning can be acknowledged.
- `functions/submit-daily`, `functions/delete-account`: Edge Functions (Deno). `functions/_shared/game.mjs` is generated
  by `node tools/build.js` from `src/` and `server/` (the game's own logic, the verifier and the request handlers), so the
  server re-simulates runs with exactly the code the game runs. Tested by `tests/supabase.js` (Node, and Deno when available).
- `migrations/…_board_by_course.sql`: one board per course version (pass CG b2); `db push` applies both files in order.
- `config.toml`: Supabase CLI settings (sign-in redirect to the GitHub Pages site).

## Steps
1. Create a free account at supabase.com and a new project (any region; note the database password somewhere safe).
2. Install the Supabase CLI (`npm i -g supabase`, or `npx supabase …` below), then from the repository root:
   ```bash
   npx supabase login
   npx supabase --workdir server link --project-ref <your-project-ref>
   npx supabase --workdir server db push
   npx supabase --workdir server functions deploy submit-daily
   npx supabase --workdir server functions deploy delete-account
   ```
   The Edge Functions get `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the platform automatically: no secret has
   to be set by hand, and the service-role key must never be put in the repository.
3. In the Supabase dashboard → Project Settings → API, copy the **Project URL** and the legacy **anon public** key (a JWT; the newer `sb_publishable_…` keys have not been tested with this client and the functions' JWT check) into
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

## Every release afterwards: keep the server on the game's logic (passes CG b1, CH b-F4)
GitHub Pages deploys the game on every push to `main`, but the Edge Functions only change when they are deployed by
hand. Redeploy both functions whenever anything under `server/supabase/functions/` changed since the commit you last
deployed (this includes the generated `_shared/game.mjs`, which carries the game logic and `SIM_REV`, its revision, as
well as server-only fixes that leave `SIM_REV` unchanged), and run `db push` when `migrations/` changed:
```bash
git diff --stat <commit you last deployed> HEAD -- server/supabase
npx supabase --workdir server db push
npx supabase --workdir server functions deploy submit-daily
npx supabase --workdir server functions deploy delete-account
```
Run them from a checkout of exactly the commit being released, not from a branch with other unreleased work, and note
the commit you deployed (`git rev-parse HEAD`) for next time. Order (passes CJ b-F6, CK b-P4):
1. `db push` first, before the release reaches Pages, whenever a migration adds something the new page asks for (a
   column, a view field, a function): the new page's requests would otherwise fail until it is applied. A push to
   `main` deploys Pages at once, so run it from the release commit **before** that commit is pushed or merged to
   `main` (`git checkout <release commit>` on the release branch). Migrations only add or replace, so the page still
   being served keeps working with them.
2. The functions about 10 minutes after the release's Pages deployment has finished: a page still cached by a browser
   is then rarely older than the server. Until the server is
updated, it answers runs from the new page with "update" (HTTP 409) and the game keeps them waiting, trying again every
30 minutes, until the server is updated or the day's course closes (about two days); the results screen says "waiting
for the leaderboard to update". A run from a page older than the server is refused (the page asks for a reload; a run
played on an older version says so). Nothing is lost while the server is a step behind, but no Daily run is ranked either.

## Removing it
Empty `ONLINE_CONFIG` again and push: the online features disappear and the game is exactly as before. Deleting the
Supabase project removes all accounts and scores.
