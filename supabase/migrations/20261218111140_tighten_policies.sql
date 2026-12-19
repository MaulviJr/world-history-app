-- Users must not write their own AI quota counters or chat transcripts,
-- and editors must not rewrite audit history.
-- The Edge Functions write these tables with the secret key, which bypasses RLS.

drop policy if exists ai_usage_owner_insert on public.ai_usage;
drop policy if exists ai_usage_owner_update on public.ai_usage;

drop policy if exists revisions_editor_update on public.revisions;

drop policy if exists chat_messages_owner_insert on public.chat_messages;
drop policy if exists chat_messages_owner_update on public.chat_messages;