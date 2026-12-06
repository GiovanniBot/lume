import { format } from 'node:util';
import { questionPackSchema } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import samplePack from './sample-pack.json';

const pack = questionPackSchema.parse(samplePack);
const catalogIds = new Set(CONCEPT_CATALOG.map((concept) => concept.id));

/** Runs a snippet with a fake console, the way the learner would in Node. TypeScript is transpiled first. */
async function run(code: string, typescript: boolean): Promise<{ output: string; error: Error | null }> {
  const source = typescript ? ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText : code;
  const lines: string[] = [];
  const fakeConsole = { log: (...args: unknown[]) => lines.push(format(...args)) };
  let error: Error | null = null;
  try {
    new Function('console', source)(fakeConsole);
    await new Promise((resolve) => setTimeout(resolve, 10)); // let awaited code finish
  } catch (caught) {
    error = caught as Error;
  }
  return { output: lines.join(', '), error };
}

describe('sample pack', () => {
  it('uses ~8 catalog concepts with 2–3 questions each', () => {
    const perConcept = new Map<string, number>();
    for (const q of pack.questions) perConcept.set(q.conceptId, (perConcept.get(q.conceptId) ?? 0) + 1);
    expect(perConcept.size).toBeGreaterThanOrEqual(8);
    for (const [conceptId, count] of perConcept) {
      expect(catalogIds.has(conceptId), conceptId).toBe(true);
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it('follows the teaching instructions: 8–10 wrong answers, code of at most 12 lines', () => {
    for (const q of pack.questions) {
      expect(q.wrongAnswers.length, q.prompt).toBeGreaterThanOrEqual(8);
      expect(q.wrongAnswers.length, q.prompt).toBeLessThanOrEqual(10);
      if (q.code) expect(q.code.split('\n').length, q.code).toBeLessThanOrEqual(12);
    }
  });

  it.each(pack.questions.filter((q) => q.code).map((q, i) => [i, q] as const))(
    'snippet %i really does what its correct answer says',
    async (_, q) => {
      const { output, error } = await run(q.code!, q.conceptId.startsWith('ts-'));
      if (error) {
        expect(q.correctAnswer, error.message).toContain(error.name);
      } else if (/imprime|ordem/.test(q.prompt)) {
        expect(output).toBe(q.correctAnswer);
      }
      // A wrong option that equals the real output would be a second correct answer.
      if (!error) expect(q.wrongAnswers).not.toContain(output || '\u0000');
    },
  );
});
