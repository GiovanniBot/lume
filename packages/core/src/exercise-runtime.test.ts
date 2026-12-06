import vm from 'node:vm';
import { describe, expect as vitestExpect, it } from 'vitest';
import type { RunResult } from './exercise-protocol';
import { exerciseRuntime, type RuntimeEvent } from './exercise-runtime';
import { buildRunnerDocument, runtimeSource } from './exercise-sandbox';

const runtime = exerciseRuntime();
const expect = runtime.createExpect();

/** The failure message of an assertion, or null when it passes. */
function failureOf(assertion: () => void): string | null {
  try {
    assertion();
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

describe('expect', () => {
  it('toBe compares with Object.is and explains in Portuguese', () => {
    vitestExpect(failureOf(() => expect(5).toBe(5))).toBeNull();
    vitestExpect(failureOf(() => expect(2 + 2).toBe(5))).toBe('Esperava 5, recebeu 4');
    vitestExpect(failureOf(() => expect('a').toBe('b'))).toBe('Esperava "b", recebeu "a"');
    vitestExpect(failureOf(() => expect(NaN).toBe(NaN))).toBeNull();
    vitestExpect(failureOf(() => expect([1]).toBe([1]))).toMatch(/não o mesmo objeto \(para comparar o conteúdo, use toEqual\)/);
    vitestExpect(failureOf(() => expect(1).not.toBe(1))).toBe('Esperava um valor diferente de 1');
  });

  it('toEqual compares deeply', () => {
    vitestExpect(failureOf(() => expect({ a: [1, { b: 2 }] }).toEqual({ a: [1, { b: 2 }] }))).toBeNull();
    vitestExpect(failureOf(() => expect([1, 2]).toEqual([1, 3]))).toBe('Esperava [1, 3], recebeu [1, 2]');
    vitestExpect(failureOf(() => expect({ a: 1, b: undefined }).toEqual({ a: 1 }))).toBeNull();
    vitestExpect(failureOf(() => expect(new Map([[1, 'a']])).toEqual(new Map([[1, 'a']])))).toBeNull();
    vitestExpect(failureOf(() => expect(new Set([1, 2])).toEqual(new Set([2, 1])))).toBeNull();
    vitestExpect(failureOf(() => expect([1]).toEqual({ 0: 1 }))).not.toBeNull();
    vitestExpect(failureOf(() => expect(new Date(0)).toEqual(new Date(0)))).toBeNull();
    vitestExpect(failureOf(() => expect({ a: 1 }).not.toEqual({ a: 2 }))).toBeNull();
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    vitestExpect(failureOf(() => expect(cyclic).toEqual(cyclic))).toBeNull();
  });

  it('toBeTruthy and toBeFalsy', () => {
    vitestExpect(failureOf(() => expect(1).toBeTruthy())).toBeNull();
    vitestExpect(failureOf(() => expect(0).toBeTruthy())).toBe('Esperava um valor verdadeiro, recebeu 0');
    vitestExpect(failureOf(() => expect('').toBeFalsy())).toBeNull();
    vitestExpect(failureOf(() => expect('a').toBeFalsy())).toBe('Esperava um valor falso, recebeu "a"');
  });

  it('toContain works on text and lists', () => {
    vitestExpect(failureOf(() => expect('banana').toContain('nan'))).toBeNull();
    vitestExpect(failureOf(() => expect([1, 2]).toContain(3))).toBe('Esperava que [1, 2] contivesse 3');
    vitestExpect(failureOf(() => expect(new Set(['a'])).toContain('a'))).toBeNull();
    vitestExpect(failureOf(() => expect([1]).not.toContain(1))).toBe('Esperava que [1] não contivesse 1');
    vitestExpect(failureOf(() => expect(5).toContain(5))).toMatch(/precisa de um texto ou de uma lista/);
  });

  it('toHaveLength and toBeCloseTo', () => {
    vitestExpect(failureOf(() => expect([1, 2, 3]).toHaveLength(3))).toBeNull();
    vitestExpect(failureOf(() => expect('ab').toHaveLength(3))).toBe('Esperava tamanho 3, recebeu tamanho 2');
    vitestExpect(failureOf(() => expect(5).toHaveLength(1))).toBe('Esperava algo com tamanho 1, recebeu 5');
    vitestExpect(failureOf(() => expect(0.1 + 0.2).toBeCloseTo(0.3))).toBeNull();
    vitestExpect(failureOf(() => expect(0.31).toBeCloseTo(0.3))).toBe('Esperava um número próximo de 0.3, recebeu 0.31');
    vitestExpect(failureOf(() => expect(0.31).toBeCloseTo(0.3, 1))).toBeNull();
  });

  it('toThrow calls the function and checks the error', () => {
    const boom = () => {
      throw new TypeError('valor inválido');
    };
    vitestExpect(failureOf(() => expect(boom).toThrow())).toBeNull();
    vitestExpect(failureOf(() => expect(boom).toThrow('inválido'))).toBeNull();
    vitestExpect(failureOf(() => expect(boom).toThrow(/^valor/))).toBeNull();
    vitestExpect(failureOf(() => expect(boom).toThrow(TypeError))).toBeNull();
    vitestExpect(failureOf(() => expect(boom).toThrow(RangeError))).toBe('Esperava um RangeError, mas lançou TypeError: valor inválido');
    vitestExpect(failureOf(() => expect(() => 1).toThrow())).toBe('Esperava que a função lançasse um erro, mas ela terminou sem erro');
    vitestExpect(failureOf(() => expect(boom).not.toThrow())).toBe('Esperava que a função não lançasse erro, mas lançou TypeError: valor inválido');
    vitestExpect(failureOf(() => expect(5).toThrow())).toMatch(/toThrow precisa de uma função/);
  });
});

describe('formatValue', () => {
  it('shows values the way a learner reads them', () => {
    const f = runtime.formatValue;
    vitestExpect(f('oi')).toBe('"oi"');
    vitestExpect(f(-0)).toBe('-0');
    vitestExpect(f(10n)).toBe('10n');
    vitestExpect(f(undefined)).toBe('undefined');
    vitestExpect(f(function soma() {})).toBe('[função soma]');
    vitestExpect(f({ nome: 'Ana', 'com espaço': [1, 2] })).toBe('{ nome: "Ana", "com espaço": [1, 2] }');
    vitestExpect(f(new Map([['a', 1]]))).toBe('Map(1) { "a" => 1 }');
    vitestExpect(f(new Set())).toBe('Set(0) {}');
    vitestExpect(f(new RangeError('x'))).toBe('RangeError: x');
    vitestExpect(f([[[[1]]]])).toBe('[[[[…]]]]');
    const cyclic: unknown[] = [];
    cyclic.push(cyclic);
    vitestExpect(f(cyclic)).toBe('[[circular]]');
  });
});

/**
 * Runs the serialized runtime the way the sandbox does: on its own, in a fresh global scope (a vm context),
 * loading the learner's code and each test as classic scripts that share that scope.
 */
async function runInSandbox(code: string, tests: { name: string; code: string }[], timeoutMs = 3000): Promise<RunResult> {
  const context = vm.createContext({ console: { log() {} } });
  const sandboxRuntime = vm.runInContext(`(${runtimeSource()})()`, context) as ReturnType<typeof exerciseRuntime>;
  const collector = sandboxRuntime.createCollector(
    tests.map((test) => test.name),
    timeoutMs,
    0,
  );
  const events: RuntimeEvent[] = [];
  await sandboxRuntime.runExercise(
    { code, tests },
    {
      load: (source, fileName) => {
        vm.runInContext(source, context, { filename: fileName, timeout: timeoutMs });
      },
      emit: (event) => {
        events.push(event);
        collector.add(event);
      },
      now: () => 0,
    },
  );
  return collector.result(false, 5);
}

describe('runExercise in a fresh global scope', () => {
  const tests = [
    { name: 'soma dois positivos', code: 'expect(soma(2, 3)).toBe(5);' },
    { name: 'soma negativos', code: 'expect(soma(-1, -1)).toBe(-2);' },
  ];

  it('makes top-level declarations visible to the tests and reports each one', async () => {
    const result = await runInSandbox('function soma(a, b) { return a + b; }\nconst usado = true;', tests);
    vitestExpect(result.status).toBe('done');
    vitestExpect(result.tests).toEqual([
      { name: 'soma dois positivos', passed: true, message: null },
      { name: 'soma negativos', passed: true, message: null },
    ]);
  });

  it('works with const and arrow functions too, and reports failures in Portuguese', async () => {
    const result = await runInSandbox('const soma = (a, b) => a - b;', tests);
    vitestExpect(result.tests.map((test) => test.message)).toEqual(['Esperava 5, recebeu -1', 'Esperava -2, recebeu 0']);
  });

  it('reports a syntax error in the learner code, and runs no test', async () => {
    const result = await runInSandbox('function soma(a, b) { return a + ; }', tests);
    vitestExpect(result.status).toBe('syntax-error');
    vitestExpect(result.error).toMatch(/^Erro de sintaxe no seu código: /);
    vitestExpect(result.tests.every((test) => !test.passed && test.message === 'Não rodou: seu código tem um erro de sintaxe.')).toBe(true);
  });

  it('reports an error thrown while loading, with the line', async () => {
    const result = await runInSandbox('const a = 1;\nnaoExiste();', tests);
    vitestExpect(result.status).toBe('load-error');
    vitestExpect(result.error).toMatch(/Seu código lançou um erro ao carregar: ReferenceError: naoExiste is not defined/);
  });

  it('names a missing function and keeps going', async () => {
    const result = await runInSandbox('// vazio', tests);
    vitestExpect(result.tests[0]!.message).toMatch(/^ReferenceError: soma is not defined/);
    vitestExpect(result.tests).toHaveLength(2);
  });

  it('blames a broken test, not the learner', async () => {
    const result = await runInSandbox('function soma(a, b) { return a + b; }', [{ name: 'quebrado', code: 'expect(soma(1, 1).toBe(2);' }, tests[0]!]);
    vitestExpect(result.tests[0]!.message).toMatch(/^O teste tem um erro \(não é culpa do seu código\)/);
    vitestExpect(result.tests[1]!.passed).toBe(true);
  });

  it('awaits async tests', async () => {
    const result = await runInSandbox('async function dobro(n) { return n * 2; }', [
      { name: 'dobra', code: 'expect(await dobro(4)).toBe(8);' },
    ]);
    vitestExpect(result.tests[0]!.passed).toBe(true);
  });

  it('captures console output, capped', async () => {
    const result = await runInSandbox('console.log("oi", { a: 1 }); console.warn("cuidado"); for (let i = 0; i < 200; i++) console.log(i);', []);
    vitestExpect(result.logs[0]).toEqual({ level: 'log', text: 'oi { a: 1 }' });
    vitestExpect(result.logs[1]).toEqual({ level: 'warn', text: 'cuidado' });
    vitestExpect(result.logs).toHaveLength(100);
    vitestExpect(result.logsTruncated).toBe(true);
  });
});

describe('createCollector', () => {
  const names = ['a', 'b', 'c'];

  it('on timeout, marks the running test and the ones after it', () => {
    const collector = runtime.createCollector(names, 3000, 100);
    collector.add({ kind: 'load', status: 'ok', error: null });
    collector.add({ kind: 'test', index: 0, passed: true, message: null });
    const result = collector.result(true, 3200);
    vitestExpect(result.status).toBe('timeout');
    vitestExpect(result.error).toBe('Os testes passaram de 3 s e foram interrompidos. Confira se algum laço nunca termina.');
    vitestExpect(result.tests.map((test) => [test.passed, test.message])).toEqual([
      [true, null],
      [false, 'Tempo esgotado (3 s): talvez um laço que nunca termina.'],
      [false, 'Não rodou: o tempo acabou antes.'],
    ]);
    vitestExpect(result.durationMs).toBe(3100);
  });

  it('on timeout while loading, blames the learner code', () => {
    const result = runtime.createCollector(names, 3000, 0).result(true, 3000);
    vitestExpect(result.error).toBe('Seu código passou de 3 s rodando e foi interrompido. Confira se algum laço nunca termina.');
    vitestExpect(result.tests.every((test) => test.message === 'Não rodou: o tempo acabou antes.')).toBe(true);
  });

  it('ignores malformed and out-of-range events', () => {
    const collector = runtime.createCollector(names, 3000, 0);
    collector.add({ kind: 'test', index: 7, passed: true });
    collector.add({ kind: 'test', index: 0, passed: 'yes' });
    collector.add({ kind: 'log', level: 'debug', text: 'x' });
    collector.add(null);
    collector.add('texto');
    collector.add({ kind: 'load', status: 'ok', error: null });
    collector.add({ kind: 'log', level: 'log', text: 'x'.repeat(5000) });
    const result = collector.result(false, 0);
    vitestExpect(result.tests.every((test) => !test.passed)).toBe(true);
    vitestExpect(result.logs).toHaveLength(1);
    vitestExpect(result.logs[0]!.text.length).toBe(500);
  });
});

describe('the serialized runtime', () => {
  it('runs on its own, with nothing from outside its body', () => {
    const standalone = new Function(`return (${runtimeSource()})();`)() as ReturnType<typeof exerciseRuntime>;
    vitestExpect(Object.keys(standalone)).toEqual(Object.keys(runtime));
    vitestExpect(standalone.formatValue([1, 'a'])).toBe('[1, "a"]');
  });

  it('builds a sandbox document with its own CSP and no way to close the script early', () => {
    const html = buildRunnerDocument('https://lume.example');
    vitestExpect(html).toContain(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:">`,
    );
    vitestExpect(html.match(/<script>/g)).toHaveLength(1);
    vitestExpect(html.match(/<\/script>/g)).toHaveLength(1);
    vitestExpect(html).toContain('"https://lume.example"');
    vitestExpect(html).not.toMatch(/connect-src|allow-same-origin/);
  });
});
