---
name: Lume
version: "1.1"
description: A small warm light that grows with you. Warm, calm study app, light or dark, with a flame mascot.
colors:
  # The designer's palette (apps/web/src/styles/lume/tokens.css, tokens.json).
  coral: "#FF573D"
  laranja: "#FF8500"
  mel: "#FFE38A"
  pessego: "#FFCEAE"
  cacau: "#3D1D10"
  creme: "#FFF6EB"
  acao: "#AD311B"
  sucesso: "#186449"
  noite: "#241815"
  azul: "#377BEB"
themes:
  light:
    background: "#FFF6EB"
    card: "#FFFFFF"
    raised: "#FBEDE0"
    highlight: "#FFEEDD"
    highlight-border: "#FFCEAE"
    note-mark: "#FFE7A8"
    border: "#EED9C5"
    input: "#A88670"
    foreground: "#3D1D10"
    muted-foreground: "#7A5646"
    placeholder: "#85644F"
    primary: "#AD311B"
    primary-strong: "#8E2614"
    primary-foreground: "#FFFFFF"
    accent: "rgb(173 49 27 / 0.08)"
    accent-foreground: "#AD311B"
    ring: "#AD311B"
    destructive: "#B42318"
    success: "#186449"
    mastery-green: "#1F7A52"
    mastery-yellow: "#B07800"
    mastery-red: "#C43D28"
    mastery-grey: "#CDB9A6"
    code-keyword: "#A63A12"
    code-string: "#1D6B45"
    code-number: "#6B3FB8"
    code-comment: "#85695A"
    code-function: "#8A4B00"
  dark:
    background: "#241815"
    card: "#382722"
    popover: "#3F2C26"
    raised: "#46332C"
    highlight: "#50412E"
    highlight-border: "rgb(255 227 138 / 0.35)"
    note-mark: "#584526"
    border: "#55403A"
    input: "#9A7D70"
    foreground: "#FFF6EB"
    muted-foreground: "#D9C2B0"
    placeholder: "#B39A8C"
    primary: "#FFE38A"
    primary-strong: "#FFD65E"
    primary-foreground: "#3D1D10"
    accent: "rgb(255 227 138 / 0.12)"
    accent-foreground: "#FFE38A"
    ring: "#FFE38A"
    destructive: "#FF8A7A"
    success: "#8DE7BB"
    mastery-green: "#6FD6A0"
    mastery-yellow: "#F2C94C"
    mastery-red: "#FF7A66"
    mastery-grey: "#6B554C"
    code-keyword: "#FFB37A"
    code-string: "#A8E0A0"
    code-number: "#D6B8FF"
    code-comment: "#B39A8C"
    code-function: "#FFE38A"
typography:
  wordmark:
    fontFamily: "Fredoka, Arial Rounded MT Bold, sans-serif"
    fontWeight: 700
    letterSpacing: "-0.055em"
    textTransform: lowercase
  screen-title:
    fontFamily: "Fredoka, Arial Rounded MT Bold, sans-serif"
    fontSize: "1.75rem (2rem from 1024 px)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  section-title:
    fontFamily: "Fredoka, Arial Rounded MT Bold, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
  small-title:
    fontFamily: "Fredoka, Arial Rounded MT Bold, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  big-number:
    fontFamily: "Fredoka, Arial Rounded MT Bold, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
  question-prompt:
    fontFamily: "Nunito Sans, Arial, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Nunito Sans, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Nunito Sans, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
  pill:
    fontFamily: "Nunito Sans, Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0.04em"
  code:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "8px"
  md: "10px"
  lg: "14px"
  xl: "20px"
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
    backgroundColor: "{themes.*.primary}"
    textColor: "{themes.*.primary-foreground}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{themes.*.primary-strong}"
  button-secondary:
    backgroundColor: "{themes.*.raised}"
    border: "1px {themes.*.input} at 45 %"
    textColor: "{themes.*.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  button-ghost:
    textColor: "{themes.*.primary}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{themes.*.accent}"
  button-destructive:
    textColor: "{themes.*.destructive}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  card:
    backgroundColor: "{themes.*.card}"
    rounded: "{rounded.xl}"
    padding: "16px (24px from 768 px)"
  card-raised:
    backgroundColor: "{themes.*.raised}"
    rounded: "{rounded.xl}"
  card-highlight:
    backgroundColor: "{themes.*.highlight} fading into {themes.*.card}"
    border: "{themes.*.highlight-border}"
    rounded: "{rounded.xl}"
  input:
    backgroundColor: "{themes.*.background}"
    border: "{themes.*.input}"
    textColor: "{themes.*.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "48px"
  option:
    backgroundColor: "{themes.*.card}"
    border: "1.5px {themes.*.input} at 50 %"
    textColor: "{themes.*.foreground}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
    height: "56px"
  badge:
    backgroundColor: "{themes.*.accent}"
    textColor: "{themes.*.accent-foreground}"
    typography: "{typography.pill}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  badge-outline:
    backgroundColor: "{themes.*.card}"
    textColor: "{themes.*.muted-foreground}"
    typography: "{typography.pill}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  badge-success:
    backgroundColor: "{themes.*.mastery-green} at 12 %"
    textColor: "{themes.*.mastery-green}"
    typography: "{typography.pill}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
---

# Design System: Lume (v1.1)

Product context (users, purpose, voice): [`PRODUCT.md`](../PRODUCT.md). This file is visual only.

## Overview

**Creative North Star: "A Small Warm Light That Grows With You"**

The rules every screen follows. Lume is **a small warm light**: a warm, calm study app, light or dark, with one
character, a little flame that reacts to what the learner does and grows as they learn. Everything moves, but
quickly. When a new screen or component is needed, build it from what is here; when something here is not enough,
extend this document in the same change.

Lume is a tool first: the review, the maps and the settings are working screens built from standard controls the
learner already knows, and the explanation after an answer and the concept sheet are short reading moments inside
them. The identity lives in a few precise things rather than decoration: the creme (or noite) ground, white (or
cacau-brown) surfaces, one action colour (ação in light, mel in dark), the rounded Fredoka titles and the mascot.
Density is generous on phones (one column, thumb-sized controls) and denser only where it helps, as in the grid of
concept tiles on a track map.

Source of truth in code:

- `apps/web/src/styles/lume/` — the designer's files, kept verbatim: `tokens.css` (the palette and fonts as
  `--lume-*`), `theme.css` (their light/dark aliases) and `tokens.json` (the same values, the 18 mascot states with
  their timing and the designer's original copy).
- `apps/web/src/styles/index.css` — Lume's semantic tokens (shadcn names) for both themes, the Tailwind theme, base
  element styles and the named `@utility`s. `src/styles/tokens.test.ts` checks every contrast pair below and that
  `tokens.json` matches `tokens.css`.
- `apps/web/src/components/ui/` — shadcn/ui components, restyled for Lume (we own this code).
- `apps/web/src/components/` — bespoke Lume components built on top, including `mascot/`.
- `apps/web/public/lume/svg/` (animated) and `public/lume/static/` (still) — the mascot's 18 drawings, served as
  files and precached by the service worker.

There is **one styling system**: Tailwind CSS v4 utilities over the tokens below. No CSS modules, no inline colours,
no new global CSS unless it is a token, a base element rule or a named `@utility`.

**Key Characteristics:**

- Two themes, light by default: creme page and white cards, or noite page and cacau-brown cards. "Sistema" follows
  the device.
- One action colour (`primary`): ação (#AD311B) in light, mel (#FFE38A) in dark. It marks the primary action, focus,
  progress and selection.
- Coral, laranja, mel and pêssego are illustration colours: the mascot, the streak ember, sparks, confetti, halos.
  Never body text.
- Mastery colours (grey, red, yellow, green) mean progress, always with a label; identity colours (Cor como mapa)
  mean what a thing is (a module, a kind of content, a screen), always with its icon and name.
- Fredoka 700 for titles, big numbers and the wordmark; Nunito Sans for everything else; JetBrains Mono for code.
- The mascot is the one character: it greets, waits, thinks, cheers and grows (see The mascot).
- Quick, purposeful motion (150–250 ms) that is never required to understand anything.

### Motion

- Quick: **150–250 ms** for state changes and transitions, ease-out `cubic-bezier(0.2, 0.8, 0.2, 1)`
  (`ease-lume`, also the default transition easing). Up to 600 ms only for progress fills and the
  mastery bar; 1.2 s only for the end-of-session burst.
- What moves: tab pages slide 24 px with a fade in the direction of the tapped tab; questions slide 32 px
  out to the left and in from the right; options pulse (right) or shake (wrong) after confirming, and the
  right one pulses when revealed; the streak pill springs when the count changes; the active-tab highlight
  glides (shared layout); progress bars fill from empty; the mascot plays its state (see The mascot); buttons
  press to 97 % (options 98 %).
- **The test run (the exercise's one authored moment).** Results are computed at once; the Console plays them
  like a little game, one test at a time, `clamp(1400 / n, 180, 380)` ms each (`screens/exercise/reveal.ts`). The
  rows go back to a grey ring (old messages collapse), a header reads "Rodando testes… k/n" over a thin bar that
  fills with a spring (green while all resolved tests pass, red while all fail, yellow when mixed). The running
  test shows a spinner, then resolves: a pass draws its check (SVG `pathLength`) on a green disc that pops from
  0.6 with a spring and a soft green flash on the row; a fail pops a red disc with a cross, shakes the row (4 px,
  two cycles, 250 ms) and opens the message and "Perguntar ao tutor" with an animated height. The run summary's
  dots fill in step with a tiny pop; the console output (above the tests, fixed height) fades in after the last
  test. At the end: all passing springs the success card down from above its place, fires the confetti from the
  card and pulses a green glow around the editor; otherwise the screen stays on the last test and the first
  failing test pulses once. While the run plays, the Console follows the test being resolved (the panel keeps a
  stable scrollbar gutter, so its width never changes). The Console tab's badge pops in. A click or tap in the
  Console skips to the end; "Rodar testes" during the reveal skips it and starts a new run (the button keeps its
  width: both labels share one grid cell). The live region speaks once, at the end.
- On the exercise screen the tab highlight is one pill that slides between tabs (`layoutId`), and the incoming
  panel slides 14 px from the side of its tab with a fade (240 ms). The tutor's bubbles enter with a fade and an
  8 px rise (the learner's from the right, 16 px) on a soft spring; the history already there does not animate,
  and a reply keeps its bubble from the typing dots to the finished text. The typing dots wave; unread dots and
  badges pop in; the quick-reply chips stagger in and fade out when one is chosen; the "↓" button scales in and
  out. Hints open their room and fade in; "Recomeçar" fades the starting code in. On Hoje the exercises card rises
  in with the other cards, then its rows, the "acabando" nudge and the "Ver todos" link one after another; the
  Código tab's headings and rows rise in one after another (Hoje's pattern, first visit in a session only); the
  concept sheet's exercise rows stagger in; an `ExerciseRow`'s state pill crossfades when it changes, and on hover
  the row's surface (not the link) lifts 2 px.
- **Hoje is alive, calmly.** The first time Hoje opens in a session its cards rise in one after another (10 px,
  300 ms, 60 ms apart); later visits and re-renders do not replay it. Key numbers count up from 0 when they appear
  and roll to a new value when it changes (`CountUp`, 600 ms like a progress fill): the due count, the goal ring's
  centre, the week's study days, the "dominados" count, the news card's numbers. The goal ring fills from empty
  (600 ms). The icon of a state card (no questions, "Tudo em dia", the news sparkle) springs in once. The mascot in
  the header plays its stage's entrance once. No confetti.
- **News arriving.** The news card rises in on its own when the agent's first item lands while Hoje is open; when it
  is already there its numbers roll up and new chips pop in, and "Quer mais?" (below the day's cards) goes away. When
  the last new item is answered or opened, the card fades and closes its room (220 ms) and "Quer mais?" returns. The nav dot and a tile's dot pop in with the spring and shrink away.
- Nothing loops forever except spinners, the typing dots, the caret and the mascot's looping states (`oi`,
  `focado`, `pensando`, `pausa`, `carregando`), which stop when the tab is hidden, when "Animações do mascote" is
  off, and under reduced motion. What the learner is reading or typing does not move.
- On desktop, page transitions are a fade with an 8 px rise (180 ms) instead of sliding the whole page sideways
  under the sidebar. Questions in the review still slide.
- `motion` (Framer Motion) for choreography and anything interruptible; CSS transitions / `tw-animate-css` for
  component states (dialog, sheet, tooltip, switch, hover); the mascot's own animation is inside its SVG.
- **Reduced motion**: `MotionConfig reducedMotion="user"` turns off transforms in motion components, and a global
  rule shortens CSS animations and transitions to 1 ms. The mascot shows its still drawing. Nothing may depend on an
  animation to be understood. Under reduced motion a test run shows all its results together with a quick fade (no
  reveal, no shake, no confetti), and tab changes are instant.

**The Quick Light Rule.** Every state change lands in 150–250 ms; only progress fills and counting numbers (600 ms),
the mascot's one-shot states (0.5–1 s, see `tokens.json`), the end-of-session burst (1.2 s) and the test run's reveal
(about 1.4 s, skippable) take longer, and `prefers-reduced-motion` is honoured everywhere.

## Themes

Two themes from the same semantic tokens. Light is the default; dark is `[data-lume-theme='dark']` on `<html>`
(plus the `.dark` class and `color-scheme`, so native controls and scrollbars follow). Tailwind's `dark:` variant
follows that attribute, not only the system preference.

- **Choosing.** Perfil → Configurações → **Aparência** → Tema: Sistema (default, follows `prefers-color-scheme` live),
  Claro, Escuro. Three `aria-pressed` toggle buttons. Kept on the device only (`localStorage` key `lume:appearance`),
  never in the account.
- **No flash.** An inline script in `index.html` reads the setting and applies the theme, `color-scheme` and the
  `theme-color` meta (creme #FFF6EB / noite #241815) before the first paint; `lib/appearance.ts` keeps it in step
  afterwards (`watchAppearance`, `useAppearance`, `useTheme`).
- **What changes per theme.** Only token values: the surfaces, the action colour (ação ↔ mel), the mastery and code
  colours, the shadows (soft warm drop shadows in light, a quiet mel halo in dark) and the halo behind the mascot.
  Components never branch on the theme, with three exceptions that need real values: the code editor (CodeMirror's
  theme is swapped through a `Compartment`), the mastery dot's glow (dark only, via `dark:`) and a base's diagram
  (Mermaid's theme variables are read from the tokens when it draws, and it draws again when the theme changes).
- The PWA manifest, icons and the legal pages (`public/privacidade`, `public/termos`) use the light palette; the
  legal pages follow `prefers-color-scheme` on their own.

## Colors

The designer's palette in `tokens.css`, aliased per theme in `theme.css`, then mapped to semantic names (shadcn's, so
its components theme themselves) in `index.css`. The Tailwind name of each token is in backticks; values are
light / dark.

### Palette (illustration and accents)

- **Coral** #FF573D, **Laranja** #FF8500, **Mel** #FFE38A, **Pêssego** #FFCEAE: the mascot's colours. Available as
  `lume-coral`, `lume-laranja`, `lume-mel`, `lume-pessego` for sparks, the streak ember, confetti and halos. Never
  for body text (coral and laranja fail 4.5:1 on creme; mel is the dark theme's action colour, where it passes).
- **Cacau** #3D1D10 (light text, ink on mel), **Creme** #FFF6EB (light page, dark text), **Noite** #241815 (dark
  page), **Ação** #AD311B (light action), **Sucesso** #186449 (light success), **Azul** #377BEB (in the palette for
  the "chama azul" stage's drawing; not used in UI).

### Action

- **Primary** (`primary`, ação #AD311B / mel #FFE38A): the primary action, focus rings (`ring`), progress, the
  selected option, text links.
- **Primary strong** (`primary-strong`, #8E2614 / #FFD65E): hover of the primary button.
- **Ink on primary** (`primary-foreground`, white / cacau).
- **Tint** (`accent`, ação at 8 % / mel at 12 %): hover of ghost buttons, active tab highlight, icon discs, the
  default badge, the selected option. `accent-foreground` is ação / mel.

### Neutral

- **Page** (`background`, creme / noite). Also the sunken fill of inputs, code and segmented tracks.
- **Surface** (`card`, white / #382722): cards and option buttons. `popover` is white / #3F2C26.
- **Raised** (`raised`, also `secondary`, `muted`; #FBEDE0 / #46332C): one step off: secondary buttons, chips,
  sheets' insides, empty tracks, `kbd`.
- **Highlight** (`highlight` #FFEEDD / #50412E with `highlight-border` pêssego / mel at 35 %): the one highlighted
  card of a screen, through `surface-highlight` (the tint fading into the card).
- **Border** (`border`, #EED9C5 / #55403A): decorative hairlines between surfaces.
- **Input** (`input`, #A88670 / #9A7D70): the edge of a field or an unchecked control, 3:1 against the page
  (options and secondary buttons use it at 45–50 %).
- **Text** (`foreground`, cacau / creme). **Muted** (`muted-foreground`, #7A5646 / #D9C2B0): secondary text, hints,
  inactive icons. **Placeholder** (`placeholder`, #85644F / #B39A8C): placeholder text only.

### Feedback and mastery

- **Destructive** (`destructive`, #B42318 / #FF8A7A): destructive actions and error text; `destructive-foreground`
  is the ink on a red fill.
- **Success** (`success`, sucesso #186449 / #8DE7BB): success text; `success-foreground` is the ink on a green fill.
- **Mastery** (`mastery-green` #1F7A52 / #6FD6A0, `mastery-yellow` #B07800 / #F2C94C, `mastery-red` #C43D28 /
  #FF7A66, `mastery-grey` #CDB9A6 / #6B554C): mastery of a concept (see Components → Screen patterns). Graphics, 3:1
  or more on card and page; grey is deliberately quiet ("nothing yet").

### Code syntax

`code-keyword`, `code-string`, `code-number`, `code-comment`, `code-function` (values in the frontmatter), on the
page colour, in `CodeBlock` and the CodeMirror editor. All ≥ 4.5:1, the comment included.

### Note highlight

`note-mark` (a soft mel in light, mel dimmed toward cacau in dark) is the background of a kept passage (`<mark>` in
`LessonBody`) and, at 45 %, the tint of a quoted note (`NoteQuote`). Text and code colours keep 4.5:1 on it, except
`code-comment`, which keeps 3:1.

### Contrast (checked by `src/styles/tokens.test.ts`)

| Pair | Light | Dark |
|---|---|---|
| Text on page | cacau on creme 14.21:1 | creme on noite 16.14:1 |
| Ink on primary | white on ação 6.50:1 | cacau on mel 12.02:1 |
| Primary as text on page | ação on creme 6.07:1 | mel on noite 13.65:1 |
| Muted text on card / page | 6.94:1 / 6.47:1 | 8.30:1 / 10.11:1 |
| Placeholder on the field | 4.99:1 | 6.51:1 |
| Code colours on page | ≥ 4.5:1 | ≥ 4.5:1 |
| Text and code on `note-mark` | ≥ 4.5:1 (code comment ≥ 3:1) | ≥ 4.5:1 (code comment ≥ 3:1) |
| Input edge, focus ring, mastery colours (graphics) | ≥ 3:1 (input 3.33:1) | ≥ 3:1 (input 3.74:1) |
| Identity inks (module, kind, screen) on page, card, raised, highlight, popover and their tint | ≥ 4.5:1 | ≥ 4.5:1 |
| Identity marks (icons, logos, bars) on the same grounds | ≥ 3:1 | ≥ 3:1 |

Every text pair passes WCAG AA 4.5:1 and every control, focus and mastery colour 3:1 in both themes; the test fails
the build if a token change breaks one. `mastery-grey` is decoration (no requirement) and never text.

Browser surfaces follow the palette (`@layer base`): text selection is the action colour at 18 % / 30 % with
`foreground` text, the caret is `primary`, scrollbars are thin `border`-coloured thumbs.

### Named Rules

**The One Action Colour Rule.** `primary` is the only *action* colour in the UI. It marks the primary action, focus,
progress, selection and links. The identity colours (Cor como mapa) say what a thing is, never what to do. The palette's warm colours belong to the mascot and its
small companions (ember, sparks, confetti, halo).

**The No New Hex Rule.** Use opacity modifiers for tints of these (`border-primary/35`, `bg-mastery-red/6`), never
new hex values outside the token blocks (the identity colours of Cor como mapa are tokens, checked like the rest). The palette is the designer's: change it in `tokens.css` and `tokens.json` together.

**The Never Colour Alone Rule.** Mastery and right/wrong colours always come with a text label, a legend or an icon.

## Cor como mapa

Lume used to be one colour, so every screen looked like every other one and a learner had to read everything to know
where they were. Colour is now a **map**: surfaces stay calm (creme / noite, white / cacau), and small, consistent
identity marks say *what a thing is* at a glance. The same thing has the same colour everywhere, and a colour never
stands alone: the logo or icon and the name are always beside it.

Three systems, all in `styles/index.css` (both themes) and exposed as Tailwind colours. Each id has three tokens:

- **mark** (`--module-js`, `text-module-js`, `bg-module-js`): icons, logos, accent bars. 3:1 on the page, card,
  raised, highlight, popover and its own tint.
- **soft** (`--module-js-soft`, `bg-module-js-soft`): the tinted ground of an icon disc or chip (the mark mixed about
  14 % over white in light, 22 % over the cacau card in dark), a solid hex so its contrast can be checked.
- **ink** (`--module-js-ink`, `text-module-js-ink`): text in the colour. 4.5:1 on the same grounds.

Ids are dynamic (a track, a step kind) and Tailwind only sees whole class names, so the classes are spelled out once
in `lib/identity.ts` (`MODULE_TINTS`, `KIND_TINTS`, `AREA_TINTS`, each `{ mark, ink, soft, fill, edge }`). Never build
a class name from an id. `src/styles/tokens.test.ts` checks every ink and mark below in both themes.

### 1. Modules

Every one of the 13 tracks has its colour, from its technology's own hue tuned for the warm surfaces (JavaScript is a
greener lemon than mel, so it never reads as the action colour; Testes is a yellow-green apart from mastery green; Git
is a crimson apart from the web's orange-red). Real technologies show their **real logo** (single colour,
`currentColor`, 24 × 24, path data from [Simple Icons](https://simpleicons.org), CC0, in `lib/trackLogos.ts`; the names
and logos are trademarks of their owners, used only to identify the technology); the others keep their lucide icon
(`lib/trackIcons.ts`). `ModuleIcon` draws either, on its soft disc or bare.

| Id (mark) | Token | Light: mark / soft / ink | Dark: mark / soft / ink |
|---|---|---|---|
| web (HTML5 logo) | `module-web` | #d9560e / #fae7dd / #b4470c | #ff9d5c / #64412f / #ffa163 |
| css (CSS3 logo) | `module-css` | #8a3fc8 / #efe4f7 / #8a3fc8 | #c79bff / #574153 / #cca4ff |
| js (JavaScript logo) | `module-js` | #8a8600 / #efeedb / #716e00 | #f0ec5a / #60522e / #f0ec5a |
| browser (lucide AppWindow) | `module-browser` | #0d8077 / #ddedec / #0c766d | #4fd1c1 / #3d4c45 / #4fd1c1 |
| ts (TypeScript logo) | `module-ts` | #2a6cc0 / #e1eaf6 / #2969ba | #6fa8f0 / #44434f / #83b4f2 |
| react (React logo) | `module-react` | #0a87ad / #ddeef4 / #087393 | #61dafb / #414e52 / #61dafb |
| git (Git logo) | `module-git` | #cf2e4a / #f8e2e6 / #c32b46 | #ff7a8c / #643939 / #ff92a1 |
| tools (lucide Wrench) | `module-tools` | #5a6f8a / #e8ebef / #576c86 | #a6b6cc / #504647 / #a9b8ce |
| testing (Vitest logo) | `module-testing` | #5e8c0a / #e8efdd / #4f7608 | #b5e04a / #54502b / #b5e04a |
| backend (Node.js logo) | `module-backend` | #2f6b2a / #e2eae1 / #2f6b2a | #5fae55 / #41452d / #81bf79 |
| devops (Docker logo) | `module-devops` | #4c5bd4 / #e6e8f9 / #4c5bd4 | #9aa6ff / #4e4353 / #a4afff |
| craft (lucide Hammer) | `module-craft` | #a5582c / #f2e8e1 / #a0552b | #e0a070 / #5d4233 / #e3aa7e |
| career (lucide Briefcase) | `module-career` | #b8358f / #f5e3ef / #b2338b | #f58fd0 / #623e48 / #f698d4 |

Where: Mapa track cards (icon disc and a 3 px line along the top edge), the module screen's header (48 px disc and a
short line over the title), the chapter index's chapter in view, concept tiles (a 3 px line on the left edge when
something is prepared; "Você está aqui" keeps `primary`), the concept sheet's "MÓDULO · CAPÍTULO" line, `ModuleChips`,
`TrackPicker`, Hoje's "Sua trilha" rows and the module name in its path card, "Continuar de onde parei", `ModuleBadge`
(the review's, the base's and the exercise's "Módulo · Conceito"; the Novidades concept chips), `PathSteps` and
Anotações group headers, the Código tab's filter chips and the logo that leads each `ExerciseRow`'s quiet line.
The track cards' bar stays the mastery bar (it shows progress by mastery, not the module).

### 2. Kinds of content

| Id (mark) | Token | Light: mark / soft / ink | Dark: mark / soft / ink |
|---|---|---|---|
| Base (BookOpen) | `kind-lesson` | #2f64d6 / #e2e9f9 / #2e62d2 | #8fb0ff / #4b4553 / #95b4ff |
| Exercício (CodeXml) | `kind-exercise` | #0a7f86 / #ddedee / #09757b | #4fd3d0 / #3d4d48 / #4fd3d0 |
| Pergunta / revisão (MessageCircleQuestion) | `kind-review` | = primary / #f4e2df / = primary | = primary / #645039 / = primary |
| Anotação (NotebookPen) | `kind-note` | #a06a00 / = note-mark / #905f00 | #ffd96a / = note-mark / #ffd96a |
| Reforço (RefreshCw) | `kind-reinforce` | #d8571c / #fae7df / #b34817 | #ffa06a / #644232 / #ffa36e |
| Agente (Sparkles) | `kind-agent` | #7a52d9 / #ece7fa / #7650d2 | #b9a2ff / #544253 / #bea9ff |

Where: `KindIcon` is the left disc of every step and exercise row (`ExerciseRow`, `PathSteps`, the concept sheet's base
row, `PathBar`'s step, Hoje's path card, "Continuar de onde parei"), Hoje's exercises card title and review cards; the
concept tile's base and exercise marks; the base's and the exercise's header labels ("Base do conceito", "Exercício de
código"); "Reforço" (`ReinforceBadge`, wherever it shows); the agent's sparkle on every request box, nudge line,
the Novidades disc and the "Seu agente de IA" row; the note quote's left rule. **In one row the kind colours the left
disc; the module is a small logo or a coloured name**, never a second disc.

### 3. Screens

Each main screen has one accent: `Screen`'s `area` puts a 40 px round icon disc in its colour beside the title, and
the sidebar and tab bar draw the active item's icon in it (inactive icons stay muted, the label stays `primary`). Hoje
and Perfil use the review's colour (the flame's), Código the exercise's, Anotações the note's, Seu agente the agent's;
Mapa, Trilhas (and the trail cards' icon) and Configurações have their own:

| Id (mark) | Token | Light: mark / soft / ink | Dark: mark / soft / ink |
|---|---|---|---|
| Mapa | `area-map` | #8a6a55 / #efeae7 / #826450 | #d9b8a0 / #5b473e / #d9b8a0 |
| Trilhas | `area-trails` | #c25e00 / #f6e8db / #a75100 | #ffb066 / #644531 / #ffb066 |
| Configurações | `area-settings` | #63707d / #e9ebed / #5f6c78 | #b4bfca / #534847 / #b4bfca |

Hoje passes `area`, but its mascot already leads the header, so no disc is drawn there (One Flame Rule).

### Named Rules

**The Colour As A Map Rule.** A colour means one thing everywhere: a module, a kind of content or a screen. Use the
tint of what the thing *is* (`MODULE_TINTS[track]`, `KIND_TINTS[kind]`), never a colour picked for looks.

**The Logo And Name Rule.** An identity colour always travels with its logo or icon and its name. Thirteen hues cannot
all stay apart for every kind of colour vision; the icon and the name carry the meaning.

- **Do** put the kind on the left disc and the module as a small logo or coloured name in the same row.
- **Do** use `ink` for text, `mark` for icons and bars, `soft` for discs and chips.
- **Do** keep one accent per screen header, and keep "Você está aqui", the primary button and focus in `primary`.
- **Don't** fill cards or whole surfaces with an identity colour, or put two identity discs in one row.
- **Don't** use a mark as text (only the ink reaches 4.5:1), or build class names from ids.
- **Don't** draw a logo that is not the technology's real mark; without one, use the lucide icon.

## Typography

**Display Font:** Fredoka 700 (with Arial Rounded MT Bold, sans-serif): titles, big numbers, the wordmark.
**Body Font:** Nunito Sans (with Arial, sans-serif), 400 and 700.
**Mono Font:** JetBrains Mono 400 (with ui-monospace, monospace), for code only.

**Character:** a round, friendly display face for the few things that speak loudest, a clear humanist sans for
reading, a quiet monospace for code.

- Bundled with `@fontsource` (Latin and Latin Extended; `src/styles/fonts.ts`). No font CDN. All three are under the
  SIL Open Font License 1.1 (credited in the README).
- Body: 16 px, line height 1.5. All size utilities keep 1.5; headings set a tighter one.
- `h1`–`h3` are Fredoka 700 by default (`@layer base`); `font-display` puts Fredoka on anything else (big numbers,
  the evolution stage name). The wordmark is `font-brand`: Fredoka 700, -0.055em, always lowercase "lume".

### Hierarchy

| Role | Size | Font, weight | Line height | How |
|---|---|---|---|---|
| Screen title (`h1`) | 28 px (`text-xl`), 32 px from 1024 px | Fredoka 700, -0.01em | 1.2 / 1.25 | the element |
| Section / card title (`h2`) | 20 px (`text-lg`) | Fredoka 700 | 1.3 | the element |
| Small title (`h3`) | 16 px | Fredoka 700 | 1.5 | the element |
| Question prompt | 22 px (26 px on desktop) | Nunito Sans 700 | 1.3 | `text-[1.375rem] leading-[1.3]` |
| Lesson title (`h1` on `/licao`) | 24 px, 28 px from 1024 px | Fredoka 700 | 1.25 | `text-[1.5rem] leading-[1.25] lg:text-[1.75rem]` |
| Lesson body (`LessonBody`) | 16 px | Nunito Sans 400 | 1.65 | `text-base leading-[1.65]`; subtitles 18 px (`text-[1.125rem] leading-[1.35]`), inline code 0.9em, code blocks 14 px |
| Entry wordmark | 40 px | Fredoka 700 (`font-brand`) | 1 | `AuthLayout` |
| Big numbers (today's count, score) | 48 px / 36 px | Fredoka 700 (`font-display`) | 1 | arbitrary size, `text-primary` |
| Body | 16 px (`text-base`) | Nunito Sans 400 | 1.5 | |
| Labels, hints, meta | 14 px (`text-sm`) | Nunito Sans 400–700 | 1.5 | labels bold |
| Pills, tab labels, weekdays | 12 px (`text-xs`) | Nunito Sans 700 | 1.5 | pills uppercase, tracking 0.04–0.08em |
| Code | 14 px (snippets 13 px) | JetBrains Mono 400 | 1.6 | `font-mono` |

### Named Rules

**The Leading Pair Rule.** A heading that gets a size utility must also get a `leading-*` utility (utilities beat
the element rule).

**The Display Is Rare Rule.** Fredoka is for titles, big numbers, the wordmark and the stage name. Paragraphs,
buttons, options and labels stay in Nunito Sans.

## Layout

- 4 px grid (Tailwind's spacing scale): 4, 8, 12, 16, 24, 32, 48 (`tokens.json` → `spacing`).
- Screen padding 16 px sides, 32 px top. Cards: 16 px padding on phones, 24 px from 768 px; 12 px between
  children, 16 px between cards.
- Content column `max-w-content` (480 px) on phones; wider layouts below.

### Touch targets

Touch targets ≥ 44 px (buttons 48, options 56, tab bar items full height, close buttons 44 with padding around).

### Responsive

Same routes at every size; the layout changes at two breakpoints (Tailwind `md` = 768 px, `lg` = 1024 px). In
code, `useIsDesktop()` (`lib/useMediaQuery.ts`) mirrors `lg` for the few places that render differently.

| Width | Navigation | Content |
|---|---|---|
| < 768 px (phones) | bottom tab bar | one column, max 480 px, safe-area insets respected |
| 768–1023 px (tablets) | bottom tab bar (640 px wide) | one column, max 640 px; Mapa track cards in two columns, concept tiles in three; bottom sheets 640 px |
| ≥ 1024 px (desktop) | fixed left `Sidebar` (256 px): the logo (the mascot saying hi + wordmark, 40 px), the five destinations with labels, active one in the action colour with a gliding tint, install hint and streak at the bottom; the update banner floats above them | page centred in the remaining width at its own max width |

Desktop layouts — use the space, never stretch a phone column:

- **Hoje** (max 1040): the header carries the mascot (60 px on phones, 72 px on desktop) beside the greeting; two
  columns — the week strip first, right under the greeting, then the news card when there is news, today's card, the
  "Sua trilha" card, the exercises card and "Quer mais?" when there is no news on the left; a 360 px column on the right
  with "Sua trilha · <nome>" (one row per module of the trail: icon, thin bar, "12/225", linking to its map) or, with no chosen
  tracks, the overall summary "Seu progresso" (colour bar, counts), then "Ver a trilha" and the next reviews. With no questions
  yet, the right column explains how Lume works. The streak moves from the header to the sidebar.
- **Mapa** (max 1120): the total-progress card and "Continuar de onde parei" full width, then the chosen track cards
  in three columns (two on tablets). A track map puts the progress and "Próximo
  passo" cards side by side (from tablets), then a 220 px sticky chapter index beside the chapters, whose tiles flow
  in four columns (two on phones, three on tablets); concept details open in a right-side panel (`Sheet`) instead of
  a bottom sheet.
- **O que você quer estudar?** (`/comecar`, no sidebar, like the review): a centred column (480 / 640 / 880 px) with
  the curious mascot on its halo, the suggestion card and the track cards in one, two or three columns. "Continuar"
  and "Pular por agora" sit fixed at the bottom on phones and tablets, inline at the end on desktop.
- **Revisão** (max 840, no sidebar — it is a focused moment): progress and close on top; the mascot sticky in a
  left column (96 px); options in one column; `Confirmar`/`Continuar` inline right under the options (not fixed to
  the bottom), next to the visible shortcuts ("1–5 para escolher · Enter para confirmar · Esc para sair"); the
  explanation follows. Prompt 26 px. On phones the mascot (56 px) sits in the header row. A ghost round back arrow
  (`ChevronLeft`, "Ver a pergunta anterior") sits right after the X; it opens the questions already answered in this
  session, read-only: a muted "Revendo uma pergunta que você já respondeu." line, the options with the learner's
  pick and the right one coloured, the explanation always open, and the counter showing that question's number. The
  action becomes "Próxima" and, at the last one, "Voltar para a pergunta atual" (shortcuts "← anterior · → ou Enter
  próxima"); going back slides in from the left. The arrow is dimmed when there is nothing earlier, and the live
  question keeps its unconfirmed pick meanwhile. Code blocks fit normal snippets (≤ ~75 columns) without horizontal
  scroll. Once answered (and when looking back), a secondary "Conversar com o tutor" (`MessageCircle`) closes the
  feedback card; it opens the tutor chat in a right-side `Sheet` (460 px) on desktop and an 85dvh `Drawer` on phones.
- **Código** (max 880): one column of `ExerciseRow`s under section headings; no second column.
- **Seu agente / Configurações** (max 880): two columns where it helps (on the agent screen, the address card on the
  left and "Como conectar" on the right; on Configurações, the full-width "Seu agente de IA" row first, then Lembrete,
  Aparência and IA no app on the left, Seus dados, Conta and Sobre on the right); wide cards (the pack card in local
  mode) span both.
- **Perfil** (max 640): one centred column: "Sua chama", the name and goal form, "O que estudar" and the Anotações
  row; the gear "Configurações" (a 48 px round ghost icon button) beside the title.
- **Entry screens** (and the OAuth consent screen): the centred card under the waving mascot on its halo and the
  "lume" wordmark, 480 px.

Desktop behaviour:

- Page transitions: see Overview → Motion.
- Hover states on everything clickable (tint or border step); text links underline on hover.
- Focus rings as in Components → Focus, keyboard and semantics.
- Icon-only buttons get a tooltip.

### Named Rules

**The No Stretched Phone Rule.** On desktop, use the space with real columns and a sidebar; never stretch the
480 px phone column.

## Elevation & Depth

Depth comes from surface steps (`background` → `card` → `raised`) and a few soft shadows. The shadow tokens are the
same names in both themes with different values: soft warm drop shadows (cacau and ação at low alpha) in light, a
quiet mel halo in dark, where drop shadows would not show.

### Shadow Vocabulary

- **Glow** (`shadow-glow`): the primary button and the highlighted card.
- **Soft glow** (`shadow-glow-soft`): lit things: the next-step tile on a track map, the lit streak pill.
- **Small halos** (`shadow-glow-select`: a selected option, track card or appearance button; `shadow-glow-dot`: a
  lit day in the week strip, the news dot; `shadow-glow-bar`: the review's progress fill, dark only).
- **Green glow** (`shadow-glow-green`): the right answer the learner chose.
- **Highlight** (`surface-highlight` + `border-highlight-border`): the one card holding the screen's main call to
  action — a pêssego tint in light, a mel tint in dark.
- **Halo** (`bg-halo`: a radial wash of `--halo`, pêssego in light, mel in dark): behind the mascot on entry screens,
  `/comecar`, the end of a review and the evolution celebration.
- **Sheet** (`shadow-sheet`) and **Float** (`shadow-float`): things that float over the page: bottom sheet, floating
  banner, tooltip, popover.

### Named Rules

**The One Highlighted Card Rule.** One highlighted card per screen at most. On Hoje, while the news card is
highlighted (with its "Responder as N novas" as the screen's primary button), today's review card steps down to the
`default` tone and its "Começar"/"Continuar" becomes secondary.

**The Soft Shadow Rule.** Depth is a surface step; emphasis is the action colour or the highlight. Strong shadows
only lift things that float over the page (sheet, banner, tooltip).

## Shapes

Soft, friendly corners everywhere, larger on containers than on controls, and fully round for small status shapes.
The two designer radii are `--lume-card-radius` (20 px) and `--lume-control-radius` (14 px, `--radius`).

| Use | Radius | Tailwind |
|---|---|---|
| Cards, dialogs, feedback panels, banners | 20 px | `rounded-xl` |
| Buttons, inputs, options, code, tabs track | 14 px | `rounded-lg` |
| Option number keys, tab triggers | 8 px | `rounded-sm` |
| Bottom sheet top corners | 24 px | `rounded-t-2xl` |
| Pills, chips, streak, progress, icon discs | full | `rounded-full` |

Hairlines are 1 px (`border`), 1.5 px on review options.

## The mascot

Lume's one character: a small flame (coral, laranja, mel and pêssego) drawn by the designer in 18 states. Each state
is an SVG in two versions with the same name: `public/lume/svg/<id>.svg` (animated with CSS inside the SVG) and
`public/lume/static/<id>.svg` (the still pose). The drawings are never edited; the app only chooses, sizes and times
them. The favicon is `static/oi.svg`; the PWA icons are generated from it (`npm run generate:icons`).

### `LumeMascot` (`components/mascot/LumeMascot.tsx`)

```tsx
<LumeMascot state="acerto" size={96} eventKey={answerId} />
```

| Prop | Default | Meaning |
|---|---|---|
| `state` | — | One of the 18 ids (`MASCOT_STATES` in `mascotStates.ts`); anything unknown falls back to `oi`. |
| `size` | 96 | Width and height in px (fixed, so nothing shifts while it loads). |
| `motion` | `'auto'` | `'off'` always shows the still drawing (lists, the stage grid, the tutor's avatar). |
| `eventKey` | — | Replays a one-shot state when it changes (a new answer, a new stage). The same key never replays. |
| `alt` | `''` | Decorative by default (the text beside it carries the meaning). Give an `alt` only when the mascot is the only carrier, or is a link (then the link has the `aria-label`). |
| `preload` | — | Eager loading for the first screen's mascot. |

It renders an `<img>` (`decoding="async"`) from `import.meta.env.BASE_URL`. It animates only when **all** hold:
`motion` is not `off`; the learner's "Animações do mascote" is on; the device does not ask for reduced motion; the
page is visible. Otherwise it shows the still drawing. A one-shot plays once per `eventKey` (the URL gets `?e=<key>`
and the `<img>` a new React key, so the browser restarts the SVG's animation; the service worker ignores the `e`
parameter, so replays work offline); after it plays, a hidden-and-shown tab or a re-render does not replay it.
Looping states stop while the tab is hidden.

**Animações do mascote** (Configurações → "Aparência"): a `Switch`, on by default, kept on the device
(`localStorage` `lume:mascot-motion`). Off, every mascot is still. Under reduced motion it is disabled and reads
"Desligadas: seu aparelho pede menos movimento."

### States and where they appear

Timing from `tokens.json` (`ms`, loop or one-shot). The "copy" column is the designer's example line; the app's own
copy is next to each use.

| State | Timing | Designer's copy | Used for |
|---|---|---|---|
| `oi` | 3.4 s loop | Vamos começar? | Entry screens (96, on the halo), the logo (still), empty states (80), "Nada para revisar" (80), Hoje before the first answer, the tutor's avatar (still, 32 / 44), the favicon and PWA icons. |
| `curioso` | 0.62 s once | O que esse código retorna? | A new question in the review (until an option is picked); `/comecar` (80); the Mapa with an empty path and with no chosen tracks (80); the empty "Anotações" (80). |
| `focado` | 4 s loop | Uma pergunta por vez. | The review once an option is picked; the exercise while the learner writes. |
| `pensando` | 2.3 s loop | Vamos por partes. | Saving an answer that takes over 400 ms; a test run or a tutor reply in progress; the Código empty state (80). |
| `acerto` | 0.68 s once | Você acertou! | A right answer; all tests passing; a review end with at least half right (128). |
| `revisar` | 0.56 s once | Tente acompanhar o valor de i. | A wrong answer; a run with failing tests. Kind, never sad. |
| `dica` | 0.65 s once | Observe a condição do laço. | Each hint revealed on an exercise. |
| `conquista` | 0.95 s once | Trilha concluída! | The end of the review that met today's goal (160, on the halo; once per session); the end of what is ready on the Mapa (80; once per path end, still afterwards). |
| `pausa` | 4.9 s loop | Seu progresso continua aqui. | Reserved for a paused state (not used yet). |
| `retorno` | 0.8 s once | Que bom ter você de volta! | Hoje after 3 or more days away (once per day, with "Que bom ter você de volta!"); the review when the learner comes back after 2 minutes away. |
| `carregando` | 1.4 s loop | Preparando a revisão… | `Loading` (72) with a visible label ("Preparando…", "Preparando a revisão…"). |
| `sem-rede` | 0.5 s once | Confira sua conexão. | `LoadError` (80, "Não conseguimos carregar agora." / "Confira sua conexão."); a failed save in the review; a tutor network error or failed save on the exercise. |
| `fagulha` … `estrela` | 0.9 s once each | (stage names) | The six evolution stages (see Evolution): Hoje's header, "Sua chama" and the celebration. |

**Review priority** (`screens/review/reviewMascot.ts`): a past question being revisited shows the still `oi`;
otherwise `sem-rede` (save failed) → `retorno` (back after 2 minutes) → after confirming, `pensando` (slow save) or
`acerto` / `revisar` → `focado` (an option picked) → `curioso`.
**Exercise priority**: `sem-rede` → `pensando` (running or replying) → `acerto` / `revisar` (last run) → `dica` (a
hint just opened) → `focado`.

### Named Rules

**The One Flame Rule.** One mascot per screen context. The Hoje tab's icon is a calendar, not a flame; the streak is
a pill with a small ember dot, not a second flame; the no-questions card on Hoje hides its own mascot because the
header already has one. (The sidebar logo on desktop is the brand, not a second character.)

**The Mascot Never Carries Meaning Alone Rule.** Every state sits next to text that says the same thing ("Isso
mesmo!", "Confira sua conexão."). The mascot is decorative to screen readers (`alt=""`) unless it is the only
carrier.

**The Never Sad Rule.** A wrong answer is `revisar` (a nudge to look again), never a sad or failing face; going
offline is `sem-rede`, never alarm.

## Evolution

The flame grows with the learner, in six stages, derived only from data Lume already has (`lib/evolution.ts`):

| Level | Stage | Mascot | Needs | Copy |
|---|---|---|---|---|
| 1 | Fagulha | `fagulha` | 1 answer | Primeira resposta |
| 2 | Brasa | `brasa` | 3 study days | Três dias de estudo |
| 3 | Chama | `chama` | 5 concepts mastered | Cinco conceitos dominados |
| 4 | Labareda | `labareda` | 15 mastered and 3 exercises solved | 15 conceitos e 3 exercícios |
| 5 | Chama azul | `chama-azul` | 40 mastered and 10 exercises solved | 40 conceitos e 10 exercícios |
| 6 | Estrela | `estrela` | 100 mastered and 25 exercises solved | 100 conceitos e 25 exercícios |

Before the first answer the learner is at "Comecinho" (level 0, the `oi` mascot).

- **Counts.** An answer is any review answer (`study_days.reviews` summed); a study day is a day with at least one
  review; mastered is a concept in green on the Mapa; a solved exercise is a non-retired one whose tests all passed
  once.
- **In order.** Each stage needs the ones before it (a learner with 20 concepts but one study day is a Fagulha).
- **No level loss.** The highest stage reached is kept per user on the device (`localStorage`
  `lume:evolution:<userId>`); if a concept drops back to yellow, the stage shown does not go down. "Sair" and "Apagar
  meus dados" clear it; the data then recomputes it.
- **Celebrated once.** Reaching a new stage opens `EvolutionCelebration` once, wherever the learner is (Hoje, or the
  end of a review): the stage's mascot at 160 px on the halo with four sparks, "Sua chama evoluiu · nível N de 6", the
  stage name, its copy and "Continuar". Skipping several stages at once celebrates only the highest.
- **Progress.** "Sua chama" shows what the next stage needs: "2 de 3 dias de estudo", "2 de 5 conceitos dominados",
  or for two-part stages "12 de 15 conceitos · 2 de 3 exercícios"; the bar shows the smaller of the two fractions.
- **Where it shows.** Hoje's header mascot (linked to `/perfil#chama`), "Sua chama" on Perfil
  (the stage, the six-stage path with the reached ones checked and the rest greyed, the progress) and the
  celebration.

**Why these rules differ from the handoff.** The designer's `tokens.json` keeps the original copy ("Primeira
revisão", "Primeiro tópico dominado", "Uma trilha dominada", "Três trilhas dominadas"). Lume's tracks have 56 to 225
concepts each, so "one track" or "three tracks" would take months or years and the top stages would stay out of
reach; the milestones above fit the catalogue's size. And writing code matters as much as reviewing, so the upper
stages also need solved coding exercises. The copy lives in `lib/evolution.ts`, not in `tokens.json`.

**The No Ranking Rule.** Stages describe the flame, not the learner: no scores, no comparison with other people, no
"level" label on the learner. The copy says what happened ("Cinco conceitos dominados"), never what the learner is.

## Components

Familiar controls, warmly finished: standard buttons, cards, inputs and sheets from shadcn/ui, themed with
the tokens above, plus a few bespoke pieces where Lume has its own idea (the review option, the mascot, the
mastery tiles).

### Buttons

- **Shape:** gently curved (14 px), bold 16 px label, 48 px min height (`sm` and `ghost` 44 px).
- **Primary:** `primary` with its ink and `shadow-glow`; hover steps to `primary-strong`. One per screen.
- **Secondary:** raised surface with an `input/45` border; hover lifts the border to `input`.
- **Ghost:** `primary` text, no fill; `accent` tint on hover; 44 px.
- **Destructive:** red outline and red text; red tint at 10 % on hover.
- **Press / disabled:** press scales to 97 %; disabled at 55 % opacity and takes no pointer events. `loading` shows a spinner in place of
  the icon and blocks clicks.

### Cards / Containers

- **Corner Style:** 20 px.
- **Background:** `card` by default, `raised` one step up, `highlight` with `surface-highlight`, `border-highlight-border` and `shadow-glow`.
- **Shadow Strategy:** none at rest; the highlight only for the main call to action (see Elevation & Depth).
- **Border:** 1 px hairline.
- **Internal Padding:** 16 px on phones, 24 px from 768 px; 12 px between children.

### Inputs / Fields

- **Style:** sunken (`background` fill), 1 px `input` edge, 14 px radius, 48 px tall.
- **Focus:** `primary` border + 3 px `accent` ring.
- **Error / Disabled:** red border when invalid; 55 % opacity when disabled.

### Chips (Badge)

- **Style:** small uppercase pills, 12 px bold with letter spacing; `default` is the `accent` tint with `accent-foreground`
  text, `success` is a green tint with green text, `outline` is card surface, hairline and muted text.
- **Used for:** the question's concept, the lesson's "Trilha · Conceito", "Reforço" and "Lida", the path's step states,
  depth labels on the concept sheet.

### Navigation

- Bottom tab bar on phones and tablets (Hoje · Mapa · Código · Trilhas · Perfil; equal columns, one per tab). The
  desktop `Sidebar` is not a mirror of it: Hoje · Mapa · Código · Trilhas · Anotações (with its count) · Perfil, then,
  apart near the bottom, "Seu agente" and "Configurações". The active destination is `primary` with a gliding
  `accent` highlight (one across both sidebar groups); inactive icons are `muted-foreground`. The most specific item
  wins (`activeTabIndex` in `components/tabs.ts`): on phones an inner screen keeps its tab highlighted (a track map
  under Mapa; Configurações, the agent screen and Anotações under Perfil); on desktop `/configuracoes/agente` is "Seu
  agente". Inner screens show a ghost "‹ <tab>" link above the title (`Screen`'s `back`), hidden from 1024 px where
  the sidebar is the way back.

### Review option (signature component)

- `OptionButton`: card surface, 1.5 px `input/50` edge, 14 px radius, 56 px min height, semibold text with a number
  key (1–5). Selected: `primary` border, tint and number key. After `Confirmar`: right pulses green (glows if it
  was the learner's pick), wrong shakes red, the right one is revealed, the rest dim to 45 %. After confirming, a small tag reads "Certa" on the right one and "Sua resposta" on a
  wrong pick (visual only; the label already says it). Press scales to 98 %.

### From shadcn/ui (`components/ui`), themed

| Component | Used for | Lume theming |
|---|---|---|
| `Button` | every button | 48 px min height, 14 px radius, bold 16 px; variants `default` (`primary` + glow), `secondary` (raised + `input/45` border), `ghost` (`primary` text, tint on hover, 44 px), `destructive` (red outline), `link`; sizes `default`, `sm` (44 px), `icon` (48), `icon-sm` (40; give it `size-11` where it is a touch target, as the sheet and review close buttons do). Extra props: `icon`, `loading` (spinner, blocks clicks). Press scales to 97 %; disabled takes no pointer events. |
| `Card` | grouping content | `tone`: `default` (card), `raised`, `highlight` (the one highlighted card). Padding 16 px, 24 px from 768 px. Renders a `section` by default (`as` to change). |
| `Input`, `Label` | forms, via `TextField` | sunken input with an `input` edge, `primary` border + 3 px `accent` ring on focus, red border when invalid. |
| `AlertDialog` | `ConfirmDialog` for destructive actions | raised panel; rises from the bottom on phones (near the thumb), centred from 600 px. Cancel has focus first; the confirm button keeps the dialog open with a spinner until done. |
| `Drawer` (vaul) | `DetailSheet` on phones: concept details | raised, 24 px top corners, grab handle, drag down to close. |
| `Sheet` | `DetailSheet` on desktop (side panel) | raised, right side, 420 px, slides in 48 px with a fade. |
| `Switch` | "Avisar neste aparelho", "Animações do mascote" | 52×32 track, `primary` when on, knob slides with a slight overshoot. |
| `Tabs` | segmented control (ChatGPT / Claude / Claude Code; the exercise screen's panels) | sunken track, raised active segment; 44 px triggers; three options fit in one row from 390 px. |
| `Progress` | review progress, today's progress | solid `primary` fill growing in width on a `mastery-grey/45` track; `glow` for the review. |
| `Badge` | question concept, "Reforço", "Lida", step states | uppercase pills; `default` (`accent` tint), `outline` and `success` (green tint). |
| `DropdownMenu` | the tutor's "⋯" menu | same panel as `Popover` (radius, border, float shadow, fade and zoom), 44 px items with a 16 px muted icon, raised highlight; disabled items read as muted info lines. |
| `Popover` | `TimePicker` from 640 px | raised panel under its trigger, 20 px radius, float shadow; fades and zooms in from 95 % in 200 ms. |
| `Tooltip` | icon-only buttons on pointer devices | raised, 14 px semibold; each tooltip carries its provider. |
| `Skeleton` | tab screens while data loads | raised blocks shaped like the screen, pulsing. |

Toasts (Sonner) are not used: Lume has no toasts. One-line results appear inline (`Notice`) next to the
action that caused them; app-level news (offline ready) uses `UpdateBanner`. A new version is never announced: it applies by itself and the page reloads (during a review or an exercise, once the learner leaves the screen or the tab goes to the background).

### Bespoke (`components/`), and why

| Component | Why it is not a library component |
|---|---|
| `OptionButton` | The heart of the review: select → confirm → pulse/shake/reveal choreography with motion. |
| `StreakPill` | The streak as a pill: a small ember dot (mel → laranja → coral when lit, `mastery-grey` when not), the count and "dia"/"dias"; springs when the number changes. Not a flame (One Flame Rule). |
| `LumeMascot` (`components/mascot/`) | The mascot (see The mascot). An `<img>` of the designer's SVG, so the drawings stay untouched and cache offline. |
| `EvolutionCelebration` (`components/mascot/`) | "Sua chama evoluiu": an `AlertDialog` with the halo, four sparks (coral, laranja) springing in, the stage mascot at 160 px and "Continuar". |
| `FlameCard` (`screens/tabs/`) | "Sua chama" on Perfil (`#chama`, scrolls into view when linked): the mascot at 96 px, "Nível N de 6", the stage name (Fredoka) and copy; the six stages as a grid of 48 px still mascots (three columns on phones, six from 640 px; reached ones with a green check, the rest greyed at 45 %); "Próximo: <stage>." with the progress label and bar; one muted line on how it grows. |
| `DeviceCard` (`screens/tabs/`) | "Aparência" in Configurações: Tema (Sistema / Claro / Escuro as `aria-pressed` buttons with an icon) and the "Animações do mascote" switch. |
| `WeekStrip` | Seven lit/unlit dots; no generic equivalent. |
| `MasteryBar`, `MasteryDot` | Mastery colours are a Lume concept. `MasteryBar` takes `className="h-1.5"` for the thin bars on track cards and rows. |
| `TrackCard` | A chosen track in the Mapa list: an `article` styled like a card whose title link covers it (hover lifts it; focus rings the whole card), with the module's `ModuleIcon` and a 3 px line in its colour along the top edge, the order number before the title, a state pill (`trackTrails`): "Concluída" success with a check, "Atual" default with a pin (and the card's `border-primary shadow-glow-soft`, the only lit track card), "Em andamento" on the raised surface, "A seguir" outline, none for the rest ("depois": transparent card); the description, thin mastery bar and "X de Y conceitos dominados", "Caminho: X de Y passos feitos" when the path has steps there, then "N passos prontos" or "Nada preparado ainda" with a quiet "Pedir ao agente" button that opens the request below it (above the covering link). Pills never rely on colour alone. |
| `RequestBox` / `RequestDisclosure` (`components/AgentRequest.tsx`) | A request for the agent: the quoted text in a dashed sunken box with "Copiar pedido" (and "Como pedir ao agente" when asked); the disclosure is a quiet dashed row that opens the box in place. |
| `NotesLink` | The ghost "Anotações" link with the count in an `accent` pill, beside the Mapa's title. |
| `ConceptTile` | A concept on a track map: a dense tile tinted by mastery, with its depth label and what the agent prepared (book for the base, code + count for the exercises, a green check once all its steps are done); the concept of the step to continue from is lit with "Você está aqui" (else the recommended one, "Próximo"). `fresh`: a 10 px `primary` dot with a page-coloured ring on the top-right corner (outside the mastery dot) when the agent sent it something new; "novo do seu agente" in its label. |
| `TrackPicker` | Controlled multi-select of modules as toggle cards (`aria-pressed`), with a count ("N de 13 módulos escolhidos", polite live region) and a ghost "Selecionar tudo" button that becomes "Limpar seleção" once every module is on; `browse` adds a 44 px eye button "Ver o que tem" beside each, to its map. Used by the onboarding and Trilhas. |
| `TrailCard` / `ModuleChips` (`components/TrailCards.tsx`) | A ready-made trail: a 40 px round `accent` icon, the title (`h3`), the description, "N módulos · M conceitos", the modules as chips (icon + title on the raised surface; past six, a dashed "+N" that grows the list to show the rest in place), a pill whose room is always kept (shown with `lit`, which also lights the card: `border-primary shadow-glow-select`) and its action below. Used by Trilhas and the onboarding. |
| `ModuleIcon` (`components/ModuleIcon.tsx`) | A module's identity: its technology's logo (`lib/trackLogos.ts`) or its lucide icon, in the module colour, on its soft disc (`variant="disc"`, 40 px `rounded-lg` by default, sized by `className`) or bare. Decorative; the name is always beside it. See Cor como mapa. |
| `KindIcon` (`components/KindIcon.tsx`) | What a thing is: base, exercício, pergunta, anotação, reforço or agente, each with its icon and colour, on its soft disc (32 px by default) or bare. Decorative; a label says the same. |
| `ModuleBadge` / `ReinforceBadge` | "Módulo · Conceito" as an outline pill in the module's ink and edge, with its logo (review, base, exercise, the Novidades chips); "Reforço" in the reinforcement's coral with its icon. |
| `StableLabel` (`components/StableLabel.tsx`) | Labels that swap in place ("Copiar" / "Copiado", "Selecionar tudo" / "Limpar seleção") stacked in one grid cell, the others `invisible`, so the control never changes width. Used by `CopyButton` and `TrackPicker`. |
| `CodeBlock`, `Snippet` | Small token highlighter in the Lume palette; snippets add copy and select-all. |
| `TabBar`, `Sidebar` | Navigation with a gliding highlight (bottom on phones/tablets, left on desktop). |
| Burst (`ReviewEnd`) | One-off celebratory halo behind the end-of-review mascot. |
| `Logo` | The still mascot saying hi (`oi`) beside the "lume" wordmark (`font-brand`). |
| `Stepper` | Built from two icon `Button`s; no shadcn stepper exists. |
| `TimePicker` | The "Lembrete" field, in place of `<input type="time">` (whose popup is the system's, light blue on Windows). A field like `Input` with a clock icon and the muted placeholder "Escolher horário"; opens a `Popover` from 640 px and a `Drawer` below it, with chips for 07:00, 12:00, 19:00 and 21:00, an hours listbox (00–23) and a minutes listbox (every 5, plus a saved off-grid minute). 44 px options, chosen one in the `accent` tint; arrows/Home/End move, Tab changes column, Enter or Escape closes; picking a minute or a chip closes too. "Remover horário" clears it. Value `HH:MM` or `''`. shadcn has no time picker. |
| `Disclosure` | A section that opens and closes: a card-like heading button with `aria-expanded`, 56 px tall, an optional quiet description line and a chevron that turns; the content below is `hidden` while closed. Radix has no accordion in the kit and one section needs no more. |
| `NewsCard` (`screens/tabs/`) | "Novidades" on Hoje: a highlighted card with a 40 px sparkle disc and the title with rolling numbers (`h2`, 20 px); no dismiss button (it stays until everything in it is answered or opened); the new questions' concepts as `Badge` chips (max 4, then an outline "+N"); new exercises as `ExerciseRow`s with `fresh`; "Responder as N novas" / "Responder a nova" (primary, whenever there are new questions) and, with exactly one new exercise, "Abrir exercício" (secondary beside it, primary when alone), stacked on phones, side by side from 640 px. |
| `GoalRing` | Today's goal: a 72 px ring (6 px raised track, `primary` arc with round caps, fills from empty), the done count (`CountUp`) over "de 10" in the middle; `role="img"` with "Meta de hoje: 3 de 10". On Hoje's today card, right of the big number or title. |
| `CountUp` | A number that counts up on mount and rolls when it changes (tabular figures); screen readers get only the final value. Instant under reduced motion. |
| `NewsDot` | The 8 px `primary` dot (with `shadow-glow-dot`) on the Hoje icon of the tab bar and sidebar while there is unseen news and another tab is open, and on the Código icon while there are unseen new exercises; adds ", novidades" to the link's name. |
| `ExerciseRow` | A coding exercise as a link row (used on Hoje, the Código tab and the concept sheet; `state` is passed to the link, so the Código tab's rows bring "back" there): 32 px `KindIcon` (exercise), title and a quiet line (tests and last run, or the concept, led by the module's logo when `track` is given), the state as a `Badge` ("Novo" outline, "Em andamento" `default`, "Resolvido" `success`) and a chevron. |
| `CodeEditor` (`screens/exercise/`) | CodeMirror 6 themed with the Lume tokens: page background, JetBrains Mono 14 px at 1.6, line numbers in the placeholder colour, `primary` caret and `--code-selection`, the same syntax colours as `CodeBlock` (the theme follows Aparência through a CodeMirror `Compartment`), two-space indents, bracket closing and completion. Tab indents (Escape, then Tab, leaves); Ctrl/Cmd+Enter runs. Loaded only with the exercise screen. No library editor component fits the kit. |
| `TestResults`, `ConsoleOutput` (`screens/exercise/`) | The exercise's tests as rows: before a run a grey circle; after, a green check with a `mastery-green/30` border and 6 % tint, or a red cross with the failure message in mono below; the run's error (syntax, load, timeout) above in a red-tinted mono box. The console as a mono `pre` of fixed height (34dvh, at least 11rem, scrolls, the learner can drag it taller) above the tests, so filling it never moves the rows (errors red, warnings yellow). |
| `ExercisePrompt` (`screens/exercise/`) | The agent's prompt as paragraphs, `inline code` and fenced blocks (`CodeBlock`); never HTML. |
| `LessonBody` | A lesson's body for reading (16 px, line height 1.65): paragraphs, `h2` subtitles (18 px Fredoka, 12 px more room above), bullet lists (`primary` markers), **bold**, `inline code` (0.9em) on a `raised` tint, code blocks (`CodeBlock`, which can render its text through `renderText`) and at most one diagram (`LessonDiagram`), parsed by the pure `lib/lessonMarkup.ts`; never HTML. Each block has `data-block="<index>"` and its text in reading order, which anchors the notes (`lib/lessonSelection.ts`). Kept passages are `<mark data-note>` on `note-mark`; the first piece of each is focusable (`role="button"`, `aria-haspopup="dialog"`, `aria-roledescription="anotação"`). |
| `LessonDiagram` | A ```` ```mermaid ```` block of a base (`flowchart` or `sequenceDiagram`, rules in the spec). A `figure` (its own `data-block`, plus `data-diagram`, so notes never anchor there): a card-surface box (20 px radius, hairline, 16 px padding) with its room reserved (`min-h-48`, the drawing centred in it), then the `accDescr` sentence as a muted 14 px `figcaption`, shown at once. Mermaid is imported only when the figure comes within 400 px of the screen (`IntersectionObserver`), with `securityLevel: 'strict'` and the `base` theme: nodes on `raised` with the `input` edge, text in `foreground`, lines and arrows in the base's kind colour (`kind-lesson`), edge labels on `card`, sequence activations edged in `primary`, Nunito Sans 16 px; values read from the tokens of the theme on screen when it draws, and drawn again when the theme changes. The drawing fades in (opacity only, 200 ms; nothing moves, no entrance under reduced motion), `role="img"` with the sentence as its `aria-label` (the caption is then hidden from screen readers, so it is not read twice). It shrinks to the column, never below 520 px (or its own width): past that, on phones, the box scrolls sideways. If Mermaid can't load or the source does not parse: the caption stays, a quiet muted "Não foi possível desenhar o diagrama." in the box and a closed `<details>` "Ver o código do diagrama" with the source in a `CodeBlock`. **The one `dangerouslySetInnerHTML` in the app:** only Mermaid's own SVG output, rendered under `securityLevel: 'strict'` from a source the core schema already checked (no HTML tags, links, `click`, init directives or styles). Nothing else may inject HTML. |
| `NotePanel` / `NoteQuote` | A note opened from its highlight: a `Popover` anchored to the mark on pointer devices, a `DetailSheet` drawer on phones, holding `NoteDetails` (quote, comment, edit, remove confirmed inline, "Ver todas as anotações"). `NoteQuote` is the quoted passage: a blockquote with a 3 px `primary` 60 % rule on the left and a `note-mark` 45 % tint. |
| `NoteCommentField` | The labelled textarea for a note's comment ("Seu comentário"); the counter appears within 150 characters of the 1000 limit and turns `destructive` past it. |
| `SelectionMenu` (`screens/lesson`) | What a text selection in a base offers: on pointer devices a small floating `popover`-surface toolbar above the selection (flipped below near the top; Alt+A opens it from the keyboard, arrow keys move, Esc closes), on phones a bar docked over the `PathBar`. "Salvar nas minhas anotações", "Salvar e comentar" (which turns into `NoteCompose`) and "Perguntar ao tutor" (`MessageCircle`; opens the tutor with the passage in its composer), ghost buttons on the floating toolbar; on the docked bar three equal secondary buttons with short labels ("Salvar", "Comentar", "Perguntar"; screen readers hear the full ones). |
| `TutorPanel` (`components/TutorPanel.tsx`) | Where `TutorChat` opens over a screen that is not the exercise (the review, a base): a `Sheet` on the right (460 px, no padding) from 1024 px, a `Drawer` at 85 dvh below it; a screen-reader title "Tutor" and a description of what the conversation is about. Escape, the X, a tap outside or dragging down closes it; the conversation lives in the screen, so a reply keeps arriving. |
| `PathSteps` / `UpcomingSteps` | The path's steps grouped by concept (in the path panel): the group header says what the concept has ("Base · 2 exercícios") with a muted pill "Sem exercício ainda" / "Sem base ainda"; a concept with a base and no exercise gets a dashed request row that opens the copyable request. `UpcomingSteps` is "A seguir": up to 5 muted accordion rows (one open at a time; the chapter in muted 12 px) with "Seu agente ainda não preparou este passo." and the request, a "Copiar pedido" for the first three, a skeleton while loading and, with no chosen tracks, a hint linking to the Mapa. |
| `PathBar` | The path's Voltar / Continuar at the bottom of a lesson or an exercise in path mode: a `nav` "Caminho" on the page surface with a top hairline, safe-area padding, a row lined up with the screen's column. Left, a large button that opens the path panel (`aria-haspopup="dialog"`, `aria-expanded`): a 36 px `accent` tile with the list icon, "Passo 3 de 8" (12 px bold muted; "3 de 8" on phones) over the concept (14 px bold, truncating), the whole block a hover surface; on the desktop exercise the bar is a grid like the columns above and the button fills the left cell up to its divider. The panel is a modal `Sheet` from the left (88 vw, at most 400 px), "Sua trilha": progress, `PathSteps` (the current step highlighted and scrolled into view; a row navigates and closes the panel), `UpcomingSteps` and the link "Abrir a trilha" (the step's track, its concept's sheet open); Ctrl+Enter does nothing while it is open. Right, a secondary "Voltar" (icon only below 640 px) and the primary "Continuar"; every button in the bar is 44 px (48 px from 1024 px), and the bar's bottom padding leaves room for the primary button's shadow. An unsolved exercise adds a ghost "Pular por agora" ("Pular" on phones) and the hint "Passe nos testes para continuar" (beside the buttons from 1024 px, a 12 px line under them below); when the tests pass, "Continuar" takes the focus and pulses to 106 % once (520 ms, `ease-lume`; not under reduced motion). The lesson shows the "Ctrl + Enter" hint from 1024 px. A polite live region names the step. |
| `TutorChat` (`screens/exercise/`) | A chat panel. Header: 40 px round avatar (the still `oi` mascot; 32 px on phones, 44 px from 768 px), "Tutor" and the muted "Vê seu código e os testes", a "⋯" `DropdownMenu` ("Guardar o que aprendi", "Limpar conversa", the model as a disabled line, "Trocar chave ou modelo" → `/configuracoes#ia`). Messages in a `role="log"` list that starts at the bottom when short: the learner's on the right in a `bg-primary/15` bubble (`rounded-2xl`, smaller bottom-right corner, 80 % max), the tutor's on the left on the raised surface with no border (smaller bottom-left corner), a 28 px avatar by the first of each group; 4 px inside a group, 16 px between groups. Code blocks take the bubble's width and scroll sideways. Typing: three pulsing dots before the first word, then a thin `primary` caret while it streams (both still under reduced motion). "Resposta interrompida" as a small muted label under the bubble; errors as a red-bordered tutor bubble with "Tentar de novo". It follows new content only when already at the bottom, else a round "↓" button shows above the composer. Empty with a key: a greeting bubble and the three quick questions as outline `primary` pills stacked on the right. Without a key: two tutor bubbles ("Abrir IA no app", "Copiar pedido para o agente") and a disabled composer. Composer: one `rounded-3xl` raised pill with an auto-growing textarea (1 to 6 lines) and a round 44 px `primary` send button that becomes a round light stop button; Enter sends with a fine pointer, only the button on touch. Rendered by `ExercisePrompt`, never HTML. "Guardar o que aprendi" (`NotebookPen`): a quiet ghost button under the last message once there is something new to keep (and an item in the "⋯" menu); a "Resumindo a conversa…" tutor bubble with "Parar", then a raised review card that takes the focus: one labelled textarea per note ("Entendeu", "Dificuldade", "Analogia que funcionou"; the learner's words between quotes), an X to remove each, "Salvar no diário" (primary) and "Descartar" (ghost); afterwards a muted line ("Guardado no seu diário…" or "Nada novo para guardar desta vez."). |
| `AiSettingsCard` (`screens/tabs/`) | "IA no app" in Configurações (`#ia`, scrolls into view when linked): the privacy copy, then either the connect form (provider as three `aria-pressed` toggle cards, a password `TextField` with a link to the provider's key page, a secondary "Conectar" that checks the key by listing models) or the connected view (provider and the masked key `••••abcd` in a small `dl`, a native `select` of models, "Testar" and a destructive "Remover chave" through `ConfirmDialog`). |
| Confetti (`celebrate`, `screens/exercise/`) | `canvas-confetti`, one small burst (80 pieces) in coral, laranja, mel, pêssego and green from the success card (the bottom of the screen when the card is hidden) when every test passes; nothing under reduced motion. |
| `Screen`, `AuthLayout` | Layout shells. |
| `Loading`, `TabSkeleton`, `LoadError`, `Notice` | State patterns below. `Loading` and `LoadError` carry the mascot (`carregando`, `sem-rede`). |
| `InstallHint`, `UpdateBanner` | PWA install hint; `UpdateBanner` applies new versions on its own (reload, deferred on review and exercise screens) and shows "works offline" once. |

### Screen patterns

- **Primary action placement.** One primary button per screen. It sits at the end of the card it
  acts on, full width on phones. In the review it is fixed at the bottom on phones and tablets, within
  thumb reach, and never moves: `Confirmar` (disabled until an option is selected) → `Continuar` in the
  same place. On desktop it sits inline under the options with the keyboard shortcuts beside it.
- **Selection vs. answer.** Tapping an option only selects it (`primary` border, tint and number key). Right
  and wrong colours appear only after `Confirmar`.
- **Feedback colours.** Green = right (the chosen one glows), red = the learner's wrong pick, the right
  one revealed in green, the rest dimmed to 45 %. Explanation panel tinted green or red at 6 %.
  Text feedback: `text-success` / `text-destructive`, 14 px semibold.
- **Mastery colours.** grey = no questions yet; red = box 0–1 (Começando); yellow = 2–3; green = 4–5
  (only green glows, in dark). Always with a text label or legend, never colour alone.
- **Sticky edges.** A sticky header or footer over scrolling content fades into it (a 16 px gradient from its
  own surface) instead of cutting it with a hard line: the review header and footer, the onboarding's footer.
- **Empty states.** A highlighted card with the mascot (80 px: `oi`, or `pensando` for exercises), a title, one or
  two lines of why, and the one action that fills it (e.g. "Carregar perguntas de exemplo"). On Hoje the header
  mascot is enough, so the card shows none.
- **Loading.** Tabs: `TabSkeleton` (title + card shapes). Full-screen moments (session check, loading the
  review, a lazy screen): `Loading`, the `carregando` mascot (72 px) with a visible label ("Preparando…",
  "Preparando a revisão…"). Buttons: `loading` spinner in place of the icon.
- **Errors.** Loading failed: `LoadError`, the `sem-rede` mascot (80 px), "Não conseguimos carregar agora.",
  "Confira sua conexão." and "Tentar de novo". Action failed: `Notice tone="error"` under
  the action, in plain words of what happened.
- **Destructive actions** always go through `ConfirmDialog`, with "Cancelar" focused.
- **Mapa (`/mapa`), "Sua trilha".** The study path lives in the map (the tab keeps "Mapa" and its icon). A `Screen`, "Sua trilha" /
  "O que você escolheu estudar, do começo ao fim.", a ghost "Anotações" link with the count in an `accent` pill
  beside the title. It lists only the chosen tracks; nothing is ever locked, and a track outside the choice still
  opens from a direct link. Top to bottom: the total-progress card (`default`: "N de M conceitos da sua trilha
  dominados", %, `MasteryBar`, legend, a secondary "Trocar trilha" link (to `/trilhas`), and a muted "Caminho: X de Y passos feitos"
  when the path has steps); the screen's highlighted card "Continuar de onde parei" (a 40 px `accent` icon tile
  with a book or code icon, "Base · <título>" and the concept · track, the primary "Continuar" in path mode and the
  arrow link "Ver na trilha"); with an empty path the same card holds `curioso` 80, "Nada preparado ainda" and the
  request box (a dashed sunken box with the quoted request, "Copiar pedido" and "Como pedir ao agente"); at the end
  (or `?fim=1`) `conquista` 80 beside "Você chegou ao fim do que está pronto.", the request naming the next concept
  and, when a skipped step is still open, a secondary "Continuar de onde parei". Then "Módulos da sua trilha", an ordered
  grid of `TrackCard`s, and one muted line "Quer estudar outra coisa? Trocar trilha". The subtitle names the trail
  ("Full-stack · 10 módulos"). No chosen modules: only the
  highlighted card with `curioso` 80, "Escolha o que você quer estudar para montar a sua trilha." and the primary
  "Escolher trilha" (to `/trilhas`).
- **A track (`/mapa/:track`).** Back link "Mapa", icon tile + title, "Estudando" (pressed, removes it from the
  choice) and "Capítulos" below `lg`; a track outside the choice shows a `raised` notice "Este módulo não está na sua
  trilha." with a secondary "Adicionar à minha trilha". A progress card and the highlighted "Próximo passo" card:
  with a step of the path in this track, its concept and the primary "Continuar: Base · <título>" (path mode);
  otherwise the next concept (the first with no questions whose prerequisites in the track were started, else the
  first red/yellow one) with "Ver conceito" and a quiet dashed "Pedir ao agente" row that opens the request. Then
  the chapters in order, each a numbered `h2` with "3 de 5" and a dense grid of `ConceptTile`s. Tile colours: grey
  = card surface and muted title; red/yellow/green = `border-mastery-<c>/35 bg-mastery-<c>/10` plus an 8 px dot; the
  concept of the step to continue from = `border-primary shadow-glow-soft` and a "Você está aqui" label ("Próximo"
  on the next concept when the path has nothing in this track). The bottom line of a tile: the depth as a quiet
  label ("Base", "Essencial", "A fundo" — it describes the concept, never the learner) and, on the right, what the
  agent prepared: a 14 px `BookOpen` for the base, `CodeXml` with the exercise count, a green check once all its
  steps are done (all named in the tile's `aria-label`). A tile opens the concept sheet: the track · chapter line,
  summary, depth badge with its meaning, then **Estudar este conceito** (an uppercase muted `h3`): the base row
  (book tile, title, "Reforço" default pill when written after a mistake, "Nova" outline / "Lida" success) and the
  `ExerciseRow`s in path order, all opening in path mode, then the primary "Começar" / "Continuar" for the first
  step not done; nothing prepared, one muted sentence "Seu agente ainda não preparou este conceito." and the request
  box; one half missing, a dashed row "Sem exercício ainda: peça um ao seu agente" / "Sem base ainda: peça ao seu
  agente" that opens its request. Then the mastery, facts, the review date and "Vem antes" chips that name the other
  track when they come from one; the chapter part of the top line is left out when it repeats the concept's title;
  a grey concept adds one arrow link to where questions come from: "Configurar o agente" or, in local mode, "Importar
  um pacote" to `/configuracoes/agente#pacote`. Desktop adds a sticky chapter index on the left that highlights the chapter in view
  and scrolls smoothly to the one clicked; below `lg` the same list opens from a secondary "Capítulos" button, in a
  `DetailSheet`, and picking a chapter closes it and scrolls there.
- **Connecting an agent (Seu agente, cloud).** One highlighted card with the address of the Lume MCP server in a large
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
  "Com o seu acesso, ele vai poder:" and a check list (24 px `primary`-tint discs), a hairline, a shield line in
  muted text for what it can't do, a small muted "Você volta para <host> depois.", then "Permitir" (primary)
  and "Recusar" (secondary), full width, stacked; both show their spinner until the page leaves. The footer
  names the signed-in account. Errors (expired or used request) replace the card with a `Notice`.
- **Choosing what to study.** Asked once, full screen, after entering (`/comecar`; Hoje sends the learner there
  while the choice is `null`): "Trilhas prontas" (`TrailCard`s, "Usar esta trilha", "Selecionada") and
  "Personalizar" (`TrackPicker`), "Continuar" (disabled until one is picked) and "Pular por agora" (saves an empty
  choice). Then, once per device, **Conecte o seu agente** (`/comecar/agente`): the `oi` mascot on its halo, the why
  paragraph, the address card (secondary here: the step's primary is "Já conectei, continuar") and the per-agent
  guides without the agent keys, a muted "Você encontra isso depois em Perfil › Configurações › Seu agente.", and
  the same bottom bar as `/comecar` with "Já conectei, continuar" and a ghost "Fazer isso depois". Skipped, Hoje shows
  a quiet default card "Conecte o seu agente para receber bases, exercícios e perguntas." with a secondary
  "Configurar" until the agent connects or sends something. **No layout shift on these screens and on Trilhas:** the
  mascot sits in a fixed 80 px box, titles have an explicit line height, the choices render at once (inert while
  loading) and Trilhas loads as its real heading plus blocks of the same shape; pills ("Selecionada", "Atual") and
  the "Usar esta trilha" button keep their room when hidden (`invisible`); labels that swap ("Selecionar tudo" /
  "Limpar seleção", "Copiar" / "Copiado") share one cell (`StableLabel`); the module counter is a two-digit tabular
  slot; "+N" grows the chip list to its new height; messages have a reserved line; entrances animate only opacity and
  transform. Changed later on the Trilhas tab (reached also from Perfil's "O que estudar" and the Mapa's "Trocar trilha"), and per track with "Adicionar à minha trilha" (a track outside the choice) or "Estudando" (pressed, to remove it).

- **Exercises (Código, `/codigo`).** "Exercícios de código" with "3 em aberto · 5 resolvidos" under it. Sections
  "Em andamento", "Novos" and "Resolvidos" (latest first), each an `h2` with its count and `ExerciseRow`s whose
  quiet line is "<trilha> · <conceito>" (a "Novo" chip for unseen ones); empty sections are left out. When the
  open exercises span two tracks or more, track chips ("Todas", then each track) filter the lists. A sparkle line
  at the top asks for more when they are running out or all solved ("Você resolveu todos. Peça mais ao seu
  agente."). Never had one: the highlighted empty state (the `pensando` mascot, what the exercises are, the next-concept nudge,
  "Configurar o agente"). Hoje's exercises card is always there: up to 3 open rows and "Ver todos os exercícios" (or
  "Ver todos (7)"); all solved, a line and "Ver resolvidos"; never had one, a compact line and the nudge.
- **Coding exercise (`/exercicio/:id`).** Full screen, no tab bar, no page scroll. A thin header with a ghost
  "Conceito" back link (to `/mapa/<track>?conceito=<id>`, which opens that concept's sheet; "Exercícios" to
  `/codigo` when it was opened from the Código tab) and the muted label "Exercício de código". Panels are Radix `Tabs` (arrow keys move between them).
  - **From 1024 px**, two columns. Left: the tabs "Enunciado" | "Console" | "Tutor" over one full-height panel.
    Enunciado scrolls the prompt (concept badge, title, prompt, hints); Console and Tutor are bordered cards (20 px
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
    8 px `primary` dot instead (the Tutor tab gets the same dot for a reply that lands while it is hidden).
  - **Console content**: all passing first shows the highlighted card (icon disc, "Exercício resolvido!", "Voltar ao
    conceito", or "Voltar para os exercícios" when opened from Código, as its primary button), then `ConsoleOutput` (fixed height), then `TestResults` (each failing test
    has "Perguntar ao tutor", which opens the Tutor tab and asks). Confetti as before. A polite live region reads each run's
    outcome.
  - The editor's box: bordered (20 px radius), a file-name bar (`seu-codigo.js`, the Ctrl + Enter hint from 768 px).
    Hints are a ghost "Dica (1 de 3)" that reveals one card at a time (lightbulb icon).
- **Exercise in path mode.** Opened from the path (router state `{ path: true }`), the screen adds the `PathBar` as
  the last row of its column: under the two columns from 1024 px, under the panels below (so it never covers the run
  bar or the tutor's composer; the panels drop their own safe-area padding, and the bar hides while the on-screen
  keyboard is open). The back button reads "Mapa" (to the concept's sheet on its track) and the success card loses its button.
- **Base (`/licao/:id`).** Full screen, no tab bar, a calm reading page: the exercise's thin header (ghost back
  button, muted "Base do conceito"), sticky; one 680 px column with the "Trilha · Conceito" outline badge (plus
  "Reforço", or "Lida"), the title (`h1`), for a reinforcement lesson one muted line ("Seu agente escreveu esta base
  depois de ver onde você errou."), then `LessonBody`. The header's right side has a ghost "Anotações" button with
  the lesson's count in an `accent` pill, to `/anotacoes?conceito=`. Selecting text opens the `SelectionMenu`; a
  saved passage turns into a highlight and a polite line "Guardado nas suas anotações." with "Ver" (6 s). The
  `PathBar` sticks to the bottom, its row lined up with the column. No mascot: nothing moves while the learner reads.
  **The tutor on a base:** a quiet secondary "Conversar com o tutor" (`sm`, the review's `MessageCircle`) right after
  the text, a 44 px ghost round icon button with the same icon beside "Minhas anotações" in the header (tooltip
  "Conversar com o tutor"), and "Perguntar ao tutor" in the `SelectionMenu` open `TutorChat` in a `TutorPanel`
  (subtitle "Vê a base e as suas anotações"; chips "Explica de outro jeito", "Me dá outro exemplo", "Para que eu vou
  usar isso?"). "Continuar" stays the screen's one primary button.
- **Anotações (`/anotacoes`).** A `Screen` with the tab bar (no tab is active): a search field with the search icon,
  a "Só: <conceito>" chip (`primary` outline on `accent`, a round clear button) under `?conceito=`, a polite count,
  then one section per concept (an `h2` with the concept and the track in muted 14 px) of note cards: `NoteQuote`,
  the comment (or a ghost "Adicionar comentário"), a muted meta line "Base: <link>" (or "(base antiga)") · date, and
  44 px icon buttons to edit and remove (remove confirms inline in a `destructive` outlined box, focus on
  "Cancelar"). Empty: the highlighted card with `curioso` 80, "Nenhuma anotação ainda" and "Ver a trilha".
- **Sua trilha on Hoje.** A `default` card right after today's review card: "Sua trilha" with "3 de 8", the next
  step (a 32 px `accent` icon tile, "Próximo: Base · <título>" and the track · concept; or "Reforço: <título>" and
  "Seu agente preparou uma base sobre algo que você errou."), a `Progress` bar, "Continuar" (primary only when
  there is no news and nothing left to review, else secondary) and the arrow link "Ver a trilha" (the step's track).
  Hidden with an empty path; all done, one quiet line with a check. On Código, a "Seguir a trilha" row (route icon)
  tops the list.
- **A wrong answer in the review.** It is not asked again in the session. The red feedback card ends with a quiet
  link "Rever a base deste conceito" (`BookOpen`, to the lesson; its back button returns to the review) or, without
  a lesson, the muted line "Peça ao seu agente uma base sobre este conceito.", then "Conversar com o tutor".
- **Tutor on the exercise.** The Tutor tab is `TutorChat`: header, messages scrolling on their own, composer
  pinned at the bottom. The conversation lives in the screen, so switching tabs does not stop a reply.
- **Novidades on Hoje.** The news card (`NewsCard`) sits first, above today's card, whenever the agent sent
  something not answered or opened yet (see the spec for what counts). Without news, the same slot holds "Quer
  mais?": a compact `default` card (never highlighted; today's card is then) with the nudge "Peça ao seu agente
  perguntas ou um exercício sobre **Closures**." and an arrow link "Como pedir ao agente" to `/configuracoes/agente`; hidden
  when there are no questions at all (the no-questions card covers it). Copy: "Seu agente preparou 13 perguntas novas e 2 exercícios
  de código"; exercises alone: "2 exercícios de código novos". Hoje's title greets by time of day ("Bom dia, Ana").
  Today's card carries the `GoalRing` on the right; the state cards end with a nudge line (sparkle icon, like the
  exercises' "acabando" line) naming the next concept of the chosen tracks as a link to its sheet: "Quer ir além?
  Peça ao seu agente perguntas sobre o próximo conceito: **Closures**." (goal met), "Sobrou tempo? …" (review
  done), "Um bom momento para aprender algo novo. …" (nothing due), "Para começar, peça ao seu agente perguntas
  sobre **…**." (no questions).
- **Exercises on Hoje.** A card under the review card: "Exercícios de código" with "N em aberto", up to three
  `ExerciseRow`s with the concept as the quiet line, and, when they are running out, a line with a sparkle icon:
  "Seus exercícios estão acabando. **Peça mais ao seu agente.**" (the second sentence links to the agent screen). Hidden for
  someone who never had an exercise. On the concept sheet, an "Exercícios de código" section (same small uppercase
  heading as "Vem antes") lists the concept's exercises, or says to ask the agent for one.

### Screen and component mapping

Every screen and where the system's pieces land (route → file → what it uses).

| Screen | File | Mascot | Highlighted card / primary action | Notes |
|---|---|---|---|---|
| Entrar, Criar conta, Recuperar senha, Nova senha (`/entrar`, `/criar-conta`, `/recuperar-senha`, `/nova-senha`) | `screens/auth/*`, `AuthLayout` | `oi` 96 on the halo, "lume" wordmark | the form card; "Entrar" / "Criar conta" | Google button keeps Google's colours (`GoogleIcon`). |
| Consentimento (`/oauth/consentir`) | `screens/oauth/OAuthConsent.tsx` | via `AuthLayout` | the card; "Permitir" | `primary`-tint check discs, `success` shield. |
| O que estudar (`/comecar`) | `screens/start/ChooseTracks.tsx` | `curioso` 80 on the halo | "Continuar" | `TrailCard`, `TrackPicker`. |
| Conecte o seu agente (`/comecar/agente`, once per device) | `screens/start/ConnectAgent.tsx`, `lib/agentSetup.ts` | `oi` 80 on the halo | "Já conectei, continuar" | `AddressCard` (secondary), `ConnectGuides` (no keys). |
| Trilhas (`/trilhas`, tab) | `screens/trails/Trails.tsx`, `lib/trails.ts` | — | "Salvar" (Personalizar); "Sua trilha agora" is the highlighted card | `TrailCard`, `ModuleChips`, `TrackPicker` (`browse`), `MasteryBar`, `Badge` ("Atual"), `Notice`. |
| Hoje (`/hoje`) | `screens/tabs/Today.tsx`, `NewsCard` | header: the stage mascot (or `retorno`), 60 / 72, links to `/perfil#chama` | news card or today's card; "Responder as N novas" / "Começar" | `StreakPill`, `GoalRing`, `WeekStrip`, `CountUp`, `NoQuestions` (no mascot here), `EvolutionCelebration`, the "Sua trilha" card, the "Conecte o seu agente" card. |
| Revisão (`/revisao`) | `screens/review/Review.tsx`, `OptionButton` | the review priority, 56 in the header / 96 sticky left | "Confirmar" → "Continuar" | `Progress glow`, `Badge`, `CodeBlock`; `Loading` "Preparando a revisão…"; "Nada para revisar" with `oi`. |
| Fim da revisão | `screens/review/ReviewEnd.tsx` | `conquista` 160 (goal met), else `acerto` / `oi` 128, on the burst | "Voltar para Hoje" | big number in Fredoka, `StreakPill`, `EvolutionCelebration`. |
| Mapa, "Sua trilha" (`/mapa`, `/mapa/:track`; `/caminho` redirects here) | `screens/map/*`, `lib/trail.ts` | empty path or no chosen tracks: `curioso` 80; end: `conquista` 80 | "Continuar" (list), "Continuar: Base · …" or "Ver conceito" (track), "Começar" / "Continuar" (concept sheet) | `TrackCard`, `ConceptTile`, `MasteryBar`, `MasteryDot`, `DetailSheet`, `RequestBox`, `RequestDisclosure`, `ExerciseRow`, `NotesLink`. |
| Código (`/codigo`) | `screens/tabs/Exercises.tsx` | empty state: `pensando` 80 | the empty state | `ExerciseRow`, track chips. |
| Base (`/licao/:id`) | `screens/lesson/Lesson.tsx`, `LessonBody` | — (a calm reading page) | "Continuar" in the `PathBar` | `Badge`, `CodeBlock`, `LessonDiagram`, `SelectionMenu`, `TutorPanel` + `TutorChat`; "Base não encontrada" card with "Ver a trilha". |
| Anotações (`/anotacoes`) | `screens/notes/Notes.tsx` | empty: `curioso` 80 | — | `Input` (search), `NoteQuote`, `NoteCommentField`, `Card`. |
| Exercício (`/exercicio/:id`) | `screens/exercise/*` | the exercise priority, 56 in the desktop action bar / 40 in the phone run bar | the success card; "Rodar testes" | `CodeEditor` (themed per Aparência), `TestResults`, `TutorChat` (avatar = still `oi`), confetti in the palette. |
| Seu agente de IA (`/configuracoes/agente`, inner screen of Configurações, "‹ Configurações"; `/agente` redirects) | `screens/tabs/Agent.tsx`, `agent/*` | — | the address card; "Copiar endereço" | `Tabs`, `Snippet`, `Disclosure`; agent keys in a highlighted box. |
| Perfil (`/perfil`) | `screens/tabs/Profile.tsx` | `FlameCard` (96, the stage grid at 48) | "Salvar" (name and daily goal) | `FlameCard` (`#chama`), `TextField`, `Stepper`, `ModuleChips`, the Anotações row; the gear link to Configurações. |
| Configurações (`/configuracoes`, inner screen of Perfil, "‹ Perfil") | `screens/tabs/Settings.tsx` | — | — (each card saves on its own; "Salvar lembrete" is secondary) | the "Seu agente de IA" row (status, "Configurar"), `ReminderToggle`, `TimePicker`, `DeviceCard` (Aparência), `AiSettingsCard` (`#ia`), `ConfirmDialog`, the Sobre links. |
| App shell | `Sidebar`, `TabBar`, `UpdateBanner`, `InstallHint` | sidebar `Logo` (`oi`, 40 px) | — | Hoje's tab icon is a calendar (One Flame Rule); `NewsDot`; the banner is `raised` with `shadow-float`. |
| Loading / offline | `components/Status.tsx` | `carregando` 72 / `sem-rede` 80 | "Tentar de novo" (secondary) | visible text with both. |
| Legal pages | `public/privacidade`, `public/termos` | — | — | static HTML in the palette, light or dark by `prefers-color-scheme`. |

### Focus, keyboard and semantics

- Focus: every interactive element shows a 3 px `ring` outline (ação in light, mel in dark; offset 3 px) on
  keyboard focus; inputs use the `primary` border and the 3 px `accent` ring instead. Never remove focus styles without a replacement.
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
- **Do** keep one primary button per screen, at the end of the card it acts on; in the review, keep it
  in the same place from `Confirmar` to `Continuar`.
- **Do** tint with opacity modifiers of existing tokens (`border-primary/35`, `bg-mastery-red/6`).
- **Do** pair every mastery or right/wrong colour with a label or legend.
- **Do** give every heading with a size utility a `leading-*` utility.
- **Do** keep touch targets ≥ 44 px and keyboard focus visible (3 px `ring` outline, offset 3 px).
- **Do** show depth ("Base", "Essencial", "A fundo") as a quiet label that describes the concept.
- **Do** write UI copy by the voice rules in [`PRODUCT.md`](../PRODUCT.md) (Brand Commitments → Voice).

### Don't:

- **Don't** add new hex values, CSS modules, inline colours or global CSS beyond tokens, base element rules
  and named `@utility`s.
- **Don't** use toasts; show one-line results inline (`Notice`) or app-level news in `UpdateBanner`.
- **Don't** put more than one highlighted card on a screen, or strong shadows on anything that does not float.
- **Don't** put more than one mascot in a screen context, edit the mascot's drawings, or let it carry meaning
  without text.
- **Don't** use coral, laranja, mel (in light) or pêssego for text.
- **Don't** branch a component on the theme; change token values instead.
- **Don't** use `mastery-grey` for text.
- **Don't** colour options right or wrong before `Confirmar`.
- **Don't** hide or lock tracks or concepts on the map, or show levels, scores against other people or labels
  on the learner.
- **Don't** make anything depend on an animation to be understood, or exceed the motion durations above.
- **Don't** stretch the phone column on desktop.
- **Don't** load fonts from a CDN; they are bundled.
- **Don't** inject HTML (`dangerouslySetInnerHTML`) anywhere but `LessonDiagram`, and there only Mermaid's output.
