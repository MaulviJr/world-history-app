-- Manual checks only. Replace the UUID placeholders before running.
-- Each transaction is rolled back so its deletes and temporary grants are undone.

-- Expect 5 rows: one new editor delete policy for each child table.
begin;
select schemaname, tablename, policyname, roles, cmd, qual
from pg_policies
where schemaname = 'public'
  and policyname in (
    'reigns_editor_delete',
    'entity_regions_editor_delete',
    'entity_relations_editor_delete',
    'entity_battles_editor_delete',
    'entity_sources_editor_delete'
  )
order by tablename;
rollback;

-- Expect 1 row for the editor's reign delete (assuming at least one reign exists).
-- RLS-blocked deletes return 0 rows instead of raising an error.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
delete from public.reigns
where id = (select id from public.reigns order by id limit 1)
returning id;

-- Expect 0 rows: entity deletion remains admin-only.
delete from public.entities
where slug = 'abbasid'
returning id;
rollback;

-- Expect 0 rows: contributors do not satisfy public.is_editor().
-- RLS-blocked deletes return 0 rows instead of raising an error.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<CONTRIBUTOR_UUID>","role":"authenticated"}',
  true
);
delete from public.reigns
where id = (select id from public.reigns order by id limit 1)
returning id;
rollback;

-- Expect 0 rows: anon has no matching delete policy.
-- The temporary grant permits the statement to reach RLS; rollback removes it.
-- RLS-blocked deletes return 0 rows instead of raising an error.
begin;
grant delete on public.reigns to anon;
set local role anon;
delete from public.reigns
where id = (select id from public.reigns order by id limit 1)
returning id;
rollback;
