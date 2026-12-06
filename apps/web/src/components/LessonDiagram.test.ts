// @vitest-environment jsdom
import { lessonDiagrams, validateLessonDiagrams } from '@lume/core';
import { describe, expect, it } from 'vitest';
import samplePack from '../data/sample-pack.json';

/**
 * The diagrams Lume ships or teaches, checked against the installed Mermaid. jsdom has no layout, so Mermaid can parse
 * here but not draw (the drawing is checked in the browser); a parse is what breaks when Mermaid's syntax changes.
 */
describe('diagram syntax with the installed Mermaid', () => {
  const sampleDiagrams = samplePack.lessons.flatMap((lesson) => lessonDiagrams(lesson.body));
  // The example in docs/teaching-instructions.md.
  const taught = [
    'sequenceDiagram',
    '  accDescr: O navegador pede a página e o servidor responde com o HTML.',
    '  participant N as Navegador',
    '  participant S as Servidor',
    '  N->>S: GET /produtos',
    '  S-->>N: 200 + HTML',
  ].join('\n');

  it('the sample pack has its one diagram, and it follows the rules', () => {
    expect(sampleDiagrams).toHaveLength(1);
    for (const lesson of samplePack.lessons) expect(validateLessonDiagrams(lesson.body)).toEqual([]);
  });

  it.each([...sampleDiagrams.map((diagram) => diagram.source), taught])('parses %s', async (source) => {
    const { default: mermaid } = await import('mermaid');
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base' });
    expect(await mermaid.parse(source)).toMatchObject({ diagramType: expect.stringMatching(/^(flowchart|sequence)/) });
  });

  it('refuses a broken source (the figure then shows its fallback)', async () => {
    const { default: mermaid } = await import('mermaid');
    await expect(mermaid.parse('flowchart LR\n  A -->')).rejects.toThrow();
  });
});
