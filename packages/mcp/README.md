# @lume/mcp

The MCP server (`lume`) that turns the learner's own agent (ChatGPT, Claude, …) into their tutor. It
exposes Portuguese tools and writes to Lume either through the `agent_*` Postgres RPCs (cloud) or to a
question-pack file the learner imports in the app (local).

Two transports, same tools:

- **Remote** (`src/remote.ts`): `createRemoteHandler(config)` turns a Web `Request` into a `Response`
  (stateless Streamable HTTP, JSON responses, OAuth 2.1 per the MCP authorization spec). It runs as the
  Supabase Edge Function `supabase/functions/mcp`, which imports a committed bundle built with
  `npm run build:edge -w @lume/mcp` (a test fails while the bundle is stale). An OAuth access token (the
  learner's Supabase JWT) runs the RPCs as that learner with `token => null`; a `lume_…` agent key goes
  through the anon key as before.
- **stdio** (`src/index.ts`), for the server on the learner's computer:

```sh
npm run build -w @lume/mcp      # → packages/mcp/dist/index.js (one self-contained file)
claude mcp add lume -- node /path/to/lume/packages/mcp/dist/index.js
```

## Configuration (environment)

| Variable | Meaning |
| --- | --- |
| `LUME_TOKEN` | The learner's agent key (Agente tab). Present → cloud mode. |
| `LUME_SUPABASE_URL`, `LUME_SUPABASE_ANON_KEY` | Project URL and public anon key. Baked in at build time when set in the build environment. |
| `LUME_PACK_FILE` | Local mode only. Default `~/lume/perguntas.lume-pack.json`; journal and profile go to `perguntas.lume-agente.json` next to it. |

Without `LUME_TOKEN` the server runs in local mode. Review results stay in the app there, so
`ler_contexto` shows no colours or mistakes and says so.

## Tools

| Tool | Does |
| --- | --- |
| `como_ensinar` | Returns `docs/teaching-instructions.md` (also sent as the server `instructions`). |
| `ler_contexto` | Profile, concepts with colour/box/next review, last mistakes with the wrong option chosen, journal, the study path ("Caminho": steps ready and not done against 3 concepts ahead, what to prepare next, incomplete lesson/exercise pairs), concepts to reinforce ("Reforço": repeated or latest errors, the wrong options chosen, whether the lesson predates the error), exercises per concept (solved / in progress / not started), limits. |
| `listar_conceitos` / `listar_perguntas` | The map (catalog + personal) and a concept's active questions. |
| `criar_perguntas` | 1–20 questions, all or nothing. |
| `criar_exercicio` | 1–10 JavaScript coding exercises (prompt, starter code, 1–20 tests, up to 3 hints; no solution field), all or nothing. |
| `criar_licao` | The base lesson of one concept (`conceptId`, `title`, `body` of 200–6000 characters with light markup, `motivo` `caminho` or `reforco`); replaces the concept's previous lesson. |
| `listar_licoes` | Active lessons (of a concept or all) with reason, date and whether the learner read them; the text only for one concept. |
| `listar_exercicios` | Active exercises (of a concept or all) with the learner's progress: solved / in progress / not started, last pass ratio, latest code. |
| `aposentar_pergunta`, `aposentar_licao`, `aposentar_exercicio`, `criar_conceito`, `anotar_no_diario`, `atualizar_perfil` | The rest of what the agent may change. |

Every input is checked with the `@lume/core` zod schemas before anything leaves the machine, and
every failure (including database limits) comes back as Portuguese text that says what to do.

## Code

- `src/backend.ts`: the `Backend` interface; `SupabaseBackend` (RPCs) and `FileBackend` (pack file).
- `src/tools.ts`: tool definitions and validation; `src/format.ts`: what the agent reads.
- `src/errors.ts`: database messages → Portuguese with a next step.
- `src/remote.ts`: the remote handler (discovery metadata, 401 challenges, per-request server).
- `scripts/build.ts`: esbuild bundles with the teaching text inlined (`dist/index.js` for stdio,
  `--edge` for the Edge Function).

Tests: handlers against a fake backend, `FileBackend` in a temp dir, RPC request shapes against a
mocked client, the tools wired to the real SQL running in PGlite, a stdio smoke test of the
built file, the remote handler end to end (an MCP client over a fake fetch, PostgREST simulated on PGlite
as the signed-in learner or as anon), and the Edge bundle freshness check.
