export type TokenKind = 'keyword' | 'string' | 'number' | 'comment' | 'plain';

export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set(
  (
    'async await break case catch class const continue default delete do else export extends false finally for ' +
    'from function if import in instanceof let new null of return switch this throw true try type typeof ' +
    'undefined var void while interface number string boolean'
  ).split(' '),
);

// One pass over the code: comments, strings (incl. template literals), numbers, words, anything else.
const TOKEN_PATTERN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g;

/**
 * A deliberately small JavaScript/TypeScript highlighter: enough to make short review
 * snippets easier to read, without shipping a full parser to the phone.
 */
export function highlight(code: string): Token[] {
  const tokens: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    const last = tokens.at(-1);
    if (last && last.kind === kind) last.text += text;
    else tokens.push({ kind, text });
  };

  let cursor = 0;
  for (const match of code.matchAll(TOKEN_PATTERN)) {
    if (match.index > cursor) push('plain', code.slice(cursor, match.index));
    const [text, comment, string, number, word] = match;
    if (comment) push('comment', text);
    else if (string) push('string', text);
    else if (number) push('number', text);
    else push(word && KEYWORDS.has(word) ? 'keyword' : 'plain', text);
    cursor = match.index + text.length;
  }
  if (cursor < code.length) push('plain', code.slice(cursor));
  return tokens;
}
