# Phase 1 Supabase verification

These commands verify the hosted schema and seeded timeline without using a
service-role or secret key. Keep `.env.test` local and use only the publishable
key for the read-only verification suite.

## One-time setup

```powershell
Copy-Item .env.test.example .env.test
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.test` from
the hosted Supabase project's API settings. Do not put a secret key in this
file. `.env.test` is git-ignored.

Install dependencies if needed:

```powershell
npm install
```

The Supabase CLI must be installed and linked to the intended hosted project.
Type generation reads the linked schema; it does not apply migrations.

Check hosted migration history before running the phase-function assertions:

```powershell
npx supabase migration list --remote
```

Expected: every migration needed by the checks has a remote timestamp. At the
time this guide was prepared, `20261215124200_views_functions.sql` was still
pending remotely. The generated hosted types therefore do not yet include
`entities_full`, `entity_phase`, or `list_active_powers`. Do not treat Stage 5
as fully verified until that migration is applied through the approved
migration workflow and type generation includes those objects. This guide
does not push that migration.

## Verification commands

### 1. Generate database types

```powershell
npm run gen:types
```

Expected: the CLI reports successful TypeScript type generation and writes
`src/types/database.ts`. The generated file should include the public tables,
enums, and functions, including `entities`, `entity_relations`, `reigns`,
`battles`, `entity_battles`, and `entity_phase`.

If Stage 3 is still pending remotely, the type file accurately reflects that
and will omit the Stage 3 view/functions until they are applied.

### 2. Build and type-check the app

```powershell
npm run build
```

Expected: TypeScript and Vite complete successfully and emit the production
bundle in `dist/`.

### 3. Run hosted, read-only seed verification

```powershell
npm run test:seed
```

Expected: Vitest reports all checks passing. The suite reads counts and rows
with the publishable key, validates entity date ordering and relation
endpoints, and compares `entity_phase` with `getEmpireLifecycle` at start,
peak-start, peak-end, and end boundaries for six powers. It also sends
anonymous insert/update/delete probes that the database must reject; no
successful write is expected.

If the hosted project URL or publishable key is missing, the test suite stops
with a `.env.test` configuration error. If hosted counts differ from the
source-derived counts or any phase boundary differs, the corresponding Vitest
assertion fails.

### 4. Optional seed dry run

```powershell
npm run seed -- --dry-run
```

Expected: a plan and report are printed, with zero database requests or writes.
This command uses `.env.seed` only for configuration/blocker checks; it does
not perform a real seed.
