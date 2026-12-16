-- Row-level security for the historical timeline application.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = (SELECT auth.uid())
      AND role = 'admin'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_editor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = (SELECT auth.uid())
      AND role IN ('admin'::public.app_role, 'editor'::public.app_role)
  );
$$;

CREATE OR REPLACE FUNCTION public.guard_entity_published_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'published'::public.publish_status
     AND NOT public.is_admin()
     AND COALESCE(auth.role(), '') <> 'service_role'
  THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Only administrators may publish entities'
        USING ERRCODE = '42501';
    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
      RAISE EXCEPTION 'Only administrators may publish entities'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS entities_guard_published_status ON public.entities;
CREATE TRIGGER entities_guard_published_status
  BEFORE INSERT OR UPDATE OF status ON public.entities
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_entity_published_status();

ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_battles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_chronicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY regions_public_read
  ON public.regions FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY eras_public_read
  ON public.eras FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY entities_public_read
  ON public.entities FOR SELECT TO anon, authenticated
  USING (status = 'published'::public.publish_status);
CREATE POLICY entities_editor_read
  ON public.entities FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY entities_editor_insert
  ON public.entities FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entities_editor_update
  ON public.entities FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entities_admin_delete
  ON public.entities FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY entity_regions_public_read
  ON public.entity_regions FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY entity_regions_editor_read
  ON public.entity_regions FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY entity_regions_editor_insert
  ON public.entity_regions FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_regions_editor_update
  ON public.entity_regions FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_regions_admin_delete
  ON public.entity_regions FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY entity_relations_public_read
  ON public.entity_relations FOR SELECT TO anon, authenticated
  USING (
    (from_id IS NULL OR EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = from_id
        AND e.status = 'published'::public.publish_status
    ))
    AND
    (to_id IS NULL OR EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = to_id
        AND e.status = 'published'::public.publish_status
    ))
    AND (from_id IS NOT NULL OR to_id IS NOT NULL)
  );
CREATE POLICY entity_relations_editor_read
  ON public.entity_relations FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY entity_relations_editor_insert
  ON public.entity_relations FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_relations_editor_update
  ON public.entity_relations FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_relations_admin_delete
  ON public.entity_relations FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY reigns_public_read
  ON public.reigns FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY reigns_editor_read
  ON public.reigns FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY reigns_editor_insert
  ON public.reigns FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY reigns_editor_update
  ON public.reigns FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY reigns_admin_delete
  ON public.reigns FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY battles_public_read
  ON public.battles FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY battles_editor_read
  ON public.battles FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY battles_editor_insert
  ON public.battles FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY battles_editor_update
  ON public.battles FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY battles_admin_delete
  ON public.battles FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY battle_participants_public_read
  ON public.battle_participants FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.entities e
      WHERE e.id = battle_id
        AND e.status = 'published'::public.publish_status
    )
    AND EXISTS (
      SELECT 1
      FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY battle_participants_editor_read
  ON public.battle_participants FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY battle_participants_editor_insert
  ON public.battle_participants FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY battle_participants_editor_update
  ON public.battle_participants FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY battle_participants_admin_delete
  ON public.battle_participants FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY entity_battles_public_read
  ON public.entity_battles FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
    AND EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = battle_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY entity_battles_editor_read
  ON public.entity_battles FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY entity_battles_editor_insert
  ON public.entity_battles FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_battles_editor_update
  ON public.entity_battles FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_battles_admin_delete
  ON public.entity_battles FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY sources_public_read
  ON public.sources FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY sources_editor_insert
  ON public.sources FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY sources_editor_update
  ON public.sources FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY sources_admin_delete
  ON public.sources FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY entity_sources_public_read
  ON public.entity_sources FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY entity_sources_editor_read
  ON public.entity_sources FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY entity_sources_editor_insert
  ON public.entity_sources FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_sources_editor_update
  ON public.entity_sources FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_sources_admin_delete
  ON public.entity_sources FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY profiles_self_read
  ON public.profiles FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY profiles_admin_read
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));
CREATE POLICY profiles_admin_insert
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY profiles_admin_update
  ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY profiles_admin_delete
  ON public.profiles FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY revisions_editor_read
  ON public.revisions FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY revisions_editor_insert
  ON public.revisions FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY revisions_editor_update
  ON public.revisions FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY revisions_admin_delete
  ON public.revisions FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY suggestions_submitter_read
  ON public.suggestions FOR SELECT TO authenticated
  USING (submitted_by = (SELECT auth.uid()));
CREATE POLICY suggestions_editor_read
  ON public.suggestions FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY suggestions_contributor_insert
  ON public.suggestions FOR INSERT TO authenticated
  WITH CHECK (
    submitted_by = (SELECT auth.uid())
    AND status = 'pending'
  );
CREATE POLICY suggestions_editor_update
  ON public.suggestions FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY suggestions_admin_delete
  ON public.suggestions FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY entity_chunks_public_read
  ON public.entity_chunks FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY entity_chunks_editor_read
  ON public.entity_chunks FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY entity_chunks_editor_insert
  ON public.entity_chunks FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_chunks_editor_update
  ON public.entity_chunks FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY entity_chunks_admin_delete
  ON public.entity_chunks FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY ai_chronicles_public_reviewed_read
  ON public.ai_chronicles FOR SELECT TO anon, authenticated
  USING (
    reviewed_by IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.entities e
      WHERE e.id = entity_id
        AND e.status = 'published'::public.publish_status
    )
  );
CREATE POLICY ai_chronicles_editor_read
  ON public.ai_chronicles FOR SELECT TO authenticated
  USING ((SELECT public.is_editor()));
CREATE POLICY ai_chronicles_editor_insert
  ON public.ai_chronicles FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY ai_chronicles_editor_update
  ON public.ai_chronicles FOR UPDATE TO authenticated
  USING ((SELECT public.is_editor()))
  WITH CHECK ((SELECT public.is_editor()));
CREATE POLICY ai_chronicles_admin_delete
  ON public.ai_chronicles FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY chat_sessions_owner_read
  ON public.chat_sessions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY chat_sessions_owner_insert
  ON public.chat_sessions FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY chat_sessions_owner_update
  ON public.chat_sessions FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY chat_sessions_admin_delete
  ON public.chat_sessions FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY chat_messages_owner_read
  ON public.chat_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = session_id
        AND s.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY chat_messages_owner_insert
  ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = session_id
        AND s.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY chat_messages_owner_update
  ON public.chat_messages FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = session_id
        AND s.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = session_id
        AND s.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY chat_messages_admin_delete
  ON public.chat_messages FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY ai_usage_owner_read
  ON public.ai_usage FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY ai_usage_admin_read
  ON public.ai_usage FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));
CREATE POLICY ai_usage_owner_insert
  ON public.ai_usage FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY ai_usage_owner_update
  ON public.ai_usage FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY ai_usage_admin_delete
  ON public.ai_usage FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));
