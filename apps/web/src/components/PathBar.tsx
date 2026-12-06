import { stepAfter, stepBefore, stepHref, stepKey, type PathStep } from '@lume/core';
import { ChevronLeft, Route } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { UserFacingError } from '../data/DataStore';
import { usePathSteps } from '../data/usePathSteps';
import { EASE_LUME } from '../lib/motion';
import { PATH_STATE, stepKindLabel, stepPosition, stepTitle } from '../lib/path';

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
}

/**
 * The path's Voltar / Continuar, fixed at the bottom of a lesson or an exercise opened in path mode: where the step
 * is on the path (a link to `/caminho`), the previous step, and the next one (`/caminho?fim=1` after the last).
 */
export function PathBar({ current, canContinue, onContinue, skippable = false, shortcut = false, attention = null, innerClassName }: PathBarProps) {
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

  const go = useCallback((target: PathStep) => navigate(stepHref(target), { state: PATH_STATE }), [navigate]);
  // After the last step, the end of what is ready; a step the path does not know (or no path) goes to the whole path.
  const onward = useCallback(() => {
    if (next) go(next);
    else navigate(index === -1 ? '/caminho' : '/caminho?fim=1', { state: PATH_STATE });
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
    if (!shortcut || !canContinue) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.defaultPrevented) return;
      event.preventDefault();
      void moveOn();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut, canContinue, moveOn]);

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
  const spoken = step ? `${stepKindLabel(step)}: ${stepTitle(step)}. ${capitalize(stepPosition(index, steps.length))} do seu caminho.` : '';
  useEffect(() => {
    if (!spoken) return;
    const timer = window.setTimeout(() => setAnnouncement(spoken), 300);
    return () => window.clearTimeout(timer);
  }, [spoken]);

  const position = index === -1 ? null : { full: capitalize(stepPosition(index, steps.length)), short: `${index + 1} de ${steps.length}` };
  const hintId = 'path-bar-hint';
  const hint = skippable && !canContinue ? 'Passe nos testes para continuar' : null;

  return (
    <nav
      aria-label="Caminho"
      className="flex-none border-t border-border bg-background px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:px-6 lg:pt-3 lg:pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <div className={cn('mx-auto flex w-full items-center gap-2', innerClassName)}>
        <Link
          to="/caminho"
          state={PATH_STATE}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg pr-2 text-foreground no-underline transition-colors duration-200 ease-lume hover:bg-card"
        >
          <span className="grid size-9 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
            <Route size={18} />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-xs font-bold text-muted-foreground tabular-nums">
              {position ? (
                <>
                  <span className="sm:hidden">{position.short}</span>
                  <span className="max-sm:hidden">{position.full}</span>
                </>
              ) : (
                'Seu caminho'
              )}
            </span>
            <span className={cn('truncate text-sm font-bold', skippable && 'max-sm:hidden')}>
              <span className="sr-only">Seu caminho: </span>
              {concept?.title ?? (position ? '' : 'Ver todos os passos')}
            </span>
          </span>
        </Link>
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
          className="max-sm:size-11 max-sm:px-0"
          disabled={!previous}
          onClick={() => previous && go(previous)}
          icon={<ChevronLeft size={18} aria-hidden />}
        >
          <span className="max-sm:sr-only">Voltar</span>
          <span className="sr-only"> ao passo anterior</span>
        </Button>
        {skippable && !canContinue && (
          <Button variant="ghost" size="sm" className="px-3" disabled={!ready} onClick={onward}>
            <span className="sm:hidden">Pular</span>
            <span className="max-sm:hidden">Pular por agora</span>
          </Button>
        )}
        <Button
          ref={continueRef}
          size="sm"
          className="lg:min-h-12 lg:px-6"
          disabled={!canContinue || !ready}
          loading={busy}
          aria-describedby={hint ? hintId : undefined}
          onClick={() => void moveOn()}
        >
          Continuar
        </Button>
      </div>
      {(hint || error) && (
        <p className={cn('mx-auto w-full pt-1 text-right text-xs', error ? 'font-semibold text-destructive' : 'text-muted-foreground lg:hidden', innerClassName)} role={error ? 'alert' : undefined}>
          {error ?? hint}
        </p>
      )}
    </nav>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-foreground">{children}</kbd>;
}
