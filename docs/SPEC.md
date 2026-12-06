# Lume — product spec (v1)

Lume is a study app for people learning to program (JavaScript / TypeScript first).
Every learner gets questions written **for them** by their own AI agent (ChatGPT, Claude or another, through an MCP server),
and reviews them daily with spaced repetition on the phone. The daily review needs no AI and works offline.

UI language: **Brazilian Portuguese**. Code, identifiers, commits and docs: **English**.

## Principles

1. **The AI is the learner's, not ours.** The agent runs on the learner's own ChatGPT, Claude or other agent. Lume never calls an AI API.
2. **Questions are created ahead of time**, stored per learner, and reviewed without AI.
3. **No memorising positions:** each question has 1 correct answer and up to 12 wrong ones; a review shows 5 options
   (the correct one + 4 wrong ones picked at random), shuffled.
4. **Several questions per concept**; the day's review picks concepts by spaced repetition, then a question per
   concept at random, preferring one not seen last time.
5. **Minimal personal data.** Lume stores only what serves studying (interests, analogies that worked, the learner's
   own words about a concept). Never sensitive data. No connection to the learner's code or projects.
6. **Abuse-proof by default.** All limits live in the database (constraints + triggers), so no client or agent can
   exceed them. The project runs on Supabase free plan, in its own organisation.

## Architecture

```
apps/web        React 19 + TypeScript + Vite, installable PWA (vite-plugin-pwa)
packages/core   Pure TypeScript shared by web and mcp: types, zod schemas, limits,
                spaced repetition, option sampling, streak. Fully unit-tested (vitest).
packages/mcp    MCP server (@modelcontextprotocol/sdk): the same tools over stdio (local / advanced) and
                remotely (stateless Streamable HTTP, bundled into a Supabase Edge Function).
supabase/       SQL migrations (schema, RLS, limits, agent RPCs), the `mcp` Edge Function, and tests that
                run the migrations in PGlite.
```

npm workspaces. No backend server of our own: the web app talks to Supabase (Auth + Postgres with RLS);
the MCP server calls Postgres RPC functions as the learner.

### Remote MCP server and OAuth

- Address: `https://<ref>.supabase.co/functions/v1/mcp` (Edge Function `mcp`, deployed with `verify_jwt = false`
  because it checks tokens itself). ChatGPT, Claude and Claude Code add it as a remote connector.
- Authorization follows the MCP spec (OAuth 2.1): the function serves RFC 9728 protected-resource metadata at
  `<address>/.well-known/oauth-protected-resource`, pointing at Supabase Auth's OAuth 2.1 server
  (`https://<ref>.supabase.co/auth/v1`); requests without a valid token get `401` with
  `WWW-Authenticate: Bearer resource_metadata="…"`. Tokens only in the `Authorization` header.
- The learner signs in and consents on the web app's `/oauth/consentir` screen. The access token is the learner's
  own Supabase JWT (verified with the project's JWKS); the function forwards it to PostgREST, so every RPC runs as
  that learner under RLS and is called with `token => null`.
- Fallback for agents without OAuth: a personal agent key (`Authorization: Bearer lume_…`), sent to the same RPCs
  with the anon key.
- Stateless: a fresh MCP server per request, JSON responses, no sessions (GET/DELETE → 405).

### Two data modes in the web app

One `DataStore` interface (in `apps/web/src/data/`), two implementations:

- `SupabaseStore` — used when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set. Requires login. **The
  hosted Lume always runs in this mode: an account is required**, and no screen offers a way into local mode.
- `LocalStore` — used when they are not set ("modo local"). **Only for self-hosting: a developer who clones the
  repository and runs the Lume without a Supabase project.** Data in IndexedDB, no login ("Experimentar sem
  conta" appears only here), same screens. The agent connects through the local stdio MCP server, which writes a
  pack file; the Agente tab shows that setup and can **import / export a question pack** (JSON, validated with the
  same zod schema the agent RPC uses) or load the sample questions.

## Data model (Postgres)

All tables have RLS: a user reads and writes only rows where `user_id = auth.uid()`.

| table | purpose | main columns |
|---|---|---|
| `concepts` | catalog. `owner_id null` = global (read-only, seeded); non-null = personal concept | `id` (slug), `owner_id`, `track` (one of the 12 tracks in `docs/CURRICULUM.md`), `chapter` (chapter id inside the track; `personal` for personal concepts), `depth` (`foundation`,`essential`,`deep`; null for personal), `title`, `summary`, `position` (order inside the track), `prerequisites text[]` |
| `profiles` | one per user | `display_name`, `learning_profile` (text ≤ 4000: how this person learns), `interests text[]` (≤ 12 items, ≤ 60 chars), `daily_goal` (default 10, 3–20), `reminder_time`, `timezone`, `study_tracks text[]` (tracks the learner chose; null until asked) |
| `questions` | per learner | `concept_id`, `prompt` (≤ 600), `code` (≤ 1200, optional), `correct_answer` (≤ 300), `wrong_answers text[]` (4–12, each ≤ 300, distinct, none equal to the correct one), `explanation` (≤ 800), `source` (`agent`,`import`), `retired_at` |
| `mastery` | per learner + concept | `box` (0–5), `due_on` (date), `correct_count`, `wrong_count`, `last_question_id`, `last_reviewed_at` |
| `answers` | review log | `question_id`, `concept_id`, `correct`, `chosen_answer` (≤ 300), `duration_ms`, `answered_at` |
| `journal` | the learner's own words and what worked | `concept_id` (optional), `kind` (`insight`,`difficulty`,`analogy`,`session`), `text` (≤ 1000), `learner_words` (bool) |
| `study_days` | streak | `day` (date, in the learner's timezone), `reviews` |
| `agent_tokens` | personal tokens for the MCP | `name`, `token_hash` (sha256), `last_used_at`, `revoked_at` |

### Limits (enforced by CHECK constraints and triggers; same numbers exported from `packages/core/limits.ts`)

- 20 active questions per concept per learner; 600 active questions per learner.
- 40 questions created per hour per learner.
- 50 personal concepts per learner.
- 40 journal entries per day; 500 kept per learner (oldest deleted).
- 1000 answers kept per learner (oldest deleted; `mastery` keeps the totals).
- 5 active agent tokens per learner.
- Text lengths as in the table above.

### Agent RPCs (SECURITY DEFINER, first argument is the token)

Callable two ways: with the anon key and a personal token, or with the learner's own JWT (`authenticated` role)
and `token => null`, in which case the learner is `auth.uid()`. Same validation and limits on both paths.


- `agent_get_context(token)` → profile (with the chosen study tracks), interests, concepts (track, chapter, depth) with mastery and question counts, the last 30 wrong
  answers (prompt, correct answer, the wrong option chosen), the last 30 journal entries, and the limits.
- `agent_list_questions(token, concept_id)`
- `agent_create_questions(token, questions jsonb)` → validates everything, returns created ids or a clear error.
- `agent_retire_question(token, question_id)`
- `agent_add_concept(token, concept jsonb)` (personal concept, in the track's `personal` chapter)
- `agent_add_journal(token, entry jsonb)`
- `agent_update_profile(token, learning_profile, interests, study_tracks)` (null leaves a field unchanged)

An invalid or revoked token, or a null token from an anonymous caller, raises one generic error. Tokens are 32
random bytes, shown once, stored hashed.

## Spaced repetition (in `packages/core`)

- Leitner boxes 0–5 with intervals `[0, 1, 3, 7, 15, 30]` days.
- Correct → `box + 1` (max 5), `due_on = today + interval[box]`. Wrong → `box = 1`, due tomorrow.
- A concept with active questions and no mastery row counts as box 0, due today.
- Today's session: concepts due today or earlier that have at least one active question, lowest box first,
  up to `daily_goal`. One question per concept, random, avoiding `last_question_id` when another exists.
- A question answered wrong comes back once at the end of the session; the repeat does not change the box.
- Colours: grey = no questions yet; red = box 0–1; yellow = box 2–3; green = box 4–5.
- Streak: consecutive days with at least one review, counted in the learner's timezone; today not yet studied
  does not break it.

## Screens (mobile first, bottom tab bar: Hoje · Mapa · Agente · Perfil)

1. **Entrar / Criar conta** — e-mail and password, "Continuar com Google". In local mode: "Experimentar sem conta".
2. **Hoje** — streak flame, "N conceitos para revisar hoje", **Começar**. Nothing due: "Tudo em dia" and when the
   next review is. No questions at all: explains how to connect the agent (in local mode: load the sample questions or import a pack).
3. **Revisão** — progress bar; card with the prompt and an optional code block; 5 options; immediate animated
   feedback; explanation; **Continuar**. End: summary (acertos, sequência, concepts that moved up or down).
4. **Mapa** — the list of tracks (chosen ones first); a track opens its map: chapters in order, concepts coloured by
   mastery, with a legend and progress. Tapping a concept
   opens a sheet: summary, colour, right/wrong counts, next review, number of questions.
5. **Agente** — the address of the remote MCP server with a copy button, then steps per agent (ChatGPT, Claude,
   Claude Code). Below them, a quiet link "Seu agente não aceita entrar com conta?" opens the agent keys (create,
   shown once; list; revoke) for agents without OAuth. No pack import/export and no local stdio setup in the UI
   (developer docs: `docs/SUPABASE_SETUP.md`). In local mode (self-hosting): one muted line saying it is the
   self-hosted mode, then "Como funciona" (3 steps), "Configurar o Claude" (the local stdio command / JSON with
   the repository folder) and the pack card (import, export, sample questions; `#pacote`).
6. **Consentimento** (`/oauth/consentir`, full screen) — "<app> quer acessar o seu Lume", what it will and won't be
   able to do, Permitir / Recusar. Signed out, the learner signs in first and comes back here.
7. **Perfil** — name, daily goal, reminder time, sign out, export my data, delete my data.

## Visual direction

Lume = a small warm light. Dark, warm, calm; one glowing accent. Everything animated but quick (150–250 ms).

- Background `#12100e`, surface `#1c1917`, raised `#262220`, border `#37322e`.
- Text `#f5efe6`, muted `#a8a29e`.
- Accent (lume amber) `#ffb347`, used for the primary button, the flame, focus rings, progress.
- Mastery: green `#6fcf97`, yellow `#f2c94c`, red `#eb5757`, grey `#57534e`.
- Radius 16 px on cards, 12 px on buttons. Generous spacing. Max content width 480 px, centred on desktop.
- Fonts bundled (no network): Nunito for UI, JetBrains Mono for code (`@fontsource/*`).
- Motion: cards slide/fade between questions; the chosen option pulses green or shakes red; the correct one is
  revealed; the flame pulses when the streak grows; a soft glow burst at the end of a session.
  Respect `prefers-reduced-motion`.
- Logo: a simple spark/flame mark in amber, as inline SVG, also used for the PWA icons.

## Out of scope for v1

Code editor with tutor chat, real push notifications (need the hosted Supabase project), sync between local mode
and an account, ranking or social features, payments.
