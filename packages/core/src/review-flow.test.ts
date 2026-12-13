import { describe, expect, it } from 'vitest';
import { seededRng } from './random';
import {
  advance,
  answerDontKnow,
  answeredCount,
  chooseOption,
  confirmSelection,
  currentItem,
  DONT_KNOW,
  isFinished,
  selectOption,
  startReview,
} from './review-flow';

const questions = new Map([
  ['q1', { correctAnswer: 'c1', wrongAnswers: ['a', 'b', 'd', 'e', 'f', 'g'] }],
  ['q2', { correctAnswer: 'c2', wrongAnswers: ['a', 'b', 'd', 'e', 'f', 'g'] }],
]);
const items = [
  { conceptId: 'x', questionId: 'q1' },
  { conceptId: 'y', questionId: 'q2' },
];

const pickCorrect = (state: ReturnType<typeof startReview>) => chooseOption(state, state.options!.correctIndex);
const pickWrong = (state: ReturnType<typeof startReview>) => chooseOption(state, (state.options!.correctIndex + 1) % 5);

describe('review flow', () => {
  it('shows five sampled options for the first question', () => {
    const state = startReview(items, questions, seededRng(1));
    expect(currentItem(state)?.questionId).toBe('q1');
    expect(state.options?.options).toHaveLength(5);
    expect(state.options?.options[state.options.correctIndex]).toBe('c1');
  });

  it('runs a session where a wrong answer does not come back', () => {
    const rng = seededRng(2);
    let state = startReview(items, questions, rng);

    const first = pickWrong(state);
    expect(first.result).toMatchObject({ questionId: 'q1', correct: false });
    state = advance(first.state, questions, rng);
    expect(state.queue).toHaveLength(2);
    expect(answeredCount(state)).toBe(1);

    state = advance(pickCorrect(state).state, questions, rng);
    expect(isFinished(state)).toBe(true);
    expect(state.options).toBeNull();
    expect(state.results.map((r) => [r.questionId, r.correct])).toEqual([
      ['q1', false],
      ['q2', true],
    ]);
  });

  it('ignores a second pick and "Continuar" before answering', () => {
    const state = startReview(items, questions, seededRng(3));
    expect(advance(state, questions)).toBe(state);
    const answered = pickCorrect(state).state;
    expect(chooseOption(answered, 0)).toEqual({ state: answered, result: null });
  });

  it('records the text of the chosen option', () => {
    const state = startReview(items, questions, seededRng(4));
    const { result } = chooseOption(state, 2);
    expect(result?.chosenAnswer).toBe(state.options?.options[2]);
  });

  it('lets the learner change the selection freely before confirming', () => {
    let state = startReview(items, questions, seededRng(5));
    expect(state.selected).toBeNull();
    state = selectOption(state, 1);
    state = selectOption(state, 3);
    expect(state.selected).toBe(3);
    expect(state.chosen).toBeNull();
    expect(state.results).toHaveLength(0);
    expect(answeredCount(state)).toBe(0);
    // An option that does not exist is ignored.
    expect(selectOption(state, 9)).toBe(state);
  });

  it('records the answer only on confirm', () => {
    const start = startReview(items, questions, seededRng(6));
    expect(confirmSelection(start)).toEqual({ state: start, result: null });

    const selected = selectOption(start, 2);
    const { state, result } = confirmSelection(selected);
    expect(result).toMatchObject({ questionId: 'q1', chosenAnswer: start.options?.options[2] });
    expect(state.chosen).toBe(2);
    expect(state.results).toHaveLength(1);
    expect(answeredCount(state)).toBe(1);

    // After confirming, the selection is locked and a second confirm records nothing.
    expect(selectOption(state, 0)).toBe(state);
    expect(confirmSelection(state)).toEqual({ state, result: null });
  });

  it('clears the selection when moving to the next question', () => {
    const rng = seededRng(7);
    const state = startReview(items, questions, rng);
    const next = advance(confirmSelection(selectOption(state, 0)).state, questions, rng);
    expect(next.selected).toBeNull();
    expect(next.chosen).toBeNull();
    expect(currentItem(next)?.questionId).toBe('q2');
  });

  it('carries an extra question into its result', () => {
    const state = startReview([{ conceptId: 'x', questionId: 'q1', extra: true }], questions, seededRng(1));
    expect(pickCorrect(state).result).toMatchObject({ questionId: 'q1', extra: true });
    expect(pickCorrect(startReview(items, questions, seededRng(1))).result).not.toHaveProperty('extra');
  });

  it('records "Não sei" as a wrong answer with no option chosen, and moves on', () => {
    const rng = seededRng(8);
    const start = selectOption(startReview(items, questions, rng), 1);
    const { state, result } = answerDontKnow(start);
    expect(result).toEqual({ conceptId: 'x', questionId: 'q1', correct: false, chosenAnswer: '', dontKnow: true });
    // No option is marked: the selection is dropped and `chosen` is the sentinel.
    expect(state.chosen).toBe(DONT_KNOW);
    expect(state.selected).toBeNull();
    expect(answeredCount(state)).toBe(1);
    // Locked like any answer: no new selection, confirm or second "Não sei".
    expect(selectOption(state, 0)).toBe(state);
    expect(confirmSelection(state)).toEqual({ state, result: null });
    expect(answerDontKnow(state)).toEqual({ state, result: null });

    const next = advance(state, questions, rng);
    expect(currentItem(next)?.questionId).toBe('q2');
    expect(next.chosen).toBeNull();
    expect(next.results).toEqual([result]);
  });

  it('ignores "Não sei" once the question was answered, and keeps an extra question extra', () => {
    const answered = pickWrong(startReview(items, questions, seededRng(9))).state;
    expect(answerDontKnow(answered)).toEqual({ state: answered, result: null });
    const extra = startReview([{ conceptId: 'x', questionId: 'q1', extra: true }], questions, seededRng(1));
    expect(answerDontKnow(extra).result).toMatchObject({ extra: true, dontKnow: true });
    expect(answerDontKnow(startReview([], questions))).toMatchObject({ result: null });
  });

  it('is finished right away with nothing due', () => {
    expect(isFinished(startReview([], questions))).toBe(true);
  });
});
