-- Prism Descent: the trigger functions are not part of the API. Supabase's default privileges let anon and signed-in
-- players call every function in public through /rest/v1/rpc; Postgres refuses to run a trigger function outside a
-- trigger anyway, but the grant is removed so the API does not offer them at all (Supabase security advisor, 2026-12-18).
-- Triggers keep firing: EXECUTE is checked when a trigger is created, not when it fires.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_reserved_names() from public, anon, authenticated;
