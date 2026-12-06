# @lume/mcp

The MCP server (`lume`) that turns the learner's own Claude into their tutor. It speaks stdio,
exposes Portuguese tools, and writes to Lume either through the `agent_*` Postgres RPCs (cloud)
or to a question-pack file the learner imports in the app (local).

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
| `ler_contexto` | Profile, concepts with colour/box/next review, last mistakes with the wrong option chosen, journal, limits. |
| `listar_conceitos` / `listar_perguntas` | The map (catalog + personal) and a concept's active questions. |
| `criar_perguntas` | 1–20 questions, all or nothing. |
| `aposentar_pergunta`, `criar_conceito`, `anotar_no_diario`, `atualizar_perfil` | The rest of what the agent may change. |

Every input is checked with the `@lume/core` zod schemas before anything leaves the machine, and
every failure (including database limits) comes back as Portuguese text that says what to do.

## Code

- `src/backend.ts`: the `Backend` interface; `SupabaseBackend` (RPCs) and `FileBackend` (pack file).
- `src/tools.ts`: tool definitions and validation; `src/format.ts`: what the agent reads.
- `src/errors.ts`: database messages → Portuguese with a next step.
- `scripts/build.ts`: esbuild bundle with the teaching text inlined.

Tests: handlers against a fake backend, `FileBackend` in a temp dir, RPC request shapes against a
mocked client, the tools wired to the real SQL running in PGlite, and a stdio smoke test of the
built file.
