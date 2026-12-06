import { exerciseStatus, TRACK_META, type Concept, type PathStep } from '@lume/core';
import { chapterTitle } from '@lume/core/catalog';
import { BookOpen, Check, ChevronDown, ChevronRight, CodeXml, MessageSquarePlus } from 'lucide-react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { exerciseRequest, groupContents, groupPath, PATH_STATE, prepareBatchRequest, prepareStepRequest, stepKindLabel, stepPosition, stepTitle, type PathGroup } from '../lib/path';
import { CopyButton } from './CopyButton';
import { EXERCISE_STATUS_LABELS } from '../screens/exercise/exerciseText';

/** How a row enters (the `/caminho` screen staggers them on its first visit; the path panel doesn't animate). */
export type PathStepsEnter = Pick<HTMLMotionProps<'li'>, 'initial' | 'animate' | 'transition'>;

const STILL = (): PathStepsEnter => ({});

interface PathStepsProps {
  steps: readonly PathStep[];
  concepts: ReadonlyMap<string, Concept>;
  /** The step to continue from, highlighted ("Você está aqui"); -1 for none. */
  current: number;
  enter?: () => PathStepsEnter;
  /** Runs when a step is opened (the path panel closes itself). */
  onNavigate?: () => void;
  /** Keeps heading ids unique when the list shows twice (the page and the panel). */
  idPrefix?: string;
}

/**
 * The steps of the path, concept by concept: a heading per concept (its track, "Feito" when all is done), then a link
 * row per step, the current one as the highlighted card. Shared by `/caminho` and the path bar's panel. Every link
 * opens the step in path mode; the current step's item carries `data-current`.
 */
export function PathSteps({ steps, concepts, current, enter = STILL, onNavigate, idPrefix = 'caminho' }: PathStepsProps) {
  return (
    <div className="flex flex-col gap-6">
      {groupPath(steps).map((group) => (
        <PathGroupSection
          key={group.conceptId}
          group={group}
          concept={concepts.get(group.conceptId)}
          current={current}
          total={steps.length}
          enter={enter}
          onNavigate={onNavigate}
          idPrefix={idPrefix}
        />
      ))}
    </div>
  );
}

/** One concept of the path: its title and track, then its steps. A concept done steps back (muted), still reachable. */
function PathGroupSection({
  group,
  concept,
  current,
  total,
  enter,
  onNavigate,
  idPrefix,
}: {
  group: PathGroup;
  concept: Concept | undefined;
  current: number;
  total: number;
  enter: () => PathStepsEnter;
  onNavigate?: () => void;
  idPrefix: string;
}) {
  const headingId = `${idPrefix}-${group.conceptId}`;
  const contents = groupContents(group);
  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <motion.h2 id={headingId} className="flex flex-wrap items-baseline gap-x-3 text-base leading-[1.5] font-bold" {...enter()}>
        <span className={cn(group.done && 'text-muted-foreground')}>{concept?.title ?? 'Conceito'}</span>
        {concept && <span className="text-sm font-semibold text-muted-foreground">{TRACK_META[concept.track].title}</span>}
        <span className="text-sm font-semibold text-muted-foreground">{contents.label}</span>
        {contents.missing && (
          <Badge variant="outline" className="self-center border-mastery-yellow/50 text-foreground normal-case">
            {contents.missing === 'exercise' ? 'Sem exercício ainda' : 'Sem base ainda'}
          </Badge>
        )}
        {group.done && (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
            <Check size={16} aria-hidden />
            Feito
          </span>
        )}
      </motion.h2>
      <ol className="flex flex-col gap-2">
        {group.steps.map(({ step, index, key, href }) => (
          <motion.li key={key} {...enter()} data-current={index === current || undefined}>
            {index === current ? (
              <CurrentStep step={step} href={href} position={stepPosition(index, total)} onNavigate={onNavigate} />
            ) : (
              <StepRow step={step} href={href} position={stepPosition(index, total)} quiet={group.done} onNavigate={onNavigate} />
            )}
          </motion.li>
        ))}
        {contents.missing === 'exercise' && (
          <motion.li {...enter()}>
            <RequestDisclosure
              label="Peça um exercício deste conceito ao seu agente"
              icon={<MessageSquarePlus size={16} aria-hidden />}
              request={exerciseRequest(concept?.title ?? 'este conceito')}
            />
          </motion.li>
        )}
      </ol>
    </section>
  );
}

/** A request for the agent, ready to copy: the quoted text in a dashed sunken box and "Copiar pedido". */
function RequestBox({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-dashed border-input/60 bg-background p-3">
      <p className="text-sm">
        <span className="sr-only">Pedido para o agente: </span>“{text}”
      </p>
      <CopyButton text={text} label="Copiar pedido" />
    </div>
  );
}

/** A quiet row that opens in place to a request for the agent. */
function RequestDisclosure({ label, icon, request }: { label: string; icon: ReactNode; request: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-left text-sm font-semibold text-muted-foreground transition-colors duration-200 ease-lume hover:border-input hover:text-foreground"
      >
        {icon}
        <span className="flex-1">{label}</span>
        <ChevronDown size={16} className={cn('flex-none transition-transform duration-200 ease-lume', open && 'rotate-180')} aria-hidden />
      </button>
      <div id={panelId} hidden={!open}>
        {open && <RequestBox text={request} />}
      </div>
    </div>
  );
}

interface UpcomingStepsProps {
  /** The next concepts not on the path yet (`upcomingConcepts`); `null` while loading. */
  upcoming: readonly Concept[] | null;
  /** Whether the learner chose tracks (without, there is nothing to show but the way to choose). */
  hasTracks: boolean;
  idPrefix?: string;
}

/**
 * "A seguir": the concepts that come next in the chosen tracks and are not prepared yet, muted (they are not links).
 * A row opens in place (one at a time) to say so and to give the request for that concept; "Copiar pedido" above
 * asks for all of them.
 */
export function UpcomingSteps({ upcoming, hasTracks, idPrefix = 'caminho' }: UpcomingStepsProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const headingId = `${idPrefix}-a-seguir`;
  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-base leading-[1.5] font-bold">
          A seguir
        </h2>
        {upcoming && upcoming.length > 0 && <CopyButton text={prepareBatchRequest(upcoming.map((concept) => concept.title))} label="Copiar pedido" />}
      </div>
      {upcoming === null ? (
        <div className="flex flex-col gap-2" role="status">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
          <span className="sr-only">Carregando o que vem a seguir…</span>
        </div>
      ) : !hasTracks ? (
        <p className="text-sm text-muted-foreground">
          Escolha as trilhas que quer estudar para ver o que vem a seguir.{' '}
          <Link to="/mapa" className="font-bold">
            Escolher trilhas
          </Link>
        </p>
      ) : upcoming.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada mais nas suas trilhas por agora.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {upcoming.map((concept) => {
            const open = openId === concept.id;
            const panelId = `${idPrefix}-a-seguir-${concept.id}`;
            return (
              <li key={concept.id} className="flex flex-col gap-2">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenId(open ? null : concept.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-dashed border-border bg-background/60 px-3 py-2 text-left transition-colors duration-200 ease-lume hover:border-input"
                >
                  <span className="grid size-8 flex-none place-items-center rounded-lg bg-raised text-muted-foreground" aria-hidden>
                    <BookOpen size={16} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="line-clamp-2 leading-snug font-semibold text-muted-foreground">{concept.title}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {TRACK_META[concept.track].title} · {chapterTitle(concept.track, concept.chapter)}
                    </span>
                  </span>
                  <Badge variant="outline" className="flex-none max-sm:hidden">
                    Ainda não preparado
                  </Badge>
                  <ChevronDown size={18} className={cn('flex-none text-muted-foreground transition-transform duration-200 ease-lume', open && 'rotate-180')} aria-hidden />
                </button>
                <div id={panelId} hidden={!open} className="flex flex-col gap-2 pl-11">
                  {open && (
                    <>
                      <p className="text-sm sm:hidden">
                        <Badge variant="outline">Ainda não preparado</Badge>
                      </p>
                      <p className="text-sm">Seu agente ainda não preparou este passo.</p>
                      <RequestBox text={prepareStepRequest(concept.title)} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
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
function StepRow({ step, href, position, quiet, onNavigate }: { step: PathStep; href: string; position: string; quiet: boolean; onNavigate?: () => void }) {
  return (
    <Link to={href} state={PATH_STATE} onClick={onNavigate} className="group block rounded-lg text-foreground no-underline">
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
function CurrentStep({ step, href, position, onNavigate }: { step: PathStep; href: string; position: string; onNavigate?: () => void }) {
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
        <Link to={href} state={PATH_STATE} onClick={onNavigate} className="no-underline">
          Continuar daqui
        </Link>
      </Button>
    </Card>
  );
}
