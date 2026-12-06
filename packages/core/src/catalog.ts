import backend from './catalog/tracks/backend.json' with { type: 'json' };
import browser from './catalog/tracks/browser.json' with { type: 'json' };
import career from './catalog/tracks/career.json' with { type: 'json' };
import craft from './catalog/tracks/craft.json' with { type: 'json' };
import css from './catalog/tracks/css.json' with { type: 'json' };
import devops from './catalog/tracks/devops.json' with { type: 'json' };
import git from './catalog/tracks/git.json' with { type: 'json' };
import js from './catalog/tracks/js.json' with { type: 'json' };
import react from './catalog/tracks/react.json' with { type: 'json' };
import testing from './catalog/tracks/testing.json' with { type: 'json' };
import tools from './catalog/tracks/tools.json' with { type: 'json' };
import ts from './catalog/tracks/ts.json' with { type: 'json' };
import web from './catalog/tracks/web.json' with { type: 'json' };
import { TRACK_META } from './tracks';
import { PERSONAL_CHAPTER, PERSONAL_CHAPTER_TITLE, TRACKS, type Concept, type Depth, type Track } from './types';

/*
 * The curriculum. `catalog/tracks/<track>.json` is the single source: the web app's local mode reads it from
 * here, the MCP server lists it, and `supabase/scripts/generate-seed.ts` turns it into the seed migration.
 * It is ~1 200 concepts, so it lives behind its own entry point (`@lume/core/catalog`) and the web app loads
 * it on demand.
 */

interface SourceConcept {
  id: string;
  title: string;
  summary: string;
  depth: string;
  prerequisites: string[];
}

interface SourceTrack {
  id: string;
  chapters: { id: string; title: string; description: string; concepts: SourceConcept[] }[];
}

export interface ChapterInfo {
  id: string;
  title: string;
  description: string;
  /** Concept ids in teaching order. */
  conceptIds: string[];
}

export interface TrackInfo {
  id: Track;
  title: string;
  description: string;
  icon: string;
  /** Catalog chapters in teaching order (without the personal chapter). */
  chapters: ChapterInfo[];
}

const SOURCES: Record<Track, SourceTrack> = {
  web,
  css,
  js,
  browser,
  ts,
  react,
  git,
  tools,
  testing,
  backend,
  devops,
  craft,
  career,
};

/** Every track with its chapters, in map order. */
export const TRACK_CATALOG: readonly TrackInfo[] = TRACKS.map((id) => ({
  id,
  ...TRACK_META[id],
  chapters: SOURCES[id].chapters.map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    description: chapter.description,
    conceptIds: chapter.concepts.map((concept) => concept.id),
  })),
}));

/** The global concepts, track by track; `position` numbers them 1..n inside each track, in file order. */
export const CONCEPT_CATALOG: readonly Concept[] = TRACKS.flatMap((track) =>
  SOURCES[track].chapters
    .flatMap((chapter) => chapter.concepts.map((concept) => ({ concept, chapter: chapter.id })))
    .map(({ concept, chapter }, index) => ({
      id: concept.id,
      ownerId: null,
      track,
      chapter,
      title: concept.title,
      summary: concept.summary,
      depth: concept.depth as Depth,
      position: index + 1,
      prerequisites: concept.prerequisites,
    })),
);

/** Title of a chapter of a track, including the personal one. */
export function chapterTitle(track: Track, chapter: string): string {
  if (chapter === PERSONAL_CHAPTER) return PERSONAL_CHAPTER_TITLE;
  return TRACK_CATALOG.find((info) => info.id === track)?.chapters.find((info) => info.id === chapter)?.title ?? chapter;
}
