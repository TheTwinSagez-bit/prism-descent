-- Prism Descent 1.17.2 (regression pass CQ)
--   * signup_attempt / signup_done replace allow_signup (pass CQ b-P2-1). An attempt is logged first; it counts as a new
--     account only once create-account marks it done (or for two minutes, so parallel calls cannot all pass the count), so
--     a taken name costs the caller one of 30 attempts an hour, not one of its 10 new accounts. The caller is matched under
--     the day's hash and the previous hour's day (the limit no longer resets at midnight UTC, pass CQ b-P4-6), and the
--     reason for a refusal ('caller', 'tries', 'total') is returned, so the game can tell a busy game from a busy network.
--     Rows logged by allow_signup before this count as accounts (ok defaults to true). allow_signup is kept until the
--     create-account function that calls signup_attempt is live, and dropped in a later migration.
--   * profiles_reserved_names also refuses names that could pass for the game's staff or developer (pass CQ b-P3-3). It
--     fires only when a name changes, so an account that already shows such a name keeps it.
--   * Correction to 20261220000001's comment: the service role is not refused table rights on profiles; name_new_account is
--     simply the one place the first name is set (pass CQ b-P4-9).
alter table public.signup_log add column id bigint generated always as identity;
alter table public.signup_log add column ok boolean not null default true;
create index signup_log_ip_at on public.signup_log (ip_hash, at);

create function public.signup_attempt(p_ips text[], p_per_ip integer, p_tries integer, p_total integer)
returns table (slot bigint, reason text)
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('allow_signup', 0)); -- one at a time: parallel calls could all pass the count
  delete from public.signup_log where at < now() - interval '1 day';
  if (select count(*) from public.signup_log where ip_hash = any(p_ips) and at > now() - interval '1 hour'
      and (ok or at > now() - interval '2 minutes')) >= p_per_ip then return query select null::bigint, 'caller'; return; end if;
  if (select count(*) from public.signup_log where ip_hash = any(p_ips) and at > now() - interval '1 hour') >= p_tries then
    return query select null::bigint, 'tries'; return; end if;
  if (select count(*) from public.signup_log where at > now() - interval '1 hour'
      and (ok or at > now() - interval '2 minutes')) >= p_total then return query select null::bigint, 'total'; return; end if;
  insert into public.signup_log (ip_hash, ok) values (p_ips[1], false) returning id into v;
  return query select v, null::text;
end $$;
revoke execute on function public.signup_attempt(text[], integer, integer, integer) from public, anon, authenticated;
grant execute on function public.signup_attempt(text[], integer, integer, integer) to service_role;

create function public.signup_done(p_slot bigint) returns void
language sql security definer set search_path = '' as $$
  update public.signup_log set ok = true where id = p_slot;
$$;
revoke execute on function public.signup_done(bigint) from public, anon, authenticated;
grant execute on function public.signup_done(bigint) to service_role;

create or replace function public.profiles_reserved_names() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.display_name is distinct from old.display_name and (new.display_name ~* '^(player-[0-9a-f]{8}|p-[0-9a-f]{16})$'
      or new.display_name ~* '^(the[ ._-]?)?(admins?|administrators?|moderators?|mods?|official|staff|support|system|developers?|devs?|owner)([ ._-]?[0-9]+)?$|prism[ ._-]?descent|twin[ ._-]?sagez') then
    raise exception 'reserved display name' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.profiles_reserved_names() from public, anon, authenticated;
