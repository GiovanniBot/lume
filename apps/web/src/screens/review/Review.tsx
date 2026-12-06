import {
  advance,
  answeredCount,
  buildSession,
  confirmSelection,
  currentItem,
  isFinished,
  selectOption,
  startReview,
  TRACK_META,
  type Box,
  type ReviewState,
} from '@lume/core';
import { CalendarCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { CodeBlock } from '../../components/CodeBlock';
import { NoQuestions } from '../../components/NoQuestions';
import { LoadError, Loading, Notice } from '../../components/Status';
import { UserFacingError } from '../../data/DataStore';
import { useSession, useStore } from '../../data/storeContext';
import { useLoadStudyData } from '../../data/useStudyData';
import { relativeDay } from '../../lib/format';
import { markSeenIfNew } from '../../news/markSeen';
import { scrollBehavior } from '../../lib/motion';
import { planToday, type StudyData, type TodayPlan } from '../../lib/today';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { OptionButton } from './OptionButton';
import { optionState } from './optionState';
import { resultAnnouncement } from './resultAnnouncement';
import { reviewKeyAction } from './reviewKeys';
import { ReviewEnd } from './ReviewEnd';

export function Review() {
  const data = useLoadStudyData();
  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  return <ReviewSession data={data.data} onReload={data.reload} />;
}

/** The question ids Hoje's news card sends along with "Revisar agora" (router state). */
function preferredQuestions(state: unknown): ReadonlySet<string> | undefined {
  const ids = (state as { prefer?: unknown } | null)?.prefer;
  return Array.isArray(ids) ? new Set(ids.filter((id): id is string => typeof id === 'string')) : undefined;
}

/** Everything fixed when the session starts: the queue, the questions and the "before" picture. */
function useSessionSetup(data: StudyData, extraRound: boolean, prefer: ReadonlySet<string> | undefined) {
  const [setup] = useState(() => {
    const plan = planToday(data, new Date());
    // "Revisar mais" opens a new round once the goal is met; otherwise take what's left of the goal.
    const limit = extraRound ? data.profile.dailyGoal : plan.sessionSize;
    // "Revisar agora" on Hoje's news card: the agent's new questions come first.
    const items = buildSession({ ...data, today: plan.today, dailyGoal: limit, prefer });
    return {
      plan,
      items,
      questions: new Map(data.questions.map((question) => [question.id, question])),
      boxesBefore: new Map<string, Box>(data.mastery.map((row) => [row.conceptId, row.box])),
      streakBefore: plan.streak,
    };
  });
  return setup;
}

function ReviewSession({ data, onReload }: { data: StudyData; onReload: () => void }) {
  const store = useStore();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const setup = useSessionSetup(data, searchParams.has('mais'), preferredQuestions(location.state));
  const session = useSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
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
    const timer = window.setTimeout(() => feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() }), 150);
    return () => window.clearTimeout(timer);
  }, [state.chosen]);

  const waitForSaves = useCallback(() => saving.current, []);
  const next = useCallback(() => setState((current) => advance(current, setup.questions)), [setup.questions]);

  // Finishing a review marks the agent's new questions as seen ("Novidades" on Hoje).
  const finished = setup.items.length > 0 && isFinished(state);
  useEffect(() => {
    if (finished && userId) void markSeenIfNew(userId, { questions: data.questions });
  }, [finished, userId, data.questions]);

  // Keyboard: 1–5 select an option, Enter confirms, Enter again continues, Escape leaves (answers are saved).
  const reviewing = setup.items.length > 0 && !isFinished(state);
  useEffect(() => {
    if (!reviewing) return;
    function onKey(event: KeyboardEvent) {
      const action = reviewKeyAction({
        key: event.key,
        modifier: event.altKey || event.ctrlKey || event.metaKey,
        onOwnControl: event.target instanceof Element && event.target.closest('header') !== null,
        answered: state.chosen !== null,
        optionCount: state.options?.options.length ?? 0,
      });
      if (!action) return;
      // Enter is handled here for the options and the action button too, so a focused button is not also clicked.
      event.preventDefault();
      if (action.type === 'leave') navigate('/hoje');
      else if (action.type === 'select') select(action.index);
      else if (action.type === 'continue') next();
      else confirm();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reviewing, state, select, confirm, next, navigate]);

  if (setup.items.length === 0) {
    return <NothingToReview plan={setup.plan} onReload={onReload} />;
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
  const right = state.chosen === options.correctIndex;
  // A first wrong answer puts the question back at the end of the queue (the counter grows by one).
  const comesBack = state.chosen !== null && !right && !item.isRepeat;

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
      {/* Always in the DOM, so screen readers announce the result when it is filled in after "Confirmar". */}
      <p className="sr-only" aria-live="polite">
        {state.chosen !== null && resultAnnouncement({ right, correctText: options.options[options.correctIndex] ?? '', comesBack })}
      </p>
      {/* The fade under the header keeps scrolled content from being cut by a hard line. */}
      <header className="sticky top-0 z-5 flex items-center gap-3 bg-background px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-linear-to-b after:from-background after:to-transparent lg:pt-6">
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
            {concept && <Badge variant="outline">{`${TRACK_META[concept.track].title} · ${concept.title}`}</Badge>}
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
                )}{' '}
                · <Kbd>Esc</Kbd> para sair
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
                  right ? 'border-mastery-green/35 bg-mastery-green/6' : 'border-mastery-red/35 bg-mastery-red/6',
                )}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: 0.12 }}
              >
                <h2 className="text-base leading-[1.3]">{right ? 'Isso mesmo!' : 'Quase. A certa está marcada em verde.'}</h2>
                <p>{question.explanation}</p>
                {comesBack && <p className="text-sm text-muted-foreground">Ela volta no fim da revisão, para fixar.</p>}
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

/** Opened with nothing in the queue: no questions yet, or nothing left for today. */
function NothingToReview({ plan, onReload }: { plan: TodayPlan; onReload: () => void }) {
  const store = useStore();
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center gap-4 px-4 py-8 md:max-w-[640px]">
      {plan.hasQuestions ? (
        <Card tone="glow">
          <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
            <CalendarCheck size={28} />
          </span>
          <h1 className="text-lg leading-[1.3]">Nada para revisar agora</h1>
          <p className="text-muted-foreground">
            {plan.done > 0
              ? 'Tudo o que estava marcado para hoje já foi feito.'
              : plan.nextReview
                ? `Próxima revisão ${relativeDay(plan.nextReview, plan.today)}.`
                : 'Nada marcado por enquanto.'}
          </p>
          <Button className="w-full" onClick={() => navigate('/hoje')}>
            Voltar para Hoje
          </Button>
        </Card>
      ) : (
        <>
          <h1 className="sr-only">Revisão</h1>
          {/* Loading the sample questions reloads the data, and the review starts with them. */}
          <NoQuestions store={store} onSampleLoaded={onReload} />
          <Button variant="ghost" className="self-center" onClick={() => navigate('/hoje')}>
            Voltar para Hoje
          </Button>
        </>
      )}
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-foreground">{children}</kbd>;
}
