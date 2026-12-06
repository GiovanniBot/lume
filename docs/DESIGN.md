# Lume design system

The rules every screen follows. Lume is **a small warm light**: dark, warm, calm, one glowing accent.
Everything moves, but quickly. When a new screen or component is needed, build it from what is here; when
something here is not enough, extend this document in the same change.

Source of truth in code:

- `apps/web/src/styles/index.css` — tokens (CSS variables), the Tailwind theme, base element styles.
- `apps/web/src/components/ui/` — shadcn/ui components, restyled for Lume (we own this code).
- `apps/web/src/components/` — bespoke Lume components built on top.

There is **one styling system**: Tailwind CSS v4 utilities over the tokens below. No CSS modules, no inline
colours, no new global CSS unless it is a token, a base element rule or a named `@utility`.

## Tokens

Names follow shadcn/ui so its components theme themselves; values are Lume's. Dark theme only (on `:root`).

| Token (Tailwind name) | Value | Meaning |
|---|---|---|
| `background` | `#12100e` | The page. Also the sunken fill of inputs, code and segmented tracks. |
| `card` / `surface` | `#1c1917` | Cards and option buttons. |
| `raised` (`popover`, `secondary`, `muted`) | `#262220` | One step up: raised cards, sheets, dialogs, secondary buttons, empty progress tracks. |
| `border` (`input`) | `#37322e` | Every hairline. 1 px (options use 1.5 px). |
| `foreground` | `#f5efe6` | Text. |
| `muted-foreground` | `#a8a29e` | Secondary text, hints, inactive icons. |
| `primary` | `#ffb347` | **Lume amber.** The primary action, the flame, focus rings, progress, the selected option. |
| `primary-strong` | `#ff9f2e` | Hover of the primary button; start of progress gradients. |
| `primary-foreground` | `#1f1405` | Text and icons on amber. |
| `accent` | amber at 14 % | Soft amber tint: hover of ghost buttons, active tab highlight, icon discs, selected option. (shadcn calls hover tints "accent".) |
| `accent-foreground` | `#ffb347` | Text on the tint. |
| `destructive` | `#eb5757` | Destructive actions and error text. |
| `success` | `#6fcf97` | Success text. |
| `mastery-green / yellow / red / grey` | `#6fcf97 / #f2c94c / #eb5757 / #57534e` | Mastery of a concept (see Patterns). |
| `code-keyword / string / number / comment` | `#f0a868 / #a8d58a / #c9a8ff / #78716c` | Syntax colours, code block only. |

Use opacity modifiers for tints of these (`border-primary/35`, `bg-mastery-red/6`), never new hex values.

## Typography

- **Nunito** for everything in the UI, **JetBrains Mono** for code. Bundled (`@fontsource`, Latin subset,
  weights 400/600/700/800 and mono 400). No font CDN.
- Body: 16 px, line height 1.5. All size utilities keep 1.5; headings set a tighter one.

| Role | Size | Weight | Line height | How |
|---|---|---|---|---|
| Screen title (`h1`) | 28 px (`text-xl`) | 800, -0.02em | 1.2 | the element |
| Section / card title (`h2`) | 20 px (`text-lg`) | 800 | 1.3 | the element |
| Small title (`h3`) | 16 px | 700 | 1.5 | the element |
| Question prompt | 22 px | 800 | 1.3 | `text-[1.375rem] leading-[1.3]` |
| Entry title | 24 px | 800 | 1.2 | `text-[1.5rem]` on `h1` |
| Big numbers (today's count, score) | 48 px / 36 px | 800 | 1 / inherit | arbitrary size, `text-primary` |
| Body | 16 px (`text-base`) | 400 | 1.5 | |
| Labels, hints, meta | 14 px (`text-sm`) | 400–700 | 1.5 | labels bold |
| Pills, tab labels, weekdays | 12 px (`text-xs`) | 700–800 | 1.5 | pills uppercase, tracking 0.04–0.08em |
| Code | 14 px (snippets 13 px) | 400 | 1.6 | `font-mono` |

A heading that gets a size utility must also get a `leading-*` utility (utilities beat the element rule).

## Spacing and layout

- 4 px grid (Tailwind's spacing scale): 4, 8, 12, 16, 24, 32, 48. Lume's old `--space-1…7` = `1, 2, 3, 4, 6, 8, 12`.
- Screen padding 16 px sides, 32 px top. Cards: 24 px padding, 12 px between children, 16 px between cards.
- Content column `max-w-content` (480 px) on phones; wider layouts in Responsive.

## Radius

| Use | Radius | Tailwind |
|---|---|---|
| Cards, dialogs, feedback panels, banners | 16 px | `rounded-xl` |
| Buttons, inputs, options, code, tabs track | 12 px | `rounded-lg` |
| Option number keys, tab triggers | 8 px | `rounded-sm` |
| Bottom sheet top corners | 24 px | `rounded-t-2xl` |
| Pills, chips, streak, progress, icon discs | full | `rounded-full` |

## Elevation and glow

Lume has almost no grey drop shadows; depth comes from surface steps (`background` → `card` → `raised`) and
light comes from **amber glow**.

- `shadow-glow` — the primary button: amber hairline + soft amber halo below.
- `bg-glow` / `bg-glow-strong` — a radial amber wash at the top of a card holding the main call to action
  (with `border-primary/35`). One glowing card per screen at most.
- `shadow-glow-soft` — lit things: the streak pill when the streak is alive.
- `shadow-glow-green` — the right answer the learner chose.
- `shadow-sheet`, `shadow-float` — the only dark shadows: bottom sheet, floating banner, tooltip.

## Motion

- Quick: **150–250 ms** for state changes and transitions, ease-out `cubic-bezier(0.2, 0.8, 0.2, 1)`
  (`ease-lume`, also the default transition easing). Up to 600 ms only for progress fills and the
  mastery bar; 1.2 s only for the end-of-session glow burst.
- What moves: tab pages slide 24 px with a fade in the direction of the tapped tab; questions slide 32 px
  out to the left and in from the right; options pulse (right) or shake (wrong) after confirming, and the
  right one pulses when revealed; the flame springs when the streak changes; the active-tab highlight
  glides (shared layout); progress bars fill from empty; the logo breathes while a full screen loads;
  buttons press to 97 % (options 98 %).
- `motion` (Framer Motion) for choreography and anything interruptible; CSS transitions / `tw-animate-css`
  for component states (dialog, sheet, tooltip, switch, hover).
- **Reduced motion**: `MotionConfig reducedMotion="user"` turns off transforms in motion components, and a
  global rule shortens CSS animations and transitions to 1 ms. Nothing may depend on an animation to be
  understood.

## Components

### From shadcn/ui (`components/ui`), themed

| Component | Used for | Lume theming |
|---|---|---|
| `Button` | every button | 48 px min height, 12 px radius, bold 16 px; variants `default` (amber + glow), `secondary` (raised + border), `ghost` (amber text, tint on hover, 40 px), `destructive` (red outline), `link`; sizes `default`, `sm` (40 px), `icon` (48), `icon-sm` (40). Extra props: `icon`, `loading` (spinner, blocks clicks). Press scales to 97 %. |
| `Card` | grouping content | `tone`: `default` (card), `raised`, `glow`. Renders a `section` by default (`as` to change). |
| `Input`, `Label` | forms, via `TextField` | sunken input, amber border + 3 px tint ring on focus, red border when invalid. |
| `AlertDialog` | `ConfirmDialog` for destructive actions | raised panel; rises from the bottom on phones (near the thumb), centred from 600 px. Cancel has focus first; the confirm button keeps the dialog open with a spinner until done. |
| `Drawer` (vaul) | `DetailSheet` on phones: concept details | raised, 24 px top corners, grab handle, drag down to close. |
| `Sheet` | `DetailSheet` on desktop (side panel) | raised, right side, 420 px, slides in 48 px with a fade. |
| `Switch` | "Avisar neste aparelho" | 52×32 track, amber when on, knob slides with a slight overshoot. |
| `Tabs` | segmented control (Claude Code / JSON) | sunken track, raised active segment. |
| `Progress` | review progress, today's progress | amber gradient fill growing in width; `glow` for the review. |
| `Badge` | question concept, "De novo, para fixar" | uppercase pills; `default` (amber tint) and `outline`. |
| `Tooltip` | icon-only buttons on pointer devices | raised, 14 px semibold; each tooltip carries its provider. |
| `Skeleton` | tab screens while data loads | raised blocks shaped like the screen, pulsing. |

Toasts (Sonner) are not used: Lume has no toasts. One-line results appear inline (`Notice`) next to the
action that caused them; app-level news (offline ready, new version) uses `UpdateBanner`.

### Bespoke (`components/`), and why

| Component | Why it is not a library component |
|---|---|
| `OptionButton` | The heart of the review: select → confirm → pulse/shake/reveal choreography with motion. |
| `StreakFlame` | Brand element; springs when the number changes. |
| `WeekStrip` | Seven lit/unlit dots; no generic equivalent. |
| `MasteryBar`, `MasteryDot` | Mastery colours are a Lume concept. `MasteryBar` takes `className="h-1.5"` for the thin bars on track cards and rows. |
| `TrackCard` | A track in the Mapa list: a link styled like a `Card` with the track's icon tile, title, two-line description, thin mastery bar and counts; "Estudando" badge on chosen tracks. |
| `ConceptTile` | A concept on a track map: a dense tile tinted by mastery, with its depth label; the recommended one is lit. |
| `TrackPicker` | Controlled multi-select of tracks as toggle cards (`aria-pressed`), used by the onboarding and `StudyTracksSheet`. |
| `StudyTracksSheet` | "O que estudar": `TrackPicker` in a `DetailSheet` with "Salvar"/"Cancelar"; opened from Perfil and the Mapa. |
| `CodeBlock`, `Snippet` | Small token highlighter in the Lume palette; snippets add copy and select-all. |
| `TabBar`, `Sidebar` | Navigation with a gliding highlight (bottom on phones/tablets, left on desktop). |
| Glow burst (`ReviewEnd`) | One-off celebratory light. |
| `Logo` | Inline SVG mark, also the PWA icon. |
| `Stepper` | Built from two icon `Button`s; no shadcn stepper exists. |
| `Screen`, `AuthLayout` | Layout shells. |
| `Loading`, `TabSkeleton`, `LoadError`, `Notice` | State patterns below. |
| `InstallHint`, `UpdateBanner` | PWA install/update prompts. |

## Patterns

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
  name the other track when they come from one). Desktop adds a sticky chapter index on the left that
  highlights the chapter in view and scrolls smoothly to the one clicked.
- **Choosing what to study.** Asked once, full screen, after entering (`/comecar`; Hoje sends the learner there
  while the choice is `null`): `TrackPicker`, a raised suggestion card ("Usar sugestão": web, CSS, JavaScript),
  "Continuar" (disabled until one is picked) and "Pular por agora" (saves an empty choice). Changed later from
  Perfil ("O que estudar") or the Mapa ("Escolher trilhas"), and per track with "Estudar esta trilha".

## Responsive

Same routes at every size; the layout changes at two breakpoints (Tailwind `md` = 768 px, `lg` = 1024 px).
In code, `useIsDesktop()` (`lib/useMediaQuery.ts`) mirrors `lg` for the few places that render differently.

| Width | Navigation | Content |
|---|---|---|
| < 768 px (phones) | bottom tab bar | one column, max 480 px, safe-area insets respected |
| 768–1023 px (tablets) | bottom tab bar (640 px wide) | one column, max 640 px; Mapa track cards in two columns, concept tiles in three; bottom sheets 640 px |
| ≥ 1024 px (desktop) | fixed left `Sidebar` (256 px): logo, the four destinations with labels, active one in amber with a gliding tint, install hint and streak at the bottom; the update banner floats above them | page centred in the remaining width at its own max width |

Desktop layouts — use the space, never stretch a phone column:

- **Hoje** (max 1040): two columns — today's card and week strip on the left; a 360 px column on the right
  with "Suas trilhas" (one row per chosen track: icon, thin bar, "12/225", linking to its map) or, with no
  chosen tracks, the overall map summary (colour bar, counts), then "Ver o mapa" and the next reviews. With no questions yet, the
  right column explains how Lume works. The streak moves from the header to the sidebar.
- **Mapa** (max 1120): track cards in three columns (two on tablets). A track map puts the progress and
  "Próximo passo" cards side by side (from tablets), then a 220 px sticky chapter index beside the chapters,
  whose tiles flow in four columns (two on phones, three on tablets); concept details open in a right-side
  panel (`Sheet`) instead of a bottom sheet.
- **O que você quer estudar?** (`/comecar`, no sidebar, like the review): a centred column (480 / 640 / 880 px)
  with the logo, the suggestion card and the track cards in one, two or three columns. "Continuar" and "Pular
  por agora" sit fixed at the bottom on phones and tablets, inline at the end on desktop.
- **Revisão** (max 720, no sidebar — it is a focused moment): progress and close on top; options in one
  column; `Confirmar`/`Continuar` inline right under the options (not fixed to the bottom), next to the
  visible shortcuts ("1–5 para escolher · Enter para confirmar"); the explanation follows. Prompt 26 px.
  Code blocks fit normal snippets (≤ ~75 columns) without horizontal scroll.
- **Agente / Perfil** (max 880): two columns where it helps (how it works or the key on the left, the
  configuration on the right; settings on the left, data and account on the right); wide cards span both.
- **Entry screens**: the centred card with the logo and its halo, 480 px.

Desktop behaviour:

- Page transitions: a fade with an 8 px rise (180 ms) instead of sliding the whole page sideways under
  the sidebar. Questions in the review still slide.
- Hover states on everything clickable (tint or border step); focus rings as in Accessibility.
- Icon-only buttons get a tooltip.

## Accessibility

- Contrast: body text on all surfaces ≥ 13:1; `muted-foreground` ≥ 6:1 on every surface; amber on
  `background` ≈ 10.7:1, ink on amber ≈ 10:1. `mastery-grey` (2.5:1) is for dots and decoration, not for text.
- Focus: every interactive element shows a 2 px amber outline (offset 2 px) on keyboard focus; inputs and
  switches use the 3 px amber tint ring instead. Never remove focus styles without a replacement.
- Touch targets ≥ 44 px (buttons 48, options 56, tab bar items full height, close buttons 40–44 with
  padding around). Icon-only buttons have an `aria-label` (and a tooltip on desktop).
- Keyboard: everything reachable with Tab; dialogs and sheets trap focus and close with Escape; the review
  works with 1–5 (select), Enter (confirm, then continue).
- Semantics: Radix primitives provide roles (`alertdialog`, `dialog`, `switch`, `tab`, `progressbar`);
  options use `aria-pressed` while selecting and describe the result in their label after confirming;
  live regions announce feedback and copied/saved states.
- `prefers-reduced-motion` is honoured everywhere (see Motion).

## Copy (pt-BR)

- Brazilian Portuguese, informal "você", warm and short. Talk like a patient friend who codes.
- Sentence case everywhere ("Carregar perguntas de exemplo", not Title Case). Buttons are verbs:
  "Começar", "Confirmar", "Continuar", "Salvar", "Apagar tudo".
- Encourage without hype or judgement: "Quase. A certa está marcada em verde." — never "Errado!". No
  rankings, no labels on the learner.
- Explain the why in one line when asking for something ("Fica na tela inicial e abre mesmo sem internet.").
- Numbers with words: "3 conceitos para revisar hoje", "1 dia com revisão" (use `plural()`).
- Be honest about limits ("Por enquanto, o aviso aparece quando o Lume está aberto…").
- Code, identifiers and commits stay in English.
