-- Prism Descent 1.17.7 (regression pass CU, reviewer B)
--   * The default names' forms are matched on the folded name (b-P4-6): "Player.ABCDEF12" or "Player ABCDEF12" could be
--     taken, and the later default "Player-ABCDEF12" of a new account was then shown beside it. A new account's default
--     name is inserted, not updated, so this trigger never refused it; now the look-alike cannot be chosen.
-- Otherwise as names_fold_guard (1.17.6). Checked when a name is set, so existing names are untouched.
create or replace function public.profiles_reserved_names() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b text;
        pat constant text := '^(the)?(admins?|administrators?|moderators?|mods?|official|staff|support|system|developers?|devs?|owner)$|prismdescent|twinsagez';
begin
  if new.display_name is distinct from old.display_name then
    if new.display_name is null or char_length(new.display_name) > 20 then return new; end if; -- refused by the table's own checks
    b := regexp_replace(lower(new.display_name), '[ ._-]', '', 'g');
    if b = '' or b ~ '^(player[0-9a-f]{8}|p[0-9a-f]{16})$'
        or translate(b, '013457', 'oieast') ~ pat or translate(regexp_replace(b, '[0-9]+$', ''), '013457', 'oieast') ~ pat then
      raise exception 'reserved display name' using errcode = 'check_violation';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('prism-name:' || b, 0));
    -- (security definer: other players' rows are read for this one comparison only)
    if exists (select 1 from public.profiles p where p.id <> new.id and regexp_replace(lower(p.display_name), '[ ._-]', '', 'g') = b) then
      raise exception 'display name too close to another player''s' using errcode = 'unique_violation';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.profiles_reserved_names() from public, anon, authenticated;
