import { summarizeReview, type Box, type Concept, type ConceptChange, type Day, type ReviewResult } from '@lume/core';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EvolutionCelebration } from '../../components/mascot/EvolutionCelebration';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { MasteryDot } from '../../components/MasteryDot';
import { LoadError, Loading } from '../../components/Status';
import { StreakPill } from '../../components/StreakPill';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { useFirstCelebration } from '../../lib/celebrated';
import { evolutionInput } from '../../lib/evolution';
import { useEvolution } from '../../lib/useEvolution';
import { plural, relativeDay } from '../../lib/format';
import { planToday } from '../../lib/today';
import { changeLabel } from './changeLabel';

interface ReviewEndProps {
  results: readonly ReviewResult[];
  boxesBefore: ReadonlyMap<string, Box>;
  streakBefore: number;
  /** Concepts already reviewed today when the session started. */
  doneBefore: number;
  /** Names the session: its celebration plays once, even across a rerender or a reload. */
  sessionId: string;
  concepts: readonly Concept[];
  /** Resolves when every answer of the session has been saved. */
  waitForSaves: () => Promise<void>;
}

export function ReviewEnd({ results, boxesBefore, streakBefore, doneBefore, sessionId, concepts, waitForSaves }: ReviewEndProps) {
  const store = useStore();
  const navigate = useNavigate();
  const firstCelebration = useFirstCelebration(sessionId);
  const after = useLoad(
    useCallback(async () => {
      await waitForSaves();
      const [profile, questions, mastery, studyDays, exercises] = await Promise.all([
        store.getProfile(),
        store.listQuestions(),
        store.listMastery(),
        store.listStudyDays(),
        store.listExercises({ includeRetired: true }),
      ]);
      return {
        mastery,
        dailyGoal: profile.dailyGoal,
        plan: planToday({ profile, concepts: [...concepts], questions, mastery, studyDays }, new Date()),
        // The flame may have reached a new stage with this session: it is celebrated here, the ideal moment.
        evolution: evolutionInput({ concepts, questions, mastery, studyDays, exercises }),
      };
    }, [store, concepts, waitForSaves]),
  );
  const evolutionCounts = after.status === 'ready' ? after.data.evolution : null;
  const evolution = useEvolution(evolutionCounts);

  if (after.status === 'loading') return <Loading label="Guardando suas respostas…" />;
  if (after.status === 'error') return <LoadError onRetry={after.reload} />;

  const { mastery, plan, dailyGoal } = after.data;
  const boxesAfter = new Map<string, Box>(mastery.map((row) => [row.conceptId, row.box]));
  const summary = summarizeReview(results, boxesBefore, boxesAfter);
  const streakGrew = plan.streak > streakBefore;
  const titleOf = (id: string) => concepts.find((concept) => concept.id === id)?.title ?? id;
  const dueOnOf = (id: string) => mastery.find((row) => row.conceptId === id)?.dueOn;
  const listProps = { titleOf, dueOnOf, today: plan.today };
  // The mascot: "conquista" when this session met the daily goal, else "acerto" for a good round, "oi" otherwise.
  const goalMet = doneBefore < dailyGoal && plan.done >= dailyGoal;
  const mascot = goalMet ? 'conquista' : summary.total > 0 && summary.correct * 2 >= summary.total ? 'acerto' : 'oi';

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center overflow-hidden px-4 pt-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      {/* The soft glow burst that closes a session. */}
      <motion.span
        className="pointer-events-none absolute top-[12%] left-1/2 -ml-40 size-80 rounded-full bg-[radial-gradient(circle,var(--halo),transparent_70%)]"
        aria-hidden
        initial={{ opacity: 0.9, scale: 0.2 }}
        animate={{ opacity: 0, scale: 2.4 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
      />
      <motion.div
        className="relative flex flex-col gap-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <LumeMascot state={mascot} size={goalMet ? 160 : 128} eventKey={sessionId} motion={firstCelebration ? 'auto' : 'off'} />
          <h1>{goalMet ? 'Meta de hoje cumprida!' : 'Revisão feita!'}</h1>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <motion.div
              animate={streakGrew && firstCelebration ? { scale: [1, 1.2, 1] } : undefined}
              transition={{ duration: 0.6, delay: 0.4, ease: 'easeInOut' }}
            >
              <StreakPill days={plan.streak} />
            </motion.div>
            <p className="text-muted-foreground">
              {streakGrew ? `Sua sequência subiu para ${plural(plan.streak, 'dia')}.` : `Sequência de ${plural(plan.streak, 'dia')}.`}
            </p>
          </div>
        </div>

        <Card>
          <p className="text-lg font-bold">
            <strong className="font-display text-[2.25rem] text-primary">{summary.correct}</strong> de {summary.total} {summary.total === 1 ? 'acerto' : 'acertos'} de primeira
          </p>
          <ChangeList title="Subiram" icon={<ArrowUp size={16} />} changes={summary.movedUp} {...listProps} />
          <ChangeList title="Voltaram um pouco" icon={<ArrowDown size={16} />} changes={summary.movedDown} {...listProps} />
          {summary.movedUp.length === 0 && summary.movedDown.length === 0 && (
            <p className="text-muted-foreground">Nenhum conceito mudou de cor desta vez. Faz parte: a cor muda com a repetição.</p>
          )}
        </Card>

        <p className="text-center text-muted-foreground">
          {plan.sessionSize > 0
            ? `Ainda há ${plural(plan.sessionSize, 'conceito')} para hoje.`
            : plan.nextReview
              ? `Próxima revisão ${relativeDay(plan.nextReview, plan.today)}.`
              : 'Nada marcado por enquanto.'}
        </p>
        <Button className="w-full" onClick={() => navigate('/hoje', { replace: true })} autoFocus>
          Voltar para Hoje
        </Button>
      </motion.div>
      <EvolutionCelebration stage={evolution.celebrate} onDone={evolution.dismiss} />
    </div>
  );
}

interface ChangeListProps {
  title: string;
  icon: ReactNode;
  changes: ConceptChange[];
  titleOf: (conceptId: string) => string;
  dueOnOf: (conceptId: string) => Day | undefined;
  today: Day;
}

function ChangeList({ title, icon, changes, titleOf, dueOnOf, today }: ChangeListProps) {
  if (changes.length === 0) return null;
  return (
    <section>
      <h2 className="flex items-center gap-1 text-sm leading-[1.3] tracking-[0.06em] text-muted-foreground uppercase">
        {icon}
        {title}
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {changes.map((change) => {
          const { color, label } = changeLabel(change, dueOnOf(change.conceptId), today);
          return (
            <li key={change.conceptId} className="flex items-center gap-2 font-semibold">
              <MasteryDot color={color} />
              <span>{titleOf(change.conceptId)}</span>
              <span className="ml-auto flex-none text-right text-sm text-muted-foreground">{label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
