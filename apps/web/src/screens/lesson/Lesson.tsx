import { TRACK_META, type Concept, type Lesson as LessonData } from '@lume/core';
import { ChevronLeft } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LessonBody } from '../../components/LessonBody';
import { PathBar } from '../../components/PathBar';
import { LoadError, Loading } from '../../components/Status';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { openedFromReview, openedInPath } from '../../lib/path';

/** `/licao/:id`: a base lesson ("Base do conceito"), read before the concept's exercises. */
export function Lesson() {
  const { id = '' } = useParams();
  const store = useStore();
  const load = useCallback(async () => {
    const [lesson, concepts] = await Promise.all([store.getLesson(id), store.listConcepts()]);
    return { lesson, concept: lesson ? concepts.find((concept) => concept.id === lesson.conceptId) : undefined };
  }, [store, id]);
  const data = useLoad(load);

  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  const { lesson, concept } = data.data;
  // A retired lesson was replaced by the agent: the path has the new one.
  if (!lesson || lesson.retiredAt !== null) return <NotFound />;
  return <LessonReader key={lesson.id} lesson={lesson} concept={concept} />;
}

/** Where the header's back button goes: the review it was opened from, the path, or the concept's sheet. */
function backLink(state: unknown, concept: Concept | undefined): { to: string; label: string } {
  if (openedFromReview(state)) return { to: '/revisao', label: 'Revisão' };
  if (openedInPath(state) || !concept) return { to: '/caminho', label: 'Caminho' };
  return { to: `/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}`, label: 'Conceito' };
}

function LessonReader({ lesson, concept }: { lesson: LessonData; concept: Concept | undefined }) {
  const store = useStore();
  const location = useLocation();
  const back = backLink(location.state, concept);
  const reinforcement = lesson.reason === 'reinforcement';

  // A new step starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Read once the learner moves on, not when the page opens.
  const markRead = useCallback(async () => {
    if (lesson.readAt === null) await store.markLessonRead(lesson.id);
  }, [store, lesson]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-5 flex flex-none items-center gap-2 border-b border-border bg-background px-2 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] lg:px-6">
        <Button asChild variant="ghost">
          <Link to={back.to} className="no-underline">
            <ChevronLeft size={20} aria-hidden />
            {back.label}
          </Link>
        </Button>
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-muted-foreground">Base do conceito</span>
      </header>

      <main className="flex-1 px-4 pt-6 pb-12 lg:pt-10 lg:pb-16">
        <article className="mx-auto flex w-full max-w-[680px] flex-col gap-4" aria-labelledby="lesson-title">
          <div className="flex flex-wrap gap-2">
            {concept && <Badge variant="outline">{`${TRACK_META[concept.track].title} · ${concept.title}`}</Badge>}
            {reinforcement && <Badge>Reforço</Badge>}
            {lesson.readAt !== null && <Badge variant="success">Lida</Badge>}
          </div>
          <h1 id="lesson-title">{lesson.title}</h1>
          {reinforcement && <p className="text-muted-foreground">Seu agente escreveu esta base depois de ver onde você errou.</p>}
          <LessonBody body={lesson.body} className="mt-2" />
        </article>
      </main>

      <div className="sticky bottom-0 z-5">
        <PathBar current={`lesson:${lesson.id}`} canContinue onContinue={markRead} shortcut innerClassName="max-w-[680px]" />
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center gap-4 px-4 py-8 md:max-w-[640px]">
      <Card>
        <h1 className="text-lg leading-[1.3]">Base não encontrada</h1>
        <p className="text-muted-foreground">Seu agente pode ter trocado esta base por outra. As bases que você tem estão no seu caminho.</p>
        <Button asChild className="w-full">
          <Link to="/caminho" className="no-underline">
            Ver o caminho
          </Link>
        </Button>
      </Card>
    </div>
  );
}
