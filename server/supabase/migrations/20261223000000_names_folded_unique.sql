-- Prism Descent 1.17.4 (regression pass CS)
--   * Display names are also unique without their separators (b-P3-2): "Top Player", "Top_Player" and "TopPlayer." can
--     no longer stand next to "TopPlayer" on a board. Checked when a name is set, so existing names are untouched; a
--     clash raises unique_violation, which the game already reports as "name taken".
--   * Staff-like names are matched with and without a trailing number (b-P4-3), as server/handler.js: "Suppor7".
create or replace function public.profiles_reserved_names() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b text := regexp_replace(lower(new.display_name), '[ ._-]', '', 'g');
        pat constant text := '^(the)?(admins?|administrators?|moderators?|mods?|official|staff|support|system|developers?|devs?|owner)$|prismdescent|twinsagez';
begin
  if new.display_name is distinct from old.display_name then
    if new.display_name ~* '^(player-[0-9a-f]{8}|p-[0-9a-f]{16})$'
        or translate(b, '013457', 'oieast') ~ pat or translate(regexp_replace(b, '[0-9]+$', ''), '013457', 'oieast') ~ pat then
      raise exception 'reserved display name' using errcode = 'check_violation';
    end if;
    -- (security definer: other players' rows are read for this one comparison only)
    if exists (select 1 from public.profiles p where p.id <> new.id and regexp_replace(lower(p.display_name), '[ ._-]', '', 'g') = b) then
      raise exception 'display name too close to another player''s' using errcode = 'unique_violation';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.profiles_reserved_names() from public, anon, authenticated;
create index profiles_display_name_fold on public.profiles (regexp_replace(lower(display_name), '[ ._-]', '', 'g'));
