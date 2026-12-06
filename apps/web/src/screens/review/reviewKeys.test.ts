import { describe, expect, it } from 'vitest';
import { reviewKeyAction } from './reviewKeys';

const base = { key: 'Enter', modifier: false, onOwnControl: false, answered: false, optionCount: 5 };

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
  });
});
