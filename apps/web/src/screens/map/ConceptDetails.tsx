import { TRACK_META, type Concept, type Day, type Exercise, type Lesson, type Mastery, type MasteryColor } from '@lume/core';
import { chapterTitle } from '@lume/core/catalog';
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ExerciseRow } from '../../components/ExerciseRow';
import { MasteryDot } from '../../components/MasteryDot';
import { useStore } from '../../data/storeContext';
import { DEPTH_LABELS, DEPTH_MEANING, MASTERY_LABELS, MASTERY_MEANING, relativeDay } from '../../lib/format';

export interface ConceptInfo {
  concept: Concept;
  color: MasteryColor;
  questions: number;
  mastery: Mastery | undefined;
  /** Active coding exercises, unsolved first. */
  exercises: Exercise[];
  /** The concept's active base lesson, when the agent wrote one. */
  lesson?: Lesson;
}

interface ConceptDetailsProps {
  info: ConceptInfo;
  infos: ReadonlyMap<string, ConceptInfo>;
  today: Day;
  onSelect: (conceptId: string) => void;
}

/** The body of the concept sheet: where it lives, what it is, how it is going and what comes before. */
export function ConceptDetails({ info, infos, today, onSelect }: ConceptDetailsProps) {
  const { concept, color, questions, mastery, exercises, lesson } = info;
  const store = useStore();
  const prerequisites = concept.prerequisites.map((id) => infos.get(id)).filter((item) => item !== undefined);
  const chapter = chapterTitle(concept.track, concept.chapter);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-extrabold tracking-[0.08em] text-primary uppercase">
        {TRACK_META[concept.track].title}
        {/* A chapter named like the concept would only repeat the title above. */}
        {chapter !== concept.title && ` · ${chapter}`}
      </p>
      <p>{concept.summary}</p>

      {concept.depth && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Badge variant="outline">{DEPTH_LABELS[concept.depth]}</Badge>
          <span className="text-sm text-muted-foreground">{DEPTH_MEANING[concept.depth]}</span>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-lg bg-card px-4 py-3 [&>span]:mt-1.5">
        <MasteryDot color={color} size={12} />
        <div>
          <strong>{MASTERY_LABELS[color]}</strong>
          <p className="text-sm text-muted-foreground">{MASTERY_MEANING[color]}</p>
        </div>
      </div>
      {questions === 0 && (
        // Where questions come from: the agent (cloud) or a pack file (local).
        <Link
          to={store.mode === 'cloud' ? '/agente' : '/agente#pacote'}
          className="-mt-1 inline-flex min-h-11 items-center gap-2 self-start font-bold no-underline hover:underline"
        >
          {store.mode === 'cloud' ? 'Abrir o Agente' : 'Importar um pacote'}
          <ArrowRight size={18} aria-hidden />
        </Link>
      )}

      <dl className="grid grid-cols-3 gap-2">
        <Fact label="Acertos" value={mastery?.correctCount ?? 0} />
        <Fact label="Erros" value={mastery?.wrongCount ?? 0} />
        <Fact label="Perguntas" value={questions} />
      </dl>

      <p className="font-semibold">
        {questions === 0
          ? 'Sem revisão marcada: ainda não há perguntas.'
          : mastery
            ? `Próxima revisão ${relativeDay(mastery.dueOn, today)}.`
            : 'Ainda não revisado: entra na próxima revisão.'}
      </p>

      {lesson && (
        <section className="flex flex-col gap-2" aria-labelledby="concept-lesson">
          <h3 id="concept-lesson" className="text-sm tracking-[0.06em] text-muted-foreground uppercase">
            Base do conceito
          </h3>
          {/* Read on its own, outside the path: its back button returns to this sheet. */}
          <Link to={`/licao/${lesson.id}`} className="group block rounded-lg text-foreground no-underline">
            <span className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float">
              <span className="grid size-8 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
                <BookOpen size={16} />
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 leading-snug font-semibold">
                <span className="sr-only">Base do conceito: </span>
                {lesson.title}
              </span>
              <span className="flex-none">
                {lesson.readAt !== null ? <Badge variant="success">Lida</Badge> : <Badge variant="outline">Nova</Badge>}
              </span>
              <ChevronRight size={18} className="flex-none text-muted-foreground" aria-hidden />
            </span>
          </Link>
        </section>
      )}

      <section className="flex flex-col gap-2" aria-labelledby="concept-exercises">
        <h3 id="concept-exercises" className="text-sm tracking-[0.06em] text-muted-foreground uppercase">
          Exercícios de código
        </h3>
        {exercises.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum ainda. Peça ao seu agente um exercício sobre este conceito para praticar escrevendo código.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {exercises.map((exercise, index) => (
              <motion.li
                key={exercise.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1], delay: 0.05 + Math.min(index, 6) * 0.05 }}
              >
                <ExerciseRow exercise={exercise} />
              </motion.li>
            ))}
          </ul>
        )}
      </section>

      {prerequisites.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm tracking-[0.06em] text-muted-foreground uppercase">Vem antes</h3>
          <ul className="flex flex-wrap gap-2">
            {prerequisites.map((item) => (
              <li key={item.concept.id}>
                <button type="button" className={chipClass(item.color)} onClick={() => onSelect(item.concept.id)}>
                  <MasteryDot color={item.color} />
                  <span>
                    {item.concept.title}
                    {item.concept.track !== concept.track && (
                      <span className="font-normal text-muted-foreground"> · {TRACK_META[item.concept.track].title}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse items-center rounded-lg border border-border px-2 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}

/** A concept as a pill, its border tinted by mastery. */
function chipClass(color: MasteryColor) {
  return cn(
    'inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-left text-sm font-semibold text-foreground transition-[border-color,background-color] duration-200 ease-lume hover:border-muted-foreground',
    color === 'green' && 'border-mastery-green/35',
    color === 'yellow' && 'border-mastery-yellow/30',
    color === 'red' && 'border-mastery-red/30',
    color === 'grey' && 'text-muted-foreground',
  );
}
