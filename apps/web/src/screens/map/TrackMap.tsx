import {
  PERSONAL_CHAPTER,
  PERSONAL_CHAPTER_TITLE,
  TRACKS,
  TRACK_META,
  buildPath,
  localDay,
  stepHref,
  type Concept,
  type Exercise,
  type Lesson,
  type MasteryColor,
  type PathStep,
  type Track,
} from '@lume/core';
import { TRACK_CATALOG, chapterTitle } from '@lume/core/catalog';
import { Check, ChevronLeft, ListOrdered, MessageSquarePlus, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { RequestDisclosure } from '../../components/AgentRequest';
import { DetailSheet } from '../../components/DetailSheet';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { ModuleIcon } from '../../components/ModuleIcon';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { useStore } from '../../data/storeContext';
import { useNews, useStudyData } from '../../data/studyDataContext';
import type { StudyData } from '../../lib/today';
import { DEPTH_LABELS, MASTERY_LABELS } from '../../lib/format';
import { MODULE_TINTS } from '../../lib/identity';
import { scrollBehavior } from '../../lib/motion';
import { emptyCounts, masteryColorOf } from '../../lib/mastery';
import { conceptRequest, PATH_STATE, stepKindLabel, stepTitle } from '../../lib/path';
import { conceptMarks, continueStep, stepsByConcept } from '../../lib/trail';
import { nextConcept } from '../../lib/tracks';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { useSubmit } from '../../lib/useSubmit';
import { ConceptDetails, type ConceptInfo } from './ConceptDetails';
import { ConceptTile } from './ConceptTile';

const LEGEND: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

const isTrack = (value: string | undefined): value is Track => TRACKS.includes(value as Track);

/** `/mapa/:track`: one track's map, chapter by chapter. */
export function TrackMap() {
  const { track } = useParams();
  if (!isTrack(track)) return <Navigate to="/mapa" replace />;
  // A new track starts at the top, with nothing selected.
  return <TrackMapScreen key={track} track={track} />;
}

interface Chapter {
  id: string;
  title: string;
  description: string;
  concepts: ConceptInfo[];
  green: number;
}

/** Everything the map shows, computed once per load. */
function buildMap(data: StudyData & { exercises: Exercise[]; lessons: Lesson[] }, track: Track) {
  const colorOf = masteryColorOf(data.questions, data.mastery);
  const questionCount = new Map<string, number>();
  for (const question of data.questions) questionCount.set(question.conceptId, (questionCount.get(question.conceptId) ?? 0) + 1);
  const masteryById = new Map(data.mastery.map((row) => [row.conceptId, row]));
  const steps = buildPath(data);
  const byConcept = stepsByConcept(steps);

  const infos = new Map<string, ConceptInfo>();
  const colorById = new Map<string, MasteryColor>();
  for (const concept of data.concepts) {
    const color = colorOf(concept.id);
    colorById.set(concept.id, color);
    const conceptSteps = byConcept.get(concept.id) ?? [];
    infos.set(concept.id, {
      concept,
      color,
      questions: questionCount.get(concept.id) ?? 0,
      mastery: masteryById.get(concept.id),
      steps: conceptSteps,
      marks: conceptMarks(conceptSteps),
    });
  }

  const trackConcepts = data.concepts.filter((concept) => concept.track === track);
  const counts = emptyCounts();
  for (const concept of trackConcepts) counts[colorById.get(concept.id)!] += 1;

  const toChapter = (id: string, title: string, description: string, concepts: ConceptInfo[]): Chapter => ({
    id,
    title,
    description,
    concepts,
    green: concepts.filter((info) => info.color === 'green').length,
  });
  const info = TRACK_CATALOG.find((item) => item.id === track)!;
  const chapters = info.chapters.map((chapter) =>
    toChapter(
      chapter.id,
      chapter.title,
      chapter.description,
      chapter.conceptIds.map((id) => infos.get(id)).filter((item) => item !== undefined),
    ),
  );
  const personal = trackConcepts
    .filter((concept) => concept.chapter === PERSONAL_CHAPTER)
    .sort((a, b) => a.position - b.position)
    .map((concept) => infos.get(concept.id)!);
  if (personal.length > 0) {
    chapters.push(toChapter(PERSONAL_CHAPTER, PERSONAL_CHAPTER_TITLE, 'Conceitos que o seu agente criou para você.', personal));
  }

  // The step to continue from in this track (a reinforcement first); without one, the next concept to study.
  const inTrack = new Set(trackConcepts.map((concept) => concept.id));
  const step = continueStep(steps.filter((item) => inTrack.has(item.conceptId)));
  return { infos, counts, total: trackConcepts.length, chapters, step, next: nextConcept(trackConcepts, colorById) };
}

function TrackMapScreen({ track }: { track: Track }) {
  const data = useStudyData();
  const { news } = useNews();
  // `?conceito=` opens a concept's sheet: where an exercise sends the learner back to.
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('conceito'));
  const close = useCallback(() => setSelectedId(null), []);
  const ready = data.status === 'ready' ? data.data : undefined;
  const map = useMemo(() => (ready ? buildMap(ready, track) : undefined), [ready, track]);
  // The learner's choice, saved from here ("Adicionar à minha trilha", "Estudando").
  const [savedTracks, setSavedTracks] = useState<readonly Track[] | undefined>(undefined);
  const studyTracks = savedTracks ?? ready?.profile.studyTracks ?? [];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (data.status === 'loading') return <TabSkeleton className="lg:max-w-[1120px]" />;
  if (data.status === 'error' || !ready || !map) return <LoadError onRetry={data.reload} />;

  const { title, description } = TRACK_META[track];
  const today = localDay(new Date(), ready.profile.timezone);
  const selected = selectedId ? map.infos.get(selectedId) : undefined;
  const percent = map.total > 0 ? Math.round((map.counts.green / map.total) * 100) : 0;
  const studying = studyTracks.includes(track);

  return (
    <div className="flex flex-col gap-4 px-4 pt-6 pb-6 lg:mx-auto lg:max-w-[1120px] lg:px-10 lg:pt-10">
      <Button asChild variant="ghost" className="-ml-3 self-start">
        <Link to="/mapa" className="no-underline">
          <ChevronLeft size={20} aria-hidden />
          Mapa
        </Link>
      </Button>

      {/* Opened directly (an old link, the review): a track outside the learner's choice still opens. */}
      {!studying && <NotChosen track={track} studyTracks={studyTracks} onSaved={setSavedTracks} />}

      <header className="mb-2 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-4">
          <ModuleIcon track={track} size={26} className="size-12" />
          <div className="flex flex-col gap-1">
            {/* The module's colour as a short line over its name. */}
            <span className={cn('h-1 w-10 rounded-full', MODULE_TINTS[track].fill)} aria-hidden />
            <h1>{title}</h1>
            <p className="text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-2 md:justify-end">
          {studying && <StudyToggle track={track} studyTracks={studyTracks} onSaved={setSavedTracks} />}
          {/* Phones and tablets have no chapter index beside the map: the same list opens in a sheet. */}
          <ChaptersButton chapters={map.chapters} track={track} />
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <div className="flex items-baseline justify-between gap-3 font-semibold">
            <span>
              <strong className="text-lg text-primary">{map.counts.green}</strong> de {map.total} conceitos dominados
            </span>
            <span className="text-muted-foreground">{percent}%</span>
          </div>
          <MasteryBar counts={map.counts} />
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground" aria-label="Legenda das cores">
            {LEGEND.map((color) => (
              <li key={color} className="inline-flex items-center gap-2">
                <MasteryDot color={color} />
                {MASTERY_LABELS[color]}
                <span className="font-bold text-foreground tabular-nums">{map.counts[color]}</span>
              </li>
            ))}
          </ul>
        </Card>
        <NextStep step={map.step} concept={map.step ? map.infos.get(map.step.conceptId)?.concept : map.next} onOpen={setSelectedId} />
      </div>

      <div className="mt-4 flex flex-col gap-8 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-10">
        <ChapterIndex chapters={map.chapters} track={track} />
        <div className="flex flex-col gap-8">
          {map.chapters.map((chapter, index) => (
            <ChapterSection
              key={chapter.id}
              chapter={chapter}
              track={track}
              number={chapter.id === PERSONAL_CHAPTER ? null : index + 1}
              hereId={map.step?.conceptId}
              nextId={map.step ? undefined : map.next?.id}
              freshIds={news?.conceptIds}
              onSelect={setSelectedId}
            />
          ))}
        </div>
      </div>

      <DetailSheet open={selected !== undefined} title={selected?.concept.title ?? ''} onClose={close}>
        {selected && <ConceptDetails info={selected} infos={map.infos} today={today} onSelect={setSelectedId} />}
      </DetailSheet>
    </div>
  );
}

interface ChoiceProps {
  track: Track;
  studyTracks: readonly Track[];
  onSaved: (studyTracks: readonly Track[]) => void;
}

/** "Estudando" on a chosen track: pressed, it takes the track out of the learner's choice. */
function StudyToggle({ track, studyTracks, onSaved }: ChoiceProps) {
  const store = useStore();
  const { busy, error, run } = useSubmit();

  function remove() {
    void run(async () => {
      const profile = await store.updateProfile({ studyTracks: studyTracks.filter((id) => id !== track) });
      onSaved(profile.studyTracks ?? []);
    });
  }

  return (
    <div className="flex flex-col gap-2 md:items-end">
      <Button
        variant="secondary"
        size="sm"
        className="self-start border-primary/35 text-primary md:self-auto"
        aria-pressed
        loading={busy}
        icon={<Check size={18} />}
        onClick={remove}
      >
        Na sua trilha
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

/** A quiet notice on a track outside the learner's choice, with "Adicionar à minha trilha". */
function NotChosen({ track, studyTracks, onSaved }: ChoiceProps) {
  const store = useStore();
  const { busy, error, run } = useSubmit();

  function add() {
    void run(async () => {
      const profile = await store.updateProfile({ studyTracks: [...studyTracks, track] });
      onSaved(profile.studyTracks ?? []);
    });
  }

  return (
    <Card tone="raised" className="gap-3 md:flex-row md:items-center md:justify-between">
      <p className="text-muted-foreground">Este módulo não está na sua trilha.</p>
      <div className="flex flex-col gap-2">
        <Button variant="secondary" size="sm" className="self-start md:self-auto" loading={busy} icon={<Plus size={18} />} onClick={add}>
          Adicionar à minha trilha
        </Button>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    </Card>
  );
}

interface NextStepProps {
  /** The step to continue from in this track, if the path has one here. */
  step: PathStep | undefined;
  /** Its concept, or (without a step) the next concept to study. */
  concept: Concept | undefined;
  onOpen: (conceptId: string) => void;
}

/**
 * "Próximo passo": with a step of the path in this track, "Continuar: Base · <título>" (in path mode); otherwise the
 * next concept with "Ver conceito" and the request for the agent.
 */
function NextStep({ step, concept, onOpen }: NextStepProps) {
  if (!concept) {
    return (
      <Card tone="highlight">
        <h2 className="text-base leading-[1.3]">
          <NextStepLabel spaced={false} />
        </h2>
        <p className="text-muted-foreground">Você já começou tudo por aqui.</p>
      </Card>
    );
  }
  return (
    <Card tone="highlight">
      <div className="flex flex-col gap-1">
        <h2>
          <NextStepLabel />
          {concept.title}
        </h2>
        <p className="text-sm text-muted-foreground">
          {chapterTitle(concept.track, concept.chapter)}
          {concept.depth && ` · ${DEPTH_LABELS[concept.depth]}`}
        </p>
      </div>
      {step ? (
        <Button asChild className="mt-auto w-full max-w-full md:w-auto md:self-start">
          <Link to={stepHref(step)} state={PATH_STATE} className="min-w-0 no-underline">
            <span className="min-w-0 truncate">
              Continuar: {stepKindLabel(step)} · {stepTitle(step)}
            </span>
          </Link>
        </Button>
      ) : (
        <div className="mt-auto flex flex-col gap-3">
          <Button className="w-full md:w-auto md:self-start" onClick={() => onOpen(concept.id)}>
            Ver conceito
          </Button>
          <RequestDisclosure label="Pedir ao agente" icon={<MessageSquarePlus size={16} aria-hidden />} request={conceptRequest(concept.title)} />
        </div>
      )}
    </Card>
  );
}

/** The small accent label, inside the heading so it is part of its name ("Próximo passo: Closures"). */
function NextStepLabel({ spaced = true }: { spaced?: boolean }) {
  return (
    <span className={cn('block text-sm leading-[1.5] font-extrabold tracking-[0.08em] text-primary uppercase', spaced && 'mb-3')}>
      Próximo passo<span className="sr-only">:</span>
    </span>
  );
}

interface ChapterSectionProps {
  chapter: Chapter;
  track: Track;
  /** `null` for the personal chapter, which has no number. */
  number: number | null;
  /** The concept of the step to continue from: "Você está aqui". */
  hereId: string | undefined;
  nextId: string | undefined;
  /** Concepts with new questions or exercises from the agent, not seen yet. */
  freshIds: ReadonlySet<string> | undefined;
  onSelect: (conceptId: string) => void;
}

function ChapterSection({ chapter, track, number, hereId, nextId, freshIds, onSelect }: ChapterSectionProps) {
  const headingId = `chapter-${chapter.id}-title`;
  return (
    <section id={`chapter-${chapter.id}`} className="flex scroll-mt-6 flex-col gap-3" aria-labelledby={headingId}>
      <div className="flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={headingId} className="text-base leading-[1.3] outline-none" tabIndex={-1}>
            {number !== null && <span className="mr-2 text-muted-foreground tabular-nums">{number}</span>}
            {chapter.title}
          </h2>
          <span className="flex-none text-sm text-muted-foreground tabular-nums">
            <span className="sr-only">Dominados: </span>
            {chapter.green} de {chapter.concepts.length}
          </span>
        </div>
        {chapter.description && <p className="text-sm text-muted-foreground">{chapter.description}</p>}
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {chapter.concepts.map((info) => (
          <li key={info.concept.id} className="flex">
            <ConceptTile
              concept={info.concept}
              track={track}
              color={info.color}
              here={info.concept.id === hereId}
              next={info.concept.id === nextId}
              marks={info.marks}
              fresh={freshIds?.has(info.concept.id) ?? false}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Desktop only: the chapters as a sticky list, the one in view highlighted. */
function ChapterIndex({ chapters, track }: { chapters: readonly Chapter[]; track: Track }) {
  const [active, setActive] = useState(chapters[0]?.id);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id.replace(/^chapter-/, '');
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        }
        const first = chapters.find((chapter) => visible.has(chapter.id));
        if (first) setActive(first.id);
      },
      // A band near the top of the window: the chapter being read.
      { rootMargin: '-15% 0px -60% 0px' },
    );
    for (const chapter of chapters) {
      const section = document.getElementById(`chapter-${chapter.id}`);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [chapters]);

  // Keep the highlighted chapter visible in a long index.
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function jump(id: string) {
    jumpToChapter(id);
    setActive(id);
  }

  return (
    <nav
      ref={navRef}
      aria-label="Capítulos"
      className="sticky top-12 hidden max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain lg:block"
    >
      <ChapterList chapters={chapters} track={track} active={active} onJump={jump} />
    </nav>
  );
}

/** Scrolls to a chapter and moves focus to its heading. */
function jumpToChapter(id: string) {
  const section = document.getElementById(`chapter-${id}`);
  if (!section) return;
  section.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  document.getElementById(`chapter-${id}-title`)?.focus({ preventScroll: true });
}

/** Below `lg`: "Capítulos" opens the chapter list in a sheet; picking one closes it and scrolls there. */
function ChaptersButton({ chapters, track }: { chapters: readonly Chapter[]; track: Track }) {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (isDesktop) return null;

  function jump(id: string) {
    setOpen(false);
    // Once the sheet has closed and released the page's scroll.
    window.setTimeout(() => jumpToChapter(id), 350);
  }

  return (
    <>
      <Button variant="secondary" size="sm" icon={<ListOrdered size={18} />} onClick={() => setOpen(true)}>
        Capítulos
      </Button>
      <DetailSheet open={open} title="Capítulos" onClose={close} restoreFocus={false}>
        <ChapterList chapters={chapters} track={track} onJump={jump} />
      </DetailSheet>
    </>
  );
}

interface ChapterListProps {
  chapters: readonly Chapter[];
  /** Its module: the chapter in view takes the module's colour. */
  track: Track;
  /** The chapter in view (desktop index); none in the sheet. */
  active?: string;
  onJump: (id: string) => void;
}

function ChapterList({ chapters, track, active, onJump }: ChapterListProps) {
  const tint = MODULE_TINTS[track];
  function onClick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    event.preventDefault();
    onJump(id);
  }

  return (
    <ol className="flex flex-col gap-0.5">
      {chapters.map((chapter) => {
        const current = chapter.id === active;
        return (
          <li key={chapter.id}>
            <a
              href={`#chapter-${chapter.id}`}
              onClick={(event) => onClick(event, chapter.id)}
              aria-current={current ? 'true' : undefined}
              className={cn(
                'flex min-h-9 items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold no-underline transition-colors duration-200 ease-lume',
                // In the sheet the rows are touch targets.
                active === undefined && 'min-h-11',
                // The chapter in view, in the module's colour.
                current ? cn(tint.soft, tint.ink) : 'text-muted-foreground hover:bg-card hover:text-foreground',
              )}
            >
              <span className="min-w-0 truncate">{chapter.title}</span>
              <span className="flex-none text-xs tabular-nums opacity-80">
                {chapter.green}/{chapter.concepts.length}
              </span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
