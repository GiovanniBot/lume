import {
  advance,
  agentReviewHandoffText,
  answerDontKnow,
  answeredCount,
  buildQuestionSession,
  buildReviewTutorContext,
  buildSession,
  confirmSelection,
  currentItem,
  DONT_KNOW,
  isFinished,
  selectOption,
  startReview,
  TRACK_META,
  TUTOR_REVIEW_SYSTEM_PROMPT,
  type Box,
  type Question,
  type ReviewOptions,
  type ReviewResult,
  type ReviewState,
  type SessionItem,
} from '@lume/core';
import { BookOpen, ChevronLeft, CircleQuestionMark, MessageCircle, X } from 'lucide-react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { CodeBlock } from '../../components/CodeBlock';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { ModuleBadge } from '../../components/ModuleBadge';
import { NoQuestions } from '../../components/NoQuestions';
import { LoadError, Loading, Notice } from '../../components/Status';
import { TutorPanel } from '../../components/TutorPanel';
import { UserFacingError } from '../../data/DataStore';
import { useSession, useStore } from '../../data/storeContext';
import { useLoadStudyData, type LoadedStudyData } from '../../data/useStudyData';
import { relativeDay } from '../../lib/format';
import { KIND_TINTS } from '../../lib/identity';
import { activeLessonOf, FROM_REVIEW } from '../../lib/path';
import { markSeenIfNew, withoutAnswered } from '../../news/markSeen';
import { findNews } from '../../news/news';
import { readSeen } from '../../news/seenStore';
import { scrollBehavior } from '../../lib/motion';
import { planToday, type StudyData, type TodayPlan } from '../../lib/today';
import { useDelayedFlag } from '../../lib/useDelayedFlag';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { TutorChat } from '../exercise/TutorChat';
import { useTutorChat, type TutorContextBuilder } from '../exercise/useTutorChat';
import { OptionButton } from './OptionButton';
import { optionState } from './optionState';
import { resultAnnouncement } from './resultAnnouncement';
import { canPeekBack, peekBack, peekForward, type Peek } from './reviewHistory';
import { reviewKeyAction } from './reviewKeys';
import { RETURN_AFTER_MS, reviewMascot } from './reviewMascot';
import { ReviewEnd } from './ReviewEnd';

export function Review() {
  const data = useLoadStudyData();
  const [searchParams] = useSearchParams();
  const newIds = useNewQuestionIds(searchParams.has('novas'), data.status === 'ready' ? data.data : null);
  if (data.status === 'loading' || newIds === undefined) return <Loading label="Preparando a revisão…" />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  return <ReviewSession data={data.data} onReload={data.reload} newIds={newIds} />;
}

/**
 * "Responder as novas" (`/revisao?novas=1`): the ids of the agent's questions the learner has not answered yet,
 * oldest first, read once when the review opens. `null` for a normal review, `undefined` while reading.
 */
function useNewQuestionIds(enabled: boolean, data: LoadedStudyData | null): string[] | null | undefined {
  const store = useStore();
  const session = useSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const [ids, setIds] = useState<string[] | null | undefined>(enabled ? undefined : null);
  useEffect(() => {
    if (!enabled || !data || ids !== undefined) return;
    let live = true;
    const read = userId ? readSeen(userId).then((seen) => findNews(data, seen, new Date()).questions.map((question) => question.id)) : Promise.resolve([]);
    void read
      // Answered on another device: not new any more, even before Hoje caught up.
      .then((found) => withoutAnswered(store, found))
      .catch(() => [])
      .then((found) => {
        if (live) setIds(found);
      });
    return () => {
      live = false;
    };
  }, [enabled, data, ids, userId, store]);
  return ids;
}

/** Everything fixed when the session starts: the queue, the questions and the "before" picture. */
function useSessionSetup(data: StudyData, extraRound: boolean, newIds: readonly string[] | null) {
  const [setup] = useState(() => {
    const plan = planToday(data, new Date());
    // "Revisar mais" opens a new round once the goal is met; otherwise take what's left of the goal.
    const limit = extraRound ? data.profile.dailyGoal : plan.sessionSize;
    // "Responder as novas" on Hoje's news card: exactly the agent's new questions, due or not.
    const items = newIds ? buildQuestionSession(data.questions, newIds) : buildSession({ ...data, today: plan.today, dailyGoal: limit });
    return {
      plan,
      items,
      questions: new Map(data.questions.map((question) => [question.id, question])),
      boxesBefore: new Map<string, Box>(data.mastery.map((row) => [row.conceptId, row.box])),
      streakBefore: plan.streak,
      doneBefore: plan.done,
      // Names this session for its one-time celebration at the end.
      sessionId: `revisao-${Date.now()}`,
    };
  });
  return setup;
}

/** A question already answered in this session, as it was on screen, for looking back at it (never saved). */
interface Snapshot {
  item: SessionItem;
  question: Question;
  options: ReviewOptions;
  /** The option confirmed, or `DONT_KNOW`. */
  chosen: number;
  position: number;
}

type Direction = 'forward' | 'back';

/** The question the tutor talks about: the one on screen, once answered (never before: it would give the answer away). */
interface TutorTarget {
  question: Question;
  conceptId: string;
  options: string[];
  chosen: number;
}

function tutorTargetOf(state: ReviewState, peek: Peek, history: readonly Snapshot[], questions: ReadonlyMap<string, Question>): TutorTarget | null {
  if (peek !== null) {
    const snapshot = history[peek];
    return snapshot ? { question: snapshot.question, conceptId: snapshot.item.conceptId, options: snapshot.options.options, chosen: snapshot.chosen } : null;
  }
  const item = currentItem(state);
  const question = item && questions.get(item.questionId);
  if (!item || !question || !state.options || state.chosen === null) return null;
  return { question, conceptId: item.conceptId, options: state.options.options, chosen: state.chosen };
}

const TUTOR_GREETING = 'Oi! Estou vendo esta pergunta, as alternativas e o que você escolheu. O que ficou confuso?';

function tutorChips(right: boolean, dontKnow: boolean): string[] {
  const why = dontKnow ? 'Me explica isso do começo' : right ? 'Por que essa é a certa?' : 'Por que a minha resposta está errada?';
  return ['Lê esse código em português pra mim', why, 'Me dá outro exemplo'];
}

// Questions slide in from the right going forward, and from the left when looking back.
const SLIDE: Variants = {
  enter: (direction: Direction) => ({ opacity: 0, x: direction === 'back' ? -32 : 32 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: Direction) => ({ opacity: 0, x: direction === 'back' ? 32 : -32 }),
};

function ReviewSession({ data, onReload, newIds }: { data: LoadedStudyData; onReload: () => void; newIds: string[] | null }) {
  const store = useStore();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [searchParams] = useSearchParams();
  const setup = useSessionSetup(data, searchParams.has('mais'), newIds);
  const session = useSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const [state, setState] = useState<ReviewState>(() => startReview(setup.items, setup.questions));
  const [saveError, setSaveError] = useState<string | null>(null);
  // For the mascot only: answers still being saved, failed saves so far, and a return to the tab after a while.
  const [pendingSaves, setPendingSaves] = useState(0);
  const [saveFailures, setSaveFailures] = useState(0);
  const [returned, setReturned] = useState<number | null>(null);
  const slowSave = useDelayedFlag(pendingSaves > 0, 400);

  // Answers are saved one after another (each one reads what the previous wrote); the end screen waits for them.
  const saving = useRef<Promise<void>>(Promise.resolve());
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [state.position]);

  const select = useCallback((index: number) => {
    setReturned(null);
    setState((current) => selectOption(current, index));
  }, []);

  // The answer is recorded on "Confirmar" or "Não sei"; the time counts until then.
  const record = useCallback(
    ({ state: next, result }: { state: ReviewState; result: ReviewResult | null }) => {
      if (!result) return;
      setState(next);
      setReturned(null);
      setPendingSaves((count) => count + 1);
      const durationMs = performance.now() - shownAt.current;
      const question = setup.questions.get(result.questionId);
      saving.current = saving.current
        .then(() => store.recordReview({ ...result, durationMs }))
        // An agent's new question stays new ("Novidades" on Hoje) until it is answered.
        .then(() => {
          if (userId && question) void markSeenIfNew(userId, { questions: [question] });
        })
        .catch((error: unknown) => {
          setSaveError(error instanceof UserFacingError ? error.message : 'Não conseguimos salvar uma resposta.');
          setSaveFailures((count) => count + 1);
        })
        .finally(() => setPendingSaves((count) => count - 1));
    },
    [store, setup.questions, userId],
  );
  const confirm = useCallback(() => record(confirmSelection(state)), [record, state]);
  // "Não sei": one tap, no confirm step. Saved as a wrong answer, without an option, so the agent teaches it from the start.
  const dontKnow = useCallback(() => record(answerDontKnow(state)), [record, state]);

  // After answering, bring the explanation into view (it may sit below the fold on small phones).
  const feedbackRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (state.chosen === null) return;
    const timer = window.setTimeout(() => feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() }), 150);
    return () => window.clearTimeout(timer);
  }, [state.chosen]);

  const waitForSaves = useCallback(() => saving.current, []);

  // Looking back: the answered questions of this session, kept only in memory, and which one is on screen
  // (null = the live question, whose state is left untouched meanwhile).
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [peek, setPeek] = useState<Peek>(null);
  const [direction, setDirection] = useState<Direction>('forward');
  const canGoBack = canPeekBack(peek, history.length);
  const goBack = useCallback(() => {
    setDirection('back');
    setPeek((current) => peekBack(current, history.length));
  }, [history.length]);
  const goForward = useCallback(() => {
    setDirection('forward');
    setPeek((current) => peekForward(current, history.length));
  }, [history.length]);

  // The tutor: one conversation per question, saved on this device. The hook lives here, so closing the panel
  // keeps a reply arriving; moving on to the next question closes the panel.
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorDraft, setTutorDraft] = useState('');
  const [tutorFocus, setTutorFocus] = useState(0);
  const tutorTarget = useMemo(() => tutorTargetOf(state, peek, history, setup.questions), [state, peek, history, setup.questions]);
  const shownQuestionId = peek === null ? currentItem(state)?.questionId : history[peek]?.question.id;
  const buildTutorContext = useCallback<TutorContextBuilder>(
    (profile, journal) => {
      if (!tutorTarget) return '';
      const concept = data.concepts.find((c) => c.id === tutorTarget.conceptId);
      return buildReviewTutorContext({
        question: tutorTarget.question,
        conceptTitle: concept?.title ?? '',
        trackTitle: concept ? TRACK_META[concept.track].title : '',
        options: tutorTarget.options,
        chosen: tutorTarget.chosen,
        profile,
        journal,
      });
    },
    [tutorTarget, data.concepts],
  );
  const tutor = useTutorChat(`question:${shownQuestionId ?? ''}`, buildTutorContext, TUTOR_REVIEW_SYSTEM_PROMPT, {
    tag: 'estado_da_pergunta',
    conceptId: tutorTarget?.conceptId ?? null,
  });
  const tutorHandoff = useCallback(() => agentReviewHandoffText(buildTutorContext(tutor.profile)), [buildTutorContext, tutor.profile]);
  const openTutor = useCallback(() => {
    setTutorOpen(true);
    setTutorFocus((value) => value + 1);
  }, []);

  const next = useCallback(() => {
    const item = currentItem(state);
    const question = item && setup.questions.get(item.questionId);
    if (item && question && state.options && state.chosen !== null) {
      const snapshot: Snapshot = { item, question, options: state.options, chosen: state.chosen, position: state.position };
      setHistory((current) => [...current, snapshot]);
    }
    setDirection('forward');
    setReturned(null);
    setTutorOpen(false);
    setTutorDraft('');
    setState((current) => advance(current, setup.questions));
  }, [state, setup.questions]);

  // Back to the tab after more than two minutes away, mid-review: the mascot says "retorno" once (until the
  // learner acts). Only the mascot changes; nothing in the review waits on it.
  useEffect(() => {
    let hiddenAt: number | null = null;
    function onVisibility() {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt !== null && Date.now() - hiddenAt > RETURN_AFTER_MS) {
        hiddenAt = null;
        setReturned(Date.now());
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Keyboard: 1–5 select an option, Enter confirms, Enter again continues, Escape leaves (answers are saved);
  // ← looks back at the answered questions, → or Enter moves forward again.
  const reviewing = setup.items.length > 0 && !isFinished(state);
  useEffect(() => {
    if (!reviewing) return;
    function onKey(event: KeyboardEvent) {
      const action = reviewKeyAction({
        key: event.key,
        modifier: event.altKey || event.ctrlKey || event.metaKey,
        // The header's buttons, links (the feedback's "Rever a base") and "Não sei" keep their own Enter.
        onOwnControl: event.target instanceof Element && event.target.closest('header, a[href], [data-own-keys]') !== null,
        answered: state.chosen !== null,
        optionCount: state.options?.options.length ?? 0,
        peeking: peek !== null,
        canGoBack,
        tutorOpen,
      });
      if (!action) return;
      // Enter is handled here for the options and the action button too, so a focused button is not also clicked.
      event.preventDefault();
      if (action.type === 'leave') navigate('/hoje');
      else if (action.type === 'select') select(action.index);
      else if (action.type === 'continue') next();
      else if (action.type === 'back') goBack();
      else if (action.type === 'forward') goForward();
      else confirm();
    }
    // Capture: the review sees a key before the tutor's panel does, so the Escape that closes the panel is still
    // read with the panel open (and ignored here) instead of leaving the review a moment later.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [reviewing, state, peek, canGoBack, tutorOpen, select, confirm, next, goBack, goForward, navigate]);

  if (setup.items.length === 0) {
    return <NothingToReview plan={setup.plan} onReload={onReload} />;
  }

  if (isFinished(state)) {
    return (
      <ReviewEnd
        results={state.results}
        boxesBefore={setup.boxesBefore}
        streakBefore={setup.streakBefore}
        doneBefore={setup.doneBefore}
        sessionId={setup.sessionId}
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
  const right = state.chosen === options.correctIndex;
  const liveDontKnow = state.chosen === DONT_KNOW;

  // What is on screen: the live question, or an answered one being looked back at (read-only).
  const snapshot = peek === null ? null : history[peek];
  const shown = snapshot ?? { item, question, options, chosen: state.chosen, position: state.position };
  const shownSelected = snapshot ? snapshot.chosen : state.selected;
  const shownRight = shown.chosen === shown.options.correctIndex;
  // "Não sei": not a mistake, so the feedback is neutral (the right option is still revealed).
  const shownDontKnow = shown.chosen === DONT_KNOW;
  const concept = data.concepts.find((c) => c.id === shown.item.conceptId);
  // A wrong answer does not come back in this session: the concept's base is the way to look at it again.
  const lesson = activeLessonOf(data.lessons, shown.item.conceptId);
  const hasLater = peek !== null && peek < history.length - 1;
  const mascot = reviewMascot({
    position: shown.position,
    selected: state.selected !== null,
    right: state.chosen === null ? null : right,
    saving: slowSave,
    saveFailed: saveFailures,
    returned,
    peek: snapshot ? shownRight : null,
  });
  const mascotImage = (size: number) => (
    <LumeMascot
      state={mascot.state}
      eventKey={mascot.eventKey}
      motion={mascot.still ? 'off' : 'auto'}
      size={size}
      preload={['focado', 'acerto', 'revisar']}
    />
  );

  const action = snapshot ? (
    <Button key={hasLater ? 'peek-next' : 'peek-return'} className="w-full lg:w-auto lg:min-w-48" onClick={goForward}>
      {hasLater ? 'Próxima' : 'Voltar para a pergunta atual'}
    </Button>
  ) : state.chosen === null ? (
    // Phones: one row, Confirmar taking the room "Não sei" leaves. Tab reaches both; "Não sei" keeps its own Enter.
    <div key="confirm" className="flex items-center gap-2">
      <Button className="min-w-0 flex-1 lg:min-w-48 lg:flex-none" onClick={confirm} disabled={state.selected === null}>
        Confirmar
      </Button>
      <Button variant="ghost" className="flex-none" icon={<CircleQuestionMark size={18} aria-hidden />} onClick={dontKnow} data-own-keys>
        Não sei
      </Button>
    </div>
  ) : (
    <Button key="continue" className="w-full lg:w-auto lg:min-w-48" onClick={next} autoFocus>
      Continuar
    </Button>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col md:max-w-[640px] lg:max-w-[840px]">
      {/* Always in the DOM, so screen readers announce the result when it is filled in after "Confirmar".
          It follows only the live question, so looking back announces nothing. */}
      <p className="sr-only" aria-live="polite">
        {state.chosen !== null && resultAnnouncement({ right, dontKnow: liveDontKnow, correctText: options.options[options.correctIndex] ?? '' })}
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
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="-ml-3 size-11 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground disabled:opacity-35"
              onClick={goBack}
              disabled={!canGoBack}
              aria-label="Ver a pergunta anterior"
            >
              <ChevronLeft size={22} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="start">
            Ver a pergunta anterior
          </TooltipContent>
        </Tooltip>
        <Progress className="flex-1" glow aria-label="Progresso da revisão" value={answered} max={total} />
        <span className="min-w-[3ch] text-right text-sm font-bold text-muted-foreground tabular-nums">
          {shown.position + 1}/{total}
        </span>
        {/* Phones and tablets: the mascot sits small in the header, so the question stays above the fold. */}
        {!desktop && <span className="-my-1 flex-none">{mascotImage(56)}</span>}
      </header>

      {/* Wide screens: the mascot beside the question, outside the sliding page so it never remounts. */}
      <div className="flex flex-1 flex-col lg:flex-row lg:items-start lg:gap-2 lg:px-4">
        {desktop && <div className="sticky top-24 flex-none pt-6">{mascotImage(96)}</div>}
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.main
            key={peek === null ? `live-${state.position}` : `peek-${peek}`}
            className="flex flex-1 flex-col gap-4 px-4 pt-3 pb-6 lg:min-w-0 lg:pt-6 lg:pb-16"
            custom={direction}
            variants={SLIDE}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {snapshot && <p className="text-sm text-muted-foreground">Revendo uma pergunta que você já respondeu.</p>}
            <div className="flex flex-wrap gap-2">
              {concept && <ModuleBadge track={concept.track}>{`${TRACK_META[concept.track].title} · ${concept.title}`}</ModuleBadge>}
            </div>
            <h1 className="text-[1.375rem] leading-[1.3] lg:text-[1.625rem]">{shown.question.prompt}</h1>
            {shown.question.code && <CodeBlock code={shown.question.code} />}

            <ol className="mt-1 flex flex-col gap-2" aria-label="Alternativas">
              {shown.options.options.map((text, index) => (
                <li key={`${shown.position}-${index}`}>
                  <OptionButton
                    index={index}
                    text={text}
                    state={optionState(index, shownSelected, shown.chosen, shown.options.correctIndex)}
                    onSelect={snapshot ? () => {} : () => select(index)}
                  />
                </li>
              ))}
            </ol>

            {/* Wide screens: the button sits right under the options, with the keyboard shortcuts. */}
            {desktop && (
              <div className="flex items-center gap-4">
                {action}
                <p className="text-sm text-muted-foreground">
                  {snapshot ? (
                    <>
                      <Kbd>←</Kbd> anterior · <Kbd>→</Kbd> ou <Kbd>Enter</Kbd> próxima
                    </>
                  ) : state.chosen === null ? (
                    <>
                      <Kbd>1</Kbd>–<Kbd>{options.options.length}</Kbd> para escolher · <Kbd>Enter</Kbd> para confirmar
                    </>
                  ) : (
                    <>
                      <Kbd>Enter</Kbd> para continuar
                    </>
                  )}
                  {/* Beside "Não sei" there is room only for the answering keys; Esc shows again once answered. */}
                  {(snapshot || state.chosen !== null) && (
                    <>
                      {' '}
                      · <Kbd>Esc</Kbd> para sair
                    </>
                  )}
                </p>
              </div>
            )}

            <AnimatePresence>
              {shown.chosen !== null && (
                <motion.section
                  ref={snapshot ? undefined : feedbackRef}
                  className={cn(
                    // scroll-margin: room for the sticky button when scrolled into view.
                    'flex scroll-mb-24 flex-col gap-2 rounded-xl border p-4',
                    shownRight
                      ? 'border-mastery-green/35 bg-mastery-green/6'
                      : shownDontKnow
                        ? 'border-kind-lesson/35 bg-kind-lesson-soft/60'
                        : 'border-mastery-red/35 bg-mastery-red/6',
                  )}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: 0.12 }}
                >
                  <h2 className="text-base leading-[1.3]">
                    {shownRight ? 'Isso mesmo!' : shownDontKnow ? 'Tudo bem, essa é para aprender' : 'Quase. A certa está marcada em verde.'}
                  </h2>
                  <p>{shown.question.explanation}</p>
                  {!shownRight &&
                    (lesson ? (
                      // Leaving loses the place in this review (the answers are saved); the base's back button returns here.
                      <Link
                        to={`/licao/${lesson.id}`}
                        state={FROM_REVIEW}
                        className="-my-1 inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold no-underline hover:underline"
                      >
                        <BookOpen size={16} className={KIND_TINTS.lesson.mark} aria-hidden />
                        Rever a base deste conceito
                      </Link>
                    ) : (
                      <p className="text-sm text-muted-foreground">Peça ao seu agente uma base sobre este conceito.</p>
                    ))}
                  <Button variant="secondary" size="sm" className="mt-1 self-start" icon={<MessageCircle size={16} aria-hidden />} onClick={openTutor}>
                    Conversar com o tutor
                  </Button>
                </motion.section>
              )}
            </AnimatePresence>
            {saveError && <Notice tone="error">{saveError}</Notice>}
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Phones and tablets: always in the same place, within thumb reach, so the layout does not jump
          between select, confirm and continue. */}
      {!desktop && (
        <footer className="sticky bottom-0 min-h-[calc(48px+1.5rem)] bg-linear-to-t from-background from-70% to-transparent px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {action}
        </footer>
      )}

      <TutorPanel
        open={tutorOpen && tutorTarget !== null}
        onClose={() => setTutorOpen(false)}
        desktop={desktop}
        description="Conversa com o tutor sobre esta pergunta"
      >
        <TutorChat
          chat={tutor}
          greeting={TUTOR_GREETING}
          chips={tutorChips(shownRight, shownDontKnow)}
          subtitle="Vê a pergunta e a sua resposta"
          agentSees="O pedido já leva a pergunta e a sua resposta."
          onClose={() => setTutorOpen(false)}
          handoffText={tutorHandoff}
          draft={tutorDraft}
          onDraftChange={setTutorDraft}
          focusKey={tutorFocus}
          className="min-h-0 flex-1"
        />
      </TutorPanel>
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
        <Card tone="highlight">
          <LumeMascot state="oi" size={80} />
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
