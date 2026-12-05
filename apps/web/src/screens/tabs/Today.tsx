import { ArrowRight, CalendarCheck, CheckCircle2, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { InstallHint } from '../../components/InstallHint';
import { SamplePackButton } from '../../components/SamplePackButton';
import { Screen } from '../../components/Screen';
import { LoadError, Loading, Notice } from '../../components/Status';
import { StreakFlame } from '../../components/StreakFlame';
import { WeekStrip } from '../../components/WeekStrip';
import type { DataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/useStudyData';
import { plural, relativeDay, samplePackMessage } from '../../lib/format';
import { planToday, type TodayPlan } from '../../lib/today';
import styles from './Today.module.css';

export function Today() {
  const data = useStudyData();
  const store = useStore();
  const [message, setMessage] = useState<string | null>(null);
  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;

  const { profile } = data.data;
  const plan = planToday(data.data, new Date());
  const greeting = profile.displayName ? `Olá, ${profile.displayName.split(' ')[0]}` : 'Olá';

  function onSampleLoaded(added: number) {
    setMessage(samplePackMessage(added));
    data.reload();
  }

  return (
    <Screen title={greeting} subtitle={streakText(plan.streak)} aside={<StreakFlame days={plan.streak} />}>
      {message && <Notice tone="success">{message}</Notice>}
      {!plan.hasQuestions ? (
        <NoQuestions store={store} onSampleLoaded={onSampleLoaded} />
      ) : plan.sessionSize > 0 ? (
        <DueCard plan={plan} dailyGoal={profile.dailyGoal} />
      ) : plan.due > 0 ? (
        <GoalMetCard plan={plan} />
      ) : (
        <UpToDateCard plan={plan} />
      )}

      {plan.hasQuestions && (
        <Card tone="raised">
          <div className={styles.weekHeader}>
            <h3>Últimos 7 dias</h3>
            <span className="muted">{plural(plan.week.filter((day) => day.studied).length, 'dia')} com revisão</span>
          </div>
          <WeekStrip days={plan.week} />
        </Card>
      )}

      <InstallHint />

      {!plan.hasQuestions && (
        <Card tone="raised">
          <h3>Como o Lume funciona</h3>
          <ol className={styles.steps}>
            <li>Seu agente de IA conversa com você e cria perguntas sob medida.</li>
            <li>Todo dia você revisa alguns conceitos, mesmo sem internet.</li>
            <li>O que você já sabe aparece menos; o que ainda confunde volta mais cedo.</li>
          </ol>
        </Card>
      )}
    </Screen>
  );
}

function streakText(days: number): string {
  if (days === 0) return 'Revise hoje para acender sua sequência.';
  return days === 1 ? '1 dia de estudo. Volte amanhã para manter a chama.' : `${days} dias seguidos estudando.`;
}

function DueCard({ plan, dailyGoal }: { plan: TodayPlan; dailyGoal: number }) {
  const navigate = useNavigate();
  const started = plan.done > 0;
  const total = plan.done + plan.sessionSize;
  return (
    <Card tone="glow">
      <p className={styles.count}>
        <strong>{plan.sessionSize}</strong>
        {started
          ? plan.sessionSize === 1
            ? 'conceito para fechar o dia'
            : 'conceitos para fechar o dia'
          : plan.sessionSize === 1
            ? 'conceito para revisar hoje'
            : 'conceitos para revisar hoje'}
      </p>
      {started ? (
        <div className={styles.today}>
          <div className={styles.todayLabel}>
            <span>Hoje</span>
            <span className="muted">
              {plan.done} de {total}
            </span>
          </div>
          <div className={styles.track} role="progressbar" aria-label="Revisão de hoje" aria-valuemin={0} aria-valuemax={total} aria-valuenow={plan.done}>
            <motion.div
              className={styles.fill}
              initial={{ width: 0 }}
              animate={{ width: `${(plan.done / total) * 100}%` }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            />
          </div>
        </div>
      ) : (
        <p className="muted">
          {plan.due > dailyGoal
            ? `Hoje vão ${dailyGoal}, a sua meta diária. O resto fica para os próximos dias.`
            : 'Leva poucos minutos.'}
        </p>
      )}
      <Button block onClick={() => navigate('/revisao')}>
        {started ? 'Continuar' : 'Começar'}
      </Button>
    </Card>
  );
}

function GoalMetCard({ plan }: { plan: TodayPlan }) {
  const navigate = useNavigate();
  return (
    <Card tone="glow">
      <span className={styles.icon} aria-hidden>
        <CheckCircle2 size={28} />
      </span>
      <h2>Meta de hoje cumprida</h2>
      <p className="muted">
        Você revisou {plural(plan.done, 'conceito')} hoje. Ainda {plan.due === 1 ? 'há 1 marcado' : `há ${plan.due} marcados`}; se
        quiser, dá para adiantar.
      </p>
      <Button block variant="secondary" onClick={() => navigate('/revisao?mais=1')}>
        Revisar mais
      </Button>
    </Card>
  );
}

function UpToDateCard({ plan }: { plan: TodayPlan }) {
  return (
    <Card>
      <span className={styles.icon} aria-hidden>
        <CalendarCheck size={28} />
      </span>
      <h2>{plan.done > 0 ? 'Revisão de hoje feita' : 'Tudo em dia'}</h2>
      <p className="muted">
        {plan.nextReview ? `Próxima revisão ${relativeDay(plan.nextReview, plan.today)}.` : 'Nada marcado por enquanto.'}
      </p>
    </Card>
  );
}

function NoQuestions({ store, onSampleLoaded }: { store: DataStore; onSampleLoaded: (added: number) => void }) {
  return (
    <Card tone="glow">
      <span className={styles.icon} aria-hidden>
        <Sparkles size={28} />
      </span>
      <h2>Ainda não há perguntas para você</h2>
      <p className="muted">
        {store.mode === 'cloud'
          ? 'Quem cria as perguntas é o seu agente (o Claude). Conecte ele ao Lume e peça para te ensinar um assunto.'
          : 'No modo local, as perguntas chegam num pacote: um arquivo do Lume com perguntas prontas. Para conhecer o app, carregue as de exemplo.'}
      </p>
      {store.mode === 'local' && <SamplePackButton store={store} onLoaded={onSampleLoaded} />}
      <Link to="/agente" className={styles.cta}>
        {store.mode === 'cloud' ? 'Conectar o agente' : 'Importar um pacote'}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </Card>
  );
}
