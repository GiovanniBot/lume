import { describe, expect, it } from 'vitest';
import { charLength, normalizeOption } from './text';

describe('charLength', () => {
  it('counts code points like Postgres char_length', () => {
    expect(charLength('ação')).toBe(4);
    expect(charLength('🔥')).toBe(1);
    expect('🔥'.length).toBe(2);
  });
});

describe('normalizeOption', () => {
  it('ignores case and extra whitespace', () => {
    expect(normalizeOption('  Retorna\n  UNDEFINED ')).toBe('retorna undefined');
  });
});
