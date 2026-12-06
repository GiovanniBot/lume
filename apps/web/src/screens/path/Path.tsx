import { buildPath, currentStepIndex, exerciseStatus, pathProgress, stepHref, TRACK_META, type Concept, type PathStep } from '@lume/core';
import { BookOpen, Check, ChevronRight, CodeXml } from 'lucide-react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { CopyButton } from '../../components/CopyButton';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { Screen } from '../../components/Screen';
import { LoadError, TabSkeleton } from '../../components/Status';
import { useStudyData } from '../../data/studyDataContext';
import { useFirstCelebration } from '../../lib/celebrated';
import { EASE_LUME } from '../../lib/motion';
import { groupPath, PATH_START_REQUEST, PATH_STATE, pathMoreRequest, stepKindLabel, stepPosition, stepTitle, type PathGroup } from '../../lib/path';
import { nextStudyConcept } from '../../lib/today';
import { EXERCISE_STATUS_LABELS } from '../exercise/exerciseText';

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
      <Screen title={TITLE} subtitle={SUBTITLE}>
        <motion.div {...enter()}>
          <Card tone="highlight">
            <LumeMascot state="curioso" size={80} />
            <h2 className="text-lg leading-[1.3]">Nada aqui ainda</h2>
            <p className="text-muted-foreground">Seu caminho começa quando o seu agente preparar a primeira base.</p>
            <AgentRequest text={PATH_START_REQUEST} />
          </Card>
        </motion.div>
      </Screen>
    );
  }

  const current = currentStepIndex(steps);
  const { done, total } = pathProgress(steps);
  const atEnd = current === -1 || searchParams.has('fim');

  return (
    <Screen title={TITLE} subtitle={SUBTITLE}>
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

      <div className="flex flex-col gap-6">
        {groupPath(steps).map((group) => (
          // At the end the end card is the highlighted one, so no step is.
          <PathGroupSection key={group.conceptId} group={group} concept={byId.get(group.conceptId)} current={atEnd ? -1 : current} total={total} enter={enter} />
        ))}
      </div>
    </Screen>
  );
}

/** One concept of the path: its title and track, then its steps. A concept done steps back (muted), still reachable. */
function PathGroupSection({
  group,
  concept,
  current,
  total,
  enter,
}: {
  group: PathGroup;
  concept: Concept | undefined;
  current: number;
  total: number;
  enter: () => Enter;
}) {
  const headingId = `caminho-${group.conceptId}`;
  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <motion.h2 id={headingId} className="flex flex-wrap items-baseline gap-x-3 text-base leading-[1.5] font-bold" {...enter()}>
        <span className={cn(group.done && 'text-muted-foreground')}>{concept?.title ?? 'Conceito'}</span>
        {concept && <span className="text-sm font-semibold text-muted-foreground">{TRACK_META[concept.track].title}</span>}
        {group.done && (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
            <Check size={16} aria-hidden />
            Feito
          </span>
        )}
      </motion.h2>
      <ol className="flex flex-col gap-2">
        {group.steps.map(({ step, index, key, href }) => (
          <motion.li key={key} {...enter()}>
            {index === current ? (
              <CurrentStep step={step} href={href} position={stepPosition(index, total)} />
            ) : (
              <StepRow step={step} href={href} position={stepPosition(index, total)} quiet={group.done} />
            )}
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

function StepIcon({ step, quiet = false }: { step: PathStep; quiet?: boolean }) {
  const Icon = step.kind === 'lesson' ? BookOpen : CodeXml;
  return (
    <span className={cn('grid size-8 flex-none place-items-center rounded-lg', quiet ? 'bg-raised text-muted-foreground' : 'bg-accent text-primary')} aria-hidden>
      <Icon size={16} />
    </span>
  );
}

/** The state of a step as a pill: a lesson is "Nova", "Reforço" or "Lida"; an exercise uses the Código tab's words. */
function StepState({ step }: { step: PathStep }) {
  if (step.kind === 'lesson') {
    if (step.done) return <Badge variant="success">Lida</Badge>;
    return step.lesson.reason === 'reinforcement' ? <Badge>Reforço</Badge> : <Badge variant="outline">Nova</Badge>;
  }
  const status = exerciseStatus(step.exercise);
  return (
    <Badge variant={status === 'solved' ? 'success' : status === 'new' ? 'outline' : 'default'}>{EXERCISE_STATUS_LABELS[status]}</Badge>
  );
}

/** A step as a link row (like `ExerciseRow`): kind icon, title, "Base · passo 3 de 8", its state. */
function StepRow({ step, href, position, quiet }: { step: PathStep; href: string; position: string; quiet: boolean }) {
  return (
    <Link to={href} state={PATH_STATE} className="group block rounded-lg text-foreground no-underline">
      <span className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float">
        <StepIcon step={step} quiet={quiet} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn('line-clamp-2 leading-snug font-semibold', quiet && 'text-muted-foreground')}>{stepTitle(step)}</span>
          <span className="truncate text-sm text-muted-foreground">
            {stepKindLabel(step)} · {position}
          </span>
        </span>
        <span className="flex-none">
          <StepState step={step} />
        </span>
        <ChevronRight size={18} className="flex-none text-muted-foreground" aria-hidden />
      </span>
    </Link>
  );
}

/** The step to continue from: the screen's one highlighted card. */
function CurrentStep({ step, href, position }: { step: PathStep; href: string; position: string }) {
  return (
    <Card tone="highlight" as="div">
      <div className="flex items-start gap-3">
        <StepIcon step={step} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="leading-snug">
            <span className="block text-xs font-extrabold tracking-[0.08em] text-primary uppercase">Você está aqui</span>
            {stepTitle(step)}
          </h3>
          <span className="text-sm text-muted-foreground">
            {stepKindLabel(step)} · {position}
          </span>
        </div>
        <span className="flex-none">
          <StepState step={step} />
        </span>
      </div>
      <Button asChild variant="secondary" className="w-full sm:w-auto sm:self-start">
        <Link to={href} state={PATH_STATE} className="no-underline">
          Continuar daqui
        </Link>
      </Button>
    </Card>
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
