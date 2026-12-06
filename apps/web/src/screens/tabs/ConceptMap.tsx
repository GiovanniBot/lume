import { AREAS, localDay, masteryColor, type Concept, type Day, type Mastery, type MasteryColor } from '@lume/core';
import { useCallback, useState } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { DetailSheet } from '../../components/DetailSheet';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { Screen } from '../../components/Screen';
import { LoadError, TabSkeleton } from '../../components/Status';
import { useStudyData } from '../../data/useStudyData';
import { AREA_LABELS, MASTERY_LABELS, MASTERY_MEANING, relativeDay } from '../../lib/format';

const LEGEND: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

interface ConceptInfo {
  concept: Concept;
  color: MasteryColor;
  questions: number;
  mastery: Mastery | undefined;
}

export function ConceptMap() {
  const data = useStudyData();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const close = useCallback(() => setSelectedId(null), []);
  if (data.status === 'loading') return <TabSkeleton />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { profile, concepts, questions, mastery } = data.data;
  const today = localDay(new Date(), profile.timezone);
  const questionCount = new Map<string, number>();
  for (const question of questions) questionCount.set(question.conceptId, (questionCount.get(question.conceptId) ?? 0) + 1);
  const masteryByConcept = new Map(mastery.map((row) => [row.conceptId, row]));

  const infos = new Map<string, ConceptInfo>(
    concepts.map((concept) => {
      const count = questionCount.get(concept.id) ?? 0;
      const row = masteryByConcept.get(concept.id);
      return [concept.id, { concept, questions: count, mastery: row, color: masteryColor(count, row?.box) }];
    }),
  );

  const counts: Record<MasteryColor, number> = { green: 0, yellow: 0, red: 0, grey: 0 };
  for (const info of infos.values()) counts[info.color] += 1;
  const percent = concepts.length > 0 ? Math.round((counts.green / concepts.length) * 100) : 0;
  const selected = selectedId ? infos.get(selectedId) : undefined;

  return (
    <Screen title="Mapa" subtitle="Tudo o que dá para aprender aqui, do básico para cima." className="lg:max-w-[1120px]">
      <Card>
        <div className="flex items-baseline justify-between font-semibold">
          <span>
            <strong className="text-lg text-primary">{counts.green}</strong> de {concepts.length} conceitos dominados
          </span>
          <span className="text-muted-foreground">{percent}%</span>
        </div>
        <MasteryBar counts={counts} />
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground" aria-label="Legenda das cores">
          {LEGEND.map((color) => (
            <li key={color} className="inline-flex items-center gap-2">
              <MasteryDot color={color} />
              {MASTERY_LABELS[color]}
              <span className="font-bold text-foreground tabular-nums">{counts[color]}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Tablets and wider: the areas flow in columns, each one a card. */}
      <div className="flex flex-col gap-4 md:block md:columns-2 md:gap-4 lg:columns-3">
        {AREAS.map((area) => {
          const inArea = concepts.filter((concept) => concept.area === area).sort((a, b) => a.position - b.position);
          if (inArea.length === 0) return null;
          return (
            <section
              key={area}
              className="mt-2 flex flex-col gap-3 md:mt-0 md:mb-4 md:break-inside-avoid md:rounded-xl md:border md:border-border md:bg-card md:p-5"
              aria-labelledby={`area-${area}`}
            >
              <h2 id={`area-${area}`} className="flex items-baseline gap-2 text-base leading-[1.3] tracking-[0.08em] uppercase">
                {AREA_LABELS[area]}
                <span className="text-sm leading-[1.3] tracking-normal text-muted-foreground">{inArea.length}</span>
              </h2>
              <ul className="flex flex-wrap gap-2">
                {inArea.map((concept) => {
                  const color = infos.get(concept.id)!.color;
                  return (
                    <li key={concept.id}>
                      <button
                        type="button"
                        className={chipClass(color)}
                        onClick={() => setSelectedId(concept.id)}
                        aria-label={`${concept.title}: ${MASTERY_LABELS[color]}`}
                      >
                        <MasteryDot color={color} />
                        {concept.title}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <DetailSheet open={selected !== undefined} title={selected?.concept.title ?? ''} onClose={close}>
        {selected && <ConceptDetails info={selected} infos={infos} today={today} onSelect={setSelectedId} />}
      </DetailSheet>
    </Screen>
  );
}

interface ConceptDetailsProps {
  info: ConceptInfo;
  infos: ReadonlyMap<string, ConceptInfo>;
  today: Day;
  onSelect: (conceptId: string) => void;
}

function ConceptDetails({ info, infos, today, onSelect }: ConceptDetailsProps) {
  const { concept, color, questions, mastery } = info;
  const prerequisites = concept.prerequisites.map((id) => infos.get(id)).filter((item) => item !== undefined);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-extrabold tracking-[0.08em] text-primary uppercase">{AREA_LABELS[concept.area]}</p>
      <p>{concept.summary}</p>

      <div className="flex items-start gap-3 rounded-lg bg-card px-4 py-3 [&>span]:mt-1.5">
        <MasteryDot color={color} size={12} />
        <div>
          <strong>{MASTERY_LABELS[color]}</strong>
          <p className="text-sm text-muted-foreground">{MASTERY_MEANING[color]}</p>
        </div>
      </div>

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
                  {item.concept.title}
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
    'inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground transition-[border-color,background-color] duration-200 ease-lume hover:border-muted-foreground',
    color === 'green' && 'border-mastery-green/35',
    color === 'yellow' && 'border-mastery-yellow/30',
    color === 'red' && 'border-mastery-red/30',
    color === 'grey' && 'text-muted-foreground',
  );
}
