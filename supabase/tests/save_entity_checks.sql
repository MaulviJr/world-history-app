-- Manual dashboard checks only. Replace both UUID placeholders with users
-- whose public.profiles roles are admin and editor, respectively.

-- (a) Expect one UUID: an admin creates a new draft entity.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<ADMIN_UUID>","role":"authenticated"}',
  true
);
select public.save_entity(
  '{
    "slug": "manual-save-admin-create-check",
    "type": "ruler",
    "name": "Manual Save Admin Check",
    "start_year": 1000,
    "end_year": 1001,
    "summary": "Temporary manual save check",
    "status": "draft"
  }'::jsonb
);
rollback;

-- (b) Expect success: an editor updates the published Abbasid without changing its status.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_payload jsonb;
  v_id uuid;
BEGIN
  SELECT
    e.id,
    jsonb_set(
      to_jsonb(e),
      '{summary}',
      to_jsonb('Temporary editor save check'::text),
      true
    )
  INTO v_id, v_payload
  FROM public.entities e
  WHERE e.slug = 'abbasid'
    AND e.status = 'published'::public.publish_status;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'published Abbasid entity was not found';
  END IF;

  PERFORM public.save_entity(v_payload);
END;
$$;
rollback;

-- (c) Expect the exact error "Only administrators may publish entities".
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_message text;
BEGIN
  BEGIN
    PERFORM public.save_entity(
      '{
        "slug": "manual-save-editor-publish-check",
        "type": "ruler",
        "name": "Manual Editor Publish Check",
        "start_year": 1000,
        "end_year": 1001,
        "summary": "Temporary manual save check",
        "status": "published"
      }'::jsonb
    );
    RAISE EXCEPTION 'expected publish guard to reject this save';
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
      IF v_message <> 'Only administrators may publish entities' THEN
        RAISE EXCEPTION 'unexpected error: %', v_message;
      END IF;
  END;
END;
$$;
rollback;

-- (d) Expect SQLSTATE 23505 and "slug already exists: abbasid";
-- confirm the existing Abbasid entity's name remains unchanged.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_name text;
  v_message text;
BEGIN
  SELECT e.name INTO v_name
  FROM public.entities e
  WHERE e.slug = 'abbasid';

  BEGIN
    PERFORM public.save_entity(
      '{
        "slug": "abbasid",
        "type": "power",
        "name": "Must Not Replace Abbasid",
        "start_year": 750,
        "end_year": 1258,
        "pinnacle_start": 800,
        "pinnacle_end": 900,
        "summary": "This duplicate must not be saved",
        "status": "draft"
      }'::jsonb
    );
    RAISE EXCEPTION 'expected duplicate slug to be rejected';
  EXCEPTION
    WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
      IF v_message <> 'slug already exists: abbasid' THEN
        RAISE EXCEPTION 'unexpected error: %', v_message;
      END IF;
  END;

  IF NOT EXISTS (
    SELECT 1 FROM public.entities e
    WHERE e.slug = 'abbasid' AND e.name = v_name
  ) THEN
    RAISE EXCEPTION 'the existing Abbasid entity was changed';
  END IF;
END;
$$;
rollback;

-- (e) Expect one relation row with from_label and to_label both NULL.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_entity uuid;
  v_target uuid;
BEGIN
  SELECT e.id INTO v_target FROM public.entities e WHERE e.slug = 'abbasid';
  v_entity := public.save_entity(
    jsonb_build_object(
      'slug', 'manual-save-resolved-relation-check',
      'type', 'ruler',
      'name', 'Manual Resolved Relation Check',
      'start_year', 1000,
      'end_year', 1001,
      'summary', 'Temporary manual save check',
      'relations', jsonb_build_array(jsonb_build_object(
        'to_id', v_target,
        'to_label', 'Ignored target label',
        'type', 'allied_with'
      ))
    )
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.entity_relations rel
    WHERE rel.from_id = v_entity
      AND rel.to_id = v_target
      AND rel.from_label IS NULL
      AND rel.to_label IS NULL
  ) THEN
    RAISE EXCEPTION 'resolved relation labels were not NULL';
  END IF;
END;
$$;
rollback;

-- (f) Expect one relation row with to_label set and to_id NULL.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_entity uuid;
BEGIN
  v_entity := public.save_entity(
    '{
      "slug": "manual-save-unresolved-relation-check",
      "type": "ruler",
      "name": "Manual Unresolved Relation Check",
      "start_year": 1000,
      "end_year": 1001,
      "summary": "Temporary manual save check",
      "relations": [{
        "to_label": "Unresolved target",
        "type": "allied_with"
      }]
    }'::jsonb
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.entity_relations rel
    WHERE rel.from_id = v_entity
      AND rel.to_id IS NULL
      AND rel.to_label = 'Unresolved target'
      AND rel.from_label IS NULL
  ) THEN
    RAISE EXCEPTION 'unresolved relation was not stored correctly';
  END IF;
END;
$$;
rollback;

-- (g) Expect only "Replacement predecessor" after the second save.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<EDITOR_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_entity uuid;
  v_count integer;
  v_label text;
BEGIN
  v_entity := public.save_entity(
    '{
      "slug": "manual-save-predecessor-check",
      "type": "ruler",
      "name": "Manual Predecessor Check",
      "start_year": 1000,
      "end_year": 1001,
      "summary": "Temporary manual save check",
      "preceded_by_labels": ["Original predecessor"]
    }'::jsonb
  );

  PERFORM public.save_entity(
    jsonb_build_object(
      'id', v_entity,
      'slug', 'manual-save-predecessor-check',
      'type', 'ruler',
      'name', 'Manual Predecessor Check',
      'start_year', 1000,
      'end_year', 1001,
      'summary', 'Temporary manual save check',
      'preceded_by_labels', jsonb_build_array('Replacement predecessor')
    )
  );

  SELECT count(*), min(rel.from_label)
  INTO v_count, v_label
  FROM public.entity_relations rel
  WHERE rel.to_id = v_entity
    AND rel.from_id IS NULL
    AND rel.type = 'succeeded_by'::public.relation_type;

  IF v_count <> 1 OR v_label <> 'Replacement predecessor' THEN
    RAISE EXCEPTION 'predecessor labels were not replaced correctly';
  END IF;
END;
$$;
rollback;

-- (h) Expect exactly two revisions after two successful saves of this entity.
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<ADMIN_UUID>","role":"authenticated"}',
  true
);
do $$
DECLARE
  v_entity uuid;
  v_count integer;
BEGIN
  v_entity := public.save_entity(
    '{
      "slug": "manual-save-revision-count-check",
      "type": "ruler",
      "name": "Manual Revision Count Check",
      "start_year": 1000,
      "end_year": 1001,
      "summary": "Temporary first save"
    }'::jsonb
  );

  SELECT count(*) INTO v_count
  FROM public.revisions r
  WHERE r.entity_id = v_entity;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'first save should create one revision, got %', v_count;
  END IF;

  PERFORM public.save_entity(
    jsonb_build_object(
      'id', v_entity,
      'slug', 'manual-save-revision-count-check',
      'type', 'ruler',
      'name', 'Manual Revision Count Check',
      'start_year', 1000,
      'end_year', 1001,
      'summary', 'Temporary second save'
    )
  );

  SELECT count(*) INTO v_count
  FROM public.revisions r
  WHERE r.entity_id = v_entity;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'two saves should create two revisions, got %', v_count;
  END IF;
END;
$$;
rollback;
