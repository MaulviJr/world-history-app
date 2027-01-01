DROP POLICY IF EXISTS revisions_editor_insert ON public.revisions;

CREATE OR REPLACE FUNCTION public.record_revision(
  p_entity uuid,
  p_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_snapshot jsonb;
BEGIN
  IF NOT COALESCE(public.is_editor(), false) THEN
    RAISE EXCEPTION 'not allowed'
      USING ERRCODE = '42501';
  END IF;

  SELECT to_jsonb(e) || jsonb_build_object(
    'regions',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'slug', r.slug,
          'title', r.title,
          'description', r.description,
          'sort_order', r.sort_order,
          'is_primary', er.is_primary,
          'sub_area', er.sub_area
        )
        ORDER BY er.is_primary DESC, r.sort_order, r.title
      )
      FROM public.entity_regions er
      JOIN public.regions r ON r.id = er.region_id
      WHERE er.entity_id = e.id
    ), '[]'::jsonb),
    'reigns',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', rg.id,
          'name', rg.name,
          'start_year', rg.start_year,
          'end_year', rg.end_year,
          'phase', rg.phase,
          'sort_order', rg.sort_order
        )
        ORDER BY rg.sort_order
      )
      FROM public.reigns rg
      WHERE rg.entity_id = e.id
    ), '[]'::jsonb),
    'outgoing_relations',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', rel.id,
          'from_id', rel.from_id,
          'from_label', rel.from_label,
          'to_id', rel.to_id,
          'to_label', rel.to_label,
          'target_name', COALESCE(target.name, rel.to_label),
          'type', rel.type,
          'note', rel.note
        )
        ORDER BY rel.id
      )
      FROM public.entity_relations rel
      LEFT JOIN public.entities target ON target.id = rel.to_id
      WHERE rel.from_id = e.id
    ), '[]'::jsonb),
    'preceded_by',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', rel.id,
          'entity_id', rel.from_id,
          'name', COALESCE(predecessor.name, rel.from_label),
          'label', rel.from_label,
          'type', rel.type,
          'note', rel.note
        )
        ORDER BY rel.id
      )
      FROM public.entity_relations rel
      LEFT JOIN public.entities predecessor ON predecessor.id = rel.from_id
      WHERE rel.to_id = e.id
        AND rel.type = 'succeeded_by'::public.relation_type
    ), '[]'::jsonb),
    'battle',
    (
      SELECT jsonb_build_object(
        'battle_year', b.battle_year,
        'context', b.context,
        'belligerents', b.belligerents,
        'leaders', b.leaders,
        'outcome', b.outcome,
        'significance', b.significance
      )
      FROM public.battles b
      WHERE b.entity_id = e.id
    ),
    'battle_participants',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'entity_id', participant.id,
          'name', participant.name,
          'side', bp.side,
          'leader', bp.leader,
          'impact', bp.impact
        )
        ORDER BY participant.name
      )
      FROM public.battle_participants bp
      JOIN public.entities participant ON participant.id = bp.entity_id
      WHERE bp.battle_id = e.id
    ), '[]'::jsonb),
    'key_battles',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'battle_id', battle_entity.id,
          'slug', battle_entity.slug,
          'name', battle_entity.name,
          'year', battle.battle_year,
          'impact', eb.impact,
          'sort_order', eb.sort_order
        )
        ORDER BY eb.sort_order, battle_entity.id
      )
      FROM public.entity_battles eb
      JOIN public.entities battle_entity ON battle_entity.id = eb.battle_id
      JOIN public.battles battle ON battle.entity_id = battle_entity.id
      WHERE eb.entity_id = e.id
    ), '[]'::jsonb),
    'sources',
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'source_id', s.id,
          'title', s.title,
          'author', s.author,
          'source_type', s.source_type,
          'url', s.url,
          'citation', s.citation,
          'note', es.note
        )
        ORDER BY s.title, s.id
      )
      FROM public.entity_sources es
      JOIN public.sources s ON s.id = es.source_id
      WHERE es.entity_id = e.id
    ), '[]'::jsonb)
  )
  INTO v_snapshot
  FROM public.entities e
  WHERE e.id = p_entity;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'entity % does not exist', p_entity
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.revisions (entity_id, snapshot, changed_by, note)
  VALUES (p_entity, v_snapshot, auth.uid(), p_note);
END;
$$;

REVOKE ALL ON FUNCTION public.record_revision(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_revision(uuid, text) TO authenticated;

-- Payload children: relations is an array of objects with to_id or to_label,
-- preceded_by_labels is an optional array of unresolved predecessor-name strings.
-- Sources are not yet handled by this save function.
CREATE OR REPLACE FUNCTION public.save_entity(p_entity jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_external_id text;
  v_type public.entity_type;
  v_status public.publish_status;
  v_slug text;
  v_name text;
  v_start_year integer;
  v_end_year integer;
  v_pinnacle_start integer;
  v_pinnacle_end integer;
  v_summary text;
  v_regions jsonb;
  v_battle jsonb;
  v_item jsonb;
  v_ordinal integer;
  v_region_id smallint;
  v_region_title text;
  v_region_slug text;
  v_region_is_primary boolean;
  v_region_sub_area text;
  v_to_id uuid;
  v_to_label text;
  v_battle_id uuid;
  v_battle_identifier text;
  v_entity_exists boolean := false;
  v_old_type public.entity_type;
  v_existing_slug text;
  v_predecessor_label text;
BEGIN
  IF p_entity IS NULL OR jsonb_typeof(p_entity) <> 'object' THEN
    RAISE EXCEPTION 'p_entity must be a JSON object'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_typeof(p_entity->'reigns') IS NOT NULL
       AND jsonb_typeof(p_entity->'reigns') NOT IN ('array', 'null')
     OR jsonb_typeof(p_entity->'regions') IS NOT NULL
       AND jsonb_typeof(p_entity->'regions') NOT IN ('array', 'null')
     OR jsonb_typeof(p_entity->'relations') IS NOT NULL
       AND jsonb_typeof(p_entity->'relations') NOT IN ('array', 'null')
     OR jsonb_typeof(p_entity->'key_battles') IS NOT NULL
       AND jsonb_typeof(p_entity->'key_battles') NOT IN ('array', 'null')
     OR jsonb_typeof(p_entity->'preceded_by_labels') IS NOT NULL
       AND jsonb_typeof(p_entity->'preceded_by_labels') NOT IN ('array', 'null')
  THEN
    RAISE EXCEPTION 'reigns, regions, relations, key_battles, and preceded_by_labels must be JSON arrays'
      USING ERRCODE = '22023';
  END IF;

  IF NOT COALESCE(public.is_editor(), false) THEN
    RAISE EXCEPTION 'not allowed'
      USING ERRCODE = '42501';
  END IF;

  v_external_id := NULLIF(p_entity->>'id', '');
  v_slug := NULLIF(p_entity->>'slug', '');
  v_name := NULLIF(p_entity->>'name', '');
  v_type := NULLIF(p_entity->>'type', '')::public.entity_type;
  v_summary := COALESCE(
    NULLIF(p_entity->>'summary', ''),
    NULLIF(p_entity->>'desc', '')
  );

  IF v_external_id IS NOT NULL THEN
    IF v_external_id !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'id must be an entity UUID; slug-based updates are not allowed'
        USING ERRCODE = '22023';
    END IF;
    v_id := v_external_id::uuid;

    SELECT e.type, e.slug, true
    INTO v_old_type, v_existing_slug, v_entity_exists
    FROM public.entities e
    WHERE e.id = v_id;

    v_entity_exists := COALESCE(v_entity_exists, false);
    v_slug := COALESCE(v_slug, v_existing_slug);
  ELSE
    IF v_slug IS NULL THEN
      RAISE EXCEPTION 'slug is required when creating an entity'
        USING ERRCODE = '22023';
    END IF;

    IF EXISTS (SELECT 1 FROM public.entities e WHERE e.slug = v_slug) THEN
      RAISE EXCEPTION 'slug already exists: %', v_slug
        USING ERRCODE = '23505';
    END IF;

    v_id := gen_random_uuid();
  END IF;

  IF v_entity_exists THEN
    SELECT e.status
    INTO v_status
    FROM public.entities e
    WHERE e.id = v_id;
  END IF;

  v_status := COALESCE(
    NULLIF(p_entity->>'status', '')::public.publish_status,
    v_status,
    'draft'::public.publish_status
  );
  v_start_year := NULLIF(
    COALESCE(p_entity->>'start_year', p_entity->>'start', p_entity->>'year'),
    ''
  )::integer;
  v_end_year := NULLIF(
    COALESCE(p_entity->>'end_year', p_entity->>'end', p_entity->>'year'),
    ''
  )::integer;
  v_pinnacle_start := NULLIF(
    COALESCE(p_entity->>'pinnacle_start', p_entity->>'pinnacleStart'),
    ''
  )::integer;
  v_pinnacle_end := NULLIF(
    COALESCE(p_entity->>'pinnacle_end', p_entity->>'pinnacleEnd'),
    ''
  )::integer;

  IF v_entity_exists THEN
    UPDATE public.entities
    SET slug = v_slug,
        type = v_type,
        name = v_name,
        start_year = v_start_year,
        end_year = v_end_year,
        pinnacle_start = v_pinnacle_start,
        pinnacle_end = v_pinnacle_end,
        summary = v_summary,
        significance = NULLIF(p_entity->>'significance', ''),
        geopolitical_notes = COALESCE(
          NULLIF(p_entity->>'geopolitical_notes', ''),
          NULLIF(p_entity->>'geopoliticalNotes', '')
        ),
        status = v_status,
        updated_at = now()
    WHERE id = v_id;
  ELSE
    INSERT INTO public.entities (
      id,
      slug,
      type,
      name,
      start_year,
      end_year,
      pinnacle_start,
      pinnacle_end,
      summary,
      significance,
      geopolitical_notes,
      status,
      created_by
    )
    VALUES (
      v_id,
      v_slug,
      v_type,
      v_name,
      v_start_year,
      v_end_year,
      v_pinnacle_start,
      v_pinnacle_end,
      v_summary,
      NULLIF(p_entity->>'significance', ''),
      COALESCE(
        NULLIF(p_entity->>'geopolitical_notes', ''),
        NULLIF(p_entity->>'geopoliticalNotes', '')
      ),
      v_status,
      auth.uid()
    );
  END IF;

  DELETE FROM public.reigns WHERE entity_id = v_id;
  DELETE FROM public.entity_regions WHERE entity_id = v_id;
  DELETE FROM public.entity_relations WHERE from_id = v_id;
  DELETE FROM public.entity_relations
  WHERE to_id = v_id AND from_id IS NULL;
  DELETE FROM public.entity_battles WHERE entity_id = v_id;

  FOR v_item, v_ordinal IN
    SELECT item.value, item.ordinality::integer
    FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_entity->'reigns') = 'array'
          THEN p_entity->'reigns'
        ELSE '[]'::jsonb
      END
    )
      WITH ORDINALITY AS item(value, ordinality)
  LOOP
    INSERT INTO public.reigns (
      entity_id,
      name,
      start_year,
      end_year,
      phase,
      sort_order
    )
    VALUES (
      v_id,
      COALESCE(NULLIF(v_item->>'name', ''), ''),
      COALESCE(
        NULLIF(v_item->>'start_year', '')::integer,
        NULLIF(v_item->>'start', '')::integer
      ),
      COALESCE(
        NULLIF(v_item->>'end_year', '')::integer,
        NULLIF(v_item->>'end', '')::integer
      ),
      COALESCE(NULLIF(v_item->>'phase', ''), ''),
      COALESCE(
        NULLIF(v_item->>'sort_order', '')::integer,
        v_ordinal - 1
      )
    );
  END LOOP;

  v_regions := CASE
    WHEN jsonb_typeof(p_entity->'regions') = 'array'
      THEN p_entity->'regions'
    WHEN NULLIF(p_entity->>'region', '') IS NOT NULL
      THEN jsonb_build_array(p_entity->>'region')
    ELSE '[]'::jsonb
  END;

  FOR v_item, v_ordinal IN
    SELECT item.value, item.ordinality::integer
    FROM jsonb_array_elements(v_regions)
      WITH ORDINALITY AS item(value, ordinality)
  LOOP
    v_region_id := NULL;
    v_region_title := NULL;
    v_region_slug := NULL;

    IF jsonb_typeof(v_item) = 'string' THEN
      v_region_title := v_item #>> '{}';
      SELECT r.id, r.slug, r.title
      INTO v_region_id, v_region_slug, v_region_title
      FROM public.regions r
      WHERE r.title = v_region_title;
    ELSIF jsonb_typeof(v_item) = 'object' THEN
      IF NULLIF(v_item->>'id', '') IS NOT NULL THEN
        SELECT r.id, r.slug, r.title
        INTO v_region_id, v_region_slug, v_region_title
        FROM public.regions r
        WHERE r.id = (v_item->>'id')::smallint;
      END IF;

      IF v_region_id IS NULL AND NULLIF(v_item->>'slug', '') IS NOT NULL THEN
        SELECT r.id, r.slug, r.title
        INTO v_region_id, v_region_slug, v_region_title
        FROM public.regions r
        WHERE r.slug = v_item->>'slug';
      END IF;

      IF v_region_id IS NULL AND NULLIF(v_item->>'title', '') IS NOT NULL THEN
        SELECT r.id, r.slug, r.title
        INTO v_region_id, v_region_slug, v_region_title
        FROM public.regions r
        WHERE r.title = v_item->>'title';
      END IF;
    ELSE
      RAISE EXCEPTION 'each region must be a title string or region object'
        USING ERRCODE = '22023';
    END IF;

    IF v_region_id IS NULL THEN
      RAISE EXCEPTION 'unknown region in entity payload: %', v_item
        USING ERRCODE = '23503';
    END IF;

    v_region_is_primary := COALESCE(
      NULLIF(v_item->>'is_primary', '')::boolean,
      v_region_title = COALESCE(
        NULLIF(p_entity->>'region', ''),
        NULLIF(p_entity->>'primary_region', '')
      ),
      v_ordinal = 1
    );
    v_region_sub_area := COALESCE(
      NULLIF(v_item->>'sub_area', ''),
      NULLIF(v_item->>'subArea', ''),
      CASE
        WHEN v_region_is_primary THEN COALESCE(
          NULLIF(p_entity->>'sub_area', ''),
          NULLIF(p_entity->>'subArea', '')
        )
      END
    );

    INSERT INTO public.entity_regions AS existing (
      entity_id,
      region_id,
      is_primary,
      sub_area
    )
    VALUES (
      v_id,
      v_region_id,
      v_region_is_primary,
      v_region_sub_area
    )
    ON CONFLICT (entity_id, region_id) DO UPDATE
    SET is_primary = existing.is_primary OR EXCLUDED.is_primary,
        sub_area = COALESCE(EXCLUDED.sub_area, existing.sub_area);
  END LOOP;

  FOR v_item IN
    SELECT item.value
    FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_entity->'relations') = 'array'
          THEN p_entity->'relations'
        ELSE '[]'::jsonb
      END
    )
      AS item(value)
  LOOP
    v_to_id := NULLIF(
      COALESCE(v_item->>'to_id', v_item->>'target_id'),
      ''
    )::uuid;
    v_to_label := CASE
      WHEN v_to_id IS NULL THEN COALESCE(
        NULLIF(v_item->>'to_label', ''),
        NULLIF(v_item->>'target_name', '')
      )
      ELSE NULL
    END;

    IF v_to_id IS NULL AND v_to_label IS NULL THEN
      RAISE EXCEPTION 'each relation must include to_id or to_label'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.entity_relations (
      from_id,
      from_label,
      to_id,
      to_label,
      type,
      note
    )
    VALUES (
      v_id,
      NULL,
      v_to_id,
      v_to_label,
      NULLIF(v_item->>'type', '')::public.relation_type,
      NULLIF(v_item->>'note', '')
    );
  END LOOP;

  FOR v_item IN
    SELECT item.value
    FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_entity->'preceded_by_labels') = 'array'
          THEN p_entity->'preceded_by_labels'
        ELSE '[]'::jsonb
      END
    ) AS item(value)
  LOOP
    IF jsonb_typeof(v_item) <> 'string' THEN
      RAISE EXCEPTION 'preceded_by_labels must contain only strings'
        USING ERRCODE = '22023';
    END IF;

    v_predecessor_label := NULLIF(v_item #>> '{}', '');
    IF v_predecessor_label IS NULL THEN
      RAISE EXCEPTION 'preceded_by_labels cannot contain empty strings'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.entity_relations (
      from_id,
      from_label,
      to_id,
      to_label,
      type
    )
    VALUES (
      NULL,
      v_predecessor_label,
      v_id,
      NULL,
      'succeeded_by'::public.relation_type
    );
  END LOOP;

  IF v_type = 'battle' THEN
    v_battle := CASE
      WHEN jsonb_typeof(p_entity->'battle') = 'object'
        THEN p_entity->'battle'
      ELSE p_entity
    END;

    INSERT INTO public.battles (
      entity_id,
      battle_year,
      context,
      belligerents,
      leaders,
      outcome,
      significance
    )
    VALUES (
      v_id,
      COALESCE(
        NULLIF(v_battle->>'battle_year', '')::integer,
        NULLIF(v_battle->>'year', '')::integer
      ),
      NULLIF(v_battle->>'context', ''),
      NULLIF(v_battle->>'belligerents', ''),
      NULLIF(v_battle->>'leaders', ''),
      NULLIF(v_battle->>'outcome', ''),
      COALESCE(
        NULLIF(v_battle->>'significance', ''),
        NULLIF(p_entity->>'significance', '')
      )
    )
    ON CONFLICT (entity_id) DO UPDATE
    SET battle_year = EXCLUDED.battle_year,
        context = EXCLUDED.context,
        belligerents = EXCLUDED.belligerents,
        leaders = EXCLUDED.leaders,
        outcome = EXCLUDED.outcome,
        significance = EXCLUDED.significance;
  ELSIF v_entity_exists AND v_old_type IS DISTINCT FROM v_type THEN
    DELETE FROM public.battles WHERE entity_id = v_id;
  END IF;

  FOR v_item, v_ordinal IN
    SELECT item.value, item.ordinality::integer
    FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_entity->'key_battles') = 'array'
          THEN p_entity->'key_battles'
        ELSE '[]'::jsonb
      END
    )
      WITH ORDINALITY AS item(value, ordinality)
  LOOP
    v_battle_identifier := COALESCE(
      NULLIF(v_item->>'battle_id', ''),
      NULLIF(v_item->>'slug', ''),
      NULLIF(v_item->>'id', '')
    );
    v_battle_id := NULL;

    IF v_battle_identifier ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
      v_battle_id := v_battle_identifier::uuid;
    ELSIF v_battle_identifier IS NOT NULL THEN
      SELECT e.id
      INTO v_battle_id
      FROM public.entities e
      WHERE e.slug = v_battle_identifier
        AND e.type = 'battle'::public.entity_type;
    END IF;

    IF v_battle_id IS NULL
       AND NULLIF(v_item->>'name', '') IS NOT NULL
       AND COALESCE(
         NULLIF(v_item->>'year', '')::integer,
         NULLIF(v_item->>'battle_year', '')::integer
       ) IS NOT NULL
    THEN
      SELECT e.id
      INTO v_battle_id
      FROM public.entities e
      JOIN public.battles b ON b.entity_id = e.id
      WHERE e.type = 'battle'::public.entity_type
        AND lower(e.name) = lower(v_item->>'name')
        AND b.battle_year = COALESCE(
          NULLIF(v_item->>'year', '')::integer,
          NULLIF(v_item->>'battle_year', '')::integer
        )
      ORDER BY e.slug
      LIMIT 1;
    END IF;

    IF v_battle_id IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.battles b
      WHERE b.entity_id = v_battle_id
    ) THEN
      RAISE EXCEPTION 'key battle must reference an existing battle entity: %', v_item
        USING ERRCODE = '23503';
    END IF;

    INSERT INTO public.entity_battles (
      entity_id,
      battle_id,
      impact,
      sort_order
    )
    VALUES (
      v_id,
      v_battle_id,
      NULLIF(v_item->>'impact', ''),
      COALESCE(
        NULLIF(v_item->>'sort_order', '')::integer,
        v_ordinal - 1
      )
    );
  END LOOP;

  PERFORM public.record_revision(v_id, NULLIF(p_entity->>'note', ''));
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_entity(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_entity(jsonb) TO authenticated;