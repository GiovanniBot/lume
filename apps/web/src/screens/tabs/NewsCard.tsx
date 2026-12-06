import type { Concept } from '@lume/core';
import { Sparkles, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Link, useNavigate } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CountUp } from '../../components/CountUp';
import { ExerciseRow } from '../../components/ExerciseRow';
import { plural } from '../../lib/format';
import { POP } from '../../lib/motion';
import type { TodayPlan } from '../../lib/today';
import { newsChips, newsTitleParts, type News } from '../../news/news';

/** How many new exercises the card lists; the rest are on each concept's sheet. */
const EXERCISES_SHOWN = 3;

interface NewsCardProps {
  news: News;
  concepts: readonly Concept[];
  plan: TodayPlan;
  onDismiss: () => void;
}

/**
 * "Novidades": what the learner's agent just sent. The concepts of the new questions as chips, the new
 * exercises as rows, a way to review them now, and a dismiss button. Showing it marks nothing as seen.
 */
export function NewsCard({ news, concepts, plan, onDismiss }: NewsCardProps) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { chips, more } = newsChips(news, concepts);
  const titles = new Map(concepts.map((concept) => [concept.id, concept.title]));
  const questions = news.questions.length;
  const exercises = news.exercises;
  // The review only takes due concepts; new questions on a concept scheduled later wait for its turn.
  const canReview = questions > 0 && plan.due > 0;

  function reviewNow() {
    // The new questions come first; past the daily goal it is a "Revisar mais" round.
    navigate(plan.sessionSize > 0 ? '/revisao' : '/revisao?mais=1', { state: { prefer: news.questions.map((question) => question.id) } });
  }

  return (
    <Card tone="glow" aria-labelledby="novidades-titulo">
      <div className="flex items-start gap-3">
        <motion.span
          className="grid size-10 flex-none place-items-center rounded-full bg-accent text-primary"
          initial={reduce ? false : { scale: 0.5, rotate: -45, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.12 }}
          aria-hidden
        >
          <Sparkles size={20} />
        </motion.span>
        <h2 id="novidades-titulo" className="flex-1 self-center text-lg leading-[1.3]">
          {newsTitleParts(news).map((part, index) => (typeof part === 'string' ? part : <CountUp key={index} value={part.count} />))}
        </h2>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="-mt-1.5 -mr-3 size-11 flex-none rounded-full text-muted-foreground hover:not-disabled:bg-raised hover:text-foreground"
              aria-label="Marcar como visto"
              onClick={onDismiss}
            >
              <X size={20} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end">
            Marcar como visto
          </TooltipContent>
        </Tooltip>
      </div>

      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Conceitos das perguntas novas">
          {chips.map((concept) => (
            <motion.li key={concept.id} className="max-w-full min-w-0" initial={reduce ? false : { scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={POP}>
              <Badge className="max-w-full">
                <span className="truncate">{concept.title}</span>
              </Badge>
            </motion.li>
          ))}
          {more > 0 && (
            <li>
              <Badge variant="outline" aria-label={`e mais ${plural(more, 'conceito')}`}>
                +{more}
              </Badge>
            </li>
          )}
        </ul>
      )}

      {exercises.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Exercícios de código novos">
          {exercises.slice(0, EXERCISES_SHOWN).map((exercise) => (
            <motion.li key={exercise.id} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              <ExerciseRow exercise={exercise} detail={titles.get(exercise.conceptId)} fresh />
            </motion.li>
          ))}
        </ul>
      )}
      {exercises.length > EXERCISES_SHOWN && (
        <p className="text-sm text-muted-foreground">
          E mais {plural(exercises.length - EXERCISES_SHOWN, 'exercício', 'exercícios')}, na aba <Link to="/codigo">Código</Link>.
        </p>
      )}

      {questions > 0 && !canReview && (
        <p className="text-sm text-muted-foreground">
          {questions === 1 ? 'Ela entra' : 'Elas entram'} na sua revisão quando chegar a vez de cada conceito.
        </p>
      )}

      {(canReview || exercises.length === 1) && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {canReview && (
            <Button className="w-full sm:flex-1" onClick={reviewNow}>
              Revisar agora
            </Button>
          )}
          {exercises.length === 1 && (
            <Button
              variant={canReview ? 'secondary' : 'default'}
              className="w-full sm:flex-1"
              onClick={() => navigate(`/exercicio/${exercises[0]!.id}`)}
            >
              Abrir exercício
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
