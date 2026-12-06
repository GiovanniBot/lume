import type { RunResult } from '@lume/core';

/**
 * The test run's reveal: the results are known at once, but the Console shows them one test at a time, so a
 * run reads like a little game. Pure scheduling here; the hook and the screen animate it.
 */

/** Fastest and slowest beat per test, in ms. */
export const REVEAL_STEP_MIN_MS = 180;
export const REVEAL_STEP_MAX_MS = 380;
/** About how long a whole reveal takes, before the per-test clamp. */
export const REVEAL_TOTAL_MS = 1400;

/** How long each test takes to resolve: `clamp(1400 / n, 180, 380)` ms. */
export function revealStepMs(total: number): number {
  if (total <= 0) return 0;
  return Math.min(REVEAL_STEP_MAX_MS, Math.max(REVEAL_STEP_MIN_MS, REVEAL_TOTAL_MS / total));
}

/** Where a reveal stands: how many tests have resolved, out of how many. */
export interface RevealState {
  total: number;
  shown: number;
}

/**
 * A new reveal for a run. Only a run that reached the tests is revealed one by one; an error before them (syntax,
 * loading, timeout) is the news, so it shows at once, as does everything under reduced motion.
 */
export function revealStart(result: RunResult, reducedMotion: boolean): RevealState {
  const total = result.tests.length;
  return { total, shown: reducedMotion || result.status !== 'done' ? total : 0 };
}

/** One more test resolves. */
export function revealAdvance(state: RevealState): RevealState {
  return { ...state, shown: Math.min(state.total, state.shown + 1) };
}

/** Skip to the end: every test shows its result. */
export function revealSkip(state: RevealState): RevealState {
  return { ...state, shown: state.total };
}

export function revealDone(state: RevealState): boolean {
  return state.shown >= state.total;
}

/** The test that is "running" now (its spinner shows), or `null` once all have resolved. Tests go in order. */
export function revealCurrent(state: RevealState): number | null {
  return revealDone(state) ? null : state.shown;
}

/** When each test resolves, in ms from the start of the reveal: one beat each, in the tests' order. */
export function revealTimeline(total: number): number[] {
  const step = revealStepMs(total);
  return Array.from({ length: total }, (_, index) => Math.round(step * (index + 1)));
}

/** The colour of the progress bar as the results come in. */
export type RevealTone = 'none' | 'green' | 'amber' | 'red';

/** Green while every resolved test passed, red while every one failed, amber when they are mixed. */
export function revealTone(result: RunResult | null, shown: number): RevealTone {
  if (!result || shown <= 0) return 'none';
  const resolved = result.tests.slice(0, shown);
  const passed = resolved.filter((test) => test.passed).length;
  if (passed === resolved.length) return 'green';
  if (passed === 0) return 'red';
  return 'amber';
}

/** How many of the resolved tests passed. */
export function revealPassed(result: RunResult | null, shown: number): number {
  return result ? result.tests.slice(0, shown).filter((test) => test.passed).length : 0;
}
