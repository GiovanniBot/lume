import { charLength } from './text';

/**
 * Diagrams in a base: a fenced block with the language `mermaid` (```mermaid … ```), drawn by the app with Mermaid.
 * The rules keep them small, accessible and unstyled (theming is the app's job):
 * - at most one per base;
 * - only `flowchart` / `graph` or `sequenceDiagram` (the first non-empty line);
 * - an `accDescr: <one sentence>` line (Mermaid's own accessibility description, single-line form): screen readers
 *   announce it and the learner reads it as the caption, and in place of the drawing when it can't be drawn;
 * - at most `LESSON_DIAGRAM_MAX` characters of source;
 * - no `click`, `href`, HTML tags, `%%{init}` directives or `classDef` / `class` / `style` / `linkStyle` lines.
 */
export const LESSON_DIAGRAM_MAX = 1500;
/** At most this many diagrams in one base. */
export const LESSON_DIAGRAMS_MAX = 1;

/** A fence opens or closes a code block: three backticks, then an optional language. Same rule as the app's parser. */
const FENCE = /^\s*```\s*([\w+-]*)\s*$/;
const DIAGRAM_KIND = /^(flowchart|graph|sequenceDiagram)(\s|$)/;
const ACC_DESCR = /^\s*accDescr\s*:\s*(\S.*?)\s*$/m;

/** A `mermaid` block of a lesson's text: its source (the lines between the fences). */
export interface LessonDiagramSource {
  source: string;
}

/** The `mermaid` blocks of a lesson's text, in order. A block never closed runs to the end, like in the app. */
export function lessonDiagrams(body: string): LessonDiagramSource[] {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const diagrams: LessonDiagramSource[] = [];
  for (let index = 0; index < lines.length; index++) {
    const fence = FENCE.exec(lines[index]!);
    if (!fence) continue;
    const code: string[] = [];
    index++;
    while (index < lines.length && !FENCE.test(lines[index]!)) code.push(lines[index++]!);
    if (fence[1]?.toLowerCase() === 'mermaid') diagrams.push({ source: code.join('\n') });
  }
  return diagrams;
}

/** The sentence of a diagram's `accDescr:` line (what it shows), or `null` without one. */
export function diagramDescription(source: string): string | null {
  return ACC_DESCR.exec(source)?.[1] ?? null;
}

/** Every rule a diagram breaks, in Portuguese (for the agent). Empty when it is fine. */
function diagramProblems(source: string): string[] {
  const problems: string[] = [];
  const first = source.split('\n').find((line) => line.trim() !== '')?.trim() ?? '';
  if (!DIAGRAM_KIND.test(first)) {
    problems.push('O diagrama precisa começar com "flowchart" (ou "graph") ou "sequenceDiagram"; os outros tipos não são aceitos.');
  }
  if (!diagramDescription(source)) {
    problems.push('O diagrama precisa de uma linha "accDescr: <uma frase>" dizendo o que ele mostra (é o que a pessoa lê se o desenho falhar).');
  }
  if (charLength(source) > LESSON_DIAGRAM_MAX) {
    problems.push(`O diagrama passou de ${LESSON_DIAGRAM_MAX} caracteres. Mostre menos coisas (umas 8 caixas no máximo).`);
  }
  if (/^\s*click\s/m.test(source) || /href/i.test(source)) problems.push('Sem "click" nem links no diagrama.');
  if (/<\/?[a-z!][^>]*>/i.test(source)) problems.push('Sem tags HTML no diagrama (nem <br>): use rótulos curtos.');
  if (/%%\s*\{/.test(source)) problems.push('Sem diretivas "%%{init}" no diagrama: o app cuida das cores e da fonte.');
  if (/^\s*(classDef|class|style|linkStyle)\s/m.test(source) || source.includes(':::')) {
    problems.push('Sem "classDef", "class", "style" nem "linkStyle" no diagrama: o app cuida das cores.');
  }
  return problems;
}

/**
 * Checks the diagrams of a lesson's text against the rules above. Returns every problem, in Portuguese; empty when
 * the text has no diagram or its diagram is fine. Pure: used by `lessonInputSchema`, so by `criar_licao` and the
 * pack import alike.
 */
export function validateLessonDiagrams(body: string): string[] {
  const diagrams = lessonDiagrams(body);
  const problems: string[] = [];
  if (diagrams.length > LESSON_DIAGRAMS_MAX) {
    problems.push(`Use no máximo ${LESSON_DIAGRAMS_MAX} diagrama por base (esta tem ${diagrams.length}).`);
  }
  for (const diagram of diagrams) problems.push(...diagramProblems(diagram.source));
  return [...new Set(problems)];
}

/**
 * A lesson's text with each `mermaid` block replaced by its `accDescr` sentence (for the tutor, which reads text, not
 * drawings). A block without one is left out.
 */
export function lessonTextWithoutDiagrams(body: string): string {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const fence = FENCE.exec(line);
    if (!fence) {
      out.push(line);
      continue;
    }
    const code: string[] = [];
    index++;
    while (index < lines.length && !FENCE.test(lines[index]!)) code.push(lines[index++]!);
    if (fence[1]?.toLowerCase() === 'mermaid') {
      const description = diagramDescription(code.join('\n'));
      if (description) out.push(`[Diagrama: ${description}]`);
    } else {
      out.push(line, ...code);
      if (index < lines.length) out.push(lines[index]!);
    }
  }
  return out.join('\n');
}
