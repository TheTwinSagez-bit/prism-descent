-- Prism Descent online Daily Challenge leaderboard (phase 4). Run once on a new Supabase project:
--   supabase db push        (or paste into the SQL editor)
-- Accounts are optional and only for ranked play. A profile holds a public display name and nothing else (the e-mail
-- address stays in Supabase Auth). Scores are written only by the submit-daily Edge Function after it re-simulates the
-- run; players can read the board and rename themselves, nothing more.

-- ---- profiles: one per account, created automatically at sign-up
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    check (char_length(display_name) between 3 and 20 and display_name ~ '^[A-Za-z0-9 _.-]+$' and display_name = btrim(display_name)),
  created_at timestamptz not null default now()
);
create unique index profiles_display_name_ci on public.profiles (lower(display_name));

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare h text := upper(replace(new.id::text, '-', ''));
begin
  -- a default name never blocks a sign-up: on the rare clash of the short form, the longer one (pass BV4). Players
  -- cannot choose names of either form (profiles_reserved_names below), so only another default can clash.
  begin
    insert into public.profiles (id, display_name) values (new.id, 'Player-' || substr(h, 1, 8));
  exception when unique_violation then
    insert into public.profiles (id, display_name) values (new.id, 'P-' || substr(h, 1, 16));
  end;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- the default-name forms are reserved: a player cannot rename to one (another player's default could otherwise be taken
-- in advance and make that sign-up fail)
create function public.profiles_reserved_names() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.display_name is distinct from old.display_name and new.display_name ~* '^(player-[0-9a-f]{8}|p-[0-9a-f]{16})$' then
    raise exception 'reserved display name' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger profiles_reserved_names before update of display_name on public.profiles
  for each row execute function public.profiles_reserved_names();

-- ---- verified Daily scores: the best per player and day
create table public.daily_scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day_key date not null,
  score integer not null check (score >= 0),
  dist integer not null check (dist >= 0),
  time_s real not null check (time_s >= 0),
  gen text not null,
  version text not null default '',
  inputs_hash text not null,
  verified_at timestamptz not null default now(),
  flagged boolean not null default false,
  primary key (user_id, day_key)
);
create index daily_scores_board on public.daily_scores (day_key, score desc, verified_at);

-- ---- submission log for the rate limit (a player's rows older than a day are removed at that player's next
-- submission; an inactive player's last rows, at most 720, stay until then: pass CM b-P4)
create table public.submit_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index submit_log_user_at on public.submit_log (user_id, at);

-- ---- the public board: display names and scores only (pass BX b-7: no account ids, no review flags, no input hashes).
-- It runs with its owner's rights (not security_invoker), because players have no read access to daily_scores and see
-- only their own profile: this view is the one public window onto them, and it shows only these columns.
create view public.daily_board as
  select p.display_name, s.score, s.dist, s.time_s, s.day_key, s.verified_at
  from public.daily_scores s join public.profiles p on p.id = s.user_id;

-- ---- row-level security
alter table public.profiles enable row level security;
alter table public.daily_scores enable row level security;
alter table public.submit_log enable row level security;
create policy "players read their own profile" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "players rename themselves" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- no insert / update / delete policies: only the Edge Functions (service role) write scores and the log
-- start from nothing (Supabase's default privileges grant everything, TRUNCATE included, which ignores row-level
-- security) and grant exactly what the game uses (pass BV5); the sign-up time stays private
revoke all on public.profiles, public.daily_scores, public.submit_log, public.daily_board from public, anon, authenticated;
grant select (id, display_name) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select on public.daily_board to anon, authenticated;

-- ---- used by the submit-daily Edge Function (service role only)
-- says whether the player is still within the hourly limit and, if so, logs the submission (refused calls are not
-- logged, so a flood cannot grow the log: pass BV11)
create function public.allow_submit(p_user uuid, p_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  -- one call per player at a time: parallel requests could all count fewer than the limit before any of them logged
  -- (pass BW F7); the lock ends with the transaction
  perform pg_advisory_xact_lock(hashtextextended('allow_submit:' || p_user::text, 0));
  delete from public.submit_log where user_id = p_user and at < now() - interval '1 day';
  select count(*) into n from public.submit_log where user_id = p_user and at > now() - interval '1 hour';
  if n >= p_limit then return false; end if;
  insert into public.submit_log (user_id) values (p_user);
  return true;
end $$;

-- keeps the better of the stored and the new verified score; returns the player's best for the day and its rank
create function public.record_daily_score(p_user uuid, p_day date, p_score integer, p_dist integer, p_time real,
  p_gen text, p_version text, p_hash text, p_flagged boolean)
returns table (best integer, rank bigint)
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.daily_scores as d (user_id, day_key, score, dist, time_s, gen, version, inputs_hash, flagged)
  values (p_user, p_day, p_score, p_dist, p_time, p_gen, p_version, p_hash, p_flagged)
  on conflict (user_id, day_key) do update
    set score = excluded.score, dist = excluded.dist, time_s = excluded.time_s, gen = excluded.gen, version = excluded.version,
        inputs_hash = excluded.inputs_hash, flagged = excluded.flagged, verified_at = now()
    where d.score < excluded.score;
  return query
    select d.score, (select count(*) + 1 from public.daily_scores o
                     where o.day_key = p_day and (o.score > d.score or (o.score = d.score and o.verified_at < d.verified_at)))
    from public.daily_scores d where d.user_id = p_user and d.day_key = p_day;
end $$;

revoke execute on function public.allow_submit(uuid, integer) from public, anon, authenticated;
revoke execute on function public.record_daily_score(uuid, date, integer, integer, real, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.allow_submit(uuid, integer) to service_role;
grant execute on function public.record_daily_score(uuid, date, integer, integer, real, text, text, text, boolean) to service_role;
