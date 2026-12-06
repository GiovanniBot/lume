import {
  buildRunnerDocument,
  exerciseRuntime,
  parseRunnerMessage,
  RUN_TIMEOUT_MS,
  type ExerciseTest,
  type RunResult,
} from '@lume/core';

/** Extra time the app waits past the sandbox's own timeout before it gives up on the iframe (a frozen page). */
export const BACKSTOP_MS = 1500;
/** How long a new iframe may take to say it is ready. */
export const READY_TIMEOUT_MS = 5000;

/** The iframe the runner talks to, as seen from the app. */
export interface RunnerFrame {
  /** The frame's window: messages are accepted only when `event.source` is this. */
  readonly target: { postMessage(message: unknown, targetOrigin: string): void } | null;
  destroy(): void;
}

/** What the runner needs from the page; injected so tests can stand in for the DOM. */
export interface RunnerHost {
  /** Builds a sandboxed iframe (`sandbox="allow-scripts"`, never `allow-same-origin`) from this srcdoc. */
  createFrame(srcdoc: string): RunnerFrame;
  /** Subscribes to messages posted to the app's window; returns the unsubscribe. */
  listen(handler: (event: { source: unknown; data: unknown }) => void): () => void;
  setTimeout(callback: () => void, ms: number): number;
  clearTimeout(id: number): void;
  now(): number;
  origin: string;
}

interface PendingRun {
  runId: string;
  testNames: string[];
  startedAt: number;
  resolve: (result: RunResult) => void;
  timer: number;
}

const runtime = exerciseRuntime();

/** The result the app reports when the sandbox never answered: every test marked as not run. */
export function stalledResult(testNames: readonly string[], timeoutMs: number, elapsedMs: number): RunResult {
  return runtime.createCollector(testNames, timeoutMs, 0).result(true, elapsedMs);
}

/** The result when the sandbox could not even start (the iframe never said it was ready). */
export function notStartedResult(testNames: readonly string[], elapsedMs: number): RunResult {
  return {
    status: 'load-error',
    error: 'Não conseguimos iniciar os testes. Tente de novo.',
    tests: testNames.map((name) => ({ name, passed: false, message: 'Não rodou.' })),
    logs: [],
    logsTruncated: false,
    durationMs: Math.max(0, Math.round(elapsedMs)),
  };
}

/**
 * Runs an exercise's tests in one sandboxed iframe, one run at a time. Everything that comes back is
 * checked: only messages from this iframe's window, in the runner's shape, for the run in flight. When the
 * sandbox stops answering (an endless loop in the page fallback) or asks to be replaced, the iframe is
 * thrown away and a fresh one is built for the next run.
 */
export class ExerciseRunner {
  private frame: RunnerFrame | null = null;
  private ready = false;
  private readyWaiters: ((ok: boolean) => void)[] = [];
  private readyTimer: number | null = null;
  private pending: PendingRun | null = null;
  private counter = 0;
  private readonly unsubscribe: () => void;
  private disposed = false;

  constructor(
    private readonly host: RunnerHost,
    private readonly timeoutMs = RUN_TIMEOUT_MS,
  ) {
    this.unsubscribe = host.listen((event) => this.onMessage(event));
    this.spawn();
  }

  get running(): boolean {
    return this.pending !== null;
  }

  /** Runs the learner's code against the tests. Never rejects: problems come back as a result. */
  async run(code: string, tests: readonly ExerciseTest[]): Promise<RunResult> {
    const testNames = tests.map((test) => test.name);
    const startedAt = this.host.now();
    if (this.disposed) return notStartedResult(testNames, 0);
    if (this.pending) throw new Error('A run is already in progress');
    if (!this.frame) this.spawn();

    const isReady = await this.whenReady();
    if (this.disposed) return notStartedResult(testNames, this.host.now() - startedAt);
    if (!isReady) {
      this.recycle();
      return notStartedResult(testNames, this.host.now() - startedAt);
    }

    return new Promise<RunResult>((resolve) => {
      const runId = `run-${++this.counter}`;
      const timer = this.host.setTimeout(() => {
        // The sandbox did not answer in time: its page is stuck. Report a timeout and start over.
        if (this.pending?.runId !== runId) return;
        this.pending = null;
        this.recycle();
        resolve(stalledResult(testNames, this.timeoutMs, this.host.now() - startedAt));
      }, this.timeoutMs + BACKSTOP_MS);
      this.pending = { runId, testNames, startedAt, resolve, timer };
      this.frame?.target?.postMessage(
        { type: 'run', runId, code, tests: tests.map(({ name, code: body }) => ({ name, code: body })), timeoutMs: this.timeoutMs },
        // The iframe's origin is opaque ("null"), so it cannot be named; only it can read this.
        '*',
      );
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe();
    if (this.pending) {
      this.host.clearTimeout(this.pending.timer);
      const { resolve, testNames, startedAt } = this.pending;
      this.pending = null;
      resolve(notStartedResult(testNames, this.host.now() - startedAt));
    }
    this.teardown();
    this.settleReady(false);
  }

  private spawn() {
    this.frame = this.host.createFrame(buildRunnerDocument(this.host.origin));
    this.ready = false;
    if (this.readyTimer !== null) this.host.clearTimeout(this.readyTimer);
    this.readyTimer = this.host.setTimeout(() => {
      this.readyTimer = null;
      if (!this.ready) this.settleReady(false);
    }, READY_TIMEOUT_MS);
  }

  private teardown() {
    if (this.readyTimer !== null) this.host.clearTimeout(this.readyTimer);
    this.readyTimer = null;
    this.frame?.destroy();
    this.frame = null;
    this.ready = false;
  }

  private recycle() {
    this.teardown();
    if (!this.disposed) this.spawn();
  }

  private whenReady(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    // The frame already missed its chance to say it was ready.
    if (this.readyTimer === null) return Promise.resolve(false);
    return new Promise((resolve) => this.readyWaiters.push(resolve));
  }

  private settleReady(ok: boolean) {
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const waiter of waiters) waiter(ok);
  }

  private onMessage(event: { source: unknown; data: unknown }) {
    // Only this iframe's window may talk to the runner; its messages are untrusted and validated.
    if (!this.frame?.target || event.source !== this.frame.target) return;
    const message = parseRunnerMessage(event.data);
    if (!message) return;
    if (message.type === 'ready') {
      this.ready = true;
      if (this.readyTimer !== null) this.host.clearTimeout(this.readyTimer);
      this.readyTimer = null;
      this.settleReady(true);
      return;
    }
    const pending = this.pending;
    if (!pending || message.runId !== pending.runId) return;
    this.host.clearTimeout(pending.timer);
    this.pending = null;
    // The sandbox ran the code in its own page (no Worker), so anything left running there goes with it.
    if (message.recycle) this.recycle();
    pending.resolve(message.result);
  }
}

/** The real host: a hidden iframe in `document.body`, messages from `window`. */
export function browserRunnerHost(): RunnerHost {
  return {
    createFrame(srcdoc) {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.tabIndex = -1;
      iframe.title = 'Testes do exercício';
      iframe.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
      iframe.srcdoc = srcdoc;
      document.body.append(iframe);
      return {
        get target() {
          return iframe.contentWindow;
        },
        destroy: () => iframe.remove(),
      };
    },
    listen(handler) {
      const listener = (event: MessageEvent) => handler({ source: event.source, data: event.data });
      window.addEventListener('message', listener);
      return () => window.removeEventListener('message', listener);
    },
    setTimeout: (callback, ms) => window.setTimeout(callback, ms),
    clearTimeout: (id) => window.clearTimeout(id),
    now: () => performance.now(),
    origin: window.location.origin,
  };
}
