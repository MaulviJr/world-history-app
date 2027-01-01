-- Editors may delete child rows only so that save_entity can replace children;
-- entity deletion stays admin-only (entities are archived, not deleted).
drop policy if exists reigns_editor_delete on public.reigns;
create policy reigns_editor_delete
  on public.reigns for delete to authenticated
  using ((select public.is_editor()));

drop policy if exists entity_regions_editor_delete on public.entity_regions;
create policy entity_regions_editor_delete
  on public.entity_regions for delete to authenticated
  using ((select public.is_editor()));

drop policy if exists entity_relations_editor_delete on public.entity_relations;
create policy entity_relations_editor_delete
  on public.entity_relations for delete to authenticated
  using ((select public.is_editor()));

drop policy if exists entity_battles_editor_delete on public.entity_battles;
create policy entity_battles_editor_delete
  on public.entity_battles for delete to authenticated
  using ((select public.is_editor()));

drop policy if exists entity_sources_editor_delete on public.entity_sources;
create policy entity_sources_editor_delete
  on public.entity_sources for delete to authenticated
  using ((select public.is_editor()));