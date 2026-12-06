import { buildPath, pathProgress, stepHref, TRACK_META, type MasteryColor, type PathStep, type Track } from '@lume/core';
import { ArrowRight, BookOpen, CodeXml, ListChecks } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RequestBox } from '../../components/AgentRequest';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { NotesLink } from '../../components/NotesLink';
import { Screen } from '../../components/Screen';
import { LoadError, TabSkeleton } from '../../components/Status';
import { StudyTracksSheet } from '../../components/StudyTracksSheet';
import { useStudyData } from '../../data/studyDataContext';
import type { LoadedStudyData } from '../../data/useStudyData';
import { useFirstCelebration } from '../../lib/celebrated';
import { MASTERY_LABELS } from '../../lib/format';
import { emptyCounts, masteryColorOf } from '../../lib/mastery';
import { EASE_LUME } from '../../lib/motion';
import { PATH_START_REQUEST, PATH_STATE, pathCardTarget, pathMoreRequest, stepKindLabel, stepTitle } from '../../lib/path';
import { nextStudyConcept } from '../../lib/today';
import { trackRequest, trackTrails, type TrackTrail } from '../../lib/trail';
import { trackProgress, type TrackProgress } from '../../lib/tracks';
import { TrackCard } from './TrackCard';

const LEGEND: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

const TITLE = 'Sua trilha';
const SUBTITLE = 'O que você escolheu estudar, do começo ao fim.';

/** A card's entrance: rises in, the whole list within a quarter of a second. */
const rise = (delay = 0) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.2, delay, ease: EASE_LUME },
});

/**
 * Trilha (`/mapa`): the learner's chosen tracks as a sequence, with the study path inside. The total progress of
 * those tracks, the step to continue from (or the request for the agent), then each track with its state and what
 * is prepared there. Tracks not chosen are not listed (a direct `/mapa/<track>` still opens).
 */
export function TrackList() {
  const data = useStudyData();
  const [searchParams] = useSearchParams();
  const [choosing, setChoosing] = useState(false);
  // The choice saved here, so the list updates without reloading everything.
  const [savedTracks, setSavedTracks] = useState<Track[] | null | undefined>(undefined);
  const ready = data.status === 'ready' ? data.data : undefined;
  const progress = useMemo(() => (ready ? trackProgress(ready.concepts, ready.questions, ready.mastery) : undefined), [ready]);
  const steps = useMemo(() => (ready ? buildPath(ready) : []), [ready]);

  if (data.status === 'loading') return <TabSkeleton className="lg:max-w-[1120px]" />;
  if (data.status === 'error' || !ready || !progress) return <LoadError onRetry={data.reload} />;

  const studyTracks = savedTracks !== undefined ? savedTracks : ready.profile.studyTracks;
  const openChooser = () => setChoosing(true);
  const sheet = (
    <StudyTracksSheet open={choosing} initial={studyTracks} onClose={() => setChoosing(false)} onSaved={(profile) => setSavedTracks(profile.studyTracks)} />
  );
  const trails = trackTrails({ ...ready, studyTracks, colorOf: masteryColorOf(ready.questions, ready.mastery) }, steps);
  const mine = [...trails.keys()];

  if (mine.length === 0) {
    return (
      <Screen title={TITLE} subtitle={SUBTITLE} aside={<NotesLink />} className="lg:max-w-[1120px]">
        <motion.div {...rise()}>
          <Card tone="highlight" className="items-start">
            <LumeMascot state="curioso" size={80} />
            <p className="text-lg leading-[1.3] font-bold">Escolha o que você quer estudar para montar a sua trilha.</p>
            <Button icon={<ListChecks size={18} />} className="w-full sm:w-auto" onClick={openChooser}>
              Escolher trilhas
            </Button>
          </Card>
        </motion.div>
        {sheet}
      </Screen>
    );
  }

  const chosenData = { ...ready, profile: { ...ready.profile, studyTracks } };
  return (
    <Screen title={TITLE} subtitle={SUBTITLE} aside={<NotesLink />} className="lg:max-w-[1120px]">
      <motion.div {...rise()}>
        <TotalCard tracks={mine} progress={progress} steps={steps} onChoose={openChooser} />
      </motion.div>
      <motion.div {...rise(0.05)}>
        <ContinueCard data={chosenData} steps={steps} atEnd={searchParams.has('fim')} />
      </motion.div>

      <section className="mt-2 flex flex-col gap-3" aria-labelledby="tracks-mine">
        <h2 id="tracks-mine" className="text-lg leading-[1.3]">
          Suas trilhas
        </h2>
        <TrackGrid tracks={mine} progress={progress} trails={trails} requestOf={(track) => trackRequest(track, ready, steps)} />
      </section>

      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        Quer estudar outra coisa?
        <button type="button" className="min-h-11 font-bold text-foreground underline-offset-4 hover:underline" onClick={openChooser}>
          Escolher trilhas
        </button>
      </p>
      {sheet}
    </Screen>
  );
}

/** The chosen tracks' mastery in one bar, with "Escolher trilhas" and the path's progress. */
function TotalCard({ tracks, progress, steps, onChoose }: { tracks: readonly Track[]; progress: Record<Track, TrackProgress>; steps: readonly PathStep[]; onChoose: () => void }) {
  const counts = emptyCounts();
  let total = 0;
  for (const track of tracks) {
    total += progress[track].total;
    for (const color of LEGEND) counts[color] += progress[track].counts[color];
  }
  const percent = total > 0 ? Math.round((counts.green / total) * 100) : 0;
  const path = pathProgress(steps);
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 font-semibold">
        <span>
          <strong className="text-lg text-primary">{counts.green}</strong> de {total} conceitos da sua trilha dominados
          <span className="ml-2 text-muted-foreground">{percent}%</span>
        </span>
        <Button variant="secondary" size="sm" icon={<ListChecks size={18} />} onClick={onChoose}>
          Escolher trilhas
        </Button>
      </div>
      <MasteryBar counts={counts} />
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground" aria-label="Legenda das cores">
        {LEGEND.map((color) => (
          <li key={color} className="inline-flex items-center gap-2">
            <MasteryDot color={color} />
            {MASTERY_LABELS[color]}
            <span className="font-bold text-foreground tabular-nums">{counts[color]}</span>
          </li>
        ))}
      </ul>
      {path.total > 0 && (
        <p className="text-sm text-muted-foreground tabular-nums">
          Caminho: {path.done} de {path.total} {path.total === 1 ? 'passo feito' : 'passos feitos'}
        </p>
      )}
    </Card>
  );
}

/**
 * The screen's highlighted card: "Continuar de onde parei" (an unread reinforcement first, as on Hoje), or, with
 * nothing prepared or everything done, the request for the agent; `?fim=1` (the path bar after the last step) shows
 * the end card even when an earlier step is still open.
 */
function ContinueCard({ data, steps, atEnd }: { data: LoadedStudyData; steps: readonly PathStep[]; atEnd: boolean }) {
  const target = pathCardTarget(steps);
  if (target.kind === 'empty') {
    return (
      <Card tone="highlight">
        <LumeMascot state="curioso" size={80} />
        <h2 className="text-lg leading-[1.3]">Nada preparado ainda</h2>
        <p className="text-muted-foreground">Sua trilha começa quando o seu agente preparar a primeira base.</p>
        <RequestBox text={PATH_START_REQUEST} howTo />
      </Card>
    );
  }
  const pending = target.kind === 'done' ? undefined : target.step;
  if (!pending || atEnd) {
    const last = steps.at(-1)!;
    return <PathEnd endKey={`caminho-fim-${steps.length}-${stepHref(last)}`} request={pathMoreRequest(nextStudyConcept(data))} pending={pending} />;
  }

  const concept = data.concepts.find((item) => item.id === pending.conceptId);
  const Icon = pending.kind === 'lesson' ? BookOpen : CodeXml;
  const reinforcement = target.kind === 'reinforcement';
  return (
    <Card tone="highlight">
      <h2 className="text-base leading-[1.5] font-bold">Continuar de onde parei</h2>
      <div className="flex items-start gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
          <Icon size={20} />
        </span>
        <p className="flex min-w-0 flex-col">
          <span className="font-semibold">
            {reinforcement ? 'Reforço' : stepKindLabel(pending)} · {stepTitle(pending)}
          </span>
          <span className="text-sm text-muted-foreground">
            {reinforcement ? 'Seu agente preparou uma base sobre algo que você errou.' : concept && `${concept.title} · ${TRACK_META[concept.track].title}`}
          </span>
        </p>
      </div>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
        <Button asChild className="w-full sm:w-auto">
          <Link to={stepHref(pending)} state={PATH_STATE} className="no-underline">
            Continuar
          </Link>
        </Button>
        {concept && (
          <Link
            to={`/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}`}
            className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold no-underline hover:underline sm:self-center"
          >
            Ver na trilha
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>
    </Card>
  );
}

/** The end of what is ready: a light celebration (once per path end) and the request for the next steps. */
function PathEnd({ endKey, request, pending }: { endKey: string; request: string; pending: PathStep | undefined }) {
  const first = useFirstCelebration(endKey);
  return (
    <Card tone="highlight">
      <div className="flex items-center gap-4">
        <LumeMascot state="conquista" size={80} eventKey={endKey} motion={first ? 'auto' : 'off'} />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg leading-[1.3]">Você chegou ao fim do que está pronto.</h2>
          <p className="text-muted-foreground">Peça ao seu agente os próximos passos.</p>
        </div>
      </div>
      <RequestBox text={request} howTo />
      {/* A step skipped on the way is still open. */}
      {pending && (
        <Button asChild variant="secondary" className="w-full sm:w-auto sm:self-start">
          <Link to={stepHref(pending)} state={PATH_STATE} className="no-underline">
            Continuar de onde parei
          </Link>
        </Button>
      )}
    </Card>
  );
}

interface TrackGridProps {
  tracks: readonly Track[];
  progress: Record<Track, TrackProgress>;
  trails: ReadonlyMap<Track, TrackTrail>;
  requestOf: (track: Track) => string | undefined;
}

function TrackGrid({ tracks, progress, trails, requestOf }: TrackGridProps) {
  // The whole stagger stays within a quarter of a second.
  const step = 0.25 / Math.max(tracks.length, 1);
  return (
    <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {tracks.map((track, index) => {
        const trail = trails.get(track)!;
        return (
          <motion.li key={track} {...rise(index * step)}>
            <TrackCard track={track} progress={progress[track]} trail={trail} request={trail.ready === 0 ? requestOf(track) : undefined} />
          </motion.li>
        );
      })}
    </ol>
  );
}
