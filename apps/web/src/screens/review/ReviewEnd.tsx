import {
  masteryColor,
  summarizeReview,
  type Box,
  type Concept,
  type ConceptChange,
  type ReviewResult,
} from '@lume/core';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MasteryDot } from '../../components/MasteryDot';
import { LoadError, Loading } from '../../components/Status';
import { StreakFlame } from '../../components/StreakFlame';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { MASTERY_LABELS, plural, relativeDay } from '../../lib/format';
import { planToday } from '../../lib/today';

interface ReviewEndProps {
  results: readonly ReviewResult[];
  boxesBefore: ReadonlyMap<string, Box>;
  streakBefore: number;
  concepts: readonly Concept[];
  /** Resolves when every answer of the session has been saved. */
  waitForSaves: () => Promise<void>;
}

export function ReviewEnd({ results, boxesBefore, streakBefore, concepts, waitForSaves }: ReviewEndProps) {
  const store = useStore();
  const navigate = useNavigate();
  const after = useLoad(
    useCallback(async () => {
      await waitForSaves();
      const [profile, questions, mastery, studyDays] = await Promise.all([
        store.getProfile(),
        store.listQuestions(),
        store.listMastery(),
        store.listStudyDays(),
      ]);
      return { mastery, plan: planToday({ profile, concepts: [...concepts], questions, mastery, studyDays }, new Date()) };
    }, [store, concepts, waitForSaves]),
  );

  if (after.status === 'loading') return <Loading label="Guardando suas respostas…" />;
  if (after.status === 'error') return <LoadError onRetry={after.reload} />;

  const { mastery, plan } = after.data;
  const boxesAfter = new Map<string, Box>(mastery.map((row) => [row.conceptId, row.box]));
  const summary = summarizeReview(results, boxesBefore, boxesAfter);
  const streakGrew = plan.streak > streakBefore;
  const titleOf = (id: string) => concepts.find((concept) => concept.id === id)?.title ?? id;

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center overflow-hidden px-4 pt-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      {/* The soft glow burst that closes a session. */}
      <motion.span
        className="pointer-events-none absolute top-[12%] left-1/2 -ml-40 size-80 rounded-full bg-[radial-gradient(circle,rgb(255_179_71/0.55),rgb(255_179_71/0.15)_45%,transparent_70%)]"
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
          <motion.div
            animate={streakGrew ? { scale: [1, 1.25, 1] } : undefined}
            transition={{ duration: 0.6, delay: 0.4, ease: 'easeInOut' }}
          >
            <StreakFlame days={plan.streak} />
          </motion.div>
          <h1>Revisão feita!</h1>
          <p className="text-muted-foreground">
            {streakGrew ? `Sua sequência subiu para ${plural(plan.streak, 'dia')}.` : `Sequência de ${plural(plan.streak, 'dia')}.`}
          </p>
        </div>

        <Card>
          <p className="text-lg font-bold">
            <strong className="text-[2.25rem] text-primary">{summary.correct}</strong> de {summary.total} {summary.total === 1 ? 'acerto' : 'acertos'} de primeira
          </p>
          <ChangeList title="Subiram" icon={<ArrowUp size={16} />} changes={summary.movedUp} titleOf={titleOf} />
          <ChangeList title="Voltaram um pouco" icon={<ArrowDown size={16} />} changes={summary.movedDown} titleOf={titleOf} />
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
    </div>
  );
}

interface ChangeListProps {
  title: string;
  icon: ReactNode;
  changes: ConceptChange[];
  titleOf: (conceptId: string) => string;
}

function ChangeList({ title, icon, changes, titleOf }: ChangeListProps) {
  if (changes.length === 0) return null;
  return (
    <section>
      <h2 className="flex items-center gap-1 text-sm leading-[1.3] tracking-[0.06em] text-muted-foreground uppercase">
        {icon}
        {title}
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {changes.map((change) => {
          const color = masteryColor(1, change.to);
          return (
            <li key={change.conceptId} className="flex items-center gap-2 font-semibold">
              <MasteryDot color={color} />
              <span>{titleOf(change.conceptId)}</span>
              <span className="ml-auto text-sm text-muted-foreground">{MASTERY_LABELS[color]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
