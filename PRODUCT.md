# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

An installable PWA, mobile first. The same routes serve phones, tablets and desktop browsers.

## Users

People learning to build web software with JavaScript, from any background: changing careers, studying on
their own, in a course, or already programming in another field. Many are at the start; some are deepening
what they already use. They study in short moments (on the bus, in a break, before bed), mostly on the phone,
and in longer sessions on a computer with their own AI agent.

Their job in Lume is to **understand and consolidate what they learn, at their own pace**: review a few
concepts a day, see what is firm and what still needs work, and choose what to study next.

Lume serves each person on their own terms. It never compares learners with each other.

## Product Purpose

Lume turns what a person is learning into lasting understanding. Their own AI agent (Claude, through Lume's MCP
server) teaches in conversation and writes multiple-choice review questions for that person, built from the
confusions they actually showed. Lume keeps those questions and runs a few minutes of spaced repetition a day.

Success means the learner comes back, the concepts they studied stay with them, and they can see, track by
track, what they have consolidated and what comes next.

## Positioning

- **The AI is the learner's, not Lume's.** The agent runs on the learner's own Claude; Lume never calls an AI
  API and never sees the conversations. Questions are written ahead of time for one person, then reviewed
  daily with no AI, offline.
- **Questions made from this person's own confusions.** The agent sees which wrong option was chosen and writes
  the next questions around it; a generic flashcard deck cannot do that.
- **A whole curriculum, shown as maps.** Thirteen tracks (`web`, `css`, `js`, `browser`, `ts`, `react`, `git`,
  `tools`, `testing`, `backend`, `devops`, `craft`, `career`), each with its own map of ordered chapters and concepts
  ([docs/CURRICULUM.md](docs/CURRICULUM.md)). Colours on the map show only what this person has consolidated.

## Operating Context

- **Daily review (Hoje → Revisão):** a few minutes, usually on the phone, often one-handed. Five options per
  question, immediate feedback with a one-paragraph explanation, a summary at the end.
- **Teaching (outside Lume):** in a conversation with Claude on the learner's computer; the agent reads the
  learner's context through MCP tools and writes questions, personal concepts and journal notes.
- **Mapa:** the list of tracks (chosen ones first, nothing hidden or locked); each track opens its map; a
  concept opens a sheet with its summary, mastery and next review.
- **Agente:** connecting the agent by address (ChatGPT, Claude, Claude Code; an agent key only for agents
  that can't sign in). The hosted Lume always requires an account; local mode exists only for developers
  self-hosting from the repository, where Agente shows the local server setup and pack import / export.
- **Perfil:** name, daily goal, reminder time, what to study, export or delete data.
- **Register:** the product is used as a tool. Its surfaces are Operate surfaces (the review, the maps,
  settings) with Read moments inside them (the explanation after an answer, the concept sheet, the step-by-step
  for connecting the agent). Both carry a warm identity.
- **Two data modes:** cloud mode (Supabase account, sync between devices, the agent writes straight into the
  review) and local mode (no account, IndexedDB in the browser, question packs as files; also the demo mode).

## Capabilities and Constraints

- Spaced repetition with Leitner boxes 0–5 (intervals 0, 1, 3, 7, 15, 30 days); a wrong answer never comes back
  in the same session (it would be memorised): the concept returns the next day with another question; streak of
  consecutive study days in the learner's timezone.
- No memorising positions: each question has one correct answer and 4–12 wrong ones; a review shows five
  shuffled options. Several questions per concept, rotated.
- The learner chooses which tracks to study (asked once, skippable, changeable any time).
- Concepts carry a depth (`foundation`, `essential`, `deep`) that describes the concept, never the person.
- Minimal personal data: only what serves studying. No sensitive data, no connection to the learner's code or
  projects.
- Every limit is enforced in the database (constraints and triggers), so no client or agent can exceed them.
- Out of scope for v1: code editor with tutor chat, real push notifications, sync between local mode and an
  account, ranking or social features, payments.
- Full spec: [docs/SPEC.md](docs/SPEC.md).

## Brand Commitments

- **Name and idea:** Lume, a small warm light.
- **Logo:** a simple spark/flame mark in amber, as inline SVG, also the PWA icon.
- **Language:** the UI is in Brazilian Portuguese; code, identifiers, commits and docs are in English.
- **Voice (pt-BR UI copy):**
  - Informal "você", warm and short. Talk like a patient friend who codes.
  - Sentence case everywhere ("Carregar perguntas de exemplo", not Title Case). Buttons are verbs:
    "Começar", "Confirmar", "Continuar", "Salvar", "Apagar tudo".
  - Encourage without hype or judgement: "Quase. A certa está marcada em verde." — never "Errado!". No
    rankings, no labels on the learner.
  - Explain the why in one line when asking for something ("Fica na tela inicial e abre mesmo sem internet.").
  - Numbers with words: "3 conceitos para revisar hoje", "1 dia com revisão" (use `plural()`).
  - Be honest about limits ("Por enquanto, o aviso aparece quando o Lume está aberto…").
- Visual system: [docs/DESIGN.md](docs/DESIGN.md).

## Evidence on Hand

- The curriculum: 13 tracks with their chapters and minimum sizes ([docs/CURRICULUM.md](docs/CURRICULUM.md)),
  seeded as the global concept catalog.
- A sample question pack ("Carregar perguntas de exemplo"); every snippet in it runs in Node and prints the
  stated answer.
- How the agent teaches: [docs/teaching-instructions.md](docs/teaching-instructions.md).
- No screenshots yet, and no testimonials, user numbers or learning-outcome data. Do not invent any.

## Product Principles

1. **Teach, never classify.** Lume shows what this person has consolidated and what comes next. No levels,
   scores against other people, rankings or labels on the learner; depth describes concepts, never people.
2. **Their pace, their choice.** The learner picks the tracks and the daily goal; nothing is hidden or locked,
   and a missed day costs nothing but the streak.
3. **The review stands alone.** The daily review needs no AI, no network and no explanation to start.
4. **Understanding over recall.** Options are shuffled and rotated, wrong answers come back, and every answer
   is followed by the why.
5. **Only what serves studying.** Minimal data, honest limits, and every limit enforced where no client can
   skip it.

## Accessibility & Inclusion

- Written for people from any background: plain words, technical terms explained in context, no assumed
  prior jargon beyond what the current concept needs.
- Works one-handed on a phone: large touch targets and the main action within thumb reach.
- Fully usable by keyboard (the review works with 1–5 and Enter) and by screen readers; feedback never relies
  on colour alone.
- Honours `prefers-reduced-motion`; nothing depends on an animation to be understood.
- Specific numbers (contrast, target sizes, focus) live in [docs/DESIGN.md](docs/DESIGN.md).
