import { allPassed, type ExerciseTest, type RunResult } from '@lume/core';
import { Check, Circle, MessageCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { runHeadline } from './exerciseText';

interface TestResultsProps {
  tests: readonly ExerciseTest[];
  result: RunResult | null;
  running: boolean;
  /** "Perguntar ao tutor" on a failing test. */
  onAskTutor?: (testName: string) => void;
}

/**
 * The exercise's tests: before the first run, just their names; after, each one passing (green check) or
 * failing (red cross, with why), and the error that kept the code from reaching them.
 */
export function TestResults({ tests, result, running, onAskTutor }: TestResultsProps) {
  const solved = result !== null && allPassed(result);
  return (
    <section className="flex flex-col gap-3" aria-labelledby="exercise-tests" aria-busy={running}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="exercise-tests" className="text-base leading-[1.5] font-bold">
          Testes
        </h2>
        {result && (
          <span className={cn('text-sm font-bold', solved ? 'text-success' : 'text-muted-foreground')}>{runHeadline(result)}</span>
        )}
      </div>

      {result && result.status !== 'done' && result.error && (
        <p role="alert" className="rounded-lg border border-mastery-red/35 bg-mastery-red/6 px-4 py-3 font-mono text-sm whitespace-pre-wrap">
          {result.error}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {tests.map((test, index) => {
          const outcome = result?.tests[index];
          return (
            <li
              key={index}
              className={cn(
                'flex items-start gap-3 rounded-lg border px-4 py-3',
                !outcome && 'border-border bg-card',
                outcome?.passed && 'border-mastery-green/30 bg-mastery-green/6',
                outcome && !outcome.passed && 'border-mastery-red/30 bg-mastery-red/6',
              )}
            >
              <span className="mt-0.5 flex-none" aria-hidden>
                {!outcome ? (
                  <Circle size={18} className="text-mastery-grey" />
                ) : outcome.passed ? (
                  <Check size={18} className="text-mastery-green" />
                ) : (
                  <X size={18} className="text-mastery-red" />
                )}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-semibold">
                  <span className="sr-only">{!outcome ? 'Ainda não rodou: ' : outcome.passed ? 'Passou: ' : 'Falhou: '}</span>
                  {test.name}
                </span>
                {outcome && !outcome.passed && outcome.message && (
                  <span className="font-mono text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">{outcome.message}</span>
                )}
                {outcome && !outcome.passed && onAskTutor && (
                  <button
                    type="button"
                    onClick={() => onAskTutor(test.name)}
                    className="-ml-1 inline-flex min-h-9 items-center gap-1.5 self-start rounded-md px-1 text-sm font-bold text-primary hover:underline"
                  >
                    <MessageCircle size={16} aria-hidden />
                    Perguntar ao tutor
                    <span className="sr-only"> sobre o teste “{test.name}”</span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** What the learner's `console.log` printed in the last run. */
export function ConsoleOutput({ result }: { result: RunResult }) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby="exercise-console">
      <h2 id="exercise-console" className="text-sm tracking-[0.06em] text-muted-foreground uppercase">
        Console
      </h2>
      {result.logs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nada foi impresso. Use <code>console.log(valor)</code> para ver o que acontece.
        </p>
      ) : (
        <pre
          className="m-0 max-h-60 overflow-auto rounded-lg border border-border bg-background p-4 font-mono text-sm leading-[1.6] whitespace-pre-wrap"
          tabIndex={0}
          aria-label="Saída do console"
        >
          {result.logs.map((log, index) => (
            <div key={index} className={cn(log.level === 'error' && 'text-mastery-red', log.level === 'warn' && 'text-mastery-yellow')}>
              {log.text}
            </div>
          ))}
          {result.logsTruncated && <div className="text-muted-foreground">… (mais linhas foram cortadas)</div>}
        </pre>
      )}
    </section>
  );
}
