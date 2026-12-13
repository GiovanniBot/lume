# Lume — product spec (v1)

Lume is a study app for people learning to program (JavaScript / TypeScript first).
Every learner gets questions written **for them** by their own AI agent (ChatGPT, Claude or another, through an MCP server),
and reviews them daily with spaced repetition on the phone. The daily review needs no AI and works offline.

UI language: **Brazilian Portuguese**. Code, identifiers, commits and docs: **English**.

## Principles

1. **The AI is the learner's, not ours.** The agent runs on the learner's own ChatGPT, Claude or other agent. Lume's
   servers never call an AI API. The only AI call in the app is the optional tutor (exercises, answered review
   questions and bases), made from the learner's browser with the learner's own key (see "Tutor on the exercise screen").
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
  pack file; the agent screen (Configurações › Seu agente) shows that setup and can **import / export a question pack** (JSON, validated with the
  same zod schema the agent RPC uses) or load the sample questions.

## Data model (Postgres)

All tables have RLS: a user reads and writes only rows where `user_id = auth.uid()`.

| table | purpose | main columns |
|---|---|---|
| `concepts` | catalog. `owner_id null` = global (read-only, seeded); non-null = personal concept | `id` (slug), `owner_id`, `track` (one of the 13 tracks in `docs/CURRICULUM.md`), `chapter` (chapter id inside the track; `personal` for personal concepts), `depth` (`foundation`,`essential`,`deep`; null for personal), `title`, `summary`, `position` (order inside the track), `prerequisites text[]` |
| `profiles` | one per user | `display_name`, `learning_profile` (text ≤ 4000: how this person learns), `interests text[]` (≤ 12 items, ≤ 60 chars), `daily_goal` (default 10, 3–20), `reminder_time`, `timezone`, `study_tracks text[]` (tracks the learner chose; null until asked) |
| `questions` | per learner | `concept_id`, `prompt` (≤ 600), `code` (≤ 1200, optional), `correct_answer` (≤ 300), `wrong_answers text[]` (4–12, each ≤ 300, distinct, none equal to the correct one), `explanation` (≤ 2000), `source` (`agent`,`import`), `retired_at` |
| `mastery` | per learner + concept | `box` (0–5), `due_on` (date), `correct_count`, `wrong_count`, `last_question_id`, `last_reviewed_at` |
| `answers` | review log | `question_id`, `concept_id`, `correct`, `chosen_answer` (≤ 300; `''` for "Não sei"), `dont_know`, `duration_ms`, `answered_at` |
| `journal` | the learner's own words and what worked | `concept_id` (optional), `kind` (`insight`,`difficulty`,`analogy`,`session`), `text` (≤ 1000), `learner_words` (bool) |
| `study_days` | streak | `day` (date, in the learner's timezone), `reviews` |
| `agent_tokens` | personal tokens for the MCP | `name`, `token_hash` (sha256), `last_used_at`, `revoked_at` |
| `exercises` | coding exercises, per learner | content written by the agent and never changed: `concept_id`, `language` (`javascript`), `title` (≤ 120), `prompt` (≤ 4000), `starter_code` (≤ 4000), `tests jsonb` (1–20 of `{name ≤ 160, code ≤ 2000}`), `hints text[]` (≤ 3, each ≤ 300), `retired_at`. **No solution field anywhere.** Learner progress, writable only by the learner: `code` (≤ 20000, autosaved), `attempts`, `passed_at` (first time every test passed; kept), `last_run_at`, `last_passed`, `last_total` |
| `lessons` | base lessons ("lições"), per learner | written by the agent and never changed: `concept_id`, `title` (≤ 120), `body` (200–6000, plain text with light markup: paragraphs split by blank lines, `## ` subtitle lines, `inline code`, fenced blocks with three backticks (optionally `js`), `- ` lists, `**bold**`, at most one ```` ```mermaid ```` diagram (see "Diagrams in a base"); no HTML, images or links), `reason` (`path` default, or `reinforcement`), `retired_at`. **At most one active lesson per concept** (partial unique index): inserting one retires the concept's previous lesson in the same statement. Written only by the learner: `read_at` (first reading kept, server time). No insert or delete by the learner |
| `notes` | passages the learner highlighted in a lesson ("anotações"), per learner | `concept_id`, `lesson_id` (null once the lesson is deleted; the note survives a rewrite or retirement), `lesson_title` (≤ 120, copied from the lesson so an old note still says where it came from), `quote` (1–1000, the text kept), `comment` (optional, 1–1000), and the anchor in the lesson: `block` (index of the body block), `start_offset`, `end_offset` (characters in that block's text; end > start). Insert and delete by the learner; update only `comment` (`updated_at` changes only then). On insert a trigger checks the lesson is the learner's and copies its concept and title. Not in Realtime |

**Seeding the catalog.** `npm run generate:seed -w @lume/db` writes the whole catalog
(`packages/core/src/catalog/tracks/*.json`) as an idempotent upsert (`on conflict (id) do update`) into the migration
`SEED_PATH` names in `supabase/scripts/seed-sql.ts`; a test fails while they drift apart. A seed that already shipped
is frozen history (`20261205000006_seed_concepts.sql`, `20261207000002_seed_concepts.sql`); a catalog change goes
into a new seed migration (`20261207000005_seed_concepts.sql` today; a seed that needs a new track comes after the
migration that widens the track checks, as `20261207000002` came after `20261207000001_devops_track.sql`). The
catalog has 13 tracks and covers the roadmap.sh Front-end, Back-end and Full Stack roadmaps: `backend` includes
Redis, NoSQL, scaling databases, real time, messaging, search, system architecture, resilience and AI chapters, and
`devops` covers Linux, VPS deploy, Docker, AWS, observability, deploy with GitHub Actions, Ansible, Terraform and a
Kubernetes overview. Topics that are another specialty get a short overview chapter, mostly `deep` concepts.

### Limits (enforced by CHECK constraints and triggers; same numbers exported from `packages/core/limits.ts`)

- 20 active questions per concept per learner; 600 active questions per learner.
- 40 questions created per hour per learner.
- 50 personal concepts per learner.
- 40 journal entries per day; 500 kept per learner (oldest deleted).
- 1000 answers kept per learner (oldest deleted; `mastery` keeps the totals).
- 5 active agent tokens per learner.
- 10 active exercises per concept; 300 active exercises per learner; 30 exercises created per day; 300 retired ones kept.
- 1 active lesson per concept; 300 active lessons per learner; 30 lessons created per day; 300 retired ones kept.
- 1000 notes per learner; 100 notes created per day.
- Text lengths as in the table above.

### Agent RPCs (SECURITY DEFINER, first argument is the token)

Callable two ways: with the anon key and a personal token, or with the learner's own JWT (`authenticated` role)
and `token => null`, in which case the learner is `auth.uid()`. Same validation and limits on both paths.


- `agent_get_context(token)` → profile (with the chosen study tracks), interests, concepts (track, chapter, depth) with mastery and question counts, the last 30 wrong
  answers (prompt, correct answer, the wrong option chosen), the last 30 journal entries, the 8 most recent notes that have a comment (concept, lesson title, quote cut to
  100 characters, comment cut to 200, created time), and the limits.
- `agent_list_questions(token, concept_id)`
- `agent_create_questions(token, questions jsonb)` → validates everything, returns created ids or a clear error.
- `agent_retire_question(token, question_id)`
- `agent_add_concept(token, concept jsonb)` (personal concept, in the track's `personal` chapter)
- `agent_add_journal(token, entry jsonb)`
- `agent_update_profile(token, learning_profile, interests, study_tracks)` (null leaves a field unchanged)
- `agent_list_exercises(token, concept_id default null)` → the exercises with the learner's progress and last code.
- `agent_create_exercises(token, exercises jsonb)` → all or nothing; unknown fields (a `solution`, say) are refused.
- `agent_retire_exercise(token, exercise_id)`
- `agent_list_lessons(token, concept_id default null)` → id, concept, title, reason, length, created and read times;
  the body only when one concept is asked.
- `agent_create_lesson(token, lesson jsonb)` → `{ conceptId, title, body, reason? }`, unknown fields refused; returns
  the id and retires the concept's previous lesson.
- `agent_retire_lesson(token, lesson_id)`

`agent_get_context` also returns a per-concept summary of the active exercises (total, solved, in progress, not
started, last run). The MCP tools are `listar_exercicios`, `criar_exercicio` and `aposentar_exercicio`, and
`ler_contexto` states how many exercises are open (not solved, not retired) against the **stock target of 3**
(`EXERCISE_STOCK_TARGET` in `packages/core/limits.ts`). The agent only acts when the learner talks to it, so it
keeps about 3 ready, for the concepts being studied now and the next one on the track map, never a whole track
at once (teaching guidance in `docs/teaching-instructions.md`).

`agent_get_context` also returns `path` and `reinforcement`; servers without them still work (the sections say so):

- **The study path ("o caminho").** Every concept with an active lesson or exercise, each as its lesson then its
  exercises (oldest first). A concept's place is its active lesson's creation time, or its first exercise's when it
  has no lesson, so a rewritten or reinforcement lesson moves the concept to where it was rewritten, as a new unread
  step. Ties by concept id. A lesson is done once read, an exercise once solved. Pure functions in
  `packages/core/src/path.ts`: `buildPath`, `stepKey` (`lesson:<id>` / `exercise:<id>`), `stepHref` (`/licao/<id>`,
  `/exercicio/<id>`), `currentStepIndex` (first not done, or -1), `stepAfter`, `stepBefore`, `pathProgress`, and
  `summarizePath` (the shape of the context's `path`: per concept, has a lesson / read, exercises / solved,
  `placedAt`). `ler_contexto` shows a "Caminho" section: steps ready and not done (unread lessons + unsolved
  exercises) and in how many concepts, against the **stock target of 3 concepts ahead** (`PATH_STOCK_TARGET`), the
  last concept on the path, the next concepts to prepare (chosen tracks in map order, not on the path, not mastered,
  same-track prerequisites already on the path or in study) and incomplete pairs (lesson without exercise, exercise
  without lesson).
- **Reinforcement ("reforço").** Concepts with at least 2 wrong answers in the last 14 days, or whose latest answer
  is wrong; most errors first, at most 8; per concept the wrong count, the latest error, the wrong options chosen
  most (up to 3), the active lesson's creation time and reason, and the unsolved exercises. `ler_contexto` shows it
  as "Reforço", flagging a lesson written before the latest error (it did not help; rewrite from another angle).
  The agent answers with a short lesson (`motivo: "reforco"`), 1–2 exercises that climb step by step, new questions
  from other angles, and retires the question the learner has seen many times. Local mode has no answers, so the
  section says it is not available.

The MCP tools are `listar_licoes`, `criar_licao` (`motivo`: `caminho` → `path`, `reforco` → `reinforcement`) and
`aposentar_licao`. Lessons are in the Realtime publication with questions and exercises (a lesson the agent writes
appears live; the app drops the concept's previous lesson from its loaded data), in "Exportar meus dados", and in
the local pack (`lessons` next to `exercises`; import replaces a concept's lesson unless the text is the same; local
IndexedDB version 3). The sample pack has a lesson for the concept of each of its two exercises.

An invalid or revoked token, or a null token from an anonymous caller, raises one generic error. Tokens are 32
random bytes, shown once, stored hashed.

## Spaced repetition (in `packages/core`)

- Leitner boxes 0–5 with intervals `[0, 1, 3, 7, 15, 30]` days.
- Correct → `box + 1` (max 5), `due_on = today + interval[box]`. Wrong → `box = 1`, due tomorrow.
- A concept with active questions and no mastery row counts as box 0, due today.
- Today's session: concepts due today or earlier that have at least one active question, lowest box first,
  up to `daily_goal`. One question per concept, random, avoiding `last_question_id` when another exists.
- A question answered wrong does **not** come back in the same session (asked again minutes later, the learner
  memorises the answer instead of learning it): the concept goes back to box 1, due tomorrow, and that question
  becomes its `last_question_id`, so the next session asks another of its questions when it has one. An extra
  question of "Responder as novas" also becomes the last one (without moving the box), and a preferred question
  ("Revisar agora") is never the last one answered. The wrong-answer feedback links to the concept's base instead.
- Colours: grey = no questions yet; red = box 0–1; yellow = box 2–3; green = box 4–5.
- Streak: consecutive days with at least one review, counted in the learner's timezone; today not yet studied
  does not break it.

## Coding exercises

Small JavaScript tasks the agent writes for a concept: a prompt, starter code with the signature, 1–20 tests and up
to 3 hints. The learner solves them in an editor in the app; the tests run in the browser; confetti when all pass.

- **Runner.** A hidden `<iframe sandbox="allow-scripts">` (never `allow-same-origin`: opaque origin, no access
  to the app's storage, cookies or DOM) built from `srcdoc` with the CSP `default-src 'none'; script-src
  'unsafe-inline' blob:; worker-src blob:` (no network, no eval). It runs each run in a fresh Worker from a Blob
  URL: the learner's code as a classic script in a fresh global scope, then each test as the body of an async
  function that receives `expect` (`toBe`, `toEqual`, `toBeTruthy`, `toBeFalsy`, `toContain`, `toHaveLength`,
  `toBeCloseTo`, `toThrow`, `.not`; messages in pt-BR). Console output is captured. 3 s timeout: the Worker is
  terminated. Where Workers cannot start, the iframe runs the code itself and the app replaces it after the run;
  the app also gives up 1.5 s past the timeout and replaces a frozen iframe. Only `postMessage`; the app accepts
  messages only from its iframe's window and only in the shape `parseRunnerMessage` validates. One runner per
  exercise screen. The runtime and the protocol live in `packages/core` (`exercise-runtime.ts`,
  `exercise-protocol.ts`, `exercise-sandbox.ts`).
- **Progress.** The code autosaves (debounced, and at once when the page hides or the window loses focus, so an
  agent asked in another app reads the latest code) and each run records the code, tests passed and total;
  `passed_at` is set the first time every test passes and kept after that.
- **Código** (`/codigo`, a tab) lists every active exercise: in progress, new, solved. **Hoje** always has an
  exercises card: up to 3 unsolved exercises and a link to Código, "you solved them all", or, for someone who
  never had one, a nudge to ask the agent for one. **Low-stock notice:** when the learner has had at least one
  exercise (solved or retired ones count) and 1 or 0 unsolved remain, it says "Seus exercícios estão acabando.
  Peça mais ao seu agente." with a link to the agent screen (`/configuracoes/agente`) (`exercisesRunningLow` in `packages/core/exercise.ts`).
  Someone who never had an exercise does not see it.
- **Local mode.** Exercises come in the pack file (`exercises` in the pack, next to `questions`) and live in
  IndexedDB (database version 2). The sample pack has two.

### Tutor on the exercise screen ("IA no app", optional)

A small chat about the open exercise, on the learner's own AI key. Nothing goes through Lume.

- **Bring your own key, this device only.** Configurações → "IA no app" takes a provider (Anthropic, OpenAI, Google
  Gemini), a key and a model. Key and settings live in a separate IndexedDB database, `lume-ai`
  (`apps/web/src/tutor/aiSettings.ts`), never in Supabase nor in the local-mode study database, so they are not
  in "Exportar meus dados". "Sair" and "Apagar meus dados" delete that database (key and conversations).
- **Calls go from the browser straight to the provider** (all three allow CORS): Anthropic through
  `@anthropic-ai/sdk` with `dangerouslyAllowBrowser` (it sends the direct-browser-access header), OpenAI
  `/v1/chat/completions` and Gemini `streamGenerateContent?alt=sse` with `fetch`. Replies stream; "Parar"
  aborts the request. `max_tokens` 4096 as a cost cap. Errors (bad key, no credit, rate limit, overloaded,
  model gone, offline) are shown in plain pt-BR (`TUTOR_ERROR_TEXT`).
- **Models** come from each provider's models endpoint. Default: Anthropic `claude-haiku-5-5`; OpenAI the newest
  `gpt-*-nano`, then `-mini`; Gemini the newest stable `flash-lite`, then `flash` (rules in the provider files,
  never a hard-coded name). "Testar" sends one short message.
- **Prompt.** `TUTOR_SYSTEM_PROMPT` (`packages/core/src/tutor.ts`) is fixed, so the provider can cache it: never
  the full solution, even when asked again (and why, kindly); questions and small steps; point at the failing test;
  snippets of at most ~3 lines with other names and data; short answers; never humiliate; code in English.
- **Context**, rebuilt for every message by `buildTutorContext` and put in the newest user turn: title, prompt,
  tests, the hints already opened (never the others), the code now, the last run (truncated) and a short note on
  the learner (name, learning profile, interests). The last 20 messages go with it (`buildTutorTurns`).
- **The diary as context.** On opening, `useTutorChat` reads the newest 5 diary notes of the exercise's concept
  (`listJournal({ conceptId, limit: 5 })`, errors ignored); they go last in the context as "O que já se sabe sobre
  como a pessoa aprende isto" (kind label and text, the learner's own words in quotes, each cut to 300 characters).
  Without notes the context is unchanged. Both tutor prompts say to reuse the analogies that worked and not to
  repeat an explanation that did not.
- **History** per exercise in `lume-ai` (newest 60 kept, never synced); "Limpar conversa" deletes it.
- **Without a key** the chat still shows, with its composer disabled: one tutor bubble points to Configurações → "IA no
  app", a second offers the learner's own agent with "Copiar pedido para o agente". Cloud mode copies a short
  request with the title (`agentAskText`): the agent reads the exercise, the latest saved code and the last run
  through `listar_exercicios`, which points at the unsolved exercise run most recently (or, if none ran, the newest
  with saved code; `currentExercise` in `packages/mcp/src/format.ts`). Local mode: the agent sees nothing, so it
  copies the whole context (`agentHandoffText`).
- **From a failing test**, "Perguntar ao tutor" opens the chat and asks "Por que o teste '<name>' falha?" (without
  a key it leaves the question in the composer).
- **"Guardar o que aprendi"** (both tutors): learning from each conversation without the conversation leaving the
  device. Offered under the last message (and always in the "⋯" menu) when there is a key, nothing arriving, at
  least 2 learner messages and a tutor reply, and turns the last summary did not read. The same provider, key and
  model get `TUTOR_SUMMARY_SYSTEM_PROMPT` and one user turn (`buildSummaryTurns`: the screen's context and the
  newest 30 messages labelled "Pessoa:" / "Tutor:", each cut), and answer with JSON: at most 3 notes (`insight`,
  `difficulty`, `analogy`; ≤ 280 characters; no sensitive data, no code from the learner's projects, no judgement
  of their level; an empty list when nothing is worth keeping). `parseSummaryNotes` tolerates fences and prose
  around the JSON, drops unknown kinds and empty notes, and fails with `SummaryParseError` on anything else (shown
  as a chat error). The learner reviews each note (edit, remove), then "Salvar no diário" sends only those to
  `addJournalEntries` under the concept (same rules as `anotar_no_diario`: 1000 characters, 40 a day, all or
  none) or "Descartar". The chat record on the device keeps `summarizedTurns` (how far the last summary read;
  saving, discarding or an empty result move it; "Limpar conversa" resets it), so the button comes back only with
  new messages.

#### Tutor on a review question

The same chat (`useTutorChat`, `TutorChat`, same key and providers), about one review question.

- **Only after answering.** "Conversar com o tutor" sits in the feedback card, under the explanation, once the answer
  is confirmed, and also on a question looked back at. Never before: it would give the answer away. "Continuar"
  stays the main action; moving on closes the panel.
- **Where.** Desktop: a panel on the right (`Sheet`, 460 px). Phones: a bottom sheet at 85 % of the screen
  (`Drawer`). Closing keeps the conversation and a reply still arriving. While it is open the review's shortcuts
  are off (`reviewKeyAction` with `tutorOpen`): Enter sends, Escape closes the panel.
- **Prompt.** `TUTOR_REVIEW_SYSTEM_PROMPT`: the person already answered, so the tutor may explain the right answer;
  it reads the code in Portuguese line by line, counts loop laps in sentences, says what the shape of the code does
  not mean when it misleads, explains a wrong pick from the confusion behind it, asks the person to explain in their
  own words, and ends with a small check question when it fits. Same formatting rules as the exercise tutor.
- **Context** (`buildReviewTutorContext`, wrapped in `<estado_da_pergunta>`): track · concept, the prompt, the
  code, the options as shown (numbered), the pick and whether it was right, the right answer, the explanation and
  the same note on the learner, and the diary notes of the question's concept.
- **History** per question in `lume-ai`, under `question:<id>` (the store's key field is still `exerciseId`).
  Quick replies: "Lê esse código em português pra mim", "Por que a minha resposta está errada?" (or "Por que essa é
  a certa?" when right) and "Me dá outro exemplo". Without a key, "Copiar pedido para o agente" copies the whole
  context (`agentReviewHandoffText`).

#### Tutor on a base

The same chat (`useTutorChat`, `TutorChat` in the shared `components/TutorPanel.tsx`, same key and providers), about the
base being read, before the concept's exercises.

- **Where.** Three ways in: a quiet secondary "Conversar com o tutor" at the end of the base's text; an icon button
  (the same speech bubble) in the header beside "Minhas anotações"; and **Perguntar ao tutor**, the third action of the
  selection menu (floating on desktop, "Perguntar" in the docked bar on phones), which opens the panel with the
  composer holding `Não entendi este trecho: "<trecho>"` (the passage on one line, cut near 300 characters), the caret
  at the end, not sent. Same panel as the review: `Sheet` on the right (460 px) on desktop, `Drawer` at 85 % on
  phones; closing keeps the conversation and a reply still arriving. While it is open the base's Ctrl+Enter
  ("Continuar") and Alt+A (the selection menu) do nothing, the selection menu stays hidden, and Escape closes only the
  panel; "Continuar" works again once it is closed. Moving to another step closes it.
- **Prompt.** `TUTOR_LESSON_SYSTEM_PROMPT`: the person is reading a base and has not done the exercises; explain
  differently from the base (another example, an everyday analogy), short, one idea at a time; read in Portuguese only
  the line of code that confuses, right after showing it; never write the solution of this concept's exercises (their
  statements come in the context so the tutor can steer clear; small unrelated examples of up to ~3 lines are fine);
  ask the person to say it back in their own words; use the diary notes; off-topic gets one or two sentences. Same
  formatting rules as the other tutors.
- **Context** (`buildLessonTutorContext`, wrapped in `<estado_da_base>`): `# Base: <título> (<módulo> · <conceito>)`,
  the body (cut at the lesson limit; a diagram becomes `[Diagrama: <accDescr>]`), "## Exercícios deste conceito (não
  resolva por ela)" (title and statement of up to 5 active exercises, oldest first, each statement cut at 600
  characters; read once, when the tutor first opens), "## Trechos que a pessoa guardou" (up to 8 of this base's notes,
  newest first: the quote and the comment, each cut at 300), then the same "Sobre a pessoa" and diary sections as the
  other tutors. Empty sections are left out.
- **History** per base in `lume-ai`, under `lesson:<id>`. Greeting: "Oi! Estou vendo esta base e o que você já anotou
  nela. O que ficou confuso?"; quick replies "Explica de outro jeito", "Me dá outro exemplo", "Para que eu vou usar
  isso?"; subtitle "Vê a base e as suas anotações". "Guardar o que aprendi" works as in the other tutors (notes saved
  under the base's concept). Without a key, "Copiar pedido para o agente" copies the whole context
  (`agentLessonHandoffText`).

## Screens (mobile first, bottom tab bar: Hoje · Mapa · Código · Trilhas · Perfil)

**Navigation.** Phones and tablets: the five tabs above; Anotações, Configurações and the agent screen live under
Perfil (the tab stays highlighted there). Desktop sidebar: Hoje · Mapa · Código · Trilhas · Anotações (with the
count) · Perfil, and apart, near the bottom, **Seu agente** (`/configuracoes/agente`) and **Configurações**; the most
specific item is the highlighted one (`activeTabIndex` in `apps/web/src/components/tabs.ts`). Inner screens show a
"‹ Perfil" / "‹ Configurações" back button on phones and tablets; from 1024 px the sidebar is the way back, so it
hides. `/agente` (the old tab) redirects to `/configuracoes/agente` with its query and hash.

**Trilhas and módulos (UI language).** A *trilha* is a route ("Full-stack", "Back-end"…) made of *módulos*, the
subjects the code calls tracks (`TRACKS`: JavaScript, React, Git…). The learner's trail is not stored: it is derived
from `profile.studyTracks` (`currentTrail` in `apps/web/src/lib/trails.ts`): exactly a catalog trail's modules → that
trail; otherwise "Personalizada", or "Personalizada (a partir de <trilha>)" when exactly one catalog trail has the
highest overlap (shared modules over all modules of both) and it is at least 60 %; no modules → none yet. The
catalog (`TRAILS`, stable ids, modules in map order): **Começando do zero** (`web`, `css`, `js`), **Front-end**
(`web`, `css`, `js`, `browser`, `ts`, `react`, `git`, `tools`, `testing`), **Back-end** (`web`, `js`, `ts`, `git`,
`tools`, `testing`, `backend`, `devops`), **Full-stack** (`web`, `css`, `js`, `browser`, `ts`, `react`, `git`,
`tools`, `backend`, `devops`), **Primeiro emprego** (`git`, `craft`, `career`). The agent-facing texts (MCP,
requests to copy) still say "trilhas" for the subjects.

1. **Entrar / Criar conta** — e-mail and password, "Continuar com Google". In local mode: "Experimentar sem conta".
1b. **O que estudar** (`/comecar`, once, skippable) — "O que você quer estudar?": **Trilhas prontas** (the
   catalog's cards, as on the Trilhas tab, two columns from tablets up: "Usar esta trilha" **replaces** the choice;
   the one whose modules equal the choice shows "Selecionada" with a check), then **Personalizar** (the 13 modules
   as toggle cards), and "Continuar" / "Pular por agora". Nothing moves after the first paint: the choices show at
   once (inert until the saved choice loads), the pill and the "Usar esta trilha" button keep their room, the counter
   is a fixed tabular slot and an error has its own line above the buttons.
1c. **Conecte o seu agente** (`/comecar/agente`, full screen, loaded on demand) — the second first-run step, shown
   once per device (`lume:agent-step` in localStorage: `unseen` → `later` / `done`) right after `/comecar`. The
   mascot, why it matters ("O Lume não tem IA própria: é o seu agente — Claude, ChatGPT ou outro — que cria as bases,
   os exercícios e as perguntas para você."), the address card and the per-agent guides of the agent screen (without
   the agent keys), "Você encontra isso depois em Perfil › Configurações › Seu agente." and "Já conectei, continuar"
   / "Fazer isso depois", both to Hoje. Local mode: one sentence and "Ver como configurar" to the agent screen.
2. **Hoje** — a greeting by time of day in the learner's timezone ("Bom dia" 5–11 h, "Boa tarde" 12–17 h, "Boa
   noite"), with the first name when the profile has one, beside the mascot at the learner's evolution stage (a link to
   "Sua chama"; "Que bom ter você de volta!" after 3 days or more away); the streak, "N conceitos para revisar hoje" with a ring
   for today's goal ("3 de 10"), **Começar**. Goal met: "Revisar mais". Nothing due: "Tudo em dia" (or "Revisão de
   hoje feita") and when the next review is. Each of these states ends with a nudge that names the next concept of
   the chosen tracks (as on the track maps), linked to its sheet: "Peça ao seu agente perguntas sobre o próximo
   conceito: <title>" (with no chosen tracks or nothing left there: "Veja na sua trilha o que vem a seguir"). No questions
   at all: explains how to connect the agent (in local mode: load the sample questions or import a pack), with the
   same nudge. **Conectar o agente** (cloud): a quiet card "Conecte o seu agente para receber bases, exercícios e
   perguntas." with "Configurar", only when the first-run step was skipped ("Fazer isso depois"), the agent never
   connected (no agent content, no agent key ever used) and there is nothing from the agent yet. A card, always there, lists the unsolved coding exercises (up to 3, with "Ver todos" to Código), with the
   low-stock notice when they are running out; all solved or none yet, it says so and points to the agent.
   - **Sua trilha.** Right after the day's review card, a card with the path's next step: "Próximo: Base · <título>"
     (or "Exercício") with the concept, the progress ("3 de 8" and a bar), **Continuar** (opens the step in path
     mode; the screen's primary button only when there is no news and nothing to review) and "Ver a trilha" (the
     step's track map). An unread reinforcement lesson comes first: "Reforço: <título>", "Seu agente preparou uma
     base sobre algo que você errou." Not shown while the path is empty; once every step is done, a quiet line "Você
     fez todos os passos da sua trilha." with a link to `/mapa`. The colour summary card is "Seu progresso", with
     "Ver a trilha".
   - **Novidades.** At the top, a card announces what the learner's agent sent that the learner has not answered
     (questions, on any device) or opened (exercises, on this device) yet: "Seu agente preparou 13 perguntas novas", "… e 2 exercícios de código", or "2 exercícios de
     código novos" (singular "1 pergunta nova", "1 exercício de código novo"). Below the title, the concepts of the
     new questions as chips (at most 4, then "+N"), and the new exercises as rows with a "Novo" chip (up to 3, then
     "E mais N…", to Código). **Responder as N novas** ("Responder a nova"), whenever there are new questions,
     opens `/revisao?novas=1`: a session of exactly the new questions, oldest first, due or not and past the daily
     goal (`buildQuestionSession`). Each answer updates mastery like a normal review, but a concept moves at most
     once per session: its later questions there are `extra` (saved and counted, the box stays). **Abrir
     exercício** appears when there is exactly one new exercise. There is no dismiss: the card stays, its numbers
     going down, until everything in it is answered or opened. Without news (and with questions), the slot shows
     "Quer mais?": "Peça ao seu agente perguntas ou um exercício sobre <next concept>" and "Como pedir ao agente".
   - **What counts as new.** Active questions and unretired, untouched exercises (no saved code, no runs) created
     after the "seen up to" mark, minus the ones seen one by one. With no mark yet (first visit on this device),
     whatever was created in the last 3 days. The mark lives per user in the device-only IndexedDB database
     `lume-news` (`news/seenStore.ts`), never synced; "Sair" and "Apagar meus dados" delete it. Opening a new exercise
     marks that exercise, and each answered question is marked once its answer is saved (in any review). A question answered on
     another device stops being new too: the app asks the server which of the new questions have answers
     (`answeredQuestionIds`), on load and on every return to the app, and marks those; offline, only this device's
     record counts. Showing the card marks nothing. Loading the sample
     questions marks everything as seen (the learner loaded them, not the agent).
   - **Live arrival.** Hoje, Mapa and the sidebar share one copy of the study data (`StudyDataProvider`), refetched
     without a loading state on window focus, on `visibilitychange` and on every navigation between tabs. In cloud
     mode the app also listens to Supabase Realtime (`postgres_changes`, INSERT on `questions` and `exercises`
     filtered by `user_id`; migration `20261206000002_realtime.sql` publishes both tables, RLS decides which rows a
     learner receives) and merges each new row in place. The card then rises in, or its numbers roll up; the
     Hoje item of the tab bar and the sidebar shows a small dot while there is news and the learner is on
     another tab; on a track map, a concept with news gets a small dot on its tile; and the installed app's
     icon shows the count (`navigator.setAppBadge`, cleared when everything is seen, where supported).
3. **Revisão** — progress bar; card with the prompt and an optional code block; 5 options; immediate animated
   feedback; explanation; **Continuar**. A back arrow (or ←) shows the questions already answered in this
   session again, read-only (the pick, the right answer, the explanation), with **Próxima** and **Voltar para a
   pergunta atual**; it is kept only in memory and never changes or re-saves an answer. End: summary (acertos,
   sequência, concepts that moved up or down), with "Meta de hoje cumprida!" when this session met the daily goal.
   The mascot reacts along the way (see "Mascot and evolution"). A wrong answer is not asked again in the session
   (the counter never grows); its feedback shows "Rever a base deste conceito" (to `/licao/<id>`; the base's back
   button returns to `/revisao`, a new session with the answers already saved) when the concept has an active
   lesson, otherwise "Peça ao seu agente uma base sobre este conceito.", then "Conversar com o tutor".
4. **Mapa** (`/mapa`, `/mapa/:track`; the screen is "Sua trilha") — the study path lives here: what the learner chose to
   study, the bases and exercises the agent prepared (the path, `buildPath`) and the map of each track, in one place.
   The old `/caminho` page redirects here (keeping `?fim=1`). "Sua trilha", "O que você escolheu estudar, do começo
   ao fim.", with a ghost **Anotações** link (with the count) beside the title.
   - **The list (`/mapa`)** shows only the chosen tracks. First the total-progress card of those tracks ("N de M
     conceitos da sua trilha dominados", %, the colour bar and legend, "Trocar trilha" (to `/trilhas`) and, when the path has
     steps, "Caminho: X de Y passos feitos"). Then the screen's highlighted card, **Continuar de onde parei**: the
     step to continue from (an unread reinforcement first, as on Hoje), "Base · <título>" (or "Exercício", "Reforço")
     with its concept and track, **Continuar** (path mode) and "Ver na trilha" (its concept's sheet). With an empty
     path: the `curioso` mascot, "Sua trilha começa quando o seu agente preparar a primeira base." and the request
     to copy. Everything done, or `?fim=1` (Continuar after the last step): "Você chegou ao fim do que está pronto."
     with the `conquista` mascot (played once per path end, per tab session), the request for the next steps naming
     the next concept, and a secondary "Continuar de onde parei" when a step skipped on the way is still open.
     The subtitle names the trail ("Full-stack · 10 módulos"). Then **Módulos da sua trilha**: the chosen modules in
     map order, numbered 1, 2, 3…, each card with a state
     (`trackTrails` in `lib/trail.ts`): **Concluída** (check; every concept has its base read, every exercise solved
     and is mastered: strict on purpose), **Atual** (pin; the track of the step to continue from, else the first
     chosen track not concluded; the one highlighted card border), **Em andamento** (something done there: an
     answered question, a read base or an exercise tried), **A seguir** (only the first not-started track after the
     current one) and, without a pill, the rest ("depois", a quieter card). Under the mastery ("X de Y conceitos
     dominados"): "Caminho: X de Y passos feitos" when the path has steps there, then "N passos prontos" or "Nada
     preparado ainda" with a quiet **Pedir ao agente** that opens, in place, the request for the track's next three
     concepts not on the path. Below the list, "Quer estudar outra coisa? Trocar trilha". With no chosen modules,
     nothing is listed: the `curioso` mascot, "Escolha o que você quer estudar para montar a sua trilha." and the
     primary "Escolher trilha" (to `/trilhas`).
   - **A track (`/mapa/:track`)**: back link "Mapa", the track's icon, title and description, "Estudando" (pressed:
     takes it out of the choice) and, below 1024 px, "Capítulos". A track outside the choice still opens (old links,
     the review), with a quiet notice "Este módulo não está na sua trilha." and "Adicionar à minha trilha". Then the
     progress card and the highlighted **Próximo passo**: with a step of the path in this track (a reinforcement
     first), its concept and "Continuar: Base · <título>" (path mode); otherwise the next concept to study (as
     before) with "Ver conceito" and a quiet "Pedir ao agente" (`Prepare no Lume a base e um exercício sobre
     "<conceito>".`). Chapters in order, concepts coloured by mastery; a tile shows what it has (a book for the base,
     code with the count of exercises, a check once all its steps are done) and "Você está aqui" on the concept of
     that step ("Próximo" on the next concept when the path has nothing here).
   - **The concept sheet**: track and chapter, summary, depth, then **Estudar este conceito**: the base (title,
     "Reforço" when written after a mistake, "Nova" / "Lida") and the exercises (their state) in path order, each
     opening in path mode, and "Começar" / "Continuar" for the first step not done. Nothing prepared: "Seu agente
     ainda não preparou este conceito." and the request; one half missing: a quiet row "Sem exercício ainda" / "Sem
     base ainda" that opens the request for it. Then the colour, "Configurar o agente" (no questions), right/wrong
     counts, next review and "Vem antes".
4b. **Código** (`/codigo`) — "Exercícios de código": the active exercises in "Em andamento", "Novos" and
   "Resolvidos" (latest first), each with its track and concept; a track filter when the open ones span two
   tracks or more; a line asking the agent for more when they run low or are all solved; an empty state with the
   next-concept nudge when there were never any. The tab shows the dot while there are unseen new exercises.
   An exercise opened here goes back here ("Voltar para os exercícios"). While the path has steps, a "Seguir a
   trilha" row at the top leads to `/mapa`.
5. **Seu agente de IA** (`/configuracoes/agente`, loaded on demand) — an inner screen of Configurações ("‹
   Configurações" on phones and tablets; its own sidebar item, "Seu agente", on desktop): the address of the remote MCP server with a copy button, then steps per agent (ChatGPT, Claude,
   Claude Code). Below them, a quiet link "Seu agente não aceita entrar com conta?" opens the agent keys (create,
   shown once; list; revoke) for agents without OAuth. No pack import/export and no local stdio setup in the UI
   (developer docs: `docs/SUPABASE_SETUP.md`). In local mode (self-hosting): one muted line saying it is the
   self-hosted mode and a small one saying the agent does not see
   progress or exercise code here (pointing to the README's "Full experience on your own computer"), then "Como funciona" (3 steps), "Configurar o Claude" (the local stdio command / JSON with
   the repository folder) and the pack card (import, export, sample questions; `#pacote`).
6. **Consentimento** (`/oauth/consentir`, full screen) — "<app> quer acessar o seu Lume", what it will and won't be
   able to do, Permitir / Recusar. Signed out, the learner signs in first and comes back here.
7. **Perfil** — who the learner is as a student, one centred column (640 px): "Sua chama" (the evolution stage,
   `#chama`), the form with name and daily goal ("Salvar", "Pronto, salvo."), "O que estudar" ("Trilha: <nome>", its modules as chips, "Trocar trilha" to `/trilhas`)
   and an **Anotações** row with the count, to `/anotacoes`. A gear button "Configurações" beside the title.
6b. **Trilhas** (`/trilhas`, a tab, loaded on demand) — "Escolha um caminho pronto ou monte o seu. Trocar de trilha
   não apaga nada do que você já fez.": **Sua trilha agora** (the highlighted card: the trail's name, or
   "Nenhuma ainda", its modules as chips, "X de Y conceitos dominados" with the colour bar and "Ver no mapa"); **Trilhas
   prontas** (a card per catalog trail: icon, title, description, "N módulos · M conceitos", module chips with "+N"
   past six, "Atual" with a pin on the current one, "Usar esta trilha" on the others; a switch that takes out
   modules with progress (an answer, a read base, an exercise tried) first asks inline: "Sai da sua trilha: <módulos>.
   Você continua de onde parou se voltar para eles." with "Confirmar" / "Cancelar"; otherwise it applies at once;
   "Pronto: agora sua trilha é <nome>." under the heading); **Personalizar** ("Adicione ou tire módulos da sua
   trilha.": the 13 modules as toggle cards, each with an eye button "Ver o que tem" to its map, and "Salvar",
   enabled once the choice changed); and a muted closing line "Novas trilhas chegam com o tempo. Volte aqui para ver o
   que há de novo." Saving writes `studyTracks` in map order and updates the shared study data at once.
7b. **Configurações** (`/configuracoes`, loaded on demand) — an inner screen of the Perfil tab (the tab stays
   highlighted) with "‹ Perfil" above the title; first **Seu agente de IA** (the status: "Conectado", "Ainda não
   conectado" or, in local mode, the self-hosted line; "Configurar" to `/configuracoes/agente`; connected means the
   agent left content or an agent key was used, since an OAuth connection is not visible to the app), then cards, two
   columns from 1024 px: **Lembrete** (the time and "Avisar
   neste aparelho", with its own "Salvar lembrete"), **Aparência** (Tema: Sistema / Claro / Escuro, and Animações do
   mascote), **IA no app** (the tutor's key, `#ia`), **Seus dados** (export, delete), **Conta** (who is signed in,
   or the local-mode line, and "Sair") and **Sobre** (Privacidade, Termos de uso).
8. **Exercício** (`/exercicio/:id`, full screen, loaded on demand with the CodeMirror editor) — from 1024 px the
   editor fills the right column with "Rodar testes" (also Ctrl/Cmd+Enter), "Recomeçar" (back to the starter code,
   after a confirmation) and a run summary under it; the left column has the tabs "Enunciado" (prompt, "Dica" one
   hint at a time), "Console" (the console output in a fixed-height box, then each test passing or failing with why) and "Tutor". Below
   1024 px the tabs are "Enunciado", "Código", "Console" and "Tutor", opening on Código once there is saved code.
   A run brings Console to the front (unless a tutor reply is streaming in front of the learner: then a dot on
   Console) and plays the results one test at a time, about 1.4 s in all (a tap in Console or another "Rodar
   testes" skips to the end; all at once under reduced motion). All passing: "Exercício resolvido!" with "Voltar ao
   conceito" (or "Voltar para os exercícios" when opened from Código) at the top of Console and confetti from it (none under reduced motion); the result is announced to
   screen readers once it all shows. **In path mode** (opened with the router state `{ path: true }`: from the path
   bar, the Mapa, Hoje's path card or a lesson's "Continuar") the path bar sits at the bottom, the back button ("‹
   Mapa", "Voltar ao mapa") goes to the concept's sheet on its track and the success card has no button (the bar's "Continuar" is the way on; when there is a next
   step its text ends "Toque em Continuar para o próximo passo."). Opened from Código or the
   map (no state), the screen is unchanged.
9. **Base** (`/licao/:id`, full screen, loaded on demand) — a lesson as a calm reading page: a header with the back
   button (to `/revisao` when opened from the review, else the concept's sheet: "Mapa" in path mode, "Conceito" otherwise) and
   "Base do conceito"; one column (680 px) with the "Trilha · Conceito" badge ("Reforço" for a reinforcement lesson,
   with "Seu agente escreveu esta base depois de ver onde você errou." under the title; "Lida" once read), the title
   and the body (`lib/lessonMarkup.ts` parses the light markup into paragraphs, subtitles, lists, bold, inline code,
   code blocks and a diagram (see "Diagrams in a base"); anything else stays a paragraph; never HTML; every block carries `data-block="<index>"` with its
   text in reading order, which anchors the notes). Body 16 px with line height 1.65; title 1.5rem (1.75rem from
   1024 px), subtitles 1.125rem. The path bar is always there; the lesson is marked read
   (`markLessonRead`) when the learner presses its **Continuar**, not on opening. A missing or retired lesson shows
   "Base não encontrada" with "Ver a trilha".
   - **Notes ("anotações").** Selecting text in the body (one or more blocks, inline code and code blocks included)
     opens a menu: floating above the selection on pointer devices (below it when there is no room; Alt+A opens it
     from the keyboard, arrows move between its buttons, Esc closes) and a bar docked over the path bar on phones.
     It offers **Salvar nas minhas anotações**, **Comentar**, which saves with a comment (optional, ≤ 1000, the
     counter appears near the limit), and **Perguntar ao tutor** (see "Tutor on a base"). Saved passages show as `<mark>` highlights (the newest wins where two
     overlap); clicking or Enter on one opens the note in a popover (desktop) or a drawer (phones) to read, edit the
     comment, remove (confirmed inline) or "Ver todas as anotações". A polite live region says "Guardado nas suas
     anotações." with a "Ver" link (6 s). The header has an **Anotações** button with the lesson's count, to
     `/anotacoes?conceito=<id>`. A note whose text no longer matches the block (the lesson was rewritten) is not
     drawn but stays in the list. Nothing in a diagram (drawing or caption) can be kept: a selection there opens no
     menu.
   - **Diagrams in a base.** A fenced block with the language `mermaid` is a diagram. Rules (`validateLessonDiagrams`
     in `packages/core/src/lesson-diagram.ts`, a refinement of `lessonInputSchema`'s body, so `criar_licao` and the
     pack import refuse a broken one with every problem in pt-BR; the database does not check them): at most **one**
     per base; the first non-empty line is `flowchart` / `graph` or `sequenceDiagram`; an `accDescr: <one
     sentence>` line (Mermaid's single-line accessibility description) is required; at most 1500 characters of source
     (`LESSON_DIAGRAM_MAX`; about 8 nodes is the guideline in the teaching instructions, 14 the ceiling); no `click`,
     `href`, HTML tags, `%%{init}` directives or `classDef` / `class` / `style` / `linkStyle` lines (or `:::`):
     theming is the app's. The diagram is its own block (`data-block` like any other, so the indices of the others do
     not change) and `LessonDiagram` draws it: the figure shows at once with its room reserved and the `accDescr`
     sentence as a muted caption; Mermaid (`mermaid` in apps/web) is imported only when the figure comes near the
     screen, initialised with `securityLevel: 'strict'` and the `base` theme fed from the current theme's tokens,
     and drawn again when the theme changes. The SVG fades in, `role="img"` with the sentence as its label; it
     shrinks to the column down to 520 px (or its own width), and scrolls sideways past that. If Mermaid can't load
     (offline the first time) or the source fails to parse, the caption stays with "Não foi possível desenhar o
     diagrama." and the source in a closed `<details>`. **Offline:** Mermaid's chunks (about 110 files, 5.3 MB, 1.5
     MB gzipped) are left out of the service worker's precache (`mermaidOnlyFiles` in `vite.config.ts`, a manifest
     transform) and cached cache-first at runtime the first time a diagram is drawn (`src/sw.ts`, cache
     `lume-diagram-chunks`, at most 120 files, oldest dropped), so a diagram seen once draws offline later.
10. **The path's steps** — the old `/caminho` page is gone (it redirects to the Mapa). The step list grouped by
   concept and "A seguir" (the next 5 concepts of the chosen tracks not on the path, `upcomingConcepts` in
   `lib/path.ts`, muted rows that open to "Seu agente ainda não preparou este passo." and the request) live in
   `components/PathSteps.tsx`, for the path panel.
   - **Path bar** (`components/PathBar.tsx`, on a lesson and on an exercise in path mode): a `nav` "Caminho" fixed
     at the bottom (safe area respected): a large button with the place ("Passo 3 de 8") and the concept
     (`aria-haspopup="dialog"`; on the desktop exercise it fills the left column up to the divider) that opens the
     **path panel**, a modal sheet from the left, "Sua trilha": the progress, the steps grouped by concept with the
     current one highlighted and scrolled into view (a row goes to the step and closes the panel), "A seguir"
     (loaded when the panel opens, a skeleton meanwhile) and "Abrir a trilha" (the step's track, its concept's sheet
     open). Then **Voltar** (the previous step; disabled on the first) and **Continuar** (the next step, or `/mapa?fim=1`
     after the last), all buttons the same height. On an exercise not solved yet, "Continuar" is disabled with "Passe nos testes para continuar"
     and a ghost **Pular por agora** moves on (the exercise stays open); when the tests pass, "Continuar" takes the
     focus and pulses once. Ctrl/Cmd+Enter presses it on the lesson (on the exercise those keys run the tests),
     never while the path panel is open. On
     phones it sits under the panels (never over the run bar or the tutor's composer) and steps aside while the
     on-screen keyboard is open. A polite live region says which step it is.
11. **Anotações** (`/anotacoes`, with the tab bar, no tab of its own; from a lesson's header and the Mapa) — "Os
   trechos que você guardou das bases, com os seus comentários.": a search over passages and comments (accents
   ignored), the count, and the notes grouped by concept (newest first), each a card with the quote, the comment or
   "Adicionar comentário", "Base: <link>" (or "(base antiga)" when the lesson is gone or retired) and the date, edit
   and remove (confirmed inline). `?conceito=<id>` shows one concept, with a "Só: <conceito>" chip that clears it.
   Empty: the `curioso` mascot, how to keep a passage, and "Ver a trilha". Notes are in "Exportar meus dados" and
   "Apagar meus dados"; in local mode they live in IndexedDB (version 4), are not in the pack, and the agent does
   not see them. `ler_contexto` shows "Anotações da pessoa" (the 8 latest with a comment) after "Diário recente".

## Mascot and evolution

- **The mascot.** A small flame in 18 states drawn by the designer (`apps/web/public/lume/svg` animated,
  `static` still). It greets on the entry screens, is curious on a new question, focused once an option is picked,
  thinking while an answer saves slowly or tests run, cheers a right answer, nudges ("revisar") after a wrong one,
  points at a hint, shows "sem rede" when something could not be saved or loaded, and celebrates the daily goal at
  the end of a review. Rules and every use: `docs/DESIGN.md` → The mascot. It never carries meaning alone: the text
  beside it says the same thing.
- **Evolution.** The flame grows in six stages from data Lume already has: Fagulha (1 answer), Brasa (3 study days),
  Chama (5 concepts mastered), Labareda (15 mastered and 3 exercises solved), Chama azul (40 and 10), Estrela (100
  and 25). Mastered = green on the Mapa; a study day has at least one review; a solved exercise is non-retired with
  all tests passed once. Stages are reached in order. The milestones are Lume's own, not the designer's handoff
  ("one track mastered", "three tracks"): a track has 56 to 225 concepts, so those would take months or years, and
  coding exercises count as much as review. The copy lives in `apps/web/src/lib/evolution.ts`; `tokens.json`
  keeps the designer's original.
- **No level loss, celebrated once.** The highest stage reached is kept per user on the device
  (`localStorage` `lume:evolution:<userId>`), so a concept slipping back to yellow never takes a stage away. A new
  stage is celebrated once ("Sua chama evoluiu", on Hoje or at the end of a review). "Sair" and "Apagar meus dados"
  clear the record; the data recomputes the stage. Nothing about it is stored in the account or shown to anyone else.
- **Where.** Hoje's header (links to Perfil → "Sua chama"), "Sua chama" on Perfil (the
  six stages, what the next one needs: "12 de 15 conceitos · 2 de 3 exercícios", a bar at the smaller fraction).

## Settings on this device ("Aparência", Configurações)

- **Aparência**: Sistema (default, follows the device's light or dark mode, live), Claro, Escuro. Stored in
  `localStorage` (`lume:appearance`), applied before the first paint by an inline script in `index.html`.
- **Animações do mascote**: on by default; off shows every mascot still (`lume:mascot-motion`). When the device asks
  for reduced motion the mascot is always still and the switch is disabled with a line saying why.
- Neither is synced to the account; both survive "Sair" (they describe the device, not the learner).

## Visual direction

Lume Design System v1.1 (full rules in `docs/DESIGN.md`): a small warm light that grows with you. Warm and calm,
light or dark; quick motion (150–250 ms).

- Palette: coral #FF573D, laranja #FF8500, mel #FFE38A, pêssego #FFCEAE, cacau #3D1D10, creme #FFF6EB, ação
  #AD311B, sucesso #186449, noite #241815 (azul #377BEB for one stage drawing).
- Light: creme page, white cards, cacau text, ação actions. Dark: noite page, #382722 cards, creme text, mel actions.
  Every text pair ≥ 4.5:1 and every control/focus colour ≥ 3:1, checked by a test.
- Mastery colours per theme (green, yellow, red, grey), always with a label.
- Radius 20 px on cards, 14 px on controls. Generous spacing. Max content width 480 px on phones, real columns on
  desktop.
- Fonts bundled (no network, SIL OFL 1.1): Fredoka 700 for titles, big numbers and the "lume" wordmark, Nunito Sans
  for UI, JetBrains Mono for code (`@fontsource/*`).
- Motion: cards slide/fade between questions; the chosen option pulses green or shakes red; the correct one is
  revealed; the streak pill springs when it grows; the mascot reacts; a soft halo at the end of a session. Respect
  `prefers-reduced-motion` (the mascot is then still).
- Logo: the mascot beside the "lume" wordmark; the favicon and PWA icons are the mascot saying hi on creme.

## Out of scope for v1

Languages other than JavaScript in exercises, real push notifications (need the hosted Supabase project), sync between local mode
and an account, ranking or social features, payments.
