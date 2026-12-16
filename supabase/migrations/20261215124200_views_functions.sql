-- Published, JSON-friendly entity detail with public child rows aggregated.
CREATE OR REPLACE VIEW public.entities_full
WITH (security_invoker = true)
AS
SELECT
  e.id,
  e.slug,
  e.type,
  e.name,
  e.start_year,
  e.end_year,
  e.pinnacle_start,
  e.pinnacle_end,
  e.summary,
  e.significance,
  e.geopolitical_notes,
  e.status,
  e.created_at,
  e.updated_at,
  region_data.items AS regions,
  reign_data.items AS reigns,
  outgoing_data.items AS outgoing_relations,
  incoming_data.items AS preceded_by,
  CASE
    WHEN b.entity_id IS NULL THEN NULL
    ELSE jsonb_build_object(
      'battle_year', b.battle_year,
      'context', b.context,
      'belligerents', b.belligerents,
      'leaders', b.leaders,
      'outcome', b.outcome,
      'significance', b.significance
    )
  END AS battle,
  participant_data.items AS battle_participants,
  key_battle_data.items AS key_battles
FROM public.entities e
LEFT JOIN public.battles b ON b.entity_id = e.id
LEFT JOIN LATERAL (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'slug', r.slug,
        'title', r.title,
        'is_primary', er.is_primary,
        'sub_area', er.sub_area
      )
      ORDER BY er.is_primary DESC, r.sort_order, r.title
    ),
    '[]'::jsonb
  ) AS items
  FROM public.entity_regions er
  JOIN public.regions r ON r.id = er.region_id
  WHERE er.entity_id = e.id
) region_data ON true
LEFT JOIN LATERAL (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', rg.id,
        'name', rg.name,
        'start_year', rg.start_year,
        'end_year', rg.end_year,
        'phase', rg.phase,
        'sort_order', rg.sort_order
      )
      ORDER BY rg.sort_order
    ),
    '[]'::jsonb
  ) AS items
  FROM public.reigns rg
  WHERE rg.entity_id = e.id
) reign_data ON true
LEFT JOIN LATERAL (
  SELECT COALESCE(
    jsonb_agg(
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
    ),
    '[]'::jsonb
  ) AS items
  FROM public.entity_relations rel
  LEFT JOIN public.entities target
    ON target.id = rel.to_id
   AND target.status = 'published'::public.publish_status
  WHERE rel.from_id = e.id
) outgoing_data ON true
LEFT JOIN LATERAL (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', rel.id,
        'entity_id', rel.from_id,
        'name', COALESCE(predecessor.name, rel.from_label),
        'label', rel.from_label,
        'type', rel.type,
        'note', rel.note
      )
      ORDER BY rel.id
    ),
    '[]'::jsonb
  ) AS items
  FROM public.entity_relations rel
  LEFT JOIN public.entities predecessor
    ON predecessor.id = rel.from_id
   AND predecessor.status = 'published'::public.publish_status
  WHERE rel.to_id = e.id
    AND rel.type = 'succeeded_by'::public.relation_type
) incoming_data ON true
LEFT JOIN LATERAL (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'entity_id', participant.id,
        'name', participant.name,
        'side', bp.side,
        'leader', bp.leader,
        'impact', bp.impact
      )
      ORDER BY participant.name
    ),
    '[]'::jsonb
  ) AS items
  FROM public.battle_participants bp
  JOIN public.entities participant ON participant.id = bp.entity_id
  WHERE bp.battle_id = e.id
) participant_data ON true
LEFT JOIN LATERAL (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'battle_id', battle_entity.id,
        'slug', battle_entity.slug,
        'name', battle_entity.name,
        'year', battle.battle_year,
        'impact', eb.impact
      )
      ORDER BY eb.sort_order, battle_entity.id
    ),
    '[]'::jsonb
  ) AS items
  FROM public.entity_battles eb
  JOIN public.entities battle_entity
    ON battle_entity.id = eb.battle_id
   AND battle_entity.status = 'published'::public.publish_status
  JOIN public.battles battle ON battle.entity_id = battle_entity.id
  WHERE eb.entity_id = e.id
) key_battle_data ON true
WHERE e.status = 'published'::public.publish_status;

COMMENT ON VIEW public.entities_full IS
  'One published entity per row with child records aggregated as ordered JSON arrays.';
GRANT SELECT ON public.entities_full TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.entity_phase(
  p_entity_id uuid,
  p_year integer
)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_type public.entity_type;
  v_start integer;
  v_end integer;
  v_pinnacle_start integer;
  v_pinnacle_end integer;
  v_span double precision;
  v_peak_start double precision;
  v_peak_end double precision;
BEGIN
  IF p_year IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT e.type, e.start_year, e.end_year, e.pinnacle_start, e.pinnacle_end
  INTO v_type, v_start, v_end, v_pinnacle_start, v_pinnacle_end
  FROM public.entities e
  WHERE e.id = p_entity_id;

  IF NOT FOUND OR v_type <> 'power' OR v_start IS NULL OR v_end IS NULL THEN
    RETURN NULL;
  END IF;

  -- Source: if (year < power.start || year > power.end) {
  -- SQL splits this inclusive lifespan into distinct before-start and after-end codes.
  -- Source: return { status: "Inactive", color: "bg-gray-200 text-gray-500" };
  IF p_year < v_start THEN
    RETURN 'not_started';
  END IF;
  IF p_year > v_end THEN
    RETURN 'ended';
  END IF;

  -- Source: const span = power.end - power.start;
  v_span := (v_end - v_start)::double precision;

  -- Source: const peakStart = power.pinnacleStart ?? power.start + span * 0.3;
  v_peak_start := COALESCE(
    v_pinnacle_start::double precision,
    v_start::double precision + v_span * 0.3::double precision
  );

  -- Source: const peakEnd = power.pinnacleEnd ?? power.start + span * 0.7;
  v_peak_end := COALESCE(
    v_pinnacle_end::double precision,
    v_start::double precision + v_span * 0.7::double precision
  );

  -- Source: if (year < peakStart) {
  -- At start_year: rise if peak_start is later; zenith if peak_start equals start_year.
  IF p_year < v_peak_start THEN
    -- Source: status: "Rise / Expansion",
    RETURN 'rise';
  -- Source: if (year <= peakEnd) {
  -- peak_start and peak_end are both included in the zenith interval.
  ELSIF p_year <= v_peak_end THEN
    -- Source: status: "Zenith / Peak",
    RETURN 'zenith';
  END IF;

  -- At end_year: zenith if peak_end equals end_year; otherwise decline.
  -- Source: status: "Decline / Fragmentation",
  RETURN 'decline';
END;
$$;

COMMENT ON FUNCTION public.entity_phase(uuid, integer) IS
  'Returns NULL for non-powers; codes: not_started, rise, zenith, decline, ended. UI labels: not_started -> Inactive; rise -> Rise / Expansion; zenith -> Zenith / Peak; decline -> Decline / Fragmentation; ended -> Inactive. Matches getEmpireLifecycle boundaries and 30%/70% defaults.';
GRANT EXECUTE ON FUNCTION public.entity_phase(uuid, integer) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_active_powers(
  year integer,
  region_slug text DEFAULT NULL
)
RETURNS TABLE (
  entity_id uuid,
  slug text,
  name text,
  start_year integer,
  end_year integer,
  phase text
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    e.id,
    e.slug,
    e.name,
    e.start_year,
    e.end_year,
    public.entity_phase(e.id, $1)
  FROM public.entities e
  WHERE e.type = 'power'::public.entity_type
    AND e.status = 'published'::public.publish_status
    AND e.start_year IS NOT NULL
    AND e.end_year IS NOT NULL
    AND $1 BETWEEN e.start_year AND e.end_year
    AND (
      $2 IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.entity_regions er
        JOIN public.regions r ON r.id = er.region_id
        WHERE er.entity_id = e.id
          AND r.slug = $2
      )
    )
  ORDER BY e.start_year, e.name;
$$;

COMMENT ON FUNCTION public.list_active_powers(integer, text) IS
  'Returns published powers active in the requested year, optionally filtered by region slug, with phase codes: not_started, rise, zenith, decline, ended. UI labels: not_started/ended -> Inactive; rise -> Rise / Expansion; zenith -> Zenith / Peak; decline -> Decline / Fragmentation.';
GRANT EXECUTE ON FUNCTION public.list_active_powers(integer, text) TO anon, authenticated;
