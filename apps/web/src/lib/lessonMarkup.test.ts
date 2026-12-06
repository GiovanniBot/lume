import { describe, expect, it } from 'vitest';
import { blockText, parseInline, parseLesson } from './lessonMarkup';

describe('parseLesson', () => {
  it('reads paragraphs, subtitles, lists and fenced code in order', () => {
    const body = [
      'Quase todo sistema soma uma lista.',
      '',
      '## Um exemplo',
      '',
      '```js',
      'const total = [1, 2].reduce((sum, n) => sum + n, 0);',
      '```',
      '',
      '- primeiro item',
      '- segundo com `code`',
      '',
      'Fim.',
    ].join('\n');
    expect(parseLesson(body)).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Quase todo sistema soma uma lista.' }] },
      { kind: 'heading', parts: [{ kind: 'text', text: 'Um exemplo' }] },
      { kind: 'code', code: 'const total = [1, 2].reduce((sum, n) => sum + n, 0);', language: 'js' },
      {
        kind: 'list',
        items: [
          [{ kind: 'text', text: 'primeiro item' }],
          [
            { kind: 'text', text: 'segundo com ' },
            { kind: 'code', text: 'code' },
          ],
        ],
      },
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Fim.' }] },
    ]);
  });

  it('keeps the lines of a paragraph together and reads Windows line ends', () => {
    expect(parseLesson('Linha um\r\nlinha dois\r\n\r\nOutro')).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Linha um\nlinha dois' }] },
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Outro' }] },
    ]);
  });

  it('starts a list or a subtitle right under a paragraph line, without a blank line', () => {
    const blocks = parseLesson('Veja:\n- um\n- dois\n## Depois\ntexto');
    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'list', 'heading', 'paragraph']);
  });

  it('joins a line under a bullet to that item', () => {
    const [list] = parseLesson('- começa aqui\n  e continua');
    expect(list && blockText(list)).toBe('começa aqui\ne continua');
  });

  it('keeps everything inside a code block as typed, markers included', () => {
    const [code] = parseLesson('```\n## não é título\n- nem lista\n**nem negrito**\n```');
    expect(code).toEqual({ kind: 'code', code: '## não é título\n- nem lista\n**nem negrito**', language: null });
  });

  it('runs a code block never closed to the end', () => {
    expect(parseLesson('Antes\n\n```js\nlet a = 1;\nlet b = 2;')).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Antes' }] },
      { kind: 'code', code: 'let a = 1;\nlet b = 2;', language: 'js' },
    ]);
  });

  it('degrades what it does not know to plain paragraphs, HTML included', () => {
    const body = '<script>alert(1)</script>\n\n1. numerada\n\n> citação\n\n#semespaço\n\n-sem espaço';
    const blocks = parseLesson(body);
    expect(blocks.every((block) => block.kind === 'paragraph')).toBe(true);
    expect(blocks.map(blockText)).toEqual(['<script>alert(1)</script>', '1. numerada', '> citação', '#semespaço', '-sem espaço']);
  });

  it('gives nothing for an empty or blank body', () => {
    expect(parseLesson('')).toEqual([]);
    expect(parseLesson('  \n\n \n')).toEqual([]);
  });

  it('reads a mermaid block as a diagram with its accDescr sentence, in its place among the blocks', () => {
    const body = ['Antes.', '', '```mermaid', 'flowchart LR', '  accDescr: A leva a B.', '  A --> B', '```', '', 'Depois.'].join('\n');
    const blocks = parseLesson(body);
    expect(blocks).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Antes.' }] },
      { kind: 'diagram', source: 'flowchart LR\n  accDescr: A leva a B.\n  A --> B', description: 'A leva a B.' },
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Depois.' }] },
    ]);
    expect(blockText(blocks[1]!)).toBe('A leva a B.');
    expect(parseLesson('```mermaid\ngraph TD\nA --> B\n```')).toEqual([{ kind: 'diagram', source: 'graph TD\nA --> B', description: null }]);
  });

  it('drops closing hashes from a subtitle', () => {
    expect(parseLesson('## Título ##')).toEqual([{ kind: 'heading', parts: [{ kind: 'text', text: 'Título' }] }]);
  });
});

describe('parseInline', () => {
  it('reads bold and inline code', () => {
    expect(parseInline('O **valor inicial** é o `0` do fim.')).toEqual([
      { kind: 'text', text: 'O ' },
      { kind: 'bold', text: 'valor inicial' },
      { kind: 'text', text: ' é o ' },
      { kind: 'code', text: '0' },
      { kind: 'text', text: ' do fim.' },
    ]);
  });

  it('does not read bold inside inline code', () => {
    expect(parseInline('`a ** b ** c`')).toEqual([{ kind: 'code', text: 'a ** b ** c' }]);
  });

  it('leaves unpaired markers as typed', () => {
    expect(parseInline('2 ** 3 e um ` solto')).toEqual([{ kind: 'text', text: '2 ** 3 e um ` solto' }]);
    expect(parseInline('**aberto sem fechar')).toEqual([{ kind: 'text', text: '**aberto sem fechar' }]);
  });
});
