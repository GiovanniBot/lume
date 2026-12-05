import { describe, expect, it } from 'vitest';
import { highlight } from './highlight';

describe('highlight', () => {
  it('splits keywords, strings, numbers and comments, keeping every character', () => {
    const code = "const nome = 'Ana'; // oi\nlet n = 42;";
    const tokens = highlight(code);
    expect(tokens.map((t) => t.text).join('')).toBe(code);
    expect(tokens.filter((t) => t.kind !== 'plain')).toEqual([
      { kind: 'keyword', text: 'const' },
      { kind: 'string', text: "'Ana'" },
      { kind: 'comment', text: '// oi' },
      { kind: 'keyword', text: 'let' },
      { kind: 'number', text: '42' },
    ]);
  });

  it('keeps template literals whole and does not colour words inside identifiers', () => {
    const tokens = highlight('const constante = `${a} if`;');
    expect(tokens.find((t) => t.kind === 'string')?.text).toBe('`${a} if`');
    expect(tokens.filter((t) => t.kind === 'keyword').map((t) => t.text)).toEqual(['const']);
  });
});
