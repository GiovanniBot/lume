import { COUNT_LIMITS, TEXT_LIMITS, TRACK_META, type Profile as ProfileData, type Track } from '@lume/core';
import { Download, ListChecks, LogOut, Trash2 } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { Stepper } from '../../components/Stepper';
import { StudyTracksSheet } from '../../components/StudyTracksSheet';
import { TextField } from '../../components/TextField';
import { TimePicker } from '../../components/TimePicker';
import { useSession, useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { datedFilename, downloadJson } from '../../lib/download';
import { plural } from '../../lib/format';
import { TRACK_ICONS } from '../../lib/trackIcons';
import { useSubmit } from '../../lib/useSubmit';
import { syncReminder } from '../../reminder/notifications';
import { clearNewsDeviceData } from '../../news/seenStore';
import { clearEvolutionDeviceData } from '../../lib/evolutionStore';
import { clearTutorDeviceData } from '../../tutor/aiSettings';
import { AiSettingsCard } from './AiSettingsCard';
import { DeviceCard } from './DeviceCard';
import { FlameCard } from './FlameCard';
import { ReminderToggle } from './ReminderToggle';

export function Profile() {
  const store = useStore();
  const profile = useLoad(useCallback(() => store.getProfile(), [store]));
  if (profile.status === 'loading') return <TabSkeleton />;
  if (profile.status === 'error') return <LoadError onRetry={profile.reload} />;

  return (
    <Screen title="Perfil">
      {/* Wide screens: the settings on the left, data and account on the right. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <FlameCard />
          <StudyTracksCard initial={profile.data.studyTracks} />
          <ProfileForm initial={profile.data} />
          <DeviceCard />
        </div>
        <div className="flex flex-col gap-4 lg:gap-6">
          {/* Reloading remounts the form, so it shows the cleared profile. */}
          <AiSettingsCard />
          <DataCard onDeleted={profile.reload} />
          <AccountCard />
        </div>
      </div>
    </Screen>
  );
}

/** "O que estudar": the chosen tracks, and the sheet to change them. */
function StudyTracksCard({ initial }: { initial: Track[] | null }) {
  const [studyTracks, setStudyTracks] = useState(initial);
  const [open, setOpen] = useState(false);
  const chosen = studyTracks ?? [];

  return (
    <Card>
      <h2>O que estudar</h2>
      {chosen.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Trilhas escolhidas">
          {chosen.map((track) => {
            const Icon = TRACK_ICONS[track];
            return (
              <li key={track} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-raised px-3 py-1 text-sm font-semibold">
                <Icon size={16} className="text-primary" aria-hidden />
                {TRACK_META[track].title}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground">Nenhuma trilha escolhida ainda.</p>
      )}
      <Button variant="secondary" className="w-full" icon={<ListChecks size={18} />} onClick={() => setOpen(true)}>
        {chosen.length > 0 ? 'Mudar' : 'Escolher'}
      </Button>
      <StudyTracksSheet
        open={open}
        initial={studyTracks}
        onClose={() => setOpen(false)}
        onSaved={(profile) => setStudyTracks(profile.studyTracks)}
      />
    </Card>
  );
}

function ProfileForm({ initial }: { initial: ProfileData }) {
  const store = useStore();
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [dailyGoal, setDailyGoal] = useState(initial.dailyGoal);
  const [reminderTime, setReminderTime] = useState(initial.reminderTime ?? '');
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useSubmit();

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    void run(async () => {
      await store.updateProfile({ displayName, dailyGoal, reminderTime: reminderTime || null });
      await syncReminder(store);
      setSaved(true);
    });
  }

  return (
    <Card as="div">
      <form className="flex flex-col gap-6" onSubmit={submit} onChange={() => setSaved(false)}>
        <TextField
          label="Seu nome"
          placeholder="Como quer ser chamado?"
          autoComplete="given-name"
          maxLength={TEXT_LIMITS.displayName}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold">Meta diária</span>
          <Stepper
            label="Meta diária"
            value={dailyGoal}
            min={COUNT_LIMITS.dailyGoalMin}
            max={COUNT_LIMITS.dailyGoalMax}
            onChange={(value) => {
              setDailyGoal(value);
              setSaved(false);
            }}
            format={(value) => plural(value, 'conceito')}
          />
          <p className="text-sm text-muted-foreground">Quantos conceitos revisar por dia, no máximo.</p>
        </div>
        <TimePicker
          label="Lembrete"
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
        <Button type="submit" className="w-full" loading={busy}>
          Salvar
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
    <Card tone="raised">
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
