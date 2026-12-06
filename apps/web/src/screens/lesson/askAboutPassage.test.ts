import { describe, expect, it } from 'vitest';
import { ASK_PASSAGE_MAX, askAboutPassage } from './askAboutPassage';

describe('askAboutPassage', () => {
  it('quotes the passage on one line', () => {
    expect(askAboutPassage('  A função de fora\n  já acabou.  ')).toBe('Não entendi este trecho: "A função de fora já acabou."');
  });

  it(`cuts a long passage near ${ASK_PASSAGE_MAX} characters, with an ellipsis`, () => {
    const text = askAboutPassage('é'.repeat(ASK_PASSAGE_MAX * 2));
    const passage = /"(.*)"$/.exec(text)![1]!;
    expect(Array.from(passage)).toHaveLength(ASK_PASSAGE_MAX);
    expect(passage.endsWith('…')).toBe(true);
    expect(askAboutPassage('x'.repeat(ASK_PASSAGE_MAX))).toBe(`Não entendi este trecho: "${'x'.repeat(ASK_PASSAGE_MAX)}"`);
  });
});
