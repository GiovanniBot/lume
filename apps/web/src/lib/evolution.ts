import type { Concept, Exercise, Mastery, Question, StudyDay } from '@lume/core';
import type { MascotState } from '../components/mascot/mascotStates';
import { masteryCounts } from './mastery';

/**
 * The mascot's evolution: six stages the learner's flame goes through, derived only from data Lume already has.
 *
 * The milestones are Lume's own, not the handoff's ("one track mastered", "three tracks"): a track has 56 to 225
 * concepts, so those would take months and years. These fit the catalogue's size and count the coding exercises
 * too, since writing code matters as much as reviewing. "Mastered" is green on the Mapa; a study day is a day with
 * at least one review; a solved exercise is a non-retired one whose tests all passed once.
 */
export interface EvolutionInput {
  /** Answers ever given in a review. */
  answers: number;
  /** Distinct days with at least one review. */
  studyDays: number;
  /** Concepts in green. */
  mastered: number;
  /** Non-retired exercises solved. */
  solvedExercises: number;
}

type Requirement = keyof EvolutionInput;

export interface Stage {
  /** 1 to 6. */
  level: number;
  mascot: MascotState;
  name: string;
  /** What reaching it took, in a few words. */
  copy: string;
  needs: Partial<Record<Requirement, number>>;
}

export const STAGES: readonly Stage[] = [
  { level: 1, mascot: 'fagulha', name: 'Fagulha', copy: 'Primeira resposta', needs: { answers: 1 } },
  { level: 2, mascot: 'brasa', name: 'Brasa', copy: 'Três dias de estudo', needs: { studyDays: 3 } },
  { level: 3, mascot: 'chama', name: 'Chama', copy: 'Cinco conceitos dominados', needs: { mastered: 5 } },
  { level: 4, mascot: 'labareda', name: 'Labareda', copy: '15 conceitos e 3 exercícios', needs: { mastered: 15, solvedExercises: 3 } },
  { level: 5, mascot: 'chama-azul', name: 'Chama azul', copy: '40 conceitos e 10 exercícios', needs: { mastered: 40, solvedExercises: 10 } },
  { level: 6, mascot: 'estrela', name: 'Estrela', copy: '100 conceitos e 25 exercícios', needs: { mastered: 100, solvedExercises: 25 } },
];

/** Before the first answer: "stage 0", shown as the mascot saying hi. */
export const STAGE_ZERO = { level: 0, mascot: 'oi', name: 'Comecinho', copy: 'Responda a primeira pergunta para acender a fagulha.' } as const;

export interface ProgressPart {
  have: number;
  need: number;
  /** "12 de 15 conceitos". */
  label: string;
}

export interface StageProgress {
  /** One part per requirement of the next stage. */
  parts: ProgressPart[];
  /** The parts joined: "12 de 15 conceitos · 2 de 3 exercícios". */
  label: string;
  /** 0 to 1: the smaller of the parts' fractions (the bar). */
  fraction: number;
}

export interface Evolution {
  /** The stage shown: the highest of the computed one and the highest ever reached (no level loss). */
  level: number;
  /** What the data says today (it can dip when a concept goes back to yellow). */
  computed: number;
  current: Stage | null;
  next: Stage | null;
  /** Toward the next stage; `null` at the last one. */
  progress: StageProgress | null;
}

function meets(input: EvolutionInput, stage: Stage): boolean {
  return (Object.entries(stage.needs) as [Requirement, number][]).every(([key, need]) => input[key] >= need);
}

/** The stage the data reaches: each one needs the ones before it too. */
export function computeStage(input: EvolutionInput): number {
  let level = 0;
  for (const stage of STAGES) {
    if (!meets(input, stage)) break;
    level = stage.level;
  }
  return level;
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

function partLabel(key: Requirement, have: number, need: number, twoParts: boolean): string {
  const shown = Math.min(have, need);
  switch (key) {
    case 'answers':
      return `${shown} de ${need} ${plural(need, 'resposta', 'respostas')}`;
    case 'studyDays':
      return `${shown} de ${need} ${plural(need, 'dia de estudo', 'dias de estudo')}`;
    case 'mastered':
      return `${shown} de ${need} ${twoParts ? plural(need, 'conceito', 'conceitos') : plural(need, 'conceito dominado', 'conceitos dominados')}`;
    case 'solvedExercises':
      return `${shown} de ${need} ${plural(need, 'exercício', 'exercícios')}`;
  }
}

export function stageProgress(input: EvolutionInput, stage: Stage): StageProgress {
  const entries = Object.entries(stage.needs) as [Requirement, number][];
  const parts = entries.map(([key, need]) => ({ have: Math.min(input[key], need), need, label: partLabel(key, input[key], need, entries.length > 1) }));
  return {
    parts,
    label: parts.map((part) => part.label).join(' · '),
    fraction: Math.min(...parts.map((part) => (part.need > 0 ? part.have / part.need : 1))),
  };
}

/** The learner's evolution, given what the data says and the highest stage reached before on this device. */
export function evolution(input: EvolutionInput, highestReached = 0): Evolution {
  const computed = computeStage(input);
  const level = Math.min(STAGES.length, Math.max(computed, highestReached));
  const current = STAGES[level - 1] ?? null;
  const next = STAGES[level] ?? null;
  return { level, computed, current, next, progress: next ? stageProgress(input, next) : null };
}

/** The counts the stages need, from the study data. */
export function evolutionInput(data: {
  concepts: readonly Concept[];
  questions: readonly Question[];
  mastery: readonly Mastery[];
  studyDays: readonly StudyDay[];
  exercises: readonly Exercise[];
}): EvolutionInput {
  const days = data.studyDays;
  return {
    answers: days.reduce((sum, day) => sum + day.reviews, 0),
    studyDays: days.filter((day) => day.reviews > 0).length,
    mastered: masteryCounts(data.concepts, data.questions, data.mastery).green,
    solvedExercises: data.exercises.filter((exercise) => exercise.retiredAt === null && exercise.passedAt !== null).length,
  };
}

/** The mascot for a stage level (0 is "oi"). */
export function stageMascot(level: number): MascotState {
  return STAGES[level - 1]?.mascot ?? STAGE_ZERO.mascot;
}
