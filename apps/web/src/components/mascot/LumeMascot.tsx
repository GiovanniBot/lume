import { useEffect, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { useMascotMotionAllowed } from './mascotMotion';
import { MASCOT_META, mascotSrc, toMascotState, type MascotState } from './mascotStates';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface LumeMascotProps {
  /** One of the 18 states; anything else shows "oi". */
  state: MascotState;
  /** Width and height in px (the drawing is square). */
  size?: number;
  /** `off` always shows the still picture. */
  motion?: 'auto' | 'off';
  /**
   * The event a one-shot reaction belongs to (a question's position, a run, a session). The reaction plays once
   * per event: a rerender, or coming back to the tab, never replays it; a new key does.
   */
  eventKey?: string | number;
  /** Empty (the default) when the mascot is decorative, which it almost always is. */
  alt?: string;
  /** States likely to come next, fetched ahead so the swap is instant. */
  preload?: readonly MascotState[];
  className?: string;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

/** Whether the page is on screen (a hidden tab or a backgrounded app shows still pictures). */
function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState !== 'hidden',
    () => true,
  );
}

/** What has happened to the reaction on screen: whether it played animated, and whether it was then cut short. */
interface Playback {
  key: string;
  played: boolean;
  spent: boolean;
}

/**
 * Lume, the mascot: an `<img>` of one of its states (never inline SVG, so the drawings' ids can't collide),
 * in a fixed square box so nothing shifts when it changes. It animates unless motion is off here, the learner
 * paused the mascot's animations (Perfil), the device asks for reduced motion, or the tab is hidden; then it shows
 * the still picture. Looping states resume when it can animate again; a one-shot reaction that already played
 * stays still until a new `eventKey`.
 */
export function LumeMascot({ state, size = 96, motion = 'auto', eventKey, alt = '', preload, className }: LumeMascotProps) {
  const id = toMascotState(state);
  const { loop } = MASCOT_META[id];
  const allowed = useMascotMotionAllowed();
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const visible = usePageVisible();
  const canAnimate = motion !== 'off' && allowed && !reduced && visible;

  const key = `${id}|${eventKey ?? ''}`;
  const [playback, setPlayback] = useState<Playback>({ key, played: false, spent: false });
  // React's "derive state from props" pattern: a new event starts fresh; a reaction that played and then went
  // still (hidden tab, paused) is spent for good.
  let next = playback.key === key ? playback : { key, played: false, spent: false };
  if (canAnimate && !next.played) next = { ...next, played: true };
  if (!canAnimate && next.played && !next.spent && !loop) next = { ...next, spent: true };
  if (next !== playback) setPlayback(next);

  const animated = canAnimate && (loop || !next.spent);
  // One-shots get the event in the URL, so the browser starts the SVG's animation over for each event.
  const query = animated && !loop && eventKey !== undefined ? `?e=${encodeURIComponent(String(eventKey))}` : '';
  const src = mascotSrc(id, animated) + query;

  const preloadList = preload?.join(' ') ?? '';
  useEffect(() => {
    if (!preloadList) return;
    for (const upcoming of preloadList.split(' ')) {
      const image = new Image();
      image.src = mascotSrc(toMascotState(upcoming), canAnimate);
    }
  }, [preloadList, canAnimate]);

  return (
    <img
      // A new event is a new image: the browser plays the reaction from the start.
      key={key}
      src={src}
      alt={alt}
      width={size}
      height={size}
      decoding="async"
      draggable={false}
      data-mascot={id}
      className={cn('block flex-none select-none', className)}
      style={{ width: size, height: size }}
    />
  );
}
