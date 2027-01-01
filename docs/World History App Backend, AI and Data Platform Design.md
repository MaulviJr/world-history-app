# World History App: Backend, AI and Data Platform Design

Prepared for Abdul Hadi · December 13, 2026 · Version 1.0

Repository: MaulviJr/world-history-app (Islamic History Regional-Dynastic Matrix)

## 1. Purpose and scope

This document describes how to turn the current static, single-developer dashboard into a data-driven platform: a real database, a managed way to add and review data, a grounded AI chatbot, and AI-assisted tooling, all at zero running cost. It is written as a build guide: Section 10 walks through eight phases, each with concrete steps, a definition of done, and common pitfalls.

### Goals

- Replace the 2,400-line static data file with a database that can be edited through a friendly admin interface.
- Add a chatbot that answers from the archive itself, with citations, instead of from generic model knowledge.
- Keep every secret (especially the Gemini key) off the browser.
- Stay on free tiers, and degrade gracefully when a limit is reached.
- Make the schema clean enough that new features (map, comparison, quizzes) need no redesign.

### Non-goals (for now)

- Native mobile apps, payments, or a public API for third parties.
- Real-time collaboration between editors.
- Fine-tuning any model.

### Constraints

- Zero hosting and API cost; free-tier limits change, so every number in this document must be re-checked before launch.
- One developer working part-time, so prefer managed services over self-hosted infrastructure.
- Historical and religious content: accuracy, sourcing and neutral presentation matter more than feature count.

## 2. Current state (findings from the repository)

| Area | Finding | Consequence |
| --- | --- | --- |
| Stack | Vite, React 18, TypeScript, Tailwind, lucide-react; no router or data-fetching library | Easy to extend; add a router and a query library |
| Data | Static arrays in src/data/historicalData.ts (about 2,400 lines) | Any change needs a code commit |
| Model | precededBy and supersededBy are free-text names; battles exist both nested (keyBattles) and standalone; region is a string plus regions\[\]; personalities carry unused rulers/keyBattles fields | Needs normalization before migration |
| AI | src/services/historicalAi.ts calls Gemini directly from the browser | The API key is public in the bundle; rotate it and move calls server-side |
| Chatbot | Sends only the latest question, no history, no archive data, Google Search tool only | Answers can contradict your records and have no citations |
| Model name | gemini-3-flash-preview | Preview models have tighter limits and may be retired; make the model a server-side setting |

The existing UI structure (hooks such as useYearControl, usePlayback, useAiChronicle, useHistoricalQa, and components under components/islamic-history) is sound and should be kept. The migration replaces the data source and the AI service, not the interface.

## 3. Target architecture

```
Browser: React app (Cloudflare Pages / Vercel / Netlify)
   |  public anon key + user JWT
   v
Supabase
   - Postgres (data, full-text search, pgvector)
   - Auth (email magic link or Google)
   - Row Level Security (the real permission layer)
   - Edge Functions (Deno): chat, chronicle, extract, embed
   - Storage (optional: JSON snapshots, backups)
            |
            v
        Gemini API (key stored as a function secret)
```

### 3.1 Technology choices

| Layer | Choice | Why | Fallback |
| --- | --- | --- | --- |
| Frontend hosting | Cloudflare Pages (or Vercel) | Free, Git-based deploys, preview URLs | Netlify |
| Database and auth | Supabase free plan | Relational data, RLS, pgvector, auth and functions in one place | Cloudflare D1 + Workers (no pausing, SQLite) |
| Server logic | Supabase Edge Functions | Keeps secrets server-side; same project as the data | Cloudflare Workers |
| LLM | Gemini API (free tier) | Already used; supports function calling, streaming, JSON output | Another provider behind the same function |
| Embeddings | Gemini embedding model (768 dimensions) | Same vendor, small vectors | A small open model run in an Edge Function |
| Frontend data | TanStack Query + supabase-js | Caching, retries, loading states | Plain fetch |
| Forms and validation | React Hook Form + zod | Same schema can validate client-side and in functions | Formik |
| Routing | React Router | Needed for /admin and shareable URLs | TanStack Router |

### 3.2 Free-tier facts to verify before you commit

At the time of writing the Supabase free plan offers a 500 MB database, 50,000 monthly active users, a limit of 2 active projects, and roughly 500,000 Edge Function invocations per month. Free projects pause after about a week of inactivity, and automatic backups are not included. Gemini free-tier limits (requests per minute, tokens per minute, requests per day) vary by model and are shown in Google AI Studio; preview models are stricter. Embedding quotas on the free tier have caused errors for some developers, so test embeddings in Phase 5 before designing around them. Your whole dataset is well under 5 MB, so storage is not a concern; request counts are.

### 3.3 Key design decisions

1. **Reads go straight to Postgres, writes go through RLS.** The browser reads published data using the public anon key. Row Level Security guarantees that visitors only see published rows and that only editors can write. No custom REST server is needed.
2. **AI always goes through an Edge Function.** The function authenticates the caller, applies rate limits, calls Gemini, and logs usage.
3. **The model never writes SQL.** It may only call a fixed set of tools (Section 6.2) that run parameterized database functions.
4. **Cache AI output.** Chronicles are generated once, reviewed, and stored.
5. **Normalize relationships.** Succession, vassalage and conflicts become rows linking entities, not strings.

## 4. Data model

### 4.1 Entity overview

| Table | Purpose |
| --- | --- |
| regions | The six regions (title, description, order) |
| entities | One row per empire, ruler, prophet, scholar, hadith figure or battle |
| entity\_regions | Which regions an entity belongs to, with a primary flag and sub-area |
| entity\_relations | Directed links: succeeded\_by, vassal\_of, conquered\_by, allied\_with, rival\_of |
| rulers | Reigns within a power (name, years, phase label) |
| battles | Battle-specific fields (year, context, outcome, significance) |
| battle\_participants | Which entities fought, which side, leader, and impact text (replaces nested keyBattles) |
| eras | The quick-jump era presets (label, year) |
| sources and entity\_sources | Bibliography and per-entity citations |
| profiles | App role per user: admin, editor or contributor |
| revisions | Full JSON snapshot on every change (audit and undo) |
| suggestions | Contributor proposals awaiting review |
| entity\_chunks | Text chunks plus embeddings and a full-text column for retrieval |
| ai\_chronicles | Cached, reviewable AI chronicles per entity |
| chat\_sessions, chat\_messages | Conversation history, cited entities, feedback, grounded flag |
| ai\_usage | Per-user daily counters used for rate limiting |

### 4.2 Core schema (excerpt)

```sql
create extension if not exists vector;

create type entity_type as enum ('power','ruler','prophet','sufi','jurist','hadith','battle');
create type publish_status as enum ('draft','in_review','published','archived');
create type relation_type as enum ('succeeded_by','vassal_of','conquered_by','allied_with','rival_of');
create type app_role as enum ('admin','editor','contributor');

create table regions (
  id smallint generated always as identity primary key,
  slug text unique not null,
  title text not null,
  description text,
  sort_order int not null default 0
);

create table entities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  type entity_type not null,
  name text not null,
  start_year int not null,
  end_year int not null,
  pinnacle_start int,
  pinnacle_end int,
  summary text not null,
  significance text,
  geopolitical_notes text,
  status publish_status not null default 'draft',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint years_ordered check (start_year <= end_year),
  constraint pinnacle_inside check (
    pinnacle_start is null or
    (pinnacle_start >= start_year and pinnacle_end <= end_year and pinnacle_start <= pinnacle_end))
);

create table entity_relations (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references entities(id) on delete cascade,
  to_id uuid references entities(id) on delete set null,
  to_label text,                       -- used when the target is not in the archive yet
  type relation_type not null,
  note text,
  check (to_id is not null or to_label is not null)
);

create table rulers (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references entities(id) on delete cascade,
  name text not null,
  start_year int not null,
  end_year int not null,
  phase text,
  check (start_year <= end_year)
);

create table entity_chunks (
  id bigint generated always as identity primary key,
  entity_id uuid not null references entities(id) on delete cascade,
  kind text not null,                  -- summary, significance, ruler, battle...
  content text not null,
  embedding vector(768),
  fts tsvector generated always as (to_tsvector('english', content)) stored
);
create index on entity_chunks using hnsw (embedding vector_cosine_ops);
create index on entity_chunks using gin (fts);
create index on entities (start_year, end_year);
```

Two modelling notes. First, store each relation in one direction only (succeeded\_by) and derive the inverse (preceded\_by) in a view, so the data cannot contradict itself. Second, ruler overlaps are common at transitions, so do not enforce non-overlap with a database constraint; flag overlaps as warnings in the admin editor instead.

### 4.3 Row Level Security rules

- Anonymous and signed-in visitors: select only rows where status = 'published' (and child rows whose parent is published).
- Contributors: insert into suggestions; read their own suggestions.
- Editors: insert and update entities and children; cannot publish if you want a four-eyes rule (optional).
- Admins: everything, including profiles.
- Create a security definer helper such as is\_editor() that reads profiles, and use it in policies, so policies stay short and readable.
- Never use the service role key in the browser. It bypasses RLS and belongs only in Edge Function secrets.

### 4.4 Derived logic to move into the database

The timeline logic in src/lib/timeline.ts (which powers are active in a year, and whether a power is expanding, at its zenith or fragmenting) should exist once as a SQL function, entity\_phase(entity, year), and once in TypeScript for instant UI updates. Keep both covered by the same test cases so they cannot drift apart.

## 5. Application interfaces

### 5.1 Read path (public)

Because the dataset is small (hundreds of entities), do not paginate. Create a Postgres view, entities\_full, that returns each published entity with its regions, rulers, relations and battle links aggregated as JSON. The app loads it once on startup through TanStack Query, caches it in memory and in localStorage, and serves the timeline from memory, so scrubbing years never touches the network. Ship a static JSON snapshot of the published data with each deploy as an offline fallback.

### 5.2 Write path (editors)

Editors use supabase-js from the admin screens. Multi-table saves (entity plus rulers plus relations) should go through one Postgres function (rpc) so they succeed or fail together, and that function also inserts the revisions row.

### 5.3 Edge Functions

| Function | Purpose | Auth |
| --- | --- | --- |
| chat | Streaming chatbot with tool calls and retrieval | Signed-in or anonymous user, rate limited |
| chronicle | Returns cached chronicle or generates and stores a draft | Reads: public; generate: editor |
| extract | Turns pasted text into a structured draft entity | Editor |
| embed | Re-chunks and re-embeds an entity after publish | Database webhook or editor |

All functions return JSON errors with a stable code (rate\_limited, unauthorized, upstream\_failed) so the UI can show friendly messages.

## 6. AI design

### 6.1 Overview

The chatbot uses hybrid retrieval: structured questions are answered by exact database tools, descriptive questions by retrieval over chunks, and anything outside the archive is clearly labelled. This is more reliable than prompt-stuffing and cheaper than sending large context on every request.

### 6.2 Tools exposed to the model (function calling)

| Tool | Arguments | Returns |
| --- | --- | --- |
| get\_entity | slug or name | Full record with rulers, relations, sources |
| list\_active\_powers | year, optional region | Powers active that year with phase |
| get\_rulers | entity, optional year | Reigns, or the ruler at that year |
| list\_battles | from\_year, to\_year, optional region | Battles with outcome and participants |
| get\_relations | entity | Predecessors, successors, vassals, rivals |
| search\_archive | query text | Top chunks from hybrid search (vector plus full-text) |

Each tool is a parameterized SQL function that respects RLS. The model supplies arguments only; it never sees or writes SQL.

### 6.3 Request flow

1. Client sends the message, session id, and context (selected year, region, open entity).
2. The function verifies the user, checks and increments the rate limit, and loads the last six turns.
3. It calls Gemini with the system prompt, history, context and tool declarations.
4. If the model returns function calls, run them, send the results back, and repeat (cap at three rounds).
5. Stream the final answer to the browser as server-sent events.
6. Save the message with the cited entity ids and a grounded flag (true when at least one tool or retrieval result supported the answer).

### 6.4 System prompt (starting point)

```
You are the archive assistant for an Islamic history atlas covering 570-1950 CE.
Answer ONLY from tool results. If the tools return nothing relevant, say the
archive does not cover it yet and offer related entries.
Attribute claims to sources when sources are returned. When accounts differ or
are disputed, say so plainly. Use neutral, scholarly language and do not take
sectarian positions. Keep answers to 1-3 short paragraphs unless asked for more.
End with the names of the archive entries you used.
```

The user’s current year and open entity are passed as context, so a question like “who succeeded them?” resolves correctly.

### 6.5 Outside-the-archive fallback

Keep Google Search grounding as a separate, opt-in path (a button such as “Search the web”) and label the result clearly as external. Verify in the current Gemini documentation whether built-in search and function calling can be combined in one request on your chosen model; if not, run them as separate calls.

### 6.6 Embeddings and chunking

- Create one chunk per field group: summary plus significance, geopolitical notes, each ruler, each battle outcome. Prefix every chunk with the entity name and years so it is self-explanatory when retrieved alone.
- Use 768-dimension vectors and cosine distance with an HNSW index.
- Re-embed an entity whenever it is published or edited.
- Hybrid search: run the vector query and the full-text query, then merge by reciprocal rank fusion inside a single SQL function, match\_chunks.

### 6.7 Chronicles

Generate each chronicle once from the entity’s own record plus retrieved neighbours, store it in ai\_chronicles, mark it unreviewed, and show an “AI-generated, not yet reviewed” badge until an editor approves it. The UI reads the cache; it never calls Gemini on a page view.

### 6.8 AI-assisted data entry

The extract function takes pasted text (or an article excerpt) and returns JSON matching the entity schema using Gemini structured output. The admin editor opens the result as a draft with every field editable and uncertain fields highlighted. A human always publishes.

### 6.9 Safety, quality and cost control

- Label all AI content. Offer thumbs up/down on each answer and store it.
- Per-user daily cap, plus a global daily circuit breaker that switches the chatbot to a polite “try again tomorrow” message before the free quota is exhausted.
- Log every question that returned no grounded result; this list is your data-entry backlog.
- Build a golden set of about 30 questions with expected entities (for example: who ruled Egypt in 1258, which powers overlapped with the Abbasids in 900) and run it after every prompt or schema change.

## 7. Admin and data entry

### 7.1 Screens

- **Entities list:** filter by type, region, status and year range; search by name.
- **Entity editor:** tabs for Basics, Regions, Rulers, Relations, Battles, Sources and Preview. Relations use a searchable picker so editors choose an existing entity instead of typing a name; a “create stub” option handles targets not yet in the archive.
- **Review queue:** pending suggestions and in-review drafts, with a diff against the current version, approve and reject buttons, and a note field.
- **Import:** CSV or JSON upload with a dry-run report before anything is written.
- **AI draft:** paste text, review the extracted draft.
- **Users:** admin-only role management.

### 7.2 Validation rules (shared zod schema)

- Start year not after end year; pinnacle inside lifespan; rulers inside lifespan.
- Warning (not error) on overlapping reigns.
- Slug unique; name required; summary at least a sentence.
- A published entity needs at least one region and, once your source table is populated, at least one source.
- Duplicate check: warn when a similar name already exists (use trigram similarity).

### 7.3 Workflow

Draft → In review → Published → Archived. Every transition writes a revisions snapshot. Contributors never touch entities directly; they create suggestions that an editor converts into a draft.

## 8. Security and privacy

- Rotate the current Gemini key now if the app was ever deployed with VITE\_GEMINI\_API\_KEY, and delete that variable.
- Public values (VITE\_SUPABASE\_URL, VITE\_SUPABASE\_ANON\_KEY) are safe only because RLS is enabled on every table. Verify with a test that an anonymous client cannot read drafts or write anything.
- Secrets (GEMINI\_API\_KEY, SUPABASE\_SERVICE\_ROLE\_KEY) live only as Edge Function secrets.
- Client-side route guards for /admin are cosmetic; the database policies are the real protection.
- Sanitize and length-limit chat input; never render model output as raw HTML.
- Store chat only for signed-in or anonymous-session users, show a short privacy note, and provide a delete-my-chats option.
- Check the current Gemini free-tier data terms to confirm how prompts may be used before sending anything sensitive.

## 9. Operations on a free tier

- **Keep-alive:** a GitHub Actions cron job every few days calls a lightweight read endpoint so the project does not pause.
- **Backups:** free plans lack automatic backups, so schedule a weekly database dump (supabase db dump) plus a JSON export of published data, stored in a private repository or as workflow artifacts.
- **Migrations:** all schema changes live as SQL files in supabase/migrations and are applied with the CLI; never edit the schema only in the dashboard.
- **Monitoring:** log function errors and upstream status codes in a small function\_logs table; review weekly.
- **Environments:** one local stack (Supabase CLI plus Docker) for development and one hosted project for production; a second free project can serve as staging.
- **Quota awareness:** record daily Gemini calls in ai\_usage and show them on an admin dashboard.

## 10. Implementation roadmap

Effort estimates assume roughly three focused hours per working day and are deliberately rough: about five to eight weeks in total.

### Phase 0: Preparation (about 1 day)

1. Create a working branch and a short CHANGELOG.
2. Rotate the exposed Gemini key; create a fresh one for server use only.
3. Install the Supabase CLI and Docker. Run supabase init in the repo root.
4. Create the hosted Supabase project; run supabase link with its project ref.
5. Add .env.example entries: VITE\_SUPABASE\_URL and VITE\_SUPABASE\_ANON\_KEY. Remove VITE\_GEMINI\_API\_KEY.
6. Decide on folders: supabase/migrations, supabase/functions, scripts/, src/lib/db, src/features/admin.

Done when: supabase start runs locally and the app still builds.

Pitfall: committing .env files; confirm .gitignore covers them.

### Phase 1: Database and data migration (2 to 3 days)

1. Write migration 001 with the enums, tables, constraints and indexes from Section 4.
2. Write migration 002 with RLS policies and the is\_editor() helper; enable RLS on every table.
3. Write the entities\_full view and the entity\_phase function (Section 4.4).
4. Write scripts/seed.ts, which reads HISTORICAL\_DATA and inserts in passes: regions and eras; entities (slug from id); entity\_regions; rulers; battles (merge nested keyBattles with the standalone battle list by name plus year); relations (match precededBy and supersededBy text to entities by name; unresolved names go into to\_label and are printed in a report).
5. Run the seed against local, review the unresolved report, and fix names or add stub entities.
6. Generate types with supabase gen types typescript and commit them.
7. Write SQL or Vitest checks comparing entity\_phase output with timeline.ts for a table of sample years.

Done when: counts in the database match counts in the old file, and an anonymous client can read published rows but not write.

Pitfall: treating the first seed as final. Expect two or three clean-up passes; keep the seed script re-runnable (upsert on slug).

### Phase 2: Frontend data layer (2 to 3 days)

1. Install @supabase/supabase-js, @tanstack/react-query and react-router-dom.
2. Create src/lib/supabase.ts (client) and src/lib/db/entities.ts (one function that fetches entities\_full).
3. Create a useEntities hook; map the response to your existing Entity types so components stay unchanged.
4. Replace imports of HISTORICAL\_DATA with the hook; add loading and error states.
5. Cache in memory and localStorage; bundle a build-time JSON snapshot as an offline fallback.
6. Add URL state for year, region and selected entity (for example ?year=1258&entity=mamluks).
7. Delete the data file only after the UI is verified against the database.

Done when: the app behaves identically but reads from Supabase, and works offline from the snapshot.

Pitfall: refetching on every year change; fetch once and filter in memory.

### Phase 3: Authentication and admin (4 to 5 days)

1. Enable email magic-link sign-in in Supabase Auth (add Google later if wanted).
2. Create the profiles table with a trigger that adds a row on sign-up (default role contributor).
3. Promote yourself to admin with one SQL statement in the dashboard.
4. Add a route guard and the /admin layout.
5. Build the Entities list, then the Entity editor (Basics first, then Regions, Rulers, Relations, Battles).
6. Implement the multi-table save as a Postgres rpc that also writes a revisions row.
7. Add the shared zod schema and the validation rules from Section 7.2.
8. Add draft, in-review and published transitions.

Done when: you can add a new empire end to end through the UI and see it on the public timeline after publishing, and an editor test account cannot manage users.

Pitfall: building every tab at once. Ship Basics plus Rulers first and iterate.

### Phase 4: Secure AI proxy and chatbot v1 (3 to 4 days)

1. Create the chat function (supabase functions new chat); set the secret with supabase secrets set GEMINI\_API\_KEY=your-key.
2. Implement auth check, the ai\_usage rate limiter, and the global circuit breaker.
3. Write the tool SQL functions (get\_entity, list\_active\_powers, get\_rulers, list\_battles, get\_relations) and their JSON declarations.
4. Implement the tool-calling loop with a three-round cap and a request timeout.
5. Stream with Gemini’s server-sent-events endpoint and forward chunks to the browser; read them in React with fetch and a ReadableStream.
6. Persist sessions and messages, including cited entity ids and the grounded flag.
7. Update useHistoricalQa to call the function, send session id and context, and render citations as clickable chips that jump the timeline to that entity.
8. Build the golden question set and a script that runs it and prints pass or fail.

Done when: structured questions return exact answers with citations, and a question outside the archive produces an honest “not covered yet”.

Pitfall: letting the model answer from memory when a tool returns nothing; the system prompt and a post-check on the grounded flag prevent this.

### Phase 5: Retrieval (RAG) (3 to 4 days)

1. Test the embedding endpoint on the free tier with a handful of texts before building anything else.
2. Write the chunking script and the embed function; backfill all published entities.
3. Write match\_chunks (vector plus full-text, merged by reciprocal rank fusion).
4. Add the search\_archive tool to the chat function.
5. Re-embed on publish via a database webhook or an explicit call from the admin save.
6. Extend the golden set with descriptive questions and tune chunk size and the number of results returned.
7. Switch chronicles to the cache-first flow and add the review badge.

Done when: descriptive questions cite the right entries and the golden set passes consistently.

Pitfall: embedding quota errors. If the free embedding tier fails, switch to a small open model inside an Edge Function and rebuild the vectors (the dimension must match the column).

### Phase 6: Workflow, contributors and extras (4 to 6 days)

1. Contributor suggestion form and the review queue with diff view.
2. Bulk import with dry-run, plus JSON and CSV export.
3. AI-assisted extraction (extract function and the AI draft screen).
4. Source management and a sources panel on entity pages.
5. Revision history viewer with restore.
6. Admin analytics: daily AI usage, ungrounded questions, feedback ratings.
7. Pick extras in this order of value for effort: search and filters, compare mode, quizzes generated from the archive, Urdu and Arabic interface with right-to-left layout, map view (Leaflet and OpenStreetMap, which needs coordinates or simple regions per entity), relationship graph.

Done when: a non-technical editor can add and publish an entity without help, and unanswered questions are visible in the dashboard.

### Phase 7: Hardening and launch (2 to 3 days)

1. Write RLS tests with three accounts (anonymous, contributor, editor) and run them in CI.
2. Add Playwright smoke tests: load timeline, open entity, ask a chat question, sign in, edit an entity.
3. Add GitHub Actions: build and test on pull request, keep-alive cron, weekly backup.
4. Review accessibility (keyboard navigation for the timeline slider and modals) and mobile layout.
5. Add privacy note, AI disclaimer and a feedback link.
6. Deploy the frontend, point production env vars at the hosted project, run migrations, seed, and smoke-test.
7. Re-check every free-tier limit and record the numbers in the README.

Done when: a fresh clone can be set up from the README in under an hour, and a failed Gemini call degrades to a friendly message.

## 11. Testing strategy

| Level | What | Tool |
| --- | --- | --- |
| Unit | timeline and phase logic, zod schemas, chunking | Vitest |
| Database | RLS policies, constraints, entity\_phase, match\_chunks | SQL tests or scripted checks against local Supabase |
| AI quality | Golden question set with expected entities and a grounded check | Custom script, run in CI on demand |
| End to end | Core user and editor journeys | Playwright |
| Manual | Neutrality and accuracy review of AI answers on sensitive topics | You and a knowledgeable reviewer |

## 12. Risks and mitigations

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Free-tier limits change or are exceeded | Medium | Cache AI output, caps and circuit breaker, provider-agnostic function, re-verify limits quarterly |
| Supabase project pauses | Medium | Keep-alive cron; static JSON snapshot keeps the public site working regardless |
| Embedding free tier unreliable | Medium | Test first; open-model fallback |
| Inaccurate or biased AI answers | Medium | Grounding, citations, disputed-account wording, review badge, golden set, feedback loop |
| Data entry mistakes | Medium | Validation, review workflow, revisions with restore |
| Scope creep | High | Ship phase by phase; extras only after Phase 5 is stable |
| Single point of failure (you) | Medium | Migrations in Git, backups, README |

## 13. Suggested repository layout

```
supabase/
  migrations/            # 001_schema.sql, 002_rls.sql, ...
  functions/
    chat/ chronicle/ extract/ embed/
    _shared/             # auth, rate limit, gemini client, zod schemas
  seed.sql
scripts/
  seed.ts  chunk.ts  eval-golden.ts
src/
  lib/ supabase.ts  db/  timeline.ts
  features/ admin/  chat/  timeline/
  hooks/    useEntities.ts  useChat.ts ...
  types/    database.ts (generated)  history.ts
```

## 14. Environment variables

| Name | Where | Public? |
| --- | --- | --- |
| VITE\_SUPABASE\_URL | Frontend | Yes |
| VITE\_SUPABASE\_ANON\_KEY | Frontend | Yes (protected by RLS) |
| GEMINI\_API\_KEY | Edge Function secret | No |
| SUPABASE\_SERVICE\_ROLE\_KEY | Edge Function secret | No, never in the browser |
| GEMINI\_MODEL | Edge Function secret | No; lets you change models without a deploy |

## 15. Glossary

- **RLS (Row Level Security):** database rules that decide which rows each user may read or write.
- **Edge Function:** a small server-side function that runs close to the user and holds secrets.
- **pgvector:** a Postgres extension for storing and searching embeddings.
- **Hybrid search:** combining vector similarity with keyword (full-text) search.
- **Function calling:** letting the model request a predefined tool and receive its result.
- **Golden set:** a fixed list of questions with known good answers used to catch regressions.
- **Circuit breaker:** a limit that stops a feature before a quota is exhausted.

## 16. Next step

Start with Phase 0 and Phase 1. When you have the schema running locally, bring me the migration and the seed report, and we can review it together before building the admin and chat layers.
