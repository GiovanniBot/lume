import { describe, expect, it } from 'vitest';
import { CONCEPT_CATALOG, TRACK_CATALOG, chapterTitle } from './catalog';
import { TEXT_LIMITS } from './limits';
import { conceptIdSchema, slugSchema } from './schemas';
import { DEPTHS, PERSONAL_CHAPTER, TRACKS, type Track } from './types';

const byId = new Map(CONCEPT_CATALOG.map((concept) => [concept.id, concept]));

/** Minimum size of each track (docs/CURRICULUM.md). */
const MINIMUM: Record<Track, number> = {
  web: 40,
  css: 50,
  js: 120,
  browser: 45,
  ts: 55,
  react: 70,
  git: 30,
  tools: 30,
  testing: 25,
  backend: 50,
  devops: 50,
  craft: 40,
  career: 30,
};

/** Ids of the first catalog. Question packs in the wild use them, so they must keep existing. */
const FIRST_CATALOG_IDS = [
  'js-variables', 'js-types', 'js-operators', 'js-conditionals', 'js-truthy-falsy', 'js-loops', 'js-functions',
  'js-arrow-functions', 'js-scope', 'js-arrays', 'js-objects', 'js-array-methods', 'js-destructuring-spread',
  'js-references', 'js-closures', 'js-errors', 'js-modules', 'js-promises', 'js-async-await', 'js-event-loop',
  'web-json', 'ts-why', 'ts-annotations', 'ts-object-types', 'ts-unions', 'ts-narrowing', 'ts-null-safety',
  'ts-functions', 'ts-generics', 'ts-utility-types', 'ts-unknown-any', 'react-why', 'react-jsx', 'react-components',
  'react-props', 'react-state', 'react-events', 'react-conditional-rendering', 'react-lists-keys', 'react-forms',
  'react-lifting-state', 'react-effects', 'react-context', 'react-custom-hooks', 'web-how-it-works', 'web-http',
  'web-html', 'web-accessibility', 'web-css-basics', 'web-box-model', 'web-flexbox', 'web-grid', 'web-responsive',
  'web-dom', 'web-events', 'web-fetch', 'web-storage', 'git-why', 'git-commit', 'git-status-diff', 'git-branches',
  'git-merge', 'git-remote', 'git-pull-requests', 'git-undo', 'craft-reading-code', 'craft-naming',
  'craft-reading-errors', 'craft-debugging', 'craft-asking-for-help', 'craft-small-functions',
  'craft-pure-functions', 'craft-separation', 'craft-testing', 'craft-code-review', 'craft-explaining-choices',
];

describe('concept catalog', () => {
  it('lists every track once, in map order', () => {
    expect(TRACK_CATALOG.map((track) => track.id)).toEqual([...TRACKS]);
  });

  it('meets the minimum size of every track', () => {
    for (const track of TRACKS) {
      const size = CONCEPT_CATALOG.filter((concept) => concept.track === track).length;
      expect(size, track).toBeGreaterThanOrEqual(MINIMUM[track]);
    }
  });

  it('keeps every id of the first catalog', () => {
    for (const id of FIRST_CATALOG_IDS) expect(byId.has(id), id).toBe(true);
  });

  it('uses unique, valid global ids prefixed by a track', () => {
    expect(byId.size).toBe(CONCEPT_CATALOG.length);
    for (const concept of CONCEPT_CATALOG) {
      expect(conceptIdSchema.parse(concept.id)).not.toContain('.');
      expect(TRACKS.some((track) => concept.id.startsWith(`${track}-`)), concept.id).toBe(true);
      expect(concept.ownerId).toBeNull();
    }
  });

  it('has titled chapters with unique ids, none empty and none reserved', () => {
    for (const track of TRACK_CATALOG) {
      expect(track.title.length).toBeGreaterThan(0);
      expect(track.description.length).toBeLessThanOrEqual(140);
      const ids = track.chapters.map((chapter) => chapter.id);
      expect(new Set(ids).size, track.id).toBe(ids.length);
      expect(ids).not.toContain(PERSONAL_CHAPTER);
      for (const chapter of track.chapters) {
        expect(slugSchema.safeParse(chapter.id).success, chapter.id).toBe(true);
        expect(chapter.title.length).toBeGreaterThan(0);
        expect(chapter.description.length, chapter.id).toBeLessThanOrEqual(140);
        expect(chapter.conceptIds.length, `${track.id}/${chapter.id}`).toBeGreaterThan(0);
        expect(chapterTitle(track.id, chapter.id)).toBe(chapter.title);
      }
    }
  });

  it('respects the text limits, with one-sentence summaries and a depth', () => {
    for (const concept of CONCEPT_CATALOG) {
      expect(concept.title.length, concept.id).toBeLessThanOrEqual(60);
      expect(concept.title.length).toBeLessThanOrEqual(TEXT_LIMITS.conceptTitle);
      expect(concept.summary.length, concept.id).toBeGreaterThanOrEqual(30);
      expect(concept.summary.length, concept.id).toBeLessThanOrEqual(200);
      expect(concept.summary.trim(), concept.id).toMatch(/[.!?]$/);
      expect(DEPTHS).toContain(concept.depth);
    }
  });

  it('never labels or ranks the learner', () => {
    const words = /\b(j[uú]nior|pleno|s[eê]nior|ranking|pronto para o mercado)\b/i;
    for (const concept of CONCEPT_CATALOG) expect(`${concept.title} ${concept.summary}`, concept.id).not.toMatch(words);
    for (const track of TRACK_CATALOG) {
      expect(track.description).not.toMatch(words);
      for (const chapter of track.chapters) expect(`${chapter.title} ${chapter.description}`).not.toMatch(words);
    }
  });

  it('numbers positions 1..n inside each track, in chapter order', () => {
    for (const track of TRACK_CATALOG) {
      const concepts = CONCEPT_CATALOG.filter((concept) => concept.track === track.id);
      expect(concepts.map((concept) => concept.position)).toEqual(concepts.map((_, index) => index + 1));
      expect(concepts.map((concept) => concept.id)).toEqual(track.chapters.flatMap((chapter) => chapter.conceptIds));
    }
  });

  it('only lists prerequisites that exist and, in the same track, come earlier', () => {
    for (const concept of CONCEPT_CATALOG) {
      expect(concept.prerequisites.length).toBeLessThanOrEqual(4);
      for (const id of concept.prerequisites) {
        const prerequisite = byId.get(id);
        expect(prerequisite, `${concept.id} -> ${id}`).toBeDefined();
        if (prerequisite?.track === concept.track) expect(prerequisite.position).toBeLessThan(concept.position);
      }
    }
  });

  it('has no prerequisite cycles across tracks', () => {
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (id: string): void => {
      if (state.get(id) === 'done') return;
      expect(state.get(id), `cycle through ${id}`).not.toBe('visiting');
      state.set(id, 'visiting');
      for (const next of byId.get(id)?.prerequisites ?? []) visit(next);
      state.set(id, 'done');
    };
    for (const concept of CONCEPT_CATALOG) visit(concept.id);
  });
});
