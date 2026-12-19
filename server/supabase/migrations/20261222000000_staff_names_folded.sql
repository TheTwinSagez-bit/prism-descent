-- Prism Descent 1.17.3 (regression pass CR b-P4): staff-like names are matched on a folded form, as server/handler.js
-- staffFold does: lower case, separators removed, a trailing number dropped, look-alike digits read as letters. So
-- "Admin.", "A dmin", "Adm1n" and "M0d_7" are refused too. It still fires only when a name changes: an account that
-- already shows such a name keeps it (and keeps signing in: the game no longer applies creation rules at sign-in).
create or replace function public.profiles_reserved_names() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.display_name is distinct from old.display_name and (new.display_name ~* '^(player-[0-9a-f]{8}|p-[0-9a-f]{16})$'
      or translate(regexp_replace(regexp_replace(lower(new.display_name), '[ ._-]', '', 'g'), '[0-9]+$', ''), '013457', 'oieast')
         ~ '^(the)?(admins?|administrators?|moderators?|mods?|official|staff|support|system|developers?|devs?|owner)$|prismdescent|twinsagez') then
    raise exception 'reserved display name' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.profiles_reserved_names() from public, anon, authenticated;
