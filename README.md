![Lume — Aprenda programação, uma fagulha por vez.](./assets/lume-banner.svg)

# Lume

A study app for people learning to program, JavaScript and TypeScript first.

The learner's **own AI agent** (ChatGPT, Claude or another, through an MCP server) is the tutor: it teaches in
conversation and writes multiple-choice review questions **for that person**, built from the
confusions they actually showed. Lume keeps those questions and runs a few minutes of spaced
repetition a day on the phone. The daily review needs no AI, works offline and installs as a PWA.
Lume's servers never call an AI API and never see the conversations (the only AI call is the optional exercise
tutor, made from the learner's browser with the learner's own key). The UI is in Brazilian
Portuguese.

The product spec is [`docs/SPEC.md`](docs/SPEC.md); who Lume is for and its principles are in
[`PRODUCT.md`](PRODUCT.md); the design system is [`docs/DESIGN.md`](docs/DESIGN.md); how the agent should
teach is [`docs/teaching-instructions.md`](docs/teaching-instructions.md).

## Screenshots

Live at **https://lume-estudo.web.app**. _Screenshots coming soon._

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
| `apps/web` | React 19 + TypeScript + Vite. Hoje, daily review, Mapa, Código, Trilhas, Perfil (with Configurações and the agent setup). Offline app shell and reminders via a service worker. |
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

### With Docker

No Node needed, only Docker with Compose:

```sh
docker compose up --build    # http://localhost:5180
```

It builds the web app and serves it with nginx, in local mode (no account, data stays in your browser).
For cloud mode, create a `.env` file at the repository root with `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` before building. Stop it with `docker compose down`. The files are
[`docker-compose.yml`](docker-compose.yml), [`Dockerfile`](Dockerfile) and [`docker/nginx.conf`](docker/nginx.conf).

### Local mode vs cloud mode

The hosted Lume always runs in cloud mode and **requires an account**. Local mode exists only
for self-hosting: a developer who clones this repository and runs it without Supabase.

- **Local mode** (no configuration, self-hosting only): no account, everything stays in the browser
  (IndexedDB). The agent uses the local MCP server, writes questions to a pack file on the computer
  and the learner imports it in Configurações › Seu agente → Importar pacote; that screen builds the exact
  command. "Carregar perguntas de exemplo" fills the app with a sample pack.
- **Cloud mode**: copy `apps/web/.env.example` to `apps/web/.env.local` with the Supabase URL
  and anon key. Accounts (e-mail or Google), sync between devices, and the agent writes straight
  into the learner's review. Setup, step by step (in Portuguese):
  [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md).

What works in each mode:

| | Local mode | Cloud mode |
|---|---|---|
| Account and sync between devices | No: one browser, data in its IndexedDB | Yes |
| Agent reads progress, journal and exercise code live | **No.** The agent cannot see the browser: no review results, mistakes or colours, no saved exercise code, no test runs. It only sees its own pack file and the notes it wrote itself (profile, interests, journal, in a file next to the pack) | Yes (`ler_contexto`, `listar_exercicios`) |
| Agent writes questions and exercises into the app | Through a pack file the learner imports (Configurações › Seu agente → Importar pacote) | Straight into the app |
| Exercises and tests in the editor | Yes (exercises come in the pack) | Yes |
| "Pedir ajuda ao agente" on an exercise | Copies a text with the exercise, the code and the last run (failing tests), to paste in the agent | The agent finds the exercise and reads the saved code and last run itself |
| Tutor chat with your own AI key | Yes (key and chats stay in the browser) | Yes (key and chats stay in the browser) |
| Reminders | Yes, on this device only (notification when the app is open, or Chromium's periodic background sync) | Same: on this device only; no server push |

### Full experience on your own computer

To get everything cloud mode has (the agent seeing progress and exercise code included) without a hosted
project, run Supabase on your computer. **Written from `supabase/config.toml` and the CLI's defaults, not
tested here** (it needs Docker).

1. With Docker running, at the repository root: `npx supabase start`. It creates the local stack and applies
   every migration in `supabase/migrations`. `npx supabase status` prints the API URL
   (`http://127.0.0.1:54321`) and the anon (publishable) key.
2. Tell local Auth where the app is. `supabase/config.toml` does not set `site_url`, so the CLI default
   (`http://127.0.0.1:3000`) applies and sign-in links and the consent screen would point there. Add, for local
   use only (do not `supabase config push` it to a hosted project):

   ```toml
   [auth]
   site_url = "http://localhost:5180"
   additional_redirect_urls = ["http://localhost:5180/**"]
   ```

   then `npx supabase stop && npx supabase start`. E-mail sign-up works without a real mail server: the local
   stack does not ask for confirmation by default, and any e-mail it sends shows up in Mailpit
   (`http://127.0.0.1:54324`). **"Entrar com Google" does not work locally** unless you create your own Google
   OAuth client and add `[auth.external.google]` with its id and secret.
3. Point the app at it: `apps/web/.env.local` with `VITE_SUPABASE_URL=http://127.0.0.1:54321` and
   `VITE_SUPABASE_ANON_KEY=<the key from supabase status>`, then `npm run dev` and create an account.
4. Serve the MCP server: `npx supabase functions serve mcp --no-verify-jwt`. Its address is
   `http://127.0.0.1:54321/functions/v1/mcp`. Only agents running on your computer can reach it (Claude Code,
   for one); ChatGPT and claude.ai connect from their own servers and would need a public tunnel.
5. Connect the agent. The simplest way locally is an agent key: in the app, Configurações › Seu agente → "Seu agente não aceita
   entrar com conta?" → create a key, then
   `claude mcp add --transport http lume http://127.0.0.1:54321/functions/v1/mcp --header "Authorization: Bearer lume_…"`.
   Signing in by OAuth instead needs more, all from the hosted setup: dynamic client registration on
   (`allow_dynamic_registration = true` under `[auth.oauth_server]`, which is already enabled with the
   `/oauth/consentir` path), asymmetric JWT signing keys (`npx supabase gen signing-key` and `signing_keys_path`
   under `[auth]`), and, because inside Docker the function sees `SUPABASE_URL` as an internal address,
   `MCP_RESOURCE_URL=http://127.0.0.1:54321/functions/v1/mcp` and `MCP_AUTH_ISSUER=http://127.0.0.1:54321/auth/v1`
   passed with `functions serve --env-file`.

Everything then works as in the hosted app, including the agent seeing the exercise code. The hosted
project's dashboard steps are in [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md).

## Connecting the agent

In cloud mode the agent connects **by address**, like any remote MCP connector:

```
https://<project-ref>.supabase.co/functions/v1/mcp
```

The agent screen (Configurações › Seu agente, `/configuracoes/agente`) shows that address with the steps for ChatGPT, Claude and Claude Code
(`claude mcp add --transport http lume <address>`, then `/mcp` to sign in). The agent signs the
learner in through Supabase's OAuth 2.1 server and the consent screen at `/oauth/consentir`;
the server then runs every tool as that learner. Agents without OAuth send a personal agent key
instead (`Authorization: Bearer lume_…`, created in Configurações › Seu agente → "Seu agente não aceita entrar com conta?"). Deploying the function and
turning on the OAuth server: [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md).

The handler lives in `packages/mcp/src/remote.ts` and reaches Deno as a committed bundle,
`supabase/functions/mcp/lume-mcp.js`; after changing anything under `packages/mcp/src`, run
`npm run build:edge -w @lume/mcp` (a test fails while the bundle is stale).

### Advanced: the server on the learner's computer

```sh
npm run build -w @lume/mcp           # → packages/mcp/dist/index.js
```

In local mode the agent screen builds this command; in cloud mode the app no longer shows it, so
write it by hand with an agent key (created in Configurações › Seu agente, shown once, stored only as a
SHA-256 hash, revocable):

```sh
claude mcp add --transport stdio --scope user \
  --env LUME_TOKEN=lume_… --env LUME_SUPABASE_URL=https://….supabase.co --env LUME_SUPABASE_ANON_KEY=… \
  lume -- node /path/to/lume/packages/mcp/dist/index.js
```

Without `LUME_TOKEN` the server runs in local mode on `~/lume/perguntas.lume-pack.json`.
Tools: `como_ensinar`, `ler_contexto`, `listar_conceitos`, `listar_perguntas`, `criar_perguntas`,
`aposentar_pergunta`, `listar_licoes`, `criar_licao`, `aposentar_licao`, `listar_exercicios`, `criar_exercicio`,
`aposentar_exercicio`, `criar_conceito`,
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

## Credits

- Visual identity, the Lume mascot and its 18 states: the Lume Design System v1.1 (`apps/web/src/styles/lume/`,
  `apps/web/public/lume/`). The README banner's lettering is drawn as outlines from Fredoka, so it shows the same
  everywhere.
- Fonts, bundled with the app through [Fontsource](https://fontsource.org):
  [Fredoka](https://fonts.google.com/specimen/Fredoka), [Nunito Sans](https://fonts.google.com/specimen/Nunito+Sans)
  and [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono), all under the
  [SIL Open Font License 1.1](https://openfontlicense.org). The licence text ships with each package
  (`node_modules/@fontsource/*/LICENSE`).
- Technology logos on the modules (HTML5, CSS3, JavaScript, TypeScript, React, Git, Node.js, Docker, Vitest): path data
  from [Simple Icons](https://simpleicons.org), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
  (`apps/web/src/lib/trackLogos.ts`). The names and logos are trademarks of their owners, used only to identify each
  technology.
- Diagrams in a base: drawn by [Mermaid](https://mermaid.js.org), under the
  [MIT License](https://github.com/mermaid-js/mermaid/blob/develop/LICENSE), loaded only when a base has a diagram.

## License

[MIT](LICENSE) for the code. The fonts keep their own licence (OFL 1.1, see Credits).
