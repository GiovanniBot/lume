# Database (Supabase / Postgres)

`migrations/` holds the whole backend: there is no server of our own.

| migration | what it does |
|---|---|
| `…01_schema.sql` | tables, CHECK constraints (text lengths, option rules), indexes |
| `…02_limits.sql` | triggers for every count, rate and retention limit; streak days from answers |
| `…03_access.sql` | grants (column-level) and row level security: each learner sees only their rows |
| `…04_agent_rpc.sql` | agent tokens (sha256-hashed) and the `agent_*` RPCs the MCP server calls |
| `…05_signup.sql` | a profile for every new account |
| `…06_seed_concepts.sql` | **generated** global concept catalog, frozen as it shipped |
| `20261206000001_exercises.sql` | coding exercises, their limits and RPCs |
| `20261206000002_realtime.sql` | Realtime publication of questions and exercises |
| `20261206000003_explanation_limit.sql` | room for longer explanations (2000 chars) |
| `20261207000001_devops_track.sql` | the `devops` track in the track checks and the RPCs that order by track |
| `20261207000002_seed_concepts.sql` | **generated** global concept catalog, frozen as it shipped |
| `20261207000003_lessons.sql` | lessons (one active per concept), their limits and RPCs, the path and reinforcement in the context, Realtime |
| `20261207000004_notes.sql` | notes ("anotações") the learner keeps from a lesson, their limits and RPCs |
| `20261207000005_seed_concepts.sql` | **generated** global concept catalog (current): the roadmap.sh front-end and back-end topics |
| `20261213000001_dont_know.sql` | "Não sei" answers (`dont_know`) and how the agent context tells them from a wrong pick |

The limits mirror `packages/core/src/limits.ts`. The catalog's single source is
`packages/core/src/catalog/tracks/*.json`; after editing it, run:

```sh
npm run generate:seed -w @lume/db
```

It rewrites the seed migration `SEED_PATH` points to (`scripts/seed-sql.ts`), and a test fails while that file and
the catalog drift apart. Applied migrations never change: a seed that already shipped stays frozen, so a catalog
change that has to reach production goes into a **new** seed migration. Point `SEED_PATH` at the new file, dated
after any migration it depends on (a new track needs its checks widened first), and generate. Every seed upserts
the whole catalog, so it updates the rows the older seeds created.

## Tests

`npm test -w @lume/db` runs every migration in [PGlite](https://pglite.dev) (Postgres compiled to
WebAssembly) on top of `tests/supabase-shim.sql`, a small stand-in for what Supabase provides:
the `anon` / `authenticated` roles, `auth.users`, `auth.uid()` reading the JWT claims, the
`extensions` schema with pgcrypto, and Supabase's default grants on `public`. Requests run
as PostgREST runs them: in a transaction, `set local role`, claims in `request.jwt.claims`.

What PGlite can't prove, and needs a check against a real Supabase project:

- the real Auth service inserting into `auth.users` (the signup trigger is tested with plain inserts);
- PostgREST/supabase-js calling the RPCs with named JSON arguments;
- the Postgres version: PGlite runs a newer major version than Supabase, so syntax that only
  exists in newer versions would pass here and fail there (none is used on purpose).
