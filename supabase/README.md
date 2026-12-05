# Database (Supabase / Postgres)

`migrations/` holds the whole backend: there is no server of our own.

| migration | what it does |
|---|---|
| `…01_schema.sql` | tables, CHECK constraints (text lengths, option rules), indexes |
| `…02_limits.sql` | triggers for every count, rate and retention limit; streak days from answers |
| `…03_access.sql` | grants (column-level) and row level security: each learner sees only their rows |
| `…04_agent_rpc.sql` | agent tokens (sha256-hashed) and the `agent_*` RPCs the MCP server calls |
| `…05_signup.sql` | a profile for every new account |
| `…06_seed_concepts.sql` | **generated** global concept catalog |

The limits mirror `packages/core/src/limits.ts`. The catalog's single source is
`packages/core/src/catalog/concepts.json`; after editing it, run:

```sh
npm run generate:seed -w @lume/db
```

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
