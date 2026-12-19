-- A published power must have explicit peak years, so phases never rely on a guessed default.
alter table public.entities
  add constraint power_peak_required
  check (type <> 'power' or status <> 'published'
         or (pinnacle_start is not null and pinnacle_end is not null));