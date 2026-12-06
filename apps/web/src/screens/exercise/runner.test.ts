import type { RunResult } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { BACKSTOP_MS, ExerciseRunner, READY_TIMEOUT_MS, type RunnerHost } from './runner';

const tests = [
  { name: 'soma 1 e 2', code: 'expect(sum(1, 2)).toBe(3);' },
  { name: 'soma negativos', code: 'expect(sum(-1, -2)).toBe(-3);' },
];

const result: RunResult = {
  status: 'done',
  error: null,
  tests: tests.map((test) => ({ name: test.name, passed: true, message: null })),
  logs: [],
  logsTruncated: false,
  durationMs: 5,
};

/** A stand-in for the page: frames are plain objects, time only moves when the test says so. */
function fakeHost() {
  let time = 0;
  let nextTimer = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  let handler: ((event: { source: unknown; data: unknown }) => void) | null = null;
  const frames: { target: { sent: unknown[]; postMessage(message: unknown, origin: string): void }; destroyed: boolean; srcdoc: string }[] = [];

  const host: RunnerHost = {
    createFrame(srcdoc) {
      const frame = {
        srcdoc,
        destroyed: false,
        target: {
          sent: [] as unknown[],
          postMessage(message: unknown, origin: string) {
            expect(origin).toBe('*');
            this.sent.push(message);
          },
        },
      };
      frames.push(frame);
      return { target: frame.target, destroy: () => (frame.destroyed = true) };
    },
    listen(next) {
      handler = next;
      return () => (handler = null);
    },
    setTimeout(callback, ms) {
      const id = nextTimer++;
      timers.set(id, { at: time + ms, callback });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    now: () => time,
    origin: 'https://lume.test',
  };

  return {
    host,
    frames,
    get listening() {
      return handler !== null;
    },
    post(source: unknown, data: unknown) {
      handler?.({ source, data });
    },
    advance(ms: number) {
      time += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= time) {
          timers.delete(id);
          timer.callback();
        }
      }
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ExerciseRunner', () => {
  it('builds a sandboxed document that answers to the app origin only', () => {
    const fake = fakeHost();
    new ExerciseRunner(fake.host);
    expect(fake.frames).toHaveLength(1);
    expect(fake.frames[0]!.srcdoc).toContain("default-src 'none'");
    expect(fake.frames[0]!.srcdoc).toContain('"https://lume.test"');
  });

  it('waits for the frame to be ready, sends the run and resolves with its result', async () => {
    const fake = fakeHost();
    const runner = new ExerciseRunner(fake.host);
    const frame = fake.frames[0]!;
    const promise = runner.run('function sum(a, b) { return a + b; }', tests);
    await flush();
    expect(frame.target.sent).toEqual([]);

    fake.post(frame.target, { source: 'lume-runner', type: 'ready' });
    await flush();
    expect(frame.target.sent).toEqual([{ type: 'run', runId: 'run-1', code: 'function sum(a, b) { return a + b; }', tests, timeoutMs: 3000 }]);
    expect(runner.running).toBe(true);

    fake.post(frame.target, { source: 'lume-runner', type: 'result', runId: 'run-1', result, recycle: false });
    await expect(promise).resolves.toEqual(result);
    expect(runner.running).toBe(false);
    expect(frame.destroyed).toBe(false);
  });

  it('ignores messages from other windows, in the wrong shape or for another run', async () => {
    const fake = fakeHost();
    const runner = new ExerciseRunner(fake.host);
    const frame = fake.frames[0]!;
    // Someone else claiming to be ready does not start the run.
    fake.post({}, { source: 'lume-runner', type: 'ready' });
    const promise = runner.run('x', tests);
    await flush();
    expect(frame.target.sent).toEqual([]);
    fake.post(frame.target, { source: 'lume-runner', type: 'ready' });
    await flush();

    let settled = false;
    void promise.then(() => (settled = true));
    fake.post({}, { source: 'lume-runner', type: 'result', runId: 'run-1', result, recycle: false });
    fake.post(frame.target, { source: 'lume-runner', type: 'result', runId: 'run-9', result, recycle: false });
    fake.post(frame.target, { source: 'lume-runner', type: 'result', runId: 'run-1', result: { ...result, status: 'hacked' }, recycle: false });
    fake.post(frame.target, 'all passed');
    await flush();
    expect(settled).toBe(false);

    fake.post(frame.target, { source: 'lume-runner', type: 'result', runId: 'run-1', result, recycle: false });
    await expect(promise).resolves.toEqual(result);
  });

  it('replaces the frame when the sandbox ran in its own page', async () => {
    const fake = fakeHost();
    const runner = new ExerciseRunner(fake.host);
    const first = fake.frames[0]!;
    fake.post(first.target, { source: 'lume-runner', type: 'ready' });
    const promise = runner.run('x', tests);
    await flush();
    fake.post(first.target, { source: 'lume-runner', type: 'result', runId: 'run-1', result, recycle: true });
    await promise;
    expect(first.destroyed).toBe(true);
    expect(fake.frames).toHaveLength(2);

    // The old frame no longer counts; the new one has to say it is ready.
    const second = runner.run('x', tests);
    fake.post(first.target, { source: 'lume-runner', type: 'ready' });
    await flush();
    expect(fake.frames[1]!.target.sent).toEqual([]);
    fake.post(fake.frames[1]!.target, { source: 'lume-runner', type: 'ready' });
    await flush();
    expect(fake.frames[1]!.target.sent).toHaveLength(1);
    fake.post(fake.frames[1]!.target, { source: 'lume-runner', type: 'result', runId: 'run-2', result, recycle: false });
    await expect(second).resolves.toEqual(result);
  });

  it('gives up on a frozen sandbox, reports a timeout and starts a new frame', async () => {
    const fake = fakeHost();
    const runner = new ExerciseRunner(fake.host);
    const first = fake.frames[0]!;
    fake.post(first.target, { source: 'lume-runner', type: 'ready' });
    const promise = runner.run('while (true) {}', tests);
    await flush();
    fake.advance(3000 + BACKSTOP_MS);
    const stalled = await promise;
    expect(stalled.status).toBe('timeout');
    expect(stalled.error).toMatch(/passou de 3 s/);
    expect(stalled.tests.map((test) => test.passed)).toEqual([false, false]);
    expect(first.destroyed).toBe(true);
    expect(fake.frames).toHaveLength(2);
    expect(runner.running).toBe(false);

    // A late answer from the dead frame changes nothing.
    fake.post(first.target, { source: 'lume-runner', type: 'result', runId: 'run-1', result, recycle: false });
  });

  it('reports when the frame never gets ready', async () => {
    const fake = fakeHost();
    const runner = new ExerciseRunner(fake.host);
    const promise = runner.run('x', tests);
    await flush();
    fake.advance(READY_TIMEOUT_MS);
    const failed = await promise;
    expect(failed.status).toBe('load-error');
    expect(failed.error).toBe('Não conseguimos iniciar os testes. Tente de novo.');
    expect(fake.frames[0]!.destroyed).toBe(true);
    expect(fake.frames).toHaveLength(2);
  });

  it('dispose removes the frame, stops listening and settles a run in flight', async () => {
    const fake = fakeHost();
    const runner = new ExerciseRunner(fake.host);
    fake.post(fake.frames[0]!.target, { source: 'lume-runner', type: 'ready' });
    const promise = runner.run('x', tests);
    await flush();
    runner.dispose();
    expect((await promise).status).toBe('load-error');
    expect(fake.frames[0]!.destroyed).toBe(true);
    expect(fake.listening).toBe(false);
    expect((await runner.run('x', tests)).status).toBe('load-error');
  });
});
