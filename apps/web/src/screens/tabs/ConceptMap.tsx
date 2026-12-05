import { AREAS, masteryColor, type Concept, type MasteryColor } from '@lume/core';
import { motion } from 'motion/react';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { LoadError, Loading } from '../../components/Status';
import { useStudyData } from '../../data/useStudyData';
import { AREA_LABELS } from '../../lib/format';
import styles from './ConceptMap.module.css';

const LEGEND: { color: MasteryColor; label: string }[] = [
  { color: 'grey', label: 'Sem perguntas' },
  { color: 'red', label: 'Começando' },
  { color: 'yellow', label: 'Firmando' },
  { color: 'green', label: 'Dominado' },
];

export function ConceptMap() {
  const data = useStudyData();
  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { concepts, questions, mastery } = data.data;
  const questionCount = new Map<string, number>();
  for (const question of questions) questionCount.set(question.conceptId, (questionCount.get(question.conceptId) ?? 0) + 1);
  const boxByConcept = new Map(mastery.map((row) => [row.conceptId, row.box]));
  const colorOf = (concept: Concept) => masteryColor(questionCount.get(concept.id) ?? 0, boxByConcept.get(concept.id));

  const mastered = concepts.filter((concept) => colorOf(concept) === 'green').length;
  const progress = concepts.length > 0 ? mastered / concepts.length : 0;

  return (
    <Screen title="Mapa" subtitle="Tudo o que dá para aprender aqui, do básico para cima.">
      <Card>
        <div className={styles.progressHeader}>
          <span>
            <strong>{mastered}</strong> de {concepts.length} conceitos dominados
          </span>
          <span className="muted">{Math.round(progress * 100)}%</span>
        </div>
        <div className={styles.track} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <motion.div
            className={styles.fill}
            initial={{ width: 0 }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </div>
        <ul className={styles.legend} aria-label="Legenda das cores">
          {LEGEND.map(({ color, label }) => (
            <li key={color}>
              <span className={styles.dot} data-color={color} aria-hidden />
              {label}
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
              {inArea.map((concept) => (
                <li key={concept.id} className={styles.concept} data-color={colorOf(concept)} title={concept.summary}>
                  <span className={styles.dot} data-color={colorOf(concept)} aria-hidden />
                  {concept.title}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Screen>
  );
}
