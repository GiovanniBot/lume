import { agentAskText, agentHandoffText, allPassed, buildTutorContext, passedCount, type Concept, type Exercise as ExerciseData, type RunResult } from '@lume/core';
import { ChevronDown, ChevronLeft, Lightbulb, MessageCircle, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Disclosure } from '../../components/Disclosure';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { LoadError, Loading, Notice } from '../../components/Status';
import { UserFacingError } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { celebrate } from './celebrate';
import { CodeEditor } from './CodeEditor';
import { ExercisePrompt } from './ExercisePrompt';
import { runAnnouncement } from './exerciseText';
import { browserRunnerHost, ExerciseRunner } from './runner';
import { ConsoleOutput, TestResults } from './TestResults';
import { TutorChat } from './TutorChat';
import { useTutorChat, type TutorProfile } from './useTutorChat';

/** How long typing must pause before the code is saved. */
const AUTOSAVE_MS = 800;

export function Exercise() {
  const { id = '' } = useParams();
  const store = useStore();
  const load = useCallback(async () => {
    const [exercise, concepts] = await Promise.all([store.getExercise(id), store.listConcepts()]);
    return { exercise, concept: exercise ? concepts.find((concept) => concept.id === exercise.conceptId) : undefined };
  }, [store, id]);
  const data = useLoad(load);

  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  if (!data.data.exercise) return <NotFound />;
  return <ExerciseWorkspace key={data.data.exercise.id} exercise={data.data.exercise} concept={data.data.concept} />;
}

/** Where "back" goes: the concept's sheet on its track map, or Hoje. */
function conceptPath(concept: Concept | undefined): string {
  return concept ? `/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}` : '/hoje';
}

function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center gap-4 px-4 py-8 md:max-w-[640px]">
      <Card>
        <h1 className="text-lg leading-[1.3]">Exercício não encontrado</h1>
        <p className="text-muted-foreground">Ele pode ter sido removido. Os exercícios que você tem aparecem em Hoje e no conceito, no Mapa.</p>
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
  const [announcement, setAnnouncement] = useState('');
  const [hintsShown, setHintsShown] = useState(0);
  const [solvedBefore] = useState(exercise.passedAt !== null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [promptOpen, setPromptOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const backTo = conceptPath(concept);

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
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(saveNow, AUTOSAVE_MS);
    },
    [saveNow],
  );

  // The tutor gets the exercise as it is at each message: the code in the editor, the hints opened, the last run.
  const buildContext = useCallback(
    (profile: TutorProfile | null) => buildTutorContext({ exercise, hintsShown, code: latest.current, result, profile }),
    [exercise, hintsShown, result],
  );
  const tutor = useTutorChat(exercise.id, buildContext);
  // A connected agent (cloud) reads the exercise and the saved code itself; in local mode it sees nothing, so the
  // text carries the exercise, the code and the last run.
  const agentSeesExercise = store.mode === 'cloud';
  const handoffText = useCallback(
    () => (agentSeesExercise ? agentAskText(exercise.title) : agentHandoffText(buildContext(tutor.profile))),
    [agentSeesExercise, exercise.title, buildContext, tutor.profile],
  );

  const run = useCallback(async () => {
    const current = runner.current;
    if (!current || current.running) return;
    setRunning(true);
    setAnnouncement('');
    const source = latest.current;
    const outcome = await current.run(source, exercise.tests);
    if (runner.current !== current) return;
    setRunning(false);
    setResult(outcome);
    setAnnouncement(runAnnouncement(outcome));
    if (allPassed(outcome)) void celebrate();
    // The run is saved with the code it ran, so the agent sees what was tried.
    window.clearTimeout(saveTimer.current);
    saved.current = source;
    store
      .recordExerciseRun({ exerciseId: exercise.id, code: source, passed: passedCount(outcome), total: exercise.tests.length })
      .then(
        () => setError(null),
        (cause: unknown) => setError(cause instanceof UserFacingError ? cause.message : 'Não conseguimos salvar o resultado desta vez.'),
      );
  }, [exercise, store]);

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
    setConfirmReset(false);
    saveNow();
  }

  const solvedNow = result !== null && allPassed(result);
  const hints = exercise.hints;

  const promptSection = (
    <section className="flex flex-col gap-4" aria-labelledby="exercise-title">
      <div className="flex flex-wrap gap-2">
        {concept && <Badge variant="outline">{concept.title}</Badge>}
        {(solvedBefore || solvedNow) && <Badge className="bg-mastery-green/12 text-mastery-green">Resolvido</Badge>}
      </div>
      <h1 id="exercise-title" className="text-[1.375rem] leading-[1.3] lg:text-[1.625rem]">
        {exercise.title}
      </h1>
      {exercise.retiredAt && (
        <p className="text-sm text-muted-foreground">Seu agente aposentou este exercício. Dá para praticar, mas ele não aparece mais nas listas.</p>
      )}
      {desktop ? (
        <ExercisePrompt text={exercise.prompt} />
      ) : (
        <>
          <button
            type="button"
            aria-expanded={promptOpen}
            aria-controls="exercise-prompt"
            onClick={() => setPromptOpen((value) => !value)}
            className="-mt-2 inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-primary"
          >
            {promptOpen ? 'Esconder o enunciado' : 'Mostrar o enunciado'}
            <ChevronDown size={18} className={cn('transition-transform duration-200 ease-lume', promptOpen && 'rotate-180')} aria-hidden />
          </button>
          <div id="exercise-prompt" hidden={!promptOpen}>
            <ExercisePrompt text={exercise.prompt} />
          </div>
        </>
      )}
      {hints.length > 0 && (
        <Hints hints={hints} shown={hintsShown} onShowNext={() => setHintsShown((value) => Math.min(value + 1, hints.length))} />
      )}
      {/* Phones and tablets open the same chat from "Pedir ajuda" in the header. */}
      {desktop && (
        <Disclosure title="Ajuda do tutor" description="Converse sobre o exercício sem sair daqui." className="mt-2">
          <TutorChat chat={tutor} handoffText={handoffText} agentSeesExercise={agentSeesExercise} />
        </Disclosure>
      )}
    </section>
  );

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-0">
      {/* Read out after each run; always in the DOM so the change is announced. */}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <header className="sticky top-0 z-5 flex items-center gap-2 border-b border-border bg-background px-2 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] lg:static lg:px-6">
        <Button asChild variant="ghost">
          <Link to={backTo} className="no-underline">
            <ChevronLeft size={20} aria-hidden />
            {concept ? 'Conceito' : 'Hoje'}
          </Link>
        </Button>
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-muted-foreground">Exercício de código</span>
        {!desktop && (
          <Button variant="ghost" onClick={() => setHelpOpen(true)} icon={<MessageCircle size={18} aria-hidden />}>
            Pedir ajuda
          </Button>
        )}
      </header>

      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-8 lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-0 lg:p-0">
        <div className="lg:overflow-y-auto lg:border-r lg:border-border lg:px-8 lg:py-8">
          <div className="mx-auto flex max-w-[640px] flex-col gap-6">{promptSection}</div>
        </div>

        <div className="flex flex-col gap-4 *:shrink-0 lg:min-h-0 lg:overflow-y-auto lg:px-8 lg:py-8">
          <div className="flex flex-col overflow-hidden rounded-xl border border-border focus-within:border-primary/60">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-2 text-sm">
              <span className="font-mono text-muted-foreground">seu-codigo.js</span>
              <span className="hidden text-muted-foreground md:inline">
                <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> roda os testes
              </span>
            </div>
            <CodeEditor
              key={editorKey}
              initialCode={code}
              onChange={onChange}
              onRun={() => void run()}
              label={`Código do exercício ${exercise.title}`}
              className="h-[45dvh] min-h-[260px] lg:h-[52dvh]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button className="flex-1 sm:flex-none sm:min-w-48" onClick={() => void run()} loading={running} icon={<Play size={18} aria-hidden />}>
              {running ? 'Rodando…' : 'Rodar testes'}
            </Button>
            <Button variant="secondary" onClick={() => setConfirmReset(true)} disabled={running || code === exercise.starterCode}
              icon={<RotateCcw size={18} aria-hidden />}
            >
              Recomeçar
            </Button>
          </div>
          {error && <Notice tone="error">{error}</Notice>}

          <AnimatePresence>
            {solvedNow && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
                <Card tone="glow" as="div">
                  <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
                    <Sparkles size={28} />
                  </span>
                  <h2 className="text-lg leading-[1.3]">Exercício resolvido!</h2>
                  <p className="text-muted-foreground">
                    {store.mode === 'cloud'
                      ? 'Todos os testes passaram. Seu agente vê o resultado e pode preparar o próximo passo.'
                      : 'Todos os testes passaram. Conte ao seu agente como foi, para ele preparar o próximo passo.'}
                  </p>
                  <Button asChild className="w-full sm:w-auto sm:self-start">
                    <Link to={backTo} className="no-underline">
                      {concept ? 'Voltar ao conceito' : 'Voltar para Hoje'}
                    </Link>
                  </Button>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          <TestResults tests={exercise.tests} result={result} running={running} />
          {result && <ConsoleOutput result={result} />}
        </div>
      </div>

      {!desktop && (
        <Drawer open={helpOpen} onOpenChange={setHelpOpen}>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Ajuda do tutor</DrawerTitle>
              <DrawerClose asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-2 -mr-3 size-11 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground"
                  aria-label="Fechar"
                >
                  <X size={20} />
                </Button>
              </DrawerClose>
            </DrawerHeader>
            <DrawerDescription className="sr-only">Converse com o tutor sobre este exercício.</DrawerDescription>
            <div className="overflow-y-auto overscroll-contain">
              <TutorChat chat={tutor} handoffText={handoffText} agentSeesExercise={agentSeesExercise} listClassName="max-h-[42dvh]" />
            </div>
          </DrawerContent>
        </Drawer>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Recomeçar este exercício?"
        description="Seu código volta a ser o código inicial do exercício. O que você escreveu se perde."
        confirmLabel="Recomeçar"
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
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
      <ol className="flex flex-col gap-2">
        {hints.slice(0, shown).map((hint, index) => (
          <motion.li
            key={index}
            className="flex gap-3 rounded-lg border border-border bg-card px-4 py-3"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Lightbulb size={18} className="mt-0.5 flex-none text-primary" aria-hidden />
            <span>
              <span className="sr-only">Dica {index + 1}: </span>
              {hint}
            </span>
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

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-foreground">{children}</kbd>;
}
