import { TRACK_META, type Profile, type Track } from '@lume/core';
import { ArrowRight, Check, MapPin } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { MasteryBar } from '../../components/MasteryBar';
import { Screen } from '../../components/Screen';
import { LoadError, Notice } from '../../components/Status';
import { ModuleChips, TrailCard } from '../../components/TrailCards';
import { TrackPicker } from '../../components/TrackPicker';
import { useStore } from '../../data/storeContext';
import { useStudyData } from '../../data/studyDataContext';
import { emptyCounts } from '../../lib/mastery';
import { startedTracks } from '../../lib/trail';
import { currentTrail, inMapOrder, removedWithProgress, sameTracks, TRAILS, trailName, type Trail } from '../../lib/trails';
import { trackProgress } from '../../lib/tracks';
import { useSubmit } from '../../lib/useSubmit';

const TITLE = 'Trilhas';
const SUBTITLE = 'Escolha um caminho pronto ou monte o seu. Trocar de trilha não apaga nada do que você já fez.';

type Message = { tone: 'success' | 'error'; text: string };

/**
 * Trilhas (`/trilhas`, a tab): the learner's trail now, the ready-made trails to switch to and the modules to
 * customise it. Switching never deletes anything; it only changes `profile.studyTracks`. Nothing moves after the
 * first paint: the heading shows while loading, pills and buttons keep their room, and messages have their own line.
 */
export function Trails() {
  const data = useStudyData();
  const store = useStore();
  const ready = data.status === 'ready' ? data.data : undefined;
  const progress = useMemo(() => (ready ? trackProgress(ready.concepts, ready.questions, ready.mastery) : undefined), [ready]);
  const started = useMemo(() => (ready ? startedTracks(ready) : new Set<Track>()), [ready]);
  const [message, setMessage] = useState<Message | null>(null);

  if (data.status === 'loading') return <TrailsSkeleton />;
  if (data.status === 'error' || !ready || !progress) return <LoadError onRetry={data.reload} />;

  const chosen = ready.profile.studyTracks ?? [];
  const current = currentTrail(chosen);

  // Saves the choice in map order and puts it in the shared study data, so the Mapa and Hoje follow at once.
  async function save(tracks: readonly Track[], done: string) {
    const profile: Profile = await store.updateProfile({ studyTracks: inMapOrder(tracks) });
    if (data.status === 'ready') data.update((loaded) => ({ ...loaded, profile }));
    setMessage({ tone: 'success', text: done });
  }

  return (
    <Screen title={TITLE} subtitle={SUBTITLE} area="trails" className="lg:max-w-[1040px]">
      <NowCard tracks={chosen} name={trailName(current)} progress={progress} />

      <section className="mt-2 flex flex-col gap-3" aria-labelledby="trilhas-prontas">
        <div className="flex flex-col gap-1">
          <h2 id="trilhas-prontas" className="text-lg leading-[1.3]">
            Trilhas prontas
          </h2>
          {/* The line for "Pronto…" or an error is always there, so a message never pushes the cards. */}
          <div className="min-h-5">{message && <Notice tone={message.tone}>{message.text}</Notice>}</div>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {TRAILS.map((trail) => (
            <li key={trail.id} className="flex flex-col">
              <CatalogTrail
                trail={trail}
                concepts={trail.tracks.reduce((sum, track) => sum + progress[track].total, 0)}
                isCurrent={current.kind === 'catalog' && current.trail.id === trail.id}
                removing={removedWithProgress(chosen, trail.tracks, started)}
                onUse={() => save(trail.tracks, `Pronto: agora sua trilha é ${trail.title}.`)}
                onError={setMessage}
              />
            </li>
          ))}
        </ul>
      </section>

      <Customize key={chosen.join(',')} initial={chosen} onSave={(tracks) => save(tracks, 'Pronto, sua trilha foi salva.')} />

      <p className="text-sm text-muted-foreground">Novas trilhas chegam com o tempo. Volte aqui para ver o que há de novo.</p>
    </Screen>
  );
}

/** "Sua trilha agora": its name, its modules and how much of them is mastered. */
function NowCard({ tracks, name, progress }: { tracks: readonly Track[]; name: string | null; progress: ReturnType<typeof trackProgress> }) {
  const counts = emptyCounts();
  let total = 0;
  for (const track of tracks) {
    total += progress[track].total;
    for (const color of ['green', 'yellow', 'red', 'grey'] as const) counts[color] += progress[track].counts[color];
  }
  return (
    <Card tone="highlight">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm leading-[1.5] font-extrabold tracking-[0.08em] text-primary uppercase">Sua trilha agora</h2>
        <p className="text-lg leading-[1.3] font-bold">{name ?? 'Nenhuma ainda'}</p>
      </div>
      {tracks.length > 0 ? (
        <>
          <ModuleChips tracks={tracks} label="Módulos da sua trilha" collapse={false} />
          <div className="flex flex-col gap-2">
            <p className="font-semibold">
              <strong className="text-primary tabular-nums">{counts.green}</strong> de {total} conceitos dominados
            </p>
            <MasteryBar counts={counts} />
          </div>
          <Link to="/mapa" className="inline-flex min-h-11 items-center gap-1 self-start font-bold no-underline hover:underline">
            Ver no mapa
            <ArrowRight size={16} aria-hidden />
          </Link>
        </>
      ) : (
        <p className="text-muted-foreground">Escolha uma trilha pronta abaixo ou monte a sua.</p>
      )}
    </Card>
  );
}

interface CatalogTrailProps {
  trail: Trail;
  concepts: number;
  isCurrent: boolean;
  /** The modules with progress this trail would take out: a light confirmation names them first. */
  removing: Track[];
  onUse: () => Promise<void>;
  /** Puts a failed switch on the page's message line. */
  onError: (message: Message) => void;
}

/** A ready-made trail with "Usar esta trilha" (or "Atual"), confirming inline when it takes out modules with progress. */
function CatalogTrail({ trail, concepts, isCurrent, removing, onUse, onError }: CatalogTrailProps) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useSubmit();

  useEffect(() => {
    if (error) onError({ tone: 'error', text: error });
  }, [error, onError]);

  function use() {
    void run(async () => {
      await onUse();
      setConfirming(false);
    });
  }

  const pill = (
    <Badge>
      <MapPin size={14} aria-hidden />
      Atual
    </Badge>
  );

  return (
    <TrailCard trail={trail} concepts={concepts} pill={pill} lit={isCurrent}>
      {confirming && !isCurrent ? (
        <div className="flex flex-col gap-3 rounded-lg border border-dashed border-input/60 bg-background p-3" role="group" aria-label={`Trocar para ${trail.title}`}>
          <p className="text-sm">
            Sai da sua trilha: <strong>{removing.map((track) => TRACK_META[track].title).join(', ')}</strong>. Você continua de onde parou se voltar
            para eles.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={<Check size={16} aria-hidden />} loading={busy} onClick={use}>
              Confirmar
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        // Hidden, not removed, on the current trail: the card keeps its height.
        <Button
          variant="secondary"
          size="sm"
          className={cn('self-start', isCurrent && 'invisible')}
          loading={busy}
          onClick={() => (removing.length > 0 ? setConfirming(true) : use())}
        >
          Usar esta trilha
        </Button>
      )}
    </TrailCard>
  );
}

/** "Personalizar": every module, the chosen ones checked, and "Salvar" (a set that matches no trail is "Personalizada"). */
function Customize({ initial, onSave }: { initial: readonly Track[]; onSave: (tracks: Track[]) => Promise<void> }) {
  const [value, setValue] = useState<Track[]>([...initial]);
  const { busy, error, run } = useSubmit();
  const changed = !sameTracks(value, initial);
  return (
    <section className="mt-2 flex flex-col gap-3" aria-labelledby="trilhas-personalizar">
      <div className="flex flex-col gap-1">
        <h2 id="trilhas-personalizar" className="text-lg leading-[1.3]">
          Personalizar
        </h2>
        <p className="text-muted-foreground">Adicione ou tire módulos da sua trilha.</p>
      </div>
      <TrackPicker value={value} onChange={setValue} browse />
      <Button className="w-full sm:w-auto sm:self-start" disabled={!changed} loading={busy} onClick={() => void run(() => onSave(value))}>
        Salvar
      </Button>
      <div className="min-h-5">{error && <Notice tone="error">{error}</Notice>}</div>
    </section>
  );
}

/** While the study data loads: the real heading, and blocks shaped like the card and the trails, so nothing jumps. */
function TrailsSkeleton() {
  return (
    <div role="status">
      <Screen title={TITLE} subtitle={SUBTITLE} area="trails" className="lg:max-w-[1040px]">
        <Skeleton className="h-56" />
        <Skeleton className="mt-2 h-6 w-36 rounded-lg" />
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-60" />
          <Skeleton className="h-60" />
        </div>
      </Screen>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
