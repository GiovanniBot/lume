import { COUNT_LIMITS } from './limits';
import { shuffle, type Rng } from './random';
import type { Question } from './types';

export interface ReviewOptions {
  options: string[];
  correctIndex: number;
}

/**
 * The options shown for one review: the correct answer plus 4 wrong ones picked at random,
 * all shuffled, so the learner can never memorise positions.
 */
export function sampleOptions(
  question: Pick<Question, 'correctAnswer' | 'wrongAnswers'>,
  rng: Rng = Math.random,
  count: number = COUNT_LIMITS.optionsShown,
): ReviewOptions {
  const wrong = shuffle(question.wrongAnswers, rng).slice(0, count - 1);
  const options = shuffle([question.correctAnswer, ...wrong], rng);
  return { options, correctIndex: options.indexOf(question.correctAnswer) };
}
