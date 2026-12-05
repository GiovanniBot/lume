import { AREAS, localDay, masteryColor, type Concept, type Day, type Mastery, type MasteryColor } from '@lume/core';
import { useCallback, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Card } from '../../components/Card';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { Screen } from '../../components/Screen';
import { LoadError, Loading } from '../../components/Status';
import { useStudyData } from '../../data/useStudyData';
import { AREA_LABELS, MASTERY_LABELS, MASTERY_MEANING, relativeDay } from '../../lib/format';
import styles from './ConceptMap.module.css';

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
  if (data.status === 'loading') return <Loading />;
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
    <Screen title="Mapa" subtitle="Tudo o que dá para aprender aqui, do básico para cima.">
      <Card>
        <div className={styles.progressHeader}>
          <span>
            <strong>{counts.green}</strong> de {concepts.length} conceitos dominados
          </span>
          <span className="muted">{percent}%</span>
        </div>
        <MasteryBar counts={counts} />
        <ul className={styles.legend} aria-label="Legenda das cores">
          {LEGEND.map((color) => (
            <li key={color}>
              <MasteryDot color={color} />
              {MASTERY_LABELS[color]}
              <span className={styles.legendCount}>{counts[color]}</span>
            </li>
          ))}
        </ul>
      </Card>

      {AREAS.map((area) => {
        const inArea = concepts.filter((concept) => concept.area === area).sort((a, b) => a.position - b.position);
        if (inArea.length === 0) return null;
        return (
          <section key={area} className={styles.area} aria-labelledby={`area-${area}`}>
            <h2 id={`area-${area}`} className={styles.areaTitle}>
              {AREA_LABELS[area]}
              <span className="muted">{inArea.length}</span>
            </h2>
            <ul className={styles.concepts}>
              {inArea.map((concept) => {
                const color = infos.get(concept.id)!.color;
                return (
                  <li key={concept.id}>
                    <button
                      type="button"
                      className={styles.concept}
                      data-color={color}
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

      <BottomSheet open={selected !== undefined} title={selected?.concept.title ?? ''} onClose={close}>
        {selected && <ConceptDetails info={selected} infos={infos} today={today} onSelect={setSelectedId} />}
      </BottomSheet>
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
    <div className={styles.details}>
      <p className={styles.areaLabel}>{AREA_LABELS[concept.area]}</p>
      <p>{concept.summary}</p>

      <div className={styles.status} data-color={color}>
        <MasteryDot color={color} size={12} />
        <div>
          <strong>{MASTERY_LABELS[color]}</strong>
          <p className="muted">{MASTERY_MEANING[color]}</p>
        </div>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>Acertos</dt>
          <dd>{mastery?.correctCount ?? 0}</dd>
        </div>
        <div>
          <dt>Erros</dt>
          <dd>{mastery?.wrongCount ?? 0}</dd>
        </div>
        <div>
          <dt>Perguntas</dt>
          <dd>{questions}</dd>
        </div>
      </dl>

      <p className={styles.next}>
        {questions === 0
          ? 'Sem revisão marcada: ainda não há perguntas.'
          : mastery
            ? `Próxima revisão ${relativeDay(mastery.dueOn, today)}.`
            : 'Ainda não revisado: entra na próxima revisão.'}
      </p>

      {prerequisites.length > 0 && (
        <section className={styles.prerequisites}>
          <h3>Vem antes</h3>
          <ul className={styles.concepts}>
            {prerequisites.map((item) => (
              <li key={item.concept.id}>
                <button type="button" className={styles.concept} data-color={item.color} onClick={() => onSelect(item.concept.id)}>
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
