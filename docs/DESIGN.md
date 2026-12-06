---
name: Lume
description: A small warm light. Dark, warm, calm study app with one glowing amber accent.
colors:
  background: "#12100e"
  card: "#1c1917"
  raised: "#262220"
  border: "#37322e"
  foreground: "#f5efe6"
  muted-foreground: "#a8a29e"
  primary: "#ffb347"
  primary-strong: "#ff9f2e"
  primary-light: "#ffd08a"
  primary-foreground: "#1f1405"
  accent: "rgb(255 179 71 / 0.14)"
  accent-foreground: "#ffb347"
  destructive: "#eb5757"
  destructive-foreground: "#2a0d0d"
  success: "#6fcf97"
  success-foreground: "#0f2418"
  placeholder: "#8a837d"
  mastery-green: "#6fcf97"
  mastery-yellow: "#f2c94c"
  mastery-red: "#eb5757"
  mastery-grey: "#57534e"
  code-keyword: "#f0a868"
  code-string: "#a8d58a"
  code-number: "#c9a8ff"
  code-comment: "#8f8780"
typography:
  screen-title:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  section-title:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.3
  small-title:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  question-prompt:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.3
  entry-title:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.2
  big-number:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1
  body:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
  pill:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: "0.04em"
  code:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "8px"
  lg: "12px"
  xl: "16px"
  2xl: "24px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.primary-strong}"
  button-secondary:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  button-ghost:
    textColor: "{colors.primary}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.accent}"
  button-destructive:
    textColor: "{colors.destructive}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "24px"
  card-raised:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.xl}"
    padding: "24px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "48px"
  option:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
    height: "56px"
  badge:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.primary}"
    typography: "{typography.pill}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  badge-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.pill}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
---

# Design System: Lume

Product context (users, purpose, voice): [`PRODUCT.md`](../PRODUCT.md). This file is visual only.

## Overview

**Creative North Star: "A Small Warm Light"**

The rules every screen follows. Lume is **a small warm light**: dark, warm, calm, one glowing accent.
Everything moves, but quickly. When a new screen or component is needed, build it from what is here; when
something here is not enough, extend this document in the same change.

Lume is a tool first: the review, the maps and the settings are working screens built from standard controls
the learner already knows, and the explanation after an answer and the concept sheet are short reading
moments inside them. The identity lives in precise details rather than decoration: the warm near-black ground,
surfaces that step up in warm greys, and one amber light that marks the action, the progress and the streak.
Density is generous on phones (one column, thumb-sized controls) and denser only where it helps, as in the
grid of concept tiles on a track map.

Source of truth in code:

- `apps/web/src/styles/index.css` — tokens (CSS variables), the Tailwind theme, base element styles.
- `apps/web/src/components/ui/` — shadcn/ui components, restyled for Lume (we own this code).
- `apps/web/src/components/` — bespoke Lume components built on top.

There is **one styling system**: Tailwind CSS v4 utilities over the tokens below. No CSS modules, no inline
colours, no new global CSS unless it is a token, a base element rule or a named `@utility`.

**Key Characteristics:**

- Dark theme only, warm near-black ground; depth from surface steps, not grey shadows.
- One accent, lume amber, reserved for what matters: the primary action, the flame, focus, progress, selection.
- Mastery colours (grey, red, yellow, green) as the only other colour system, always with a label.
- Nunito everywhere in the UI, JetBrains Mono for code; heavy weights (800) for titles.
- Quick, purposeful motion (150–250 ms) that is never required to understand anything.

### Motion

- Quick: **150–250 ms** for state changes and transitions, ease-out `cubic-bezier(0.2, 0.8, 0.2, 1)`
  (`ease-lume`, also the default transition easing). Up to 600 ms only for progress fills and the
  mastery bar; 1.2 s only for the end-of-session glow burst.
- What moves: tab pages slide 24 px with a fade in the direction of the tapped tab; questions slide 32 px
  out to the left and in from the right; options pulse (right) or shake (wrong) after confirming, and the
  right one pulses when revealed; the flame springs when the streak changes; the active-tab highlight
  glides (shared layout); progress bars fill from empty; the logo breathes while a full screen loads;
  buttons press to 97 % (options 98 %).
- **The test run (the exercise's one authored moment).** Results are computed at once; the Console plays them
  like a little game, one test at a time, `clamp(1400 / n, 180, 380)` ms each (`screens/exercise/reveal.ts`). The
  rows go back to a grey ring (old messages collapse), a header reads "Rodando testes… k/n" over a thin bar that
  fills with a spring (green while all resolved tests pass, red while all fail, amber when mixed). The running
  test shows a spinner, then resolves: a pass draws its check (SVG `pathLength`) on a green disc that pops from
  0.6 with a spring and a soft green flash on the row; a fail pops a red disc with a cross, shakes the row (4 px,
  two cycles, 250 ms) and opens the message and "Perguntar ao tutor" with an animated height. The run summary's
  dots fill in step with a tiny pop; the console output (above the tests, fixed height) fades in after the last test. At the end: all passing
  springs the success card down from above its place, fires the confetti from the card and pulses a green glow
  around the editor; otherwise the screen stays on the last test and the first failing test pulses once. While the run plays, the Console follows the test being resolved (the panel keeps a stable scrollbar gutter, so its width never changes). The Console tab's badge
  pops in. A click or tap in the Console skips to the end; "Rodar testes" during the reveal skips it and starts
  a new run (the button keeps its width: both labels share one grid cell). The live region speaks once, at the end.
- On the exercise screen the tab highlight is one pill that slides between tabs (`layoutId`), and the incoming
  panel slides 14 px from the side of its tab with a fade (240 ms). The tutor's bubbles enter with a fade and an
  8 px rise (the learner's from the right, 16 px) on a soft spring; the history already there does not animate,
  and a reply keeps its bubble from the typing dots to the finished text. The typing dots wave; unread dots and
  badges pop in; the quick-reply chips stagger in and fade out when one is chosen; the "↓" button scales in and
  out. Hints open their room and fade in; "Recomeçar" fades the starting code in. On Hoje the exercises card rises
  in with the other cards, then its rows, the "acabando" nudge and the "Ver todos" link one after another; the
  Código tab's headings and rows rise in one after another (Hoje's pattern, first visit in a session only); the
  concept sheet's exercise rows stagger in; an
  `ExerciseRow`'s state pill crossfades when it changes, and on hover the row's surface (not the link) lifts 2 px.
- **Hoje is alive, calmly.** The first time Hoje opens in a session its cards rise in one after another (10 px,
  300 ms, 60 ms apart); later visits and re-renders do not replay it. Key numbers count up from 0 when they appear
  and roll to a new value when it changes (`CountUp`, 600 ms like a progress fill): the due count, the goal ring's
  centre, the week's study days, the "dominados" count, the news card's numbers. The goal ring fills from empty
  (600 ms). The icon of a state card (no questions, "Tudo em dia", the news sparkle) springs in once. The lit
  streak flame flickers once every ~5 s (stretches up from its base and sways a few degrees, 0.9 s). No confetti.
- **News arriving.** The news card rises in on its own when the agent's first item lands while Hoje is open; when it
  is already there its numbers roll up and new chips pop in, and it takes the place of "Quer mais?" (which fades and
  closes its room, 220 ms). When the last new item is answered or opened, the card leaves the same way and "Quer
  mais?" comes in.
  The nav dot and a tile's dot pop in with the spring and shrink away.
- Nothing loops forever except spinners, the typing dots, the caret and the lit flame's flicker (which stops under
  reduced motion). What the learner is reading or typing does not move.
- On desktop, page transitions are a fade with an 8 px rise (180 ms) instead of sliding the whole page
  sideways under the sidebar. Questions in the review still slide.
- `motion` (Framer Motion) for choreography and anything interruptible; CSS transitions / `tw-animate-css`
  for component states (dialog, sheet, tooltip, switch, hover).
- **Reduced motion**: `MotionConfig reducedMotion="user"` turns off transforms in motion components, and a
  global rule shortens CSS animations and transitions to 1 ms. Nothing may depend on an animation to be
  understood. Under reduced motion a test run shows all its results together with a quick fade (no reveal, no
  shake, no confetti), and tab changes are instant.

**The Quick Light Rule.** Every state change lands in 150–250 ms; only progress fills and counting numbers (600 ms), the
end-of-session glow burst (1.2 s) and the test run's reveal (about 1.4 s, skippable) take longer, and `prefers-reduced-motion` is honoured everywhere.

## Colors

A warm near-black ground in three surface steps, warm off-white text, and one amber light. Dark theme only
(tokens live on `:root`). Names follow shadcn/ui so its components theme themselves; values are Lume's. The
Tailwind name of each token is in backticks.

### Primary

- **Lume Amber** (`primary`, #ffb347): the primary action, the flame, focus rings (`ring`), progress, the
  selected option.
- **Deep Amber** (`primary-strong`, #ff9f2e): hover of the primary button; start of progress gradients.
- **Ember Core** (`primary-light`, #ffd08a): the bright centre of lit dots (week strip) and the logo's top
  gradient stop.
- **Amber Ink** (`primary-foreground`, #1f1405): text and icons on amber.
- **Amber Tint** (`accent`, amber at 14 %): soft amber tint: hover of ghost buttons, active tab highlight,
  icon discs, selected option. (shadcn calls hover tints "accent".)
- **Amber on Tint** (`accent-foreground`, #ffb347): text on the tint.

### Neutral

- **Ember Night** (`background`, #12100e): the page. Also the sunken fill of inputs, code and segmented tracks.
- **Hearth Surface** (`card` / `surface`, #1c1917): cards and option buttons.
- **Raised Stone** (`raised`, also `popover`, `secondary`, `muted`; #262220): one step up: raised cards,
  sheets, dialogs, secondary buttons, empty progress tracks.
- **Warm Hairline** (`border`, also `input`; #37322e): every hairline. 1 px (options use 1.5 px).
- **Candle White** (`foreground`, #f5efe6): text.
- **Ash** (`muted-foreground`, #a8a29e): secondary text, hints, inactive icons, the unlit streak.
- **Smoke** (`placeholder`, #8a837d): placeholder text in inputs only, dimmer than typed text.

### Feedback and mastery

- **Destructive** (`destructive`, #eb5757): destructive actions and error text. `destructive-foreground`
  (#2a0d0d) is the ink on a red fill (the wrong option's number key).
- **Success** (`success`, #6fcf97): success text. `success-foreground` (#0f2418) is the ink on a green fill.
- **Mastery** (`mastery-green` #6fcf97, `mastery-yellow` #f2c94c, `mastery-red` #eb5757, `mastery-grey`
  #57534e): mastery of a concept (see Components → Screen patterns).

### Code syntax

- `code-keyword` #f0a868, `code-string` #a8d58a, `code-number` #c9a8ff, `code-comment` #8f8780: syntax
  colours, code block only. The comment is the quietest of them and still 5.37:1 on `background`.

### Contrast

- Body text on all surfaces ≥ 13:1; `muted-foreground` ≥ 6:1 on every surface (6.93:1 on `card`); amber
  on `background` ≈ 10.7:1, ink on amber ≈ 10:1. `placeholder` 5.08:1 on the input fill (`background`);
  `code-comment` 5.37:1 on `background`, 4.95:1 on `card`. `mastery-grey` (2.3–2.5:1) is for dots and
  decoration, never for text.
- Browser surfaces follow the palette (`@layer base`): text selection is amber at 30 % with `foreground`
  text, the caret is amber, scrollbars are thin `border`-coloured thumbs on a transparent track.

### Named Rules

**The One Light Rule.** Amber is the only accent. It marks the primary action, the flame, focus, progress
and selection, and nothing decorative.

**The No New Hex Rule.** Use opacity modifiers for tints of these (`border-primary/35`, `bg-mastery-red/6`),
never new hex values.

**The Never Colour Alone Rule.** Mastery and right/wrong colours always come with a text label, a legend or
an icon.

## Typography

**Display Font:** Nunito (with system-ui, sans-serif)
**Body Font:** Nunito (with system-ui, sans-serif)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, monospace), for code only

**Character:** One rounded, friendly sans for the whole UI, carried from regular body text to extra-bold
titles and numbers; a quiet monospace sets code apart.

- Bundled (`@fontsource`, Latin subset, weights 400/600/700/800 and mono 400). No font CDN.
- Body: 16 px, line height 1.5. All size utilities keep 1.5; headings set a tighter one.

### Hierarchy

| Role | Size | Weight | Line height | How |
|---|---|---|---|---|
| Screen title (`h1`) | 28 px (`text-xl`) | 800, -0.02em | 1.2 | the element |
| Section / card title (`h2`) | 20 px (`text-lg`) | 800 | 1.3 | the element |
| Small title (`h3`) | 16 px | 700 | 1.5 | the element |
| Question prompt | 22 px (26 px on desktop) | 800 | 1.3 | `text-[1.375rem] leading-[1.3]` |
| Entry title | 24 px | 800 | 1.2 | `text-[1.5rem]` on `h1` |
| Big numbers (today's count, score) | 48 px / 36 px | 800 | 1 / inherit | arbitrary size, `text-primary` |
| Body | 16 px (`text-base`) | 400 | 1.5 | |
| Labels, hints, meta | 14 px (`text-sm`) | 400–700 | 1.5 | labels bold |
| Pills, tab labels, weekdays | 12 px (`text-xs`) | 700–800 | 1.5 | pills uppercase, tracking 0.04–0.08em |
| Code | 14 px (snippets 13 px) | 400 | 1.6 | `font-mono` |

### Named Rules

**The Leading Pair Rule.** A heading that gets a size utility must also get a `leading-*` utility
(utilities beat the element rule).

## Layout

- 4 px grid (Tailwind's spacing scale): 4, 8, 12, 16, 24, 32, 48. Lume's old `--space-1…7` = `1, 2, 3, 4, 6, 8, 12`.
- Screen padding 16 px sides, 32 px top. Cards: 24 px padding, 12 px between children, 16 px between cards.
- Content column `max-w-content` (480 px) on phones; wider layouts below.

### Touch targets

Touch targets ≥ 44 px (buttons 48, options 56, tab bar items full height, close buttons 44 with
padding around).

### Responsive

Same routes at every size; the layout changes at two breakpoints (Tailwind `md` = 768 px, `lg` = 1024 px).
In code, `useIsDesktop()` (`lib/useMediaQuery.ts`) mirrors `lg` for the few places that render differently.

| Width | Navigation | Content |
|---|---|---|
| < 768 px (phones) | bottom tab bar | one column, max 480 px, safe-area insets respected |
| 768–1023 px (tablets) | bottom tab bar (640 px wide) | one column, max 640 px; Mapa track cards in two columns, concept tiles in three; bottom sheets 640 px |
| ≥ 1024 px (desktop) | fixed left `Sidebar` (256 px): logo, the five destinations with labels, active one in amber with a gliding tint, install hint and streak at the bottom; the update banner floats above them | page centred in the remaining width at its own max width |

Desktop layouts — use the space, never stretch a phone column:

- **Hoje** (max 1040): two columns — the news card (or "Quer mais?"), today's card and week strip on the left; a 360 px column on the right
  with "Suas trilhas" (one row per chosen track: icon, thin bar, "12/225", linking to its map) or, with no
  chosen tracks, the overall map summary (colour bar, counts), then "Ver o mapa" and the next reviews. With
  no questions yet, the right column explains how Lume works. The streak moves from the header to the sidebar.
- **Mapa** (max 1120): track cards in three columns (two on tablets). A track map puts the progress and
  "Próximo passo" cards side by side (from tablets), then a 220 px sticky chapter index beside the chapters,
  whose tiles flow in four columns (two on phones, three on tablets); concept details open in a right-side
  panel (`Sheet`) instead of a bottom sheet.
- **O que você quer estudar?** (`/comecar`, no sidebar, like the review): a centred column (480 / 640 / 880 px)
  with the logo, the suggestion card and the track cards in one, two or three columns. "Continuar" and "Pular
  por agora" sit fixed at the bottom on phones and tablets, inline at the end on desktop.
- **Revisão** (max 720, no sidebar — it is a focused moment): progress and close on top; options in one
  column; `Confirmar`/`Continuar` inline right under the options (not fixed to the bottom), next to the
  visible shortcuts ("1–5 para escolher · Enter para confirmar · Esc para sair"); the explanation follows. Prompt 26 px.
  A ghost round back arrow (`ChevronLeft`, "Ver a pergunta anterior") sits right after the X; it opens the
  questions already answered in this session, read-only: a muted "Revendo uma pergunta que você já respondeu."
  line, the options with the learner's pick and the right one coloured, the explanation always open, and the
  counter showing that question's number. The action becomes "Próxima" and, at the last one, "Voltar para a
  pergunta atual" (shortcuts "← anterior · → ou Enter próxima"); going back slides in from the left. The arrow is
  dimmed when there is nothing earlier, and the live question keeps its unconfirmed pick meanwhile.
  Code blocks fit normal snippets (≤ ~75 columns) without horizontal scroll.
- **Código** (max 880): one column of `ExerciseRow`s under section headings; no second column.
- **Agente / Perfil** (max 880): two columns where it helps (on Agente, the address card on the left and
  "Como conectar" on the right; on Perfil, settings on the left, data and account on the right); wide cards
  (the pack card in local mode) span both.
- **Entry screens** (and the OAuth consent screen): the centred card with the logo and its halo, 480 px.

Desktop behaviour:

- Page transitions: see Overview → Motion.
- Hover states on everything clickable (tint or border step); focus rings as in Components → Focus,
  keyboard and semantics.
- Icon-only buttons get a tooltip.

### Named Rules

**The No Stretched Phone Rule.** On desktop, use the space with real columns and a sidebar; never stretch
the 480 px phone column.

## Elevation & Depth

Lume has almost no grey drop shadows; depth comes from surface steps (`background` → `card` → `raised`) and
light comes from **amber glow**.

### Shadow Vocabulary

- **Glow** (`shadow-glow`: `0 0 0 1px rgb(255 179 71 / 0.25), 0 8px 32px -8px rgb(255 179 71 / 0.45)`): the
  primary button: amber hairline + soft amber halo below.
- **Card glow** (`bg-glow` / `bg-glow-strong`: a radial amber wash at 12 % / 16 % at the top of the card): a
  card holding the main call to action (with `border-primary/35`).
- **Soft glow** (`shadow-glow-soft`: `0 0 24px -6px rgb(255 179 71 / 0.6)`): lit things: the streak pill when
  the streak is alive, the next-step tile on a track map.
- **Small halos** (`shadow-glow-select`: `0 0 20px -8px` amber at 55 %, a selected review option or track
  card; `shadow-glow-dot`: `0 0 12px -2px` amber at 70 %, a lit day in the week strip; `shadow-glow-bar`:
  `0 0 10px` amber at 60 %, the review's progress fill).
- **Logo halo** (`bg-halo`: a radial amber wash at 28 %, breathing): behind the logo on entry screens and
  `/comecar`.
- **Green glow** (`shadow-glow-green`: `0 0 24px -6px rgb(111 207 151 / 0.6)`): the right answer the learner
  chose.
- **Sheet** (`shadow-sheet`: `0 -12px 40px rgb(0 0 0 / 0.4)`) and **Float** (`shadow-float`:
  `0 12px 32px rgb(0 0 0 / 0.45)`): the only dark shadows: bottom sheet, floating banner, tooltip.

### Named Rules

**The One Glowing Card Rule.** One glowing card per screen at most. On Hoje, while the news card glows (with its
"Responder as N novas" as the screen's primary button), today's review card steps down to the `default` tone and its
"Começar"/"Continuar" becomes secondary.

**The Light, Not Shadow Rule.** Depth is a surface step; emphasis is amber light. Dark shadows only lift
things that float over the page (sheet, banner, tooltip).

## Shapes

Soft, friendly corners everywhere, larger on containers than on controls, and fully round for small
status shapes.

| Use | Radius | Tailwind |
|---|---|---|
| Cards, dialogs, feedback panels, banners | 16 px | `rounded-xl` |
| Buttons, inputs, options, code, tabs track | 12 px | `rounded-lg` |
| Option number keys, tab triggers | 8 px | `rounded-sm` |
| Bottom sheet top corners | 24 px | `rounded-t-2xl` |
| Pills, chips, streak, progress, icon discs | full | `rounded-full` |

Hairlines are 1 px (`border`), 1.5 px on review options.

## Components

Familiar controls, warmly finished: standard buttons, cards, inputs and sheets from shadcn/ui, themed with
the tokens above, plus a few bespoke pieces where Lume has its own idea (the review option, the flame, the
mastery tiles).

### Buttons

- **Shape:** gently curved (12 px), bold 16 px label, 48 px min height (`sm` and `ghost` 44 px).
- **Primary:** amber with amber ink and the amber glow; hover steps to Deep Amber. One per screen.
- **Secondary:** raised surface with a hairline border; hover lifts the border to `muted-foreground`.
- **Ghost:** amber text, no fill; amber tint on hover; 44 px.
- **Destructive:** red outline and red text; red tint at 10 % on hover.
- **Press / disabled:** press scales to 97 %; disabled at 55 % opacity. `loading` shows a spinner in place of
  the icon and blocks clicks.

### Cards / Containers

- **Corner Style:** 16 px.
- **Background:** `card` by default, `raised` one step up, `glow` with the amber wash and `border-primary/35`.
- **Shadow Strategy:** none at rest; glow only for the main call to action (see Elevation & Depth).
- **Border:** 1 px hairline.
- **Internal Padding:** 24 px, 12 px between children.

### Inputs / Fields

- **Style:** sunken (`background` fill), 1 px hairline, 12 px radius, 48 px tall.
- **Focus:** amber border + 3 px amber tint ring.
- **Error / Disabled:** red border when invalid; 55 % opacity when disabled.

### Chips (Badge)

- **Style:** small uppercase pills, 12 px extra-bold with letter spacing; `default` is amber tint with amber
  text, `outline` is card surface, hairline and muted text.
- **Used for:** the question's concept, "De novo, para fixar", depth labels on the concept sheet.

### Navigation

- Bottom tab bar on phones and tablets (Hoje · Mapa · Código · Agente · Perfil; five equal columns, which fit from 360 px); fixed left `Sidebar` on desktop. The
  active destination is amber with a gliding amber-tint highlight; inactive icons are `muted-foreground`.

### Review option (signature component)

- `OptionButton`: card surface, 1.5 px hairline, 12 px radius, 56 px min height, semibold text with a number
  key (1–5). Selected: amber border, tint and number key. After `Confirmar`: right pulses green (glows if it
  was the learner's pick), wrong shakes red, the right one is revealed, the rest dim to 45 %. Press scales to
  98 %.

### From shadcn/ui (`components/ui`), themed

| Component | Used for | Lume theming |
|---|---|---|
| `Button` | every button | 48 px min height, 12 px radius, bold 16 px; variants `default` (amber + glow), `secondary` (raised + border), `ghost` (amber text, tint on hover, 44 px), `destructive` (red outline), `link`; sizes `default`, `sm` (44 px), `icon` (48), `icon-sm` (40; give it `size-11` where it is a touch target, as the sheet and review close buttons do). Extra props: `icon`, `loading` (spinner, blocks clicks). Press scales to 97 %. |
| `Card` | grouping content | `tone`: `default` (card), `raised`, `glow`. Renders a `section` by default (`as` to change). |
| `Input`, `Label` | forms, via `TextField` | sunken input, amber border + 3 px tint ring on focus, red border when invalid. |
| `AlertDialog` | `ConfirmDialog` for destructive actions | raised panel; rises from the bottom on phones (near the thumb), centred from 600 px. Cancel has focus first; the confirm button keeps the dialog open with a spinner until done. |
| `Drawer` (vaul) | `DetailSheet` on phones: concept details | raised, 24 px top corners, grab handle, drag down to close. |
| `Sheet` | `DetailSheet` on desktop (side panel) | raised, right side, 420 px, slides in 48 px with a fade. |
| `Switch` | "Avisar neste aparelho" | 52×32 track, amber when on, knob slides with a slight overshoot. |
| `Tabs` | segmented control (ChatGPT / Claude / Claude Code; the exercise screen's panels) | sunken track, raised active segment; 44 px triggers; three options fit in one row from 390 px. |
| `Progress` | review progress, today's progress | amber gradient fill growing in width; `glow` for the review. |
| `Badge` | question concept, "De novo, para fixar" | uppercase pills; `default` (amber tint) and `outline`. |
| `DropdownMenu` | the tutor's "⋯" menu | same panel as `Popover` (radius, border, float shadow, fade and zoom), 44 px items with a 16 px muted icon, raised highlight; disabled items read as muted info lines. |
| `Popover` | `TimePicker` from 640 px | raised panel under its trigger, 16 px radius, float shadow; fades and zooms in from 95 % in 200 ms. |
| `Tooltip` | icon-only buttons on pointer devices | raised, 14 px semibold; each tooltip carries its provider. |
| `Skeleton` | tab screens while data loads | raised blocks shaped like the screen, pulsing. |

Toasts (Sonner) are not used: Lume has no toasts. One-line results appear inline (`Notice`) next to the
action that caused them; app-level news (offline ready) uses `UpdateBanner`. A new version is never announced: it applies by itself and the page reloads (during a review or an exercise, once the learner leaves the screen or the tab goes to the background).

### Bespoke (`components/`), and why

| Component | Why it is not a library component |
|---|---|
| `OptionButton` | The heart of the review: select → confirm → pulse/shake/reveal choreography with motion. |
| `StreakFlame` | Brand element; springs when the number changes. |
| `WeekStrip` | Seven lit/unlit dots; no generic equivalent. |
| `MasteryBar`, `MasteryDot` | Mastery colours are a Lume concept. `MasteryBar` takes `className="h-1.5"` for the thin bars on track cards and rows. |
| `TrackCard` | A track in the Mapa list: a link styled like a `Card` with the track's icon tile, title, two-line description, thin mastery bar and counts; "Estudando" badge on chosen tracks. |
| `ConceptTile` | A concept on a track map: a dense tile tinted by mastery, with its depth label; the recommended one is lit. `fresh`: a 10 px amber dot with a page-coloured ring on the top-right corner (outside the mastery dot) when the agent sent it something new; "novo do seu agente" in its label. |
| `TrackPicker` | Controlled multi-select of tracks as toggle cards (`aria-pressed`), with a count ("N de 12 escolhidas", polite live region) and a ghost "Selecionar tudo" button that becomes "Limpar seleção" once every track is on; used by the onboarding and `StudyTracksSheet`. |
| `StudyTracksSheet` | "O que estudar": `TrackPicker` in a `DetailSheet` with "Salvar"/"Cancelar"; opened from Perfil and the Mapa. |
| `CodeBlock`, `Snippet` | Small token highlighter in the Lume palette; snippets add copy and select-all. |
| `TabBar`, `Sidebar` | Navigation with a gliding highlight (bottom on phones/tablets, left on desktop). |
| Glow burst (`ReviewEnd`) | One-off celebratory light. |
| `Logo` | Inline SVG mark, also the PWA icon. |
| `Stepper` | Built from two icon `Button`s; no shadcn stepper exists. |
| `TimePicker` | The "Lembrete" field, in place of `<input type="time">` (whose popup is the system's, light blue on Windows). A field like `Input` with a clock icon and the muted placeholder "Escolher horário"; opens a `Popover` from 640 px and a `Drawer` below it, with chips for 07:00, 12:00, 19:00 and 21:00, an hours listbox (00–23) and a minutes listbox (every 5, plus a saved off-grid minute). 44 px options, chosen one in amber tint; arrows/Home/End move, Tab changes column, Enter or Escape closes; picking a minute or a chip closes too. "Remover horário" clears it. Value `HH:MM` or `''`. shadcn has no time picker. |
| `Disclosure` | A section that opens and closes: a card-like heading button with `aria-expanded`, 56 px tall, an optional quiet description line and a chevron that turns; the content below is `hidden` while closed. Radix has no accordion in the kit and one section needs no more. |
| `NewsCard` (`screens/tabs/`) | "Novidades" on Hoje: a glow card with a 40 px sparkle disc and the title with rolling numbers (`h2`, 20 px); no dismiss button (it stays until everything in it is answered or opened); the new questions' concepts as amber `Badge` chips (max 4, then an outline "+N"); new exercises as `ExerciseRow`s with `fresh`; "Responder as N novas" / "Responder a nova" (primary, whenever there are new questions) and, with exactly one new exercise, "Abrir exercício" (secondary beside it, primary when alone), stacked on phones, side by side from 640 px. |
| `GoalRing` | Today's goal: a 72 px ring (6 px raised track, amber arc with round caps, fills from empty), the done count (`CountUp`) over "de 10" in the middle; `role="img"` with "Meta de hoje: 3 de 10". On Hoje's today card, right of the big number or title. |
| `CountUp` | A number that counts up on mount and rolls when it changes (tabular figures); screen readers get only the final value. Instant under reduced motion. |
| `NewsDot` | The 8 px amber dot (with `shadow-glow-dot`) on the Hoje icon of the tab bar and sidebar while there is unseen news and another tab is open, and on the Código icon while there are unseen new exercises; adds ", novidades" to the link's name. |
| `ExerciseRow` | A coding exercise as a link row (used on Hoje, the Código tab and the concept sheet; `state` is passed to the link, so the Código tab's rows bring "back" there): 32 px amber-tint icon tile, title and a quiet line (tests and last run, or the concept), the state as a `Badge` ("Novo" outline, "Em andamento" amber, "Resolvido" green tint `bg-mastery-green/12 text-mastery-green`) and a chevron. |
| `CodeEditor` (`screens/exercise/`) | CodeMirror 6 themed with the Lume tokens: page background, JetBrains Mono 14 px at 1.6, line numbers in the placeholder colour, amber caret and 22 % amber selection, the same syntax colours as `CodeBlock`, two-space indents, bracket closing and completion. Tab indents (Escape, then Tab, leaves); Ctrl/Cmd+Enter runs. Loaded only with the exercise screen. No library editor component fits the kit. |
| `TestResults`, `ConsoleOutput` (`screens/exercise/`) | The exercise's tests as rows: before a run a grey circle; after, a green check with a `mastery-green/30` border and 6 % tint, or a red cross with the failure message in mono below; the run's error (syntax, load, timeout) above in a red-tinted mono box. The console as a mono `pre` of fixed height (34dvh, at least 11rem, scrolls, the learner can drag it taller) above the tests, so filling it never moves the rows (errors red, warnings yellow). |
| `ExercisePrompt` (`screens/exercise/`) | The agent's prompt as paragraphs, `inline code` and fenced blocks (`CodeBlock`); never HTML. |
| `TutorChat` (`screens/exercise/`) | A chat panel. Header: 40 px round avatar (amber tint, the Lume flame), "Tutor" and the muted "Vê seu código e os testes", a "⋯" `DropdownMenu` ("Limpar conversa", the model as a disabled line, "Trocar chave ou modelo" → `/perfil#ia`). Messages in a `role="log"` list that starts at the bottom when short: the learner's on the right in a `bg-primary/15` bubble (`rounded-2xl`, smaller bottom-right corner, 80 % max), the tutor's on the left on the raised surface with no border (smaller bottom-left corner), a 28 px avatar by the first of each group; 4 px inside a group, 16 px between groups. Code blocks take the bubble's width and scroll sideways. Typing: three pulsing dots before the first word, then a thin amber caret while it streams (both still under reduced motion). "Resposta interrompida" as a small muted label under the bubble; errors as a red-bordered tutor bubble with "Tentar de novo". It follows new content only when already at the bottom, else a round "↓" button shows above the composer. Empty with a key: a greeting bubble and the three quick questions as outline amber pills stacked on the right. Without a key: two tutor bubbles ("Abrir IA no app", "Copiar pedido para o agente") and a disabled composer. Composer: one `rounded-3xl` raised pill with an auto-growing textarea (1 to 6 lines) and a round 44 px amber send button that becomes a round light stop button; Enter sends with a fine pointer, only the button on touch. Rendered by `ExercisePrompt`, never HTML. |
| `AiSettingsCard` (`screens/tabs/`) | "IA no app" in Perfil (`#ia`, scrolls into view when linked): the privacy copy, then either the connect form (provider as three `aria-pressed` toggle cards, a password `TextField` with a link to the provider's key page, a secondary "Conectar" that checks the key by listing models) or the connected view (provider and the masked key `••••abcd` in a small `dl`, a native `select` of models, "Testar" and a destructive "Remover chave" through `ConfirmDialog`). |
| Confetti (`celebrate`, `screens/exercise/`) | `canvas-confetti`, one small burst (80 pieces) in amber, light amber, green and text colours from the success card (the bottom of the screen when the card is hidden) when every test passes; nothing under reduced motion. |
| `Screen`, `AuthLayout` | Layout shells. |
| `Loading`, `TabSkeleton`, `LoadError`, `Notice` | State patterns below. |
| `InstallHint`, `UpdateBanner` | PWA install hint; `UpdateBanner` applies new versions on its own (reload, deferred on review and exercise screens) and shows "works offline" once. |

### Screen patterns

- **Primary action placement.** One primary (amber) button per screen. It sits at the end of the card it
  acts on, full width on phones. In the review it is fixed at the bottom on phones and tablets, within
  thumb reach, and never moves: `Confirmar` (disabled until an option is selected) → `Continuar` in the
  same place. On desktop it sits inline under the options with the keyboard shortcuts beside it.
- **Selection vs. answer.** Tapping an option only selects it (amber border, tint and number key). Right
  and wrong colours appear only after `Confirmar`.
- **Feedback colours.** Green = right (the chosen one glows), red = the learner's wrong pick, the right
  one revealed in green, the rest dimmed to 45 %. Explanation panel tinted green or red at 6 %.
  Text feedback: `text-success` / `text-destructive`, 14 px semibold.
- **Mastery colours.** grey = no questions yet; red = box 0–1 (Começando); yellow = 2–3; green = 4–5
  (only green glows). Always with a text label or legend, never colour alone.
- **Sticky edges.** A sticky header or footer over scrolling content fades into it (a 16 px gradient from its
  own surface) instead of cutting it with a hard line: the review header and footer, the "O que estudar"
  sheet's footer.
- **Empty states.** A glow card with an icon disc (52 px, amber tint), a title, one or two lines of why,
  and the one action that fills it (e.g. "Carregar perguntas de exemplo").
- **Loading.** Tabs: `TabSkeleton` (title + card shapes). Full-screen moments (session check, saving the
  review): the breathing logo. Buttons: `loading` spinner in place of the icon.
- **Errors.** Loading failed: `LoadError` with "Tentar de novo". Action failed: `Notice tone="error"` under
  the action, in plain words of what happened.
- **Destructive actions** always go through `ConfirmDialog`, with "Cancelar" focused.
- **Maps.** The Mapa opens on the list of tracks (`TrackCard` grid; the learner's chosen tracks first under
  "Suas trilhas", the rest under "Outras trilhas"; nothing is ever hidden or locked). A track opens its map
  (`/mapa/:track`): back link, icon tile + title, a progress card and a glowing "Próximo passo" card (the first
  concept with no questions whose prerequisites in the track were started, else the first red/yellow one), then
  the chapters in order, each a numbered `h2` with "3 de 5" and a dense grid of `ConceptTile`s. Tile colours:
  grey = card surface and muted title; red/yellow/green = `border-mastery-<c>/35 bg-mastery-<c>/10` plus an 8 px
  dot; the next step = `border-primary shadow-glow-soft` and a "Próximo" label. Depth is shown as a quiet
  label ("Base", "Essencial", "A fundo") — it describes the concept, never the learner. A tile opens the concept
  sheet (track · chapter line, summary, depth badge with its meaning, mastery, facts, "Vem antes" chips that
  name the other track when they come from one; the chapter part is left out when it repeats the concept's
  title; a grey concept adds one arrow link to where questions come from: "Abrir o Agente" or, in local mode,
  "Importar um pacote" to `/agente#pacote`). Desktop adds a sticky chapter index on the left that
  highlights the chapter in view and scrolls smoothly to the one clicked; below `lg` the same list opens from a
  secondary "Capítulos" button next to "Estudar esta trilha", in a `DetailSheet`, and picking a chapter closes
  it and scrolls there.
- **Connecting an agent (Agente, cloud).** One glowing card with the address of the Lume MCP server in a large
  dashed mono field and the screen's primary button, "Copiar endereço". Beside it, "Como conectar": `Tabs` per
  agent (ChatGPT, Claude, Claude Code), each 2–4 numbered steps (number in a 28 px raised disc), a quiet
  note where the plan or menu varies, and commands in a `Snippet`; then the hairline hint "Depois de conectar,
  peça…". Last, a quiet muted ghost link with a chevron, "Seu agente não aceita entrar com conta?"
  (`aria-expanded`), opens in place the agent keys (create as a secondary button, the new key shown once in its
  highlighted box, list with "Revogar"); closed, nothing loads. No "Modo avançado", no packs. Local mode (only
  for developers self-hosting from the repository): one muted line ("Modo local: você roda o Lume pelo
  repositório…") and a smaller one saying the agent does not see progress or exercise code in this mode (pointing to the README), then the "Como funciona" card (3 icon steps) and "Configurar o Claude" side by side, and the
  pack card (`#pacote`, import / export / sample questions) spanning both columns. No account framing there.
- **Consent (`/oauth/consentir`).** `AuthLayout` with "<app> quer acessar o seu Lume" as the title; one card:
  "Com o seu acesso, ele vai poder:" and a check list (24 px amber-tint discs), a hairline, a shield line in
  muted text for what it can't do, a small muted "Você volta para <host> depois.", then "Permitir" (primary)
  and "Recusar" (secondary), full width, stacked; both show their spinner until the page leaves. The footer
  names the signed-in account. Errors (expired or used request) replace the card with a `Notice`.
- **Choosing what to study.** Asked once, full screen, after entering (`/comecar`; Hoje sends the learner there
  while the choice is `null`): `TrackPicker`, a raised suggestion card ("Usar sugestão": web, CSS, JavaScript),
  "Continuar" (disabled until one is picked) and "Pular por agora" (saves an empty choice). Changed later from
  Perfil ("O que estudar") or the Mapa ("Escolher trilhas"), and per track with "Estudar esta trilha".

- **Exercises (Código, `/codigo`).** "Exercícios de código" with "3 em aberto · 5 resolvidos" under it. Sections
  "Em andamento", "Novos" and "Resolvidos" (latest first), each an `h2` with its count and `ExerciseRow`s whose
  quiet line is "<trilha> · <conceito>" (a "Novo" chip for unseen ones); empty sections are left out. When the
  open exercises span two tracks or more, track chips ("Todas", then each track) filter the lists. A sparkle line
  at the top asks for more when they are running out or all solved ("Você resolveu todos. Peça mais ao seu
  agente."). Never had one: the glow empty state (code icon, what the exercises are, the next-concept nudge,
  "Abrir o Agente"). Hoje's exercises card is always there: up to 3 open rows and "Ver todos os exercícios" (or
  "Ver todos (7)"); all solved, a line and "Ver resolvidos"; never had one, a compact line and the nudge.
- **Coding exercise (`/exercicio/:id`).** Full screen, no tab bar, no page scroll. A thin header with a ghost
  "Conceito" back link (to `/mapa/<track>?conceito=<id>`, which opens that concept's sheet; "Exercícios" to
  `/codigo` when it was opened from the Código tab) and the muted label "Exercício de código". Panels are Radix `Tabs` (arrow keys move between them).
  - **From 1024 px**, two columns. Left: the tabs "Enunciado" | "Console" | "Tutor" over one full-height panel.
    Enunciado scrolls the prompt (concept badge, title, prompt, hints); Console and Tutor are bordered cards (16 px
    radius, card surface) from under the tabs to the bottom of the viewport, each scrolling on its own. All three
    stay mounted. Right: only the editor, filling the column, and under it the pinned action bar: the screen's one
    primary button "Rodar testes" ("Rodando…" with a spinner while a run plays, still pressable), a secondary
    "Recomeçar" (disabled while the code is the starter code; asks with `ConfirmDialog`) on the right, and the run
    summary on the left.
  - **Below 1024 px** the whole screen follows `visualViewport` (so the tutor's composer stays above the on-screen
    keyboard) and the tabs sit under the header: "Enunciado" | "Código" | "Console" | "Tutor", labels only at 14 px.
    It opens on Código when the learner has saved code, on Enunciado the first time. Código is the editor filling
    the space with a run bar pinned above the safe area: "Rodar testes", the short summary ("1/4 passando",
    "Tudo passou", "Não rodou") and "Recomeçar" as a 48 px icon button. Console and Tutor fill the screen.
  - **Run summary** (`RunSummary`): a dot per test (grey before a run, green, red; a thin bar past 12 tests) and
    "3 de 4 testes passando" / "Todos os testes passaram" (green) / "Ainda não rodou"; it opens Console.
  - **Console tab**: a pill badge with the result after the first run ("3/4" red tint, "4/4" green tint). When a
    run starts the screen switches to Console (to play the run; see Overview → Motion), unless the Tutor tab is open with a reply streaming: then Console gets the
    8 px amber dot instead (the Tutor tab gets the same dot for a reply that lands while it is hidden).
  - **Console content**: all passing first shows the glow card (icon disc, "Exercício resolvido!", "Voltar ao
    conceito", or "Voltar para os exercícios" when opened from Código, as its primary button), then `ConsoleOutput` (fixed height), then `TestResults` (each failing test
    has "Perguntar ao tutor", which opens the Tutor tab and asks). Confetti as before. A polite live region reads each run's
    outcome.
  - The editor's box: bordered (16 px radius), a file-name bar (`seu-codigo.js`, the Ctrl + Enter hint from 768 px).
    Hints are a ghost "Dica (1 de 3)" that reveals one card at a time (lightbulb icon).
- **Tutor on the exercise.** The Tutor tab is `TutorChat`: header, messages scrolling on their own, composer
  pinned at the bottom. The conversation lives in the screen, so switching tabs does not stop a reply.
- **Novidades on Hoje.** The news card (`NewsCard`) sits first, above today's card, whenever the agent sent
  something not answered or opened yet (see the spec for what counts). Without news, the same slot holds "Quer
  mais?": a compact `default` card (never glowing; today's card glows then) with the nudge "Peça ao seu agente
  perguntas ou um exercício sobre **Closures**." and an arrow link "Como pedir ao agente" to `/agente`; hidden
  when there are no questions at all (the no-questions card covers it). Copy: "Seu agente preparou 13 perguntas novas e 2 exercícios
  de código"; exercises alone: "2 exercícios de código novos". Hoje's title greets by time of day ("Bom dia, Ana").
  Today's card carries the `GoalRing` on the right; the state cards end with a nudge line (sparkle icon, like the
  exercises' "acabando" line) naming the next concept of the chosen tracks as a link to its sheet: "Quer ir além?
  Peça ao seu agente perguntas sobre o próximo conceito: **Closures**." (goal met), "Sobrou tempo? …" (review
  done), "Um bom momento para aprender algo novo. …" (nothing due), "Para começar, peça ao seu agente perguntas
  sobre **…**." (no questions).
- **Exercises on Hoje.** A card under the review card: "Exercícios de código" with "N em aberto", up to three
  `ExerciseRow`s with the concept as the quiet line, and, when they are running out, a line with a sparkle icon:
  "Seus exercícios estão acabando. **Peça mais ao seu agente.**" (the second sentence links to Agente). Hidden for
  someone who never had an exercise. On the concept sheet, an "Exercícios de código" section (same small uppercase
  heading as "Vem antes") lists the concept's exercises, or says to ask the agent for one.

### Focus, keyboard and semantics

- Focus: every interactive element shows a 2 px amber outline (offset 2 px) on keyboard focus; inputs and
  switches use the 3 px amber tint ring instead. Never remove focus styles without a replacement.
- Icon-only buttons have an `aria-label` (and a tooltip on desktop).
- Keyboard: everything reachable with Tab; dialogs and sheets trap focus and close with Escape; the review
  works with 1–5 (select), Enter (confirm, then continue) and Escape (leave; answers are saved). Enter on the
  review header's close button activates it instead of confirming. Desktop shows these shortcuts beside the
  button.
- Semantics: Radix primitives provide roles (`alertdialog`, `dialog`, `switch`, `tab`, `progressbar`);
  options use `aria-pressed` while selecting and describe the result in their label after confirming;
  live regions announce feedback and copied/saved states. A live region must already be in the DOM before its
  text changes: the review keeps one visually hidden region that receives the result ("Isso mesmo!" / "Quase.
  A certa é: …") after `Confirmar`. Small labels above a title go inside the heading (`<h2><span
  class="block …">Próximo passo</span>…</h2>`) so the heading's name includes them.
- `prefers-reduced-motion` is honoured everywhere (see Overview → Motion).

## Do's and Don'ts

### Do:

- **Do** build new screens from the tokens and components here, and extend this document in the same change
  when something is missing.
- **Do** keep one primary (amber) button per screen, at the end of the card it acts on; in the review, keep it
  in the same place from `Confirmar` to `Continuar`.
- **Do** tint with opacity modifiers of existing tokens (`border-primary/35`, `bg-mastery-red/6`).
- **Do** pair every mastery or right/wrong colour with a label or legend.
- **Do** give every heading with a size utility a `leading-*` utility.
- **Do** keep touch targets ≥ 44 px and keyboard focus visible (2 px amber outline, offset 2 px).
- **Do** show depth ("Base", "Essencial", "A fundo") as a quiet label that describes the concept.
- **Do** write UI copy by the voice rules in [`PRODUCT.md`](../PRODUCT.md) (Brand Commitments → Voice).

### Don't:

- **Don't** add new hex values, CSS modules, inline colours or global CSS beyond tokens, base element rules
  and named `@utility`s.
- **Don't** use toasts; show one-line results inline (`Notice`) or app-level news in `UpdateBanner`.
- **Don't** put more than one glowing card on a screen, or use dark shadows on anything that does not float.
- **Don't** use `mastery-grey` (2.5:1) for text.
- **Don't** colour options right or wrong before `Confirmar`.
- **Don't** hide or lock tracks or concepts on the map, or show levels, scores against other people or labels
  on the learner.
- **Don't** make anything depend on an animation to be understood, or exceed the motion durations above.
- **Don't** stretch the phone column on desktop.
- **Don't** load fonts from a CDN; they are bundled.
