import { stepHref, stepKey, TRACK_META, type Concept, type Day, type Mastery, type MasteryColor, type PathStep } from '@lume/core';
import { chapterTitle } from '@lume/core/catalog';
import { ArrowRight, ChevronRight, MessageSquarePlus } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { RequestBox, RequestDisclosure } from '../../components/AgentRequest';
import { ExerciseRow } from '../../components/ExerciseRow';
import { KindIcon } from '../../components/KindIcon';
import { MasteryDot } from '../../components/MasteryDot';
import { ModuleIcon } from '../../components/ModuleIcon';
import { ReinforceBadge } from '../../components/ReinforceBadge';
import { useStore } from '../../data/storeContext';
import { DEPTH_LABELS, DEPTH_MEANING, MASTERY_LABELS, MASTERY_MEANING, relativeDay } from '../../lib/format';
import { MODULE_TINTS } from '../../lib/identity';
import { conceptRequest, exerciseRequest, lessonRequest, PATH_STATE } from '../../lib/path';
import { missingHalf, type ConceptMarks } from '../../lib/trail';

export interface ConceptInfo {
  concept: Concept;
  color: MasteryColor;
  questions: number;
  mastery: Mastery | undefined;
  /** Its steps on the path (its base, then its exercises), in path order. */
  steps: PathStep[];
  marks: ConceptMarks;
}

interface ConceptDetailsProps {
  info: ConceptInfo;
  infos: ReadonlyMap<string, ConceptInfo>;
  today: Day;
  onSelect: (conceptId: string) => void;
}

/** The body of the concept sheet: where it lives, what it is, how it is going and what comes before. */
export function ConceptDetails({ info, infos, today, onSelect }: ConceptDetailsProps) {
  const { concept, color, questions, mastery, steps, marks } = info;
  const store = useStore();
  const prerequisites = concept.prerequisites.map((id) => infos.get(id)).filter((item) => item !== undefined);
  const chapter = chapterTitle(concept.track, concept.chapter);

  return (
    <div className="flex flex-col gap-4">
      {/* Where it lives, in its module's colour, beside its logo. */}
      <p className={cn('flex items-center gap-2 text-sm font-extrabold tracking-[0.08em] uppercase', MODULE_TINTS[concept.track].ink)}>
        <ModuleIcon track={concept.track} size={16} variant="bare" />
        <span>
          {TRACK_META[concept.track].title}
          {/* A chapter named like the concept would only repeat the title above. */}
          {chapter !== concept.title && ` · ${chapter}`}
        </span>
      </p>
      <p>{concept.summary}</p>

      {concept.depth && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Badge variant="outline">{DEPTH_LABELS[concept.depth]}</Badge>
          <span className="text-sm text-muted-foreground">{DEPTH_MEANING[concept.depth]}</span>
        </div>
      )}

      <StudySection concept={concept} steps={steps} marks={marks} />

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
          to={store.mode === 'cloud' ? '/configuracoes/agente' : '/configuracoes/agente#pacote'}
          className="-mt-1 inline-flex min-h-11 items-center gap-2 self-start font-bold no-underline hover:underline"
        >
          {store.mode === 'cloud' ? 'Configurar o agente' : 'Importar um pacote'}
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

/**
 * "Estudar este conceito": its base and exercises in path order (each opens in path mode), "Começar" / "Continuar"
 * for the first step not done, and the request for whatever the agent has not prepared yet.
 */
function StudySection({ concept, steps, marks }: { concept: Concept; steps: readonly PathStep[]; marks: ConceptMarks }) {
  const missing = missingHalf(marks);
  const first = steps.find((step) => !step.done);
  return (
    <section className="flex flex-col gap-2" aria-labelledby="concept-study">
      <h3 id="concept-study" className="text-sm tracking-[0.06em] text-muted-foreground uppercase">
        Estudar este conceito
      </h3>
      {missing === 'all' ? (
        <>
          <p className="text-sm text-muted-foreground">Seu agente ainda não preparou este conceito.</p>
          <RequestBox text={conceptRequest(concept.title)} />
        </>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {steps.map((step, index) => (
              <motion.li
                key={stepKey(step)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1], delay: 0.05 + Math.min(index, 6) * 0.05 }}
              >
                {step.kind === 'lesson' ? <LessonRow step={step} /> : <ExerciseRow exercise={step.exercise} state={PATH_STATE} />}
              </motion.li>
            ))}
          </ul>
          {missing && (
            <RequestDisclosure
              label={missing === 'exercise' ? 'Sem exercício ainda: peça um ao seu agente' : 'Sem base ainda: peça ao seu agente'}
              icon={<MessageSquarePlus size={16} aria-hidden />}
              request={missing === 'exercise' ? exerciseRequest(concept.title) : lessonRequest(concept.title)}
            />
          )}
          {first && (
            <Button asChild className="mt-1 w-full sm:w-auto sm:self-start">
              <Link to={stepHref(first)} state={PATH_STATE} className="no-underline">
                {steps.some((step) => step.done) ? 'Continuar' : 'Começar'}
              </Link>
            </Button>
          )}
        </>
      )}
    </section>
  );
}

/** The concept's base as a row like `ExerciseRow`: its title, "Reforço" when written after a mistake, "Nova" / "Lida". */
function LessonRow({ step }: { step: Extract<PathStep, { kind: 'lesson' }> }) {
  const { lesson } = step;
  return (
    <Link to={stepHref(step)} state={PATH_STATE} className="group block rounded-lg text-foreground no-underline">
      <span className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float">
        <KindIcon kind="lesson" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 leading-snug font-semibold">{lesson.title}</span>
          <span className="truncate text-sm text-muted-foreground">Base</span>
        </span>
        <span className="flex flex-none flex-wrap justify-end gap-1">
          {lesson.reason === 'reinforcement' && <ReinforceBadge />}
          {step.done ? <Badge variant="success">Lida</Badge> : <Badge variant="outline">Nova</Badge>}
        </span>
        <ChevronRight size={18} className="flex-none text-muted-foreground" aria-hidden />
      </span>
    </Link>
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
