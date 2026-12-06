import { agentAskText, agentHandoffText, allPassed, buildTutorContext, passedCount, stepAfter, TUTOR_SYSTEM_PROMPT, type Concept, type Exercise as ExerciseData, type RunResult } from '@lume/core';
import { ChevronLeft, Lightbulb, Play, RotateCcw, Sparkles } from 'lucide-react';
import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { KindIcon } from '../../components/KindIcon';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import type { MascotState } from '../../components/mascot/mascotStates';
import { ModuleBadge } from '../../components/ModuleBadge';
import { PathBar } from '../../components/PathBar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LoadError, Loading, Notice } from '../../components/Status';
import { UserFacingError } from '../../data/DataStore';
import { useSession, useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { usePathSteps } from '../../data/usePathSteps';
import { KIND_TINTS } from '../../lib/identity';
import { openedInPath } from '../../lib/path';
import { tokenColor } from '../../lib/motion';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { useVisualViewport } from '../../lib/useVisualViewport';
import { markSeenIfNew } from '../../news/markSeen';
import { TUTOR_ERROR_TEXT } from '../../tutor/providers/types';
import { openedFromExercises } from '../tabs/exercisesList';
import { celebrate, originOf } from './celebrate';
import { CodeEditor } from './CodeEditor';
import { ExercisePrompt } from './ExercisePrompt';
import { runAnnouncement, runHeadline } from './exerciseText';
import { browserRunnerHost, ExerciseRunner } from './runner';
import { ConsoleOutput, TestResults } from './TestResults';
import { TutorChat } from './TutorChat';
import { revealPassed } from './reveal';
import { useTestReveal } from './useTestReveal';
import { useTutorChat, type TutorContextBuilder } from './useTutorChat';

/** Phones show one of these at a time; desktop shows the editor beside the other three. */
type ExerciseTab = 'enunciado' | 'codigo' | 'console' | 'tutor';

/** The tabs in screen order, for the direction a panel slides in from. */
const DESKTOP_TABS: readonly ExerciseTab[] = ['enunciado', 'console', 'tutor'];
const MOBILE_TABS: readonly ExerciseTab[] = ['enunciado', 'codigo', 'console', 'tutor'];

const EASE = [0.2, 0.8, 0.2, 1] as const;
/** A pop for badges and dots that appear: from small to full size, with a little overshoot. */
const POP = { type: 'spring', stiffness: 520, damping: 24 } as const;

/** How long typing must pause before the code is saved. */
const AUTOSAVE_MS = 800;

/** The tutor's first message and quick replies, while the conversation is empty. */
const TUTOR_GREETING = 'Oi! Estou vendo o enunciado, o seu código e o resultado dos testes. Em que posso ajudar?';
const TUTOR_CHIPS: readonly string[] = ['Não sei por onde começar', 'Por que este teste falha?', 'Explica o erro do console'];

export function Exercise() {
  const { id = '' } = useParams();
  const store = useStore();
  const load = useCallback(async () => {
    const [exercise, concepts] = await Promise.all([store.getExercise(id), store.listConcepts()]);
    return { exercise, concept: exercise ? concepts.find((concept) => concept.id === exercise.conceptId) : undefined };
  }, [store, id]);
  const data = useLoad(load);
  const session = useSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const opened = data.status === 'ready' ? data.data.exercise : null;

  // Opening an exercise the agent just sent marks it as seen ("Novidades" on Hoje).
  useEffect(() => {
    if (opened && userId) void markSeenIfNew(userId, { exercises: [opened] });
  }, [opened, userId]);

  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  if (!data.data.exercise) return <NotFound />;
  return <ExerciseWorkspace key={data.data.exercise.id} exercise={data.data.exercise} concept={data.data.concept} />;
}

interface BackLink {
  to: string;
  /** The success card's button. */
  label: string;
  /** The header's ghost link. */
  short: string;
}

/**
 * Where "back" goes: the concept's sheet on its track ("Mapa") when the exercise was opened as a step of the path, the Código tab when opened there, else
 * the concept's sheet on its track map, or Hoje.
 */
function backLink(concept: Concept | undefined, state: unknown): BackLink {
  if (openedInPath(state)) {
    const to = concept ? `/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}` : '/mapa';
    return { to, label: 'Voltar ao mapa', short: 'Mapa' };
  }
  if (openedFromExercises(state)) return { to: '/codigo', label: 'Voltar para os exercícios', short: 'Exercícios' };
  if (concept) return { to: `/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}`, label: 'Voltar ao conceito', short: 'Conceito' };
  return { to: '/hoje', label: 'Voltar para Hoje', short: 'Hoje' };
}

function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center gap-4 px-4 py-8 md:max-w-[640px]">
      <Card>
        <h1 className="text-lg leading-[1.3]">Exercício não encontrado</h1>
        <p className="text-muted-foreground">Ele pode ter sido removido. Os exercícios que você tem aparecem na aba Código.</p>
        <Button asChild className="w-full">
          <Link to="/hoje" className="no-underline">
            Voltar para Hoje
          </Link>
        </Button>
      </Card>
    </div>
  );
}

function ExerciseWorkspace({ exercise, concept }: { exercise: ExerciseData; concept: Concept | undefined }) {
  const store = useStore();
  const desktop = useIsDesktop();
  const [code, setCode] = useState(() => exercise.code ?? exercise.starterCode);
  // Bumped to rebuild the editor with new content ("Recomeçar").
  const [editorKey, setEditorKey] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [solvedBefore] = useState(exercise.passedAt !== null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  // Phones: one tab at a time, opening on the code once there is some. Desktop: the left column's tab (the editor
  // is always on the right, so "codigo" reads as "enunciado" there).
  const [tab, setTab] = useState<ExerciseTab>(() => (!desktop && exercise.code !== null ? 'codigo' : 'enunciado'));
  const activeTab: ExerciseTab = desktop && tab === 'codigo' ? 'enunciado' : tab;
  // A run that ended while the learner watched a reply stream: the Console tab gets a dot instead of the focus.
  const [consoleUnread, setConsoleUnread] = useState(false);
  const viewport = useVisualViewport();
  // The composer's text lives here, so "Perguntar ao tutor" can fill it and switching tabs keeps it.
  const [draft, setDraft] = useState('');
  // Bumped each time the chat is shown, to move the focus to its composer.
  const [focusKey, setFocusKey] = useState(0);
  // Counts the runs, so each one's badge pops anew.
  const [runCount, setRunCount] = useState(0);
  // What the mascot last reacted to (a run's result, a hint or the tutor, typing), and how many hints/tutor
  // openings so far, so each one replays "dica".
  const [cue, setCue] = useState<'focado' | 'result' | 'dica'>('focado');
  const [hintCues, setHintCues] = useState(0);
  const location = useLocation();
  const back = backLink(concept, location.state);
  // Opened as a step of the path (the path bar, the Trilha, Hoje): the path's Voltar / Continuar sit at the bottom.
  // Opened from the Código tab or the map, the screen stays as it was.
  const pathMode = openedInPath(location.state);
  const path = usePathSteps();
  // On the path with a step after this one, its "Continuar" is the way on.
  const hasNextStep = pathMode && path.status === 'ready' && stepAfter(path.data.steps, `exercise:${exercise.id}`) !== null;
  // The results are known at once; the Console reveals them one test at a time.
  const reveal = useTestReveal(result);
  const busy = running || reveal.revealing;
  const reducedMotion = useReducedMotion() ?? false;

  // One sandboxed runner for this screen; it goes away with it.
  const runner = useRef<ExerciseRunner | null>(null);
  useEffect(() => {
    const instance = new ExerciseRunner(browserRunnerHost());
    runner.current = instance;
    return () => {
      instance.dispose();
      runner.current = null;
    };
  }, []);

  // Autosave: the latest code is saved a moment after typing stops, and when leaving the screen.
  const latest = useRef(code);
  const saved = useRef<string | null>(code);
  const saveTimer = useRef<number | undefined>(undefined);
  const saveNow = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    const next = latest.current;
    if (next === saved.current) return;
    saved.current = next;
    store.saveExerciseCode(exercise.id, next).then(
      () => setError(null),
      (cause: unknown) => {
        saved.current = null;
        setError(cause instanceof UserFacingError ? cause.message : 'Não conseguimos salvar seu código. Ele continua aqui na tela.');
      },
    );
  }, [store, exercise.id]);
  // Also when the learner switches to another app or window (say, to ask their agent, which reads the saved code).
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('pagehide', saveNow);
    window.addEventListener('blur', saveNow);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      window.removeEventListener('blur', saveNow);
      document.removeEventListener('visibilitychange', onHidden);
      saveNow();
    };
  }, [saveNow]);

  const onChange = useCallback(
    (next: string) => {
      latest.current = next;
      setCode(next);
      setCue('focado');
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(saveNow, AUTOSAVE_MS);
    },
    [saveNow],
  );

  // The tutor gets the exercise as it is at each message: the code in the editor, the hints opened, the last run.
  const buildContext = useCallback<TutorContextBuilder>(
    (profile, journal) => buildTutorContext({ exercise, hintsShown, code: latest.current, result, profile, journal }),
    [exercise, hintsShown, result],
  );
  const tutor = useTutorChat(exercise.id, buildContext, TUTOR_SYSTEM_PROMPT, { conceptId: exercise.conceptId });
  const chatVisible = activeTab === 'tutor';

  // A reply that lands while the chat is hidden lights a dot on "Tutor" until it is seen.
  const replies = tutor.turns.filter((turn) => turn.role === 'assistant').length;
  const [seenReplies, setSeenReplies] = useState<number | null>(null);
  if (tutor.settings !== undefined && (seenReplies === null || replies < seenReplies || (chatVisible && replies !== seenReplies))) {
    setSeenReplies(replies);
  }
  const unread = seenReplies !== null && replies > seenReplies && !chatVisible;

  function showTab(next: ExerciseTab) {
    setTab(next);
    if (next === 'console') setConsoleUnread(false);
    if (next === 'tutor') {
      setFocusKey((value) => value + 1);
      setCue('dica');
      setHintCues((value) => value + 1);
    }
  }

  // After a run the results come to the front, unless the learner is reading a reply as it streams.
  const watchingReply = useRef(false);
  useEffect(() => {
    watchingReply.current = activeTab === 'tutor' && tutor.streaming !== null;
  });

  // "Perguntar ao tutor" on a failing test: asks right away, or leaves the question ready without a key.
  function askTutor(testName: string) {
    const question = `Por que o teste '${testName}' falha?`;
    showTab('tutor');
    if (tutor.settings && tutor.streaming === null) tutor.send(question);
    else setDraft(question);
  }
  // A connected agent (cloud) reads the exercise and the saved code itself; in local mode it sees nothing, so the
  // text carries the exercise, the code and the last run.
  const agentSeesExercise = store.mode === 'cloud';
  const handoffText = useCallback(
    () => (agentSeesExercise ? agentAskText(exercise.title) : agentHandoffText(buildContext(tutor.profile))),
    [agentSeesExercise, exercise.title, buildContext, tutor.profile],
  );

  const skipReveal = reveal.skip;
  const run = useCallback(async () => {
    const current = runner.current;
    if (!current || current.running) return;
    // A run while the last one is still being revealed: that one ends now, this one starts over.
    skipReveal();
    setRunning(true);
    setResult(null);
    setRunCount((value) => value + 1);
    setCue('result');
    // The Console comes to the front to play the run, unless the learner is reading a reply as it streams.
    if (watchingReply.current) setConsoleUnread(true);
    else {
      setTab('console');
      setConsoleUnread(false);
    }
    const source = latest.current;
    const outcome = await current.run(source, exercise.tests);
    if (runner.current !== current) return;
    setRunning(false);
    setResult(outcome);
    // The run is saved with the code it ran, so the agent sees what was tried.
    window.clearTimeout(saveTimer.current);
    saved.current = source;
    store
      .recordExerciseRun({ exerciseId: exercise.id, code: source, passed: passedCount(outcome), total: exercise.tests.length })
      .then(
        () => setError(null),
        (cause: unknown) => setError(cause instanceof UserFacingError ? cause.message : 'Não conseguimos salvar o resultado desta vez.'),
      );
  }, [exercise, store, skipReveal]);

  // When the reveal ends: read the outcome out, and celebrate a solved exercise from its card, with a glow on the
  // editor. Once per run (a skipped reveal ends too; under reduced motion it ends at once).
  const finished = reveal.done ? result : null;
  const solvedCardRef = useRef<HTMLDivElement>(null);
  const editorFrame = useRef<HTMLDivElement>(null);
  // Screen readers hear the outcome once, when it all shows.
  const announcement = finished ? runAnnouncement(finished) : '';
  useEffect(() => {
    if (!finished || !allPassed(finished)) return;
    // The card springs in at the top of the Console: bring it into view (a phone may have followed the tests
    // down), then fire the confetti from where it landed.
    const card = solvedCardRef.current;
    card?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    const frame = window.setTimeout(() => void celebrate(originOf(solvedCardRef.current) ?? undefined), reducedMotion ? 0 : 320);
    editorFrame.current?.animate(
      [
        { boxShadow: `0 0 0 0 ${tokenColor('--mastery-green', 0)}` },
        { boxShadow: `0 0 0 3px ${tokenColor('--mastery-green', 0.35)}, 0 0 32px -6px ${tokenColor('--mastery-green', 0.55)}`, offset: 0.3 },
        { boxShadow: `0 0 0 0 ${tokenColor('--mastery-green', 0)}` },
      ],
      { duration: 1100, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
    return () => window.clearTimeout(frame);
  }, [finished, reducedMotion]);

  // The panel coming in slides a little from the side of its tab (from the right when the tab is to the right).
  const shownTab = useRef(activeTab);
  useLayoutEffect(() => {
    const from = shownTab.current;
    shownTab.current = activeTab;
    const panel = document.querySelector<HTMLElement>(`[data-exercise-panel="${activeTab}"]`);
    if (from === activeTab || reducedMotion || !panel) return;
    const order = desktop ? DESKTOP_TABS : MOBILE_TABS;
    const direction = Math.sign(order.indexOf(activeTab) - order.indexOf(from)) || 1;
    animate(panel, { opacity: [0, 1], x: [direction * 14, 0] }, { duration: 0.24, ease: EASE });
  }, [activeTab, desktop, reducedMotion]);

  // Ctrl/Cmd+Enter also works with the focus outside the editor (the editor handles its own).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.defaultPrevented) return;
      event.preventDefault();
      void run();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run]);

  function reset() {
    latest.current = exercise.starterCode;
    setCode(exercise.starterCode);
    setEditorKey((value) => value + 1);
    setResult(null);
    setCue('focado');
    setConfirmReset(false);
    saveNow();
  }

  const solvedNow = result !== null && reveal.done && allPassed(result);
  const hints = exercise.hints;
  // The run that first solved it here: from then on the path's "Continuar" is open (and takes the focus once).
  const [solvedRun, setSolvedRun] = useState<number | null>(null);
  if (solvedNow && solvedRun === null) setSolvedRun(runCount);
  const canContinue = solvedBefore || solvedRun !== null;

  const promptSection = (
    <section className="flex flex-col gap-4" aria-labelledby="exercise-title">
      <div className="flex flex-wrap gap-2">
        {concept && <ModuleBadge track={concept.track}>{concept.title}</ModuleBadge>}
        {(solvedBefore || solvedNow) && <Badge className="bg-mastery-green/12 text-mastery-green">Resolvido</Badge>}
      </div>
      <h1 id="exercise-title" className="text-[1.375rem] leading-[1.3] lg:text-[1.625rem]">
        {exercise.title}
      </h1>
      {exercise.retiredAt && (
        <p className="text-sm text-muted-foreground">Seu agente aposentou este exercício. Dá para praticar, mas ele não aparece mais nas listas.</p>
      )}
      <ExercisePrompt text={exercise.prompt} />
      {hints.length > 0 && (
        <Hints
          hints={hints}
          shown={hintsShown}
          onShowNext={() => {
            setHintsShown((value) => Math.min(value + 1, hints.length));
            setCue('dica');
            setHintCues((value) => value + 1);
          }}
        />
      )}
    </section>
  );

  // The mascot by the run bar, by priority: no connection (the tutor, or saving), a run playing, the last thing that
  // happened (the result, a hint or the tutor), else focused on the code.
  const offline = tutor.error === TUTOR_ERROR_TEXT.network || error !== null;
  const mascot: { state: MascotState; key: string } = offline
    ? { state: 'sem-rede', key: `erro-${tutor.error ?? error}` }
    : busy
      ? { state: 'pensando', key: `rodando-${runCount}` }
      : cue === 'result' && result
        ? { state: allPassed(result) ? 'acerto' : 'revisar', key: `resultado-${runCount}` }
        : cue === 'dica'
          ? { state: 'dica', key: `dica-${hintCues}` }
          : { state: 'focado', key: 'codigo' };
  const mascotImage = (size: number) => <LumeMascot state={mascot.state} eventKey={mascot.key} size={size} preload={['pensando', 'acerto', 'revisar']} />;

  const passed = result ? passedCount(result) : 0;
  const pillTransition = reducedMotion ? { duration: 0 } : ({ type: 'spring', stiffness: 420, damping: 34 } as const);
  const total = exercise.tests.length;

  const solvedCard = (
    <AnimatePresence>
      {solvedNow && (
        <motion.div
          ref={solvedCardRef}
          initial={{ opacity: 0, y: -16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
        >
          <Card tone="highlight" as="div">
            <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
              <Sparkles size={28} />
            </span>
            <h2 className="text-lg leading-[1.3]">Exercício resolvido!</h2>
            <p className="text-muted-foreground">
              {hasNextStep
                ? 'Todos os testes passaram. Toque em Continuar para o próximo passo.'
                : store.mode === 'cloud'
                  ? 'Todos os testes passaram. Seu agente vê o resultado e pode preparar o próximo passo.'
                  : 'Todos os testes passaram. Conte ao seu agente como foi, para ele preparar o próximo passo.'}
            </p>
            {/* On the path, its "Continuar" at the bottom is the way on. */}
            {!pathMode && (
              <Button asChild className="w-full sm:w-auto sm:self-start">
                <Link to={back.to} className="no-underline">
                  {back.label}
                </Link>
              </Button>
            )}
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // "Console": the celebration when everything passes, the output, then the tests (each failing one can ask the tutor).
  // A click or tap anywhere in it during the reveal skips to the end.
  const consolePanel = (
    <div className="flex flex-col gap-4 *:shrink-0" onPointerDown={reveal.revealing ? reveal.skip : undefined}>
      {solvedCard}
      {/* The output sits above the tests in a box of fixed height, so filling it never moves the rows that play. */}
      <ConsoleOutput result={result} visible={!!result && reveal.done} reducedMotion={reducedMotion} />
      <TestResults
        tests={exercise.tests}
        result={result}
        running={running}
        shown={reveal.shown}
        revealing={reveal.revealing}
        reducedMotion={reducedMotion}
        onAskTutor={askTutor}
      />
    </div>
  );

  const editorBox = (
    <div ref={editorFrame} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border focus-within:border-primary/60">
      <div className="flex flex-none items-center justify-between gap-3 border-b border-border bg-card px-4 py-2 text-sm">
        <span className="font-mono text-muted-foreground">seu-codigo.js</span>
        <span className="hidden text-muted-foreground md:inline">
          <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> roda os testes
        </span>
      </div>
      {/* "Recomeçar" fades the starting code in. */}
      <motion.div
        key={editorKey}
        className="flex min-h-0 flex-1 flex-col"
        initial={editorKey === 0 ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: EASE }}
      >
        <CodeEditor
          initialCode={code}
          onChange={onChange}
          onRun={() => void run()}
          label={`Código do exercício ${exercise.title}`}
          className="min-h-0 flex-1"
        />
      </motion.div>
    </div>
  );

  const errorNotice = error && <Notice tone="error">{error}</Notice>;
  const summary = (compact = false) => (
    <RunSummary result={result} shown={reveal.shown} busy={busy} total={total} onOpen={() => showTab('console')} compact={compact} />
  );
  const consoleLabel = (
    <>
      Console
      {result && reveal.done && (
        <motion.span
          key={runCount}
          initial={reducedMotion ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={reducedMotion ? { duration: 0.15 } : { scale: POP, opacity: { duration: 0.12 } }}
          className={cn(
            'rounded-full px-1.5 text-[0.6875rem] leading-5 font-bold tabular-nums',
            allPassed(result) ? 'bg-mastery-green/15 text-mastery-green' : 'bg-mastery-red/15 text-mastery-red',
          )}
        >
          <span className="sr-only">: </span>
          {passed}/{total}
          <span className="sr-only"> testes passando</span>
        </motion.span>
      )}
      {consoleUnread && activeTab !== 'console' && <UnreadDot label="resultado novo" />}
    </>
  );
  const tutorLabel = (
    <>
      Tutor
      {unread && <UnreadDot label="resposta nova" />}
    </>
  );
  // One accent pill per tab bar slides to the chosen tab.
  const tabTrigger = (pill: string, value: ExerciseTab, label: ReactNode, className?: string) => (
    <TabsTrigger value={value} className={cn('relative data-[state=active]:bg-transparent', className)}>
      {activeTab === value && (
        <motion.span layoutId={pill} className="absolute inset-0 rounded-sm bg-raised" transition={pillTransition} aria-hidden />
      )}
      <span className="relative inline-flex items-center justify-center gap-1.5">{label}</span>
    </TabsTrigger>
  );
  const runButton = (className?: string) => (
    <Button className={className} onClick={() => void run()} aria-busy={busy || undefined} icon={busy ? <RunSpinner /> : <Play size={18} aria-hidden />}>
      {/* Both labels take the same room, so the bar never shifts while a run plays. */}
      <span className="grid">
        <span className={cn('col-start-1 row-start-1 transition-opacity duration-150', busy && 'invisible opacity-0')}>Rodar testes</span>
        <span className={cn('col-start-1 row-start-1 transition-opacity duration-150', !busy && 'invisible opacity-0')}>Rodando…</span>
      </span>
    </Button>
  );

  const header = (
    <header className="flex flex-none items-center gap-2 border-b border-border bg-background px-2 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] lg:px-6">
      <Button asChild variant="ghost">
        <Link to={back.to} className="no-underline">
          <ChevronLeft size={20} aria-hidden />
          {back.short}
        </Link>
      </Button>
      <span className={cn('flex min-w-0 flex-1 items-center gap-2 text-sm font-bold', KIND_TINTS.exercise.ink)}>
        <KindIcon kind="exercise" size={16} variant="bare" />
        <span className="truncate">Exercício de código</span>
      </span>
    </header>
  );

  const tutorChat = (className?: string) => (
    <TutorChat
      chat={tutor}
      greeting={TUTOR_GREETING}
      chips={TUTOR_CHIPS}
      subtitle="Vê seu código e os testes"
      agentSees="Ele já vê o exercício."
      handoffText={handoffText}
      draft={draft}
      onDraftChange={setDraft}
      focusKey={focusKey}
      className={className}
    />
  );

  const dialogs = (
    <ConfirmDialog
      open={confirmReset}
      title="Recomeçar este exercício?"
      description="Seu código volta a ser o código inicial do exercício. O que você escreveu se perde."
      confirmLabel="Recomeçar"
      onConfirm={reset}
      onCancel={() => setConfirmReset(false)}
    />
  );

  const pathBar = (innerClassName?: string, columns = false) => (
    <PathBar
      current={`exercise:${exercise.id}`}
      canContinue={canContinue}
      skippable={!canContinue}
      attention={solvedBefore ? null : solvedRun}
      innerClassName={innerClassName}
      columns={columns}
    />
  );

  // Read out after each run; always in the DOM so the change is announced.
  const liveRegion = (
    <p className="sr-only" aria-live="polite">
      {announcement}
    </p>
  );

  if (desktop) {
    return (
      <div className="flex h-dvh flex-col">
        {liveRegion}
        {header}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Tabs value={activeTab} onValueChange={(value) => showTab(value as ExerciseTab)} className="min-h-0 gap-0 border-r border-border">
            <div className="px-6 pt-5 pb-4">
              <TabsList aria-label="Painel da esquerda">
                {tabTrigger('desktop-tab', 'enunciado', 'Enunciado')}
                {tabTrigger('desktop-tab', 'console', consoleLabel)}
                {tabTrigger('desktop-tab', 'tutor', tutorLabel)}
              </TabsList>
            </div>
            {/* All stay mounted: the prompt keeps its scroll and a reply keeps streaming in another tab. */}
            <TabsContent data-exercise-panel="enunciado" value="enunciado" forceMount className="relative min-h-0 flex-1 overflow-y-auto px-8 pt-2 pb-8 data-[state=inactive]:hidden">
              <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6">{promptSection}</div>
            </TabsContent>
            <TabsContent data-exercise-panel="console" value="console" forceMount className="min-h-0 flex-1 px-6 pb-6 data-[state=inactive]:hidden">
              <div className="relative h-full overflow-y-auto overscroll-contain [scrollbar-gutter:stable] rounded-2xl border border-border bg-card p-5">{consolePanel}</div>
            </TabsContent>
            <TabsContent data-exercise-panel="tutor" value="tutor" forceMount className="min-h-0 flex-1 px-6 pb-6 data-[state=inactive]:hidden">
              {tutorChat('overflow-hidden rounded-2xl border border-border bg-card')}
            </TabsContent>
          </Tabs>

          {/* The editor fills the column; the actions and the result stay pinned under it. */}
          <div className="flex min-h-0 flex-col gap-3 px-8 pt-5 pb-6">
            {editorBox}
            {errorNotice}
            <div className="flex flex-none items-center gap-2">
              <div className="mr-auto flex min-w-0 items-center gap-2">
                {mascotImage(56)}
                {summary()}
              </div>
              <Button
                variant="secondary"
                onClick={() => setConfirmReset(true)}
                disabled={running || code === exercise.starterCode}
                icon={<RotateCcw size={18} aria-hidden />}
              >
                Recomeçar
              </Button>
              {runButton('min-w-48')}
            </div>
          </div>
        </div>
        {pathMode && pathBar(undefined, true)}
        {dialogs}
      </div>
    );
  }

  // The path bar sits under the panels, never over the run bar or the tutor's composer; while the on-screen keyboard
  // is open it steps aside, so the editor and the composer keep the room.
  const keyboardOpen = viewport !== null && viewport.bottom > 120;
  const barShown = pathMode && !keyboardOpen;

  // Phones and tablets: the whole screen is the visible area (it shrinks with the on-screen keyboard, so the
  // tutor's composer stays above it), with one tab at a time under the header.
  return (
    <div
      className="fixed inset-x-0 top-0 flex h-dvh flex-col bg-background"
      style={viewport ? { top: viewport.top, height: viewport.height } : undefined}
    >
      {liveRegion}
      {header}
      <Tabs value={activeTab} onValueChange={(value) => showTab(value as ExerciseTab)} className="min-h-0 flex-1 gap-0">
        <div className="flex-none border-b border-border px-3 py-2">
          <TabsList aria-label="Exercício" className="mx-auto w-full max-w-[640px]">
            {tabTrigger('mobile-tab', 'enunciado', 'Enunciado', 'px-1 text-sm')}
            {tabTrigger('mobile-tab', 'codigo', 'Código', 'px-1 text-sm')}
            {tabTrigger('mobile-tab', 'console', consoleLabel, 'px-1 text-sm [&>span:last-child]:gap-1')}
            {tabTrigger('mobile-tab', 'tutor', tutorLabel, 'px-1 text-sm [&>span:last-child]:gap-1')}
          </TabsList>
        </div>
        <TabsContent data-exercise-panel="enunciado" value="enunciado" forceMount className={cn('relative min-h-0 flex-1 overflow-y-auto px-4 pt-5 data-[state=inactive]:hidden', barShown ? 'pb-8' : 'pb-[calc(2rem+env(safe-area-inset-bottom))]')}>
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6">{promptSection}</div>
        </TabsContent>
        <TabsContent data-exercise-panel="codigo" value="codigo" forceMount className={cn('min-h-0 flex-1 gap-3 px-3 pt-3 data-[state=inactive]:hidden', barShown ? 'pb-3' : 'pb-[calc(0.75rem+env(safe-area-inset-bottom))]')}>
          {editorBox}
          {errorNotice}
          {/* The run bar, pinned above the safe area. */}
          <div className="flex flex-none items-center gap-2">
            {runButton('px-4')}
            {mascotImage(40)}
            <div className="min-w-0 flex-1">{summary(true)}</div>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => setConfirmReset(true)}
              disabled={running || code === exercise.starterCode}
              aria-label="Recomeçar"
            >
              <RotateCcw size={18} />
            </Button>
          </div>
        </TabsContent>
        <TabsContent data-exercise-panel="console" value="console" forceMount className={cn('relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] px-4 pt-4 data-[state=inactive]:hidden', barShown ? 'pb-8' : 'pb-[calc(2rem+env(safe-area-inset-bottom))]')}>
          <div className="mx-auto w-full max-w-[640px]">{consolePanel}</div>
        </TabsContent>
        <TabsContent data-exercise-panel="tutor" value="tutor" forceMount className={cn('min-h-0 flex-1 data-[state=inactive]:hidden', !barShown && 'pb-[env(safe-area-inset-bottom)]')}>
          {tutorChat('mx-auto w-full max-w-[640px]')}
        </TabsContent>
      </Tabs>
      {/* Hidden (not unmounted) while typing, so it keeps the path it loaded. */}
      {pathMode && <div className={cn('flex-none', keyboardOpen && 'hidden')}>{pathBar('max-w-[640px]')}</div>}
      {dialogs}
    </div>
  );
}

/** Hints come one at a time, from the lightest to the most direct. */
function Hints({ hints, shown, onShowNext }: { hints: readonly string[]; shown: number; onShowNext: () => void }) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby="exercise-hints">
      <h2 id="exercise-hints" className="sr-only">
        Dicas
      </h2>
      {/* A new hint opens its room and fades in (the gap is inside the item, so it opens too). */}
      <ol className="flex flex-col">
        {hints.slice(0, shown).map((hint, index) => (
          <motion.li
            key={index}
            className="overflow-hidden not-first:pt-2"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            transition={{ height: { duration: 0.26, ease: EASE }, opacity: { duration: 0.2, delay: 0.06 } }}
          >
            <div className="flex gap-3 rounded-lg border border-border bg-card px-4 py-3">
              <Lightbulb size={18} className="mt-0.5 flex-none text-primary" aria-hidden />
              <span>
                <span className="sr-only">Dica {index + 1}: </span>
                {hint}
              </span>
            </div>
          </motion.li>
        ))}
      </ol>
      {shown < hints.length && (
        <Button variant="ghost" className="-ml-3 self-start" onClick={onShowNext} icon={<Lightbulb size={18} aria-hidden />}>
          {shown === 0 ? 'Dica' : 'Outra dica'} ({shown + 1} de {hints.length})
        </Button>
      )}
    </section>
  );
}

/** A small accent dot: something new in a tab the learner is not looking at. */
function UnreadDot({ label }: { label: string }) {
  return (
    <>
      <motion.span
        className="size-2 flex-none rounded-full bg-primary shadow-glow-dot"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ scale: POP, opacity: { duration: 0.12 } }}
        aria-hidden
      />
      <span className="sr-only"> ({label})</span>
    </>
  );
}

/** The run button's spinner while a run plays (the button stays pressable: a press skips to the end and runs again). */
function RunSpinner() {
  return <span className="size-[18px] animate-[spin_700ms_linear_infinite] rounded-full border-2 border-current border-r-transparent" aria-hidden />;
}

interface RunSummaryProps {
  result: RunResult | null;
  /** How many tests show their result so far (the dots fill along with the Console). */
  shown: number;
  busy: boolean;
  total: number;
  onOpen: () => void;
  compact?: boolean;
}

/**
 * The last run in one line under the editor: a dot per test and "3 de 4 testes passando" ("Todos os testes
 * passaram", "Ainda não rodou"). The dots fill as the run plays; the line settles at the end. It opens the Console.
 */
function RunSummary({ result, shown, busy, total, onOpen, compact = false }: RunSummaryProps) {
  const green = !busy && result !== null && allPassed(result);
  const full = busy
    ? 'Rodando…'
    : !result
      ? 'Ainda não rodou'
      : green
        ? 'Todos os testes passaram'
        : result.status === 'done'
          ? `${passedCount(result)} de ${total} ${total === 1 ? 'teste passando' : 'testes passando'}`
          : runHeadline(result);
  // The phone's run bar is narrow: the same news in fewer words (the full sentence stays the button's name).
  const text = !compact || busy
    ? full
    : !result
      ? 'Não rodou'
      : green
        ? 'Tudo passou'
        : result.status === 'done'
          ? `${passedCount(result)}/${total} passando`
          : full;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${full}. Abrir o console`}
      className={cn(
        'relative flex min-h-11 w-full min-w-0 items-center rounded-lg text-sm font-bold transition-[background-color,color] duration-200 ease-lume hover:bg-card',
        compact ? 'gap-1.5 px-1' : 'gap-2 px-2',
        green ? 'text-success' : 'text-muted-foreground',
      )}
    >
      {total <= 12 ? (
        <span className={cn('flex flex-none items-center', compact ? 'gap-0.5' : 'gap-1')} aria-hidden>
          {Array.from({ length: total }, (_, index) => {
            const test = index < shown ? result?.tests[index] : undefined;
            const state = !test ? 'pending' : test.passed ? 'pass' : 'fail';
            return (
              <motion.span
                key={`${index}-${state}`}
                className={cn('size-2 rounded-full', state === 'pending' ? 'bg-mastery-grey' : state === 'pass' ? 'bg-mastery-green' : 'bg-mastery-red')}
                initial={state === 'pending' ? false : { scale: 0.3 }}
                animate={{ scale: 1 }}
                transition={POP}
              />
            );
          })}
        </span>
      ) : (
        <span className="h-1 w-12 flex-none overflow-hidden rounded-full bg-mastery-grey" aria-hidden>
          <motion.span
            className="block h-full origin-left bg-mastery-green"
            initial={false}
            animate={{ scaleX: result && total > 0 ? revealPassed(result, shown) / total : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          />
        </span>
      )}
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={text}
          className="truncate"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.2, ease: EASE }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-foreground">{children}</kbd>;
}
