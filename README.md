# Lume

A study app for people learning to program (JavaScript and TypeScript first).
Each learner's own AI agent (Claude, through an MCP server) writes review questions **for them**;
the learner then reviews a few concepts a day on the phone, with spaced repetition. The daily
review needs no AI and works offline. The UI is in Brazilian Portuguese.

The full product spec is in [`docs/SPEC.md`](docs/SPEC.md).

## Repository

```
apps/web        React 19 + TypeScript + Vite: the app (local mode or Supabase)
packages/core   Pure TypeScript: types, limits, zod schemas, spaced repetition, streak, concept catalog
packages/mcp    MCP server for Claude (placeholder for now)
supabase/       Postgres migrations (schema, RLS, limits, agent RPCs) and their PGlite tests
```

## Running it

Requires Node 24+.

```sh
npm install
npm run dev        # http://localhost:5180
```

Without Supabase settings the app runs in **local mode**: no account, data stays in the browser
(IndexedDB). To use Supabase, copy `apps/web/.env.example` to `apps/web/.env.local` and fill in
the project URL and anon key, then apply `supabase/migrations`.

## Checks

```sh
npm run typecheck
npm run lint
npm test           # core unit tests, database tests in PGlite, web data-layer tests
npm run build
```

The database tests run every migration in [PGlite](https://pglite.dev) (Postgres in WebAssembly),
so row level security and all limits are tested without Docker or a cloud project. See
[`supabase/README.md`](supabase/README.md) for what that does and does not cover.
