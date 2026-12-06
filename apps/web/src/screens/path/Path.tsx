import { buildPath, currentStepIndex, pathProgress, stepHref } from '@lume/core';
import { ChevronRight, NotebookPen } from 'lucide-react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CopyButton } from '../../components/CopyButton';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { PathSteps, UpcomingSteps } from '../../components/PathSteps';
import { Screen } from '../../components/Screen';
import { LoadError, TabSkeleton } from '../../components/Status';
import { useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/studyDataContext';
import { useLoad } from '../../data/useLoad';
import { useFirstCelebration } from '../../lib/celebrated';
import { EASE_LUME } from '../../lib/motion';
import { PATH_START_REQUEST, PATH_STATE, pathMoreRequest, upcomingConcepts } from '../../lib/path';
import { nextStudyConcept } from '../../lib/today';

/** Like Hoje, the steps rise in one after another only the first time the screen opens in a session. */
let enteredThisSession = false;

/** Rows past this one enter together, so a long path never makes the learner wait. */
const STAGGER_LIMIT = 10;

type Enter = Pick<HTMLMotionProps<'div'>, 'initial' | 'animate' | 'transition'>;

const TITLE = 'Seu caminho';
const SUBTITLE = 'As bases e os exercícios que o seu agente preparou, na ordem.';

/** `/caminho`: every lesson and exercise the agent prepared, concept by concept, with the step to continue from. */
export function Path() {
  const data = useStudyData();
  const [searchParams] = useSearchParams();
  const [stagger] = useState(() => !enteredThisSession);
  useEffect(() => {
    enteredThisSession = true;
    window.scrollTo(0, 0);
  }, []);
  if (data.status === 'loading') return <TabSkeleton />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { lessons, exercises, concepts } = data.data;
  const steps = buildPath({ lessons, exercises, concepts });
  const byId = new Map(concepts.map((concept) => [concept.id, concept]));
  const next = nextStudyConcept(data.data);
  const upcoming = upcomingConcepts(data.data, new Set(steps.map((step) => step.conceptId)));
  const hasTracks = (data.data.profile.studyTracks ?? []).length > 0;

  let step = 0;
  const enter = (): Enter => {
    const index = Math.min(step++, STAGGER_LIMIT);
    return {
      initial: stagger ? { opacity: 0, y: 10 } : false,
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.3, ease: EASE_LUME, delay: index * 0.06 },
    };
  };

  if (steps.length === 0) {
    return (
      <Screen title={TITLE} subtitle={SUBTITLE} aside={<NotesLink />}>
        <motion.div {...enter()}>
          <Card tone="highlight">
            <LumeMascot state="curioso" size={80} />
            <h2 className="text-lg leading-[1.3]">Nada aqui ainda</h2>
            <p className="text-muted-foreground">Seu caminho começa quando o seu agente preparar a primeira base.</p>
            <AgentRequest text={PATH_START_REQUEST} />
          </Card>
        </motion.div>
        <motion.div {...enter()}>
          <UpcomingSteps upcoming={upcoming} hasTracks={hasTracks} />
        </motion.div>
      </Screen>
    );
  }

  const current = currentStepIndex(steps);
  const { done, total } = pathProgress(steps);
  const atEnd = current === -1 || searchParams.has('fim');

  return (
    <Screen title={TITLE} subtitle={SUBTITLE} aside={<NotesLink />}>
      {atEnd && (
        <motion.div {...enter()}>
          <PathEnd endKey={`caminho-fim-${steps.length}-${stepHref(steps.at(-1)!)}`} request={pathMoreRequest(next)} />
        </motion.div>
      )}
      <motion.div {...enter()}>
        <Card tone={atEnd ? 'raised' : 'default'}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base leading-[1.5] font-bold">Progresso</h2>
            <span className="text-sm font-bold text-muted-foreground tabular-nums">
              {done} de {total} {total === 1 ? 'passo feito' : 'passos feitos'}
            </span>
          </div>
          <Progress value={done} max={total} aria-label="Progresso do caminho" />
          {current !== -1 && (
            <Button asChild className="w-full sm:w-auto sm:self-start" variant={atEnd ? 'secondary' : 'default'}>
              <Link to={stepHref(steps[current]!)} state={PATH_STATE} className="no-underline">
                Continuar de onde parei
              </Link>
            </Button>
          )}
        </Card>
      </motion.div>

      {/* At the end the end card is the highlighted one, so no step is. */}
      <PathSteps steps={steps} concepts={byId} current={atEnd ? -1 : current} enter={enter} />
      <motion.div {...enter()}>
        <UpcomingSteps upcoming={upcoming} hasTracks={hasTracks} />
      </motion.div>
    </Screen>
  );
}

/** "Anotações" beside the title: a quiet link to the passages kept from the bases, with their count. */
function NotesLink() {
  const store = useStore();
  const notes = useLoad(useCallback(() => store.listNotes(), [store]));
  const count = notes.status === 'ready' ? notes.data.length : 0;
  return (
    <Button asChild variant="ghost" className="-mr-3 flex-none text-sm">
      <Link to="/anotacoes" className="no-underline" aria-label={count > 0 ? `Anotações: ${count}` : 'Anotações'}>
        <NotebookPen size={18} aria-hidden />
        Anotações
        {count > 0 && (
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-extrabold tabular-nums" aria-hidden>
            {count}
          </span>
        )}
      </Link>
    </Button>
  );
}

/** The end of what is ready: a light celebration (once per path end) and the request for the next steps. */
function PathEnd({ endKey, request }: { endKey: string; request: string }) {
  const first = useFirstCelebration(endKey);
  return (
    <Card tone="highlight">
      <div className="flex items-center gap-4">
        <LumeMascot state="conquista" size={80} eventKey={endKey} motion={first ? 'auto' : 'off'} />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg leading-[1.3]">Você chegou ao fim do que está pronto.</h2>
          <p className="text-muted-foreground">Peça ao seu agente os próximos passos.</p>
        </div>
      </div>
      <AgentRequest text={request} />
    </Card>
  );
}

/** A request to send the agent, ready to copy. */
function AgentRequest({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-dashed border-input/60 bg-background p-3">
      <p className="text-sm">
        <span className="sr-only">Pedido para o agente: </span>“{text}”
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <CopyButton text={text} label="Copiar pedido" />
        <Link to="/agente" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold no-underline hover:underline">
          Como pedir ao agente
          <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
