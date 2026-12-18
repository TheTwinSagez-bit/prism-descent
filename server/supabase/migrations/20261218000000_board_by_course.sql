-- Prism Descent online Daily leaderboard: one board per course version (pass CG b2).
-- If the course version (COURSE_GEN) changes during a day, that day's board would otherwise mix scores from two different
-- courses. A player's run on the new course replaces their run on the old one (whatever the scores), ranks count only
-- runs of the same course, and the board view shows the course version so the game asks for the current one.

create or replace view public.daily_board as
  select p.display_name, s.score, s.dist, s.time_s, s.day_key, s.verified_at, s.gen
  from public.daily_scores s join public.profiles p on p.id = s.user_id;
revoke all on public.daily_board from public, anon, authenticated;
grant select on public.daily_board to anon, authenticated;

create or replace function public.record_daily_score(p_user uuid, p_day date, p_score integer, p_dist integer, p_time real,
  p_gen text, p_version text, p_hash text, p_flagged boolean)
returns table (best integer, rank bigint)
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.daily_scores as d (user_id, day_key, score, dist, time_s, gen, version, inputs_hash, flagged)
  values (p_user, p_day, p_score, p_dist, p_time, p_gen, p_version, p_hash, p_flagged)
  on conflict (user_id, day_key) do update
    set score = excluded.score, dist = excluded.dist, time_s = excluded.time_s, gen = excluded.gen, version = excluded.version,
        inputs_hash = excluded.inputs_hash, flagged = excluded.flagged, verified_at = now()
    where d.score < excluded.score or d.gen is distinct from excluded.gen;
  return query
    select d.score, (select count(*) + 1 from public.daily_scores o
                     where o.day_key = p_day and o.gen = d.gen and (o.score > d.score or (o.score = d.score and o.verified_at < d.verified_at)))
    from public.daily_scores d where d.user_id = p_user and d.day_key = p_day;
end $$;
revoke execute on function public.record_daily_score(uuid, date, integer, integer, real, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.record_daily_score(uuid, date, integer, integer, real, text, text, text, boolean) to service_role;
