import { describe, expect, it } from 'vitest';
import { reviewKeyAction } from './reviewKeys';

const base = { key: 'Enter', modifier: false, onOwnControl: false, answered: false, optionCount: 5, peeking: false, canGoBack: false, tutorOpen: false };

describe('reviewKeyAction', () => {
  it('selects with the number keys before answering', () => {
    expect(reviewKeyAction({ ...base, key: '3' })).toEqual({ type: 'select', index: 2 });
    expect(reviewKeyAction({ ...base, key: '6' })).toBeNull();
    expect(reviewKeyAction({ ...base, key: '0' })).toBeNull();
    expect(reviewKeyAction({ ...base, key: '2', answered: true })).toBeNull();
  });

  it('confirms with Enter, then continues', () => {
    expect(reviewKeyAction(base)).toEqual({ type: 'confirm' });
    expect(reviewKeyAction({ ...base, answered: true })).toEqual({ type: 'continue' });
  });

  it('leaves Enter and the numbers to a focused header control', () => {
    expect(reviewKeyAction({ ...base, onOwnControl: true })).toBeNull();
    expect(reviewKeyAction({ ...base, key: '1', onOwnControl: true })).toBeNull();
  });

  it('leaves the review with Escape, wherever the focus is', () => {
    expect(reviewKeyAction({ ...base, key: 'Escape' })).toEqual({ type: 'leave' });
    expect(reviewKeyAction({ ...base, key: 'Escape', onOwnControl: true })).toEqual({ type: 'leave' });
  });

  it('ignores keys held with a modifier', () => {
    expect(reviewKeyAction({ ...base, modifier: true })).toBeNull();
    expect(reviewKeyAction({ ...base, key: 'Escape', modifier: true })).toBeNull();
    expect(reviewKeyAction({ ...base, key: 'ArrowLeft', canGoBack: true, modifier: true })).toBeNull();
  });

  it('looks back with the left arrow, answered or not, when there is an earlier question', () => {
    expect(reviewKeyAction({ ...base, key: 'ArrowLeft', canGoBack: true })).toEqual({ type: 'back' });
    expect(reviewKeyAction({ ...base, key: 'ArrowLeft', canGoBack: true, answered: true })).toEqual({ type: 'back' });
    expect(reviewKeyAction({ ...base, key: 'ArrowLeft', canGoBack: true, onOwnControl: true })).toEqual({ type: 'back' });
    expect(reviewKeyAction({ ...base, key: 'ArrowLeft' })).toBeNull();
  });

  it('ignores the right arrow on the live question', () => {
    expect(reviewKeyAction({ ...base, key: 'ArrowRight', canGoBack: true })).toBeNull();
  });

  it('while looking back, moves with the arrows and Enter, and leaves with Escape', () => {
    const peeking = { ...base, peeking: true, answered: true, canGoBack: true };
    expect(reviewKeyAction({ ...peeking, key: 'ArrowLeft' })).toEqual({ type: 'back' });
    expect(reviewKeyAction({ ...peeking, key: 'ArrowLeft', canGoBack: false })).toBeNull();
    expect(reviewKeyAction({ ...peeking, key: 'ArrowRight' })).toEqual({ type: 'forward' });
    expect(reviewKeyAction({ ...peeking, key: 'ArrowRight', onOwnControl: true })).toEqual({ type: 'forward' });
    expect(reviewKeyAction({ ...peeking, key: 'Enter' })).toEqual({ type: 'forward' });
    expect(reviewKeyAction({ ...peeking, key: 'Enter', onOwnControl: true })).toBeNull();
    expect(reviewKeyAction({ ...peeking, key: 'Escape' })).toEqual({ type: 'leave' });
  });

  it('leaves every key to the tutor while its panel is open', () => {
    const open = { ...base, tutorOpen: true, answered: true, canGoBack: true };
    expect(reviewKeyAction(open)).toBeNull();
    expect(reviewKeyAction({ ...open, key: 'Escape' })).toBeNull();
    expect(reviewKeyAction({ ...open, key: 'ArrowLeft' })).toBeNull();
    expect(reviewKeyAction({ ...open, key: 'ArrowRight', peeking: true })).toBeNull();
    expect(reviewKeyAction({ ...open, key: 'Enter', peeking: true })).toBeNull();
    expect(reviewKeyAction({ ...open, key: '2', answered: false })).toBeNull();
  });

  it('does not select while looking back, even before the live question is answered', () => {
    expect(reviewKeyAction({ ...base, key: '2', peeking: true, canGoBack: true })).toBeNull();
  });
});
