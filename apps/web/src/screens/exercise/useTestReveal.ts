import type { RunResult } from '@lume/core';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { revealAdvance, revealCurrent, revealDone, revealSkip, revealStart, revealStepMs, type RevealState } from './reveal';

const EMPTY: RevealState = { total: 0, shown: 0 };

export interface TestReveal {
  /** How many tests show their result. */
  shown: number;
  /** The test whose spinner shows now, or `null`. */
  current: number | null;
  /** A run's results are still coming in. */
  revealing: boolean;
  /** Every result of the run shows (also `false` before the first run). */
  done: boolean;
  /** Show every result now. */
  skip: () => void;
  reducedMotion: boolean;
}

/**
 * Plays a run's results one test at a time (see `reveal.ts`). A new result restarts the reveal; under reduced
 * motion everything shows at once.
 */
export function useTestReveal(result: RunResult | null): TestReveal {
  const reducedMotion = useReducedMotion() ?? false;
  const [source, setSource] = useState(result);
  const [state, setState] = useState<RevealState>(() => (result ? revealStart(result, true) : EMPTY));
  if (result !== source) {
    setSource(result);
    setState(result ? revealStart(result, reducedMotion) : EMPTY);
  }

  const finished = revealDone(state);
  useEffect(() => {
    if (!result || finished) return;
    const timer = window.setTimeout(() => setState(revealAdvance), revealStepMs(state.total));
    return () => window.clearTimeout(timer);
  }, [result, finished, state.shown, state.total]);

  const skip = useCallback(() => setState(revealSkip), []);
  return {
    shown: state.shown,
    current: result ? revealCurrent(state) : null,
    revealing: result !== null && !finished,
    done: result !== null && finished,
    skip,
    reducedMotion,
  };
}
