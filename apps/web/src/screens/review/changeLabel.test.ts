import { describe, expect, it } from 'vitest';
import { changeLabel } from './changeLabel';

const today = '2026-12-05';

describe('changeLabel', () => {
  it('shows the colour change when there is one', () => {
    expect(changeLabel({ conceptId: 'a', from: 1, to: 2 }, '2026-12-08', today)).toEqual({ color: 'yellow', label: 'Começando → Firmando' });
    expect(changeLabel({ conceptId: 'a', from: 2, to: 0 }, today, today)).toEqual({ color: 'red', label: 'Firmando → Começando' });
  });

  it('says when the concept comes back when the colour stayed', () => {
    expect(changeLabel({ conceptId: 'a', from: 0, to: 1 }, '2026-12-06', today)).toEqual({ color: 'red', label: 'volta amanhã' });
    expect(changeLabel({ conceptId: 'a', from: 2, to: 3 }, '2026-12-08', today)).toEqual({ color: 'yellow', label: 'volta em 3 dias' });
  });

  it('falls back to the colour name without a due day', () => {
    expect(changeLabel({ conceptId: 'a', from: 0, to: 1 }, undefined, today)).toEqual({ color: 'red', label: 'Começando' });
  });
});
