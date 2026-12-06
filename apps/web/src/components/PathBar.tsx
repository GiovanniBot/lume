import { currentStepIndex, pathProgress, stepAfter, stepBefore, stepHref, stepKey, type Concept, type PathStep } from '@lume/core';
import { ChevronLeft, ChevronRight, ListOrdered, Route, X } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { UserFacingError } from '../data/DataStore';
import { useStore } from '../data/storeContext';
import { useLoad } from '../data/useLoad';
import { usePathSteps } from '../data/usePathSteps';
import { EASE_LUME } from '../lib/motion';
import { PATH_STATE, stepKindLabel, stepPosition, stepTitle, upcomingConcepts } from '../lib/path';
import { KindIcon } from './KindIcon';
import { PathSteps, UpcomingSteps } from './PathSteps';

interface PathBarProps {
  /** The step on screen: `lesson:<id>` or `exercise:<id>`. */
  current: string;
  /** Whether "Continuar" can be pressed: a lesson always, an exercise once its tests passed. */
  canContinue: boolean;
  /** Runs before moving on (a lesson marks itself read); if it fails, the learner stays and sees why. */
  onContinue?: () => Promise<void>;
  /** An unsolved exercise: "Pular por agora" moves on without solving it (it stays open on the path). */
  skippable?: boolean;
  /** Ctrl/Cmd+Enter presses "Continuar" (on the lesson; on the exercise those keys run the tests). */
  shortcut?: boolean;
  /** Changes when the tests just passed: "Continuar" takes the focus and pulses once. */
  attention?: number | null;
  /** The row's width, to line up with the screen's column. */
  innerClassName?: string;
  /**
   * The exercise's two columns from 1024 px: the path button fills the left column (its right edge on the columns'
   * divider, which the bar continues) and the actions sit in the right one.
   */
  columns?: boolean;
}

/**
 * The path's Voltar / Continuar, fixed at the bottom of a lesson or an exercise opened in path mode: where the step
 * is on the path (a wide button that opens the path's steps in a panel from the left), the previous step, and the
 * next one (the Trilha's end card, `/mapa?fim=1`, after the last).
 */
export function PathBar({ current, canContinue, onContinue, skippable = false, shortcut = false, attention = null, innerClassName, columns = false }: PathBarProps) {
  const path = usePathSteps();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion() ?? false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const continueRef = useRef<HTMLButtonElement>(null);

  const steps = path.status === 'ready' ? path.data.steps : [];
  const index = steps.findIndex((step) => stepKey(step) === current);
  const step = index === -1 ? undefined : steps[index];
  const previous = stepBefore(steps, current);
  const next = stepAfter(steps, current);
  const concept = step && path.status === 'ready' ? path.data.concepts.find((item) => item.id === step.conceptId) : undefined;
  const ready = path.status !== 'loading';
  const [panelOpen, setPanelOpen] = useState(false);

  const go = useCallback((target: PathStep) => navigate(stepHref(target), { state: PATH_STATE }), [navigate]);
  // After the last step, the end of what is ready; a step the path does not know (or no path) goes to the Trilha.
  const onward = useCallback(() => {
    if (next) go(next);
    else navigate(index === -1 ? '/mapa' : '/mapa?fim=1');
  }, [next, go, navigate, index]);

  const moveOn = useCallback(async () => {
    if (busy || !ready) return;
    setError(null);
    setBusy(true);
    try {
      await onContinue?.();
    } catch (cause) {
      setBusy(false);
      setError(cause instanceof UserFacingError ? cause.message : 'Não conseguimos salvar agora. Confira sua conexão e tente de novo.');
      return;
    }
    setBusy(false);
    onward();
  }, [busy, ready, onContinue, onward]);

  // Ctrl/Cmd+Enter, where this screen gives those keys to "Continuar".
  useEffect(() => {
    // Not while the path panel is over the screen.
    if (!shortcut || !canContinue || panelOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.defaultPrevented) return;
      event.preventDefault();
      void moveOn();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut, canContinue, panelOpen, moveOn]);

  // The tests just passed: "Continuar" takes the focus (unless the learner is typing to the tutor) and pulses once.
  useEffect(() => {
    const button = continueRef.current;
    if (attention === null || !button) return;
    const typing = document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement;
    if (!typing) button.focus({ preventScroll: true });
    if (reducedMotion) return;
    const animation = button.animate([{ scale: '1' }, { scale: '1.06', offset: 0.4 }, { scale: '1' }], {
      duration: 520,
      easing: `cubic-bezier(${EASE_LUME.join(', ')})`,
    });
    return () => animation.cancel();
  }, [attention, reducedMotion]);

  // Read out where the learner is, once the step is known (the region is already in the DOM, empty, before that).
  const [announcement, setAnnouncement] = useState('');
  const spoken = step ? `${stepKindLabel(step)}: ${stepTitle(step)}. ${capitalize(stepPosition(index, steps.length))} da sua trilha.` : '';
  useEffect(() => {
    if (!spoken) return;
    const timer = window.setTimeout(() => setAnnouncement(spoken), 300);
    return () => window.clearTimeout(timer);
  }, [spoken]);

  const position = index === -1 ? null : { full: capitalize(stepPosition(index, steps.length)), short: `${index + 1} de ${steps.length}` };
  const hintId = 'path-bar-hint';
  const hint = skippable && !canContinue ? 'Passe nos testes para continuar' : null;

  const pathButton = (
    <PathPanel steps={steps} concepts={path.status === 'ready' ? path.data.concepts : []} index={index} open={panelOpen} onOpenChange={setPanelOpen}>
      <button
        type="button"
        className="group flex min-h-12 min-w-0 flex-1 items-center gap-3 self-stretch rounded-xl px-2 text-left text-foreground transition-[background-color,scale] duration-200 ease-lume hover:bg-card active:scale-[0.99] aria-expanded:bg-card"
      >
        {/* The step's kind (a base, an exercise) in its colour; the path's own icon before the step is known. */}
        {step ? (
          <KindIcon kind={step.kind} size={18} className="size-9" />
        ) : (
          <span className="grid size-9 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
            <Route size={18} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-xs font-bold text-muted-foreground tabular-nums">
            {position ? (
              <>
                <span className="sm:hidden">{position.short}</span>
                <span className="max-sm:hidden">{position.full}</span>
              </>
            ) : (
              'Sua trilha'
            )}
          </span>
          <span className={cn('truncate text-sm font-bold', skippable && 'max-sm:hidden')}>
            <span className="sr-only">Sua trilha: </span>
            {concept?.title ?? (position ? '' : 'Ver todos os passos')}
          </span>
        </span>
        <ListOrdered size={18} className="flex-none text-muted-foreground transition-colors duration-200 group-hover:text-foreground" aria-hidden />
      </button>
    </PathPanel>
  );

  const actions = (
    <>
      {hint && (
        <span id={hintId} className="text-sm text-muted-foreground max-lg:hidden">
          {hint}
        </span>
      )}
      {shortcut && canContinue && (
        <span className="text-sm text-muted-foreground max-lg:hidden">
          <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd>
        </span>
      )}
      <Button
        variant="secondary"
        size="sm"
        className={cn(BAR_BUTTON, 'max-sm:w-11 max-sm:px-0')}
        disabled={!previous}
        onClick={() => previous && go(previous)}
        icon={<ChevronLeft size={18} aria-hidden />}
      >
        <span className="max-sm:sr-only">Voltar</span>
        <span className="sr-only"> ao passo anterior</span>
      </Button>
      {skippable && !canContinue && (
        <Button variant="ghost" size="sm" className={cn(BAR_BUTTON, 'px-3')} disabled={!ready} onClick={onward}>
          <span className="sm:hidden">Pular</span>
          <span className="max-sm:hidden">Pular por agora</span>
        </Button>
      )}
      <Button
        ref={continueRef}
        size="sm"
        className={cn(BAR_BUTTON, 'lg:px-6')}
        disabled={!canContinue || !ready}
        loading={busy}
        aria-describedby={hint ? hintId : undefined}
        onClick={() => void moveOn()}
      >
        Continuar
      </Button>
    </>
  );

  const message = (hint || error) && (
    <p className={cn('mx-auto w-full pt-1 text-right text-xs', error ? 'font-semibold text-destructive' : 'text-muted-foreground lg:hidden', !columns && innerClassName)} role={error ? 'alert' : undefined}>
      {error ?? hint}
    </p>
  );

  const live = (
    <p className="sr-only" aria-live="polite">
      {announcement}
    </p>
  );

  // Room under the buttons for the primary button's glow, plus the safe area.
  if (columns) {
    return (
      <nav aria-label="Caminho" className="grid flex-none grid-cols-[minmax(0,5fr)_minmax(0,7fr)] border-t border-border bg-background">
        {live}
        <div className="flex border-r border-border px-3 py-2">{pathButton}</div>
        <div className="flex flex-col justify-center px-8 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-end gap-2">{actions}</div>
          {message}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Caminho"
      className="flex-none border-t border-border bg-background px-3 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:px-6 lg:pt-3 lg:pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
    >
      {live}
      <div className={cn('mx-auto flex w-full items-center gap-2', innerClassName)}>
        {pathButton}
        {actions}
      </div>
      {message}
    </nav>
  );
}

/**
 * "Sua trilha" over the screen, from the left: the progress, then the steps by concept, the
 * step on screen highlighted and scrolled into view. A step opens in path mode and closes the panel; the panel is
 * modal (nothing behind it takes keys) and gives the focus back to the path button.
 */
function PathPanel({
  steps,
  concepts,
  index,
  open,
  onOpenChange,
  children,
}: {
  steps: readonly PathStep[];
  concepts: readonly Concept[];
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const byId = useMemo(() => new Map(concepts.map((concept) => [concept.id, concept])), [concepts]);
  const list = useRef<HTMLDivElement>(null);
  const { done, total } = pathProgress(steps);
  const highlighted = index !== -1 ? index : currentStepIndex(steps);
  // The track of the step on screen (or the one to continue from), its sheet open on that concept.
  const shown = byId.get(steps[highlighted]?.conceptId ?? '');
  const trackHref = shown ? `/mapa/${shown.track}?conceito=${encodeURIComponent(shown.id)}` : '/mapa';
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent
        side="left"
        className="w-[88vw] max-w-[400px] gap-0 p-0"
        onOpenAutoFocus={() => {
          // Let the panel slide in, then bring the step on screen into view.
          window.requestAnimationFrame(() => list.current?.querySelector('[data-current]')?.scrollIntoView({ block: 'center' }));
        }}
      >
        <SheetHeader className="px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-3">
          <SheetTitle className="text-lg leading-[1.3]">Sua trilha</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-sm" className="-mt-2 -mr-3 size-11 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground" aria-label="Fechar">
              <X size={20} />
            </Button>
          </SheetClose>
        </SheetHeader>
        <SheetDescription className="sr-only">Os passos da sua trilha, na ordem.</SheetDescription>
        <div className="flex flex-col gap-2 px-5 pb-4">
          <span className="text-sm font-bold text-muted-foreground tabular-nums">
            {done} de {total} {total === 1 ? 'passo feito' : 'passos feitos'}
          </span>
          <Progress value={done} max={Math.max(total, 1)} aria-label="Progresso da trilha" />
        </div>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-5 py-4">
          {steps.length === 0 ? (
            <p className="text-muted-foreground">Nada aqui ainda. Sua trilha começa quando o seu agente preparar a primeira base.</p>
          ) : (
            <PathSteps steps={steps} concepts={byId} current={highlighted} onNavigate={() => onOpenChange(false)} idPrefix="painel-caminho" />
          )}
          <div className="mt-6">
            <PanelUpcoming steps={steps} concepts={concepts} />
          </div>
        </div>
        <div className="border-t border-border px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Link to={trackHref} onClick={() => onOpenChange(false)} className="inline-flex min-h-11 items-center gap-1 font-bold no-underline hover:underline">
            Abrir a trilha
            <ChevronRight size={16} aria-hidden />
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * "A seguir" in the panel: what it needs (the chosen tracks, questions and mastery) loads only once the panel is
 * open, without holding up the steps above.
 */
function PanelUpcoming({ steps, concepts }: { steps: readonly PathStep[]; concepts: readonly Concept[] }) {
  const store = useStore();
  const load = useCallback(async () => {
    const [profile, questions, mastery] = await Promise.all([store.getProfile(), store.listQuestions(), store.listMastery()]);
    return { profile, questions, mastery };
  }, [store]);
  const data = useLoad(load);
  if (data.status === 'error') return null;
  if (data.status === 'loading') return <UpcomingSteps upcoming={null} hasTracks idPrefix="painel-caminho" />;
  const upcoming = upcomingConcepts({ ...data.data, concepts }, new Set(steps.map((step) => step.conceptId)));
  return <UpcomingSteps upcoming={upcoming} hasTracks={(data.data.profile.studyTracks ?? []).length > 0} idPrefix="painel-caminho" />;
}

/**
 * Every button of the bar has one fixed height (44 px, 48 px from 1024 px), so the bordered "Voltar", the ghost
 * "Pular" and the primary "Continuar" line up; the icon-only "Voltar" on phones is a square of that height.
 */
const BAR_BUTTON = 'h-11 min-h-0 lg:h-12';

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-foreground">{children}</kbd>;
}
