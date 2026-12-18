-- Prism Descent 1.17: online boards for every ranked mode, username accounts, and the player's own verified scores.
--   * mode_scores: the best verified run per player, board and course version for Classic, Hardcore, Time Trial (one
--     board per duration), Rooftop, No-Jump, Precision and the Weekly Challenge (one board per ISO week). The Daily
--     Challenge keeps its own table (daily_scores). Written only by the submit-run Edge Function after it re-plays the run.
--   * signup_log / allow_signup: the hourly limit on new username accounts (create-account Edge Function). Only a hash of the
--     caller's address with the date is kept, and only for a day (not a secret salt: anyone who can read the database
--     could test addresses against it, which is why only the server role can).
--   * my_scores(): a signed-in player's own verified bests and ranks, so they follow the account to every device.

create table public.mode_scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  board text not null check (board ~ '^(classic|hardcore|rooftop|nojump|precision|timetrial-(30|60|90|180)|weekly-[0-9]{4}-W[0-9]{2})$'),
  gen text not null,
  score integer not null check (score >= 0),
  dist integer not null check (dist >= 0),
  time_s real not null check (time_s >= 0),
  seed text not null check (char_length(seed) <= 40),
  version text not null default '',
  inputs_hash text not null,
  verified_at timestamptz not null default now(),
  flagged boolean not null default false,
  primary key (user_id, board, gen)
);
create index mode_scores_board on public.mode_scores (board, gen, score desc, verified_at);

-- the public window onto mode_scores, like daily_board: display names and scores only (no account ids, review flags,
-- seeds or input hashes). It runs with its owner's rights because players have no read access to mode_scores.
create view public.mode_board as
  select p.display_name, s.board, s.gen, s.score, s.dist, s.time_s, s.verified_at
  from public.mode_scores s join public.profiles p on p.id = s.user_id;

alter table public.mode_scores enable row level security;
revoke all on public.mode_scores, public.mode_board from public, anon, authenticated;
grant select on public.mode_board to anon, authenticated;

-- keeps the better of the stored and the new verified score on one board and course version; returns the player's best
-- there and its rank (ties: the earlier run ranks higher)
create function public.record_mode_score(p_user uuid, p_board text, p_gen text, p_score integer, p_dist integer, p_time real,
  p_seed text, p_version text, p_hash text, p_flagged boolean)
returns table (best integer, rank bigint)
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.mode_scores as m (user_id, board, gen, score, dist, time_s, seed, version, inputs_hash, flagged)
  values (p_user, p_board, p_gen, p_score, p_dist, p_time, p_seed, p_version, p_hash, p_flagged)
  on conflict (user_id, board, gen) do update
    set score = excluded.score, dist = excluded.dist, time_s = excluded.time_s, seed = excluded.seed, version = excluded.version,
        inputs_hash = excluded.inputs_hash, flagged = excluded.flagged, verified_at = now()
    where m.score < excluded.score;
  return query
    select m.score, (select count(*) + 1 from public.mode_scores o
                     where o.board = p_board and o.gen = p_gen and (o.score > m.score or (o.score = m.score and o.verified_at < m.verified_at)))
    from public.mode_scores m where m.user_id = p_user and m.board = p_board and m.gen = p_gen;
end $$;
revoke execute on function public.record_mode_score(uuid, text, text, integer, integer, real, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.record_mode_score(uuid, text, text, integer, integer, real, text, text, text, boolean) to service_role;

-- ---- username accounts: hourly limits per caller and in total
create table public.signup_log (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index signup_log_at on public.signup_log (at);
alter table public.signup_log enable row level security;
revoke all on public.signup_log from public, anon, authenticated;

create function public.allow_signup(p_ip text, p_per_ip integer, p_total integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('allow_signup', 0)); -- one at a time: parallel calls could all pass the count
  delete from public.signup_log where at < now() - interval '1 day';
  if (select count(*) from public.signup_log where at > now() - interval '1 hour') >= p_total then return false; end if;
  if (select count(*) from public.signup_log where ip_hash = p_ip and at > now() - interval '1 hour') >= p_per_ip then return false; end if;
  insert into public.signup_log (ip_hash) values (p_ip);
  return true;
end $$;
revoke execute on function public.allow_signup(text, integer, integer) from public, anon, authenticated;
grant execute on function public.allow_signup(text, integer, integer) to service_role;

-- ---- the signed-in player's own verified bests with their ranks: every mode board (current and earlier course
-- versions) and the Daily Challenge of the last 14 days. Nothing of anyone else's is returned.
create function public.my_scores()
returns table (board text, gen text, score integer, rank bigint, verified_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.board, m.gen, m.score,
    (select count(*) + 1 from public.mode_scores o
      where o.board = m.board and o.gen = m.gen and (o.score > m.score or (o.score = m.score and o.verified_at < m.verified_at))),
    m.verified_at
  from public.mode_scores m where m.user_id = (select auth.uid())
  union all
  select d.day_key::text, d.gen, d.score,
    (select count(*) + 1 from public.daily_scores o
      where o.day_key = d.day_key and o.gen = d.gen and (o.score > d.score or (o.score = d.score and o.verified_at < d.verified_at))),
    d.verified_at
  from public.daily_scores d where d.user_id = (select auth.uid()) and d.day_key >= current_date - 14
$$;
revoke execute on function public.my_scores() from public, anon, authenticated;
grant execute on function public.my_scores() to authenticated;

