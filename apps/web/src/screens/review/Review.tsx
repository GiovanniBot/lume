import {
  advance,
  answeredCount,
  buildSession,
  confirmSelection,
  currentItem,
  isFinished,
  selectOption,
  startReview,
  type Box,
  type ReviewState,
} from '@lume/core';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { CodeBlock } from '../../components/CodeBlock';
import { LoadError, Loading, Notice } from '../../components/Status';
import { UserFacingError } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/useStudyData';
import { planToday, type StudyData } from '../../lib/today';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { OptionButton } from './OptionButton';
import { optionState } from './optionState';
import { ReviewEnd } from './ReviewEnd';

export function Review() {
  const data = useStudyData();
  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  return <ReviewSession data={data.data} />;
}

/** Everything fixed when the session starts: the queue, the questions and the "before" picture. */
function useSessionSetup(data: StudyData, extraRound: boolean) {
  const [setup] = useState(() => {
    const plan = planToday(data, new Date());
    // "Revisar mais" opens a new round once the goal is met; otherwise take what's left of the goal.
    const limit = extraRound ? data.profile.dailyGoal : plan.sessionSize;
    const items = buildSession({ ...data, today: plan.today, dailyGoal: limit });
    return {
      items,
      questions: new Map(data.questions.map((question) => [question.id, question])),
      boxesBefore: new Map<string, Box>(data.mastery.map((row) => [row.conceptId, row.box])),
      streakBefore: plan.streak,
    };
  });
  return setup;
}

function ReviewSession({ data }: { data: StudyData }) {
  const store = useStore();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [searchParams] = useSearchParams();
  const setup = useSessionSetup(data, searchParams.has('mais'));
  const [state, setState] = useState<ReviewState>(() => startReview(setup.items, setup.questions));
  const [saveError, setSaveError] = useState<string | null>(null);

  // Answers are saved one after another (each one reads what the previous wrote); the end screen waits for them.
  const saving = useRef<Promise<void>>(Promise.resolve());
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [state.position]);

  const select = useCallback((index: number) => setState((current) => selectOption(current, index)), []);

  // The answer is recorded on "Confirmar"; the time counts until then.
  const confirm = useCallback(() => {
    const { state: next, result } = confirmSelection(state);
    if (!result) return;
    setState(next);
    const durationMs = performance.now() - shownAt.current;
    saving.current = saving.current
      .then(() => store.recordReview({ ...result, durationMs }))
      .catch((error: unknown) => {
        setSaveError(error instanceof UserFacingError ? error.message : 'Não conseguimos salvar uma resposta.');
      });
  }, [state, store]);

  // After answering, bring the explanation into view (it may sit below the fold on small phones).
  const feedbackRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (state.chosen === null) return;
    const timer = window.setTimeout(() => feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 150);
    return () => window.clearTimeout(timer);
  }, [state.chosen]);

  const waitForSaves = useCallback(() => saving.current, []);
  const next = useCallback(() => setState((current) => advance(current, setup.questions)), [setup.questions]);

  // Keyboard: 1–5 select an option, Enter confirms, Enter again continues.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const number = Number(event.key);
      if (state.chosen === null && number >= 1 && number <= (state.options?.options.length ?? 0)) {
        event.preventDefault();
        select(number - 1);
      } else if (event.key === 'Enter') {
        // Handled here for every focus target, so a focused button is not also clicked.
        event.preventDefault();
        if (state.chosen !== null) next();
        else confirm();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, select, confirm, next]);

  if (setup.items.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1>Nada para revisar agora</h1>
        <p className="text-muted-foreground">Tudo o que estava marcado para hoje já foi feito.</p>
        <Button onClick={() => navigate('/hoje')}>Voltar para Hoje</Button>
      </div>
    );
  }

  if (isFinished(state)) {
    return (
      <ReviewEnd
        results={state.results}
        boxesBefore={setup.boxesBefore}
        streakBefore={setup.streakBefore}
        waitForSaves={waitForSaves}
        concepts={data.concepts}
      />
    );
  }

  const item = currentItem(state)!;
  const question = setup.questions.get(item.questionId)!;
  const answered = answeredCount(state);
  const total = state.queue.length;
  const options = state.options!;
  const concept = data.concepts.find((c) => c.id === item.conceptId);

  const action =
    state.chosen === null ? (
      <Button key="confirm" className="w-full lg:w-auto lg:min-w-48" onClick={confirm} disabled={state.selected === null}>
        Confirmar
      </Button>
    ) : (
      <Button key="continue" className="w-full lg:w-auto lg:min-w-48" onClick={next} autoFocus>
        Continuar
      </Button>
    );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col md:max-w-[640px] lg:max-w-[720px]">
      <header className="sticky top-0 z-5 flex items-center gap-3 bg-background px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:pt-6">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="-ml-2 size-11 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground"
              onClick={() => navigate('/hoje')}
              aria-label="Sair da revisão (o que você respondeu fica salvo)"
            >
              <X size={22} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="start">
            Sair (o que você respondeu fica salvo)
          </TooltipContent>
        </Tooltip>
        <Progress className="flex-1" glow aria-label="Progresso da revisão" value={answered} max={total} />
        <span className="min-w-[3ch] text-right text-sm font-bold text-muted-foreground tabular-nums">
          {state.position + 1}/{total}
        </span>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={state.position}
          className="flex flex-1 flex-col gap-4 px-4 pt-3 pb-6 lg:flex-none lg:pt-6 lg:pb-16"
          initial={{ opacity: 0, x: 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -32 }}
          transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <div className="flex flex-wrap gap-2">
            {concept && <Badge variant="outline">{concept.title}</Badge>}
            {item.isRepeat && <Badge>De novo, para fixar</Badge>}
          </div>
          <h1 className="text-[1.375rem] leading-[1.3] lg:text-[1.625rem]">{question.prompt}</h1>
          {question.code && <CodeBlock code={question.code} />}

          <ol className="mt-1 flex flex-col gap-2" aria-label="Alternativas">
            {options.options.map((text, index) => (
              <li key={`${state.position}-${index}`}>
                <OptionButton
                  index={index}
                  text={text}
                  state={optionState(index, state.selected, state.chosen, options.correctIndex)}
                  onSelect={() => select(index)}
                />
              </li>
            ))}
          </ol>

          {/* Wide screens: the button sits right under the options, with the keyboard shortcuts. */}
          {desktop && (
            <div className="flex items-center gap-4">
              {action}
              <p className="text-sm text-muted-foreground">
                {state.chosen === null ? (
                  <>
                    <Kbd>1</Kbd>–<Kbd>{options.options.length}</Kbd> para escolher · <Kbd>Enter</Kbd> para confirmar
                  </>
                ) : (
                  <>
                    <Kbd>Enter</Kbd> para continuar
                  </>
                )}
              </p>
            </div>
          )}

          <AnimatePresence>
            {state.chosen !== null && (
              <motion.section
                ref={feedbackRef}
                className={cn(
                  // scroll-margin: room for the sticky button when scrolled into view.
                  'flex scroll-mb-24 flex-col gap-2 rounded-xl border p-4',
                  state.chosen === options.correctIndex ? 'border-mastery-green/35 bg-mastery-green/6' : 'border-mastery-red/35 bg-mastery-red/6',
                )}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: 0.12 }}
                aria-live="polite"
              >
                <h2 className="text-base leading-[1.3]">{state.chosen === options.correctIndex ? 'Isso mesmo!' : 'Quase. A certa está marcada em verde.'}</h2>
                <p>{question.explanation}</p>
              </motion.section>
            )}
          </AnimatePresence>
          {saveError && <Notice tone="error">{saveError}</Notice>}
        </motion.main>
      </AnimatePresence>

      {/* Phones and tablets: always in the same place, within thumb reach, so the layout does not jump
          between select, confirm and continue. */}
      {!desktop && (
        <footer className="sticky bottom-0 min-h-[calc(48px+1.5rem)] bg-linear-to-t from-background from-70% to-transparent px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {action}
        </footer>
      )}
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-foreground">{children}</kbd>;
}
