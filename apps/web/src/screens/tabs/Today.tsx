import { countDue, currentStreak, localDay, nextReviewDay } from '@lume/core';
import { ArrowRight, CalendarCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { LoadError, Loading } from '../../components/Status';
import { StreakFlame } from '../../components/StreakFlame';
import { useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/useStudyData';
import { plural, relativeDay } from '../../lib/format';
import styles from './Today.module.css';

export function Today() {
  const data = useStudyData();
  const mode = useStore().mode;
  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { profile, concepts, questions, mastery, studyDays } = data.data;
  const now = new Date();
  const today = localDay(now, profile.timezone);
  const streak = currentStreak(studyDays, now, profile.timezone);
  const due = countDue({ concepts, questions, mastery, today });
  const next = nextReviewDay(questions, mastery, today);
  const greeting = profile.displayName ? `Olá, ${profile.displayName.split(' ')[0]}` : 'Olá';

  return (
    <Screen title={greeting} subtitle={streakText(streak)} aside={<StreakFlame days={streak} />}>
      {questions.length === 0 ? (
        <NoQuestions mode={mode} />
      ) : due > 0 ? (
        <Card tone="glow">
          <p className={styles.count}>
            <strong>{due}</strong> {due === 1 ? 'conceito para revisar hoje' : 'conceitos para revisar hoje'}
          </p>
          <p className="muted">
            {due > profile.dailyGoal
              ? `Hoje vão ${profile.dailyGoal}, a sua meta diária. O resto fica para os próximos dias.`
              : 'Cabe na sua meta diária e leva poucos minutos.'}
          </p>
          {/* The review screen arrives in the next phase; the button says so instead of pretending. */}
          <Button block disabled>
            Começar
          </Button>
          <p className={styles.soon}>A revisão diária chega na próxima versão.</p>
        </Card>
      ) : (
        <Card>
          <span className={styles.icon} aria-hidden>
            <CalendarCheck size={28} />
          </span>
          <h2>Tudo em dia</h2>
          <p className="muted">{next ? `Próxima revisão ${relativeDay(next, today)}.` : 'Nada marcado por enquanto.'}</p>
        </Card>
      )}

      <Card tone="raised">
        <h3>Como o Lume funciona</h3>
        <ol className={styles.steps}>
          <li>Seu agente de IA conversa com você e cria perguntas sob medida.</li>
          <li>Todo dia você revisa alguns conceitos, mesmo sem internet.</li>
          <li>O que você já sabe aparece menos; o que ainda confunde volta mais cedo.</li>
        </ol>
      </Card>
    </Screen>
  );
}

function streakText(days: number): string {
  if (days === 0) return 'Revise hoje para acender sua sequência.';
  return `${plural(days, 'dia')} seguidos estudando.`;
}

function NoQuestions({ mode }: { mode: 'local' | 'cloud' }) {
  return (
    <Card tone="glow">
      <span className={styles.icon} aria-hidden>
        <Sparkles size={28} />
      </span>
      <h2>Ainda não há perguntas para você</h2>
      <p className="muted">
        {mode === 'cloud'
          ? 'Quem cria as perguntas é o seu agente (o Claude). Conecte ele ao Lume e peça para te ensinar um assunto.'
          : 'No modo local, as perguntas chegam num pacote: um arquivo do Lume com perguntas prontas. Importe um para começar.'}
      </p>
      <Link to="/agente" className={styles.cta}>
        {mode === 'cloud' ? 'Conectar o agente' : 'Importar um pacote'}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </Card>
  );
}
