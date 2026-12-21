-- Prism Descent 2.1: unranked online boards.
--   The main menu's Ranked / Unranked switch: an unranked run may be revived up to three times (a ranked run once), so it
--   is ranked on its own boards. Each is the ranked board's name with 'u-' in front ('u-classic', 'u-timetrial-60',
--   'u-weekly-2026-W52'), and the unranked Daily Challenge is 'u-<day>' ('u-2026-12-21'). They live in mode_scores and
--   are read through mode_board and my_scores like every mode board; nothing else changes. Existing rows are untouched.
alter table public.mode_scores drop constraint mode_scores_board_check;
alter table public.mode_scores add constraint mode_scores_board_check check (
  board ~ '^(u-)?(classic|hardcore|rooftop|nojump|precision|timetrial-(30|60|90|180)|weekly-[0-9]{4}-W[0-9]{2})$'
  or board ~ '^u-[0-9]{4}-[0-9]{2}-[0-9]{2}$');
