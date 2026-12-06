import { COUNT_LIMITS, TEXT_LIMITS, TRACK_META, type Profile as ProfileData, type Track } from '@lume/core';
import { ChevronRight, ListChecks, NotebookPen, Settings as SettingsIcon } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { Stepper } from '../../components/Stepper';
import { StudyTracksSheet } from '../../components/StudyTracksSheet';
import { TextField } from '../../components/TextField';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { useNotesCount } from '../../data/useNotesCount';
import { plural } from '../../lib/format';
import { TRACK_ICONS } from '../../lib/trackIcons';
import { useSubmit } from '../../lib/useSubmit';
import { FlameCard } from './FlameCard';

/** Perfil: who the learner is as a student (the flame, name, what to study, daily goal, notes). Settings live in Configurações. */
export function Profile() {
  const store = useStore();
  const profile = useLoad(useCallback(() => store.getProfile(), [store]));
  if (profile.status === 'loading') return <TabSkeleton />;
  if (profile.status === 'error') return <LoadError onRetry={profile.reload} />;

  return (
    <Screen title="Perfil" aside={<SettingsLink />} className="lg:max-w-[640px]">
      <FlameCard />
      <ProfileForm initial={profile.data} />
      <StudyTracksCard initial={profile.data.studyTracks} />
      <NotesRow />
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
