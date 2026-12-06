import { describe, expect, it } from 'vitest';
import { computeStage, evolution, evolutionInput, stageMascot, STAGES, type EvolutionInput } from './evolution';

const none: EvolutionInput = { answers: 0, studyDays: 0, mastered: 0, solvedExercises: 0 };

describe('computeStage', () => {
  it('is 0 before any answer, and Fagulha after the first', () => {
    expect(computeStage(none)).toBe(0);
    expect(computeStage({ ...none, answers: 1, studyDays: 1 })).toBe(1);
  });

  it('follows the milestones in order', () => {
    expect(computeStage({ answers: 30, studyDays: 3, mastered: 0, solvedExercises: 0 })).toBe(2);
    expect(computeStage({ answers: 30, studyDays: 3, mastered: 5, solvedExercises: 0 })).toBe(3);
    expect(computeStage({ answers: 30, studyDays: 9, mastered: 15, solvedExercises: 2 })).toBe(3);
    expect(computeStage({ answers: 30, studyDays: 9, mastered: 15, solvedExercises: 3 })).toBe(4);
    expect(computeStage({ answers: 90, studyDays: 20, mastered: 40, solvedExercises: 10 })).toBe(5);
    expect(computeStage({ answers: 300, studyDays: 60, mastered: 100, solvedExercises: 25 })).toBe(6);
  });

  it('needs every stage before (no skipping)', () => {
    expect(computeStage({ answers: 5, studyDays: 2, mastered: 100, solvedExercises: 25 })).toBe(1);
  });
});

describe('evolution', () => {
  it('reports progress toward the next stage', () => {
    const evo = evolution({ answers: 4, studyDays: 2, mastered: 0, solvedExercises: 0 });
    expect(evo.level).toBe(1);
    expect(evo.next?.name).toBe('Brasa');
    expect(evo.progress).toMatchObject({ label: '2 de 3 dias de estudo', fraction: 2 / 3 });
    expect(evo.progress?.parts).toEqual([{ have: 2, need: 3, label: '2 de 3 dias de estudo' }]);
  });

  it('shows both parts of a two-part goal, and the bar takes the smaller', () => {
    const evo = evolution({ answers: 80, studyDays: 10, mastered: 12, solvedExercises: 2 });
    expect(evo.next?.name).toBe('Labareda');
    expect(evo.progress?.label).toBe('12 de 15 conceitos · 2 de 3 exercícios');
    expect(evo.progress?.fraction).toBeCloseTo(2 / 3);
  });

  it('says "conceitos dominados" when concepts are the only goal', () => {
    expect(evolution({ answers: 9, studyDays: 3, mastered: 2, solvedExercises: 0 }).progress?.label).toBe('2 de 5 conceitos dominados');
  });

  it('never loses a stage reached before', () => {
    const evo = evolution({ answers: 80, studyDays: 10, mastered: 4, solvedExercises: 0 }, 3);
    expect(evo.computed).toBe(2);
    expect(evo.level).toBe(3);
    expect(evo.current?.name).toBe('Chama');
    expect(evo.next?.name).toBe('Labareda');
  });

  it('ends at Estrela', () => {
    const evo = evolution({ answers: 999, studyDays: 99, mastered: 150, solvedExercises: 40 });
    expect(evo.level).toBe(STAGES.length);
    expect(evo.next).toBeNull();
    expect(evo.progress).toBeNull();
  });

  it('starts at stage 0, shown as "oi"', () => {
    const evo = evolution(none);
    expect(evo.level).toBe(0);
    expect(evo.current).toBeNull();
    expect(evo.progress?.label).toBe('0 de 1 resposta');
    expect(stageMascot(0)).toBe('oi');
    expect(stageMascot(5)).toBe('chama-azul');
  });
});

describe('evolutionInput', () => {
  it('counts answers, study days, green concepts and solved exercises', () => {
    const concept = (id: string) => ({ id }) as never;
    const input = evolutionInput({
      concepts: [concept('a'), concept('b'), concept('c')],
      questions: [{ conceptId: 'a' }, { conceptId: 'b' }, { conceptId: 'c' }] as never,
      mastery: [
        { conceptId: 'a', box: 5 },
        { conceptId: 'b', box: 4 },
        { conceptId: 'c', box: 2 },
      ] as never,
      studyDays: [
        { userId: 'u', day: '2026-12-01', reviews: 4 },
        { userId: 'u', day: '2026-12-02', reviews: 0 },
        { userId: 'u', day: '2026-12-03', reviews: 2 },
      ],
      exercises: [
        { retiredAt: null, passedAt: '2026-12-01T10:00:00Z' },
        { retiredAt: '2026-12-02T10:00:00Z', passedAt: '2026-12-01T10:00:00Z' },
        { retiredAt: null, passedAt: null },
      ] as never,
    });
    expect(input).toEqual({ answers: 6, studyDays: 2, mastered: 2, solvedExercises: 1 });
  });
});
