-- Run against a database with Stage 1 and Stage 2 migrations applied.
-- All fixture data is rolled back before this script finishes.

BEGIN;

DO $$
DECLARE
  unprotected_tables text;
  anon_write_policies text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ')
  INTO unprotected_tables
  FROM pg_catalog.pg_tables t
  WHERE schemaname = 'public'
    AND NOT COALESCE((
      SELECT c.relrowsecurity
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = t.schemaname
        AND c.relname = t.tablename
    ), false);

  IF unprotected_tables IS NOT NULL THEN
    RAISE EXCEPTION 'RLS is not enabled on: %', unprotected_tables;
  END IF;

  SELECT string_agg(format('%I.%I (%s)', schemaname, tablename, policyname), ', ')
  INTO anon_write_policies
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
    AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
    AND (
      roles @> ARRAY['anon']::name[]
      OR roles @> ARRAY['public']::name[]
    );

  IF anon_write_policies IS NOT NULL THEN
    RAISE EXCEPTION 'Anonymous write policies found: %', anon_write_policies;
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.role', 'service_role', true);

INSERT INTO public.entities (
  id, slug, type, name, start_year, end_year, summary, status
) VALUES
  (
    '11111111-1111-4111-8111-111111111111',
    'rls-check-published',
    'power',
    'RLS check published fixture',
    1000,
    1010,
    'Temporary fixture for RLS checks.',
    'published'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'rls-check-draft',
    'power',
    'RLS check draft fixture',
    1020,
    1030,
    'Temporary fixture for RLS checks.',
    'draft'
  );

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.role', 'anon', true);
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);

DO $$
DECLARE
  published_count integer;
  draft_count integer;
  affected integer;
BEGIN
  SELECT count(*) INTO published_count
  FROM public.entities
  WHERE id = '11111111-1111-4111-8111-111111111111';

  SELECT count(*) INTO draft_count
  FROM public.entities
  WHERE id = '22222222-2222-4222-8222-222222222222';

  IF published_count <> 1 THEN
    RAISE EXCEPTION 'Anonymous role could not read the published fixture';
  END IF;

  IF draft_count <> 0 THEN
    RAISE EXCEPTION 'Anonymous role could read the draft fixture';
  END IF;

  BEGIN
    INSERT INTO public.entities (
      id, slug, type, name, summary, status
    ) VALUES (
      '33333333-3333-4333-8333-333333333333',
      'rls-check-anon-insert',
      'power',
      'RLS check anonymous insert fixture',
      'Must not be inserted.',
      'draft'
    );
    RAISE EXCEPTION 'Anonymous role unexpectedly inserted an entity'
      USING ERRCODE = 'P0001';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    UPDATE public.entities
    SET name = 'Anonymous update should not persist'
    WHERE id = '11111111-1111-4111-8111-111111111111';
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN
      RAISE EXCEPTION 'Anonymous role unexpectedly updated an entity'
        USING ERRCODE = 'P0001';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    DELETE FROM public.entities
    WHERE id = '11111111-1111-4111-8111-111111111111';
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN
      RAISE EXCEPTION 'Anonymous role unexpectedly deleted an entity'
        USING ERRCODE = 'P0001';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
END;
$$;

RESET ROLE;
ROLLBACK;

SELECT 'PASS: RLS is enabled on public tables; anon can read published entities only and has no write policies.' AS result;
