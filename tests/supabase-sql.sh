#!/usr/bin/env bash
# Leaderboard phase 4: applies the SQL migration to a throwaway local PostgreSQL (16+) with a minimal stand-in for the
# parts of Supabase it relies on (the auth.users table, auth.uid(), the anon / authenticated / service_role roles), then
# checks sign-up profiles, row-level security, the column grant, the rate limit and best-score keeping.
# Needs the PostgreSQL server binaries (initdb, pg_ctl); run as root it uses the `postgres` system user. Not part of CI.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$PGBIN/initdb" ] || { echo "supabase-sql: no PostgreSQL server binaries found (set PGBIN)"; exit 0; }
DIR=$(mktemp -d); PORT=${PGPORT_TEST:-55432}
AS=(); if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS=(runuser -u postgres --); fi
cleanup() { "${AS[@]}" "$PGBIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT
"${AS[@]}" "$PGBIN/initdb" -D "$DIR/db" -U postgres -A trust >/dev/null
"${AS[@]}" "$PGBIN/pg_ctl" -D "$DIR/db" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
PSQL=("${AS[@]}" psql -h "$DIR" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -At)
"${PSQL[@]}" <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
SQL
for f in server/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f"; done # every migration, in order
cat > "$DIR/t.sql" <<'SQL'
\set QUIET on
create temp table r (name text, ok boolean);
grant all on r to anon, authenticated, service_role;
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@example.invalid'), ('22222222-2222-2222-2222-222222222222', 'b@example.invalid');
insert into r select 'sign-up creates a profile', (select count(*) = 2 and bool_and(display_name like 'Player-%') from public.profiles);
-- a player renames themselves, not others; names are checked and unique (case-insensitive)
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update public.profiles set display_name = 'Prism Ace' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set display_name = 'Hijack' where id = '22222222-2222-2222-2222-222222222222';
do $$ begin begin update public.profiles set display_name = 'x' where id = auth.uid(); insert into r values ('short name refused', false); exception when check_violation then insert into r values ('short name refused', true); end; end $$;
do $$ begin begin update public.profiles set created_at = now() - interval '1 year' where id = auth.uid(); insert into r values ('only display_name is writable', false); exception when insufficient_privilege then insert into r values ('only display_name is writable', true); end; end $$;
do $$ begin begin insert into public.daily_scores (user_id, day_key, score, dist, time_s, gen, inputs_hash) values (auth.uid(), '2026-12-16', 999999, 1, 1, '1.9', 'x'); insert into r values ('players cannot write scores', false); exception when insufficient_privilege then insert into r values ('players cannot write scores', true); end; end $$;
do $$ begin begin perform public.record_daily_score(auth.uid(), '2026-12-16', 999999, 1, 1, '1.9', '', 'x', false); insert into r values ('players cannot call the score function', false); exception when insufficient_privilege then insert into r values ('players cannot call the score function', true); end; end $$;
do $$ begin begin update public.profiles set display_name = 'player-9abcdef0' where id = auth.uid(); insert into r values ('default-name forms reserved (BV4)', false); exception when check_violation then insert into r values ('default-name forms reserved (BV4)', true); end; end $$;
do $$ begin begin truncate public.profiles; insert into r values ('no TRUNCATE for players (BV5)', false); exception when insufficient_privilege then insert into r values ('no TRUNCATE for players (BV5)', true); end; end $$;
do $$ begin begin perform created_at from public.profiles; insert into r values ('sign-up time private (BV5)', false); exception when insufficient_privilege then insert into r values ('sign-up time private (BV5)', true); end; end $$;
reset role;
-- checked with full rights: a player cannot see another's profile any more (BX b-7)
insert into r select 'rename own profile only', (select display_name = 'Prism Ace' from public.profiles where id = '11111111-1111-1111-1111-111111111111') and (select display_name like 'Player-%' from public.profiles where id = '22222222-2222-2222-2222-222222222222');
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into r select 'a player reads only their own profile (BX b-7)', (select count(*) = 1 and bool_and(id = auth.uid()) from public.profiles);
do $$ begin begin update public.profiles set display_name = 'PRISM ACE' where id = auth.uid(); insert into r values ('duplicate name refused', false); exception when unique_violation then insert into r values ('duplicate name refused', true); end; end $$;
reset role;
-- the Edge Function (service role): best score kept, rank, rate limit
set role service_role;
create temp table x as select * from public.record_daily_score('11111111-1111-1111-1111-111111111111', '2026-12-16', 500, 100, 30, '1.9', '1.12.43', 'h1', false);
insert into r select 'first score stored', (select best = 500 and rank = 1 from x);
insert into r select 'lower score keeps the best', (select best = 500 from public.record_daily_score('11111111-1111-1111-1111-111111111111', '2026-12-16', 300, 50, 20, '1.9', '1.12.43', 'h2', false));
insert into r select 'higher score replaces it', (select best = 700 and rank = 1 from public.record_daily_score('11111111-1111-1111-1111-111111111111', '2026-12-16', 700, 140, 40, '1.9', '1.12.43', 'h3', false));
insert into r select 'a run on a new course replaces the old course run, ranked among its own course (CG b2)', (select best = 900 from public.record_daily_score('11111111-1111-1111-1111-111111111111', '2026-12-17', 900, 100, 30, '1.8', '1.15.0', 'g1', false))
  and (select best = 100 and rank = 1 from public.record_daily_score('11111111-1111-1111-1111-111111111111', '2026-12-17', 100, 20, 9, '1.9', '1.15.1', 'g2', false))
  and (select best = 50 and rank = 1 from public.record_daily_score('22222222-2222-2222-2222-222222222222', '2026-12-17', 50, 10, 5, '1.8', '1.15.0', 'g3', false));
insert into r select 'second player ranked below', (select best = 600 and rank = 2 from public.record_daily_score('22222222-2222-2222-2222-222222222222', '2026-12-16', 600, 120, 35, '1.9', '1.12.43', 'h4', false));
insert into r select 'rate limit allows 30 an hour', (select bool_and(public.allow_submit('11111111-1111-1111-1111-111111111111', 30)) from generate_series(1, 30));
insert into r select 'and refuses the 31st', (select not public.allow_submit('11111111-1111-1111-1111-111111111111', 30));
insert into r select 'refused calls are not logged (BV11)', (select bool_and(not public.allow_submit('11111111-1111-1111-1111-111111111111', 30)) from generate_series(1, 20)) and (select count(*) = 30 from public.submit_log where user_id = '11111111-1111-1111-1111-111111111111');
reset role;
-- the public board (anon): names and scores, no e-mail; nothing else is readable
set role anon;
insert into r select 'anon reads the board in order', (select string_agg(display_name || ':' || score, ',' order by score desc, verified_at) ~ '^Prism Ace:700,Player-22222222:600$' from public.daily_board where day_key = '2026-12-16');
do $$ begin begin perform * from public.daily_scores; insert into r values ('scores table not readable: no ids, flags or hashes (BX b-7)', false); exception when insufficient_privilege then insert into r values ('scores table not readable: no ids, flags or hashes (BX b-7)', true); end; end $$;
do $$ begin begin perform id from public.profiles; insert into r values ('profiles not readable by anon (BX b-7)', false); exception when insufficient_privilege then insert into r values ('profiles not readable by anon (BX b-7)', true); end; end $$;
insert into r select 'the board view has no account id column (BX b-7)', not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'daily_board' and column_name in ('user_id', 'flagged', 'inputs_hash'));
do $$ begin begin perform * from public.submit_log; insert into r values ('submit log is private', false); exception when insufficient_privilege then insert into r values ('submit log is private', true); end; end $$;
insert into r select 'board view only readable (BV5)', not has_table_privilege('anon', 'public.daily_board', 'INSERT, UPDATE, DELETE, TRUNCATE') and not has_table_privilege('authenticated', 'public.daily_board', 'INSERT, UPDATE, DELETE, TRUNCATE');
do $$ begin begin perform * from auth.users; insert into r values ('no e-mail exposed', false); exception when insufficient_privilege then insert into r values ('no e-mail exposed', true); end; end $$;
reset role;
-- two accounts whose ids share the first 8 hex digits: the sign-up still succeeds with the longer form (BV4)
insert into auth.users (id, email) values ('99999999-aaaa-4000-8000-000000000002', 'd@example.invalid');
insert into auth.users (id, email) values ('99999999-0000-4000-8000-000000000001', 'c@example.invalid');
insert into r select 'sign-up survives a default-name clash (BV4)', (select display_name = 'P-9999999900004000' from public.profiles where id = '99999999-0000-4000-8000-000000000001');
-- 1.17: mode boards, the first name of a username account, the sign-up limit, the player's own scores
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin begin insert into public.mode_scores (user_id, board, gen, score, dist, time_s, seed, inputs_hash) values (auth.uid(), 'classic', '1.9', 1, 1, 1, 'ABCDEFGH', 'x'); insert into r values ('players cannot write mode scores', false); exception when insufficient_privilege then insert into r values ('players cannot write mode scores', true); end; end $$;
do $$ begin begin perform public.record_mode_score(auth.uid(), 'classic', '1.9', 1, 1, 1, 'ABCDEFGH', '', 'x', false); insert into r values ('players cannot call the mode score function', false); exception when insufficient_privilege then insert into r values ('players cannot call the mode score function', true); end; end $$;
do $$ begin begin perform public.allow_signup('x', 5, 200); insert into r values ('players cannot call the sign-up limit', false); exception when insufficient_privilege then insert into r values ('players cannot call the sign-up limit', true); end; end $$;
do $$ begin begin perform public.signup_attempt(array['x'], 5, 30, 200); insert into r values ('players cannot call signup_attempt', false); exception when insufficient_privilege then insert into r values ('players cannot call signup_attempt', true); end; end $$;
do $$ begin begin perform public.signup_done(1); insert into r values ('players cannot call signup_done', false); exception when insufficient_privilege then insert into r values ('players cannot call signup_done', true); end; end $$;
do $$ begin begin update public.profiles set display_name = 'The_Admin2' where id = auth.uid(); insert into r values ('staff-like names reserved (CQ b-P3-3)', false); exception when check_violation then insert into r values ('staff-like names reserved (CQ b-P3-3)', true); end; end $$;
do $$ declare n text; bad text := ''; begin foreach n in array array['Admin.', 'A dmin', 'Adm1n', 'M0d_7', '5taff', 'Twin.Sagez', 'Pr1sm Descent', 'Suppor7'] loop
  begin update public.profiles set display_name = n where id = auth.uid(); bad := bad || n || ','; exception when check_violation then null; end; end loop;
  insert into r values ('look-alike staff names reserved (CR b-P4)' || bad, bad = ''); end $$;
do $$ begin update public.profiles set display_name = 'Modest Dev0n' where id = auth.uid(); update public.profiles set display_name = 'Prism Ace' where id = auth.uid(); insert into r values ('ordinary names still allowed (CR)', true); exception when others then insert into r values ('ordinary names still allowed (CR)', false); end $$;
reset role; insert into auth.users (id, email) values ('55555555-5555-4555-8555-555555555555', 'top@example.com'); update public.profiles set display_name = 'Top Player' where id = '55555555-5555-4555-8555-555555555555'; set role authenticated;
do $$ declare n text; bad text := ''; begin foreach n in array array['Top_Player', 'top.player', 'TOPPLAYER', 'T-o-p Player'] loop
  begin update public.profiles set display_name = n where id = auth.uid(); bad := bad || n || ','; exception when unique_violation then null; end; end loop;
  insert into r values ('names differing only by separators are taken (CS b-P3-2)' || bad, bad = ''); end $$;
-- a look-alike of another player's default name is refused too, as a default form (CU b-P4-6)
do $$ declare n text; bad text := ''; begin foreach n in array array['Player 22222222', 'player_22222222', 'PLAYER.2222-2222'] loop
  begin update public.profiles set display_name = n where id = auth.uid(); bad := bad || n || ','; exception when unique_violation or check_violation then null; end; end loop;
  insert into r values ('look-alikes of a default name are refused (CS b-P3-2, CU b-P4-6)' || bad, bad = ''); end $$;
do $$ declare n text; bad text := ''; begin foreach n in array array['Player.ABCDEF12', 'player abcdef12', 'P_0123456789abcdef'] loop
  begin update public.profiles set display_name = n where id = auth.uid(); bad := bad || n || ','; exception when check_violation then null; end; end loop;
  insert into r values ('default-name look-alikes reserved (CU b-P4-6)' || bad, bad = ''); end $$;
do $$ declare n text; bad text := ''; begin foreach n in array array['...', '-_-', '. . .'] loop
  begin update public.profiles set display_name = n where id = auth.uid(); bad := bad || n || ','; exception when check_violation then null; end; end loop;
  insert into r values ('names need a letter or digit (CT b-P4-5)' || bad, bad = ''); end $$;
do $$ begin begin update public.profiles set display_name = repeat('admin', 2000) where id = auth.uid(); insert into r values ('an overlong name is refused by the length check (CT b-P4-6)', false); exception when check_violation then insert into r values ('an overlong name is refused by the length check (CT b-P4-6)', sqlerrm not like '%reserved%'); end; end $$;
do $$ begin begin update public.profiles set display_name = 'PrismDescent fan' where id = auth.uid(); insert into r values ('the game''s name reserved (CQ b-P3-3)', false); exception when check_violation then insert into r values ('the game''s name reserved (CQ b-P3-3)', true); end; end $$;
do $$ begin begin perform public.name_new_account(auth.uid(), 'Stolen'); insert into r values ('players cannot name accounts', false); exception when insufficient_privilege then insert into r values ('players cannot name accounts', true); end; end $$;
reset role;
insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'neo@players.prism-descent.invalid');
set role service_role;
insert into r select 'mode score stored and ranked', (select best = 800 and rank = 1 from public.record_mode_score('11111111-1111-1111-1111-111111111111', 'classic', '1.9', 800, 300, 40, 'ABCDEFGH', '1.17.0', 'm1', false));
insert into r select 'a lower mode score keeps the best', (select best = 800 from public.record_mode_score('11111111-1111-1111-1111-111111111111', 'classic', '1.9', 100, 30, 4, 'HGFEDCBA', '1.17.0', 'm2', false));
-- 2.1: unranked boards ('u-' + a board, 'u-<day>' for the Daily Challenge) are accepted; other names still are not
insert into r select 'unranked boards stored (2.1)', (select best = 500 from public.record_mode_score('11111111-1111-1111-1111-111111111111', 'u-classic', '1.9', 500, 100, 20, 'ABCDEFGH', '2.1.0', 'u1', false))
  and (select best = 400 from public.record_mode_score('11111111-1111-1111-1111-111111111111', 'u-2026-12-21', '1.9', 400, 90, 18, 'DAILY-2026-12-21-1.9', '2.1.0', 'u2', false))
  and (select best = 300 from public.record_mode_score('11111111-1111-1111-1111-111111111111', 'u-weekly-2026-W52', '1.9', 300, 80, 16, 'WEEKLY', '2.1.0', 'u3', false));
do $$ declare n text; bad text := ''; begin foreach n in array array['u-zen', 'u-daily', 'u-u-classic', 'x-classic', 'u-2026-12-21x', '2026-12-21', 'u-timetrial-45'] loop
  begin perform public.record_mode_score('11111111-1111-1111-1111-111111111111', n, '1.9', 1, 1, 1, 'ABCDEFGH', '', 'x', false); bad := bad || n || ','; exception when check_violation then null; end; end loop;
  insert into r values ('other board names still refused (2.1) ' || bad, bad = ''); end $$;
insert into r select 'my_scores lists the unranked boards (2.1)', (select count(*) = 3 from public.mode_scores where user_id = '11111111-1111-1111-1111-111111111111' and board like 'u-%');
insert into r select 'second player ranked below on the mode board', (select best = 500 and rank = 2 from public.record_mode_score('22222222-2222-2222-2222-222222222222', 'classic', '1.9', 500, 200, 30, 'ABCDEFGH', '1.17.0', 'm3', false));
insert into r select 'boards are separate per mode, duration and week', (select rank = 1 from public.record_mode_score('22222222-2222-2222-2222-222222222222', 'timetrial-60', '1.9', 50, 20, 60, 'ABCDEFGH', '1.17.0', 'm4', false)) and (select rank = 1 from public.record_mode_score('22222222-2222-2222-2222-222222222222', 'weekly-2026-W51', '1.9', 60, 20, 6, 'WEEKLY', '1.17.0', 'm5', false));
do $$ begin begin perform public.record_mode_score('22222222-2222-2222-2222-222222222222', 'zen', '1.9', 50, 20, 60, 'ABCDEFGH', '1.17.0', 'm6', false); insert into r values ('unknown boards are refused', false); exception when check_violation then insert into r values ('unknown boards are refused', true); end; end $$;
insert into r select 'sign-up limit: 2 per caller', (select bool_and(public.allow_signup('ip1', 2, 3)) from generate_series(1, 2)) and not public.allow_signup('ip1', 2, 3);
insert into r select 'sign-up limit: 3 in total', public.allow_signup('ip2', 2, 3) and not public.allow_signup('ip3', 2, 3);
-- 1.17.2 (pass CQ b-P2-1, b-P4-6): attempts count as accounts once done (or for two minutes); taken names cost tries only
do $$ declare a bigint; b bigint; c bigint; x record; begin
  select slot into a from public.signup_attempt(array['c1'], 2, 3, 100000);
  update public.signup_log set at = now() - interval '5 minutes' where id = a; -- an attempt that found its name taken
  select slot into b from public.signup_attempt(array['c1'], 2, 3, 100000); perform public.signup_done(b);
  select slot into c from public.signup_attempt(array['c1'], 2, 3, 100000); perform public.signup_done(c);
  select * into x from public.signup_attempt(array['c1'], 2, 3, 100000);
  insert into r values ('sign-up attempts: a taken name is not an account, the limit per caller still holds', a is not null and b is not null and c is not null and x.slot is null and x.reason = 'caller');
end $$;
do $$ declare a bigint; b bigint; x record; begin
  select slot into a from public.signup_attempt(array['c2'], 5, 2, 100000); update public.signup_log set at = now() - interval '5 minutes' where id = a;
  select slot into b from public.signup_attempt(array['c2'], 5, 2, 100000); update public.signup_log set at = now() - interval '5 minutes' where id = b;
  select * into x from public.signup_attempt(array['c2'], 5, 2, 100000);
  insert into r values ('sign-up attempts: limited per caller', a is not null and b is not null and x.slot is null and x.reason = 'tries');
end $$;
do $$ declare a bigint; x record; y record; begin
  select slot into a from public.signup_attempt(array['c3-yesterday'], 1, 10, 100000); perform public.signup_done(a);
  select * into x from public.signup_attempt(array['c3-today', 'c3-yesterday'], 1, 10, 100000);
  select * into y from public.signup_attempt(array['c4'], 5, 10, 1);
  insert into r values ('sign-up attempts: the previous day''s key counts; the total is told apart', x.reason = 'caller' and y.slot is null and y.reason = 'total');
end $$;
do $$ begin perform public.name_new_account('44444444-4444-4444-4444-444444444444', 'Neo_1'); insert into r values ('a new account gets its username as display name', (select display_name = 'Neo_1' from public.profiles where id = '44444444-4444-4444-4444-444444444444')); end $$;
do $$ begin begin perform public.name_new_account('44444444-4444-4444-4444-444444444444', 'prism ace'); insert into r values ('a username another player shows is refused', false); exception when unique_violation then insert into r values ('a username another player shows is refused', true); end; end $$;
reset role;
set role anon;
insert into r select 'anon reads a mode board in order, names and scores only', (select string_agg(display_name || ':' || score, ',' order by score desc, verified_at) = 'Prism Ace:800,Player-22222222:500' from public.mode_board where board = 'classic' and gen = '1.9')
  and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'mode_board' and column_name in ('user_id', 'flagged', 'inputs_hash', 'seed'));
do $$ begin begin perform * from public.mode_scores; insert into r values ('mode scores table not readable', false); exception when insufficient_privilege then insert into r values ('mode scores table not readable', true); end; end $$;
do $$ begin begin perform public.my_scores(); insert into r values ('my_scores needs an account', false); exception when insufficient_privilege then insert into r values ('my_scores needs an account', true); end; end $$;
do $$ begin begin perform * from public.signup_log; insert into r values ('sign-up log is private', false); exception when insufficient_privilege then insert into r values ('sign-up log is private', true); end; end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into r select 'my_scores: only the caller''s own scores, with ranks', (select string_agg(board || ':' || score || '#' || rank, ',' order by board) from public.my_scores() where board not like '2%') = 'classic:500#2,timetrial-60:50#1,weekly-2026-W51:60#1';
reset role;
-- deleting the account removes its profile, scores and log
delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
insert into r select 'account deletion cascades', (select count(*) = 0 from public.daily_scores where user_id = '22222222-2222-2222-2222-222222222222') and (select count(*) = 0 from public.mode_scores where user_id = '22222222-2222-2222-2222-222222222222') and (select count(*) = 0 from public.profiles where id = '22222222-2222-2222-2222-222222222222');
-- the trigger functions are not callable through the API (Supabase security advisor); the triggers still fire (above)
insert into r select 'trigger functions are not executable by anon or authenticated', not (has_function_privilege('anon', 'public.handle_new_user()', 'execute') or has_function_privilege('authenticated', 'public.handle_new_user()', 'execute') or has_function_privilege('anon', 'public.profiles_reserved_names()', 'execute') or has_function_privilege('authenticated', 'public.profiles_reserved_names()', 'execute'));
-- a check that comes out NULL (e.g. a row the role cannot see) is a failure, not a pass that is left uncounted
select (case when ok then 'ok   ' else 'FAIL ' end) || name from r;
select 'supabase-sql: ' || count(*) filter (where ok) || ' passed, ' || count(*) filter (where ok is not true) || ' failed' from r;
SQL
chmod a+r "$DIR/t.sql"
OUTPUT=$("${PSQL[@]}" -f "$DIR/t.sql")
# the rate limit under parallel requests (pass BW F7): 60 connections at once for one player; at most 30 may pass
"${PSQL[@]}" -c "insert into auth.users (id, email) values ('33333333-3333-3333-3333-333333333333', 'r@example.invalid')"
for i in $(seq 1 60); do
  "${PSQL[@]}" -c "set role service_role; select public.allow_submit('33333333-3333-3333-3333-333333333333', 30), pg_sleep(0.05)" > "$DIR/race.$i" 2>&1 &
done
wait
ALLOWED=$(cat "$DIR"/race.* | grep -c '^t|' || true)
LOGGED=$("${PSQL[@]}" -c "select count(*) from public.submit_log where user_id = '33333333-3333-3333-3333-333333333333'")
if [ "$ALLOWED" = 30 ] && [ "$LOGGED" = 30 ]; then R1="ok   rate limit holds under 60 parallel requests (30 allowed, 30 logged)"; RF=0
else R1="FAIL rate limit under 60 parallel requests: $ALLOWED allowed, $LOGGED logged (want 30, 30)"; RF=1; fi
OUTPUT=$(echo "$OUTPUT" | awk -v r="$R1" -v f="$RF" '/^supabase-sql: /{ split($0, a, /[ ,]+/); print r; print "supabase-sql: " a[2] + 1 - f " passed, " a[4] + f " failed"; next } { print }')
echo "$OUTPUT"
echo "$OUTPUT" | grep -q ', 0 failed' || exit 1
