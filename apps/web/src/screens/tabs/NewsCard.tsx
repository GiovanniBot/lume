import type { Concept } from '@lume/core';
import { Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Link, useNavigate } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { CountUp } from '../../components/CountUp';
import { ExerciseRow } from '../../components/ExerciseRow';
import { ModuleBadge } from '../../components/ModuleBadge';
import { plural } from '../../lib/format';
import { KIND_TINTS } from '../../lib/identity';
import { POP } from '../../lib/motion';
import { newsChips, newsTitleParts, type News } from '../../news/news';

/** How many new exercises the card lists; the rest are on the Código tab. */
const EXERCISES_SHOWN = 3;

interface NewsCardProps {
  news: News;
  concepts: readonly Concept[];
}

/**
 * "Novidades": what the learner's agent sent and the learner has not answered or opened yet. The concepts of the
 * new questions as chips, the new exercises as rows, and a way to answer them all now. It stays until they are
 * answered (a question) or opened (an exercise); showing it marks nothing as seen.
 */
export function NewsCard({ news, concepts }: NewsCardProps) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { chips, more } = newsChips(news, concepts);
  const titles = new Map(concepts.map((concept) => [concept.id, concept.title]));
  const tracks = new Map(concepts.map((concept) => [concept.id, concept.track]));
  const questions = news.questions.length;
  const exercises = news.exercises;
  const canAnswer = questions > 0;

  return (
    <Card tone="highlight" aria-labelledby="novidades-titulo">
      <div className="flex items-start gap-3">
        <motion.span
          // What the agent sent: the agent's sparkle, in its colour.
          className={cn('grid size-10 flex-none place-items-center rounded-full', KIND_TINTS.agent.soft, KIND_TINTS.agent.mark)}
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
      </div>

      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Conceitos das perguntas novas">
          {chips.map((concept) => (
            <motion.li key={concept.id} className="max-w-full min-w-0" initial={reduce ? false : { scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={POP}>
              <ModuleBadge track={concept.track} className="max-w-full">
                <span className="truncate">{concept.title}</span>
              </ModuleBadge>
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
              <ExerciseRow exercise={exercise} detail={titles.get(exercise.conceptId)} track={tracks.get(exercise.conceptId)} fresh />
            </motion.li>
          ))}
        </ul>
      )}
      {exercises.length > EXERCISES_SHOWN && (
        <p className="text-sm text-muted-foreground">
          E mais {plural(exercises.length - EXERCISES_SHOWN, 'exercício', 'exercícios')}, na aba <Link to="/codigo">Código</Link>.
        </p>
      )}

      {(canAnswer || exercises.length === 1) && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* Every new question, now, due or not and past the daily goal. */}
          {canAnswer && (
            <Button className="w-full sm:flex-1" onClick={() => navigate('/revisao?novas=1')}>
              {questions === 1 ? 'Responder a nova' : `Responder as ${questions} novas`}
            </Button>
          )}
          {exercises.length === 1 && (
            <Button
              variant={canAnswer ? 'secondary' : 'default'}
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
