import { buildPath, exercisesRunningLow, pathProgress, TRACK_META, type Concept, type Exercise, type Track } from '@lume/core';
import { ChevronRight, Route, Sparkles } from 'lucide-react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ExerciseRow } from '../../components/ExerciseRow';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { ModuleIcon } from '../../components/ModuleIcon';
import { Nudge } from '../../components/Nudge';
import { Screen } from '../../components/Screen';
import { LoadError, TabSkeleton } from '../../components/Status';
import { useNews, useStudyData } from '../../data/studyDataContext';
import { KIND_TINTS } from '../../lib/identity';
import { EASE_LUME } from '../../lib/motion';
import { nextStudyConcept } from '../../lib/today';
import { exerciseDetail, exercisesSubtitle, filterGroups, filterTracks, FROM_EXERCISES, groupExercises } from './exercisesList';

/** Like Hoje, the list rises in one row after another only the first time the tab opens in a session. */
let enteredThisSession = false;

/** Rows past this one enter together, so a long list never makes the learner wait. */
const STAGGER_LIMIT = 10;

type Enter = Pick<HTMLMotionProps<'div'>, 'initial' | 'animate' | 'transition'>;

/** The Código tab: every coding exercise the agent prepared, in progress first, then new, then solved. */
export function Exercises() {
  const data = useStudyData();
  const { news } = useNews();
  const [track, setTrack] = useState<Track | null>(null);
  const [stagger] = useState(() => !enteredThisSession);
  useEffect(() => {
    enteredThisSession = true;
  }, []);
  if (data.status === 'loading') return <TabSkeleton />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { exercises, concepts, lessons } = data.data;
  const path = pathProgress(buildPath({ lessons, exercises, concepts }));
  const byId = new Map(concepts.map((concept) => [concept.id, concept]));
  const groups = groupExercises(exercises);
  const open = groups.started.length + groups.fresh.length;
  const tracks = filterTracks(groups, byId);
  const chosen = track !== null && tracks.includes(track) ? track : null;
  const shown = filterGroups(groups, chosen, byId);
  const fresh = new Set(news?.exercises.map((exercise) => exercise.id));
  const next = nextStudyConcept(data.data);

  // Everything on the screen rises in, in reading order.
  let step = 0;
  const enter = (): Enter => {
    const index = Math.min(step++, STAGGER_LIMIT);
    return {
      initial: stagger ? { opacity: 0, y: 10 } : false,
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.3, ease: EASE_LUME, delay: index * 0.06 },
    };
  };

  const section = (title: string, list: Exercise[]) =>
    list.length > 0 && (
      <section className="flex flex-col gap-3" aria-label={title}>
        <motion.h2 className="flex items-baseline justify-between gap-3 text-base leading-[1.5] font-bold" {...enter()}>
          {title}
          <span className="text-sm text-muted-foreground tabular-nums">{list.length}</span>
        </motion.h2>
        <ul className="flex flex-col gap-2">
          {list.map((exercise) => (
            <motion.li key={exercise.id} {...enter()}>
              <ExerciseRow exercise={exercise} detail={exerciseDetail(exercise, byId)} track={byId.get(exercise.conceptId)?.track} fresh={fresh.has(exercise.id)} state={FROM_EXERCISES} />
            </motion.li>
          ))}
        </ul>
      </section>
    );

  return (
    <Screen title="Exercícios de código" area="code" subtitle={exercisesSubtitle(groups)}>
      {path.total > 0 && (
        <motion.div {...enter()}>
          <PathLink done={path.done} total={path.total} />
        </motion.div>
      )}
      {open + groups.solved.length === 0 ? (
        <motion.div {...enter()}>
          <EmptyState next={next} />
        </motion.div>
      ) : (
        <>
          {open === 0 ? (
            <AgentLine enter={enter()}>Você resolveu todos.</AgentLine>
          ) : (
            exercisesRunningLow(exercises) && <AgentLine enter={enter()}>Seus exercícios estão acabando.</AgentLine>
          )}
          {tracks.length > 0 && (
            <motion.div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por módulo" {...enter()}>
              <FilterChip on={chosen === null} onClick={() => setTrack(null)}>
                Todas
              </FilterChip>
              {tracks.map((id) => (
                <FilterChip key={id} on={chosen === id} onClick={() => setTrack(id)}>
                  <ModuleIcon track={id} size={16} variant="bare" />
                  {TRACK_META[id].title}
                </FilterChip>
              ))}
            </motion.div>
          )}
          <div className="flex flex-col gap-6">
            {section('Em andamento', shown.started)}
            {section('Novos', shown.fresh)}
            {section('Resolvidos', shown.solved)}
          </div>
        </>
      )}
    </Screen>
  );
}

/** Nothing yet: what these exercises are, and how to get the first one. */
function EmptyState({ next }: { next: Concept | undefined }) {
  return (
    <Card tone="highlight">
      <LumeMascot state="pensando" size={80} />
      <h2 className="text-lg leading-[1.3]">Nenhum exercício ainda</h2>
      <p className="text-muted-foreground">
        Seu agente prepara exercícios de código com testes que rodam aqui mesmo: você escreve, roda os testes e vê na hora o que passou.
      </p>
      <Nudge concept={next} lead="Peça ao seu agente um exercício sobre" />
      <Button asChild variant="secondary" className="w-full sm:w-auto sm:self-start">
        <Link to="/configuracoes/agente" className="no-underline">
          Configurar o agente
        </Link>
      </Button>
    </Card>
  );
}

/** The way to the Trilha from the Código tab: the exercises in order, each after its concept's base. */
function PathLink({ done, total }: { done: number; total: number }) {
  return (
    <Link to="/mapa" className="group block rounded-lg text-foreground no-underline">
      <span className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float">
        <span className="grid size-8 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
          <Route size={16} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold leading-snug">Seguir a trilha</span>
          <span className="truncate text-sm text-muted-foreground">
            As bases e os exercícios na ordem · {done} de {total} {total === 1 ? 'passo feito' : 'passos feitos'}
          </span>
        </span>
        <ChevronRight size={18} className="flex-none text-muted-foreground" aria-hidden />
      </span>
    </Link>
  );
}

/** A line at the top that sends the learner to the agent for more. */
function AgentLine({ children, enter }: { children: ReactNode; enter: Enter }) {
  return (
    <motion.p className="flex items-start gap-2 text-sm" {...enter}>
      <Sparkles size={18} className={cn('mt-0.5 flex-none', KIND_TINTS.agent.mark)} aria-hidden />
      <span>
        {children}{' '}
        <Link to="/configuracoes/agente" className="font-bold">
          Peça mais ao seu agente.
        </Link>
      </span>
    </motion.p>
  );
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-pressed={on}
      className={cn('rounded-full px-4 text-sm', on && 'border-primary bg-accent text-primary hover:not-disabled:border-primary')}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
