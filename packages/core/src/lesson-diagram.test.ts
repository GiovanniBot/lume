import { describe, expect, it } from 'vitest';
import { LESSON_DIAGRAM_MAX, diagramDescription, lessonDiagrams, lessonTextWithoutDiagrams, validateLessonDiagrams } from './lesson-diagram';
import { lessonInputSchema, questionPackSchema } from './schemas';

const diagram = (lines: string[]) => ['```mermaid', ...lines, '```'].join('\n');
const flow = diagram([
  'flowchart LR',
  '  accDescr: createGreeter devolve a função greet, que continua enxergando storeName.',
  '  A["createGreeter"] -->|devolve| B["greet"]',
  '  B -.->|continua enxergando| C["storeName"]',
]);
const prose = 'Uma função lembra das variáveis de onde nasceu. '.repeat(6);
const body = (...parts: string[]) => [prose, ...parts, prose].join('\n\n');

describe('lessonDiagrams', () => {
  it('finds only mermaid blocks, an unclosed one running to the end', () => {
    expect(lessonDiagrams(body('```js\nconst a = 1;\n```'))).toEqual([]);
    expect(lessonDiagrams(body(flow)).map((item) => item.source.split('\n')[0])).toEqual(['flowchart LR']);
    expect(lessonDiagrams('texto\n```Mermaid\ngraph TD\n  A --> B')).toEqual([{ source: 'graph TD\n  A --> B' }]);
  });
});

describe('diagramDescription', () => {
  it('reads the single-line accDescr', () => {
    expect(diagramDescription('flowchart LR\n  accDescr:   O pedido vai e a resposta volta.  \n  A --> B')).toBe('O pedido vai e a resposta volta.');
    expect(diagramDescription('flowchart LR\n  accDescr {\n  várias linhas\n  }')).toBeNull();
    expect(diagramDescription('flowchart LR\n  A --> B')).toBeNull();
  });
});

describe('validateLessonDiagrams', () => {
  it('accepts a base without diagrams, a flowchart, a graph and a sequence diagram', () => {
    expect(validateLessonDiagrams(prose)).toEqual([]);
    expect(validateLessonDiagrams(body(flow))).toEqual([]);
    expect(validateLessonDiagrams(body(diagram(['graph TD', 'accDescr: A leva a B.', 'A --> B'])))).toEqual([]);
    expect(validateLessonDiagrams(body(diagram(['sequenceDiagram', '  accDescr: O navegador pede e o servidor responde.', '  Browser->>Server: GET /', '  Server-->>Browser: 200'])))).toEqual([]);
    // A two-way arrow is not an HTML tag.
    expect(validateLessonDiagrams(body(diagram(['flowchart LR', 'accDescr: Ida e volta.', 'A <--> B'])))).toEqual([]);
  });

  it('allows one diagram per base', () => {
    expect(validateLessonDiagrams(body(flow, flow))).toEqual(['Use no máximo 1 diagrama por base (esta tem 2).']);
  });

  it('allows only flowchart, graph and sequenceDiagram', () => {
    for (const kind of ['pie', 'classDiagram', 'gitGraph', 'flowchart-elk LR', '']) {
      const problems = validateLessonDiagrams(body(diagram([kind, 'accDescr: Uma frase.', 'A --> B'])));
      expect(problems.some((problem) => problem.includes('precisa começar')), kind).toBe(true);
    }
  });

  it('needs an accDescr line', () => {
    expect(validateLessonDiagrams(body(diagram(['flowchart LR', 'A --> B'])))).toEqual([
      'O diagrama precisa de uma linha "accDescr: <uma frase>" dizendo o que ele mostra (é o que a pessoa lê se o desenho falhar).',
    ]);
  });

  it(`caps the source at ${LESSON_DIAGRAM_MAX} characters`, () => {
    const filler = (length: number) => ['flowchart LR', 'accDescr: Uma frase.', `A["${'x'.repeat(length)}"]`].join('\n');
    const fits = filler(LESSON_DIAGRAM_MAX - filler(0).length);
    expect(fits).toHaveLength(LESSON_DIAGRAM_MAX);
    expect(validateLessonDiagrams(body(diagram([fits])))).toEqual([]);
    expect(validateLessonDiagrams(body(diagram([`${fits}x`])))[0]).toContain(`${LESSON_DIAGRAM_MAX} caracteres`);
  });

  it('refuses clicks, links, HTML, init directives and styles', () => {
    const bad = (line: string) => validateLessonDiagrams(body(diagram(['flowchart LR', 'accDescr: Uma frase.', 'A --> B', line])));
    expect(bad('click A callback')).toEqual(['Sem "click" nem links no diagrama.']);
    expect(bad('A --> C["<a href=x>x</a>"]')).toHaveLength(2);
    expect(bad('A --> C["um<br>dois"]')).toEqual(['Sem tags HTML no diagrama (nem <br>): use rótulos curtos.']);
    expect(bad("%%{init: {'theme': 'dark'}}%%")).toEqual(['Sem diretivas "%%{init}" no diagrama: o app cuida das cores e da fonte.']);
    for (const line of ['classDef hot fill:#f00', 'class A hot', 'style A fill:#f00', 'linkStyle 0 stroke:#f00', 'A:::hot --> B']) {
      expect(bad(line), line).toEqual(['Sem "classDef", "class", "style" nem "linkStyle" no diagrama: o app cuida das cores.']);
    }
  });
});

describe('lessonTextWithoutDiagrams', () => {
  it('replaces a diagram by its sentence and keeps code blocks as they are', () => {
    const text = ['Antes.', '```js', 'const a = 1;', '```', flow, 'Depois.'].join('\n');
    expect(lessonTextWithoutDiagrams(text)).toBe(
      ['Antes.', '```js', 'const a = 1;', '```', '[Diagrama: createGreeter devolve a função greet, que continua enxergando storeName.]', 'Depois.'].join('\n'),
    );
    expect(lessonTextWithoutDiagrams('Sem nada.')).toBe('Sem nada.');
  });
});

describe('lessonInputSchema with diagrams', () => {
  const valid = { conceptId: 'js-closures', title: 'Closures' };

  it('accepts a valid diagram and refuses a broken one, in a pack too', () => {
    expect(lessonInputSchema.safeParse({ ...valid, body: body(flow) }).success).toBe(true);
    const broken = lessonInputSchema.safeParse({ ...valid, body: body(flow, flow) });
    expect(broken.success).toBe(false);
    expect(broken.error!.issues.map((issue) => [issue.path, issue.message])).toEqual([[['body'], 'Use no máximo 1 diagrama por base (esta tem 2).']]);
    const pack = { format: 'lume-pack', version: 1, lessons: [{ ...valid, body: body(diagram(['pie', 'accDescr: x'])) }] };
    expect(questionPackSchema.safeParse(pack).success).toBe(false);
  });
});
