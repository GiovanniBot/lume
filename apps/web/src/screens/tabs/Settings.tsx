import { ChevronRight, Download, ExternalLink, LogOut, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { TimePicker } from '../../components/TimePicker';
import { AGENT_PATH } from '../../components/tabs';
import type { DataStore } from '../../data/DataStore';
import { useSession, useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/studyDataContext';
import { useLoad } from '../../data/useLoad';
import { AGENT_STATUS_TEXT, agentStatus } from '../../lib/agentSetup';
import { datedFilename, downloadJson } from '../../lib/download';
import { KIND_TINTS } from '../../lib/identity';
import { useSubmit } from '../../lib/useSubmit';
import { syncReminder } from '../../reminder/notifications';
import { clearNewsDeviceData } from '../../news/seenStore';
import { clearEvolutionDeviceData } from '../../lib/evolutionStore';
import { clearTutorDeviceData } from '../../tutor/aiSettings';
import { AiSettingsCard } from './AiSettingsCard';
import { DeviceCard } from './DeviceCard';
import { ReminderToggle } from './ReminderToggle';

/**
 * `/configuracoes`: how the app works for the learner, apart from who they are (Perfil). An inner screen of the
 * Perfil tab on phones, a sidebar destination on desktop: the agent first, then the reminder, appearance, the AI key,
 * their data, the account and links about the app.
 */
export function Settings() {
  const store = useStore();
  const profile = useLoad(useCallback(() => store.getProfile(), [store]));
  if (profile.status === 'loading') return <TabSkeleton />;
  if (profile.status === 'error') return <LoadError onRetry={profile.reload} />;

  return (
    <Screen title="Configurações" area="settings" back={{ to: '/perfil', label: 'Perfil' }}>
      <AgentRow store={store} />
      {/* Wide screens: the app's settings on the left, data, account and links on the right. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          {/* Reloading (after "Apagar meus dados") remounts the reminder, so it shows the cleared time. */}
          <ReminderCard key={profile.data.reminderTime ?? ''} initial={profile.data.reminderTime} />
          <DeviceCard />
          <AiSettingsCard />
        </div>
        <div className="flex flex-col gap-4 lg:gap-6">
          <DataCard onDeleted={profile.reload} />
          <AccountCard />
          <AboutCard />
        </div>
      </div>
    </Screen>
  );
}

/** "Seu agente de IA": whether it is set up, and "Configurar" to its screen. The first and most important setting. */
function AgentRow({ store }: { store: DataStore }) {
  const data = useStudyData();
  const tokens = useLoad(useCallback(async () => (store.mode === 'cloud' ? store.listAgentTokens() : []), [store]));
  const ready = data.status === 'ready' ? data.data : undefined;
  const status = ready
    ? agentStatus({
        mode: store.mode,
        questions: ready.questions.length,
        lessons: ready.lessons.length,
        exercises: ready.exercises.length,
        tokens: tokens.status === 'ready' ? tokens.data : undefined,
      })
    : null;
  return (
    <Card as="section" aria-labelledby="settings-agent" className="gap-4 md:flex-row md:items-center">
      {/* The agent's own colour, as on its screen. */}
      <span className={cn('grid size-12 flex-none place-items-center rounded-xl', KIND_TINTS.agent.soft, KIND_TINTS.agent.mark)} aria-hidden>
        <Sparkles size={24} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="settings-agent">Seu agente de IA</h2>
        {/* Holds its line while loading, so nothing moves. */}
        <p className="min-h-6 text-muted-foreground">{status ? AGENT_STATUS_TEXT[status] : ''}</p>
      </div>
      <Button asChild variant="secondary" className="w-full md:w-auto">
        <Link to={AGENT_PATH} className="no-underline">
          Configurar
          <ChevronRight size={18} aria-hidden />
        </Link>
      </Button>
    </Card>
  );
}

/** "Lembrete": the time to study and the device notification, with its own "Salvar". */
function ReminderCard({ initial }: { initial: string | null }) {
  const store = useStore();
  const [reminderTime, setReminderTime] = useState(initial ?? '');
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useSubmit();

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    void run(async () => {
      await store.updateProfile({ reminderTime: reminderTime || null });
      await syncReminder(store);
      setSaved(true);
    });
  }

  return (
    <Card as="div">
      <form className="flex flex-col gap-6" onSubmit={submit} aria-labelledby="settings-reminder">
        <h2 id="settings-reminder">Lembrete</h2>
        <TimePicker
          label="Horário"
          value={reminderTime}
          onChange={(time) => {
            setReminderTime(time);
            setSaved(false);
          }}
          hint="O horário em que você prefere revisar."
        />
        <ReminderToggle
          reminderTime={reminderTime}
          saveTime={() => store.updateProfile({ reminderTime: reminderTime || null }).then(() => undefined)}
        />
        {error && <Notice tone="error">{error}</Notice>}
        {saved && <Notice tone="success">Pronto, salvo.</Notice>}
        <Button type="submit" variant="secondary" className="w-full" loading={busy}>
          Salvar lembrete
        </Button>
      </form>
    </Card>
  );
}

function DataCard({ onDeleted }: { onDeleted: () => void }) {
  const store = useStore();
  const [confirming, setConfirming] = useState(false);
  const exporting = useSubmit();
  const deleting = useSubmit();

  async function remove() {
    const ok = await deleting.run(async () => {
      await store.deleteMyData();
      // The tutor's key and conversations, and what was seen of the news, live on the device, apart from the study data.
      clearEvolutionDeviceData();
      await Promise.all([clearTutorDeviceData(), clearNewsDeviceData()]);
    });
    setConfirming(false);
    if (ok) onDeleted();
  }

  return (
    <Card>
      <h2>Seus dados</h2>
      <p className="text-muted-foreground">
        {store.mode === 'local'
          ? 'Tudo fica guardado só neste aparelho. Baixe uma cópia para guardar ou levar para outro lugar.'
          : 'Baixe uma cópia de tudo o que o Lume guarda sobre você, num arquivo JSON.'}
      </p>
      <Button
        variant="secondary"
        className="w-full"
        icon={<Download size={18} />}
        loading={exporting.busy}
        onClick={() => exporting.run(async () => downloadJson(datedFilename('lume-meus-dados'), await store.exportMyData()))}
      >
        Exportar meus dados
      </Button>
      {exporting.error && <Notice tone="error">{exporting.error}</Notice>}
      <Button variant="destructive" className="w-full" icon={<Trash2 size={18} />} onClick={() => setConfirming(true)}>
        Apagar meus dados
      </Button>
      {deleting.error && <Notice tone="error">{deleting.error}</Notice>}
      <ConfirmDialog
        open={confirming}
        title="Apagar todos os seus dados?"
        description={
          store.mode === 'local'
            ? 'Perguntas, progresso, sequência, anotações, perfil e as conversas com o tutor vão sumir deste aparelho. Não dá para desfazer.'
            : 'Perguntas, progresso, sequência, diário, anotações, chaves do agente e as conversas com o tutor vão sumir. Sua conta continua existindo. Não dá para desfazer.'
        }
        confirmLabel="Apagar tudo"
        busy={deleting.busy}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  );
}

function AccountCard() {
  const store = useStore();
  const session = useSession();
  const email = session.status === 'signedIn' ? session.user.email : null;
  const { busy, run } = useSubmit();

  return (
    <Card>
      <h2>Conta</h2>
      <p className="text-muted-foreground">
        {store.mode === 'local' ? 'Modo local, sem conta. Ao sair, seus dados continuam aqui para a próxima vez; só a chave de IA e as conversas com o tutor são apagadas.' : `Conectado como ${email ?? 'você'}.`}
      </p>
      <Button variant="secondary" className="w-full" icon={<LogOut size={18} />} loading={busy} onClick={() =>
          run(async () => {
            // The AI key is a credential: it never outlives the session on this device. What was seen of the
            // news goes too, so the next one to sign in here starts fresh.
            clearEvolutionDeviceData();
            await Promise.all([clearTutorDeviceData(), clearNewsDeviceData()]);
            await store.signOut();
          })
        }>
        Sair
      </Button>
    </Card>
  );
}

/** "Sobre": the privacy and terms pages (static, outside the app). */
function AboutCard() {
  return (
    <Card tone="raised">
      <h2>Sobre</h2>
      <ul className="flex flex-col">
        {[
          { href: '/privacidade/', label: 'Privacidade' },
          { href: '/termos/', label: 'Termos de uso' },
        ].map(({ href, label }) => (
          <li key={href}>
            <a href={href} className="inline-flex min-h-11 items-center gap-2 font-bold no-underline hover:underline">
              {label}
              <ExternalLink size={16} className="text-muted-foreground" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}
