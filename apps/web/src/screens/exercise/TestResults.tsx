import { allPassed, type ExerciseTest, type RunResult } from '@lume/core';
import { MessageCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { tokenColor } from '../../lib/motion';
import { runHeadline } from './exerciseText';
import { revealTone, type RevealTone } from './reveal';

const EASE = [0.2, 0.8, 0.2, 1] as const;
/** The pop of a mark that just resolved: from 0.6 to full size, with a little overshoot. */
const POP = { type: 'spring', stiffness: 520, damping: 22 } as const;

interface TestResultsProps {
  tests: readonly ExerciseTest[];
  result: RunResult | null;
  /** The runner is busy (no result yet): every test waits, the first one spinning. */
  running: boolean;
  /** How many tests show their result (the run's reveal, one at a time). */
  shown: number;
  /** The reveal is still going. */
  revealing: boolean;
  /** Under reduced motion: no movement, results fade in together. */
  reducedMotion: boolean;
  /** "Perguntar ao tutor" on a failing test. */
  onAskTutor?: (testName: string) => void;
}

type RowState = 'pending' | 'current' | 'pass' | 'fail';

/**
 * The exercise's tests: before the first run, just their names; during a run, a progress line and the tests
 * resolving one at a time (a spinner, then a drawn check or a shaking cross); after, each one passing or failing
 * (with why), and the error that kept the code from reaching them.
 */
export function TestResults({ tests, result, running, shown, revealing, reducedMotion, onAskTutor }: TestResultsProps) {
  const busy = running || revealing;
  const done = result !== null && !revealing;
  const solved = done && allPassed(result);
  const total = tests.length;
  const firstFailing = done && result.status === 'done' ? result.tests.findIndex((test) => !test.passed) : -1;

  const rows = useRef<(HTMLLIElement | null)[]>([]);

  // While the run plays, the screen follows it: the test being resolved stays in view (on a phone the console
  // above can push the rows below the fold). Rows above it open their failure messages as it goes, so a single
  // scrollIntoView lands short; instead a small loop eases the scroll toward the row every frame until the run
  // has played (and a moment more, for the last message to open). With failures the screen stays on the last
  // test; all passing scrolls up to the success card instead (Exercise does that).
  const followUntil = useRef(0);
  const followIndex = useRef(0);
  useEffect(() => {
    if (total === 0 || (!revealing && !done) || solved) return;
    followIndex.current = Math.min(shown, total - 1);
    followUntil.current = performance.now() + (revealing ? 600 : 450);
    const row = rows.current[followIndex.current];
    const scroller = row ? scrollParent(row) : null;
    if (!row || !scroller) return;
    if (reducedMotion) {
      row.scrollIntoView({ block: 'nearest' });
      return;
    }
    let frame = 0;
    const step = () => {
      const target = rows.current[followIndex.current];
      if (!target) return;
      const box = scroller.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const margin = 24;
      let delta = 0;
      if (rect.bottom + margin > box.bottom) delta = rect.bottom + margin - box.bottom;
      else if (rect.top - margin < box.top) delta = rect.top - margin - box.top;
      if (Math.abs(delta) > 0.5) scroller.scrollTop += delta * 0.22;
      if (performance.now() < followUntil.current) frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [revealing, done, solved, shown, total, reducedMotion]);

  // At the end of a run with failures, the first one asks for a look: it pulses once.
  useEffect(() => {
    if (!done || firstFailing < 0) return;
    const row = rows.current[firstFailing];
    if (!row) return;
    row.animate(
      [
        { boxShadow: `0 0 0 0 ${tokenColor('--mastery-red', 0)}` },
        { boxShadow: `0 0 0 4px ${tokenColor('--mastery-red', 0.28)}`, offset: 0.35 },
        { boxShadow: `0 0 0 0 ${tokenColor('--mastery-red', 0)}` },
      ],
      { duration: 700, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }, [done, firstFailing, result, reducedMotion]);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="exercise-tests" aria-busy={busy}>
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="exercise-tests" className="text-base leading-[1.5] font-bold">
            Testes
          </h2>
          {busy ? (
            <span className="text-sm font-bold text-muted-foreground tabular-nums">
              Rodando testes… <RollingNumber value={shown} />/{total}
            </span>
          ) : (
            result && (
              <motion.span
                key={runHeadline(result)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, ease: EASE }}
                className={cn('text-sm font-bold', solved ? 'text-success' : 'text-muted-foreground')}
              >
                {runHeadline(result)}
              </motion.span>
            )
          )}
        </div>
        {(busy || result) && <ProgressBar value={total === 0 ? 0 : shown / total} tone={revealTone(result, shown)} />}
      </div>

      {done && result.status !== 'done' && result.error && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="rounded-lg border border-mastery-red/35 bg-mastery-red/6 px-4 py-3 font-mono text-sm whitespace-pre-wrap"
        >
          {result.error}
        </motion.p>
      )}

      <ul className="flex flex-col gap-2">
        {tests.map((test, index) => {
          const outcome = index < shown ? result?.tests[index] : undefined;
          const state: RowState = outcome ? (outcome.passed ? 'pass' : 'fail') : busy && index === shown ? 'current' : 'pending';
          return (
            <TestRow
              key={index}
              ref={(element) => {
                rows.current[index] = element;
              }}
              name={test.name}
              state={state}
              message={outcome?.message ?? null}
              reducedMotion={reducedMotion}
              onAskTutor={onAskTutor}
            />
          );
        })}
      </ul>
    </section>
  );
}

interface TestRowProps {
  ref: (element: HTMLLIElement | null) => void;
  name: string;
  state: RowState;
  message: string | null;
  reducedMotion: boolean;
  onAskTutor?: (testName: string) => void;
}

function TestRow({ ref, name, state, message, reducedMotion, onAskTutor }: TestRowProps) {
  const element = useRef<HTMLLIElement | null>(null);
  const previous = useRef(state);

  // A test that just resolved: a soft flash of its colour, and a short shake when it failed.
  useLayoutEffect(() => {
    const row = element.current;
    const before = previous.current;
    previous.current = state;
    if (!row || before === state || (state !== 'pass' && state !== 'fail')) return;
    const flash = state === 'pass' ? tokenColor('--mastery-green', 0.22) : tokenColor('--mastery-red', 0.2);
    row.animate([{ backgroundColor: flash }, {}], { duration: reducedMotion ? 200 : 600, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    if (state === 'fail' && !reducedMotion) {
      row.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-4px)' },
          { transform: 'translateX(4px)' },
          { transform: 'translateX(-4px)' },
          { transform: 'translateX(4px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 250, easing: 'ease-out' },
      );
    }
  }, [state, reducedMotion]);

  const failed = state === 'fail';
  return (
    <li
      ref={(node) => {
        element.current = node;
        ref(node);
      }}
      className={cn(
        'flex items-start gap-3 rounded-lg border px-4 py-3 transition-[background-color,border-color] duration-200 ease-lume',
        (state === 'pending' || state === 'current') && 'border-border bg-card',
        state === 'current' && 'border-primary/40',
        state === 'pass' && 'border-mastery-green/30 bg-mastery-green/6',
        failed && 'border-mastery-red/30 bg-mastery-red/6',
      )}
    >
      <span className="mt-0.5 grid size-5 flex-none place-items-center" aria-hidden>
        <StatusMark state={state} reducedMotion={reducedMotion} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">
          <span className="sr-only">
            {state === 'pending' ? 'Ainda não rodou: ' : state === 'current' ? 'Rodando: ' : state === 'pass' ? 'Passou: ' : 'Falhou: '}
          </span>
          {name}
        </span>
        <AnimatePresence initial={false}>
          {failed && (message || onAskTutor) && (
            <motion.div
              key="why"
              className="overflow-hidden"
              initial={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1, transition: { duration: reducedMotion ? 0.15 : 0.26, ease: EASE } }}
              exit={{ height: 0, opacity: 0, transition: { duration: reducedMotion ? 0 : 0.16, ease: EASE } }}
            >
              <div className="flex flex-col gap-1 pt-1">
                {message && <span className="font-mono text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">{message}</span>}
                {onAskTutor && (
                  <button
                    type="button"
                    onClick={() => onAskTutor(name)}
                    className="-ml-1 inline-flex min-h-9 items-center gap-1.5 self-start rounded-md px-1 text-sm font-bold text-primary hover:underline"
                  >
                    <MessageCircle size={16} aria-hidden />
                    Perguntar ao tutor
                    <span className="sr-only"> sobre o teste “{name}”</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </li>
  );
}

/** A grey ring waiting, a spinner while its turn runs, then a green check drawn in or a red cross. */
function StatusMark({ state, reducedMotion }: { state: RowState; reducedMotion: boolean }) {
  if (state === 'current') {
    return <span className="block size-[18px] animate-[spin_700ms_linear_infinite] rounded-full border-2 border-primary border-r-transparent" />;
  }
  const resolved = state === 'pass' || state === 'fail';
  return (
    <motion.svg
      key={state}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-5', state === 'pass' ? 'text-mastery-green' : state === 'fail' ? 'text-mastery-red' : 'text-mastery-grey')}
      initial={resolved ? (reducedMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }) : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={reducedMotion ? { duration: 0.15 } : { scale: POP, opacity: { duration: 0.1 } }}
    >
      {/* Waiting: a grey ring. Resolved: a filled disc with the check or cross cut out in the background colour. */}
      <circle cx="10" cy="10" r={resolved ? 10 : 8.25} className={cn(resolved && 'fill-current')} strokeWidth={resolved ? 0 : 2} />
      {state === 'pass' && (
        <motion.path
          d="M5.75 10.25l2.85 2.85 5.65-5.85"
          className="stroke-background"
          strokeWidth={2.25}
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.24, ease: EASE, delay: 0.06 }}
        />
      )}
      {state === 'fail' && (
        <g className="stroke-background" strokeWidth={2.25}>
          <path d="M7 7l6 6" />
          <path d="M13 7l-6 6" />
        </g>
      )}
    </motion.svg>
  );
}

const BAR_TONE: Record<RevealTone, string> = {
  none: 'bg-mastery-grey',
  green: 'bg-mastery-green',
  amber: 'bg-mastery-yellow',
  red: 'bg-mastery-red',
};

/** A thin bar that fills with each resolved test, coloured by how the run is going. */
function ProgressBar({ value, tone }: { value: number; tone: RevealTone }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-mastery-grey/40" aria-hidden>
      <motion.div
        className={cn('h-full origin-left rounded-full transition-[background-color] duration-200 ease-lume', BAR_TONE[tone])}
        initial={false}
        animate={{ scaleX: value }}
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      />
    </div>
  );
}

/** A count that rolls up to its new value. */
function RollingNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden align-bottom">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          className="inline-block"
          initial={{ y: '70%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-70%', opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * What the learner's `console.log` printed in the last run. The box keeps one height whatever it holds, so the
 * tests under it never move; the output fades in once the run has finished playing.
 */
export function ConsoleOutput({ result, visible, reducedMotion }: { result: RunResult | null; visible: boolean; reducedMotion: boolean }) {
  const logs = visible && result ? result.logs : [];
  return (
    <section className="flex flex-col gap-2" aria-labelledby="exercise-console">
      <h2 id="exercise-console" className="text-sm tracking-[0.06em] text-muted-foreground uppercase">
        Console
      </h2>
      <pre
        className="m-0 h-[34dvh] min-h-44 overflow-auto resize-y rounded-lg border border-border bg-background p-4 font-mono text-sm leading-[1.6] whitespace-pre-wrap"
        tabIndex={0}
        aria-label="Saída do console"
      >
        <motion.div
          key={visible && result ? 'out' : 'empty'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reducedMotion ? 0.1 : 0.25, ease: EASE }}
        >
          {!result ? (
            <span className="font-sans text-muted-foreground">Rode os testes para ver o que o seu código imprime.</span>
          ) : !visible ? null : logs.length === 0 ? (
            <span className="font-sans text-muted-foreground">
              Nada foi impresso. Use <code>console.log(valor)</code> para ver o que acontece.
            </span>
          ) : (
            <>
              {logs.map((log, index) => (
                <div key={index} className={cn(log.level === 'error' && 'text-mastery-red', log.level === 'warn' && 'text-mastery-yellow')}>
                  {log.text}
                </div>
              ))}
              {result.logsTruncated && <div className="text-muted-foreground">… (mais linhas foram cortadas)</div>}
            </>
          )}
        </motion.div>
      </pre>
    </section>
  );
}

/** The nearest ancestor that scrolls vertically (the Console panel), or the page. */
function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }
  return document.scrollingElement as HTMLElement | null;
}
