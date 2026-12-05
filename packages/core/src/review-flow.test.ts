import { describe, expect, it } from 'vitest';
import { seededRng } from './random';
import { advance, answeredCount, chooseOption, currentItem, isFinished, startReview } from './review-flow';

const questions = new Map([
  ['q1', { correctAnswer: 'c1', wrongAnswers: ['a', 'b', 'd', 'e', 'f', 'g'] }],
  ['q2', { correctAnswer: 'c2', wrongAnswers: ['a', 'b', 'd', 'e', 'f', 'g'] }],
]);
const items = [
  { conceptId: 'x', questionId: 'q1', isRepeat: false },
  { conceptId: 'y', questionId: 'q2', isRepeat: false },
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

  it('runs a session with a wrong answer coming back once at the end', () => {
    const rng = seededRng(2);
    let state = startReview(items, questions, rng);

    const first = pickWrong(state);
    expect(first.result).toMatchObject({ questionId: 'q1', correct: false, isRepeat: false });
    state = advance(first.state, questions, rng);
    expect(state.queue).toHaveLength(3);
    expect(answeredCount(state)).toBe(1);

    state = advance(pickCorrect(state).state, questions, rng);
    expect(currentItem(state)).toEqual({ conceptId: 'x', questionId: 'q1', isRepeat: true });

    // Wrong again on the repeat: it does not come back a second time.
    const repeat = pickWrong(state);
    expect(repeat.result?.isRepeat).toBe(true);
    state = advance(repeat.state, questions, rng);
    expect(isFinished(state)).toBe(true);
    expect(state.options).toBeNull();
    expect(state.results.map((r) => [r.questionId, r.correct, r.isRepeat])).toEqual([
      ['q1', false, false],
      ['q2', true, false],
      ['q1', false, true],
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

  it('is finished right away with nothing due', () => {
    expect(isFinished(startReview([], questions))).toBe(true);
  });
});
