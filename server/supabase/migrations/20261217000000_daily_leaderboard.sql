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
begin
  insert into public.profiles (id, display_name)
  values (new.id, 'Player-' || upper(substr(replace(new.id::text, '-', ''), 1, 8)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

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

-- ---- submission log for the rate limit (kept for a day)
create table public.submit_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index submit_log_user_at on public.submit_log (user_id, at);

-- ---- the public board: display names and scores only
create view public.daily_board with (security_invoker = true) as
  select s.user_id, p.display_name, s.score, s.dist, s.time_s, s.day_key, s.verified_at
  from public.daily_scores s join public.profiles p on p.id = s.user_id;

-- ---- row-level security
alter table public.profiles enable row level security;
alter table public.daily_scores enable row level security;
alter table public.submit_log enable row level security;
create policy "profiles are public" on public.profiles for select using (true);
create policy "players rename themselves" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "scores are public" on public.daily_scores for select using (true);
-- no insert / update / delete policies: only the Edge Functions (service role) write scores and the log
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;
revoke all on public.daily_scores, public.submit_log from anon, authenticated;
grant select on public.daily_scores to anon, authenticated;
grant select on public.daily_board to anon, authenticated;

-- ---- used by the submit-daily Edge Function (service role only)
-- logs a submission and says whether the player is still within the hourly limit
create function public.allow_submit(p_user uuid, p_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.submit_log where user_id = p_user and at < now() - interval '1 day';
  insert into public.submit_log (user_id) values (p_user);
  select count(*) into n from public.submit_log where user_id = p_user and at > now() - interval '1 hour';
  return n <= p_limit;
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
