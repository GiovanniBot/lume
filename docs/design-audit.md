# Lume web app: design audit and critique

Date: 2026-12-05 · Branch: `feat/impeccable-audit` · Target: `apps/web` (all screens, local mode)

⚠️ DEGRADED: single-context (delegated read-only run; the Impeccable launcher is deliberately not installed, so
context loading, `impeccable detect` and the live overlay did not run)

## 1. Method

- **References followed** (Impeccable skill 4.13.1): `SKILL.md`, `reference/craft-floor.md`,
  `reference/audit.md`, `reference/critique.md`, `reference/critique-rubric.md`, `reference/mode-operate.md`,
  `reference/mode-read.md`. Launcher unavailable, so the "read the context directly" path was taken: project
  context from `docs/DESIGN.md`, `docs/SPEC.md` and `PRODUCT.md` (which appeared at the repo root during the run).
- **Mode:** Operate (review, maps, settings) with Read moments (the explanation after an answer, the concept
  sheet, the agent step-by-step), as `PRODUCT.md` states.
- **Brief honoured:** this is a refinement audit. The palette, fonts, overall layout, icons and animations are
  the owner's committed world; no finding proposes changing them.
- **Screenshots:** Playwright (`playwright-core`) driving the cached Chromium headless shell
  (`chromium_headless_shell-1243`) against the running Vite dev server at `http://[::1]:5180`. One fresh browser
  context (clean IndexedDB) per viewport: **390×844** (touch), **820×1180** (touch) and **1440×900**. Flow per
  viewport: Entrar → "Experimentar sem conta" → `/comecar` (empty, then "Usar sugestão") → Hoje (no questions) →
  Agente → "Carregar perguntas de exemplo" → Hoje (with questions) → Revisão (question, selected option, confirmed
  wrong, confirmed right, then the rest answered correctly using the answers in `sample-pack.json`) → end of
  session → Hoje → Mapa → `/mapa/js` → concept sheets (a red concept, Closures with a prerequisite) → Perfil →
  "O que estudar" sheet → "Apagar meus dados" dialog → keyboard Tab pass. Extra contexts: a skipped onboarding
  with `reducedMotion: 'reduce'` (Hoje, Mapa, `/revisao` with no questions) and a keyboard-only review at
  1440×900. Each state was also probed in the page for horizontal overflow, interactive elements under 44 px,
  heading order, focus and live regions. Contrast ratios were computed from the tokens in
  `apps/web/src/styles/index.css`.
- **Screenshots folder:** `C:\Users\Giovanni\AppData\Local\Temp\claude\s\725701120223\scratchpad\audit\shots\`
  (81 PNGs, named `<phone|tablet|desktop>-<nn>-<state>.png`; script: `...\scratchpad\audit\run.mjs`).
- **Code read:** every file under `apps/web/src/app`, `components` (incl. `components/ui`), `screens` (except
  `CloudAgent.tsx` and the cloud-only auth screens, which local mode cannot render), `styles/index.css`,
  `lib/format.ts`, `index.html`.
- **Not tested:** cloud mode (sign-in form, Google, agent keys), real screen readers (semantics were read from
  the DOM, not heard), physical touch devices (touch was emulated; the drawer drag was not exercised), 200 % zoom.

## 2. Audit (technical)

### Audit Health Score

| # | Dimension | Score | Key Finding |
|---|-----------|-------|-------------|
| 1 | Accessibility | 3 | Right/wrong feedback in the review is not announced to screen readers (F1); three text colours under 4.5:1 (F2–F4) |
| 2 | Performance | 3 | Lean: lazy routes, on-demand sample pack, transform/opacity motion; mastery bar animates `flex-grow` (minor) |
| 3 | Theming | 3 | Full token system; a handful of hard-coded hex/rgb values in five components (F16); browser surfaces unthemed (F17) |
| 4 | Responsive Design | 3 | No overflow at any of the three sizes; several targets at 40 px against Lume's own 44 px rule (F13); no chapter navigation below 1024 px (F11) |
| 5 | Implementation Integrity | 3 | Coherent, product-specific system; isolated drift (skeleton width, Enter-key capture, router warning) |
| **Total** | | **15/20** | **Good** |

### Implementation Integrity Verdict

**Pass.** The implementation expresses one coherent, product-specific system: every screen is built from the
tokens and components `docs/DESIGN.md` names (one amber primary per screen, glow card for the main call to
action, mastery colours always paired with a label, the same `Notice`/`LoadError`/`TabSkeleton` state patterns,
`ConfirmDialog` for the only destructive action). Nothing is interchangeable with an unrelated product: the
option choreography, the week strip, the concept tiles and the track maps are Lume's own. Drift is isolated:
hard-coded colours in five places (F16), a skeleton that ignores the desktop column (F22), a global Enter
handler that swallows Enter on other buttons (F5).

Deterministic scan: **not run** (`impeccable detect` unavailable by design). What was scanned instead: the
in-page probes above at three viewports on 15 states, and a manual read of the sources listed in Method. No
result here should be read as "detector clean".

### Executive Summary

- Audit Health Score: **15/20 (Good)**
- Issues (single list in section 4): **P0: 0 · P1: 4 · P2: 9 · P3: 11** (24 total)
- Top issues:
  1. The review's result ("Isso mesmo!" / "Quase…") is never announced to a screen reader user (F1).
  2. Text below 4.5:1: the unlit streak "0" (2.29:1), input placeholders (2.49:1), code comments (3.96:1) (F2–F4).
  3. In the review, Enter on "Sair" confirms the answer instead of leaving; Escape does nothing (F5).
  4. The end-of-session list "Subiram" shows concepts still labelled "Começando" in red (F7).
  5. Local-mode dead ends: "Importar um pacote" lands 1,450 px above the import button (F9); the "Próximo passo"
     concept sheet says "Peça ao seu agente" with no way there (F10).
- Next steps: fix F1–F5 first (accessibility, all small code changes), then the flow gaps F7–F12, then polish.

### Detailed Findings by Severity

Every finding is documented once, in the numbered list in **section 4** (location, impact, standard and fix).
By severity: P1 = F1, F2, F3, F4 · P2 = F5–F13 · P3 = F14–F24.

### Patterns & Systemic Issues

- **`mastery-grey` used as text.** DESIGN.md reserves `#57534e` for dots and decoration, yet it colours the unlit
  streak number and every input placeholder (F2, F3).
- **40 px targets.** `size="sm"`, the ghost button's compound size, the tabs triggers and the sheet close button
  all render at 40 px, under Lume's own 44 px rule (F13).
- **Amber glow rebuilt by hand.** `rgb(255 179 71 / …)` shadows are typed inline in four components instead of
  coming from `--shadow-*` tokens (F16).
- **Local mode has thin bridges to the Agente tab.** Two places tell the learner to go to the agent without a
  direct way there (F9, F10).

### Positive Findings

- **Focus is visible everywhere**: one global `:focus-visible` rule (2 px amber, 2 px offset) plus the tint ring
  on inputs and the switch; the amber outline stays readable even on the amber "Continuar" button.
- **Feedback never relies on colour alone**: options switch to a check or an X, and `aria-label`s say
  "(sua resposta, errada)" / "(resposta certa)"; mastery colours always have a word next to them.
- **Reduced motion is designed, not just killed**: `MotionConfig reducedMotion="user"` keeps opacity changes while
  dropping transforms, and the chapter index already switches smooth scroll off (`TrackMap.tsx:314`).
- **No horizontal overflow** at 390, 820 or 1440 on any of the 15 states probed; code blocks scroll inside
  themselves.
- **Destructive path is right**: `ConfirmDialog` opens with "Cancelar" focused (verified at all three sizes),
  blocks Escape while busy and keeps a spinner on "Apagar tudo".
- **Lean loading**: lazy routes, sample pack imported on demand, Skeleton/Loading/LoadError on every data screen.

### Recommended Actions

1. **[P1] `/impeccable harden`**: persistent live region for review feedback (F1); lift the three failing text
   colours (F2–F4).
2. **[P2] `/impeccable harden`**: scope the review's Enter handler and add Escape (F5); clickable switch row (F6).
3. **[P2] `/impeccable clarify`**: end-of-session "Subiram" list (F7), `/revisao` with no questions (F8), streak
   copy (F18).
4. **[P2] `/impeccable onboard`**: local-mode bridges to the pack import and to the agent (F9, F10); untruncated
   track descriptions in onboarding (F12).
5. **[P2] `/impeccable adapt`**: chapter navigation below 1024 px (F11); 44 px targets (F13).
6. **[P3] `/impeccable polish`**: F14–F24.

## 3. Critique (UX)

### Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Review result not announced to assistive tech; total jumps 8 → 9 mid-session (F1, F19 → 4) |
| 2 | Match System / Real World | 3 | "Subiram" next to an unchanged "Começando"; false "já foi feito" copy (F7, F8 → 4) |
| 3 | User Control and Freedom | 3 | No Escape out of the review; Enter on "Sair" does not leave (F5 → 4) |
| 4 | Consistency and Standards | 3 | Two streak sentences; 40 px vs 44 px targets; two save models on Perfil (F13, F18 → 4) |
| 5 | Error Prevention | 3 | Delete is guarded well; "Continuar" disabled until a track is picked; minor gaps only (F12 → 4) |
| 6 | Recognition Rather Than Recall | 3 | 38 chapters on phones with no index; descriptions cut mid-phrase (F11, F12 → 4) |
| 7 | Flexibility and Efficiency | 3 | Review keys 1–5/Enter with visible hints on desktop; no Escape, no chapter jump on touch (F5, F11 → 4) |
| 8 | Aesthetic and Minimalist Design | 3 | Calm and focused; Agente is long on phones and buries its main action (F9 → 4) |
| 9 | Error Recovery | 3 | Plain-language errors with retry; dead ends in local mode rather than errors (F10 → 4) |
| 10 | Help and Documentation | 3 | "Como o Lume funciona", depth and mastery meanings inline; grey concept says what to do but not where (F10 → 4) |
| **Total** | | **30/40** | **Good** |

### Design Specificity Verdict

**LLM assessment:** Authored for this product. The "small warm light" carries through precise details rather
than decoration: the breathing mark on entry, the lit week-strip dots, the amber halo reserved for the one card
that holds the main action, the option pulse/shake/reveal, the end-of-session glow burst. The structure is a
working study tool first (tab bar / sidebar, cards, standard buttons, sheets), with the world held to type,
palette, density and one signature move, which is exactly what the Operate mode asks for. The track maps (dense
concept tiles tinted by mastery, chapter index, "Próximo" tile lit amber) are the strongest product-specific
surface. Where it gets generic: the Mapa track list is a grid of same-size icon + title + text cards (acceptable
here because each card carries real progress data), and the uppercase amber labels ("PRÓXIMO PASSO",
"JAVASCRIPT · CLOSURES") lean on the kicker habit the craft floor warns about (F21, kept visual, fixed only in
semantics because the owner wants the look).

**Deterministic scan:** not run (launcher not installed; see Method). No overlay was injected.

**Visual overlays:** none; browser injection was not attempted because the detector script is unavailable.

### Overall Impression

A calm, warm, coherent study app whose core loop (Hoje → Revisão → end) is genuinely good on a phone: one
action, always in the same place under the thumb, feedback that teaches. The biggest opportunity is not visual:
it is making the review's result reach everyone (screen readers, keyboard) and closing the two local-mode dead
ends that stop a first-time learner between "I want questions" and "I have questions".

### What's Working

1. **The review's fixed action.** "Confirmar" → "Continuar" never moves on phones and tablets
   (`Review.tsx:255-259`), sits inline with visible shortcuts on desktop, and the explanation scrolls into view.
   It keeps a one-handed learner's thumb in one place for the whole session.
2. **Warm, honest copy.** "Quase. A certa está marcada em verde.", "Faz parte: a cor muda com a repetição.",
   "Por enquanto, o aviso aparece quando o Lume está aberto…" speak like a patient friend and never label the
   learner; depth labels describe concepts ("Base", "Essencial", "A fundo").
3. **Track maps.** Dense, legible tiles with mastery always in words in the accessible name
   (`ConceptTile.tsx:214`), a lit next step, a sticky chapter index that follows the scroll on desktop.

### Priority Issues

- **[F1 · P1] The review result is silent for screen readers.** Why: Sam hears "Continuar, button" after
  confirming and never learns if they were right. Fix: a persistent live region that receives the result text.
  Suggested command: `/impeccable harden`.
- **[F5 · P2] Enter is captured for the whole review.** Why: a keyboard learner cannot leave with Enter on "Sair"
  and Escape does nothing. Fix: scope the handler and add Escape. Suggested command: `/impeccable harden`.
- **[F7 · P2] "Subiram" lists concepts that still read "Começando".** Why: the peak-end moment of the session
  contradicts itself on day one, exactly when motivation matters. Fix: show when each concept comes back.
  Suggested command: `/impeccable clarify`.
- **[F9/F10 · P2] Local-mode dead ends.** Why: Jordan follows "Importar um pacote" or "Peça ao seu agente" and
  lands nowhere obvious. Fix: deep link to the pack card; a link from grey concept sheets to Agente. Suggested
  command: `/impeccable onboard`.
- **[F11 · P2] 38 chapters with no way to jump on phones.** Why: reaching "Closures" (chapter 20) means
  scrolling a very long page. Fix: reuse the chapter index inside the existing sheet below 1024 px. Suggested
  command: `/impeccable adapt`.

### Persona Red Flags

**Jordan (First-Timer, local mode):** On Hoje (no questions) taps "Importar um pacote" and lands on the top of
Agente; the import button is three screens down at 390 px (F9). Opens "Próximo passo: O que é JavaScript", taps
"Ver conceito" and reads "Ainda não há perguntas sobre este conceito. Peça ao seu agente para te ensinar." with
no button to the agent (F10). On onboarding, picks tracks from descriptions cut at "a linguagem por…" (F12).

**Casey (Distracted Mobile User):** Main actions are in the thumb zone (good). Smaller misses: "Usar sugestão",
"Pular por agora", "Escolher trilhas", the back "Mapa" link and the sheet "Fechar" are 40 px, the
"Avisar neste aparelho" switch is a 52×32 target whose label does not toggle it (F6, F13). On the JavaScript map
there is no chapter jump, only a long scroll (F11).

**Sam (Accessibility-Dependent):** Confirms an answer: focus moves to "Continuar"; the feedback `section` mounts
already filled, so `aria-live` does not fire (F1). Presses Enter on "Sair da revisão" and the answer is
confirmed instead (F5). Hoje jumps from `h1` to `h3` (F14). Placeholders and the streak "0" fall below 4.5:1
(F2, F3).

**Project persona, "the bus learner" (from PRODUCT.md, Users: short moments, mostly on the phone):** finishes a
first session and reads "Subiram" over seven red "Começando" rows (F7); the counter went from 8 to 9 after a
miss without saying why (F19).

**Project persona, "the career changer starting from zero" (PRODUCT.md):** Mapa greets them with "0 de 1145
conceitos dominados 0%" — honest, not a label, and the per-track view is kinder; noted only as a question below.

### Minor Observations

- Perfil mixes two save models: "O que estudar" saves from its sheet, the name/goal/reminder card needs
  "Salvar". Clear enough because they are separate cards; worth keeping in mind if more settings arrive.
- "Mudar" on Perfil is a terse accessible name out of context; "Mudar trilhas" would read better to a screen
  reader (fold into F13's pass if touched).
- The disabled primary button keeps its glow at 55 % opacity; it reads as "not yet", which works.

### Questions to Consider

- What if the end of a first session celebrated "7 conceitos começados" instead of a list that looks unchanged?
- Should the Mapa's top card lead with what is started on the chosen tracks rather than the 1,145-concept total?
- Could the "Próximo passo" card in local mode say how to get questions for that concept, since that is the next
  step?

### All Findings

24 findings (P1: 4, P2: 9, P3: 11). The full list is section 4; Nielsen heuristic per finding is given there.

Questions skipped: delegated run. Snapshot not persisted (launcher unavailable).

## 4. Findings

Severity per the skill: **P0** blocks the task · **P1** major / WCAG AA violation · **P2** minor, workaround
exists · **P3** polish. Breakpoints: phone 390×844, tablet 820×1180, desktop 1440×900. Every fix is a refinement
of the current look.

### F1 — Review result is not announced to screen readers

- **Severity:** P1 · Heuristic 1 · Accessibility (WCAG 4.1.3 Status Messages)
- **Screen / breakpoint:** Revisão, confirmed right and wrong, all breakpoints
- **Evidence:** the feedback `motion.section` carries `aria-live="polite"` but is mounted already holding its
  text (`apps/web/src/screens/review/Review.tsx:230-247`); live regions announce changes to a region that already
  exists, not its first render. At the same moment focus moves to "Continuar" (`autoFocus`, `Review.tsx:153`), so
  the announced text is "Continuar". Keyboard run at 1440×900 confirmed: active element after confirm =
  "Continuar"; the only live region in the DOM is the just-mounted section.
- **Fix:** render one visually hidden live region in `ReviewSession` that is always present
  (`<p className="sr-only" aria-live="polite">{announcement}</p>`) and set its text on confirm: "Isso mesmo!" or
  "Quase. A certa é: {texto da opção certa}." Keep the visible section as is (drop its `aria-live`). Optionally add
  `aria-describedby` from "Continuar" to the feedback heading.
- **Status:** fixed (a4e941d: a persistent `sr-only` polite live region receives "Isso mesmo!" / "Quase. A certa é: …" after Confirmar, plus "Ela volta no fim da revisão." on a first miss; the visible section lost its `aria-live`)

### F2 — Unlit streak number is grey text at 2.29:1

- **Severity:** P1 · Heuristic 4 · Accessibility (WCAG 1.4.3)
- **Screen / breakpoint:** Hoje header (phone, tablet), sidebar (desktop), any day with streak 0
- **Evidence:** `StreakFlame.tsx:11` sets `text-mastery-grey` (`#57534e`) on `bg-card`: 2.29:1. DESIGN.md says
  mastery-grey is "for dots and decoration, not for text". Visible in `phone-04-hoje-empty.png`.
- **Fix:** unlit state uses `text-muted-foreground` (6.9:1 on card) for the number and the outline flame; the lit
  state is still clearly different through the fill, the amber and the glow.
- **Status:** fixed (539b726: unlit number and flame use `muted-foreground`, 6.93:1 on card)

### F3 — Input placeholders at 2.49:1

- **Severity:** P1 · Heuristic 4 · Accessibility (WCAG 1.4.3)
- **Screen / breakpoint:** Perfil "Seu nome", Agente "Pasta do Lume no seu computador", sign-in fields; all
  breakpoints
- **Evidence:** `components/ui/input.tsx:11` `placeholder:text-mastery-grey` on the sunken `bg-background`:
  2.49:1. "/caminho/para/lume" is barely readable in `phone-05-agente.png`; the time input's "--:--" likewise.
- **Fix:** add a `--placeholder` token at `#8a837d` (5.08:1 on background, still clearly dimmer than typed text)
  and use `placeholder:text-placeholder`; document it in DESIGN.md's token table.
- **Status:** fixed (539b726: new `placeholder` token #8a837d, 5.08:1 on the input fill; documented in DESIGN.md)

### F4 — Code comments at 3.96:1

- **Severity:** P1 · Heuristic 4 · Accessibility (WCAG 1.4.3)
- **Screen / breakpoint:** Revisão code blocks, Agente snippets; all breakpoints
- **Evidence:** `--color-code-comment: #78716c` (`styles/index.css:74`) on the code block's `bg-background`:
  3.96:1, at 14 px italic. Comments inside question code are part of what the learner must read.
- **Fix:** `#8f8780` (5.37:1 on background, 4.95:1 on card) keeps it the quietest syntax colour; update the
  DESIGN.md table.
- **Status:** fixed (539b726: `code-comment` #8f8780, 5.37:1 on background, 4.95:1 on card; DESIGN.md updated)

### F5 — Review captures Enter everywhere; no Escape exit

- **Severity:** P2 · Heuristic 3 · Accessibility (keyboard, WCAG 2.1.1)
- **Screen / breakpoint:** Revisão, all breakpoints
- **Evidence:** the window `keydown` handler prevents default on every Enter and confirms/continues
  (`Review.tsx:100-116`). Keyboard run at 1440×900: Tab → focus on "Sair da revisão…", Enter → URL stays
  `/revisao`, nothing happens (no selection, so confirm is a no-op). Escape has no handler.
- **Fix:** return early when the event target is inside the header (`(event.target as Element).closest('header')`)
  so Enter/Space work natively on "Sair"; add `Escape` → `navigate('/hoje')` (answers are already saved, as the
  tooltip says). Mention "Esc para sair" in the desktop shortcut hint.
- **Status:** fixed (a4e941d: keys go through a tested `reviewKeyAction`; Enter/Space work natively on the header's "Sair", Escape leaves to Hoje, Enter still confirms/continues from the options and the action button; desktop hint adds "Esc para sair". The handler is also off on the end and empty screens, so their buttons answer Enter)

### F6 — Reminder switch: 52×32 target, label not clickable

- **Severity:** P2 · Heuristic 4 · Responsive / touch
- **Screen / breakpoint:** Perfil, all breakpoints (probe: `BUTTON 52x32`)
- **Evidence:** `ReminderToggle.tsx:258-268` labels the switch with a `<span id>` + `aria-labelledby`; tapping
  "Avisar neste aparelho" does nothing, so the only target is the 32 px tall track.
- **Fix:** make the text a `<label htmlFor={switchId}>` and give the row `min-h-12` so the whole row toggles; the
  visual stays the same.
- **Status:** fixed (99c3fa5: the row is a `<label htmlFor>` 48 px tall; tapping the text toggles the switch)

### F7 — "Subiram" lists concepts that still read "Começando"

- **Severity:** P2 · Heuristic 2 · Copy / clarity
- **Screen / breakpoint:** end of session, all breakpoints (`phone-12-review-end.png`)
- **Evidence:** after a first session every concept moves box 0 → 1, so all seven appear under "↑ Subiram" with a
  red dot and "Começando" (`ReviewEnd.tsx:466-471`, label from the new colour). The fallback line right below
  talks about colour changing ("Nenhum conceito mudou de cor desta vez"), so the list reads as a contradiction at
  the session's peak-end moment.
- **Fix:** keep the list and the dot, but replace the right-hand label with when the concept comes back when the
  colour did not change ("volta amanhã", "volta em 3 dias", from the mastery row's `dueOn` via `relativeDay`),
  and show "Começando → Firmando" only when the colour actually changed.
- **Status:** fixed (2257b2d: tested `changeLabel` shows "Começando → Firmando" only when the colour changed, otherwise "volta amanhã" / "volta em 3 dias" from `dueOn`)

### F8 — `/revisao` with no questions says the day's review "já foi feito"

- **Severity:** P2 · Heuristic 2 · Copy / empty state
- **Screen / breakpoint:** `/revisao` opened with no questions (skipped onboarding, no pack), all breakpoints
  (`phone-32-revisao-nothing.png`)
- **Evidence:** `Review.tsx:118-126` always shows "Nada para revisar agora / Tudo o que estava marcado para hoje
  já foi feito." — untrue for a learner who has no questions (reachable from a bookmark, history or the installed
  app's last route). It also skips the empty-state pattern (glow card + icon disc).
- **Fix:** branch on `plan.hasQuestions`: with none, "Ainda não há perguntas para você" plus the same action as
  Hoje's empty card (sample pack in local mode, "Conectar o agente" in cloud); with questions but nothing due,
  keep the current sentence. Wrap both in the glow card with the 52 px icon disc, as DESIGN.md's empty-state
  pattern says.
- **Status:** fixed (a4e941d, 948e068, 3289e69: no questions → the shared `NoQuestions` glow card (loading the samples starts the review) plus a ghost "Voltar para Hoje"; with questions → glow card with icon disc and the honest line: done today / next review / nothing scheduled)

### F9 — "Importar um pacote" lands far above the import button

- **Severity:** P2 · Heuristic 8 · Flow (local mode)
- **Screen / breakpoint:** Hoje (no questions) → Agente; phone and tablet (`phone-05-agente.png`)
- **Evidence:** the link goes to `/agente` (`Today.tsx:286-289`); at 390×844 the "Importar pacote" button
  (`PackCard.tsx:122`) sits about 1,450 px down, below the intro, the three steps and the configuration card.
- **Fix:** give the pack card `id="pacote"` and `scroll-mt-6`, link to `/agente#pacote`, and scroll it into view
  on arrival (respecting reduced motion). Cloud mode keeps linking to the top.
- **Status:** fixed (948e068: the pack card is `#pacote` with `scroll-mt-6`; local links go to `/agente#pacote` and scroll there after the page transition, honouring reduced motion)

### F10 — Grey concept sheet says "Peça ao seu agente" with no way there

- **Severity:** P2 · Heuristics 9, 10 · Flow
- **Screen / breakpoint:** track map → "Próximo passo" → "Ver conceito" (and any grey tile), all breakpoints
- **Evidence:** the next step is usually a concept with no questions ("O que é JavaScript"); its sheet shows
  `MASTERY_MEANING.grey` "…Peça ao seu agente para te ensinar." (`lib/format.ts:450`, rendered in
  `ConceptDetails.tsx:279-285`) and nothing to act on. The glowing primary card therefore leads to a dead end.
- **Fix:** in `ConceptDetails`, when `questions === 0`, add a ghost link under the status block: "Abrir o
  Agente" (cloud) / "Importar um pacote" (local, to `/agente#pacote`, see F9). One line, no new component.
- **Status:** fixed (85c1a5b: grey concepts get one arrow link, "Abrir o Agente" (cloud) or "Importar um pacote" to `/agente#pacote` (local))

### F11 — No chapter navigation below 1024 px on long track maps

- **Severity:** P2 · Heuristics 6, 7 · Responsive
- **Screen / breakpoint:** `/mapa/js`, phone and tablet
- **Evidence:** JavaScript has 38 chapters and 225 tiles; `ChapterIndex` is `hidden … lg:block`
  (`TrackMap.tsx:324`), so phones and tablets have only scrolling to reach e.g. chapter 20, "Closures".
- **Fix:** below `lg`, add a secondary `sm` button "Capítulos" next to the progress card that opens the existing
  `DetailSheet` with the same ordered list (reuse `ChapterIndex`'s list markup and `jump()`; close the sheet,
  then scroll). Desktop unchanged.
- **Status:** fixed (1fa0802: secondary `sm` "Capítulos" button beside "Estudando" below `lg`, opening the same list (shared `ChapterList`) in `DetailSheet`; picking one closes the sheet without returning focus to the trigger, then scrolls and focuses the chapter heading)

### F12 — Track descriptions cut mid-phrase where the learner decides

- **Severity:** P2 · Heuristics 5, 6 · Copy / layout
- **Screen / breakpoint:** `/comecar` and the "O que estudar" sheet, phone and tablet (`phone-02b-comecar-full.png`)
- **Evidence:** `TrackPicker.tsx:510` `line-clamp-2` truncates descriptions at "rápido e…", "a linguagem por…",
  "flexbo…" — the exact moment the learner chooses what to study.
- **Fix:** `line-clamp-3` (or no clamp) in the picker on phones; the descriptions are one sentence each, so cards
  grow by at most one line. Keep the 2-line clamp on Mapa's `TrackCard`, which also shows progress.
- **Status:** fixed (dfca485: no clamp in the picker; Mapa's `TrackCard` keeps its 2-line clamp)

### F13 — Touch targets under Lume's 44 px rule

- **Severity:** P2 · Heuristic 4 · Responsive / touch (DESIGN.md Accessibility; WCAG 2.5.8 is met)
- **Screen / breakpoint:** phone and tablet (probe output), plus one desktop link
- **Evidence:** `size="sm"` = 40 px (`components/ui/button.tsx:20`): "Usar sugestão", "Escolher trilhas",
  "Estudando"; ghost compound size 40 px (`button.tsx:26`): back "Mapa", "Pular por agora", sheet "Cancelar";
  tabs triggers 40 px (Agente "Claude Code"/"JSON"); `DetailSheet` close 40×40 (`DetailSheet.tsx:17`); "Importar
  um pacote" link 173×24 (`Today.tsx:286`); "Ver o mapa" 94×21 on desktop (`Today.tsx:166`).
- **Fix:** `sm: 'min-h-11 px-4'`, ghost compound `min-h-11`, tabs trigger `min-h-11`, close button `size-11`
  (keep its negative margins); give the arrow links `min-h-11 items-center`. A 4 px change, same look.
- **Status:** fixed (bc8cf16: `sm` and ghost buttons and tab triggers 44 px; 1fa0802: sheet close 44 px; 85c1a5b: "Vem antes" chips 44 px; 948e068 / c474d1f: arrow links `min-h-11`; a15df68: update banner close 44 px). Left on purpose: the desktop chapter index rows (36 px, pointer only, dense list)

### F14 — Hoje skips from h1 to h3

- **Severity:** P3 · Heuristic 4 · Accessibility (semantics)
- **Screen / breakpoint:** Hoje with questions, all breakpoints
- **Evidence:** headings run `H1 Olá > H3 Últimos 7 dias > H3 Suas trilhas > H3 Próximas revisões`
  (`Today.tsx:70, 139, 177`); `DueCard` has no heading. Same on Mapa cards (`TrackCard` h3 is fine under the
  section h2) and `InstallHint` (`h3`).
- **Fix:** make the Hoje card titles `h2` with `text-base leading-[1.3]` so they look identical; give `DueCard`
  an `sr-only` `h2` ("Revisão de hoje").
- **Status:** fixed (c474d1f: Hoje card titles are `h2` styled as before; `DueCard` has an `sr-only` `h2` "Revisão de hoje")

### F15 — Explanation scroll ignores reduced motion

- **Severity:** P3 · Heuristic 4 · Accessibility (motion)
- **Screen / breakpoint:** Revisão after confirming, phone and tablet
- **Evidence:** `Review.tsx:92` always uses `behavior: 'smooth'`; `TrackMap.tsx:314` already checks
  `prefers-reduced-motion`.
- **Fix:** same check as `TrackMap` (or a shared `scrollBehavior()` helper in `lib/`).
- **Status:** fixed (a4e941d: shared `scrollBehavior()` in `lib/motion.ts`, used by the review, the track map and the pack anchor)

### F16 — Hard-coded colours outside the tokens

- **Severity:** P3 · Theming
- **Screen / breakpoint:** Hoje week strip, Revisão options, onboarding/sheet picker, progress, end of session
- **Evidence:** `WeekStrip.tsx:19` `#ffd08a` and an inline amber shadow; `OptionButton.tsx:30-32` key inks
  `#0f2418` / `#2a0d0d`; inline `rgb(255 179 71 / …)` shadows in `OptionButton.tsx:20`, `TrackPicker.tsx:37`,
  `ui/progress.tsx:29`, `ReviewEnd.tsx:61`. DESIGN.md: "never new hex values".
- **Fix:** add `--primary-light: #ffd08a` (also the logo gradient stop), `--success-foreground: #0f2418`,
  `--destructive-foreground: #2a0d0d`, and `--shadow-glow-select` / `--shadow-glow-dot` for the two repeated
  amber halos; replace the literals with the utilities. Values unchanged.
- **Status:** fixed (539b726 + 93fe5e8: tokens `primary-light`, `success-foreground`, `destructive-foreground`, `shadow-glow-select`, `shadow-glow-dot`, `shadow-glow-bar` and `@utility bg-halo`; values unchanged). Left: the end-of-session burst gradient and the cloud agent key card's halo keep their amber `rgb()` literals: single-use decorative values of the existing amber, not new hex values, and a token for each would be a one-off abstraction. The `Logo` SVG keeps its stops (it is the brand asset, mirrored by the PWA icon)

### F17 — Browser surfaces not themed

- **Severity:** P3 · Theming (craft floor "browser surfaces")
- **Screen / breakpoint:** all; most visible in the desktop chapter index scrollbar, sheets and text selection
- **Evidence:** `styles/index.css` has no `::selection`, `scrollbar-color` or `caret-color`; selecting text or
  scrolling the chapter index shows the browser's default blue/grey.
- **Fix:** in `@layer base`: `::selection { background: rgb(255 179 71 / 0.3); color: var(--foreground) }`,
  `html { scrollbar-color: var(--border) transparent }`, `input { caret-color: var(--primary) }`.
- **Status:** fixed (539b726: amber `::selection`, amber caret on inputs and textareas, `scrollbar-color: var(--border) transparent`)

### F18 — Streak copy differs between places and appears with nothing to review

- **Severity:** P3 · Heuristic 4 · Copy
- **Screen / breakpoint:** Hoje subtitle (all), sidebar (desktop)
- **Evidence:** "Revise hoje para acender sua sequência." (`Today.tsx:196`) vs "Revise hoje para acender a
  chama." (`Sidebar.tsx:277`), both visible together on desktop; shown even when the learner has no questions and
  cannot review.
- **Fix:** one helper in `lib/format.ts` used by both; when `!plan.hasQuestions`, say "Sua sequência começa na
  primeira revisão."
- **Status:** fixed (c474d1f: tested `streakText(days, hasQuestions)` in `lib/format.ts` used by Hoje and the sidebar; with no questions: "Sua sequência começa na primeira revisão.")

### F19 — Session total grows from 8 to 9 after a miss, unexplained

- **Severity:** P3 · Heuristic 1 · Clarity
- **Screen / breakpoint:** Revisão header, all breakpoints
- **Evidence:** counter `1/8` becomes `1/9` right after a wrong answer (`Review.tsx:143, 179`; measured at all
  three sizes). The repeat is announced only later by the "De novo, para fixar" badge.
- **Fix:** when the queue grows, briefly show the same badge text next to the counter ("+1 para fixar", 2 s fade)
  or add it to the wrong-answer panel: "Ela volta no fim da revisão." One line, existing badge style.
- **Status:** fixed (a4e941d: on a first miss the panel adds "Ela volta no fim da revisão, para fixar." and the announcement says it too)

### F20 — Sticky edges cut content with a hard line

- **Severity:** P3 · Layout
- **Screen / breakpoint:** Revisão header (phone, after the explanation scrolls in); "O que estudar" sheet footer
  (phone, tablet)
- **Evidence:** the review header is a flat `bg-background` (`Review.tsx:160`), so the code block is sliced under
  it (`phone-10-review-wrong.png`); the sheet's sticky footer is a flat `bg-raised` with `pt-2`
  (`StudyTracksSheet.tsx:455`), cutting the next card under "Salvar" (`phone-19-perfil-sheet.png`). The review
  footer already uses a gradient for this.
- **Fix:** mirror the footer treatment: a 12–16 px fade below the header (`after:` gradient from `background`)
  and a fade above the sheet footer (`bg-linear-to-t from-raised from-70% to-transparent pt-4`).
- **Status:** fixed (a4e941d: 16 px fade under the review header; 3034b29: the study sheet footer fades from `raised` with `pt-4`)

### F21 — Uppercase labels outside their headings; redundant chapter line

- **Severity:** P3 · Heuristic 8 · Semantics / copy (visual kept as is)
- **Screen / breakpoint:** track map "Próximo passo" card; concept sheet; all breakpoints
- **Evidence:** "PRÓXIMO PASSO" is a `p` above the `h2` (`TrackMap.tsx:221`), so the heading's accessible name is
  just "O que é JavaScript". The sheet line repeats the title when the chapter has the concept's name:
  "JAVASCRIPT · CLOSURES" under "Closures" (`ConceptDetails.tsx:267-269`).
- **Fix:** keep the look; move the label inside the heading (`<h2><span className="block …uppercase">Próximo
  passo<span className="sr-only">:</span></span>{title}</h2>`); in the sheet, omit the chapter part when
  `chapterTitle(...) === concept.title` (show only the track).
- **Status:** fixed (1fa0802: "Próximo passo" is a block span inside the `h2` with an `sr-only` colon; 85c1a5b: the sheet's chapter part is dropped when it equals the concept title)

### F22 — Tab skeleton ignores the desktop column

- **Severity:** P3 · Implementation integrity
- **Screen / breakpoint:** any tab while loading, desktop
- **Evidence:** `TabSkeleton` (`components/Status.tsx:19`) is `px-4 pt-8` with no `lg:` centring, while `Screen`
  centres at 880–1120 px with `lg:px-10 lg:pt-12`; the loaded page jumps from the left edge to the centre.
- **Fix:** accept a `className` and use the same classes as `Screen` (`lg:mx-auto lg:max-w-[880px] lg:px-10
  lg:pt-12`), passing `lg:max-w-[1040px]` / `[1120px]` from Hoje and Mapa.
- **Status:** fixed (ee41a4f + c474d1f: `TabSkeleton` takes `className` and uses `Screen`'s desktop column; Hoje and Mapa pass their widths)

### F23 — Router warning on every cold load of a lazy route

- **Severity:** P3 · Implementation integrity
- **Screen / breakpoint:** console, all breakpoints
- **Evidence:** "No `HydrateFallback` element provided to render during initial hydration" logged five times per
  run (`app/router.tsx`, lazy routes opened directly).
- **Fix:** add `HydrateFallback: Loading` (the breathing logo) on the root route; the warning goes and a direct
  load of `/mapa/js` shows the brand loader instead of a blank frame.
- **Status:** fixed (df304b0: `HydrateFallback: Loading` on the root route; no router warning in any run)

### F24 — Wrapped command breaks mid-word

- **Severity:** P3 · Read moment / copy legibility
- **Screen / breakpoint:** Agente "Configurar o Claude", phone and tablet (`phone-05-agente.png`)
- **Evidence:** `Snippet.tsx:15` uses `break-all`, so the command splits "--scop" / "e user" and mid-path.
- **Fix:** replace `break-all` with `wrap-anywhere` (overflow-wrap: anywhere) so lines break at spaces first and
  only split a token that cannot fit.
- **Status:** fixed (68c2f98: `wrap-anywhere` instead of `break-all`; lines break at spaces first. A line can still end after `--` because a hyphen is a normal break opportunity; only a path longer than the line is split)

## 5. Polish

Date: 2026-12-05 · after fixing F1–F24 · method: `reference/polish.md` and `reference/craft-floor.md` (launcher not
installed, so no detector run; screenshots and probes by Playwright, as in section 1).

### What it checked

- **Whole path at 390×844, 820×1180 and 1440×900**, one fresh context each: Entrar → "Experimentar sem conta" →
  `/comecar` (empty, "Usar sugestão") → Hoje empty → Agente → "Carregar perguntas de exemplo" → Hoje → Revisão (wrong,
  right, code question, end of session) → Hoje → Mapa list → `/mapa/js` → "Capítulos" sheet (phone, tablet) and a jump
  to "Closures" → "Ver conceito" on the next step (grey sheet) → coloured and "Closures" concept sheets → Perfil →
  "O que estudar" sheet → "Apagar meus dados" dialog (Cancelar focused) → keyboard Tab on the track map.
- **Extra states:** onboarding skipped; `/revisao` with no questions (all three sizes; loading the samples from there
  starts the review); "Importar um pacote" from Hoje lands on the pack card; Agente "JSON" tab; text selection colour;
  reduced motion context.
- **Keyboard (desktop):** Tab to "Sair" + Enter leaves to `/hoje`; 1–5 + Enter confirms, focus lands on "Continuar";
  the live region reads e.g. "Quase. A certa é: 7. Ela volta no fim da revisão."; Escape leaves the review.
- **Probes on every screen:** no horizontal overflow at any size; heading order (Hoje now `h1 > h2…`, track map
  `h2` "Próximo passo: O que é JavaScript", empty review has an `h1`); touch targets under 44 px on phone and tablet:
  none left except the switch's 52×32 track (the whole 48 px row is its label now) and Radix's hidden bubble input;
  desktop chapter index rows stay 36 px (pointer only).
- **Contrast** of the changed tones computed (WCAG): placeholder 5.08:1, code comment 5.37:1 / 4.95:1, unlit streak
  6.93:1.
- **Console:** no errors or warnings in any run (the `HydrateFallback` warning is gone).
- **Checks:** `npm run typecheck`, `npm run lint`, `npm test` (83 web + 118 + 45 + 81 tests), `npm run build` pass.

### What it changed (beyond the findings)

- The empty review got a visually hidden `h1` ("Revisão"), since its card title is an `h2` (3289e69).
- The update banner's "Depois" button is 44 px, matching "Atualizar" now that `sm` is 44 px (a15df68).
- Review keyboard handler is off on the end-of-session and empty screens, so "Voltar para Hoje" answers Enter there
  (it was swallowed before; part of a4e941d).
- `PackCard`: a stray closing `</p>` on the paragraph's last line was re-indented (948e068).
- DESIGN.md records the new tokens, the 44 px sizes, the review's Escape and live region, the chapter sheet, the
  sticky-edge fade and the heading-label pattern (539b726, a4aeb2e).

### Seen and left as is

- Desktop sidebar: the zero-streak line ("Revise hoje para acender sua sequência.") now takes three short lines next
  to the flame instead of two; kept for one wording across Hoje and the sidebar (F18).
- Tablet track map: "Estudando" and "Capítulos" stack in the header's right column at 820 px; aligned and readable,
  so not reworked.
- The update banner could not be shown live (it needs a new service worker); its change is a size class only.
