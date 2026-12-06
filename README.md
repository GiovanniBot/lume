# Lume

A study app for people learning to program, JavaScript and TypeScript first.

The learner's **own AI agent** (ChatGPT, Claude or another, through an MCP server) is the tutor: it teaches in
conversation and writes multiple-choice review questions **for that person**, built from the
confusions they actually showed. Lume keeps those questions and runs a few minutes of spaced
repetition a day on the phone. The daily review needs no AI, works offline and installs as a PWA.
Lume itself never calls an AI API and never sees the conversations. The UI is in Brazilian
Portuguese.

The product spec is [`docs/SPEC.md`](docs/SPEC.md); who Lume is for and its principles are in
[`PRODUCT.md`](PRODUCT.md); the design system is [`docs/DESIGN.md`](docs/DESIGN.md); how the agent should
teach is [`docs/teaching-instructions.md`](docs/teaching-instructions.md).

## Screenshots

_Coming soon: Hoje, the review, the end of a session, Mapa with the concept sheet, Agente._

## Architecture

```mermaid
flowchart LR
  Agent["ChatGPT / Claude<br/>(the learner's own agent)"] -- "HTTPS + OAuth" --> Edge["supabase/functions/mcp<br/>remote MCP server"]
  subgraph PC ["Learner's computer (advanced / local mode)"]
    Claude["Claude"] -- stdio --> MCP["packages/mcp<br/>lume MCP server"]
  end
  subgraph Device ["Phone or browser"]
    Web["apps/web<br/>React PWA"] --> IDB[("IndexedDB<br/>local mode")]
  end
  subgraph Cloud ["Supabase"]
    RPC["agent_* RPCs<br/>(JWT or token → learner)"] --> PG[("Postgres<br/>RLS + limit triggers")]
    Auth["Auth<br/>+ OAuth 2.1 server"]
  end
  Edge -- "learner JWT (or agent key)" --> RPC
  Agent -. "sign in + consent<br/>/oauth/consentir" .-> Auth
  MCP -- "anon key + agent token" --> RPC
  MCP -. "local mode: pack file" .-> Pack["perguntas.lume-pack.json"]
  Pack -. "Importar pacote" .-> Web
  Web -- "learner JWT" --> PG
  Web --> Auth
  Core["packages/core<br/>types · zod schemas · limits · SRS"] -.-> Web
  Core -.-> MCP
```

| Folder | What it is |
| --- | --- |
| `apps/web` | React 19 + TypeScript + Vite. Hoje, daily review, Mapa, Agente, Perfil. Offline app shell and reminders via a service worker. |
| `packages/core` | Pure TypeScript shared by app and server: types, limits, zod schemas, Leitner boxes, review flow, streak, the concept catalog. |
| `packages/mcp` | The `lume` MCP server: Portuguese tools for the agent. The same tools run over stdio (`dist/index.js`) and remotely (`src/remote.ts`, bundled for the Edge Function). |
| `supabase/` | The whole backend: SQL migrations (schema, row level security, limits, agent RPCs) and the `mcp` Edge Function. |

There is no server of our own: the browser talks to Postgres under row level security, and the
agent goes through `SECURITY DEFINER` functions that resolve the caller to one learner, either
from the learner's own JWT (OAuth) or from a personal agent key. The remote MCP server is a
stateless Supabase Edge Function.

## Running it

Requires Node 24+.

```sh
npm install
npm run dev        # http://localhost:5180
```

### Local mode vs cloud mode

The hosted Lume always runs in cloud mode and **requires an account**. Local mode exists only
for self-hosting: a developer who clones this repository and runs it without Supabase.

- **Local mode** (no configuration, self-hosting only): no account, everything stays in the browser
  (IndexedDB). The agent uses the local MCP server, writes questions to a pack file on the computer
  and the learner imports it in Agente → Importar pacote; the Agente tab builds the exact
  command. "Carregar perguntas de exemplo" fills the app with a sample pack.
- **Cloud mode**: copy `apps/web/.env.example` to `apps/web/.env.local` with the Supabase URL
  and anon key. Accounts (e-mail or Google), sync between devices, and the agent writes straight
  into the learner's review. Setup, step by step (in Portuguese):
  [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md).

## Connecting the agent

In cloud mode the agent connects **by address**, like any remote MCP connector:

```
https://<project-ref>.supabase.co/functions/v1/mcp
```

The Agente tab shows that address with the steps for ChatGPT, Claude and Claude Code
(`claude mcp add --transport http lume <address>`, then `/mcp` to sign in). The agent signs the
learner in through Supabase's OAuth 2.1 server and the consent screen at `/oauth/consentir`;
the server then runs every tool as that learner. Agents without OAuth send a personal agent key
instead (`Authorization: Bearer lume_…`, created in Agente → "Seu agente não aceita entrar com conta?"). Deploying the function and
turning on the OAuth server: [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md).

The handler lives in `packages/mcp/src/remote.ts` and reaches Deno as a committed bundle,
`supabase/functions/mcp/lume-mcp.js`; after changing anything under `packages/mcp/src`, run
`npm run build:edge -w @lume/mcp` (a test fails while the bundle is stale).

### Advanced: the server on the learner's computer

```sh
npm run build -w @lume/mcp           # → packages/mcp/dist/index.js
```

In local mode the Agente tab builds this command; in cloud mode the app no longer shows it, so
write it by hand with an agent key (created in the Agente tab, shown once, stored only as a
SHA-256 hash, revocable):

```sh
claude mcp add --transport stdio --scope user \
  --env LUME_TOKEN=lume_… --env LUME_SUPABASE_URL=https://….supabase.co --env LUME_SUPABASE_ANON_KEY=… \
  lume -- node /path/to/lume/packages/mcp/dist/index.js
```

Without `LUME_TOKEN` the server runs in local mode on `~/lume/perguntas.lume-pack.json`.
Tools: `como_ensinar`, `ler_contexto`, `listar_conceitos`, `listar_perguntas`, `criar_perguntas`,
`aposentar_pergunta`, `listar_exercicios`, `criar_exercicio`, `aposentar_exercicio`, `criar_conceito`,
`anotar_no_diario`, `atualizar_perfil`. See
[`packages/mcp/README.md`](packages/mcp/README.md).

## How the limits protect the database

An agent can misbehave, and the anon key is public, so every limit lives **in Postgres**, where
no client can skip it:

- CHECK constraints on every text length and on the option rules (4–12 distinct wrong answers);
- triggers for counts and rates: 20 active questions per concept, 600 per learner, 40 created
  per hour, 50 personal concepts, 40 journal entries a day, 5 active agent keys;
- retention: the oldest answers, retired questions and journal entries are pruned past a cap;
- a per-learner advisory lock, so parallel requests can't race past a limit.

The same numbers live in `packages/core/src/limits.ts`; tests on both sides import them, so the
two can't drift. The app and the MCP server validate with the same zod schemas first, to give
clear messages before anything reaches the database.

## Testing

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

- `packages/core`: unit tests for spaced repetition, sessions, sampling, streaks, schemas.
- `supabase`: every migration runs in [PGlite](https://pglite.dev) (Postgres in WebAssembly):
  RLS, limits and the agent RPCs, without Docker or a cloud project.
- `packages/mcp`: tool handlers on a fake backend, the pack-file backend in a temp folder, RPC
  request shapes, the tools wired to the real SQL in PGlite, a smoke test of the built
  server over stdio, the remote handler (discovery, 401s, MCP over HTTP as a signed-in learner
  and with an agent key, PostgREST simulated on PGlite) and a check that the Edge Function
  bundle is fresh.
- `apps/web`: data layer (local store, import, rows), the sample pack (every snippet runs in
  Node and must print the stated answer), reminders and screen logic.

## Hosted app

The hosted Lume lives at <https://lume-estudo.web.app> (Firebase Hosting, site `lume-estudo`, see `firebase.json`).
Build with the Supabase variables in `apps/web/.env.local` and publish with `npm run deploy:web`.
The privacy policy and terms are static pages in `apps/web/public/privacidade/` and `apps/web/public/termos/`.
In Supabase, the Site URL (and so the OAuth consent page) is `https://lume-estudo.web.app`.
