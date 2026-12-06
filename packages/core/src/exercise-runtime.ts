/* The code that runs inside the exercise sandbox, shipped there as source text. */
import type { LogLevel, RunLog, RunRequest, RunResult, RunStatus, RunTestResult } from './exercise-protocol';

/** Something the runtime reports while it runs; the frame collects these into a `RunResult`. */
export type RuntimeEvent =
  | { kind: 'alive' }
  | { kind: 'load'; status: 'ok' | 'syntax-error' | 'load-error'; error: string | null }
  | { kind: 'test'; index: number; passed: boolean; message: string | null }
  | { kind: 'log'; level: LogLevel; text: string }
  | { kind: 'done' };

/** How the runtime loads a classic script into the current global scope (Worker: importScripts; page: a script tag). */
export interface RuntimeEnv {
  /** Runs `source` as a classic script in the shared global scope. Throws (or rejects) with the script's error. */
  load(source: string, fileName: string): void | Promise<void>;
  emit(event: RuntimeEvent): void;
  now(): number;
}

// Minimal shapes of the browser objects the entry points use (core compiles without the DOM library).
interface SandboxErrorEvent {
  filename: string;
  message: string;
  error: unknown;
  preventDefault(): void;
}
interface SandboxScript {
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  remove(): void;
}
interface SandboxWorker {
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: SandboxErrorEvent) => void) | null;
  postMessage(message: unknown): void;
  terminate(): void;
}
interface SandboxWindow {
  parent: { postMessage(message: unknown, targetOrigin: string): void };
  URL: { createObjectURL(blob: Blob): string; revokeObjectURL(url: string): void };
  performance: { now(): number };
  Worker: new (url: string) => SandboxWorker;
  setTimeout(handler: () => void, ms: number): number;
  clearTimeout(id: number): void;
  addEventListener(type: 'message', listener: (event: { source: unknown; data: unknown }) => void): void;
  addEventListener(type: 'error', listener: (event: SandboxErrorEvent) => void): void;
  removeEventListener(type: 'error', listener: (event: SandboxErrorEvent) => void): void;
  document: { createElement(tag: 'script'): SandboxScript; head: { appendChild(node: SandboxScript): void } };
}
interface SandboxWorkerScope {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  importScripts(url: string): void;
}

export type Expect = (actual: unknown) => Matchers & { not: Matchers };
export interface Matchers {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toBeTruthy(): void;
  toBeFalsy(): void;
  toContain(item: unknown): void;
  toHaveLength(length: number): void;
  toBeCloseTo(expected: number, digits?: number): void;
  toThrow(expected?: string | RegExp | (new (...args: never[]) => unknown)): void;
}

/**
 * Everything the sandbox runs, inside one function, so that `exerciseRuntime.toString()` is a complete,
 * self-contained program: it must never reference a name from outside its own body (no imports, no
 * module-level values; types are fine, they disappear). A test runs that source on its own to make sure.
 *
 * Returns the pieces: the `expect` API and value formatting (unit-tested directly), `runExercise` (loads the
 * learner's code, then each test), `collect` (turns events into a `RunResult`), and the two entry points
 * used in the browser: `frameMain` (the sandboxed iframe) and `workerMain` (the Worker it starts).
 */
export function exerciseRuntime() {
  const MAX_LOG_LINES = 100;
  const MAX_LOG_LENGTH = 500;
  const MAX_MESSAGE_LENGTH = 1000;
  const CODE_FILE = 'seu-codigo.js';
  const TEST_SLOT = '__lumeTest__';

  // Taken before any untrusted code runs, so redefining globals cannot break the runtime.
  const objectIs = Object.is;
  const objectKeys = Object.keys;
  const getPrototypeOf = Object.getPrototypeOf;
  const isArray = Array.isArray;
  const stringOf = String;
  const mathAbs = Math.abs;

  const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

  // --- formatting values for messages and logs ---------------------------------

  function formatValue(value: unknown, depth = 0, seen: unknown[] = []): string {
    if (typeof value === 'string') return depth === -1 ? value : JSON.stringify(value);
    if (typeof value === 'number') return objectIs(value, -0) ? '-0' : stringOf(value);
    if (typeof value === 'bigint') return `${stringOf(value)}n`;
    if (value === undefined || value === null || typeof value === 'boolean') return stringOf(value);
    if (typeof value === 'symbol') return value.toString();
    if (typeof value === 'function') return `[função ${value.name || 'anônima'}]`;
    const level = depth < 0 ? 0 : depth;
    if (seen.includes(value)) return '[circular]';
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
    if (value instanceof RegExp) return stringOf(value);
    if (level > 2) return isArray(value) ? '[…]' : '{…}';
    const inner = [...seen, value];
    const items = (list: unknown[]) => {
      const shown = list.slice(0, 20).map((item) => formatValue(item, level + 1, inner));
      if (list.length > 20) shown.push('…');
      return shown.join(', ');
    };
    if (isArray(value)) return `[${items(value)}]`;
    if (value instanceof Map) {
      const entries = [...value.entries()].slice(0, 20).map(([k, v]) => `${formatValue(k, level + 1, inner)} => ${formatValue(v, level + 1, inner)}`);
      return `Map(${value.size}) {${entries.length ? ` ${entries.join(', ')} ` : ''}}`;
    }
    if (value instanceof Set) return `Set(${value.size}) {${value.size ? ` ${items([...value])} ` : ''}}`;
    const record = value as Record<string, unknown>;
    const keys = objectKeys(record);
    const entries = keys.slice(0, 20).map((key) => {
      const name = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
      return `${name}: ${formatValue(record[key], level + 1, inner)}`;
    });
    if (keys.length > 20) entries.push('…');
    const proto = getPrototypeOf(value);
    const className = proto && proto !== Object.prototype && proto.constructor && proto.constructor.name ? `${proto.constructor.name} ` : '';
    return entries.length ? `${className}{ ${entries.join(', ')} }` : `${className}{}`;
  }

  const show = (value: unknown) => cut(formatValue(value), 300);

  // --- deep equality (toEqual) --------------------------------------------------

  function deepEqual(a: unknown, b: unknown, seen: [unknown, unknown][] = []): boolean {
    if (objectIs(a, b) || a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
    if (seen.some(([x, y]) => x === a && y === b)) return true;
    const pairs: [unknown, unknown][] = [...seen, [a, b]];
    if (isArray(a) !== isArray(b)) return false;
    if (a instanceof Date || b instanceof Date) {
      return a instanceof Date && b instanceof Date && objectIs(a.getTime(), b.getTime());
    }
    if (a instanceof RegExp || b instanceof RegExp) return stringOf(a) === stringOf(b);
    if (a instanceof Map || b instanceof Map) {
      if (!(a instanceof Map && b instanceof Map) || a.size !== b.size) return false;
      for (const [key, value] of a) if (!b.has(key) || !deepEqual(value, b.get(key), pairs)) return false;
      return true;
    }
    if (a instanceof Set || b instanceof Set) {
      if (!(a instanceof Set && b instanceof Set) || a.size !== b.size) return false;
      const rest = [...b];
      for (const item of a) {
        const index = rest.findIndex((other) => deepEqual(item, other, pairs));
        if (index === -1) return false;
        rest.splice(index, 1);
      }
      return true;
    }
    if (isArray(a) && isArray(b)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i], pairs)) return false;
      return true;
    }
    // Plain comparison of own enumerable keys; a key holding `undefined` counts as missing (like Jest).
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keysOf = (record: Record<string, unknown>) => objectKeys(record).filter((key) => record[key] !== undefined);
    const leftKeys = keysOf(left);
    const rightKeys = keysOf(right);
    if (leftKeys.length !== rightKeys.length) return false;
    return leftKeys.every((key) => rightKeys.includes(key) && deepEqual(left[key], right[key], pairs));
  }

  // --- expect ---------------------------------------------------------------------

  /** Thrown by a failed assertion: its message is already the learner-facing text. */
  function failure(message: string): Error {
    const error = new Error(message);
    error.name = 'LumeExpectation';
    return error;
  }

  function isFailure(error: unknown): error is Error {
    return error instanceof Error && error.name === 'LumeExpectation';
  }

  function createExpect(): Expect {
    return (actual: unknown) => {
      const matchers = (negated: boolean): Matchers => {
        const check = (pass: boolean, message: string, negatedMessage: string) => {
          if (pass === negated) throw failure(negated ? negatedMessage : message);
        };
        return {
          toBe(expected) {
            const pass = objectIs(actual, expected);
            const sameShape = !pass && typeof actual === 'object' && actual !== null && deepEqual(actual, expected);
            check(
              pass,
              sameShape
                ? `Esperava ${show(expected)}, recebeu um valor igual mas não o mesmo objeto (para comparar o conteúdo, use toEqual)`
                : `Esperava ${show(expected)}, recebeu ${show(actual)}`,
              `Esperava um valor diferente de ${show(expected)}`,
            );
          },
          toEqual(expected) {
            check(deepEqual(actual, expected), `Esperava ${show(expected)}, recebeu ${show(actual)}`, `Esperava um valor diferente de ${show(expected)}`);
          },
          toBeTruthy() {
            check(Boolean(actual), `Esperava um valor verdadeiro, recebeu ${show(actual)}`, `Esperava um valor falso, recebeu ${show(actual)}`);
          },
          toBeFalsy() {
            check(!actual, `Esperava um valor falso, recebeu ${show(actual)}`, `Esperava um valor verdadeiro, recebeu ${show(actual)}`);
          },
          toContain(item) {
            let pass: boolean;
            if (typeof actual === 'string') {
              if (typeof item !== 'string') throw failure(`toContain num texto precisa de um texto, recebeu ${show(item)}`);
              pass = actual.includes(item);
            } else if (actual !== null && typeof actual === 'object' && Symbol.iterator in actual) {
              pass = [...(actual as Iterable<unknown>)].some((value) => value === item || objectIs(value, item));
            } else {
              throw failure(`toContain precisa de um texto ou de uma lista, recebeu ${show(actual)}`);
            }
            check(pass, `Esperava que ${show(actual)} contivesse ${show(item)}`, `Esperava que ${show(actual)} não contivesse ${show(item)}`);
          },
          toHaveLength(length) {
            const size = actual !== null && actual !== undefined ? (actual as { length?: unknown }).length : undefined;
            if (typeof size !== 'number') throw failure(`Esperava algo com tamanho ${show(length)}, recebeu ${show(actual)}`);
            check(size === length, `Esperava tamanho ${show(length)}, recebeu tamanho ${show(size)}`, `Esperava um tamanho diferente de ${show(length)}`);
          },
          toBeCloseTo(expected, digits = 2) {
            if (typeof actual !== 'number') throw failure(`Esperava um número próximo de ${show(expected)}, recebeu ${show(actual)}`);
            const pass = actual === expected || mathAbs(expected - actual) < 10 ** -digits / 2;
            check(pass, `Esperava um número próximo de ${show(expected)}, recebeu ${show(actual)}`, `Esperava um número longe de ${show(expected)}, recebeu ${show(actual)}`);
          },
          toThrow(expected) {
            if (typeof actual !== 'function') {
              throw failure(`toThrow precisa de uma função: use expect(() => ...).toThrow(), recebeu ${show(actual)}`);
            }
            let thrown: unknown;
            let threw = false;
            try {
              (actual as () => unknown)();
            } catch (error) {
              threw = true;
              thrown = error;
            }
            const thrownText = thrown instanceof Error ? `${thrown.name}: ${thrown.message}` : show(thrown);
            const thrownMessage = thrown instanceof Error ? thrown.message : stringOf(thrown);
            if (expected === undefined) {
              check(threw, 'Esperava que a função lançasse um erro, mas ela terminou sem erro', `Esperava que a função não lançasse erro, mas lançou ${thrownText}`);
              return;
            }
            let matches: boolean;
            let what: string;
            if (typeof expected === 'string') {
              matches = threw && thrownMessage.includes(expected);
              what = `um erro com ${show(expected)}`;
            } else if (expected instanceof RegExp) {
              matches = threw && expected.test(thrownMessage);
              what = `um erro que combine com ${stringOf(expected)}`;
            } else {
              matches = threw && thrown instanceof expected;
              what = `um ${expected.name || 'erro'}`;
            }
            check(
              matches,
              threw ? `Esperava ${what}, mas lançou ${thrownText}` : `Esperava que a função lançasse ${what}, mas ela terminou sem erro`,
              `Esperava que a função não lançasse ${what}`,
            );
          },
        };
      };
      return Object.assign(matchers(false), { not: matchers(true) });
    };
  }

  // --- errors in the learner's words --------------------------------------------

  /** `TypeError: x is not a function (linha 3)`, with the line when the error came from the learner's code. */
  function describeError(error: unknown): string {
    if (!(error instanceof Error)) return `Erro: ${cut(show(error), MAX_MESSAGE_LENGTH)}`;
    const line = typeof error.stack === 'string' ? error.stack.match(/seu-codigo\.js:(\d+)/) : null;
    return cut(`${error.name}: ${error.message}${line ? ` (linha ${line[1]})` : ''}`, MAX_MESSAGE_LENGTH);
  }

  const isSyntaxError = (error: unknown) => error instanceof SyntaxError || (error instanceof Error && error.name === 'SyntaxError');

  // --- console capture -----------------------------------------------------------

  function captureConsole(target: { console: Console }, emit: (event: RuntimeEvent) => void) {
    let lines = 0;
    const capture = (level: LogLevel) => (...args: unknown[]) => {
      lines++;
      if (lines > MAX_LOG_LINES + 1) return;
      const text = args.map((arg) => (typeof arg === 'string' ? arg : formatValue(arg))).join(' ');
      emit({ kind: 'log', level, text: cut(text, MAX_LOG_LENGTH) });
    };
    const replacement = { ...target.console, log: capture('log'), info: capture('log'), debug: capture('log'), warn: capture('warn'), error: capture('error') };
    try {
      target.console = replacement as Console;
    } catch {
      // A read-only console: patch its methods instead.
      Object.assign(target.console, replacement);
    }
  }

  // --- running an exercise ---------------------------------------------------------

  /** Loads the learner's code, then runs each test in order, reporting as it goes. */
  async function runExercise(request: Pick<RunRequest, 'code' | 'tests'>, env: RuntimeEnv): Promise<void> {
    const scope = globalThis as unknown as Record<string, unknown> & { console: Console };
    captureConsole(scope, env.emit);
    try {
      await env.load(`${request.code}\n//# sourceURL=${CODE_FILE}`, CODE_FILE);
    } catch (error) {
      const syntax = isSyntaxError(error);
      env.emit({
        kind: 'load',
        status: syntax ? 'syntax-error' : 'load-error',
        error: syntax ? cut(`Erro de sintaxe no seu código: ${error instanceof Error ? error.message : stringOf(error)}`, MAX_MESSAGE_LENGTH) : `Seu código lançou um erro ao carregar: ${describeError(error)}`,
      });
      return;
    }
    env.emit({ kind: 'load', status: 'ok', error: null });

    const expect = createExpect();
    for (let index = 0; index < request.tests.length; index++) {
      const test = request.tests[index]!;
      const fileName = `teste-${index + 1}.js`;
      scope[TEST_SLOT] = undefined;
      try {
        await env.load(`globalThis.${TEST_SLOT} = async function (expect) {\n${test.code}\n};\n//# sourceURL=${fileName}`, fileName);
      } catch (error) {
        env.emit({ kind: 'test', index, passed: false, message: `O teste tem um erro (não é culpa do seu código): ${describeError(error)}` });
        continue;
      }
      const body = scope[TEST_SLOT] as ((expect: Expect) => Promise<void>) | undefined;
      scope[TEST_SLOT] = undefined;
      try {
        if (typeof body !== 'function') throw new Error('o teste não pôde ser preparado');
        await body(expect);
        env.emit({ kind: 'test', index, passed: true, message: null });
      } catch (error) {
        env.emit({ kind: 'test', index, passed: false, message: isFailure(error) ? cut(error.message, MAX_MESSAGE_LENGTH) : describeError(error) });
      }
    }
  }

  // --- collecting events into a result (the frame, and the app's own timeout) --------

  function createCollector(testNames: readonly string[], timeoutMs: number, startedAt: number) {
    let load: Extract<RuntimeEvent, { kind: 'load' }> | null = null;
    const tests = new Map<number, RunTestResult>();
    const logs: RunLog[] = [];
    let logsTruncated = false;

    function add(event: unknown) {
      if (!event || typeof event !== 'object') return;
      const value = event as Record<string, unknown>;
      if (value.kind === 'load' && (value.status === 'ok' || value.status === 'syntax-error' || value.status === 'load-error')) {
        load = { kind: 'load', status: value.status, error: typeof value.error === 'string' ? cut(value.error, MAX_MESSAGE_LENGTH) : null };
      } else if (value.kind === 'test' && typeof value.index === 'number' && value.index >= 0 && value.index < testNames.length && typeof value.passed === 'boolean') {
        tests.set(value.index, {
          name: testNames[value.index]!,
          passed: value.passed,
          message: value.passed ? null : cut(typeof value.message === 'string' ? value.message : 'Falhou.', MAX_MESSAGE_LENGTH),
        });
      } else if (value.kind === 'log' && (value.level === 'log' || value.level === 'warn' || value.level === 'error') && typeof value.text === 'string') {
        if (logs.length >= MAX_LOG_LINES) logsTruncated = true;
        else logs.push({ level: value.level, text: cut(value.text, MAX_LOG_LENGTH) });
      }
    }

    function result(timedOut: boolean, now: number): RunResult {
      const seconds = `${Math.round(timeoutMs / 100) / 10}`.replace('.', ',');
      const current = load as Extract<RuntimeEvent, { kind: 'load' }> | null;
      let status: RunStatus = 'done';
      let error: string | null = null;
      if (current && current.status !== 'ok') {
        status = current.status;
        error = current.error;
      } else if (timedOut) {
        status = 'timeout';
        error = current
          ? `Os testes passaram de ${seconds} s e foram interrompidos. Confira se algum laço nunca termina.`
          : `Seu código passou de ${seconds} s rodando e foi interrompido. Confira se algum laço nunca termina.`;
      }
      let stoppedHere = timedOut && current?.status === 'ok';
      const list = testNames.map((name, index): RunTestResult => {
        const done = tests.get(index);
        if (done) return done;
        if (stoppedHere) {
          stoppedHere = false;
          return { name, passed: false, message: `Tempo esgotado (${seconds} s): talvez um laço que nunca termina.` };
        }
        if (status === 'syntax-error') return { name, passed: false, message: 'Não rodou: seu código tem um erro de sintaxe.' };
        if (status === 'load-error') return { name, passed: false, message: 'Não rodou: seu código lançou um erro ao carregar.' };
        if (timedOut) return { name, passed: false, message: 'Não rodou: o tempo acabou antes.' };
        return { name, passed: false, message: 'Não rodou.' };
      });
      return { status, error, tests: list, logs: [...logs], logsTruncated, durationMs: Math.max(0, Math.round(now - startedAt)) };
    }

    return { add, result };
  }

  // --- browser entry points ---------------------------------------------------------

  /** Inside the Worker: announce itself, then run the one request it gets. */
  function workerMain(scope: SandboxWorkerScope) {
    const post = scope.postMessage.bind(scope);
    const createUrl = URL.createObjectURL.bind(URL);
    const load = scope.importScripts.bind(scope);
    let started = false;
    scope.addEventListener('message', (event) => {
      if (started) return;
      started = true;
      const request = event.data as RunRequest;
      const env: RuntimeEnv = {
        load: (source) => load(createUrl(new Blob([source], { type: 'text/javascript' }))),
        emit: (runtimeEvent) => post(runtimeEvent),
        now: () => performance.now(),
      };
      runExercise(request, env).then(
        () => post({ kind: 'done' }),
        (error: unknown) => {
          post({ kind: 'log', level: 'error', text: describeError(error) });
          post({ kind: 'done' });
        },
      );
    });
    post({ kind: 'alive' });
  }

  /** Runs a script in this page with a script tag, reporting its parse or top-level error (the no-Worker fallback). */
  function pageLoader(win: SandboxWindow) {
    return (source: string) =>
      new Promise<void>((resolve, reject) => {
        const url = win.URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        let failed: unknown;
        const onError = (event: SandboxErrorEvent) => {
          if (event.filename !== url) return;
          event.preventDefault();
          failed = event.error ?? new Error(event.message);
        };
        win.addEventListener('error', onError);
        const script = win.document.createElement('script');
        script.src = url;
        const finish = () => {
          win.removeEventListener('error', onError);
          script.remove();
          win.URL.revokeObjectURL(url);
          if (failed !== undefined) reject(failed);
          else resolve();
        };
        script.onload = finish;
        script.onerror = () => {
          failed = failed ?? new Error('o script não carregou');
          finish();
        };
        win.document.head.appendChild(script);
      });
  }

  /**
   * Inside the sandboxed iframe: waits for run requests from the app (its parent), runs each one in a fresh
   * Worker that is terminated on timeout, and answers with one validated-shape result per run. When a Worker
   * cannot start, the run happens in this page and the result asks the app to replace the iframe.
   */
  function frameMain(win: SandboxWindow, runtimeSource: string, parentOrigin: string) {
    const parent = win.parent;
    const reply = (message: unknown) => parent.postMessage({ source: 'lume-runner', ...(message as object) }, parentOrigin);
    const workerSource = `(${runtimeSource})().workerMain(self);`;
    let workerUrl: string | null = null;
    try {
      workerUrl = win.URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
    } catch {
      workerUrl = null;
    }
    let busy = false;

    win.addEventListener('message', (event) => {
      if (event.source !== parent || busy) return;
      const data = event.data as Partial<RunRequest> | null;
      if (!data || data.type !== 'run' || typeof data.runId !== 'string' || typeof data.code !== 'string' || !isArray(data.tests)) return;
      const tests = data.tests.filter(
        (test): test is { name: string; code: string } => !!test && typeof test.name === 'string' && typeof test.code === 'string',
      );
      const timeoutMs = typeof data.timeoutMs === 'number' && data.timeoutMs > 0 ? Math.min(data.timeoutMs, 10000) : 3000;
      busy = true;
      run({ type: 'run', runId: data.runId, code: data.code, tests, timeoutMs });
    });

    function run(request: RunRequest) {
      const startedAt = win.performance.now();
      const collector = createCollector(
        request.tests.map((test) => test.name),
        request.timeoutMs,
        startedAt,
      );
      let finished = false;
      let worker: SandboxWorker | null = null;
      let timer = 0;

      const finish = (timedOut: boolean, recycle: boolean) => {
        if (finished) return;
        finished = true;
        win.clearTimeout(timer);
        if (worker) worker.terminate();
        busy = false;
        reply({ type: 'result', runId: request.runId, result: collector.result(timedOut, win.performance.now()), recycle });
      };

      const runInPage = () => {
        // Same thread as this page: an endless loop freezes it, so the app keeps its own timer and replaces the iframe.
        const env: RuntimeEnv = { load: pageLoader(win), emit: collector.add, now: () => win.performance.now() };
        runExercise(request, env).then(
          () => finish(false, true),
          () => finish(false, true),
        );
      };

      timer = win.setTimeout(() => finish(true, false), request.timeoutMs);
      if (!workerUrl) {
        runInPage();
        return;
      }
      let alive = false;
      try {
        worker = new win.Worker(workerUrl);
      } catch {
        worker = null;
        runInPage();
        return;
      }
      worker.onmessage = (event) => {
        const data = event.data as RuntimeEvent | null;
        if (!data || typeof data !== 'object') return;
        if (data.kind === 'alive') {
          alive = true;
          worker!.postMessage(request);
        } else if (data.kind === 'done') {
          finish(false, false);
        } else {
          collector.add(data);
        }
      };
      worker.onerror = (event) => {
        event.preventDefault();
        if (!alive) {
          // The Worker could not start here (blocked or unsupported): run in this page instead.
          worker?.terminate();
          worker = null;
          runInPage();
        } else {
          collector.add({ kind: 'log', level: 'error', text: `Erro não tratado: ${event.message}` });
        }
      };
    }

    reply({ type: 'ready' });
  }

  return { formatValue, deepEqual, createExpect, describeError, runExercise, createCollector, workerMain, frameMain };
}
