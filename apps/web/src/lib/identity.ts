import type { Track } from '@lume/core';
import {
  BookOpen,
  CalendarDays,
  CodeXml,
  Map as MapIcon,
  MessageCircleQuestion,
  NotebookPen,
  RefreshCw,
  Settings,
  Signpost,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

/*
 * Colour as a map (docs/DESIGN.md → Cor como mapa): every module, every kind of content and every main screen has
 * its own colour, the same everywhere, always next to its icon and its name. The tokens live in styles/index.css;
 * here are their Tailwind classes, spelled out whole so Tailwind sees each one (never build a class name from an id).
 */

/** The classes of one identity colour. */
export interface Tint {
  /** The mark: icons, logos (3:1 on every surface and on its tint). */
  mark: string;
  /** Its text colour (4.5:1 on the page, card, raised, highlight and its tint). */
  ink: string;
  /** The tinted ground of an icon disc or a chip. */
  soft: string;
  /** The mark as a fill: accent bars, the "here" line. */
  fill: string;
  /** A quiet edge in the colour, for chips and badges. */
  edge: string;
}

/** Each module's colour, from its technology's own hue, tuned for Lume's warm surfaces. */
export const MODULE_TINTS: Record<Track, Tint> = {
  web: { mark: 'text-module-web', ink: 'text-module-web-ink', soft: 'bg-module-web-soft', fill: 'bg-module-web', edge: 'border-module-web/40' },
  css: { mark: 'text-module-css', ink: 'text-module-css-ink', soft: 'bg-module-css-soft', fill: 'bg-module-css', edge: 'border-module-css/40' },
  js: { mark: 'text-module-js', ink: 'text-module-js-ink', soft: 'bg-module-js-soft', fill: 'bg-module-js', edge: 'border-module-js/40' },
  browser: { mark: 'text-module-browser', ink: 'text-module-browser-ink', soft: 'bg-module-browser-soft', fill: 'bg-module-browser', edge: 'border-module-browser/40' },
  ts: { mark: 'text-module-ts', ink: 'text-module-ts-ink', soft: 'bg-module-ts-soft', fill: 'bg-module-ts', edge: 'border-module-ts/40' },
  react: { mark: 'text-module-react', ink: 'text-module-react-ink', soft: 'bg-module-react-soft', fill: 'bg-module-react', edge: 'border-module-react/40' },
  git: { mark: 'text-module-git', ink: 'text-module-git-ink', soft: 'bg-module-git-soft', fill: 'bg-module-git', edge: 'border-module-git/40' },
  tools: { mark: 'text-module-tools', ink: 'text-module-tools-ink', soft: 'bg-module-tools-soft', fill: 'bg-module-tools', edge: 'border-module-tools/40' },
  testing: { mark: 'text-module-testing', ink: 'text-module-testing-ink', soft: 'bg-module-testing-soft', fill: 'bg-module-testing', edge: 'border-module-testing/40' },
  backend: { mark: 'text-module-backend', ink: 'text-module-backend-ink', soft: 'bg-module-backend-soft', fill: 'bg-module-backend', edge: 'border-module-backend/40' },
  devops: { mark: 'text-module-devops', ink: 'text-module-devops-ink', soft: 'bg-module-devops-soft', fill: 'bg-module-devops', edge: 'border-module-devops/40' },
  craft: { mark: 'text-module-craft', ink: 'text-module-craft-ink', soft: 'bg-module-craft-soft', fill: 'bg-module-craft', edge: 'border-module-craft/40' },
  career: { mark: 'text-module-career', ink: 'text-module-career-ink', soft: 'bg-module-career-soft', fill: 'bg-module-career', edge: 'border-module-career/40' },
};

/** The kinds of content, each with its colour and icon wherever it shows. */
export const KINDS = ['lesson', 'exercise', 'review', 'note', 'reinforce', 'agent'] as const;
export type Kind = (typeof KINDS)[number];

/** Base (ler), exercício (praticar), pergunta (the review, in the action colour), anotação, reforço, agente. */
export const KIND_TINTS: Record<Kind, Tint> = {
  lesson: { mark: 'text-kind-lesson', ink: 'text-kind-lesson-ink', soft: 'bg-kind-lesson-soft', fill: 'bg-kind-lesson', edge: 'border-kind-lesson/40' },
  exercise: { mark: 'text-kind-exercise', ink: 'text-kind-exercise-ink', soft: 'bg-kind-exercise-soft', fill: 'bg-kind-exercise', edge: 'border-kind-exercise/40' },
  review: { mark: 'text-kind-review', ink: 'text-kind-review-ink', soft: 'bg-kind-review-soft', fill: 'bg-kind-review', edge: 'border-kind-review/40' },
  note: { mark: 'text-kind-note', ink: 'text-kind-note-ink', soft: 'bg-kind-note-soft', fill: 'bg-kind-note', edge: 'border-kind-note/40' },
  reinforce: { mark: 'text-kind-reinforce', ink: 'text-kind-reinforce-ink', soft: 'bg-kind-reinforce-soft', fill: 'bg-kind-reinforce', edge: 'border-kind-reinforce/40' },
  agent: { mark: 'text-kind-agent', ink: 'text-kind-agent-ink', soft: 'bg-kind-agent-soft', fill: 'bg-kind-agent', edge: 'border-kind-agent/40' },
};

export const KIND_ICONS: Record<Kind, LucideIcon> = {
  lesson: BookOpen,
  exercise: CodeXml,
  // A question, not a flame: the mascot is the one flame on screen.
  review: MessageCircleQuestion,
  note: NotebookPen,
  reinforce: RefreshCw,
  agent: Sparkles,
};

/** The main screens. Each has one accent: the icon disc beside its title and its icon in the navigation when active. */
export type Area = 'today' | 'map' | 'code' | 'trails' | 'notes' | 'profile' | 'settings' | 'agent';

/** The three screen colours that are not a kind: the map (warm neutral), the trails (laranja) and the settings (slate). */
const MAP: Tint = { mark: 'text-area-map', ink: 'text-area-map-ink', soft: 'bg-area-map-soft', fill: 'bg-area-map', edge: 'border-area-map/40' };
const TRAILS: Tint = { mark: 'text-area-trails', ink: 'text-area-trails-ink', soft: 'bg-area-trails-soft', fill: 'bg-area-trails', edge: 'border-area-trails/40' };
const SETTINGS: Tint = { mark: 'text-area-settings', ink: 'text-area-settings-ink', soft: 'bg-area-settings-soft', fill: 'bg-area-settings', edge: 'border-area-settings/40' };

export const AREA_TINTS: Record<Area, Tint> = {
  today: KIND_TINTS.review,
  map: MAP,
  code: KIND_TINTS.exercise,
  trails: TRAILS,
  notes: KIND_TINTS.note,
  profile: KIND_TINTS.review,
  settings: SETTINGS,
  agent: KIND_TINTS.agent,
};

// Hoje is a calendar, not a flame: the mascot is the one flame on screen.
export const AREA_ICONS: Record<Area, LucideIcon> = {
  today: CalendarDays,
  map: MapIcon,
  code: CodeXml,
  trails: Signpost,
  notes: NotebookPen,
  profile: UserRound,
  settings: Settings,
  agent: Sparkles,
};
