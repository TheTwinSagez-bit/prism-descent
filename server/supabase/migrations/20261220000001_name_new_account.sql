-- Prism Descent 1.17
-- the first display name of a username account (create-account Edge Function): the service role has no table rights on
-- profiles, so it goes through this one function. A name another player shows (any case) raises unique_violation.
create function public.name_new_account(p_user uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set display_name = p_name where id = p_user;
  if not found then raise exception 'no profile' using errcode = 'no_data_found'; end if;
end $$;
revoke execute on function public.name_new_account(uuid, text) from public, anon, authenticated;
grant execute on function public.name_new_account(uuid, text) to service_role;
