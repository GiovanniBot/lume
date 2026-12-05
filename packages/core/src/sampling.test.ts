import { describe, expect, it } from 'vitest';
import { seededRng } from './random';
import { sampleOptions } from './sampling';

const question = {
  correctAnswer: 'certa',
  wrongAnswers: ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'],
};

describe('sampleOptions', () => {
  it('shows the correct answer plus 4 distinct wrong ones', () => {
    const { options, correctIndex } = sampleOptions(question, seededRng(1));
    expect(options).toHaveLength(5);
    expect(new Set(options).size).toBe(5);
    expect(options[correctIndex]).toBe('certa');
    expect(options.filter((option) => question.wrongAnswers.includes(option))).toHaveLength(4);
  });

  it('puts the correct answer in every position over many reviews', () => {
    const rng = seededRng(2);
    const positions = new Set(Array.from({ length: 200 }, () => sampleOptions(question, rng).correctIndex));
    expect(positions).toEqual(new Set([0, 1, 2, 3, 4]));
  });

  it('eventually uses every wrong answer', () => {
    const rng = seededRng(3);
    const used = new Set(Array.from({ length: 100 }, () => sampleOptions(question, rng).options).flat());
    for (const wrong of question.wrongAnswers) expect(used).toContain(wrong);
  });

  it('is reproducible with the same seed', () => {
    expect(sampleOptions(question, seededRng(9))).toEqual(sampleOptions(question, seededRng(9)));
  });

  it('works with exactly 4 wrong answers', () => {
    const { options } = sampleOptions({ correctAnswer: 'c', wrongAnswers: ['a', 'b', 'd', 'e'] }, seededRng(4));
    expect([...options].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});
