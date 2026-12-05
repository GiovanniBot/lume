import { describe, expect, it } from 'vitest';
import { CONCEPT_CATALOG } from './catalog';
import { TEXT_LIMITS } from './limits';
import { conceptIdSchema } from './schemas';
import { AREAS } from './types';

const byId = new Map(CONCEPT_CATALOG.map((concept) => [concept.id, concept]));

describe('concept catalog', () => {
  it('has about 70 concepts covering every area', () => {
    expect(CONCEPT_CATALOG.length).toBeGreaterThanOrEqual(65);
    expect(CONCEPT_CATALOG.length).toBeLessThanOrEqual(80);
    expect(new Set(CONCEPT_CATALOG.map((concept) => concept.area))).toEqual(new Set(AREAS));
  });

  it('uses unique, valid global ids', () => {
    expect(byId.size).toBe(CONCEPT_CATALOG.length);
    for (const concept of CONCEPT_CATALOG) {
      expect(conceptIdSchema.parse(concept.id)).not.toContain('.');
      expect(concept.ownerId).toBeNull();
    }
  });

  it('respects the text limits and has one-sentence summaries', () => {
    for (const concept of CONCEPT_CATALOG) {
      expect(concept.title.length).toBeLessThanOrEqual(TEXT_LIMITS.conceptTitle);
      expect(concept.summary.length).toBeLessThanOrEqual(TEXT_LIMITS.conceptSummary);
      expect(concept.summary.trim()).toMatch(/[.!?]$/);
    }
  });

  it('numbers positions 1..n inside each area, in file order', () => {
    for (const area of AREAS) {
      const positions = CONCEPT_CATALOG.filter((concept) => concept.area === area).map((concept) => concept.position);
      expect(positions).toEqual(positions.map((_, index) => index + 1));
    }
  });

  it('only lists prerequisites that exist and, in the same area, come earlier', () => {
    for (const concept of CONCEPT_CATALOG) {
      for (const id of concept.prerequisites) {
        const prerequisite = byId.get(id);
        expect(prerequisite, `${concept.id} -> ${id}`).toBeDefined();
        if (prerequisite?.area === concept.area) expect(prerequisite.position).toBeLessThan(concept.position);
      }
    }
  });

  it('has no prerequisite cycles across areas', () => {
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
