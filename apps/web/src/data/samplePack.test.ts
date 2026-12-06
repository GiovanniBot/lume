import { format } from 'node:util';
import vm from 'node:vm';
import { LESSON_BODY_MIN, TEXT_LIMITS, buildPath, questionPackSchema, runtimeSource, stepKey, type exerciseRuntime, type RunResult } from '@lume/core';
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

/** Runs an exercise the way the sandbox does: the serialized runtime in a fresh global scope. */
async function runExerciseInVm(code: string, tests: { name: string; code: string }[]): Promise<RunResult> {
  const context = vm.createContext({ console: { log() {} } });
  const runtime = vm.runInContext(`(${runtimeSource()})()`, context) as ReturnType<typeof exerciseRuntime>;
  const collector = runtime.createCollector(
    tests.map((test) => test.name),
    3000,
    0,
  );
  await runtime.runExercise(
    { code, tests },
    { load: (source, fileName) => void vm.runInContext(source, context, { filename: fileName, timeout: 3000 }), emit: collector.add, now: () => 0 },
  );
  return collector.result(false, 0);
}

// Reference solutions live only here, never in the pack: the learner and the agent never see them.
const SOLUTIONS: Record<string, string> = {
  'Total do carrinho': 'function cartTotal(items) {\n  return items.reduce((total, item) => total + item.price * item.quantity, 0);\n}',
  'Contador de cliques':
    'function createCounter() {\n  let total = 0;\n  return {\n    click() {\n      total += 1;\n      return total;\n    },\n    reset() {\n      total = 0;\n    },\n  };\n}',
};

describe('sample pack exercises', () => {
  it('has a couple of exercises on catalog concepts', () => {
    expect(pack.exercises.length).toBeGreaterThanOrEqual(1);
    expect(pack.exercises.length).toBeLessThanOrEqual(3);
    for (const exercise of pack.exercises) expect(catalogIds.has(exercise.conceptId), exercise.conceptId).toBe(true);
  });

  it.each(pack.exercises.map((exercise) => [exercise.title, exercise] as const))('%s fails as given and passes when solved', async (title, exercise) => {
    const starter = await runExerciseInVm(exercise.starterCode, exercise.tests);
    expect(starter.tests.every((test) => !test.passed)).toBe(true);
    const solved = await runExerciseInVm(SOLUTIONS[title]!, exercise.tests);
    expect(solved.status).toBe('done');
    expect(solved.tests.filter((test) => !test.passed)).toEqual([]);
  });
});

describe('sample pack lessons', () => {
  /** Words of prose: a diagram's source is not text the learner reads as prose. */
  const words = (text: string) =>
    text
      .replace(/```mermaid\n[\s\S]*?\n```/g, '')
      .split(/\s+/)
      .filter(Boolean).length;

  it('has one lesson for the concept of each exercise, so local mode shows a real path', () => {
    expect(pack.lessons.map((lesson) => lesson.conceptId).sort()).toEqual(pack.exercises.map((exercise) => exercise.conceptId).sort());
    // Imported together, everything is as old: the path goes base → exercício → base → exercício.
    const createdAt = '2026-12-06T10:00:00Z';
    const steps = buildPath({
      lessons: pack.lessons.map((lesson, i) => ({ ...lesson, id: `l${i}`, userId: 'local', createdAt, retiredAt: null, readAt: null })),
      exercises: pack.exercises.map((exercise, i) => ({
        ...exercise,
        id: `e${i}`,
        userId: 'local',
        createdAt,
        retiredAt: null,
        code: null,
        attempts: 0,
        passedAt: null,
        lastRunAt: null,
        lastPassed: null,
        lastTotal: null,
      })),
    });
    expect(steps.map((step) => step.kind)).toEqual(['lesson', 'exercise', 'lesson', 'exercise']);
    expect(steps.map(stepKey)).toEqual(['lesson:l0', 'exercise:e0', 'lesson:l1', 'exercise:e1']);
  });

  it.each(pack.lessons.map((lesson) => [lesson.title, lesson] as const))('%s follows the rules for a base', (_, lesson) => {
    expect(lesson.body.length).toBeGreaterThanOrEqual(LESSON_BODY_MIN);
    expect(lesson.body.length).toBeLessThanOrEqual(TEXT_LIMITS.lessonBody);
    expect(words(lesson.body)).toBeGreaterThanOrEqual(200);
    expect(words(lesson.body)).toBeLessThanOrEqual(450);
    // Only the allowed markup: no HTML, images or links.
    expect(lesson.body).not.toMatch(/<\/?[a-z][^>]*>|!\[|\]\(|https?:\/\//i);
    expect(lesson.body).toMatch(/^## /m);
    expect(lesson.body).toMatch(/```js\n[\s\S]+?\n```/);
    // Ends with the bridge to the exercise.
    expect(lesson.body.split('\n\n').at(-1)).toMatch(/^Agora é a sua vez: /);
  });

  it.each(pack.lessons.map((lesson) => [lesson.title, lesson] as const))('%s never gives away the paired exercise', (_, lesson) => {
    const exercise = pack.exercises.find((item) => item.conceptId === lesson.conceptId)!;
    const solution = SOLUTIONS[exercise.title]!;
    // The exercise's function name and the solution's lines with real content stay out of the base.
    const name = /function (\w+)/.exec(exercise.starterCode)![1]!;
    expect(lesson.body).not.toContain(name);
    for (const line of solution.split('\n').map((item) => item.trim()).filter((item) => item.length > 8)) {
      expect(lesson.body, line).not.toContain(line);
    }
  });
});
