import { describe, expect, it } from 'vitest';
import { reviewMascot, type ReviewMascotInput } from './reviewMascot';

const base: ReviewMascotInput = { position: 2, selected: false, right: null, saving: false, saveFailed: 0, returned: null, peek: null };

describe('reviewMascot', () => {
  it('is curious about a new question, keyed to its position', () => {
    expect(reviewMascot(base)).toEqual({ state: 'curioso', eventKey: 'pergunta-2', still: false });
    expect(reviewMascot({ ...base, position: 3 }).eventKey).toBe('pergunta-3');
  });

  it('focuses while choosing', () => {
    expect(reviewMascot({ ...base, selected: true }).state).toBe('focado');
  });

  it('reacts to the confirmed answer', () => {
    expect(reviewMascot({ ...base, selected: true, right: true })).toMatchObject({ state: 'acerto', eventKey: 'resposta-2' });
    expect(reviewMascot({ ...base, selected: true, right: false })).toMatchObject({ state: 'revisar', eventKey: 'resposta-2' });
  });

  it('thinks while a slow save is pending, then reacts', () => {
    expect(reviewMascot({ ...base, right: true, saving: true }).state).toBe('pensando');
  });

  it('shows "sem-rede" when a save fails, above everything else', () => {
    expect(reviewMascot({ ...base, right: true, saveFailed: 1, returned: 1 })).toMatchObject({ state: 'sem-rede', eventKey: 'erro-1' });
  });

  it('welcomes the learner back once', () => {
    expect(reviewMascot({ ...base, returned: 1 })).toMatchObject({ state: 'retorno', eventKey: 'volta-1' });
  });

  it('shows a past answer still', () => {
    expect(reviewMascot({ ...base, peek: true })).toEqual({ state: 'acerto', eventKey: 'peek-2', still: true });
    expect(reviewMascot({ ...base, peek: false }).state).toBe('revisar');
  });
});
