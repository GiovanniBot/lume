import {
  TRACK_META,
  buildPath,
  exercisesRunningLow,
  pathProgress,
  stepHref,
  sortExercises,
  type Concept,
  type Day,
  type Exercise,
  type MasteryColor,
  type PathStep,
  type Track,
} from '@lume/core';
import { ArrowRight, CalendarCheck, Check, Sparkles } from 'lucide-react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { CountUp } from '../../components/CountUp';
import { EvolutionCelebration } from '../../components/mascot/EvolutionCelebration';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { ExerciseRow } from '../../components/ExerciseRow';
import { GoalRing } from '../../components/GoalRing';
import { IconDisc } from '../../components/IconDisc';
import { InstallHint } from '../../components/InstallHint';
import { KindIcon } from '../../components/KindIcon';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { ModuleIcon } from '../../components/ModuleIcon';
import { NoQuestions } from '../../components/NoQuestions';
import { Nudge } from '../../components/Nudge';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { StreakPill } from '../../components/StreakPill';
import { WeekStrip } from '../../components/WeekStrip';
import type { CloudDataStore, ImportResult } from '../../data/DataStore';
import { useLoad } from '../../data/useLoad';
import { AGENT_PATH } from '../../components/tabs';
import { agentStatus, hasAgentContent, readAgentStep, showConnectNudge } from '../../lib/agentSetup';
import { useStore } from '../../data/storeContext';
import { useNews, useStudyData } from '../../data/studyDataContext';
import { KIND_TINTS, MODULE_TINTS } from '../../lib/identity';
import { greeting, MASTERY_LABELS, plural, relativeDay, samplePackMessage, streakText } from '../../lib/format';
import { masteryCounts, upcomingReviews, type MasteryCounts, type UpcomingReview } from '../../lib/mastery';
import { stageMascot } from '../../lib/evolution';
import { EASE_LUME } from '../../lib/motion';
import { pathCardTarget, PATH_STATE, stepKindLabel, stepTitle } from '../../lib/path';
import { daysAway, nextStudyConcept, planToday, WELCOME_BACK_AFTER_DAYS, type StudyData, type TodayPlan } from '../../lib/today';
import { useLearnerEvolution } from '../../lib/useEvolution';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { trackProgress, type TrackProgress } from '../../lib/tracks';
import { currentTrail, trailName } from '../../lib/trails';
import { NewsCard } from './NewsCard';

/** Hoje's cards rise in one after another only the first time it opens in a session, not on every visit. */
let enteredThisSession = false;

/** How a card enters: its props for a `motion.div`. */
type Enter = Pick<HTMLMotionProps<'div'>, 'initial' | 'animate' | 'transition'>;

export function Today() {
  const data = useStudyData();
  const { news } = useNews();
  const store = useStore();
  const [message, setMessage] = useState<string | null>(null);
  const [stagger] = useState(() => !enteredThisSession);
  useEffect(() => {
    enteredThisSession = true;
  }, []);
  const welcomeBack = useWelcomeBack(data.status === 'ready' ? data.data : null);
  const desktop = useIsDesktop();
  const evolution = useLearnerEvolution();
  if (data.status === 'loading') return <TabSkeleton className="lg:max-w-[1040px]" />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { profile } = data.data;
  // First visit: ask what to study (once; skipping saves an empty choice).
  if (profile.studyTracks === null) return <Navigate to="/comecar" replace />;
  const now = new Date();
  const plan = planToday(data.data, now);
  const next = nextStudyConcept(data.data);

  function onSampleLoaded(result: ImportResult) {
    setMessage(samplePackMessage(result));
    data.reload();
  }

  const { concepts, questions, mastery, exercises, lessons } = data.data;
  const path = buildPath({ lessons, exercises, concepts });
  const showNews = news !== null && news.count > 0;
  // One glowing card per screen: while the news card glows, today's card steps back.
  const quiet = showNews;
  const enter = (index: number): Enter => ({
    initial: stagger ? { opacity: 0, y: 10 } : false,
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, ease: EASE_LUME, delay: index * 0.06 },
  });

  return (
    <Screen
      title={greeting(now, profile.timezone, profile.displayName)}
      area="today"
      subtitle={
        (welcomeBack ? 'Que bom ter você de volta! ' : '') +
        streakText(plan.streak, plan.hasQuestions) +
        (plan.streak === 1 ? ' Volte amanhã para manter a chama.' : '')
      }
      // The one mascot of Hoje: "retorno" once on the first visit after 3 days away, else the learner's flame at
      // its stage. It leads to "Sua chama" in Perfil.
      leading={
        <Link
          to="/perfil#chama"
          className="-mt-1 flex-none rounded-full no-underline transition-transform duration-200 ease-lume hover:scale-105"
          aria-label={`Sua chama: ${evolution.evolution?.current?.name ?? 'ainda acendendo'}. Ver a evolução no Perfil`}
        >
          <LumeMascot
            state={welcomeBack ? 'retorno' : stageMascot(evolution.evolution?.level ?? 0)}
            eventKey={plan.today}
            size={desktop ? 72 : 60}
          />
        </Link>
      }
      // On wide screens the streak lives in the sidebar.
      aside={<StreakPill days={plan.streak} className="lg:hidden" />}
      className="lg:max-w-[1040px]"
    >
      {message && <Notice tone="success">{message}</Notice>}
      {/* Wide screens: today on the left, the map summary (or how Lume works) on the right. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4">
          {/* The week leads, right under the greeting. */}
          {plan.hasQuestions && (
            <motion.div {...enter(0)}>
              <Card tone="raised">
                <div className="flex items-baseline justify-between gap-3 text-sm font-bold">
                  <h2 className="text-base leading-[1.5] font-bold">Últimos 7 dias</h2>
                  <span className="text-muted-foreground">
                    <CountUp value={plan.week.filter((day) => day.studied).length} />{' '}
                    {plan.week.filter((day) => day.studied).length === 1 ? 'dia' : 'dias'} com revisão
                  </span>
                </div>
                <WeekStrip days={plan.week} />
              </Card>
            </motion.div>
          )}

          {/*
            What the agent sent (until it is answered or opened) leads the screen; news arriving later rises in
            with its own entrance. Without news, a quiet "Quer mais?" follows the day's cards instead.
          */}
          <AnimatePresence initial={stagger}>
            {showNews && (
              <motion.div
                key="novidades"
                initial={stagger ? { opacity: 0, y: 10 } : { opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, height: 0, marginBottom: -16, transition: { duration: 0.22, ease: EASE_LUME } }}
                transition={{ duration: 0.3, ease: EASE_LUME }}
                className="overflow-hidden rounded-xl"
              >
                <NewsCard news={news} concepts={concepts} />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div {...enter(1)}>
            {!plan.hasQuestions ? (
              <NoQuestions store={store} onSampleLoaded={onSampleLoaded} mascot={false} nudge={<Nudge concept={next} lead="Para começar, peça ao seu agente perguntas sobre" />} />
            ) : plan.sessionSize > 0 ? (
              <DueCard plan={plan} dailyGoal={profile.dailyGoal} quiet={quiet} />
            ) : plan.due > 0 ? (
              <GoalMetCard plan={plan} dailyGoal={profile.dailyGoal} quiet={quiet} />
            ) : (
              <UpToDateCard plan={plan} dailyGoal={profile.dailyGoal} />
            )}
          </motion.div>

          {/* Left the first-run agent step for later and nothing arrived yet: one quiet reminder (never highlighted). */}
          {store.mode === 'cloud' && !hasAgentContent({ questions: questions.length, lessons: lessons.length, exercises: exercises.length }) && (
            <ConnectAgentCard store={store} enter={enter(2)} />
          )}

          {/* The path's next step; its button is the screen's primary one only when nothing else asks for it. */}
          <PathCard steps={path} concepts={concepts} primary={!showNews && plan.hasQuestions && plan.sessionSize === 0} enter={enter(2)} />

          <ExercisesCard exercises={exercises} concepts={concepts} next={next} enter={enter(3)} />

          {!showNews && plan.hasQuestions && (
            <motion.div {...enter(4)}>
              <WantMoreCard next={next} />
            </motion.div>
          )}

          {/* Wide screens show it in the sidebar. */}
          <InstallHint className="lg:hidden" />
          <EvolutionCelebration stage={evolution.celebrate} onDone={evolution.dismiss} />
        </div>

        {plan.hasQuestions ? (
          <motion.div className="hidden flex-col gap-4 lg:flex" {...enter(2)}>
            {profile.studyTracks.length > 0 ? (
              <TracksSummary tracks={profile.studyTracks} progress={trackProgress(concepts, questions, mastery)} />
            ) : (
              <MapSummary counts={masteryCounts(concepts, questions, mastery)} total={concepts.length} />
            )}
            <NextReviews items={upcomingReviews(concepts, questions, mastery, plan.today)} today={plan.today} />
          </motion.div>
        ) : (
          <motion.div {...enter(2)}>
            <Card tone="raised">
              <h2 className="text-base leading-[1.5] font-bold">Como o Lume funciona</h2>
              <ol className="flex list-decimal flex-col gap-2 pl-6 text-muted-foreground marker:font-extrabold marker:text-primary">
                <li>Seu agente de IA conversa com você e cria perguntas sob medida.</li>
                <li>Todo dia você revisa alguns conceitos, mesmo sem internet.</li>
                <li>O que você já sabe aparece menos; o que ainda confunde volta mais cedo.</li>
              </ol>
            </Card>
          </motion.div>
        )}
      </div>
    </Screen>
  );
}

const WELCOMED_KEY = 'lume:welcomed-back';

/**
 * Whether Hoje welcomes the learner back: on the first visit of a day after 3 days or more without reviewing.
 * Decided once per mount, when the data is there, and remembered on the device for the day so it shows once.
 */
function useWelcomeBack(data: StudyData | null): boolean {
  const [welcome, setWelcome] = useState<boolean | null>(null);
  const today = data ? planToday(data, new Date()).today : null;
  if (welcome === null && data && today) {
    const away = daysAway(data.studyDays, today);
    let shownOn: string | null = null;
    try {
      shownOn = localStorage.getItem(WELCOMED_KEY);
    } catch {
      // No storage: welcome at most once per visit.
    }
    setWelcome(away !== null && away >= WELCOME_BACK_AFTER_DAYS && shownOn !== today);
  }
  useEffect(() => {
    if (!welcome || !today) return;
    try {
      localStorage.setItem(WELCOMED_KEY, today);
    } catch {
      // Same as above.
    }
  }, [welcome, today]);
  return welcome ?? false;
}

const LEGEND: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

/** "Conecte o seu agente…" with "Configurar", until the agent is seen (a used key; content hides this card above). */
function ConnectAgentCard({ store, enter }: { store: CloudDataStore; enter: Enter }) {
  const [step] = useState(readAgentStep);
  const tokens = useLoad(useCallback(() => (step === 'later' ? store.listAgentTokens() : Promise.resolve([])), [store, step]));
  if (tokens.status !== 'ready') return null;
  const status = agentStatus({ mode: 'cloud', questions: 0, lessons: 0, exercises: 0, tokens: tokens.data });
  if (!showConnectNudge(step, status)) return null;
  return (
    <motion.div {...enter}>
      <Card className="gap-3 md:flex-row md:items-center md:justify-between">
        <p className="flex items-start gap-2">
          <Sparkles size={18} className={cn('mt-1 flex-none', KIND_TINTS.agent.mark)} aria-hidden />
          Conecte o seu agente para receber bases, exercícios e perguntas.
        </p>
        <Button asChild variant="secondary" size="sm" className="self-start md:self-auto">
          <Link to={AGENT_PATH} className="no-underline">
            Configurar
          </Link>
        </Button>
      </Card>
    </motion.div>
  );
}

/** No news: a quiet way to ask the agent for more (not glowing: today's card glows then). */
function WantMoreCard({ next }: { next: Concept | undefined }) {
  return (
    <Card>
      <h2 className="text-base leading-[1.5] font-bold">Quer mais?</h2>
      <Nudge concept={next} lead="Peça ao seu agente perguntas ou um exercício sobre" />
      <Link to="/configuracoes/agente" className="-my-2 inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold no-underline hover:underline">
        Como pedir ao agente
        <ArrowRight size={16} aria-hidden />
      </Link>
    </Card>
  );
}

/**
 * "Sua trilha": the next step of the path (an unread reinforcement lesson first), its progress, "Continuar" (in
 * path mode) and a way to the whole path. Nothing with an empty path (the exercises card and "Quer mais?" already
 * nudge); a quiet line once every step is done.
 */
function PathCard({ steps, concepts, primary, enter }: { steps: PathStep[]; concepts: Concept[]; primary: boolean; enter: Enter }) {
  const target = pathCardTarget(steps);
  if (target.kind === 'empty') return null;
  if (target.kind === 'done') {
    return (
      <motion.div {...enter}>
        <Card>
          <p className="flex items-start gap-2 text-sm">
            <Check size={18} className="mt-0.5 flex-none text-success" aria-hidden />
            <span>
              Você fez todos os passos da sua trilha.{' '}
              <Link to="/mapa" className="font-bold">
                Ver a trilha
              </Link>
            </span>
          </p>
        </Card>
      </motion.div>
    );
  }
  const { step } = target;
  const concept = concepts.find((item) => item.id === step.conceptId);
  const { done, total } = pathProgress(steps);
  return (
    <motion.div {...enter}>
      <Card>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base leading-[1.5] font-bold">Sua trilha</h2>
          <span className="text-sm font-bold text-muted-foreground tabular-nums">
            {done} de {total}
          </span>
        </div>
        <div className="flex items-start gap-3">
          {/* The next step's kind: a base, an exercise, or a reinforcement written after a mistake. */}
          <KindIcon kind={target.kind === 'reinforcement' ? 'reinforce' : step.kind} />
          <p className="flex min-w-0 flex-col">
            <span className="font-semibold">
              {target.kind === 'reinforcement' ? `Reforço: ${stepTitle(step)}` : `Próximo: ${stepKindLabel(step)} · ${stepTitle(step)}`}
            </span>
            <span className="text-sm text-muted-foreground">
              {target.kind === 'reinforcement' ? (
                'Seu agente preparou uma base sobre algo que você errou.'
              ) : (
                concept && (
                  <>
                    <span className={cn('font-semibold', MODULE_TINTS[concept.track].ink)}>{TRACK_META[concept.track].title}</span> · {concept.title}
                  </>
                )
              )}
            </span>
          </p>
        </div>
        <Progress value={done} max={total} aria-label="Progresso da trilha" />
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
          <Button asChild variant={primary ? 'default' : 'secondary'} className="w-full sm:w-auto">
            <Link to={stepHref(step)} state={PATH_STATE} className="no-underline">
              Continuar
            </Link>
          </Button>
          <Link
            to={concept ? `/mapa/${concept.track}` : '/mapa'}
            className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold no-underline hover:underline sm:self-center"
          >
            Ver a trilha
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </Card>
    </motion.div>
  );
}

/** How many unsolved exercises Hoje lists; the rest are on the Código tab. */
const EXERCISES_SHOWN = 3;

/**
 * The coding exercises, always there: the unsolved ones first (up to 3) with a way to the Código tab, a nudge
 * to ask the agent for more when they are running out, a line when every one is solved, or a compact empty state
 * for someone who never had one. `exercises` includes retired ones.
 */
function ExercisesCard({ exercises, concepts, next, enter }: { exercises: Exercise[]; concepts: Concept[]; next: Concept | undefined; enter: Enter }) {
  const active = exercises.filter((exercise) => exercise.retiredAt === null);
  const open = sortExercises(active.filter((exercise) => exercise.passedAt === null));
  const solved = active.length - open.length;
  const low = open.length > 0 && exercisesRunningLow(exercises);
  const titles = new Map(concepts.map((concept) => [concept.id, concept.title]));
  const tracks = new Map(concepts.map((concept) => [concept.id, concept.track]));
  const rows = open.slice(0, EXERCISES_SHOWN);
  // After the rows: the next things in the card rise in one after another.
  const after = (step: number) => ({
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.25, ease: EASE_LUME, delay: 0.1 + (rows.length + step) * 0.06 },
  });
  // The card rises in with the others, then its rows one after another, then the nudge and the link.
  return (
    <motion.div {...enter}>
      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5 text-base leading-[1.5] font-bold">
            <KindIcon kind="exercise" size={15} className="size-7" />
            Exercícios de código
          </h2>
          {active.length > 0 && (
            <span className="text-sm font-bold text-muted-foreground">
              {open.length > 0 ? `${open.length} em aberto` : plural(solved, 'resolvido')}
            </span>
          )}
        </div>
        {active.length === 0 ? (
          <>
            <p className="text-muted-foreground">Ainda não há exercícios de código.</p>
            <Nudge concept={next} lead="Peça ao seu agente um exercício sobre" />
          </>
        ) : open.length === 0 ? (
          <>
            <p className="text-muted-foreground">
              Você resolveu todos os seus exercícios.{' '}
              <Link to="/configuracoes/agente" className="font-bold">
                Peça mais ao seu agente.
              </Link>
            </p>
            <ExercisesLink label="Ver resolvidos" />
          </>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {rows.map((exercise, index) => (
                <motion.li
                  key={exercise.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: EASE_LUME, delay: 0.1 + index * 0.06 }}
                >
                  <ExerciseRow exercise={exercise} detail={titles.get(exercise.conceptId)} track={tracks.get(exercise.conceptId)} />
                </motion.li>
              ))}
            </ul>
            {low && (
              <motion.p className="flex items-start gap-2 text-sm" {...after(1)}>
                <Sparkles size={18} className={cn('mt-0.5 flex-none', KIND_TINTS.agent.mark)} aria-hidden />
                <span>
                  Seus exercícios estão acabando.{' '}
                  <Link to="/configuracoes/agente" className="font-bold">
                    Peça mais ao seu agente.
                  </Link>
                </span>
              </motion.p>
            )}
            <motion.div className="flex" {...after(low ? 2 : 1)}>
              <ExercisesLink label={open.length > EXERCISES_SHOWN ? `Ver todos (${open.length})` : 'Ver todos os exercícios'} />
            </motion.div>
          </>
        )}
      </Card>
    </motion.div>
  );
}

/** The way from Hoje's exercises card to the Código tab. */
function ExercisesLink({ label }: { label: string }) {
  return (
    <Link to="/codigo" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold no-underline hover:underline">
      {label}
      <ArrowRight size={16} aria-hidden />
    </Link>
  );
}

/** The colour bar and counts from Mapa, with a way there. */
function MapSummary({ counts, total }: { counts: MasteryCounts; total: number }) {
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base leading-[1.5] font-bold">Seu progresso</h2>
        <Link to="/mapa" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold no-underline hover:underline">
          Ver a trilha
          <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
      <p className="font-semibold">
        <strong className="text-lg text-primary">
          <CountUp value={counts.green} />
        </strong>{' '}
        de {total} conceitos dominados
      </p>
      <MasteryBar counts={counts} />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-muted-foreground" aria-label="Conceitos por cor">
        {LEGEND.map((color) => (
          <li key={color} className="flex items-center gap-2">
            <MasteryDot color={color} />
            {MASTERY_LABELS[color]}
            <span className="ml-auto font-bold text-foreground tabular-nums">{counts[color]}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "Sua trilha · Full-stack": the modules of the learner's trail, each with its colour bar and a way into its map. */
function TracksSummary({ tracks, progress }: { tracks: readonly Track[]; progress: Record<Track, TrackProgress> }) {
  const name = trailName(currentTrail(tracks));
  return (
    <Card>
      <h2 className="text-base leading-[1.5] font-bold">
        Sua trilha
        {name && <span className="font-semibold text-muted-foreground"> · {name}</span>}
      </h2>
      <ul className="-mx-2 flex flex-col">
        {tracks.map((track) => {
          const { counts, total } = progress[track];
          return (
            <li key={track}>
              <Link
                to={`/mapa/${track}`}
                className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-foreground no-underline transition-colors duration-200 ease-lume hover:bg-raised"
              >
                <ModuleIcon track={track} size={16} className="size-8" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="truncate text-sm font-semibold">{TRACK_META[track].title}</span>
                  <MasteryBar counts={counts} className="h-1.5" />
                </span>
                <span className="min-w-[7ch] flex-none text-right text-sm text-muted-foreground tabular-nums">
                  <span className="sr-only">Dominados: </span>
                  {counts.green}/{total}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to="/mapa" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold no-underline hover:underline">
        Ver a trilha
        <ArrowRight size={16} aria-hidden />
      </Link>
    </Card>
  );
}

function NextReviews({ items, today }: { items: UpcomingReview[]; today: Day }) {
  return (
    <Card tone="raised">
      <h2 className="text-base leading-[1.5] font-bold">Próximas revisões</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada marcado depois de hoje.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.conceptId} className="flex items-center gap-2 border-t border-border py-2 text-sm first:border-t-0 first:pt-0 last:pb-0">
              <MasteryDot color={item.color} />
              <span className="min-w-0 flex-1 truncate font-semibold">{item.title}</span>
              <span className="flex-none text-muted-foreground">{relativeDay(item.dueOn, today)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DueCard({ plan, dailyGoal, quiet }: { plan: TodayPlan; dailyGoal: number; quiet: boolean }) {
  const navigate = useNavigate();
  const started = plan.done > 0;
  return (
    <Card tone={quiet ? 'default' : 'highlight'}>
      <h2 className="sr-only">Revisão de hoje</h2>
      <div className="flex items-start justify-between gap-4">
        <p className="text-lg leading-[1.3] font-bold">
          <KindIcon kind="review" size={15} className="mb-3 size-7" />
          <strong className="block font-display text-[3rem] leading-none text-primary">
            <CountUp value={plan.sessionSize} />
          </strong>
          {started
            ? plan.sessionSize === 1
              ? 'conceito para fechar o dia'
              : 'conceitos para fechar o dia'
            : plan.sessionSize === 1
              ? 'conceito para revisar hoje'
              : 'conceitos para revisar hoje'}
        </p>
        <GoalRing done={plan.done} goal={dailyGoal} />
      </div>
      <p className="text-muted-foreground">
        {started
          ? `Você já revisou ${plural(plan.done, 'conceito')} hoje.`
          : plan.due > dailyGoal
            ? `Hoje vão ${dailyGoal}, a sua meta diária. O resto fica para os próximos dias.`
            : 'Leva poucos minutos.'}
      </p>
      <Button className="w-full" variant={quiet ? 'secondary' : 'default'} onClick={() => navigate('/revisao')}>
        {started ? 'Continuar' : 'Começar'}
      </Button>
    </Card>
  );
}

function GoalMetCard({ plan, dailyGoal, quiet }: { plan: TodayPlan; dailyGoal: number; quiet: boolean }) {
  const navigate = useNavigate();
  return (
    <Card tone={quiet ? 'default' : 'highlight'}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2.5 text-lg leading-[1.3]">
            <KindIcon kind="review" size={15} className="size-7" />
            Meta de hoje cumprida
          </h2>
          <p className="text-muted-foreground">
            Você revisou {plural(plan.done, 'conceito')} hoje. Ainda {plan.due === 1 ? 'há 1 marcado' : `há ${plan.due} marcados`}; se
            quiser, dá para adiantar.
          </p>
        </div>
        <GoalRing done={plan.done} goal={dailyGoal} />
      </div>
      <Button className="w-full" variant="secondary" onClick={() => navigate('/revisao?mais=1')}>
        Revisar mais
      </Button>
    </Card>
  );
}

function UpToDateCard({ plan, dailyGoal }: { plan: TodayPlan; dailyGoal: number }) {
  const reviewed = plan.done > 0;
  const when = plan.nextReview ? `Próxima revisão ${relativeDay(plan.nextReview, plan.today)}.` : 'Nada marcado por enquanto.';
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg leading-[1.3]">{reviewed ? 'Revisão de hoje feita' : 'Tudo em dia'}</h2>
          <p className="text-muted-foreground">{reviewed ? `Bom trabalho. ${when}` : `Nada para revisar hoje. ${when}`}</p>
        </div>
        {reviewed ? (
          <GoalRing done={plan.done} goal={dailyGoal} />
        ) : (
          <IconDisc>
            <CalendarCheck size={28} />
          </IconDisc>
        )}
      </div>
    </Card>
  );
}
