import type { Rng } from './random';
import { sampleOptions, type ReviewOptions } from './sampling';
import { requeueIfWrong, type SessionItem } from './session';
import type { Question } from './types';

export type QuestionLookup = ReadonlyMap<string, Pick<Question, 'correctAnswer' | 'wrongAnswers'>>;

export interface ReviewResult {
  conceptId: string;
  questionId: string;
  isRepeat: boolean;
  /** See `SessionItem.extra`: saved, but it doesn't move the box. */
  extra?: boolean;
  correct: boolean;
  chosenAnswer: string;
}

/**
 * A daily review in progress. Pure data: the screen keeps it in state and the
 * functions below move it forward, so the flow is testable without React.
 */
export interface ReviewState {
  /** Grows when a first wrong answer is queued again at the end. */
  queue: readonly SessionItem[];
  /** Index of the question on screen; equals queue.length when finished. */
  position: number;
  /** Options for the question on screen, sampled once per showing. */
  options: ReviewOptions | null;
  /** The option tapped but not yet confirmed; can change freely until the answer is confirmed. */
  selected: number | null;
  /** The confirmed answer for the question on screen, `null` while unanswered. */
  chosen: number | null;
  results: readonly ReviewResult[];
}

function optionsAt(queue: readonly SessionItem[], position: number, questions: QuestionLookup, rng: Rng): ReviewOptions | null {
  const item = queue[position];
  const question = item && questions.get(item.questionId);
  return question ? sampleOptions(question, rng) : null;
}

export function startReview(items: readonly SessionItem[], questions: QuestionLookup, rng: Rng = Math.random): ReviewState {
  return { queue: items, position: 0, options: optionsAt(items, 0, questions, rng), selected: null, chosen: null, results: [] };
}

export function currentItem(state: ReviewState): SessionItem | undefined {
  return state.queue[state.position];
}

export function isFinished(state: ReviewState): boolean {
  return state.position >= state.queue.length;
}

/** Questions answered so far, counting the one on screen once it has been answered. */
export function answeredCount(state: ReviewState): number {
  return state.position + (state.chosen === null ? 0 : 1);
}

/** Marks an option as the tentative answer. Ignored once the answer is confirmed or for an unknown option. */
export function selectOption(state: ReviewState, optionIndex: number): ReviewState {
  if (state.chosen !== null || state.options?.options[optionIndex] === undefined) return state;
  return state.selected === optionIndex ? state : { ...state, selected: optionIndex };
}

/** "Confirmar": records the selected option as the answer. Nothing happens without a selection. */
export function confirmSelection(state: ReviewState): { state: ReviewState; result: ReviewResult | null } {
  if (state.selected === null) return { state, result: null };
  return chooseOption(state, state.selected);
}

/** Records the pick for the question on screen. Returns the state unchanged if it was already answered. */
export function chooseOption(state: ReviewState, optionIndex: number): { state: ReviewState; result: ReviewResult | null } {
  const item = currentItem(state);
  const chosenAnswer = state.options?.options[optionIndex];
  if (!item || !state.options || state.chosen !== null || chosenAnswer === undefined) return { state, result: null };

  const correct = optionIndex === state.options.correctIndex;
  const result: ReviewResult = {
    conceptId: item.conceptId,
    questionId: item.questionId,
    isRepeat: item.isRepeat,
    ...(item.extra ? { extra: true } : {}),
    correct,
    chosenAnswer,
  };
  return {
    state: { ...state, selected: optionIndex, chosen: optionIndex, queue: requeueIfWrong(state.queue, item, correct), results: [...state.results, result] },
    result,
  };
}

/** "Continuar": moves to the next question (with freshly sampled options) or to the end. */
export function advance(state: ReviewState, questions: QuestionLookup, rng: Rng = Math.random): ReviewState {
  if (state.chosen === null) return state;
  const position = state.position + 1;
  return { ...state, position, selected: null, chosen: null, options: optionsAt(state.queue, position, questions, rng) };
}
