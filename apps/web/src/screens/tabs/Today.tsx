import { ArrowRight, CalendarCheck, CheckCircle2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { InstallHint } from '../../components/InstallHint';
import { SamplePackButton } from '../../components/SamplePackButton';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { StreakFlame } from '../../components/StreakFlame';
import { WeekStrip } from '../../components/WeekStrip';
import type { DataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/useStudyData';
import { plural, relativeDay, samplePackMessage } from '../../lib/format';
import { planToday, type TodayPlan } from '../../lib/today';

export function Today() {
  const data = useStudyData();
  const store = useStore();
  const [message, setMessage] = useState<string | null>(null);
  if (data.status === 'loading') return <TabSkeleton />;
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
          <div className="flex items-baseline justify-between gap-3 text-sm font-bold">
            <h3>Últimos 7 dias</h3>
            <span className="text-muted-foreground">{plural(plan.week.filter((day) => day.studied).length, 'dia')} com revisão</span>
          </div>
          <WeekStrip days={plan.week} />
        </Card>
      )}

      <InstallHint />

      {!plan.hasQuestions && (
        <Card tone="raised">
          <h3>Como o Lume funciona</h3>
          <ol className="flex list-decimal flex-col gap-2 pl-6 text-muted-foreground marker:font-extrabold marker:text-primary">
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
      <p className="text-lg leading-[1.3] font-bold">
        <strong className="block text-[3rem] leading-none text-primary">{plan.sessionSize}</strong>
        {started
          ? plan.sessionSize === 1
            ? 'conceito para fechar o dia'
            : 'conceitos para fechar o dia'
          : plan.sessionSize === 1
            ? 'conceito para revisar hoje'
            : 'conceitos para revisar hoje'}
      </p>
      {started ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 text-sm font-bold">
            <span>Hoje</span>
            <span className="text-muted-foreground">
              {plan.done} de {total}
            </span>
          </div>
          <Progress aria-label="Revisão de hoje" value={plan.done} max={total} indicatorClassName="duration-600" />
        </div>
      ) : (
        <p className="text-muted-foreground">
          {plan.due > dailyGoal
            ? `Hoje vão ${dailyGoal}, a sua meta diária. O resto fica para os próximos dias.`
            : 'Leva poucos minutos.'}
        </p>
      )}
      <Button className="w-full" onClick={() => navigate('/revisao')}>
        {started ? 'Continuar' : 'Começar'}
      </Button>
    </Card>
  );
}

function GoalMetCard({ plan }: { plan: TodayPlan }) {
  const navigate = useNavigate();
  return (
    <Card tone="glow">
      <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
        <CheckCircle2 size={28} />
      </span>
      <h2>Meta de hoje cumprida</h2>
      <p className="text-muted-foreground">
        Você revisou {plural(plan.done, 'conceito')} hoje. Ainda {plan.due === 1 ? 'há 1 marcado' : `há ${plan.due} marcados`}; se
        quiser, dá para adiantar.
      </p>
      <Button className="w-full" variant="secondary" onClick={() => navigate('/revisao?mais=1')}>
        Revisar mais
      </Button>
    </Card>
  );
}

function UpToDateCard({ plan }: { plan: TodayPlan }) {
  return (
    <Card>
      <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
        <CalendarCheck size={28} />
      </span>
      <h2>{plan.done > 0 ? 'Revisão de hoje feita' : 'Tudo em dia'}</h2>
      <p className="text-muted-foreground">
        {plan.nextReview ? `Próxima revisão ${relativeDay(plan.nextReview, plan.today)}.` : 'Nada marcado por enquanto.'}
      </p>
    </Card>
  );
}

function NoQuestions({ store, onSampleLoaded }: { store: DataStore; onSampleLoaded: (added: number) => void }) {
  return (
    <Card tone="glow">
      <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
        <Sparkles size={28} />
      </span>
      <h2>Ainda não há perguntas para você</h2>
      <p className="text-muted-foreground">
        {store.mode === 'cloud'
          ? 'Quem cria as perguntas é o seu agente (o Claude). Conecte ele ao Lume e peça para te ensinar um assunto.'
          : 'No modo local, as perguntas chegam num pacote: um arquivo do Lume com perguntas prontas. Para conhecer o app, carregue as de exemplo.'}
      </p>
      {store.mode === 'local' && <SamplePackButton store={store} onLoaded={onSampleLoaded} />}
      <Link to="/agente" className="inline-flex items-center gap-2 self-start font-bold no-underline hover:underline">
        {store.mode === 'cloud' ? 'Conectar o agente' : 'Importar um pacote'}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </Card>
  );
}
