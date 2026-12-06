import { z } from 'zod';
import { COUNT_LIMITS } from './limits';

/**
 * The contract between the app and the exercise sandbox (an `allow-scripts` iframe that runs the
 * learner's code and the agent's tests in a Worker). Everything that comes back from the sandbox is
 * untrusted: the app accepts it only through `parseRunnerMessage`.
 */

/** Total time a run may take, tests included. */
export const RUN_TIMEOUT_MS = 3000;

/** Captured console output is capped: this many lines of at most `MAX_LOG_LENGTH` characters. */
export const MAX_LOG_LINES = 100;
export const MAX_LOG_LENGTH = 500;
/** Failure messages longer than this are cut. */
export const MAX_MESSAGE_LENGTH = 1000;

export const RUN_STATUSES = ['done', 'syntax-error', 'load-error', 'timeout'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const LOG_LEVELS = ['log', 'warn', 'error'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface RunTestResult {
  name: string;
  passed: boolean;
  /** Why it failed (pt-BR), `null` when it passed. */
  message: string | null;
}

export interface RunLog {
  level: LogLevel;
  text: string;
}

export interface RunResult {
  /** `done`: the tests ran (passing or not); otherwise the learner's code never got to the tests. */
  status: RunStatus;
  /** What went wrong before the tests (syntax error, error while loading, timeout), in pt-BR. */
  error: string | null;
  tests: RunTestResult[];
  logs: RunLog[];
  logsTruncated: boolean;
  durationMs: number;
}

/** What the app sends to the sandbox. */
export interface RunRequest {
  type: 'run';
  runId: string;
  code: string;
  tests: { name: string; code: string }[];
  timeoutMs: number;
}

const runTestResultSchema = z.object({
  name: z.string().max(400),
  passed: z.boolean(),
  message: z.string().max(MAX_MESSAGE_LENGTH + 10).nullable(),
});

const runResultSchema = z.object({
  status: z.enum(RUN_STATUSES),
  error: z.string().max(MAX_MESSAGE_LENGTH + 10).nullable(),
  tests: z.array(runTestResultSchema).max(COUNT_LIMITS.exerciseTestsMax),
  logs: z.array(z.object({ level: z.enum(LOG_LEVELS), text: z.string().max(MAX_LOG_LENGTH + 10) })).max(MAX_LOG_LINES),
  logsTruncated: z.boolean(),
  durationMs: z.number().min(0),
});

const runnerMessageSchema = z.discriminatedUnion('type', [
  z.object({ source: z.literal('lume-runner'), type: z.literal('ready') }),
  z.object({
    source: z.literal('lume-runner'),
    type: z.literal('result'),
    runId: z.string().max(100),
    result: runResultSchema,
    /** The sandbox ran the code in its own page (no Worker): it must be replaced before the next run. */
    recycle: z.boolean(),
  }),
]);
export type RunnerMessage = z.infer<typeof runnerMessageSchema>;

/** Validates a message from the sandbox; anything else (wrong shape, oversized) is `null` and ignored. */
export function parseRunnerMessage(data: unknown): RunnerMessage | null {
  const parsed = runnerMessageSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/** Whether every test passed in a run that reached the tests. */
export function allPassed(result: RunResult): boolean {
  return result.status === 'done' && result.tests.length > 0 && result.tests.every((test) => test.passed);
}

export const passedCount = (result: RunResult) => result.tests.filter((test) => test.passed).length;
