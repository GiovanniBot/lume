import type { MasteryColor, Track } from '@lume/core';
import { ListChecks } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { Screen } from '../../components/Screen';
import { LoadError, TabSkeleton } from '../../components/Status';
import { StudyTracksSheet } from '../../components/StudyTracksSheet';
import { useStudyData } from '../../data/studyDataContext';
import { MASTERY_LABELS } from '../../lib/format';
import { emptyCounts } from '../../lib/mastery';
import { orderTracks, trackProgress, type TrackProgress } from '../../lib/tracks';
import { TrackCard } from './TrackCard';

const LEGEND: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

/** Mapa: every track as a card, the learner's chosen ones first. */
export function TrackList() {
  const data = useStudyData();
  const [choosing, setChoosing] = useState(false);
  // The choice saved here, so the list updates without reloading everything.
  const [savedTracks, setSavedTracks] = useState<Track[] | null | undefined>(undefined);
  const ready = data.status === 'ready' ? data.data : undefined;
  const progress = useMemo(() => (ready ? trackProgress(ready.concepts, ready.questions, ready.mastery) : undefined), [ready]);

  if (data.status === 'loading') return <TabSkeleton className="lg:max-w-[1120px]" />;
  if (data.status === 'error' || !ready || !progress) return <LoadError onRetry={data.reload} />;

  const studyTracks = savedTracks !== undefined ? savedTracks : ready.profile.studyTracks;
  const chosen = new Set(studyTracks ?? []);
  const ordered = orderTracks(studyTracks);
  const mine = ordered.filter((track) => chosen.has(track));
  const others = ordered.filter((track) => !chosen.has(track));

  const counts = emptyCounts();
  for (const track of ordered) for (const color of LEGEND) counts[color] += progress[track].counts[color];
  const total = ready.concepts.length;
  const percent = total > 0 ? Math.round((counts.green / total) * 100) : 0;
  const openChooser = () => setChoosing(true);

  return (
    <Screen title="Mapa" subtitle="Tudo o que dá para aprender aqui, trilha por trilha." className="lg:max-w-[1120px]">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 font-semibold">
          <span>
            <strong className="text-lg text-primary">{counts.green}</strong> de {total} conceitos dominados
            <span className="ml-2 text-muted-foreground">{percent}%</span>
          </span>
          <Button variant="secondary" size="sm" icon={<ListChecks size={18} />} onClick={openChooser}>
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
      </Card>

      {mine.length > 0 ? (
        <>
          <TrackSection title="Suas trilhas" tracks={mine} progress={progress} chosen={chosen} />
          {others.length > 0 && <TrackSection title="Outras trilhas" tracks={others} progress={progress} chosen={chosen} />}
        </>
      ) : (
        <>
          <Card tone="raised" className="gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-muted-foreground">Escolha o que você quer estudar e essas trilhas aparecem primeiro.</p>
            <Button variant="secondary" size="sm" className="self-start md:self-auto" onClick={openChooser}>
              Escolher trilhas
            </Button>
          </Card>
          <TrackGrid tracks={ordered} progress={progress} chosen={chosen} />
        </>
      )}

      <StudyTracksSheet
        open={choosing}
        initial={studyTracks}
        onClose={() => setChoosing(false)}
        onSaved={(profile) => setSavedTracks(profile.studyTracks)}
      />
    </Screen>
  );
}

interface TrackGridProps {
  tracks: readonly Track[];
  progress: Record<Track, TrackProgress>;
  chosen: ReadonlySet<Track>;
}

function TrackSection({ title, ...grid }: TrackGridProps & { title: string }) {
  const id = `tracks-${title.split(' ')[0]!.toLowerCase()}`;
  return (
    <section className="mt-2 flex flex-col gap-3" aria-labelledby={id}>
      <h2 id={id} className="text-lg leading-[1.3]">
        {title}
      </h2>
      <TrackGrid {...grid} />
    </section>
  );
}

function TrackGrid({ tracks, progress, chosen }: TrackGridProps) {
  // The whole stagger stays within a quarter of a second.
  const step = 0.25 / Math.max(tracks.length, 1);
  return (
    <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {tracks.map((track, index) => (
        <motion.li
          key={track}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: index * step, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <TrackCard track={track} progress={progress[track]} chosen={chosen.has(track)} />
        </motion.li>
      ))}
    </ul>
  );
}
