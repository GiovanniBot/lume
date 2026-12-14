import { COUNT_LIMITS, TEXT_LIMITS, type Profile as ProfileData, type Track } from '@lume/core';
import { BookOpenText, ChevronRight, NotebookPen, Settings as SettingsIcon, Signpost } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { Stepper } from '../../components/Stepper';
import { TextField } from '../../components/TextField';
import { ModuleChips } from '../../components/TrailCards';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { useJournalCount } from '../../data/useJournalCount';
import { useNotesCount } from '../../data/useNotesCount';
import { plural } from '../../lib/format';
import { currentTrail, trailName } from '../../lib/trails';
import { useSubmit } from '../../lib/useSubmit';
import { FlameCard } from './FlameCard';

/** Perfil: who the learner is as a student (the flame, name, what to study, daily goal, notes). Settings live in Configurações. */
export function Profile() {
  const store = useStore();
  const profile = useLoad(useCallback(() => store.getProfile(), [store]));
  if (profile.status === 'loading') return <TabSkeleton />;
  if (profile.status === 'error') return <LoadError onRetry={profile.reload} />;

  return (
    <Screen title="Perfil" area="profile" aside={<SettingsLink />} className="lg:max-w-[640px]">
      <FlameCard />
      <ProfileForm initial={profile.data} />
      <StudyTracksCard initial={profile.data.studyTracks} />
      <NotesRow />
      <JournalRow />
    </Screen>
  );
}

/** The gear beside the title: Configurações. */
function SettingsLink() {
  return (
    <Button asChild variant="ghost" size="icon" className="-mr-3 -mt-1 flex-none rounded-full text-muted-foreground hover:text-foreground">
      <Link to="/configuracoes" aria-label="Configurações" title="Configurações">
        <SettingsIcon size={22} aria-hidden />
      </Link>
    </Button>
  );
}

/** "O que estudar": the learner's trail (its name and modules) and the way to the Trilhas tab. */
function StudyTracksCard({ initial }: { initial: Track[] | null }) {
  const chosen = initial ?? [];
  const name = trailName(currentTrail(initial));
  return (
    <Card>
      <div className="flex flex-col gap-1">
        <h2>O que estudar</h2>
        <p className="font-semibold">{name ? `Trilha: ${name}` : 'Nenhuma trilha escolhida ainda.'}</p>
      </div>
      {chosen.length > 0 && <ModuleChips tracks={chosen} label="Módulos da sua trilha" />}
      <Button asChild variant="secondary" className="w-full">
        <Link to="/trilhas" className="no-underline">
          <Signpost size={18} aria-hidden />
          {chosen.length > 0 ? 'Trocar trilha' : 'Escolher trilha'}
        </Link>
      </Button>
    </Card>
  );
}

function ProfileForm({ initial }: { initial: ProfileData }) {
  const store = useStore();
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [dailyGoal, setDailyGoal] = useState(initial.dailyGoal);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useSubmit();

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    void run(async () => {
      await store.updateProfile({ displayName, dailyGoal });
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
        {error && <Notice tone="error">{error}</Notice>}
        {saved && <Notice tone="success">Pronto, salvo.</Notice>}
        <Button type="submit" className="w-full" loading={busy}>
          Salvar
        </Button>
      </form>
    </Card>
  );
}

/** "Anotações": the passages kept from the bases, as one row with the count. */
function NotesRow() {
  const count = useNotesCount();
  return (
    <Link to="/anotacoes" className="group block rounded-xl text-foreground no-underline">
      <span className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float md:px-6">
        <span className="grid size-10 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
          <NotebookPen size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Anotações</span>
          <span className="text-sm text-muted-foreground">
            {count > 0 ? `${plural(count, 'trecho guardado', 'trechos guardados')} das bases` : 'Os trechos que você guardar das bases.'}
          </span>
        </span>
        <ChevronRight size={20} className="flex-none text-muted-foreground" aria-hidden />
      </span>
    </Link>
  );
}

/** "Diário de estudo": what the agent and the tutor noted about the learner's study, as one row with the count. */
function JournalRow() {
  const count = useJournalCount();
  return (
    <Link to="/diario" className="group block rounded-xl text-foreground no-underline">
      <span className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float md:px-6">
        <span className="grid size-10 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
          <BookOpenText size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Diário de estudo</span>
          <span className="text-sm text-muted-foreground">
            {count > 0 ? `${plural(count, 'anotação', 'anotações')} que o seu agente lê` : 'O que o seu agente anota sobre o seu estudo.'}
          </span>
        </span>
        <ChevronRight size={20} className="flex-none text-muted-foreground" aria-hidden />
      </span>
    </Link>
  );
}
